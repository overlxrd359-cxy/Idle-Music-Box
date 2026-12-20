use aes::cipher::{
    block_padding::Pkcs7, BlockDecrypt, BlockEncrypt, BlockEncryptMut, KeyInit, KeyIvInit,
};
use aes::Aes128;
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use num_bigint::BigUint;
use rand::Rng;

type Aes128CbcEnc = cbc::Encryptor<Aes128>;

const PRESET_KEY: &[u8; 16] = b"0CoJUm6Qyw8W8jud";
const IV: &[u8; 16] = b"0102030405060708";
const BASE62: &[u8] = b"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

const EAPI_KEY: &[u8; 16] = b"e82ckenh8dichen8";
const EAPI_SEP: &str = "-36cd479b6b5-";

const RSA_MODULUS_HEX: &str = "00e0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7";
const RSA_EXPONENT_HEX: &str = "010001";

/// Encrypt a JSON payload using NetEase Cloud Music's `weapi` protocol.
/// Returns `(params, encSecKey)` ready for `application/x-www-form-urlencoded` POST.
pub fn weapi_encrypt(json_text: &str) -> (String, String) {
    let mut rng = rand::thread_rng();
    let mut secret_key = [0u8; 16];
    for b in &mut secret_key {
        *b = BASE62[rng.gen_range(0..BASE62.len())];
    }

    // 1. First AES-128-CBC pass with PRESET_KEY
    let first_enc = aes_cbc_encrypt_base64(json_text.as_bytes(), PRESET_KEY, IV);
    // 2. Second AES-128-CBC pass with random 16-byte secret_key
    let params = aes_cbc_encrypt_base64(first_enc.as_bytes(), &secret_key, IV);

    // 3. Textbook RSA-1024 modular exponentiation on reversed secret_key
    let mut reversed_key = secret_key;
    reversed_key.reverse();

    let m = BigUint::from_bytes_be(&reversed_key);
    let e = BigUint::parse_bytes(RSA_EXPONENT_HEX.as_bytes(), 16).expect("valid rsa exp");
    let n = BigUint::parse_bytes(RSA_MODULUS_HEX.as_bytes(), 16).expect("valid rsa mod");
    let c = m.modpow(&e, &n);
    let enc_sec_key = format!("{:0>256x}", c);

    (params, enc_sec_key)
}

/// Encrypt an API path + JSON payload using NetEase Cloud Music's `eapi` protocol (AES-128-ECB + MD5).
/// Zero extra crate dependencies: uses `aes::Aes128` block cipher directly with PKCS#7 padding.
pub fn eapi_encrypt(api_path: &str, json_text: &str) -> String {
    let message = format!("nobody{api_path}use{json_text}md5forencrypt");
    let digest = format!("{:x}", md5::compute(message.as_bytes()));
    let plaintext = format!("{api_path}{EAPI_SEP}{json_text}{EAPI_SEP}{digest}");

    let encrypted = aes_128_ecb_encrypt_pkcs7(plaintext.as_bytes(), EAPI_KEY);
    hex::encode_upper(encrypted)
}

/// Decrypt an `eapi` AES-128-ECB response payload (if NetEase returns encrypted binary bytes).
pub fn eapi_decrypt(ciphertext: &[u8]) -> Option<Vec<u8>> {
    if ciphertext.is_empty() || !ciphertext.len().is_multiple_of(16) {
        return None;
    }
    let cipher = Aes128::new_from_slice(EAPI_KEY).ok()?;
    let mut out = ciphertext.to_vec();
    for chunk in out.as_chunks_mut::<16>().0 {
        let block = aes::Block::from_mut_slice(chunk);
        cipher.decrypt_block(block);
    }
    let pad = *out.last()? as usize;
    if pad == 0 || pad > 16 || pad > out.len() {
        return None;
    }
    if !out[out.len() - pad..].iter().all(|&b| b as usize == pad) {
        return None;
    }
    out.truncate(out.len() - pad);
    Some(out)
}

fn aes_128_ecb_encrypt_pkcs7(plaintext: &[u8], key: &[u8; 16]) -> Vec<u8> {
    let cipher = Aes128::new_from_slice(key).expect("valid 16-byte AES-128 key");
    let pad_len = 16 - (plaintext.len() % 16);
    let mut buf = Vec::with_capacity(plaintext.len() + pad_len);
    buf.extend_from_slice(plaintext);
    buf.resize(plaintext.len() + pad_len, pad_len as u8);

    for chunk in buf.as_chunks_mut::<16>().0 {
        let block = aes::Block::from_mut_slice(chunk);
        cipher.encrypt_block(block);
    }
    buf
}

fn aes_cbc_encrypt_base64(plaintext: &[u8], key: &[u8; 16], iv: &[u8; 16]) -> String {
    let encrypted =
        Aes128CbcEnc::new(key.into(), iv.into()).encrypt_padded_vec_mut::<Pkcs7>(plaintext);
    BASE64.encode(encrypted)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn eapi_roundtrip_and_format() {
        let path = "/api/listen/together/status/get";
        let payload = r#"{"header":"{}"}"#;
        let hex_ct = eapi_encrypt(path, payload);
        assert!(!hex_ct.is_empty());
        assert_eq!(hex_ct.len() % 32, 0);
        assert!(hex_ct
            .chars()
            .all(|c| c.is_ascii_hexdigit() && !c.is_ascii_lowercase()));

        let raw = hex::decode(&hex_ct).unwrap();
        let dec = eapi_decrypt(&raw).unwrap();
        let text = String::from_utf8(dec).unwrap();
        assert!(text.starts_with(&format!("{path}{EAPI_SEP}{payload}{EAPI_SEP}")));
    }

    #[test]
    fn weapi_encrypt_outputs_base64_and_256_hex_key() {
        let (params, enc_sec_key) = weapi_encrypt(r#"{"csrf_token":""}"#);
        assert!(!params.is_empty());
        assert_eq!(enc_sec_key.len(), 256);
        assert!(enc_sec_key.chars().all(|c| c.is_ascii_hexdigit()));
    }

    #[test]
    fn eapi_decrypt_rejects_invalid_block_lengths() {
        assert!(eapi_decrypt(&[]).is_none());
        assert!(eapi_decrypt(&[1, 2, 3]).is_none());
    }
}

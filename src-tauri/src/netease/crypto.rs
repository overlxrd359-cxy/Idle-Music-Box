use aes::cipher::{block_padding::Pkcs7, BlockEncryptMut, KeyIvInit};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use num_bigint::BigUint;
use rand::Rng;

type Aes128CbcEnc = cbc::Encryptor<aes::Aes128>;

const PRESET_KEY: &[u8; 16] = b"0CoJUm6Qyw8W8jud";
const IV: &[u8; 16] = b"0102030405060708";
const BASE62: &[u8] = b"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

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

fn aes_cbc_encrypt_base64(plaintext: &[u8], key: &[u8; 16], iv: &[u8; 16]) -> String {
    let encrypted = Aes128CbcEnc::new(key.into(), iv.into())
        .encrypt_padded_vec_mut::<Pkcs7>(plaintext);
    BASE64.encode(encrypted)
}

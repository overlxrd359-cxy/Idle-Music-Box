#[cfg(any(unix, test))]
use std::collections::HashMap;
use std::fs;
use std::path::Path;
#[cfg(any(unix, test))]
use std::path::PathBuf;
#[cfg(any(unix, test))]
use std::sync::OnceLock;

#[cfg(any(unix, test))]
use aes::cipher::{block_padding::Pkcs7, BlockDecryptMut, BlockEncryptMut, KeyIvInit};
#[cfg(any(unix, test))]
use aes::Aes256;
use anyhow::{anyhow, Context, Result};
#[cfg(any(unix, test))]
use parking_lot::Mutex;
#[cfg(any(unix, test))]
use rand::rngs::OsRng;
#[cfg(any(unix, test))]
use rand::RngCore;
use serde::{de::DeserializeOwned, Serialize};
#[cfg(any(unix, test))]
use sha2::{Digest, Sha256};

use super::fs::{resolve_app_data_dir, write_atomic_private};

#[cfg(any(unix, test))]
type Aes256CbcEnc = cbc::Encryptor<Aes256>;
#[cfg(any(unix, test))]
type Aes256CbcDec = cbc::Decryptor<Aes256>;

#[cfg(any(unix, test))]
const MASTER_KEY_FILENAME: &str = "session_master.key";
#[cfg(any(unix, test))]
const MAGIC_FILEKEY_V1: &[u8; 9] = b"IMB_FK_V1";
#[cfg(any(unix, test))]
const MAGIC_FILEKEY_V2: &[u8; 9] = b"IMB_FK_V2";
const LEGACY_MAGIC_KC_V1: &[u8; 9] = b"IMB_KC_V1";
#[cfg(any(windows, test))]
const MAGIC_DPAPI_V1: &[u8; 12] = b"IMB_DPAPI_V1";

#[cfg(any(unix, test))]
static MASTER_KEY_CACHE: OnceLock<Mutex<HashMap<PathBuf, [u8; 32]>>> = OnceLock::new();

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SessionStorageMode {
    Encrypted,
    PrivatePlaintextFallback,
}

#[derive(Debug, PartialEq, Eq)]
pub enum SessionLoadOutcome<T> {
    Loaded(T),
    Empty,
    /// Encountered a v1.2.2–v1.3.3 macOS Keychain-encrypted blob (`IMB_KC_V1`).
    /// Removed cleanly without invoking macOS Login Keychain so the user gets zero password popups.
    LegacyKeychainCleared,
}

/// Load a named encrypted session from the per-user app data directory.
/// - `encrypted_filename`: e.g. `"netease_session.enc"` or `"qq_session.enc"`.
/// - `legacy_plaintext_filename`: optional fallback/migration plaintext file (e.g. `"netease_session.json"`).
pub fn load_named_session<T: DeserializeOwned + Serialize>(
    encrypted_filename: &str,
    legacy_plaintext_filename: Option<&str>,
) -> Result<SessionLoadOutcome<T>> {
    let dir = resolve_app_data_dir()?;
    load_named_session_from_dir(&dir, encrypted_filename, legacy_plaintext_filename)
}

/// Save a named session into encrypted local storage:
/// - Windows: native silent DPAPI (`IMB_DPAPI_V1`).
/// - macOS / Unix: `0o600` per-user `OsRng` master key + AES-256-CBC Encrypt-then-HMAC-SHA256
///   (`IMB_FK_V2`, backward-compatible with `IMB_FK_V1`), cached in process memory for zero OS
///   keychain password popups.
pub fn save_named_session<T: Serialize>(
    encrypted_filename: &str,
    legacy_plaintext_filename: Option<&str>,
    session: &T,
) -> Result<SessionStorageMode> {
    let dir = resolve_app_data_dir()?;
    save_named_session_to_dir(&dir, encrypted_filename, legacy_plaintext_filename, session)
}

/// Remove a named session file (and optional fallback file) on explicit logout.
pub fn remove_named_session(encrypted_filename: &str, legacy_plaintext_filename: Option<&str>) {
    let dir = match resolve_app_data_dir() {
        Ok(dir) => dir,
        Err(e) => {
            log::warn!("Cannot remove session files because app data dir is unavailable: {e}");
            return;
        }
    };
    let enc_path = dir.join(encrypted_filename);
    if enc_path.exists() {
        if let Err(e) = fs::remove_file(&enc_path) {
            log::warn!("Failed to remove session file {}: {e}", enc_path.display());
        }
    }
    if let Some(legacy_name) = legacy_plaintext_filename {
        let legacy_path = dir.join(legacy_name);
        if legacy_path.exists() {
            if let Err(e) = fs::remove_file(&legacy_path) {
                log::warn!(
                    "Failed to remove legacy session file {}: {e}",
                    legacy_path.display()
                );
            }
        }
    }
}

fn load_named_session_from_dir<T: DeserializeOwned + Serialize>(
    dir: &Path,
    encrypted_filename: &str,
    legacy_plaintext_filename: Option<&str>,
) -> Result<SessionLoadOutcome<T>> {
    let enc_path = dir.join(encrypted_filename);
    if enc_path.exists() {
        let raw = fs::read(&enc_path)?;
        if raw.starts_with(LEGACY_MAGIC_KC_V1) {
            log::info!(
                "Removing obsolete Keychain-backed session blob ({}) to avoid macOS Keychain prompts",
                enc_path.display()
            );
            if let Err(e) = fs::remove_file(&enc_path) {
                log::warn!("Failed to remove legacy Keychain session file: {e}");
            }
            return Ok(SessionLoadOutcome::LegacyKeychainCleared);
        }
        let plaintext = unprotect_bytes_in(dir, &raw)?;
        return Ok(SessionLoadOutcome::Loaded(serde_json::from_slice(
            &plaintext,
        )?));
    }

    if let Some(legacy_name) = legacy_plaintext_filename {
        let legacy_path = dir.join(legacy_name);
        if legacy_path.exists() {
            let content = fs::read_to_string(&legacy_path)?;
            let session: T = serde_json::from_str(&content)?;
            match save_named_session_to_dir(
                dir,
                encrypted_filename,
                legacy_plaintext_filename,
                &session,
            ) {
                Ok(SessionStorageMode::Encrypted) => {
                    if enc_path.exists() {
                        if let Err(e) = fs::remove_file(&legacy_path) {
                            log::warn!("Failed to remove migrated legacy session file: {e}");
                        }
                    }
                }
                Ok(SessionStorageMode::PrivatePlaintextFallback) => {
                    log::warn!("Loaded legacy plaintext session; keeping 0600 fallback file");
                }
                Err(e) => {
                    log::warn!("Failed to migrate legacy plaintext session: {e}");
                }
            }
            return Ok(SessionLoadOutcome::Loaded(session));
        }
    }

    Ok(SessionLoadOutcome::Empty)
}

fn save_named_session_to_dir<T: Serialize>(
    dir: &Path,
    encrypted_filename: &str,
    legacy_plaintext_filename: Option<&str>,
    session: &T,
) -> Result<SessionStorageMode> {
    fs::create_dir_all(dir)?;
    let plaintext = serde_json::to_vec_pretty(session)?;
    let enc_path = dir.join(encrypted_filename);
    let fallback_path = dir
        .join(legacy_plaintext_filename.unwrap_or(&format!("{encrypted_filename}.fallback.json")));

    match protect_bytes_in(dir, &plaintext) {
        Ok((protected, mode)) => {
            write_atomic_private(&enc_path, &protected)?;
            if fallback_path.exists() {
                if let Err(e) = fs::remove_file(&fallback_path) {
                    log::warn!("Failed to remove superseded fallback session file: {e}");
                }
            }
            Ok(mode)
        }
        Err(err) => {
            log::warn!(
                "Encrypted session protection unavailable ({err}); falling back to private 0600 session file"
            );
            write_atomic_private(&fallback_path, &plaintext)?;
            Ok(SessionStorageMode::PrivatePlaintextFallback)
        }
    }
}

// ---------- Encrypt-then-MAC (AES-256-CBC + RFC 2104 HMAC-SHA256) ----------

#[cfg(any(unix, test))]
fn derive_subkeys(master_key: &[u8; 32]) -> ([u8; 32], [u8; 32]) {
    let mut enc_hasher = Sha256::new();
    enc_hasher.update(master_key);
    enc_hasher.update(b"idle-music-box:session:enc:v2");
    let enc_key: [u8; 32] = enc_hasher.finalize().into();

    let mut mac_hasher = Sha256::new();
    mac_hasher.update(master_key);
    mac_hasher.update(b"idle-music-box:session:mac:v2");
    let mac_key: [u8; 32] = mac_hasher.finalize().into();

    (enc_key, mac_key)
}

/// Pure-Rust RFC 2104 HMAC-SHA256 using existing `sha2::Sha256` (zero extra dependencies).
#[cfg(any(unix, test))]
fn hmac_sha256(key: &[u8], chunks: &[&[u8]]) -> [u8; 32] {
    const BLOCK_SIZE: usize = 64;
    let mut block_key = [0u8; BLOCK_SIZE];
    if key.len() > BLOCK_SIZE {
        let digest = Sha256::digest(key);
        block_key[..32].copy_from_slice(&digest);
    } else {
        block_key[..key.len()].copy_from_slice(key);
    }

    let mut ipad = [0x36u8; BLOCK_SIZE];
    let mut opad = [0x5cu8; BLOCK_SIZE];
    for i in 0..BLOCK_SIZE {
        ipad[i] ^= block_key[i];
        opad[i] ^= block_key[i];
    }

    let mut inner = Sha256::new();
    inner.update(ipad);
    for chunk in chunks {
        inner.update(chunk);
    }
    let inner_digest = inner.finalize();

    let mut outer = Sha256::new();
    outer.update(opad);
    outer.update(inner_digest);
    outer.finalize().into()
}

#[cfg(any(unix, test))]
fn compute_mac_v2(mac_key: &[u8; 32], iv: &[u8; 16], ciphertext: &[u8]) -> [u8; 32] {
    hmac_sha256(mac_key, &[MAGIC_FILEKEY_V2, iv, ciphertext])
}

/// Legacy v1.3.4–v1.4.2 MAC kept exclusively for seamless read-only backward compatibility.
#[cfg(any(unix, test))]
fn compute_legacy_mac_v1(mac_key: &[u8; 32], iv: &[u8; 16], ciphertext: &[u8]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(mac_key);
    hasher.update(MAGIC_FILEKEY_V1);
    hasher.update(iv);
    hasher.update(ciphertext);
    hasher.finalize().into()
}

#[cfg(any(unix, test))]
fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

#[cfg(any(unix, test))]
pub fn encrypt_with_key(plaintext: &[u8], master_key: &[u8; 32]) -> Vec<u8> {
    let (enc_key, mac_key) = derive_subkeys(master_key);
    let mut iv = [0u8; 16];
    OsRng.fill_bytes(&mut iv);

    let ciphertext =
        Aes256CbcEnc::new(&enc_key.into(), &iv.into()).encrypt_padded_vec_mut::<Pkcs7>(plaintext);
    let tag = compute_mac_v2(&mac_key, &iv, &ciphertext);

    let mut out = Vec::with_capacity(MAGIC_FILEKEY_V2.len() + 16 + 32 + ciphertext.len());
    out.extend_from_slice(MAGIC_FILEKEY_V2);
    out.extend_from_slice(&iv);
    out.extend_from_slice(&tag);
    out.extend_from_slice(&ciphertext);
    out
}

#[cfg(any(unix, test))]
pub fn decrypt_with_key(blob: &[u8], master_key: &[u8; 32]) -> Result<Vec<u8>> {
    const MAGIC_LEN: usize = 9;
    let header_len = MAGIC_LEN + 16 + 32;
    if blob.len() < header_len {
        return Err(anyhow!("Invalid encrypted session header"));
    }

    let magic = &blob[..MAGIC_LEN];
    let is_v2 = if magic == MAGIC_FILEKEY_V2 {
        true
    } else if magic == MAGIC_FILEKEY_V1 {
        false
    } else {
        return Err(anyhow!("Invalid encrypted session header"));
    };

    let iv_start = MAGIC_LEN;
    let tag_start = iv_start + 16;
    let ct_start = tag_start + 32;

    let mut iv = [0u8; 16];
    iv.copy_from_slice(&blob[iv_start..tag_start]);
    let tag = &blob[tag_start..ct_start];
    let ciphertext = &blob[ct_start..];

    let (enc_key, mac_key) = derive_subkeys(master_key);
    let expected_tag = if is_v2 {
        compute_mac_v2(&mac_key, &iv, ciphertext)
    } else {
        compute_legacy_mac_v1(&mac_key, &iv, ciphertext)
    };
    if !constant_time_eq(tag, &expected_tag) {
        return Err(anyhow!("Session integrity verification failed"));
    }

    Aes256CbcDec::new(&enc_key.into(), &iv.into())
        .decrypt_padded_vec_mut::<Pkcs7>(ciphertext)
        .map_err(|_| anyhow!("Session decryption failed"))
}

// ---------- Platform Protection Backends ----------

#[cfg(any(unix, test))]
fn get_or_create_file_master_key(dir: &Path) -> Result<[u8; 32]> {
    let cache = MASTER_KEY_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    if let Some(&cached) = cache.lock().get(dir) {
        return Ok(cached);
    }

    let key_path = dir.join(MASTER_KEY_FILENAME);
    if key_path.exists() {
        let raw = fs::read_to_string(&key_path)
            .with_context(|| format!("Failed to read master key {}", key_path.display()))?;
        let bytes = hex::decode(raw.trim()).context("Invalid hex in local session master key")?;
        if bytes.len() == 32 {
            let mut key = [0u8; 32];
            key.copy_from_slice(&bytes);
            cache.lock().insert(dir.to_path_buf(), key);
            return Ok(key);
        }
        return Err(anyhow!("Unexpected key length in local session master key"));
    }

    let mut key = [0u8; 32];
    OsRng.fill_bytes(&mut key);
    write_atomic_private(&key_path, hex::encode(key).as_bytes())?;
    cache.lock().insert(dir.to_path_buf(), key);
    Ok(key)
}

#[cfg(unix)]
fn protect_bytes_in(dir: &Path, plaintext: &[u8]) -> Result<(Vec<u8>, SessionStorageMode)> {
    let key = get_or_create_file_master_key(dir)?;
    Ok((
        encrypt_with_key(plaintext, &key),
        SessionStorageMode::Encrypted,
    ))
}

#[cfg(unix)]
fn unprotect_bytes_in(dir: &Path, blob: &[u8]) -> Result<Vec<u8>> {
    let key = get_or_create_file_master_key(dir)?;
    decrypt_with_key(blob, &key)
}

#[cfg(any(windows, test))]
fn wrap_dpapi_blob(raw_dpapi: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(MAGIC_DPAPI_V1.len() + raw_dpapi.len());
    out.extend_from_slice(MAGIC_DPAPI_V1);
    out.extend_from_slice(raw_dpapi);
    out
}

#[cfg(any(windows, test))]
fn unwrap_dpapi_blob(blob: &[u8]) -> Result<&[u8]> {
    if blob.len() <= MAGIC_DPAPI_V1.len() || &blob[..MAGIC_DPAPI_V1.len()] != MAGIC_DPAPI_V1 {
        return Err(anyhow!("Unsupported Windows session blob format"));
    }
    Ok(&blob[MAGIC_DPAPI_V1.len()..])
}

#[cfg(windows)]
fn protect_bytes_in(_dir: &Path, plaintext: &[u8]) -> Result<(Vec<u8>, SessionStorageMode)> {
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{
        CryptProtectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    let input = CRYPT_INTEGER_BLOB {
        cbData: plaintext.len().try_into().context("Session too large")?,
        pbData: plaintext.as_ptr() as *mut u8,
    };
    let mut output = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: std::ptr::null_mut(),
    };

    // SAFETY: `input` points to valid `plaintext` memory for the duration of the call;
    // on success Windows allocates `output.pbData` which we copy and release via `LocalFree`.
    let ok = unsafe {
        CryptProtectData(
            &input,
            std::ptr::null(),
            std::ptr::null(),
            std::ptr::null_mut(),
            std::ptr::null(),
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut output,
        )
    };
    if ok == 0 || output.pbData.is_null() {
        return Err(anyhow!("Windows DPAPI CryptProtectData failed"));
    }

    let protected = unsafe {
        let slice = std::slice::from_raw_parts(output.pbData, output.cbData as usize);
        let out = wrap_dpapi_blob(slice);
        LocalFree(output.pbData as _);
        out
    };
    Ok((protected, SessionStorageMode::Encrypted))
}

#[cfg(windows)]
fn unprotect_bytes_in(_dir: &Path, blob: &[u8]) -> Result<Vec<u8>> {
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{
        CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    let payload = unwrap_dpapi_blob(blob)?;

    let input = CRYPT_INTEGER_BLOB {
        cbData: payload.len().try_into().context("Session blob too large")?,
        pbData: payload.as_ptr() as *mut u8,
    };
    let mut output = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: std::ptr::null_mut(),
    };

    // SAFETY: `input` references `payload` for the duration of the call; `output.pbData`
    // is allocated by Windows on success and freed via `LocalFree` after copying.
    let ok = unsafe {
        CryptUnprotectData(
            &input,
            std::ptr::null_mut(),
            std::ptr::null(),
            std::ptr::null_mut(),
            std::ptr::null(),
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut output,
        )
    };
    if ok == 0 || output.pbData.is_null() {
        return Err(anyhow!("Windows DPAPI CryptUnprotectData failed"));
    }

    let plaintext = unsafe {
        let slice = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
        LocalFree(output.pbData as _);
        slice
    };
    Ok(plaintext)
}

#[cfg(test)]
mod tests {
    use super::*;

    const NCM_ENC: &str = "netease_session.enc";
    const NCM_LEGACY: &str = "netease_session.json";
    #[cfg(unix)]
    const QQ_ENC: &str = "qq_session.enc";

    #[derive(Debug, Default, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
    struct DummySession {
        token: String,
    }

    #[test]
    fn aes_etm_core_roundtrip_and_tamper_detection() {
        let mut key = [0u8; 32];
        for (i, b) in key.iter_mut().enumerate() {
            *b = (i as u8).wrapping_mul(7).wrapping_add(3);
        }

        let payload = br#"{"cookies":{"MUSIC_U":"secret-token-123"}}"#;
        let enc1 = encrypt_with_key(payload, &key);
        let enc2 = encrypt_with_key(payload, &key);

        assert_ne!(enc1, enc2);
        assert!(enc1.starts_with(MAGIC_FILEKEY_V2));
        assert_eq!(decrypt_with_key(&enc1, &key).unwrap(), payload);
        assert_eq!(decrypt_with_key(&enc2, &key).unwrap(), payload);

        let mut tampered = enc1.clone();
        let last = tampered.len() - 1;
        tampered[last] ^= 0x01;
        assert!(decrypt_with_key(&tampered, &key).is_err());

        let mut wrong_key = key;
        wrong_key[0] ^= 0xFF;
        assert!(decrypt_with_key(&enc1, &wrong_key).is_err());
    }

    #[test]
    fn hmac_sha256_matches_rfc4231_official_test_vectors() {
        // RFC 4231 Test Case 1
        let tc1 = hmac_sha256(&[0x0b; 20], &[b"Hi There"]);
        assert_eq!(
            hex::encode(tc1),
            "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7"
        );

        // RFC 4231 Test Case 2 (also exercises multi-chunk streaming input)
        let tc2 = hmac_sha256(b"Jefe", &[b"what do ya want ", b"for nothing?"]);
        assert_eq!(
            hex::encode(tc2),
            "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"
        );

        // RFC 4231 Test Case 3
        let tc3 = hmac_sha256(&[0xaa; 20], &[&[0xdd; 50]]);
        assert_eq!(
            hex::encode(tc3),
            "773ea91e36800e46854db8ebd09181a72959098b3ef8c122d9635514ced565fe"
        );

        // RFC 4231 Test Case 6 (key longer than 64-byte SHA-256 block size)
        let tc6 = hmac_sha256(
            &[0xaa; 131],
            &[b"Test Using Larger Than Block-Size Key - Hash Key First"],
        );
        assert_eq!(
            hex::encode(tc6),
            "60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54"
        );
    }

    #[test]
    fn decrypt_with_key_remains_backward_compatible_with_legacy_v1_blobs() {
        let mut key = [0u8; 32];
        for (i, b) in key.iter_mut().enumerate() {
            *b = (i as u8).wrapping_mul(11).wrapping_add(5);
        }
        let payload = br#"{"cookies":{"MUSIC_U":"legacy-v1-token"}}"#;

        let (enc_key, mac_key) = derive_subkeys(&key);
        let iv = [0x42u8; 16];
        let ciphertext =
            Aes256CbcEnc::new(&enc_key.into(), &iv.into()).encrypt_padded_vec_mut::<Pkcs7>(payload);
        let legacy_tag = compute_legacy_mac_v1(&mac_key, &iv, &ciphertext);

        let mut v1_blob = Vec::with_capacity(MAGIC_FILEKEY_V1.len() + 16 + 32 + ciphertext.len());
        v1_blob.extend_from_slice(MAGIC_FILEKEY_V1);
        v1_blob.extend_from_slice(&iv);
        v1_blob.extend_from_slice(&legacy_tag);
        v1_blob.extend_from_slice(&ciphertext);

        assert_eq!(decrypt_with_key(&v1_blob, &key).unwrap(), payload);

        let mut tampered_v1 = v1_blob.clone();
        let last = tampered_v1.len() - 1;
        tampered_v1[last] ^= 0x80;
        assert!(decrypt_with_key(&tampered_v1, &key).is_err());
    }

    #[test]
    fn load_session_distinguishes_empty_dir_from_corrupt_file_and_legacy_keychain() {
        let tmp = tempfile::tempdir().unwrap();

        let missing =
            load_named_session_from_dir::<DummySession>(tmp.path(), NCM_ENC, Some(NCM_LEGACY))
                .unwrap();
        assert_eq!(missing, SessionLoadOutcome::Empty);

        let mut legacy_kc = Vec::from(LEGACY_MAGIC_KC_V1.as_slice());
        legacy_kc.extend_from_slice(&[0u8; 64]);
        fs::write(tmp.path().join(NCM_ENC), &legacy_kc).unwrap();
        let migrated =
            load_named_session_from_dir::<DummySession>(tmp.path(), NCM_ENC, Some(NCM_LEGACY))
                .unwrap();
        assert_eq!(migrated, SessionLoadOutcome::LegacyKeychainCleared);
        assert!(!tmp.path().join(NCM_ENC).exists());

        fs::write(tmp.path().join(NCM_ENC), b"corrupt-bytes").unwrap();
        assert!(
            load_named_session_from_dir::<DummySession>(tmp.path(), NCM_ENC, Some(NCM_LEGACY))
                .is_err()
        );

        fs::remove_file(tmp.path().join(NCM_ENC)).unwrap();
        fs::write(tmp.path().join(NCM_LEGACY), b"{not-json").unwrap();
        assert!(
            load_named_session_from_dir::<DummySession>(tmp.path(), NCM_ENC, Some(NCM_LEGACY))
                .is_err()
        );
    }

    #[test]
    fn multi_provider_sessions_are_isolated_and_encrypted_roundtrip() {
        let tmp = tempfile::tempdir().unwrap();

        let key1 = get_or_create_file_master_key(tmp.path()).unwrap();
        let key2 = get_or_create_file_master_key(tmp.path()).unwrap();
        assert_eq!(key1, key2);

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let ncm_orig = DummySession {
                token: "music-u-sample".into(),
            };
            let qq_orig = DummySession {
                token: "Q_H_L_qq-sample".into(),
            };
            let key_path = tmp.path().join(MASTER_KEY_FILENAME);
            let mode = fs::metadata(&key_path).unwrap().permissions().mode() & 0o777;
            assert_eq!(mode, 0o600);

            assert_eq!(
                save_named_session_to_dir(tmp.path(), NCM_ENC, Some(NCM_LEGACY), &ncm_orig)
                    .unwrap(),
                SessionStorageMode::Encrypted
            );
            assert_eq!(
                save_named_session_to_dir(tmp.path(), QQ_ENC, None, &qq_orig).unwrap(),
                SessionStorageMode::Encrypted
            );

            assert_eq!(
                load_named_session_from_dir::<DummySession>(tmp.path(), NCM_ENC, Some(NCM_LEGACY))
                    .unwrap(),
                SessionLoadOutcome::Loaded(ncm_orig)
            );
            assert_eq!(
                load_named_session_from_dir::<DummySession>(tmp.path(), QQ_ENC, None).unwrap(),
                SessionLoadOutcome::Loaded(qq_orig)
            );
        }
    }

    #[test]
    fn dpapi_blob_framing_roundtrip_and_rejects_bad_magic_or_empty_payload() {
        let raw = b"\x01\x02\x03\x04dpapi-ciphertext";
        let wrapped = wrap_dpapi_blob(raw);
        assert!(wrapped.starts_with(MAGIC_DPAPI_V1));
        assert_eq!(unwrap_dpapi_blob(&wrapped).unwrap(), raw);
        assert!(unwrap_dpapi_blob(MAGIC_DPAPI_V1).is_err());
        assert!(unwrap_dpapi_blob(b"IMB_DPAPI").is_err());
        let mut bad_magic = wrapped.clone();
        bad_magic[0] ^= 0xFF;
        assert!(unwrap_dpapi_blob(&bad_magic).is_err());
    }
}

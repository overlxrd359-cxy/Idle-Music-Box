#[cfg(any(unix, test))]
use std::collections::HashMap;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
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

#[cfg(any(unix, test))]
type Aes256CbcEnc = cbc::Encryptor<Aes256>;
#[cfg(any(unix, test))]
type Aes256CbcDec = cbc::Decryptor<Aes256>;

const ENCRYPTED_FILENAME: &str = "netease_session.enc";
const LEGACY_PLAINTEXT_FILENAME: &str = "netease_session.json";
#[cfg(any(unix, test))]
const MASTER_KEY_FILENAME: &str = "session_master.key";
#[cfg(any(unix, test))]
const MAGIC_FILEKEY_V1: &[u8; 9] = b"IMB_FK_V1";
#[cfg(any(unix, test))]
const LEGACY_MAGIC_KC_V1: &[u8; 9] = b"IMB_KC_V1";
#[cfg(any(windows, test))]
const MAGIC_DPAPI_V1: &[u8; 12] = b"IMB_DPAPI_V1";

static TMP_SEQ: AtomicU64 = AtomicU64::new(0);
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

pub fn app_data_dir() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(std::env::temp_dir);
    let dir = base.join("idle-music-box");
    if let Err(e) = fs::create_dir_all(&dir) {
        log::warn!("Failed to create app data dir {}: {e}", dir.display());
    }
    dir
}

/// Load a persisted session from the default app data directory.
/// - Returns `Ok(SessionLoadOutcome::Empty)` when no session file exists yet.
/// - Returns `Ok(SessionLoadOutcome::LegacyKeychainCleared)` when an obsolete macOS Keychain
///   session blob (`IMB_KC_V1`) is cleared to migrate to zero-popup local encryption.
/// - Returns `Err(...)` when an existing session file cannot be read, decrypted, or parsed.
pub fn load_session<T: DeserializeOwned + Serialize>() -> Result<SessionLoadOutcome<T>> {
    load_session_from_dir(&app_data_dir())
}

/// Save a session into encrypted local storage:
/// - Windows: native silent DPAPI (`IMB_DPAPI_V1`).
/// - macOS / Unix: `0o600` per-user `OsRng` master key + AES-256-CBC Encrypt-then-MAC (`IMB_FK_V1`),
///   cached in process memory for zero OS keychain password popups.
pub fn save_session<T: Serialize>(session: &T) -> Result<SessionStorageMode> {
    save_session_to_dir(&app_data_dir(), session)
}

fn load_session_from_dir<T: DeserializeOwned + Serialize>(
    dir: &Path,
) -> Result<SessionLoadOutcome<T>> {
    let enc_path = dir.join(ENCRYPTED_FILENAME);
    if enc_path.exists() {
        let raw = fs::read(&enc_path)?;
        #[cfg(any(unix, test))]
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

    // Seamless one-time migration from v1.2.1 legacy plaintext JSON
    let legacy_path = dir.join(LEGACY_PLAINTEXT_FILENAME);
    if legacy_path.exists() {
        let content = fs::read_to_string(&legacy_path)?;
        let session: T = serde_json::from_str(&content)?;
        match save_session_to_dir(dir, &session) {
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

    Ok(SessionLoadOutcome::Empty)
}

fn save_session_to_dir<T: Serialize>(dir: &Path, session: &T) -> Result<SessionStorageMode> {
    fs::create_dir_all(dir)?;
    let plaintext = serde_json::to_vec_pretty(session)?;
    let enc_path = dir.join(ENCRYPTED_FILENAME);
    let legacy_path = dir.join(LEGACY_PLAINTEXT_FILENAME);

    match protect_bytes_in(dir, &plaintext) {
        Ok((protected, mode)) => {
            write_atomic_private(&enc_path, &protected)?;
            if legacy_path.exists() {
                if let Err(e) = fs::remove_file(&legacy_path) {
                    log::warn!("Failed to remove superseded legacy session file: {e}");
                }
            }
            Ok(mode)
        }
        Err(err) => {
            log::warn!(
                "Encrypted session protection unavailable ({err}); falling back to private 0600 session file"
            );
            write_atomic_private(&legacy_path, &plaintext)?;
            Ok(SessionStorageMode::PrivatePlaintextFallback)
        }
    }
}

/// Write bytes atomically using a unique temporary file with `0o600` permissions on Unix.
pub fn write_atomic_private(target: &Path, bytes: &[u8]) -> Result<()> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }

    let pid = std::process::id();
    let seq = TMP_SEQ.fetch_add(1, Ordering::Relaxed);
    let file_name = target
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("session");
    let tmp_path = target.with_file_name(format!(".{file_name}.{pid}.{seq}.tmp"));

    let write_res = (|| -> Result<()> {
        let mut opts = OpenOptions::new();
        opts.write(true).create_new(true);
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            opts.mode(0o600);
        }
        let mut file = opts
            .open(&tmp_path)
            .with_context(|| format!("Failed to create temp file {}", tmp_path.display()))?;
        file.write_all(bytes)?;
        file.sync_all()?;
        Ok(())
    })();

    if let Err(err) = write_res {
        let _ = fs::remove_file(&tmp_path);
        return Err(err);
    }

    if let Err(err) = fs::rename(&tmp_path, target) {
        // On Windows, `fs::rename` may fail if destination already exists; replace safely.
        #[cfg(windows)]
        {
            if target.exists() {
                let _ = fs::remove_file(target);
                if fs::rename(&tmp_path, target).is_ok() {
                    return Ok(());
                }
            }
        }
        let _ = fs::remove_file(&tmp_path);
        return Err(err.into());
    }

    Ok(())
}

// ---------- Encrypt-then-MAC (AES-256-CBC + SHA-256 MAC) ----------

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

#[cfg(any(unix, test))]
fn compute_mac(mac_key: &[u8; 32], iv: &[u8; 16], ciphertext: &[u8]) -> [u8; 32] {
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
    let tag = compute_mac(&mac_key, &iv, &ciphertext);

    let mut out = Vec::with_capacity(MAGIC_FILEKEY_V1.len() + 16 + 32 + ciphertext.len());
    out.extend_from_slice(MAGIC_FILEKEY_V1);
    out.extend_from_slice(&iv);
    out.extend_from_slice(&tag);
    out.extend_from_slice(&ciphertext);
    out
}

#[cfg(any(unix, test))]
pub fn decrypt_with_key(blob: &[u8], master_key: &[u8; 32]) -> Result<Vec<u8>> {
    let header_len = MAGIC_FILEKEY_V1.len() + 16 + 32;
    if blob.len() < header_len || &blob[..MAGIC_FILEKEY_V1.len()] != MAGIC_FILEKEY_V1 {
        return Err(anyhow!("Invalid encrypted session header"));
    }

    let iv_start = MAGIC_FILEKEY_V1.len();
    let tag_start = iv_start + 16;
    let ct_start = tag_start + 32;

    let mut iv = [0u8; 16];
    iv.copy_from_slice(&blob[iv_start..tag_start]);
    let tag = &blob[tag_start..ct_start];
    let ciphertext = &blob[ct_start..];

    let (enc_key, mac_key) = derive_subkeys(master_key);
    let expected_tag = compute_mac(&mac_key, &iv, ciphertext);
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

        // Fresh random IV produces distinct ciphertexts
        assert_ne!(enc1, enc2);
        assert_eq!(decrypt_with_key(&enc1, &key).unwrap(), payload);
        assert_eq!(decrypt_with_key(&enc2, &key).unwrap(), payload);

        // Tampered ciphertext must fail MAC verification
        let mut tampered = enc1.clone();
        let last = tampered.len() - 1;
        tampered[last] ^= 0x01;
        assert!(decrypt_with_key(&tampered, &key).is_err());

        // Wrong key must fail MAC verification
        let mut wrong_key = key;
        wrong_key[0] ^= 0xFF;
        assert!(decrypt_with_key(&enc1, &wrong_key).is_err());
    }

    #[test]
    fn atomic_private_write_sets_owner_only_permissions_on_unix() {
        let tmp = tempfile::tempdir().unwrap();
        let target = tmp.path().join("netease_session.enc");
        write_atomic_private(&target, b"hello-secret").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"hello-secret");

        // Overwrite existing file cleanly
        write_atomic_private(&target, b"updated-secret").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"updated-secret");

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mode = fs::metadata(&target).unwrap().permissions().mode() & 0o777;
            assert_eq!(mode, 0o600);
        }
    }

    #[test]
    fn load_session_distinguishes_empty_dir_from_corrupt_file_and_legacy_keychain() {
        let tmp = tempfile::tempdir().unwrap();

        // 1. Clean first launch: no session file -> Empty
        let missing = load_session_from_dir::<DummySession>(tmp.path()).unwrap();
        assert_eq!(missing, SessionLoadOutcome::Empty);

        // 2. Legacy v1.2.2-v1.3.3 macOS Keychain blob -> cleared cleanly without prompting
        let mut legacy_kc = Vec::from(LEGACY_MAGIC_KC_V1.as_slice());
        legacy_kc.extend_from_slice(&[0u8; 64]);
        fs::write(tmp.path().join(ENCRYPTED_FILENAME), &legacy_kc).unwrap();
        let migrated = load_session_from_dir::<DummySession>(tmp.path()).unwrap();
        assert_eq!(migrated, SessionLoadOutcome::LegacyKeychainCleared);
        assert!(!tmp.path().join(ENCRYPTED_FILENAME).exists());

        // 3. Corrupt encrypted session -> Err (must not silently collapse into Empty)
        fs::write(tmp.path().join(ENCRYPTED_FILENAME), b"corrupt-bytes").unwrap();
        assert!(load_session_from_dir::<DummySession>(tmp.path()).is_err());

        // 4. Corrupt legacy JSON -> Err
        fs::remove_file(tmp.path().join(ENCRYPTED_FILENAME)).unwrap();
        fs::write(tmp.path().join(LEGACY_PLAINTEXT_FILENAME), b"{not-json").unwrap();
        assert!(load_session_from_dir::<DummySession>(tmp.path()).is_err());
    }

    #[test]
    fn private_file_key_session_roundtrip_sets_0600_key_and_caches_in_memory() {
        let tmp = tempfile::tempdir().unwrap();
        let original = DummySession {
            token: "music-u-sample".into(),
        };

        let key1 = get_or_create_file_master_key(tmp.path()).unwrap();
        let key2 = get_or_create_file_master_key(tmp.path()).unwrap();
        assert_eq!(key1, key2);

        let key_path = tmp.path().join(MASTER_KEY_FILENAME);
        assert!(key_path.exists());
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mode = fs::metadata(&key_path).unwrap().permissions().mode() & 0o777;
            assert_eq!(mode, 0o600);
        }

        #[cfg(unix)]
        {
            let mode = save_session_to_dir(tmp.path(), &original).unwrap();
            assert_eq!(mode, SessionStorageMode::Encrypted);
            let loaded = load_session_from_dir::<DummySession>(tmp.path()).unwrap();
            assert_eq!(loaded, SessionLoadOutcome::Loaded(original));
        }
    }

    #[test]
    fn dpapi_blob_framing_roundtrip_and_rejects_bad_magic_or_empty_payload() {
        let raw = b"\x01\x02\x03\x04dpapi-ciphertext";
        let wrapped = wrap_dpapi_blob(raw);
        assert!(wrapped.starts_with(MAGIC_DPAPI_V1));
        assert_eq!(unwrap_dpapi_blob(&wrapped).unwrap(), raw);

        // Empty payload after magic header must be rejected
        assert!(unwrap_dpapi_blob(MAGIC_DPAPI_V1).is_err());

        // Truncated header or wrong magic must be rejected
        assert!(unwrap_dpapi_blob(b"IMB_DPAPI").is_err());
        let mut bad_magic = wrapped.clone();
        bad_magic[0] ^= 0xFF;
        assert!(unwrap_dpapi_blob(&bad_magic).is_err());
    }
}

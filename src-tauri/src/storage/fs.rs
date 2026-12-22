use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use anyhow::{Context, Result};

static TMP_SEQ: AtomicU64 = AtomicU64::new(0);

/// Returns the per-user application data directory (`.../idle-music-box`), creating it if needed.
pub fn app_data_dir() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(std::env::temp_dir);
    let dir = base.join("idle-music-box");
    if let Err(e) = fs::create_dir_all(&dir) {
        log::warn!("Failed to create app data dir {}: {e}", dir.display());
    }
    dir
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
        .unwrap_or("data");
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn atomic_private_write_sets_owner_only_permissions_on_unix() {
        let tmp = tempfile::tempdir().unwrap();
        let target = tmp.path().join("secret.enc");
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
}

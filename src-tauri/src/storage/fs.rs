use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use anyhow::{Context, Result};

static TMP_SEQ: AtomicU64 = AtomicU64::new(0);

/// Resolve the per-user application data directory (`.../idle-music-box`) without silently
/// falling back to a shared temp directory. Used by sensitive storage (encrypted sessions & keys).
pub fn resolve_app_data_dir() -> Result<PathBuf> {
    let base = dirs::data_local_dir()
        .ok_or_else(|| anyhow::anyhow!("OS local application data directory is unavailable"))?;
    let dir = base.join("idle-music-box");
    fs::create_dir_all(&dir)
        .with_context(|| format!("Failed to create app data dir {}", dir.display()))?;
    Ok(dir)
}

/// Returns the per-user application data directory (`.../idle-music-box`), creating it if needed.
/// Non-sensitive callers fall back to `temp_dir` with an explicit error log if OS data dir is unavailable.
pub fn app_data_dir() -> PathBuf {
    match resolve_app_data_dir() {
        Ok(dir) => dir,
        Err(err) => {
            log::error!(
                "App data directory unavailable ({err}); falling back to temp_dir for non-secret storage"
            );
            let dir = std::env::temp_dir().join("idle-music-box");
            if let Err(e) = fs::create_dir_all(&dir) {
                log::warn!(
                    "Failed to create fallback app data dir {}: {e}",
                    dir.display()
                );
            }
            dir
        }
    }
}

/// Replace `dst` with `src` atomically where supported.
/// On Windows, if direct rename fails because `dst` already exists, moves `dst` to a
/// sibling `.bak` file first and restores it if renaming `src -> dst` fails, preventing data loss.
pub fn replace_file_safely(src: &Path, dst: &Path) -> Result<()> {
    match fs::rename(src, dst) {
        Ok(()) => Ok(()),
        Err(err) => {
            #[cfg(windows)]
            {
                if dst.exists() {
                    return replace_file_with_backup(src, dst);
                }
            }
            let _ = fs::remove_file(src);
            Err(err).with_context(|| {
                format!("Failed to replace {} with {}", dst.display(), src.display())
            })
        }
    }
}

#[cfg(any(windows, test))]
fn replace_file_with_backup(src: &Path, dst: &Path) -> Result<()> {
    let pid = std::process::id();
    let seq = TMP_SEQ.fetch_add(1, Ordering::Relaxed);
    let file_name = dst.file_name().and_then(|n| n.to_str()).unwrap_or("data");
    let bak_path = dst.with_file_name(format!(".{file_name}.{pid}.{seq}.bak"));

    if let Err(err) = fs::rename(dst, &bak_path) {
        let _ = fs::remove_file(src);
        return Err(err).with_context(|| {
            format!(
                "Failed to stage backup {} before replacing {}",
                bak_path.display(),
                dst.display()
            )
        });
    }

    match fs::rename(src, dst) {
        Ok(()) => {
            if let Err(e) = fs::remove_file(&bak_path) {
                log::warn!(
                    "Failed to remove backup file {} after replacement: {e}",
                    bak_path.display()
                );
            }
            Ok(())
        }
        Err(err) => {
            if let Err(restore_err) = fs::rename(&bak_path, dst) {
                log::error!(
                    "Failed to restore backup {} -> {} after replace failure: {restore_err}",
                    bak_path.display(),
                    dst.display()
                );
            }
            let _ = fs::remove_file(src);
            Err(err).with_context(|| {
                format!(
                    "Failed to move {} into {} (original file restored)",
                    src.display(),
                    dst.display()
                )
            })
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

    replace_file_safely(&tmp_path, target)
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

    #[test]
    fn replace_file_with_backup_replaces_cleanly_and_cleans_bak() {
        let tmp = tempfile::tempdir().unwrap();
        let dst = tmp.path().join("track.flac");
        let src = tmp.path().join("track.flac.part");
        fs::write(&dst, b"old-audio-bytes").unwrap();
        fs::write(&src, b"new-audio-bytes").unwrap();

        replace_file_with_backup(&src, &dst).unwrap();
        assert_eq!(fs::read(&dst).unwrap(), b"new-audio-bytes");
        assert!(!src.exists());

        let remaining: Vec<_> = fs::read_dir(tmp.path())
            .unwrap()
            .filter_map(|e| e.ok())
            .collect();
        assert_eq!(remaining.len(), 1, "no leftover .bak files should remain");
    }

    #[test]
    fn replace_file_with_backup_restores_original_target_on_failure() {
        let tmp = tempfile::tempdir().unwrap();
        let dst = tmp.path().join("session.enc");
        let missing_src = tmp.path().join("nonexistent.tmp");
        fs::write(&dst, b"precious-original-session").unwrap();

        let err = replace_file_with_backup(&missing_src, &dst);
        assert!(err.is_err());
        assert_eq!(
            fs::read(&dst).unwrap(),
            b"precious-original-session",
            "original target must be restored intact when replacement fails"
        );
    }
}

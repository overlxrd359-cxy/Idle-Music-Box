use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::SystemTime;

use anyhow::{Context, Result};
use parking_lot::Mutex as SyncMutex;
use reqwest::Client;
use serde::Serialize;

const MAX_CACHE_BYTES: u64 = 500 * 1024 * 1024; // 500 MB true LRU disk cache cap
const MIN_VALID_AUDIO_BYTES: u64 = 8192;

static PART_SEQ: AtomicU64 = AtomicU64::new(0);
static PRUNE_LOCK: OnceLock<SyncMutex<()>> = OnceLock::new();
static TRACK_LOCKS: OnceLock<SyncMutex<HashMap<i64, Arc<tokio::sync::Mutex<()>>>>> =
    OnceLock::new();

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CacheStats {
    pub file_count: usize,
    pub total_bytes: u64,
    pub max_bytes: u64,
}

fn is_part_file(path: &Path) -> bool {
    path.extension().and_then(|e| e.to_str()) == Some("part")
}

fn track_download_lock(track_id: i64) -> Arc<tokio::sync::Mutex<()>> {
    let map = TRACK_LOCKS.get_or_init(|| SyncMutex::new(HashMap::new()));
    let mut guard = map.lock();
    // Periodically clear uncontended entries so the lock map stays tiny over long sessions.
    if guard.len() > 256 {
        guard.retain(|_, v| Arc::strong_count(v) > 1);
    }
    guard
        .entry(track_id)
        .or_insert_with(|| Arc::new(tokio::sync::Mutex::new(())))
        .clone()
}

/// Update a cached file's modification timestamp on read hits so pruning implements true LRU.
fn touch_mtime(path: &Path) {
    if let Ok(file) = fs::OpenOptions::new().write(true).open(path) {
        let _ = file.set_modified(SystemTime::now());
    }
}

pub fn get_cache_stats() -> CacheStats {
    get_cache_stats_in(&cache_dir(), MAX_CACHE_BYTES)
}

pub fn get_cache_stats_in(dir: &Path, max_bytes: u64) -> CacheStats {
    let mut file_count = 0usize;
    let mut total_bytes = 0u64;
    if let Ok(read) = fs::read_dir(dir) {
        for entry in read.flatten() {
            let path = entry.path();
            if is_part_file(&path) {
                continue;
            }
            if let Ok(meta) = entry.metadata() {
                if meta.is_file() {
                    file_count += 1;
                    total_bytes = total_bytes.saturating_add(meta.len());
                }
            }
        }
    }
    CacheStats {
        file_count,
        total_bytes,
        max_bytes,
    }
}

pub fn clear_audio_cache() -> CacheStats {
    let _guard = PRUNE_LOCK.get_or_init(|| SyncMutex::new(())).lock();
    let dir = cache_dir();
    if let Ok(read) = fs::read_dir(&dir) {
        for entry in read.flatten() {
            let p = entry.path();
            if p.is_file() && !is_part_file(&p) {
                let _ = fs::remove_file(p);
            }
        }
    }
    get_cache_stats_in(&dir, MAX_CACHE_BYTES)
}

pub fn cache_dir() -> PathBuf {
    let base = dirs::cache_dir().unwrap_or_else(std::env::temp_dir);
    let dir = base.join("idle-music-box").join("audio_cache");
    let _ = fs::create_dir_all(&dir);
    dir
}

/// Download an online audio URL into a local cached file so `symphonia` gets
/// 100% instant, zero-stall accurate Seek, Gapless, and Crossfade support.
///
/// Concurrency-safe:
/// - Per-`track_id` async lock deduplicates simultaneous downloads of the same track.
/// - Writes go to a unique `.part` file before atomic rename to `target`.
/// - Cache hits refresh `mtime` for true LRU eviction order.
pub async fn ensure_cached_audio(client: &Client, track_id: i64, url: &str) -> Result<String> {
    let ext = url
        .split('?')
        .next()
        .and_then(|s| s.rsplit('.').next())
        .filter(|e| {
            matches!(
                e.to_lowercase().as_str(),
                "mp3" | "flac" | "m4a" | "ogg" | "wav" | "aac"
            )
        })
        .unwrap_or("mp3");

    let dir = cache_dir();
    let target = dir.join(format!("ncm_{track_id}.{ext}"));

    if is_valid_cached_file(&target) {
        touch_mtime(&target);
        return Ok(target.to_string_lossy().to_string());
    }

    // Coalesce concurrent requests for the same track ID
    let lock = track_download_lock(track_id);
    let _track_guard = lock.lock().await;

    // Re-check after acquiring per-track lock in case a sibling task just finished downloading
    if is_valid_cached_file(&target) {
        touch_mtime(&target);
        return Ok(target.to_string_lossy().to_string());
    }

    let resp = client
        .get(url)
        .header("Referer", "https://music.163.com/")
        .send()
        .await
        .with_context(|| format!("Failed to fetch audio stream for track {track_id}"))?;

    if !resp.status().is_success() {
        anyhow::bail!("Audio stream HTTP error: {}", resp.status());
    }

    let bytes = resp.bytes().await?;
    let pid = std::process::id();
    let seq = PART_SEQ.fetch_add(1, Ordering::Relaxed);
    let tmp = dir.join(format!("ncm_{track_id}.{ext}.{pid}.{seq}.part"));

    let write_res = (|| -> Result<()> {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(&bytes)?;
        f.sync_all()?;
        Ok(())
    })();

    if let Err(err) = write_res {
        let _ = fs::remove_file(&tmp);
        return Err(err);
    }

    if let Err(err) = fs::rename(&tmp, &target) {
        #[cfg(windows)]
        {
            if target.exists() {
                let _ = fs::remove_file(&target);
                if fs::rename(&tmp, &target).is_ok() {
                    return finalize_cache_write(dir, target);
                }
            }
        }
        let _ = fs::remove_file(&tmp);
        return Err(err.into());
    }

    finalize_cache_write(dir, target)
}

fn finalize_cache_write(dir: PathBuf, target: PathBuf) -> Result<String> {
    let protected = target.clone();
    // Prune cache asynchronously if it exceeds 500MB, protecting the newly written track
    tokio::spawn(async move {
        let _ = prune_lru_cache_in(&dir, MAX_CACHE_BYTES, Some(&protected));
    });

    Ok(target.to_string_lossy().to_string())
}

fn is_valid_cached_file(path: &Path) -> bool {
    path.exists()
        && fs::metadata(path)
            .map(|m| m.is_file() && m.len() > MIN_VALID_AUDIO_BYTES)
            .unwrap_or(false)
}

pub fn prune_lru_cache_in(
    dir: &Path,
    max_bytes: u64,
    protected_path: Option<&Path>,
) -> Result<usize> {
    let _guard = PRUNE_LOCK.get_or_init(|| SyncMutex::new(())).lock();

    let mut entries: Vec<(PathBuf, u64, SystemTime)> = Vec::new();
    let mut total: u64 = 0;

    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if !path.is_file() || is_part_file(&path) {
            continue;
        }
        if let Ok(meta) = entry.metadata() {
            let len = meta.len();
            let modified = meta.modified().unwrap_or(SystemTime::UNIX_EPOCH);
            total = total.saturating_add(len);
            entries.push((path, len, modified));
        }
    }

    if total <= max_bytes {
        return Ok(0);
    }

    let target_bytes = (max_bytes * 8) / 10;
    // Evict least-recently-used (oldest mtime) files first
    entries.sort_by_key(|(_, _, t)| *t);

    let mut removed = 0usize;
    for (path, len, _) in entries {
        if total <= target_bytes {
            break;
        }
        if protected_path.is_some_and(|p| p == path) {
            continue;
        }
        if fs::remove_file(&path).is_ok() {
            total = total.saturating_sub(len);
            removed += 1;
        }
    }
    Ok(removed)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    #[test]
    fn true_lru_evicts_least_recently_used_and_preserves_touched_and_part_files() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path();

        let file_a = dir.join("ncm_1.mp3");
        let file_b = dir.join("ncm_2.mp3");
        let file_c = dir.join("ncm_3.mp3");
        let in_flight = dir.join("ncm_4.mp3.123.0.part");

        let payload = vec![7u8; 400];
        fs::write(&file_a, &payload).unwrap();
        fs::write(&file_b, &payload).unwrap();
        fs::write(&file_c, &payload).unwrap();
        fs::write(&in_flight, &payload).unwrap();

        // Set explicit mtimes: A oldest, B middle, C newest
        let now = SystemTime::now();
        fs::OpenOptions::new()
            .write(true)
            .open(&file_a)
            .unwrap()
            .set_modified(now - Duration::from_secs(300))
            .unwrap();
        fs::OpenOptions::new()
            .write(true)
            .open(&file_b)
            .unwrap()
            .set_modified(now - Duration::from_secs(200))
            .unwrap();
        fs::OpenOptions::new()
            .write(true)
            .open(&file_c)
            .unwrap()
            .set_modified(now - Duration::from_secs(100))
            .unwrap();

        // Simulate cache hit on A: touch_mtime makes A the most recently used!
        touch_mtime(&file_a);

        // Stats ignore in-flight .part files (only A + B + C = 1200 bytes)
        let stats_before = get_cache_stats_in(dir, 1000);
        assert_eq!(stats_before.file_count, 3);
        assert_eq!(stats_before.total_bytes, 1200);

        // Cap at 1000 bytes (target 800 bytes): should evict B (oldest untouched), keeping A, C, and .part
        let removed = prune_lru_cache_in(dir, 1000, Some(&file_c)).unwrap();
        assert_eq!(removed, 1);
        assert!(file_a.exists(), "touched LRU file A must survive");
        assert!(
            !file_b.exists(),
            "least recently used file B must be evicted"
        );
        assert!(file_c.exists(), "protected file C must survive");
        assert!(
            in_flight.exists(),
            "in-flight .part file must never be evicted"
        );
    }
}

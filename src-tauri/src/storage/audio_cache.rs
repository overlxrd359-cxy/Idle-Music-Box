use std::collections::HashMap;
use std::fs;
use std::io::{BufWriter, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::SystemTime;

use anyhow::{Context, Result};
use parking_lot::Mutex as SyncMutex;
use reqwest::Client;
use serde::Serialize;

use crate::error::AppError;

const MAX_CACHE_BYTES: u64 = 500 * 1024 * 1024; // 500 MB true LRU disk cache cap
const MAX_SINGLE_FILE_BYTES: u64 = 250 * 1024 * 1024; // 250 MB safety cap per Hi-Res track
const MIN_VALID_AUDIO_BYTES: u64 = 8192;
const STREAM_WRITER_BUF_BYTES: usize = 64 * 1024;

static PART_SEQ: AtomicU64 = AtomicU64::new(0);
static PRUNE_LOCK: OnceLock<SyncMutex<()>> = OnceLock::new();
static TRACK_LOCKS: OnceLock<SyncMutex<HashMap<String, Arc<tokio::sync::Mutex<()>>>>> =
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

fn track_download_lock(cache_key: &str) -> Arc<tokio::sync::Mutex<()>> {
    let map = TRACK_LOCKS.get_or_init(|| SyncMutex::new(HashMap::new()));
    let mut guard = map.lock();
    if guard.len() > 256 {
        guard.retain(|_, v| Arc::strong_count(v) > 1);
    }
    guard
        .entry(cache_key.to_string())
        .or_insert_with(|| Arc::new(tokio::sync::Mutex::new(())))
        .clone()
}

/// Update a cached file's modification timestamp on read hits so pruning implements true LRU.
fn touch_mtime(path: &Path) {
    match fs::OpenOptions::new().write(true).open(path) {
        Ok(file) => {
            if let Err(e) = file.set_modified(SystemTime::now()) {
                log::warn!("Failed to touch audio cache mtime {}: {e}", path.display());
            }
        }
        Err(e) => log::warn!(
            "Failed to open audio cache for mtime update {}: {e}",
            path.display()
        ),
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
    clear_audio_cache_in(&cache_dir(), MAX_CACHE_BYTES)
}

pub fn clear_audio_cache_in(dir: &Path, max_bytes: u64) -> CacheStats {
    let _guard = PRUNE_LOCK.get_or_init(|| SyncMutex::new(())).lock();
    if let Ok(read) = fs::read_dir(dir) {
        for entry in read.flatten() {
            let p = entry.path();
            if p.is_file() {
                if let Err(e) = fs::remove_file(&p) {
                    log::warn!("Failed to remove cached audio {}: {e}", p.display());
                }
            }
        }
    }
    get_cache_stats_in(dir, max_bytes)
}

/// Reclaim leftover `*.part` files left behind by an abrupt crash or power loss.
/// Called once during application startup before any new downloads begin.
pub fn sweep_stale_part_files() -> usize {
    sweep_stale_part_files_in(&cache_dir())
}

pub fn sweep_stale_part_files_in(dir: &Path) -> usize {
    let _guard = PRUNE_LOCK.get_or_init(|| SyncMutex::new(())).lock();
    let mut removed = 0usize;
    if let Ok(read) = fs::read_dir(dir) {
        for entry in read.flatten() {
            let p = entry.path();
            if p.is_file() && is_part_file(&p) {
                match fs::remove_file(&p) {
                    Ok(()) => removed += 1,
                    Err(e) => log::warn!("Failed to remove stale part file {}: {e}", p.display()),
                }
            }
        }
    }
    if removed > 0 {
        log::info!("Reclaimed {removed} stale audio cache .part file(s) on startup");
    }
    removed
}

pub fn cache_dir() -> PathBuf {
    let base = dirs::cache_dir().unwrap_or_else(std::env::temp_dir);
    let dir = base.join("idle-music-box").join("audio_cache");
    if let Err(e) = fs::create_dir_all(&dir) {
        log::warn!("Failed to create audio cache directory: {e}");
    }
    dir
}

pub fn sanitize_quality_key(quality: &str) -> &'static str {
    match quality.trim().to_ascii_lowercase().as_str() {
        "standard" => "standard",
        "lossless" => "lossless",
        "hires" | "hi-res" => "hires",
        _ => "exhigh",
    }
}

/// Restrict cache filename segments to safe ASCII characters to prevent path traversal.
pub fn sanitize_cache_key_segment(raw: &str) -> String {
    let sanitized: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(64)
        .collect();
    if sanitized.is_empty() {
        "unknown".to_string()
    } else {
        sanitized
    }
}

/// Build the canonical cache file name (`{namespace}_{track_key}_{quality}.{ext}`).
pub fn build_cache_filename(
    namespace: &str,
    track_key: &str,
    quality_level: &str,
    url: &str,
) -> String {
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

    let ns = sanitize_cache_key_segment(namespace);
    let tk = sanitize_cache_key_segment(track_key);
    let q_key = sanitize_quality_key(quality_level);
    format!("{ns}_{tk}_{q_key}.{ext}")
}

/// Stream an online audio URL in fixed 64 KB chunks directly to disk so even 100 MB+
/// lossless FLAC / Hi-Res tracks never spike RAM while still enabling instant Seek,
/// Gapless, and Crossfade in `symphonia`.
pub async fn ensure_cached_audio_namespaced(
    client: &Client,
    namespace: &str,
    track_key: &str,
    quality_level: &str,
    url: &str,
    referer: &str,
) -> Result<String> {
    let cache_key = build_cache_filename(namespace, track_key, quality_level, url);
    let dir = cache_dir();
    let target = dir.join(&cache_key);

    if is_valid_cached_file(&target) {
        touch_mtime(&target);
        return Ok(target.to_string_lossy().to_string());
    }

    // Coalesce concurrent requests for the same track & quality
    let lock = track_download_lock(&cache_key);
    let _track_guard = lock.lock().await;

    if is_valid_cached_file(&target) {
        touch_mtime(&target);
        return Ok(target.to_string_lossy().to_string());
    }

    let mut resp = client
        .get(url)
        .header("Referer", referer)
        .send()
        .await
        .with_context(|| format!("Failed to fetch audio stream for {namespace}:{track_key}"))?;

    if !resp.status().is_success() {
        return Err(AppError::Network(format!(
            "音频流下载失败（HTTP {}）",
            resp.status().as_u16()
        ))
        .into());
    }

    let pid = std::process::id();
    let seq = PART_SEQ.fetch_add(1, Ordering::Relaxed);
    let tmp = dir.join(format!("{cache_key}.{pid}.{seq}.part"));

    let stream_res = async {
        let file = fs::File::create(&tmp)?;
        let mut writer = BufWriter::with_capacity(STREAM_WRITER_BUF_BYTES, file);
        let mut total_written: u64 = 0;

        while let Some(chunk) = resp.chunk().await? {
            if total_written == 0 && looks_like_error_document(&chunk) {
                anyhow::bail!(
                    "Upstream audio CDN returned HTML/JSON error instead of audio stream"
                );
            }
            total_written = total_written.saturating_add(chunk.len() as u64);
            if total_written > MAX_SINGLE_FILE_BYTES {
                anyhow::bail!("Audio stream exceeds {MAX_SINGLE_FILE_BYTES} byte safety cap");
            }
            writer.write_all(&chunk)?;
        }

        writer.flush()?;
        let inner = writer
            .into_inner()
            .map_err(|e| anyhow::anyhow!("Failed to flush audio cache buffer: {e}"))?;
        inner.sync_all()?;

        if total_written <= MIN_VALID_AUDIO_BYTES {
            anyhow::bail!("Downloaded audio stream too small ({total_written} bytes)");
        }
        Ok::<(), anyhow::Error>(())
    }
    .await;

    if let Err(err) = stream_res {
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

fn looks_like_error_document(chunk: &[u8]) -> bool {
    let trimmed = chunk
        .iter()
        .copied()
        .skip_while(|b| b.is_ascii_whitespace())
        .take(16)
        .collect::<Vec<_>>();
    trimmed.starts_with(b"<!DOCTYPE")
        || trimmed.starts_with(b"<html")
        || trimmed.starts_with(b"<HTML")
        || trimmed.starts_with(b"{\"code\":")
}

fn finalize_cache_write(dir: PathBuf, target: PathBuf) -> Result<String> {
    let protected = target.clone();
    tokio::spawn(async move {
        if let Err(e) = prune_lru_cache_in(&dir, MAX_CACHE_BYTES, Some(&protected)) {
            log::warn!("LRU cache pruning error: {e}");
        }
    });

    Ok(target.to_string_lossy().to_string())
}

fn is_valid_cached_file(path: &Path) -> bool {
    path.exists()
        && fs::metadata(path)
            .map(|m| m.is_file() && m.len() > MIN_VALID_AUDIO_BYTES)
            .unwrap_or(false)
}

#[cfg(test)]
pub fn write_chunks_to_cache_file<I, C>(dir: &Path, target_name: &str, chunks: I) -> Result<PathBuf>
where
    I: IntoIterator<Item = C>,
    C: AsRef<[u8]>,
{
    fs::create_dir_all(dir)?;
    let target = dir.join(target_name);
    let pid = std::process::id();
    let seq = PART_SEQ.fetch_add(1, Ordering::Relaxed);
    let tmp = dir.join(format!("{target_name}.{pid}.{seq}.part"));

    let res = (|| -> Result<u64> {
        let file = fs::File::create(&tmp)?;
        let mut writer = BufWriter::with_capacity(STREAM_WRITER_BUF_BYTES, file);
        let mut total = 0u64;
        for chunk in chunks {
            let bytes = chunk.as_ref();
            total = total.saturating_add(bytes.len() as u64);
            if total > MAX_SINGLE_FILE_BYTES {
                anyhow::bail!("Chunk stream exceeds safety cap");
            }
            writer.write_all(bytes)?;
        }
        writer.flush()?;
        Ok(total)
    })();

    match res {
        Ok(_) => {
            fs::rename(&tmp, &target)?;
            Ok(target)
        }
        Err(e) => {
            let _ = fs::remove_file(&tmp);
            Err(e)
        }
    }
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
    fn true_lru_evicts_least_recently_used_across_providers_and_preserves_part_files() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path();

        let file_a = dir.join("ncm_1_exhigh.mp3");
        let file_b = dir.join("qq_002f6kjO3yqwfd_lossless.flac");
        let file_c = dir.join("ncm_3_hires.flac");
        let in_flight = dir.join("qq_0039MnYb0qxYhV_exhigh.mp3.123.0.part");

        let payload = vec![7u8; 400];
        fs::write(&file_a, &payload).unwrap();
        fs::write(&file_b, &payload).unwrap();
        fs::write(&file_c, &payload).unwrap();
        fs::write(&in_flight, &payload).unwrap();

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

        touch_mtime(&file_a);

        let stats_before = get_cache_stats_in(dir, 1000);
        assert_eq!(stats_before.file_count, 3);
        assert_eq!(stats_before.total_bytes, 1200);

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

    #[test]
    fn build_cache_filename_preserves_ncm_compat_and_sanitizes_qq_mid() {
        assert_eq!(
            build_cache_filename("ncm", "186016", "exhigh", "https://cdn/1.mp3?auth=1"),
            "ncm_186016_exhigh.mp3"
        );
        assert_eq!(
            build_cache_filename(
                "qq",
                "../002f6kjO3yqwfd",
                "lossless",
                "http://aqqmusic.tc.qq.com/F000.flac?vkey=abc"
            ),
            "qq_002f6kjO3yqwfd_lossless.flac"
        );
    }

    #[test]
    fn chunked_streaming_writer_reassembles_chunks_atomically() {
        let tmp = tempfile::tempdir().unwrap();
        let chunks = vec![vec![1u8; 4096], vec![2u8; 4096], vec![3u8; 2048]];
        let path = write_chunks_to_cache_file(tmp.path(), "ncm_99_lossless.flac", chunks).unwrap();
        let data = fs::read(&path).unwrap();
        assert_eq!(data.len(), 10_240);
        assert_eq!(data[0], 1);
        assert_eq!(data[4096], 2);
        assert_eq!(data[8192], 3);
    }

    #[test]
    fn sanitize_quality_key_normalizes_levels() {
        assert_eq!(sanitize_quality_key("standard"), "standard");
        assert_eq!(sanitize_quality_key("exhigh"), "exhigh");
        assert_eq!(sanitize_quality_key("lossless"), "lossless");
        assert_eq!(sanitize_quality_key("Hi-Res"), "hires");
        assert_eq!(sanitize_quality_key("unknown"), "exhigh");
    }

    #[test]
    fn sweep_and_clear_reclaim_stale_part_files() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path();
        let good = dir.join("ncm_1_exhigh.mp3");
        let stale_part = dir.join("ncm_2_lossless.flac.1234.0.part");
        fs::write(&good, vec![1u8; 2048]).unwrap();
        fs::write(&stale_part, vec![2u8; 1024]).unwrap();

        let swept = sweep_stale_part_files_in(dir);
        assert_eq!(swept, 1);
        assert!(!stale_part.exists());
        assert!(good.exists());

        let another_part = dir.join("qq_003_exhigh.mp3.5678.1.part");
        fs::write(&another_part, vec![3u8; 512]).unwrap();
        let stats = clear_audio_cache_in(dir, MAX_CACHE_BYTES);
        assert_eq!(stats.file_count, 0);
        assert_eq!(stats.total_bytes, 0);
        assert!(!good.exists());
        assert!(!another_part.exists());
    }
}

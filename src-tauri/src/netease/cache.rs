use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::time::SystemTime;

use anyhow::{Context, Result};
use reqwest::Client;

const MAX_CACHE_BYTES: u64 = 500 * 1024 * 1024; // 500 MB LRU disk cache cap

pub fn cache_dir() -> PathBuf {
    let base = dirs::cache_dir().unwrap_or_else(std::env::temp_dir);
    let dir = base.join("idle-music-box").join("audio_cache");
    let _ = fs::create_dir_all(&dir);
    dir
}

/// Download an online audio URL into a local cached file so `symphonia` gets
/// 100% instant, zero-stall accurate Seek, Gapless, and Crossfade support.
pub async fn ensure_cached_audio(client: &Client, track_id: i64, url: &str) -> Result<String> {
    let ext = url
        .split('?')
        .next()
        .and_then(|s| s.rsplit('.').next())
        .filter(|e| matches!(e.to_lowercase().as_str(), "mp3" | "flac" | "m4a" | "ogg" | "wav" | "aac"))
        .unwrap_or("mp3");

    let target = cache_dir().join(format!("ncm_{track_id}.{ext}"));

    if target.exists() && fs::metadata(&target).map(|m| m.len() > 8192).unwrap_or(false) {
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
    let tmp = cache_dir().join(format!("ncm_{track_id}.{ext}.part"));
    {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(&bytes)?;
    }
    fs::rename(&tmp, &target)?;

    // Prune cache asynchronously if it exceeds 500MB
    tokio::spawn(async {
        let _ = prune_lru_cache();
    });

    Ok(target.to_string_lossy().to_string())
}

fn prune_lru_cache() -> Result<()> {
    let dir = cache_dir();
    let mut entries: Vec<(PathBuf, u64, SystemTime)> = Vec::new();
    let mut total: u64 = 0;

    for entry in fs::read_dir(&dir)? {
        let entry = entry?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        if let Ok(meta) = entry.metadata() {
            let len = meta.len();
            let modified = meta.modified().unwrap_or(SystemTime::UNIX_EPOCH);
            total += len;
            entries.push((path, len, modified));
        }
    }

    if total <= MAX_CACHE_BYTES {
        return Ok(());
    }

    // Remove oldest files first
    entries.sort_by_key(|(_, _, t)| *t);
    for (path, len, _) in entries {
        if total <= (MAX_CACHE_BYTES * 8) / 10 {
            break;
        }
        if fs::remove_file(&path).is_ok() {
            total = total.saturating_sub(len);
        }
    }
    Ok(())
}

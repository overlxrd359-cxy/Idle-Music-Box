use std::process::Command;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use anyhow::Result;
use reqwest::header::{ACCEPT, USER_AGENT};
use reqwest::Client;
use serde::Serialize;
use serde_json::Value;
use url::Url;

use crate::error::AppError;
use crate::game_guard::GameGuard;

const REPO_API_LATEST: &str =
    "https://api.github.com/repos/overlxrd359-cxy/Idle-Music-Box/releases/latest";
const REPO_RELEASES_FALLBACK: &str =
    "https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest";
const ALLOWED_HOST: &str = "github.com";
const ALLOWED_PATH_PREFIX: [&str; 3] = ["overlxrd359-cxy", "Idle-Music-Box", "releases"];
const AUTO_CHECK_INTERVAL_MS: u64 = 24 * 60 * 60 * 1000; // 24 hours
const MAX_NOTES_CHARS: usize = 1600;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub has_update: bool,
    pub release_url: String,
    pub notes: String,
    pub published_at: Option<String>,
}

pub fn current_app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Strictly parse and validate that a URL points to an official GitHub Release page
/// of this repository. Prevents prefix-bypass attacks such as `/../evil`, userinfo spoofing,
/// non-HTTPS schemes, custom ports, or control-character injection.
pub fn validate_official_release_url(raw: &str) -> Result<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty()
        || trimmed.chars().any(|c| c.is_control() || c.is_whitespace())
        || trimmed.contains('\\')
    {
        return Err(AppError::InvalidInput("仅允许打开官方 GitHub Release 页面".into()).into());
    }

    let parsed = Url::parse(trimmed)
        .map_err(|_| AppError::InvalidInput("仅允许打开官方 GitHub Release 页面".into()))?;
    if parsed.scheme() != "https"
        || parsed.host_str() != Some(ALLOWED_HOST)
        || parsed.port().is_some()
        || !parsed.username().is_empty()
        || parsed.password().is_some()
    {
        return Err(AppError::InvalidInput("仅允许打开官方 GitHub Release 页面".into()).into());
    }

    // Reject raw dot-segment traversal before relying on canonical path
    if trimmed.contains("/..")
        || trimmed.contains("../")
        || trimmed.contains("%2e")
        || trimmed.contains("%2E")
    {
        return Err(AppError::InvalidInput("仅允许打开官方 GitHub Release 页面".into()).into());
    }

    let segments: Vec<&str> = parsed
        .path_segments()
        .map(|s| s.filter(|seg| !seg.is_empty()).collect())
        .unwrap_or_default();

    if segments.len() < ALLOWED_PATH_PREFIX.len()
        || segments[..ALLOWED_PATH_PREFIX.len()] != ALLOWED_PATH_PREFIX
    {
        return Err(AppError::InvalidInput("仅允许打开官方 GitHub Release 页面".into()).into());
    }

    Ok(parsed.as_str().to_string())
}

/// Check GitHub Releases for a newer version.
/// - When `force == false` (startup check), strictly honors `settings.auto_check_updates`
///   (default `false` = zero silent network requests) and 24-hour throttling.
/// - When `force == true` (user manually clicked "Check for Updates"), always checks immediately.
pub async fn check_for_updates(
    force: bool,
    guard: &GameGuard,
) -> Result<Option<UpdateCheckResult>> {
    let now_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);

    let settings = guard.get_settings();
    if !force {
        if !settings.auto_check_updates {
            return Ok(None);
        }
        if settings.last_update_check_ms > 0
            && now_ms.saturating_sub(settings.last_update_check_ms) < AUTO_CHECK_INTERVAL_MS
        {
            return Ok(None);
        }
    }

    let client = Client::builder().timeout(Duration::from_secs(10)).build()?;
    let resp = client
        .get(REPO_API_LATEST)
        .header(
            USER_AGENT,
            format!("Idle-Music-Box/{}", current_app_version()),
        )
        .header(ACCEPT, "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| AppError::Network(format!("无法连接更新服务器，请检查网络连接（{e}）")))?;

    if !resp.status().is_success() {
        return Err(AppError::Network(format!(
            "检查更新失败（HTTP {}），请稍后重试",
            resp.status().as_u16()
        ))
        .into());
    }

    let val: Value = resp
        .json()
        .await
        .map_err(|e| AppError::Network(format!("解析更新信息失败：{e}")))?;

    let raw_tag = val
        .get("tag_name")
        .and_then(|v| v.as_str())
        .ok_or_else(|| AppError::Network("更新响应缺少版本号".into()))?;
    let latest_version = raw_tag.trim().trim_start_matches(['v', 'V']).to_string();
    let current_version = current_app_version();
    let has_update = is_newer_version(&current_version, &latest_version);

    let raw_url = val
        .get("html_url")
        .and_then(|v| v.as_str())
        .unwrap_or(REPO_RELEASES_FALLBACK);
    let release_url = validate_official_release_url(raw_url)
        .unwrap_or_else(|_| REPO_RELEASES_FALLBACK.to_string());

    let notes_raw = val
        .get("body")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim();
    let notes: String = notes_raw.chars().take(MAX_NOTES_CHARS).collect();
    let published_at = val
        .get("published_at")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    // Record last successful check timestamp
    let mut updated = guard.get_settings();
    updated.last_update_check_ms = now_ms;
    guard.update_settings(updated);

    Ok(Some(UpdateCheckResult {
        current_version,
        latest_version,
        has_update,
        release_url,
        notes,
        published_at,
    }))
}

/// Safely open an allowlisted official release page in the user's default browser.
/// Never executes downloaded binaries and strictly rejects non-official URLs.
pub fn open_official_release_page(url: &str) -> Result<()> {
    let canonical = validate_official_release_url(url)?;

    #[cfg(target_os = "macos")]
    {
        Command::new("open").arg(&canonical).spawn()?;
    }

    #[cfg(target_os = "windows")]
    {
        // rundll32 avoids cmd.exe shell metacharacter injection entirely
        Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", &canonical])
            .spawn()?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open").arg(&canonical).spawn()?;
    }

    Ok(())
}

fn parse_semver(ver: &str) -> Option<(u64, u64, u64)> {
    let clean = ver.trim().trim_start_matches(['v', 'V']);
    let core = clean.split(['-', '+']).next()?;
    let mut parts = core.split('.');
    let major = parts.next()?.parse::<u64>().ok()?;
    let minor = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    let patch = parts.next().unwrap_or("0").parse::<u64>().ok()?;
    Some((major, minor, patch))
}

pub fn is_newer_version(current: &str, latest: &str) -> bool {
    match (parse_semver(current), parse_semver(latest)) {
        (Some(c), Some(l)) => l > c,
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_semver_versions_correctly() {
        assert!(is_newer_version("1.2.0", "1.2.1"));
        assert!(is_newer_version("1.2.1", "v1.3.0"));
        assert!(is_newer_version("1.2.1", "2.0.0"));
        assert!(!is_newer_version("1.2.1", "1.2.1"));
        assert!(!is_newer_version("1.2.1", "1.2.0"));
        assert!(!is_newer_version("1.2.1", "invalid"));
    }

    #[test]
    fn validates_official_release_urls_strictly() {
        assert!(validate_official_release_url(
            "https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest"
        )
        .is_ok());
        assert!(validate_official_release_url(
            "https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/tag/v1.2.2"
        )
        .is_ok());

        // Reject traversal, wrong host, HTTP, custom ports, userinfo, non-release paths
        let bad_urls = [
            "http://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest",
            "https://github.com/overlxrd359-cxy/Idle-Music-Box/../evil/releases",
            "https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/../../evil",
            "https://github.com/overlxrd359-cxy/Idle-Music-Box/%2e%2e/evil",
            "https://github.com/overlxrd359-cxy/Idle-Music-Box/issues/1",
            "https://evil.com/overlxrd359-cxy/Idle-Music-Box/releases/latest",
            "https://github.com:444/overlxrd359-cxy/Idle-Music-Box/releases/latest",
            "https://user@github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest",
            "https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest\nfoo",
            "javascript:alert(1)",
        ];
        for bad in bad_urls {
            assert!(
                validate_official_release_url(bad).is_err(),
                "expected rejection for URL: {bad}"
            );
        }
    }
}

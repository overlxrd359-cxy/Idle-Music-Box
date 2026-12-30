use std::collections::VecDeque;
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use image::imageops::FilterType;
use image::DynamicImage;
use serde::Serialize;
use url::Url;

use crate::error::AppError;
use crate::wallpaper::{hsl_to_rgb, rgb_to_hex, rgb_to_hsl};

const MAX_COVER_BYTES: usize = 2 * 1024 * 1024; // 2 MB hard safety cap
const MAX_CACHE_ENTRIES: usize = 128;
const ALLOWED_COVER_HOST_SUFFIXES: [&str; 5] = [
    "music.126.net",
    "gtimg.cn",
    "y.qq.com",
    "qqmusic.qq.com",
    "qpic.cn",
];

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CoverPaletteDto {
    pub primary: String,
    pub secondary: String,
    pub accent: String,
}

fn cover_http_client() -> Result<&'static reqwest::Client, AppError> {
    static CLIENT: OnceLock<Result<reqwest::Client, String>> = OnceLock::new();
    let res = CLIENT.get_or_init(|| {
        let policy = reqwest::redirect::Policy::custom(|attempt| {
            if attempt.previous().len() >= 2 {
                return attempt.error("too many redirects");
            }
            if let Some(host) = attempt.url().host_str() {
                if is_allowed_cover_host(host) && matches!(attempt.url().scheme(), "http" | "https")
                {
                    return attempt.follow();
                }
            }
            attempt.error("redirect host not allowed")
        });

        reqwest::Client::builder()
            .timeout(Duration::from_secs(5))
            .redirect(policy)
            .user_agent("IdleMusicBox/1.6")
            .build()
            .map_err(|e| format!("初始化封面取色客户端失败：{e}"))
    });

    res.as_ref().map_err(|msg| AppError::Network(msg.clone()))
}

fn palette_cache() -> &'static Mutex<VecDeque<(String, CoverPaletteDto)>> {
    static CACHE: OnceLock<Mutex<VecDeque<(String, CoverPaletteDto)>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(VecDeque::with_capacity(MAX_CACHE_ENTRIES)))
}

fn get_cached_palette(key: &str) -> Option<CoverPaletteDto> {
    let guard = palette_cache().lock().ok()?;
    guard.iter().find(|(k, _)| k == key).map(|(_, v)| v.clone())
}

fn store_cached_palette(key: String, palette: CoverPaletteDto) {
    if let Ok(mut guard) = palette_cache().lock() {
        if let Some(pos) = guard.iter().position(|(k, _)| k == &key) {
            guard.remove(pos);
        }
        if guard.len() >= MAX_CACHE_ENTRIES {
            guard.pop_front();
        }
        guard.push_back((key, palette));
    }
}

pub fn is_allowed_cover_host(host: &str) -> bool {
    let clean = host.trim().trim_end_matches('.').to_ascii_lowercase();
    if clean.is_empty() || clean.contains(':') {
        return false;
    }
    // Reject IPv4 literals explicitly
    if clean
        .split('.')
        .all(|part| !part.is_empty() && part.chars().all(|c| c.is_ascii_digit()))
    {
        return false;
    }
    ALLOWED_COVER_HOST_SUFFIXES
        .iter()
        .any(|suffix| clean == *suffix || clean.ends_with(&format!(".{suffix}")))
}

pub fn prepare_cover_fetch_url(raw_url: &str) -> Result<String, AppError> {
    let trimmed = raw_url.trim();
    let mut parsed =
        Url::parse(trimmed).map_err(|_| AppError::InvalidInput("无效的封面图片链接".into()))?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err(AppError::InvalidInput("不支持的封面协议".into()));
    }
    let host = parsed
        .host_str()
        .ok_or_else(|| AppError::InvalidInput("封面链接缺少主机名".into()))?
        .to_ascii_lowercase();
    if !is_allowed_cover_host(&host) {
        return Err(AppError::InvalidInput(format!(
            "封面域名不在白名单内：{host}"
        )));
    }

    // Prefer HTTPS to avoid cleartext redirects
    if parsed.scheme() == "http" {
        let _ = parsed.set_scheme("https");
    }

    // Request tiny thumbnails to keep bandwidth (~2-12 KB) and decode latency minimal
    if host.ends_with("music.126.net") {
        let has_param = parsed.query_pairs().any(|(k, _)| k == "param");
        if !has_param {
            parsed.query_pairs_mut().append_pair("param", "64y64");
        }
    } else if host.ends_with("gtimg.cn") {
        let path = parsed.path().to_string();
        if path.contains("T002R800x800") {
            parsed.set_path(&path.replace("T002R800x800", "T002R150x150"));
        } else if path.contains("T002R500x500") {
            parsed.set_path(&path.replace("T002R500x500", "T002R150x150"));
        }
    }

    Ok(parsed.to_string())
}

/// Download a tiny cover thumbnail from allowlisted music CDNs (bypassing browser CORS
/// and WKWebView cache poisoning) and extract an accurate 3-color fluid silk palette.
pub async fn extract_remote_cover_palette(cover_url: &str) -> Result<CoverPaletteDto, AppError> {
    let cache_key = cover_url.trim().to_string();
    if let Some(cached) = get_cached_palette(&cache_key) {
        return Ok(cached);
    }

    let fetch_url = prepare_cover_fetch_url(&cache_key)?;
    let client = cover_http_client()?;

    let mut resp = client
        .get(&fetch_url)
        .send()
        .await
        .map_err(|e| AppError::Network(format!("获取专辑封面失败：{e}")))?;

    if !resp.status().is_success() {
        return Err(AppError::Network(format!(
            "获取专辑封面返回异常状态：{}",
            resp.status()
        )));
    }
    if resp
        .content_length()
        .is_some_and(|len| len as usize > MAX_COVER_BYTES)
    {
        return Err(AppError::InvalidInput("封面图片体积超过安全上限".into()));
    }

    let mut bytes = Vec::with_capacity(16 * 1024);
    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| AppError::Network(format!("读取封面数据流失败：{e}")))?
    {
        if bytes.len() + chunk.len() > MAX_COVER_BYTES {
            return Err(AppError::InvalidInput("封面图片体积超过安全上限".into()));
        }
        bytes.extend_from_slice(&chunk);
    }

    let palette = tokio::task::spawn_blocking(move || -> Result<CoverPaletteDto, AppError> {
        let img = image::load_from_memory(&bytes)
            .map_err(|e| AppError::InvalidInput(format!("无法解码封面图片：{e}")))?;
        Ok(extract_cover_palette_from_image(&img))
    })
    .await
    .map_err(|e| AppError::Internal(format!("封面取色任务异常中断：{e}")))??;

    store_cached_palette(cache_key, palette.clone());
    Ok(palette)
}

pub fn extract_cover_palette_from_image(img: &DynamicImage) -> CoverPaletteDto {
    let thumb = img.resize_exact(32, 32, FilterType::Triangle).to_rgba8();
    extract_cover_palette_from_rgba(thumb.as_raw())
}

/// Area-aware cover palette extractor that handles both vivid chromatic covers and
/// minimalist white / cream / monochrome / noir album artwork cleanly.
pub fn extract_cover_palette_from_rgba(rgba: &[u8]) -> CoverPaletteDto {
    let mut bucket_weight = [0.0f64; 12];
    let mut bucket_hue_sin = [0.0f64; 12];
    let mut bucket_hue_cos = [0.0f64; 12];
    let mut bucket_sat_sum = [0.0f64; 12];
    let mut bucket_lig_sum = [0.0f64; 12];

    let mut total_opaque = 0.0f64;
    let mut chromatic_pixels = 0.0f64;
    let mut bright_neutral_pixels = 0.0f64;
    let mut sum_r = 0.0f64;
    let mut sum_b = 0.0f64;
    let mut sum_l = 0.0f64;

    for &[r, g, b, a] in rgba.as_chunks::<4>().0 {
        if a < 128 {
            continue;
        }
        let (h, s, l) = rgb_to_hsl(r, g, b);
        total_opaque += 1.0;
        sum_r += r as f64;
        sum_b += b as f64;
        sum_l += l as f64;

        if l >= 0.78 && s < 0.16 {
            bright_neutral_pixels += 1.0;
        }

        if !(0.08..=0.94).contains(&l) || s < 0.14 {
            continue;
        }

        chromatic_pixels += 1.0;
        let sector = (((h / 30.0).floor() as usize) % 12).min(11);
        let midtone_boost = (1.0 - (l as f64 - 0.52).abs() * 1.15).max(0.10);
        // Balanced area + chroma weight: large dominant backgrounds beat tiny neon logos
        let w = (0.35 + 0.65 * s as f64) * (0.45 + 0.55 * midtone_boost);
        let rad = (h as f64).to_radians();
        bucket_weight[sector] += w;
        bucket_hue_sin[sector] += rad.sin() * w;
        bucket_hue_cos[sector] += rad.cos() * w;
        bucket_sat_sum[sector] += s as f64 * w;
        bucket_lig_sum[sector] += l as f64 * w;
    }

    if total_opaque <= 0.0 {
        return CoverPaletteDto {
            primary: "#dfe4ec".to_string(),
            secondary: "#cbd5e1".to_string(),
            accent: "#f1f5f9".to_string(),
        };
    }

    let chromatic_ratio = chromatic_pixels / total_opaque;
    let avg_r = sum_r / total_opaque;
    let avg_b = sum_b / total_opaque;
    let avg_l = sum_l / total_opaque;

    // Minimalist white / cream / monochrome / noir covers (< 14% chromatic area):
    // Preserve authentic luminous pearl-white, champagne, or graphite-silver silk instead of
    // forcing a green fallback or amplifying 2% noise pixels.
    if chromatic_ratio < 0.14 {
        let warm_bias = (avg_r - avg_b) / 255.0;
        if avg_l >= 0.58 {
            let (hue, sat) = if warm_bias > 0.025 {
                (38.0f32, 0.18f32) // Warm cream / champagne pearl
            } else if warm_bias < -0.025 {
                (214.0f32, 0.18f32) // Cool moonlight ice-silver
            } else {
                (215.0f32, 0.08f32) // Pure studio platinum-white
            };
            return CoverPaletteDto {
                primary: rgb_to_hex(hsl_to_rgb(hue, sat, 0.84)),
                secondary: rgb_to_hex(hsl_to_rgb((hue + 14.0) % 360.0, sat * 0.85, 0.75)),
                accent: rgb_to_hex(hsl_to_rgb((hue - 12.0).rem_euclid(360.0), sat * 0.7, 0.91)),
            };
        }

        let (hue, sat) = if warm_bias > 0.025 {
            (32.0f32, 0.13f32) // Warm charcoal-taupe noir
        } else {
            (218.0f32, 0.13f32) // Cool obsidian-graphite silver
        };
        return CoverPaletteDto {
            primary: rgb_to_hex(hsl_to_rgb(hue, sat, 0.62)),
            secondary: rgb_to_hex(hsl_to_rgb((hue + 16.0) % 360.0, sat * 0.9, 0.50)),
            accent: rgb_to_hex(hsl_to_rgb((hue - 14.0).rem_euclid(360.0), sat * 0.8, 0.74)),
        };
    }

    let mut ranked: Vec<(usize, f64)> = bucket_weight
        .iter()
        .copied()
        .enumerate()
        .filter(|(_, w)| *w > 0.0)
        .collect();
    ranked.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));

    let bucket_hsl = |idx: usize| -> (f32, f32, f32) {
        let w = bucket_weight[idx];
        let hue = bucket_hue_sin[idx]
            .atan2(bucket_hue_cos[idx])
            .to_degrees()
            .rem_euclid(360.0) as f32;
        let sat = (bucket_sat_sum[idx] / w) as f32;
        let lig = (bucket_lig_sum[idx] / w) as f32;
        (hue, sat, lig)
    };

    let (top_idx, top_w) = ranked[0];
    let (p_h, p_s_raw, p_l_raw) = bucket_hsl(top_idx);
    let p_s = p_s_raw.clamp(0.34, 0.86);
    let p_l = p_l_raw.clamp(0.48, 0.72);

    let second_bucket = ranked.iter().copied().find(|(idx, w)| {
        let dist = top_idx.abs_diff(*idx).min(12 - top_idx.abs_diff(*idx));
        dist >= 2 && *w >= top_w * 0.16
    });
    let third_bucket = ranked.iter().copied().find(|(idx, w)| {
        *idx != top_idx
            && second_bucket.is_none_or(|(s_idx, _)| *idx != s_idx)
            && *w >= top_w * 0.12
    });

    let bright_neutral_ratio = bright_neutral_pixels / total_opaque;

    let secondary = if let Some((s_idx, _)) = second_bucket {
        let (h, s, l) = bucket_hsl(s_idx);
        rgb_to_hex(hsl_to_rgb(h, s.clamp(0.32, 0.84), l.clamp(0.48, 0.74)))
    } else if bright_neutral_ratio >= 0.30 {
        // Chromatic subject on bright white background: keep airy pearl-tinted harmony
        rgb_to_hex(hsl_to_rgb(
            (p_h + 12.0).rem_euclid(360.0),
            (p_s * 0.42).clamp(0.14, 0.42),
            (p_l + 0.16).clamp(0.68, 0.84),
        ))
    } else {
        rgb_to_hex(hsl_to_rgb(
            (p_h + 26.0).rem_euclid(360.0),
            (p_s * 0.88).clamp(0.32, 0.82),
            (p_l + 0.05).clamp(0.50, 0.74),
        ))
    };

    let accent = if let Some((a_idx, _)) = third_bucket {
        let (h, s, l) = bucket_hsl(a_idx);
        rgb_to_hex(hsl_to_rgb(h, s.clamp(0.32, 0.84), l.clamp(0.50, 0.74)))
    } else {
        rgb_to_hex(hsl_to_rgb(
            (p_h - 28.0).rem_euclid(360.0),
            (p_s * 0.85).clamp(0.30, 0.82),
            (p_l - 0.04).clamp(0.46, 0.70),
        ))
    };

    CoverPaletteDto {
        primary: rgb_to_hex(hsl_to_rgb(p_h, p_s, p_l)),
        secondary,
        accent,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn hex_to_hsl(hex: &str) -> (f32, f32, f32) {
        let r = u8::from_str_radix(&hex[1..3], 16).unwrap();
        let g = u8::from_str_radix(&hex[3..5], 16).unwrap();
        let b = u8::from_str_radix(&hex[5..7], 16).unwrap();
        rgb_to_hsl(r, g, b)
    }

    #[test]
    fn white_cover_with_tiny_green_logo_produces_pearl_white_not_green() {
        // 96% pure white + 4% vivid green corner icon
        let mut rgba = Vec::with_capacity(100 * 4);
        for _ in 0..96 {
            rgba.extend_from_slice(&[248, 249, 250, 255]);
        }
        for _ in 0..4 {
            rgba.extend_from_slice(&[24, 210, 96, 255]);
        }
        let palette = extract_cover_palette_from_rgba(&rgba);
        let (_, s, l) = hex_to_hsl(&palette.primary);
        assert!(
            s < 0.22,
            "expected low-sat silver/white, got {} (s={s})",
            palette.primary
        );
        assert!(
            l > 0.75,
            "expected bright pearl white, got {} (l={l})",
            palette.primary
        );
    }

    #[test]
    fn vivid_green_cover_extracts_true_green_hue() {
        let mut rgba = Vec::with_capacity(100 * 4);
        for _ in 0..80 {
            rgba.extend_from_slice(&[34, 178, 92, 255]);
        }
        for _ in 0..20 {
            rgba.extend_from_slice(&[235, 245, 238, 255]);
        }
        let palette = extract_cover_palette_from_rgba(&rgba);
        let (h, s, _) = hex_to_hsl(&palette.primary);
        assert!(
            (110.0..=165.0).contains(&h),
            "expected green hue, got h={h} ({})",
            palette.primary
        );
        assert!(s >= 0.40, "expected vivid green sat, got s={s}");
    }

    #[test]
    fn dark_noir_cover_produces_graphite_instead_of_teal() {
        let mut rgba = Vec::with_capacity(64 * 4);
        for _ in 0..64 {
            rgba.extend_from_slice(&[26, 28, 32, 255]);
        }
        let palette = extract_cover_palette_from_rgba(&rgba);
        let (_, s, l) = hex_to_hsl(&palette.primary);
        assert!(
            s < 0.22,
            "expected muted graphite, got {} (s={s})",
            palette.primary
        );
        assert!(
            (0.45..=0.72).contains(&l),
            "expected readable graphite l={l}"
        );
    }

    #[test]
    fn cover_url_validator_enforces_cdn_allowlist_and_optimizes_thumbnails() {
        let ncm = prepare_cover_fetch_url("http://p1.music.126.net/abc/123.jpg").unwrap();
        assert_eq!(ncm, "https://p1.music.126.net/abc/123.jpg?param=64y64");

        let qq = prepare_cover_fetch_url(
            "https://y.gtimg.cn/music/photo_new/T002R800x800M000003RMaRI1iFoYd.jpg",
        )
        .unwrap();
        assert!(qq.contains("T002R150x150"));

        assert!(prepare_cover_fetch_url("http://127.0.0.1/secret.jpg").is_err());
        assert!(prepare_cover_fetch_url("https://evil.example.com/music.126.net.jpg").is_err());
        assert!(prepare_cover_fetch_url("file:///etc/passwd").is_err());
    }
}

pub mod cover_palette;

use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};

use anyhow::{Context, Result};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, GenericImageView};
use serde::Serialize;

use crate::error::AppError;
use crate::storage::fs::{app_data_dir, write_atomic_private};

const WALLPAPER_FILENAME: &str = "custom_wallpaper.jpg";
const MAX_DIMENSION: u32 = 1920;
const MAX_INPUT_BYTES: u64 = 25 * 1024 * 1024; // 25 MB safety cap
const JPEG_QUALITY: u8 = 86;
const ALLOWED_IMAGE_EXTS: [&str; 4] = ["jpg", "jpeg", "png", "webp"];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WallpaperInfo {
    pub exists: bool,
    pub data_url: Option<String>,
    pub accent_hex: String,
    pub secondary_hex: String,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ExtractedPalette {
    pub accent: [u8; 3],
    pub secondary: [u8; 3],
}

pub fn wallpaper_path() -> PathBuf {
    app_data_dir().join(WALLPAPER_FILENAME)
}

/// Process a user-selected local image file:
/// 1. Validates size (<= 25 MB) and decodes JPEG/PNG/WebP.
/// 2. Downscales proportionally to <= 1920px on the longest edge.
/// 3. Extracts a contrast-safe accent palette via 64x64 sampling.
/// 4. Re-encodes raw RGB8 pixels as JPEG (automatically stripping all EXIF/GPS metadata)
///    into a private copy inside the app data directory.
pub fn import_wallpaper(source_path: &str) -> Result<WallpaperInfo> {
    import_wallpaper_to(Path::new(source_path), &wallpaper_path())
}

/// Canonicalize and validate a user-selected wallpaper path before reading or decoding.
/// Rejects directories, missing paths, disallowed extensions, and oversized files.
pub fn validate_wallpaper_source(source: &Path) -> Result<PathBuf> {
    let canonical = fs::canonicalize(source).map_err(|_| {
        AppError::InvalidInput(format!("无法读取所选图片文件：{}", source.display()))
    })?;
    let meta = fs::metadata(&canonical)
        .with_context(|| format!("无法读取所选图片文件：{}", canonical.display()))?;
    if !meta.is_file() {
        return Err(AppError::InvalidInput("所选路径不是有效图片文件".into()).into());
    }
    let ext = canonical
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase());
    if !ext
        .as_deref()
        .is_some_and(|e| ALLOWED_IMAGE_EXTS.contains(&e))
    {
        return Err(
            AppError::InvalidInput("不支持的图片格式（仅支持 JPG / PNG / WebP）".into()).into(),
        );
    }
    if meta.len() > MAX_INPUT_BYTES {
        return Err(AppError::InvalidInput(
            "图片体积超过 25 MB 限制，请选择更轻量的静态壁纸".into(),
        )
        .into());
    }
    Ok(canonical)
}

pub fn import_wallpaper_to(source: &Path, dest: &Path) -> Result<WallpaperInfo> {
    let canonical = validate_wallpaper_source(source)?;

    let img = image::open(&canonical)
        .map_err(|_| AppError::InvalidInput("不支持的图片格式（支持 JPG / PNG / WebP）".into()))?;
    let processed = resize_if_needed(img, MAX_DIMENSION);
    let (width, height) = processed.dimensions();
    let palette = extract_contrast_safe_palette(&processed);

    // Re-encoding raw RGB8 drops all EXIF, GPS, camera, and XMP metadata automatically.
    let rgb = processed.to_rgb8();
    let mut jpeg_bytes = Vec::with_capacity(256 * 1024);
    {
        let mut cursor = Cursor::new(&mut jpeg_bytes);
        let mut encoder = JpegEncoder::new_with_quality(&mut cursor, JPEG_QUALITY);
        encoder.encode_image(&rgb)?;
    }

    write_atomic_private(dest, &jpeg_bytes)?;

    Ok(WallpaperInfo {
        exists: true,
        data_url: Some(format!(
            "data:image/jpeg;base64,{}",
            BASE64.encode(&jpeg_bytes)
        )),
        accent_hex: rgb_to_hex(palette.accent),
        secondary_hex: rgb_to_hex(palette.secondary),
        width,
        height,
    })
}

/// Load the private saved wallpaper copy (if any) as a data URL + extracted palette.
pub fn load_saved_wallpaper() -> Result<WallpaperInfo> {
    load_saved_wallpaper_from(&wallpaper_path())
}

pub fn load_saved_wallpaper_from(path: &Path) -> Result<WallpaperInfo> {
    if !path.exists() {
        return Ok(WallpaperInfo {
            exists: false,
            data_url: None,
            accent_hex: "#2dd4bf".to_string(),
            secondary_hex: "#38bdf8".to_string(),
            width: 0,
            height: 0,
        });
    }

    let bytes = fs::read(path)?;
    let img = image::load_from_memory(&bytes).context("本地壁纸副本已损坏")?;
    let (width, height) = img.dimensions();
    let palette = extract_contrast_safe_palette(&img);

    Ok(WallpaperInfo {
        exists: true,
        data_url: Some(format!("data:image/jpeg;base64,{}", BASE64.encode(&bytes))),
        accent_hex: rgb_to_hex(palette.accent),
        secondary_hex: rgb_to_hex(palette.secondary),
        width,
        height,
    })
}

pub fn clear_saved_wallpaper() -> Result<()> {
    let path = wallpaper_path();
    if path.exists() {
        fs::remove_file(&path)?;
    }
    Ok(())
}

pub fn resize_if_needed(img: DynamicImage, max_edge: u32) -> DynamicImage {
    let (w, h) = img.dimensions();
    if w <= max_edge && h <= max_edge {
        return img;
    }
    img.resize(max_edge, max_edge, FilterType::Triangle)
}

/// Downsample to 64x64, pick the strongest chromatic hue bucket, and clamp in HSL space
/// so foreground controls and highlights remain crisp and legible over dark frosted glass.
pub fn extract_contrast_safe_palette(img: &DynamicImage) -> ExtractedPalette {
    let thumb = img.resize_exact(64, 64, FilterType::Triangle).to_rgb8();

    // 12 hue buckets (30 degrees each): (weight, sum_r, sum_g, sum_b)
    let mut buckets = [(0.0f64, 0.0f64, 0.0f64, 0.0f64); 12];
    let mut fallback = (0.0f64, 0.0f64, 0.0f64, 0.0f64);

    for pixel in thumb.pixels() {
        let [r, g, b] = pixel.0;
        let (h, s, l) = rgb_to_hsl(r, g, b);
        fallback.0 += 1.0;
        fallback.1 += r as f64;
        fallback.2 += g as f64;
        fallback.3 += b as f64;

        // Ignore near-black, near-white, and desaturated grays when finding accent color
        if s < 0.14 || !(0.10..=0.90).contains(&l) {
            continue;
        }
        let weight = (s as f64) * (1.0 - (l as f64 - 0.5).abs());
        let idx = (((h / 30.0).floor() as usize) % 12).min(11);
        buckets[idx].0 += weight;
        buckets[idx].1 += r as f64 * weight;
        buckets[idx].2 += g as f64 * weight;
        buckets[idx].3 += b as f64 * weight;
    }

    let best = buckets
        .iter()
        .copied()
        .max_by(|a, b| a.0.partial_cmp(&b.0).unwrap_or(std::cmp::Ordering::Equal));

    let raw_rgb = match best {
        Some((w, r, g, b)) if w > 0.01 => [
            (r / w).round().clamp(0.0, 255.0) as u8,
            (g / w).round().clamp(0.0, 255.0) as u8,
            (b / w).round().clamp(0.0, 255.0) as u8,
        ],
        _ if fallback.0 > 0.0 => [
            (fallback.1 / fallback.0).round().clamp(0.0, 255.0) as u8,
            (fallback.2 / fallback.0).round().clamp(0.0, 255.0) as u8,
            (fallback.3 / fallback.0).round().clamp(0.0, 255.0) as u8,
        ],
        _ => [45, 212, 191], // Arctic teal fallback
    };

    let (h, s, l) = rgb_to_hsl(raw_rgb[0], raw_rgb[1], raw_rgb[2]);
    // Clamp into contrast-safe dark-UI accent envelope
    let safe_s = s.clamp(0.45, 0.78);
    let safe_l = l.clamp(0.58, 0.72);
    let accent = hsl_to_rgb(h, safe_s, safe_l);
    let secondary = hsl_to_rgb(
        (h + 32.0) % 360.0,
        (safe_s * 0.92).clamp(0.40, 0.76),
        safe_l,
    );

    ExtractedPalette { accent, secondary }
}

pub fn rgb_to_hex(rgb: [u8; 3]) -> String {
    format!("#{:02x}{:02x}{:02x}", rgb[0], rgb[1], rgb[2])
}

pub fn rgb_to_hsl(r: u8, g: u8, b: u8) -> (f32, f32, f32) {
    let rf = r as f32 / 255.0;
    let gf = g as f32 / 255.0;
    let bf = b as f32 / 255.0;
    let max = rf.max(gf).max(bf);
    let min = rf.min(gf).min(bf);
    let l = (max + min) * 0.5;
    let d = max - min;

    if d.abs() < 1e-6 {
        return (0.0, 0.0, l);
    }

    let s = if l > 0.5 {
        d / (2.0 - max - min)
    } else {
        d / (max + min)
    };

    let mut h = if (max - rf).abs() < 1e-6 {
        (gf - bf) / d + if gf < bf { 6.0 } else { 0.0 }
    } else if (max - gf).abs() < 1e-6 {
        (bf - rf) / d + 2.0
    } else {
        (rf - gf) / d + 4.0
    };
    h *= 60.0;
    (h.rem_euclid(360.0), s.clamp(0.0, 1.0), l.clamp(0.0, 1.0))
}

pub fn hsl_to_rgb(h: f32, s: f32, l: f32) -> [u8; 3] {
    if s <= 1e-6 {
        let v = (l * 255.0).round().clamp(0.0, 255.0) as u8;
        return [v, v, v];
    }

    let q = if l < 0.5 {
        l * (1.0 + s)
    } else {
        l + s - l * s
    };
    let p = 2.0 * l - q;
    let hk = (h.rem_euclid(360.0)) / 360.0;

    let hue_to_rgb = |mut t: f32| -> f32 {
        if t < 0.0 {
            t += 1.0;
        }
        if t > 1.0 {
            t -= 1.0;
        }
        if t < 1.0 / 6.0 {
            p + (q - p) * 6.0 * t
        } else if t < 0.5 {
            q
        } else if t < 2.0 / 3.0 {
            p + (q - p) * (2.0 / 3.0 - t) * 6.0
        } else {
            p
        }
    };

    let r = (hue_to_rgb(hk + 1.0 / 3.0) * 255.0)
        .round()
        .clamp(0.0, 255.0) as u8;
    let g = (hue_to_rgb(hk) * 255.0).round().clamp(0.0, 255.0) as u8;
    let b = (hue_to_rgb(hk - 1.0 / 3.0) * 255.0)
        .round()
        .clamp(0.0, 255.0) as u8;
    [r, g, b]
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{ImageBuffer, Rgb};

    #[test]
    fn downscales_oversized_image_and_saves_clean_jpeg_copy() {
        let tmp = tempfile::tempdir().unwrap();
        let src = tmp.path().join("huge.png");
        let dst = tmp.path().join("custom_wallpaper.jpg");

        // 2400x1200 synthetic coral-violet image
        let buf: ImageBuffer<Rgb<u8>, Vec<u8>> =
            ImageBuffer::from_fn(2400, 1200, |_, _| Rgb([210, 80, 120]));
        buf.save(&src).unwrap();

        let info = import_wallpaper_to(&src, &dst).unwrap();
        assert!(info.exists);
        assert!(info.width <= MAX_DIMENSION && info.height <= MAX_DIMENSION);
        assert_eq!(info.width, 1920);
        assert_eq!(info.height, 960);
        assert!(info
            .data_url
            .as_deref()
            .is_some_and(|u| u.starts_with("data:image/jpeg;base64,")));
        assert!(info.accent_hex.starts_with('#') && info.accent_hex.len() == 7);

        // Reloading saved copy matches dimensions & accent
        let loaded = load_saved_wallpaper_from(&dst).unwrap();
        assert!(loaded.exists);
        assert_eq!(loaded.width, 1920);
        assert_eq!(loaded.height, 960);
    }

    #[test]
    fn palette_extraction_clamps_extreme_dark_image_into_legible_range() {
        let dark: ImageBuffer<Rgb<u8>, Vec<u8>> =
            ImageBuffer::from_fn(32, 32, |_, _| Rgb([10, 15, 35]));
        let palette = extract_contrast_safe_palette(&DynamicImage::ImageRgb8(dark));
        let (_, s, l) = rgb_to_hsl(palette.accent[0], palette.accent[1], palette.accent[2]);
        assert!((0.40..=0.82).contains(&s), "saturation={s}");
        assert!((0.55..=0.75).contains(&l), "lightness={l}");
    }

    #[test]
    fn validate_wallpaper_source_rejects_dirs_missing_and_non_image_extensions() {
        let tmp = tempfile::tempdir().unwrap();
        // Directory rejected
        assert!(validate_wallpaper_source(tmp.path()).is_err());

        // Missing path rejected
        assert!(validate_wallpaper_source(&tmp.path().join("missing.png")).is_err());

        // Non-image extension rejected even if file exists
        let txt = tmp.path().join("secret.txt");
        fs::write(&txt, b"not an image").unwrap();
        assert!(validate_wallpaper_source(&txt).is_err());

        // Valid image extension canonicalizes cleanly
        let png = tmp.path().join("valid.PNG");
        fs::write(&png, b"placeholder").unwrap();
        let canonical = validate_wallpaper_source(&png).unwrap();
        assert!(canonical.is_absolute());
    }
}

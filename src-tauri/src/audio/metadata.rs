use std::fs::File;
use std::io::Cursor;
use std::path::Path;

use base64::Engine as _;
use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::GenericImageView;
use symphonia::core::codecs::CODEC_TYPE_NULL;
use symphonia::core::formats::FormatOptions;
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::{MetadataOptions, MetadataRevision, StandardTagKey};
use symphonia::core::probe::{Hint, ProbeResult};

const MAX_EMBEDDED_COVER_DIM: u32 = 320;
const MAX_EMBEDDED_COVER_BYTES: usize = 8 * 1024 * 1024;
const COVER_JPEG_QUALITY: u8 = 84;

#[derive(Debug, Clone)]
pub struct LocalTrackMetadata {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration_secs: f64,
    pub sample_rate: u32,
    pub quality_tag: String,
}

fn filename_stem(path: &str) -> String {
    Path::new(path)
        .file_stem()
        .and_then(|s| s.to_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Unknown Track")
        .to_string()
}

fn quality_tag_for_local(path: &str, sample_rate: u32) -> String {
    let ext = Path::new(path)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("AUDIO")
        .to_ascii_uppercase();
    if sample_rate >= 88_200 {
        "Hi-Res".to_string()
    } else if ext == "FLAC" || ext == "WAV" {
        ext
    } else {
        "HQ".to_string()
    }
}

fn open_probe(path: &str) -> anyhow::Result<ProbeResult> {
    let file = File::open(path)?;
    let mss = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();
    if let Some(ext) = Path::new(path).extension().and_then(|e| e.to_str()) {
        hint.with_extension(ext);
    }
    Ok(symphonia::default::get_probe().format(
        &hint,
        mss,
        &FormatOptions {
            enable_gapless: true,
            ..Default::default()
        },
        &MetadataOptions::default(),
    )?)
}

fn extract_text_tags(
    rev: &MetadataRevision,
    title: &mut Option<String>,
    artist: &mut Option<String>,
    album: &mut Option<String>,
) {
    for tag in rev.tags() {
        let val = tag.value.to_string();
        let trimmed = val.trim();
        if trimmed.is_empty() {
            continue;
        }
        match tag.std_key {
            Some(StandardTagKey::TrackTitle) if title.is_none() => {
                *title = Some(trimmed.to_string());
            }
            Some(StandardTagKey::Artist | StandardTagKey::AlbumArtist) if artist.is_none() => {
                *artist = Some(trimmed.to_string());
            }
            Some(StandardTagKey::Album) if album.is_none() => {
                *album = Some(trimmed.to_string());
            }
            _ => {}
        }
    }
}

/// Fast local audio metadata probe (ID3v1/ID3v2, FLAC/OGG Vorbis comments, MP4/M4A atoms).
/// Deliberately skips decoding embedded cover artwork so bulk library imports stay instant and light.
pub fn probe_local_track_metadata(path: &str) -> LocalTrackMetadata {
    let fallback_title = filename_stem(path);
    let Ok(mut probed) = open_probe(path) else {
        return LocalTrackMetadata {
            title: fallback_title,
            artist: "本地音频".to_string(),
            album: "本地音乐库".to_string(),
            duration_secs: 0.0,
            sample_rate: 44_100,
            quality_tag: quality_tag_for_local(path, 44_100),
        };
    };

    let (duration_secs, sample_rate) = probed
        .format
        .tracks()
        .iter()
        .find(|t| t.codec_params.codec != CODEC_TYPE_NULL)
        .map(|track| {
            let sr = track.codec_params.sample_rate.unwrap_or(44_100);
            let dur = match (track.codec_params.n_frames, track.codec_params.time_base) {
                (Some(n_frames), Some(tb)) => {
                    let t = tb.calc_time(n_frames);
                    t.seconds as f64 + t.frac
                }
                (Some(n_frames), None) if sr > 0 => n_frames as f64 / sr as f64,
                _ => 0.0,
            };
            (dur, sr)
        })
        .unwrap_or((0.0, 44_100));

    let mut title = None;
    let mut artist = None;
    let mut album = None;

    if let Some(meta) = probed.metadata.get() {
        if let Some(rev) = meta.current() {
            extract_text_tags(rev, &mut title, &mut artist, &mut album);
        }
    }
    if let Some(rev) = probed.format.metadata().current() {
        extract_text_tags(rev, &mut title, &mut artist, &mut album);
    }

    LocalTrackMetadata {
        title: title.unwrap_or(fallback_title),
        artist: artist.unwrap_or_else(|| "本地音频".to_string()),
        album: album.unwrap_or_else(|| "本地音乐库".to_string()),
        duration_secs,
        sample_rate,
        quality_tag: quality_tag_for_local(path, sample_rate),
    }
}

fn find_visual_bytes(probed: &mut ProbeResult) -> Option<Vec<u8>> {
    if let Some(meta) = probed.metadata.get() {
        if let Some(rev) = meta.current() {
            if let Some(vis) = rev.visuals().first() {
                if !vis.data.is_empty() && vis.data.len() <= MAX_EMBEDDED_COVER_BYTES {
                    return Some(vis.data.to_vec());
                }
            }
        }
    }
    if let Some(rev) = probed.format.metadata().current() {
        if let Some(vis) = rev.visuals().first() {
            if !vis.data.is_empty() && vis.data.len() <= MAX_EMBEDDED_COVER_BYTES {
                return Some(vis.data.to_vec());
            }
        }
    }
    None
}

/// Lazily extract and thumbnail an embedded album cover (`<= 320px` JPEG data URL) for a local track.
pub fn extract_local_track_cover_data_url(path: &str) -> Option<String> {
    let mut probed = open_probe(path).ok()?;
    let raw = find_visual_bytes(&mut probed)?;
    let img = image::load_from_memory(&raw).ok()?;
    let (w, h) = img.dimensions();
    let resized = if w > MAX_EMBEDDED_COVER_DIM || h > MAX_EMBEDDED_COVER_DIM {
        img.resize(
            MAX_EMBEDDED_COVER_DIM,
            MAX_EMBEDDED_COVER_DIM,
            FilterType::Triangle,
        )
    } else {
        img
    };

    let rgb = resized.to_rgb8();
    let mut out = Cursor::new(Vec::with_capacity(24 * 1024));
    let mut encoder = JpegEncoder::new_with_quality(&mut out, COVER_JPEG_QUALITY);
    encoder.encode_image(&rgb).ok()?;
    let b64 = base64::engine::general_purpose::STANDARD.encode(out.into_inner());
    Some(format!("data:image/jpeg;base64,{b64}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn quality_tag_and_fallback_handle_missing_files_gracefully() {
        let meta = probe_local_track_metadata("/tmp/non_existent_track_987654.flac");
        assert_eq!(meta.title, "non_existent_track_987654");
        assert_eq!(meta.artist, "本地音频");
        assert_eq!(meta.album, "本地音乐库");
        assert_eq!(meta.quality_tag, "FLAC");
        assert_eq!(quality_tag_for_local("hi.flac", 96_000), "Hi-Res");
        assert_eq!(quality_tag_for_local("song.mp3", 44_100), "HQ");
    }

    #[test]
    fn lazy_cover_extraction_returns_none_for_missing_file() {
        assert!(extract_local_track_cover_data_url("/tmp/non_existent_track_987654.mp3").is_none());
    }
}

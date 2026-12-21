use std::collections::HashMap;

use serde_json::Value;

use super::models::{
    LyricLineDto, NeteaseAlbumCard, NeteaseArtistBrief, NeteaseArtistCard, NeteasePlaylist,
    NeteaseTrack,
};
use crate::error::AppError;

pub fn ensure_https(url: &str) -> String {
    if let Some(rest) = url.strip_prefix("http://") {
        format!("https://{rest}")
    } else {
        url.to_string()
    }
}

pub fn parse_track(v: &Value) -> Option<NeteaseTrack> {
    let id = v.get("id").and_then(|x| x.as_i64())?;
    let title = v.get("name").and_then(|x| x.as_str())?.to_string();

    let artists_vec: Vec<NeteaseArtistBrief> = v
        .get("ar")
        .or_else(|| v.get("artists"))
        .and_then(|x| x.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|a| {
                    let aid = a.get("id").and_then(|n| n.as_i64()).unwrap_or(0);
                    let name = a.get("name").and_then(|n| n.as_str())?.to_string();
                    Some(NeteaseArtistBrief { id: aid, name })
                })
                .collect()
        })
        .unwrap_or_default();

    let artists = if artists_vec.is_empty() {
        "Unknown Artist".into()
    } else {
        artists_vec
            .iter()
            .map(|a| a.name.as_str())
            .collect::<Vec<_>>()
            .join(" / ")
    };

    let al = v.get("al").or_else(|| v.get("album"));
    let album = al
        .and_then(|a| a.get("name"))
        .and_then(|n| n.as_str())
        .unwrap_or("")
        .to_string();
    let album_id = al
        .and_then(|a| a.get("id"))
        .and_then(|n| n.as_i64())
        .unwrap_or(0);
    let cover_url = al
        .and_then(|a| a.get("picUrl"))
        .and_then(|n| n.as_str())
        .map(ensure_https)
        .unwrap_or_default();

    let duration_ms = v
        .get("dt")
        .or_else(|| v.get("duration"))
        .and_then(|x| x.as_f64())
        .unwrap_or(0.0);

    let fee = v.get("fee").and_then(|x| x.as_i64()).unwrap_or(0);
    let quality_tag = if v.get("hr").map(|x| x.is_object()).unwrap_or(false) {
        "Hi-Res".into()
    } else if v.get("sq").map(|x| x.is_object()).unwrap_or(false) {
        "SQ".into()
    } else {
        "HQ".into()
    };

    Some(NeteaseTrack {
        id,
        title,
        artist: artists,
        artists: artists_vec,
        album,
        album_id,
        cover_url,
        duration_secs: duration_ms / 1000.0,
        fee,
        quality_tag,
    })
}

pub fn parse_artist_card(v: &Value) -> Option<NeteaseArtistCard> {
    let id = v.get("id").and_then(|x| x.as_i64())?;
    let name = v.get("name").and_then(|x| x.as_str())?.to_string();
    let avatar_url = v
        .get("picUrl")
        .or_else(|| v.get("img1v1Url"))
        .and_then(|x| x.as_str())
        .map(ensure_https)
        .unwrap_or_default();
    let album_size = v.get("albumSize").and_then(|x| x.as_i64()).unwrap_or(0);
    let music_size = v.get("musicSize").and_then(|x| x.as_i64()).unwrap_or(0);
    Some(NeteaseArtistCard {
        id,
        name,
        avatar_url,
        album_size,
        music_size,
    })
}

pub fn parse_album_card(v: &Value) -> Option<NeteaseAlbumCard> {
    let id = v.get("id").and_then(|x| x.as_i64())?;
    let name = v.get("name").and_then(|x| x.as_str())?.to_string();
    let first_artist = v
        .get("artists")
        .and_then(|a| a.as_array())
        .and_then(|a| a.first())
        .or_else(|| v.get("artist"));
    let artist = first_artist
        .and_then(|a| a.get("name"))
        .and_then(|s| s.as_str())
        .unwrap_or("Unknown Artist")
        .to_string();
    let artist_id = first_artist
        .and_then(|a| a.get("id"))
        .and_then(|n| n.as_i64())
        .unwrap_or(0);
    let cover_url = v
        .get("picUrl")
        .and_then(|s| s.as_str())
        .map(ensure_https)
        .unwrap_or_default();
    let publish_time = v.get("publishTime").and_then(|x| x.as_i64()).unwrap_or(0);
    let size = v.get("size").and_then(|x| x.as_i64()).unwrap_or(0);

    Some(NeteaseAlbumCard {
        id,
        name,
        artist,
        artist_id,
        cover_url,
        publish_time,
        size,
    })
}

pub fn parse_playlist(v: &Value, current_uid: Option<i64>) -> Option<NeteasePlaylist> {
    let id = v.get("id").and_then(|x| x.as_i64())?;
    let title = v.get("name").and_then(|x| x.as_str())?.to_string();
    let subtitle = v
        .get("description")
        .or_else(|| v.get("copywriter"))
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string();
    let creator = v
        .pointer("/creator/nickname")
        .and_then(|x| x.as_str())
        .unwrap_or("网易云音乐")
        .to_string();
    let creator_id = v.pointer("/creator/userId").and_then(|x| x.as_i64());
    let cover_url = v
        .get("coverImgUrl")
        .or_else(|| v.get("picUrl"))
        .and_then(|x| x.as_str())
        .map(ensure_https)
        .unwrap_or_default();
    let play_count = v.get("playCount").and_then(|x| x.as_i64()).unwrap_or(0);
    let track_count = v.get("trackCount").and_then(|x| x.as_i64()).unwrap_or(0);

    Some(NeteasePlaylist {
        id,
        title,
        subtitle,
        creator,
        cover_url,
        play_count,
        track_count,
        is_user_created: current_uid.is_some() && creator_id == current_uid,
    })
}

pub fn parse_bilingual_lrc(lrc: &str, tlyric: &str) -> Vec<LyricLineDto> {
    let mut trans_map: HashMap<i64, String> = HashMap::new();
    for (time, text) in parse_lrc_raw(tlyric) {
        let key = (time * 10.0).round() as i64;
        trans_map.insert(key, text);
    }

    let mut lines: Vec<LyricLineDto> = parse_lrc_raw(lrc)
        .into_iter()
        .map(|(time, text)| {
            let key = (time * 10.0).round() as i64;
            let sub_text = trans_map
                .get(&key)
                .or_else(|| trans_map.get(&(key + 1)))
                .or_else(|| trans_map.get(&(key - 1)))
                .cloned();
            LyricLineDto {
                time,
                text,
                sub_text,
            }
        })
        .collect();

    lines.sort_by(|a, b| {
        a.time
            .partial_cmp(&b.time)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    lines
}

pub fn parse_lrc_raw(raw: &str) -> Vec<(f64, String)> {
    let mut out = Vec::new();
    for line in raw.lines() {
        let mut rest = line.trim();
        let mut times = Vec::new();
        while rest.starts_with('[') {
            if let Some(end) = rest.find(']') {
                let tag = &rest[1..end];
                if let Some(secs) = parse_lrc_timestamp(tag) {
                    times.push(secs);
                }
                rest = &rest[end + 1..];
            } else {
                break;
            }
        }
        let text = rest.trim();
        if text.is_empty() || times.is_empty() {
            continue;
        }
        for t in times {
            out.push((t, text.to_string()));
        }
    }
    out
}

pub fn parse_lrc_timestamp(tag: &str) -> Option<f64> {
    let (min_s, sec_s) = tag.split_once(':')?;
    let mins: f64 = min_s.trim().parse().ok()?;
    let secs: f64 = sec_s.trim().parse().ok()?;
    Some(mins * 60.0 + secs)
}

/// Enforce NetEase `weapi` business-level error semantics (e.g. `code: 301` expired session,
/// `-460`/`-462` risk-control throttling) instead of silently collapsing failures into empty lists.
pub(crate) fn check_weapi_business_code(path: &str, val: &Value) -> Result<(), AppError> {
    match val.get("code").and_then(|v| v.as_i64()) {
        Some(301) => Err(AppError::AuthExpired(
            "登录状态已失效，请重新扫码登录".into(),
        )),
        Some(-460) | Some(-462) => Err(AppError::Network(format!(
            "网易云接口触发临时风控限制（{path}），请稍后重试"
        ))),
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn ensure_https_upgrades_http_only() {
        assert_eq!(
            ensure_https("http://p1.music.126.net/a.jpg"),
            "https://p1.music.126.net/a.jpg"
        );
        assert_eq!(
            ensure_https("https://p2.music.126.net/b.jpg"),
            "https://p2.music.126.net/b.jpg"
        );
    }

    #[test]
    fn parse_track_handles_complete_and_missing_fields() {
        let full = json!({
            "id": 186016,
            "name": "晴天",
            "ar": [{"id": 6452, "name": "周杰伦"}],
            "al": {"id": 18905, "name": "叶惠美", "picUrl": "http://p1.music.126.net/cover.jpg"},
            "dt": 269000,
            "fee": 1,
            "sq": {"br": 999000}
        });
        let track = parse_track(&full).expect("valid track");
        assert_eq!(track.id, 186016);
        assert_eq!(track.title, "晴天");
        assert_eq!(track.artist, "周杰伦");
        assert_eq!(track.album, "叶惠美");
        assert_eq!(track.cover_url, "https://p1.music.126.net/cover.jpg");
        assert!((track.duration_secs - 269.0).abs() < 0.01);
        assert_eq!(track.quality_tag, "SQ");

        let minimal = json!({"id": 42, "name": "Minimal"});
        let t_min = parse_track(&minimal).expect("minimal track");
        assert_eq!(t_min.artist, "Unknown Artist");
        assert!(parse_track(&json!({"name": "No ID"})).is_none());
        assert!(parse_track(&json!({"id": 1})).is_none());
    }

    #[test]
    fn parse_bilingual_lrc_aligns_timestamps_and_sorts_multi_tag_lines() {
        let lrc = "\
[ti:Test Song]
[00:12.50][01:02.00]Repeated chorus line
[00:05.00]First line
[00:08.00]   
[bad]ignored";
        let tlyric = "\
[00:05.05]第一行翻译
[00:12.50]副歌翻译";

        let lines = parse_bilingual_lrc(lrc, tlyric);
        assert_eq!(lines.len(), 3);
        assert_eq!(lines[0].text, "First line");
        assert_eq!(lines[0].sub_text.as_deref(), Some("第一行翻译"));
        assert_eq!(lines[1].text, "Repeated chorus line");
        assert_eq!(lines[1].sub_text.as_deref(), Some("副歌翻译"));
        assert!((lines[2].time - 62.0).abs() < 1e-6);
        assert!(lines[2].sub_text.is_none());
    }

    #[test]
    fn check_weapi_business_code_maps_auth_expired_and_rate_limit_explicitly() {
        assert_eq!(
            check_weapi_business_code(
                "/weapi/v3/discovery/recommend/songs",
                &json!({ "code": 200 })
            ),
            Ok(())
        );
        assert_eq!(
            check_weapi_business_code(
                "/weapi/v3/discovery/recommend/songs",
                &json!({ "data": [] })
            ),
            Ok(())
        );
        assert!(matches!(
            check_weapi_business_code(
                "/weapi/v3/discovery/recommend/songs",
                &json!({ "code": 301 })
            ),
            Err(AppError::AuthExpired(_))
        ));
        assert!(matches!(
            check_weapi_business_code("/weapi/cloudsearch/get/web", &json!({ "code": -460 })),
            Err(AppError::Network(_))
        ));
        assert!(matches!(
            check_weapi_business_code("/weapi/cloudsearch/get/web", &json!({ "code": -462 })),
            Err(AppError::Network(_))
        ));
    }
}

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde_json::Value;

use crate::netease::parser::{ensure_https, parse_bilingual_lrc};
use crate::netease::LyricLineDto;

use super::models::{QqAlbumCard, QqAlbumDetail, QqArtistBrief, QqPlaylist, QqTrack};

pub fn qq_album_cover_url(album_mid: &str) -> String {
    let trimmed = album_mid.trim();
    if trimmed.is_empty() {
        String::new()
    } else {
        format!("https://y.gtimg.cn/music/photo_new/T002R300x300M000{trimmed}.jpg")
    }
}

pub fn json_to_i64(val: Option<&Value>) -> i64 {
    val.and_then(|v| {
        v.as_i64()
            .or_else(|| v.as_u64().and_then(|u| i64::try_from(u).ok()))
            .or_else(|| v.as_str().and_then(|s| s.trim().parse::<i64>().ok()))
    })
    .unwrap_or(0)
}

/// Parse a QQ Music track from either `DoSearchForQQMusicDesktop` or `uniform_get_Dissinfo`.
pub fn parse_qq_track(item: &Value) -> Option<QqTrack> {
    let song_mid = item
        .get("mid")
        .or_else(|| item.get("songmid"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())?
        .to_string();

    let song_id = json_to_i64(item.get("id").or_else(|| item.get("songid")));
    let title = item
        .get("title")
        .or_else(|| item.get("name"))
        .or_else(|| item.get("songname"))
        .and_then(|v| v.as_str())
        .unwrap_or("未知歌曲")
        .trim()
        .to_string();

    let media_mid = item
        .pointer("/file/media_mid")
        .or_else(|| item.get("strMediaMid"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(&song_mid)
        .to_string();

    let singers: Vec<QqArtistBrief> = item
        .get("singer")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|s| {
                    let name = s
                        .get("name")
                        .or_else(|| s.get("title"))
                        .and_then(|v| v.as_str())
                        .map(str::trim)
                        .filter(|n| !n.is_empty())?;
                    let singer_mid = s
                        .get("mid")
                        .or_else(|| s.get("singer_mid"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .trim()
                        .to_string();
                    Some(QqArtistBrief {
                        singer_mid,
                        name: name.to_string(),
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    let artist = if singers.is_empty() {
        "未知歌手".into()
    } else {
        singers
            .iter()
            .map(|s| s.name.as_str())
            .collect::<Vec<_>>()
            .join(" / ")
    };

    let album_mid = item
        .pointer("/album/mid")
        .or_else(|| item.get("albummid"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let album = item
        .pointer("/album/name")
        .or_else(|| item.pointer("/album/title"))
        .or_else(|| item.get("albumname"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();

    let duration_secs = json_to_i64(item.get("interval")) as f64;
    let pay_play = json_to_i64(
        item.pointer("/pay/pay_play")
            .or_else(|| item.pointer("/pay/payplay")),
    );

    let size_flac = json_to_i64(
        item.pointer("/file/size_flac")
            .or_else(|| item.get("sizeflac")),
    );
    let size_320 = json_to_i64(
        item.pointer("/file/size_320mp3")
            .or_else(|| item.get("size320")),
    );
    let quality_tag = if size_flac > 0 {
        "FLAC".to_string()
    } else if size_320 > 0 {
        "HQ".to_string()
    } else {
        "STD".to_string()
    };

    Some(QqTrack {
        song_id,
        song_mid,
        media_mid,
        title,
        artist,
        singers,
        album,
        cover_url: qq_album_cover_url(&album_mid),
        album_mid,
        duration_secs,
        pay_play,
        quality_tag,
    })
}

/// Parse a playlist card returned by `DoSearchForQQMusicDesktop` (`search_type=3`).
pub fn parse_qq_search_playlist(item: &Value) -> Option<QqPlaylist> {
    let id = json_to_i64(item.get("dissid").or_else(|| item.get("tid")));
    if id <= 0 {
        return None;
    }
    let title = item
        .get("dissname")
        .or_else(|| item.get("title"))
        .and_then(|v| v.as_str())
        .unwrap_or("QQ 音乐歌单")
        .trim()
        .to_string();
    let creator = item
        .pointer("/creator/name")
        .or_else(|| item.get("nickname"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let cover_url = item
        .get("imgurl")
        .or_else(|| item.get("logo"))
        .and_then(|v| v.as_str())
        .map(ensure_https)
        .unwrap_or_default();
    let track_count = json_to_i64(item.get("song_count").or_else(|| item.get("songnum")));
    let subtitle = item
        .get("introduction")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| {
            if track_count > 0 {
                format!("{track_count} 首歌曲")
            } else {
                "QQ 音乐歌单".into()
            }
        });

    Some(QqPlaylist {
        id,
        dir_id: 0,
        title,
        subtitle,
        creator,
        cover_url,
        track_count,
        is_liked: false,
        is_user_created: false,
    })
}

/// Parse user's "我喜欢" and created playlists from `fcg_get_profile_homepage.fcg`.
pub fn parse_profile_playlists(json: &Value, default_creator: &str) -> Vec<QqPlaylist> {
    let mut out = Vec::new();
    let creator = json
        .pointer("/data/creator/nick")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(default_creator)
        .to_string();

    if let Some(mymusic) = json.pointer("/data/mymusic").and_then(|v| v.as_array()) {
        for entry in mymusic {
            let id = json_to_i64(entry.get("id").or_else(|| entry.get("tid")));
            if id <= 0 {
                continue;
            }
            let title = entry
                .get("title")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("我喜欢")
                .to_string();
            let track_count = json_to_i64(entry.get("num0").or_else(|| entry.get("songnum")));
            let cover_url = entry
                .get("laypic")
                .or_else(|| entry.get("picurl"))
                .and_then(|v| v.as_str())
                .map(ensure_https)
                .unwrap_or_default();
            let is_liked =
                entry.get("type").and_then(|v| v.as_i64()) == Some(1) || title.contains("喜欢");
            let dir_id = json_to_i64(entry.get("dirid").or_else(|| entry.get("dirId")));
            out.push(QqPlaylist {
                id,
                dir_id: if dir_id > 0 {
                    dir_id
                } else if is_liked {
                    201
                } else {
                    0
                },
                title,
                subtitle: format!("{track_count} 首歌曲"),
                creator: creator.clone(),
                cover_url,
                track_count,
                is_liked,
                is_user_created: true,
            });
        }
    }

    if let Some(created) = json.pointer("/data/mydiss/list").and_then(|v| v.as_array()) {
        for entry in created {
            let id = json_to_i64(entry.get("dissid").or_else(|| entry.get("tid")));
            if id <= 0 || out.iter().any(|p| p.id == id) {
                continue;
            }
            let title = entry
                .get("title")
                .or_else(|| entry.get("diss_name"))
                .and_then(|v| v.as_str())
                .unwrap_or("自建歌单")
                .trim()
                .to_string();
            let subtitle = entry
                .get("subtitle")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            let track_count = json_to_i64(entry.get("song_cnt").or_else(|| entry.get("songnum")));
            let cover_url = entry
                .get("picurl")
                .or_else(|| entry.get("diss_cover"))
                .and_then(|v| v.as_str())
                .map(ensure_https)
                .unwrap_or_default();
            let dir_id = json_to_i64(entry.get("dirid").or_else(|| entry.get("dirId")));
            out.push(QqPlaylist {
                id,
                dir_id,
                title,
                subtitle: if subtitle.is_empty() {
                    format!("{track_count} 首歌曲")
                } else {
                    subtitle
                },
                creator: creator.clone(),
                cover_url,
                track_count,
                is_liked: false,
                is_user_created: true,
            });
        }
    }

    out
}

/// Parse user playlists returned by `music.musicasset.PlaylistBaseRead.GetPlaylistByUin`.
pub fn parse_playlist_base_read(json: &Value, default_creator: &str) -> Vec<QqPlaylist> {
    let mut out = Vec::new();
    let list = json
        .pointer("/req_0/data/v_playlist")
        .or_else(|| json.pointer("/req_0/data/list"))
        .and_then(|v| v.as_array());

    let Some(items) = list else {
        return out;
    };

    for entry in items {
        let id = json_to_i64(
            entry
                .get("tid")
                .or_else(|| entry.get("dissid"))
                .or_else(|| entry.get("id")),
        );
        if id <= 0 {
            continue;
        }
        let dir_id = json_to_i64(entry.get("dirId").or_else(|| entry.get("dirid")));
        let title = entry
            .get("dirName")
            .or_else(|| entry.get("title"))
            .or_else(|| entry.get("diss_name"))
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(if dir_id == 201 {
                "我喜欢"
            } else {
                "QQ 音乐歌单"
            })
            .to_string();
        let track_count = json_to_i64(
            entry
                .get("songNum")
                .or_else(|| entry.get("songnum"))
                .or_else(|| entry.get("song_cnt")),
        );
        let cover_url = entry
            .get("picUrl")
            .or_else(|| entry.get("picurl"))
            .or_else(|| entry.get("diss_cover"))
            .and_then(|v| v.as_str())
            .map(ensure_https)
            .unwrap_or_default();
        let is_liked = dir_id == 201 || title.contains("喜欢");

        out.push(QqPlaylist {
            id,
            dir_id,
            title,
            subtitle: format!("{track_count} 首歌曲"),
            creator: default_creator.to_string(),
            cover_url,
            track_count,
            is_liked,
            is_user_created: true,
        });
    }

    // Keep "我喜欢" first for familiar library UX
    out.sort_by_key(|p| !p.is_liked);
    out
}

/// Parse user's favorite/collected albums from `fcg_get_profile_order_asset.fcg` (`reqtype=2`).
pub fn parse_qq_fav_albums(json: &Value) -> Vec<QqAlbumCard> {
    let list = json
        .pointer("/data/albumlist")
        .or_else(|| json.pointer("/data/list"))
        .and_then(|v| v.as_array());

    let Some(items) = list else {
        return Vec::new();
    };

    let mut out = Vec::new();
    for entry in items {
        let album_mid = entry
            .get("albummid")
            .or_else(|| entry.get("albumMid"))
            .or_else(|| entry.get("mid"))
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty());
        let Some(album_mid) = album_mid else {
            continue;
        };
        if out.iter().any(|a: &QqAlbumCard| a.album_mid == album_mid) {
            continue;
        }
        let name = entry
            .get("albumname")
            .or_else(|| entry.get("albumName"))
            .or_else(|| entry.get("name"))
            .and_then(|v| v.as_str())
            .unwrap_or("未知专辑")
            .trim()
            .to_string();
        let artist = entry
            .get("singer")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|s| s.get("name").and_then(|v| v.as_str()))
                    .filter(|n| !n.trim().is_empty())
                    .collect::<Vec<_>>()
                    .join(" / ")
            })
            .filter(|s| !s.is_empty())
            .or_else(|| {
                entry
                    .get("singername")
                    .or_else(|| entry.get("singerName"))
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string)
            })
            .unwrap_or_else(|| "未知歌手".into());
        let publish_date = entry
            .get("pubtime")
            .or_else(|| entry.get("publishDate"))
            .or_else(|| entry.get("public_time"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        let song_count = json_to_i64(
            entry
                .get("songnum")
                .or_else(|| entry.get("song_count"))
                .or_else(|| entry.get("totalNum")),
        );

        let singer_mid = entry
            .get("singer")
            .and_then(|v| v.as_array())
            .and_then(|arr| arr.first())
            .and_then(|s| s.get("mid").and_then(|v| v.as_str()))
            .or_else(|| {
                entry
                    .get("singermid")
                    .or_else(|| entry.get("singerMid"))
                    .or_else(|| entry.get("singerMID"))
                    .and_then(|v| v.as_str())
            })
            .unwrap_or("")
            .trim()
            .to_string();

        out.push(QqAlbumCard {
            cover_url: qq_album_cover_url(album_mid),
            album_mid: album_mid.to_string(),
            name,
            artist,
            singer_mid,
            publish_date,
            song_count,
        });
    }
    out
}

/// Parse user's collected third-party playlists from `fcg_get_profile_order_asset.fcg` (`reqtype=3`).
pub fn parse_qq_collected_playlists(json: &Value) -> Vec<QqPlaylist> {
    let list = json
        .pointer("/data/cdlist")
        .or_else(|| json.pointer("/data/disslist"))
        .and_then(|v| v.as_array());

    let Some(items) = list else {
        return Vec::new();
    };

    items
        .iter()
        .filter_map(|entry| {
            let id = json_to_i64(entry.get("dissid").or_else(|| entry.get("tid")));
            if id <= 0 {
                return None;
            }
            let title = entry
                .get("dissname")
                .or_else(|| entry.get("title"))
                .and_then(|v| v.as_str())
                .unwrap_or("收藏歌单")
                .trim()
                .to_string();
            let creator = entry
                .get("nickname")
                .or_else(|| entry.pointer("/creator/name"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string();
            let cover_url = entry
                .get("logo")
                .or_else(|| entry.get("picurl"))
                .and_then(|v| v.as_str())
                .map(ensure_https)
                .unwrap_or_default();
            let track_count = json_to_i64(entry.get("songnum").or_else(|| entry.get("song_cnt")));
            Some(QqPlaylist {
                id,
                dir_id: 0,
                title,
                subtitle: format!("{track_count} 首歌曲"),
                creator,
                cover_url,
                track_count,
                is_liked: false,
                is_user_created: false,
            })
        })
        .collect()
}

/// Parse batched `AlbumInfoServer.GetAlbumDetail` (`detail`) + `AlbumSongList.GetAlbumSongList` (`songs`).
pub fn parse_qq_album_detail(album_mid: &str, json: &Value) -> Option<QqAlbumDetail> {
    let basic = json.pointer("/detail/data/basicInfo");
    let songs_data = json.pointer("/songs/data");

    let tracks: Vec<QqTrack> = songs_data
        .and_then(|d| d.get("songList"))
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|row| row.get("songInfo").or(Some(row)).and_then(parse_qq_track))
                .collect()
        })
        .unwrap_or_default();

    let name = basic
        .and_then(|b| b.get("albumName"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .or_else(|| {
            tracks
                .first()
                .map(|t| t.album.clone())
                .filter(|s| !s.is_empty())
        })?;

    let artist = json
        .pointer("/detail/data/singer/singerList")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|s| s.get("name").and_then(|v| v.as_str()))
                .filter(|n| !n.trim().is_empty())
                .collect::<Vec<_>>()
                .join(" / ")
        })
        .filter(|s| !s.is_empty())
        .or_else(|| tracks.first().map(|t| t.artist.clone()))
        .unwrap_or_else(|| "未知歌手".into());

    let publish_date = basic
        .and_then(|b| b.get("publishDate"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let description = basic
        .and_then(|b| b.get("desc"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let total_num = json_to_i64(songs_data.and_then(|d| d.get("totalNum")));
    let song_count = if total_num > 0 {
        total_num
    } else {
        tracks.len() as i64
    };

    let singer_mid = json
        .pointer("/detail/data/singer/singerList/0/mid")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .or_else(|| {
            tracks
                .first()
                .and_then(|t| t.singers.first())
                .map(|s| s.singer_mid.clone())
                .filter(|s| !s.is_empty())
        })
        .unwrap_or_default();

    Some(QqAlbumDetail {
        album: QqAlbumCard {
            album_mid: album_mid.to_string(),
            name,
            artist,
            singer_mid,
            cover_url: qq_album_cover_url(album_mid),
            publish_date,
            song_count,
        },
        description,
        tracks,
    })
}

/// Decode Base64-encoded QQ Music LRC + optional translation LRC into shared `LyricLineDto` rows.
pub fn parse_qq_lyric_response(json: &Value) -> Vec<LyricLineDto> {
    let raw_lrc = json
        .pointer("/req_0/data/lyric")
        .and_then(|v| v.as_str())
        .and_then(|b64| BASE64.decode(b64).ok())
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .unwrap_or_default();

    let raw_trans = json
        .pointer("/req_0/data/trans")
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty())
        .and_then(|b64| BASE64.decode(b64).ok())
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .unwrap_or_default();

    parse_bilingual_lrc(&raw_lrc, &raw_trans)
}

/// Choose ordered `(filename, cache_level, quality_tag)` candidates for `CgiGetVkey` based on
/// the user's preferred audio quality. Only unencrypted authorized formats (`F000`/`M800`/`M500`)
/// are ever requested.
pub fn vkey_quality_candidates(
    media_mid: &str,
    preferred_quality: &str,
) -> Vec<(String, &'static str, &'static str)> {
    let m500 = (format!("M500{media_mid}.mp3"), "standard", "STD");
    let m800 = (format!("M800{media_mid}.mp3"), "exhigh", "HQ");
    let f000 = (format!("F000{media_mid}.flac"), "lossless", "FLAC");

    match preferred_quality.trim().to_ascii_lowercase().as_str() {
        "standard" => vec![m500],
        "lossless" | "hires" | "hi-res" => vec![f000, m800, m500],
        _ => vec![m800, m500],
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parses_search_track_with_separate_media_mid_and_flac_badge() {
        let raw = json!({
            "id": 97773,
            "mid": "0039MnYb0qxYhV",
            "title": "晴天",
            "interval": 269,
            "singer": [{"mid": "0025NhlN2yWrP4", "name": "周杰伦"}],
            "album": {"mid": "000MkMni19ClKG", "name": "叶惠美"},
            "file": {"media_mid": "003Qui1q2u1Zho", "size_flac": 55397039, "size_320mp3": 10760000},
            "pay": {"pay_play": 1}
        });
        let track = parse_qq_track(&raw).unwrap();
        assert_eq!(track.song_id, 97773);
        assert_eq!(track.song_mid, "0039MnYb0qxYhV");
        assert_eq!(track.media_mid, "003Qui1q2u1Zho");
        assert_eq!(track.artist, "周杰伦");
        assert_eq!(track.singers.len(), 1);
        assert_eq!(track.singers[0].singer_mid, "0025NhlN2yWrP4");
        assert_eq!(track.album, "叶惠美");
        assert_eq!(track.quality_tag, "FLAC");
        assert_eq!(track.pay_play, 1);
        assert!(track.cover_url.contains("000MkMni19ClKG.jpg"));
    }

    #[test]
    fn parses_profile_and_playlist_base_read_including_liked_songs() {
        let profile = json!({
            "data": {
                "creator": {"nick": "测试用户"},
                "mymusic": [{"id": "7654321098", "title": "我喜欢", "num0": 42, "type": 1}],
                "mydiss": {"list": [{"dissid": 123456, "title": "游戏 BGM", "song_cnt": 15}]}
            }
        });
        let list = parse_profile_playlists(&profile, "fallback");
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].id, 7_654_321_098);
        assert!(list[0].is_liked);
        assert_eq!(list[0].track_count, 42);
        assert_eq!(list[1].id, 123_456);
        assert_eq!(list[1].title, "游戏 BGM");

        let base_read = json!({
            "req_0": {
                "data": {
                    "v_playlist": [
                        {"tid": "222222", "dirId": 2, "dirName": "学习轻音乐", "songNum": 8},
                        {"tid": "999999", "dirId": 201, "dirName": "我喜欢", "songNum": 30}
                    ]
                }
            }
        });
        let base_list = parse_playlist_base_read(&base_read, "测试用户");
        assert_eq!(base_list.len(), 2);
        assert!(base_list[0].is_liked, "Liked playlist should sort first");
        assert_eq!(base_list[0].id, 999_999);
        assert_eq!(base_list[0].dir_id, 201);
        assert!(base_list[0].is_user_created);
        assert_eq!(base_list[1].dir_id, 2);
        assert!(base_list[1].is_user_created);
    }

    #[test]
    fn parses_base64_bilingual_qq_lyrics() {
        let lrc = BASE64.encode("[00:01.00]Hello world\n[00:05.00]Second line");
        let trans = BASE64.encode("[00:01.00]你好世界");
        let payload = json!({
            "req_0": { "data": { "lyric": lrc, "trans": trans } }
        });
        let lines = parse_qq_lyric_response(&payload);
        assert_eq!(lines.len(), 2);
        assert_eq!(lines[0].text, "Hello world");
        assert_eq!(lines[0].sub_text.as_deref(), Some("你好世界"));
        assert_eq!(lines[1].text, "Second line");
    }

    #[test]
    fn vkey_candidates_respect_quality_hierarchy_without_drm_formats() {
        let lossless = vkey_quality_candidates("003Qui1q2u1Zho", "lossless");
        assert_eq!(lossless.len(), 3);
        assert_eq!(lossless[0].0, "F000003Qui1q2u1Zho.flac");
        assert_eq!(lossless[1].0, "M800003Qui1q2u1Zho.mp3");
        assert_eq!(lossless[2].0, "M500003Qui1q2u1Zho.mp3");

        let std = vkey_quality_candidates("003Qui1q2u1Zho", "standard");
        assert_eq!(std.len(), 1);
        assert_eq!(std[0].0, "M500003Qui1q2u1Zho.mp3");
    }

    #[test]
    fn parses_qq_fav_albums_and_batched_album_detail() {
        let fav = json!({
            "code": 0,
            "data": {
                "albumlist": [{
                    "albummid": "000MkMni19ClKG",
                    "albumname": "叶惠美",
                    "singer": [{"name": "周杰伦"}],
                    "pubtime": "2003-07-31",
                    "songnum": 11
                }]
            }
        });
        let albums = parse_qq_fav_albums(&fav);
        assert_eq!(albums.len(), 1);
        assert_eq!(albums[0].album_mid, "000MkMni19ClKG");
        assert_eq!(albums[0].name, "叶惠美");
        assert_eq!(albums[0].artist, "周杰伦");
        assert_eq!(albums[0].song_count, 11);

        let detail_json = json!({
            "detail": {
                "code": 0,
                "data": {
                    "basicInfo": {
                        "albumMid": "000MkMni19ClKG",
                        "albumName": "叶惠美",
                        "publishDate": "2003-07-31",
                        "desc": "经典华语专辑"
                    },
                    "singer": { "singerList": [{ "name": "周杰伦" }] }
                }
            },
            "songs": {
                "code": 0,
                "data": {
                    "totalNum": 11,
                    "songList": [{
                        "songInfo": {
                            "id": 97771,
                            "mid": "001n4C3p1yv0FU",
                            "title": "以父之名",
                            "interval": 342,
                            "singer": [{"name": "周杰伦"}],
                            "album": {"mid": "000MkMni19ClKG", "name": "叶惠美"},
                            "file": {"media_mid": "002ExFMX2Jt6gv", "size_flac": 100},
                            "pay": {"pay_play": 1}
                        }
                    }]
                }
            }
        });
        let detail = parse_qq_album_detail("000MkMni19ClKG", &detail_json).unwrap();
        assert_eq!(detail.album.name, "叶惠美");
        assert_eq!(detail.description, "经典华语专辑");
        assert_eq!(detail.tracks.len(), 1);
        assert_eq!(detail.tracks[0].title, "以父之名");
        assert_eq!(detail.tracks[0].media_mid, "002ExFMX2Jt6gv");
    }
}

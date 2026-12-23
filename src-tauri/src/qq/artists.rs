use anyhow::Result;
use serde_json::{json, Value};

use crate::error::AppError;
use crate::netease::parser::ensure_https;

use super::client::QqClient;
use super::models::{QqAlbumCard, QqArtistCard, QqArtistDetail, QqSearchAll, QqTrack};
use super::parser::{json_to_i64, parse_qq_search_playlist, parse_qq_track, qq_album_cover_url};

pub fn qq_singer_avatar_url(singer_mid: &str) -> String {
    let trimmed = singer_mid.trim();
    if trimmed.is_empty() {
        String::new()
    } else {
        format!("https://y.gtimg.cn/music/photo_new/T001R300x300M000{trimmed}.jpg")
    }
}

/// Parse an album card returned by `DoSearchForQQMusicDesktop` (`search_type=2`).
pub fn parse_qq_search_album(item: &Value) -> Option<QqAlbumCard> {
    let album_mid = item
        .get("albumMID")
        .or_else(|| item.get("albumMid"))
        .or_else(|| item.get("albummid"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())?
        .to_string();
    let name = item
        .get("albumName")
        .or_else(|| item.get("albumname"))
        .and_then(|v| v.as_str())
        .unwrap_or("未知专辑")
        .trim()
        .to_string();
    let artist = item
        .get("singerName")
        .or_else(|| item.get("singername"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .or_else(|| {
            item.get("singer_list")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|s| s.get("name").and_then(|v| v.as_str()))
                        .collect::<Vec<_>>()
                        .join(" / ")
                })
                .filter(|s| !s.is_empty())
        })
        .unwrap_or_else(|| "未知歌手".into());
    let singer_mid = item
        .get("singerMID")
        .or_else(|| item.get("singerMid"))
        .or_else(|| item.pointer("/singer_list/0/mid"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let publish_date = item
        .get("publicTime")
        .or_else(|| item.get("publishDate"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();
    let song_count = json_to_i64(item.get("song_count").or_else(|| item.get("totalNum")));
    let cover_url = qq_album_cover_url(&album_mid);

    Some(QqAlbumCard {
        album_mid,
        name,
        artist,
        singer_mid,
        cover_url,
        publish_date,
        song_count,
    })
}

/// Parse an artist card returned by `DoSearchForQQMusicDesktop` (`search_type=1`).
pub fn parse_qq_search_artist(item: &Value) -> Option<QqArtistCard> {
    let singer_mid = item
        .get("singerMID")
        .or_else(|| item.get("singerMid"))
        .or_else(|| item.get("mid"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())?
        .to_string();
    let name = item
        .get("singerName")
        .or_else(|| item.get("name"))
        .and_then(|v| v.as_str())
        .unwrap_or("未知歌手")
        .trim()
        .to_string();
    let avatar_url = item
        .get("singerPic")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ensure_https)
        .unwrap_or_else(|| qq_singer_avatar_url(&singer_mid));
    let song_count = json_to_i64(item.get("songNum").or_else(|| item.get("song_num")));
    let album_count = json_to_i64(item.get("albumNum").or_else(|| item.get("album_num")));

    Some(QqArtistCard {
        singer_mid,
        name,
        avatar_url,
        song_count,
        album_count,
    })
}

/// Parse batched `GetSingerDetail` (`detail`) + `GetSingerSongList` (`songs`) + `GetAlbumList` (`albums`).
pub fn parse_qq_artist_detail(singer_mid: &str, json: &Value) -> Option<QqArtistDetail> {
    let info = json.pointer("/detail/data/singer_list/0");
    let songs_data = json.pointer("/songs/data");
    let albums_data = json.pointer("/albums/data");

    let hot_songs: Vec<QqTrack> = songs_data
        .and_then(|d| d.get("songList"))
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|row| row.get("songInfo").or(Some(row)).and_then(parse_qq_track))
                .collect()
        })
        .unwrap_or_default();

    let name = info
        .and_then(|i| i.pointer("/basic_info/name"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .or_else(|| {
            hot_songs
                .first()
                .and_then(|t| t.singers.first())
                .map(|s| s.name.clone())
        })?;

    let avatar_url = info
        .and_then(|i| i.pointer("/pic/pic"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ensure_https)
        .unwrap_or_else(|| qq_singer_avatar_url(singer_mid));

    let brief_desc = info
        .and_then(|i| i.pointer("/ex_info/desc"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .trim()
        .to_string();

    let albums: Vec<QqAlbumCard> = albums_data
        .and_then(|d| d.get("albumList"))
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|entry| {
                    let mut card = parse_qq_search_album(entry)?;
                    if card.singer_mid.is_empty() {
                        card.singer_mid = singer_mid.to_string();
                    }
                    if card.artist == "未知歌手" {
                        card.artist = name.clone();
                    }
                    Some(card)
                })
                .collect()
        })
        .unwrap_or_default();

    let song_count = json_to_i64(songs_data.and_then(|d| d.get("totalNum")));
    let album_count = json_to_i64(albums_data.and_then(|d| d.get("total")));

    Some(QqArtistDetail {
        singer_mid: singer_mid.to_string(),
        name,
        avatar_url,
        brief_desc,
        song_count: if song_count > 0 {
            song_count
        } else {
            hot_songs.len() as i64
        },
        album_count: if album_count > 0 {
            album_count
        } else {
            albums.len() as i64
        },
        hot_songs,
        albums,
    })
}

impl QqClient {
    /// Search QQ Music across songs (`0`), artists (`1`), albums (`2`), and playlists (`3`) in parallel.
    pub async fn search_all(&self, keywords: &str, limit: i64) -> Result<QqSearchAll> {
        let trimmed = keywords.trim();
        if trimmed.is_empty() {
            return Ok(QqSearchAll {
                songs: Vec::new(),
                artists: Vec::new(),
                albums: Vec::new(),
                playlists: Vec::new(),
            });
        }

        let per_page = limit.clamp(5, 40);
        let songs_fut = self.musicu_post(
            json!({
                "comm": { "ct": "19", "cv": "1859", "uin": "0" },
                "req_0": {
                    "method": "DoSearchForQQMusicDesktop",
                    "module": "music.search.SearchCgiService",
                    "param": {
                        "grp": 1,
                        "num_per_page": per_page,
                        "page_num": 1,
                        "query": trimmed,
                        "search_type": 0
                    }
                }
            }),
            None,
        );
        let artists_fut = self.musicu_post(
            json!({
                "comm": { "ct": "19", "cv": "1859", "uin": "0" },
                "req_0": {
                    "method": "DoSearchForQQMusicDesktop",
                    "module": "music.search.SearchCgiService",
                    "param": {
                        "grp": 1,
                        "num_per_page": 12,
                        "page_num": 1,
                        "query": trimmed,
                        "search_type": 1
                    }
                }
            }),
            None,
        );
        let albums_fut = self.musicu_post(
            json!({
                "comm": { "ct": "19", "cv": "1859", "uin": "0" },
                "req_0": {
                    "method": "DoSearchForQQMusicDesktop",
                    "module": "music.search.SearchCgiService",
                    "param": {
                        "grp": 1,
                        "num_per_page": 15,
                        "page_num": 1,
                        "query": trimmed,
                        "search_type": 2
                    }
                }
            }),
            None,
        );
        let playlists_fut = self.musicu_post(
            json!({
                "comm": { "ct": "19", "cv": "1859", "uin": "0" },
                "req_0": {
                    "method": "DoSearchForQQMusicDesktop",
                    "module": "music.search.SearchCgiService",
                    "param": {
                        "grp": 1,
                        "num_per_page": 12,
                        "page_num": 1,
                        "query": trimmed,
                        "search_type": 3
                    }
                }
            }),
            None,
        );

        let (songs_res, artists_res, albums_res, playlists_res) =
            tokio::join!(songs_fut, artists_fut, albums_fut, playlists_fut);

        let songs = songs_res?
            .pointer("/req_0/data/body/song/list")
            .and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(parse_qq_track).collect())
            .unwrap_or_default();

        let artists = match artists_res {
            Ok(v) => v
                .pointer("/req_0/data/body/singer/list")
                .and_then(|v| v.as_array())
                .map(|arr| arr.iter().filter_map(parse_qq_search_artist).collect())
                .unwrap_or_default(),
            Err(e) => {
                log::warn!("QQ artist search failed while song search succeeded: {e}");
                Vec::new()
            }
        };

        let albums = match albums_res {
            Ok(v) => v
                .pointer("/req_0/data/body/album/list")
                .and_then(|v| v.as_array())
                .map(|arr| arr.iter().filter_map(parse_qq_search_album).collect())
                .unwrap_or_default(),
            Err(e) => {
                log::warn!("QQ album search failed while song search succeeded: {e}");
                Vec::new()
            }
        };

        let playlists = match playlists_res {
            Ok(v) => v
                .pointer("/req_0/data/body/songlist/list")
                .and_then(|v| v.as_array())
                .map(|arr| arr.iter().filter_map(parse_qq_search_playlist).collect())
                .unwrap_or_default(),
            Err(e) => {
                log::warn!("QQ playlist search failed while song search succeeded: {e}");
                Vec::new()
            }
        };

        Ok(QqSearchAll {
            songs,
            artists,
            albums,
            playlists,
        })
    }

    /// Fetch QQ Music artist profile, hot songs, and albums in a single batched `musicu` call.
    pub async fn get_artist_detail(&self, singer_mid: &str) -> Result<QqArtistDetail> {
        let trimmed = singer_mid.trim();
        if trimmed.is_empty() {
            return Err(AppError::InvalidInput("歌手标识不能为空".into()).into());
        }

        let res = self
            .musicu_post(
                json!({
                    "comm": { "ct": 24, "cv": 0 },
                    "detail": {
                        "module": "music.musichallSinger.SingerInfoInter",
                        "method": "GetSingerDetail",
                        "param": {
                            "singer_mids": [trimmed],
                            "ex_singer": 1,
                            "wiki_singer": 0,
                            "group_singer": 0,
                            "pic": 1,
                            "photos": 0
                        }
                    },
                    "songs": {
                        "module": "music.musichallSong.SongListInter",
                        "method": "GetSingerSongList",
                        "param": {
                            "singerMid": trimmed,
                            "begin": 0,
                            "num": 50,
                            "order": 1
                        }
                    },
                    "albums": {
                        "module": "music.musichallAlbum.AlbumListServer",
                        "method": "GetAlbumList",
                        "param": {
                            "singerMid": trimmed,
                            "begin": 0,
                            "num": 30,
                            "order": 0
                        }
                    }
                }),
                None,
            )
            .await?;

        parse_qq_artist_detail(trimmed, &res)
            .ok_or_else(|| AppError::Network("获取 QQ 音乐歌手主页失败".into()).into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_qq_search_artists_albums_and_batched_artist_detail() {
        let artist_raw = json!({
            "singerMID": "0025NhlN2yWrP4",
            "singerName": "周杰伦",
            "singerPic": "http://y.gtimg.cn/music/photo_new/T001R150x150M0000025NhlN2yWrP4_11.jpg",
            "songNum": 1012,
            "albumNum": 43
        });
        let artist = parse_qq_search_artist(&artist_raw).unwrap();
        assert_eq!(artist.singer_mid, "0025NhlN2yWrP4");
        assert_eq!(artist.name, "周杰伦");
        assert!(artist.avatar_url.starts_with("https://"));
        assert_eq!(artist.song_count, 1012);
        assert_eq!(artist.album_count, 43);

        let album_raw = json!({
            "albumMID": "0041WVfh2vtlJE",
            "albumName": "太阳之子",
            "publicTime": "2026-03-25",
            "singerMID": "0025NhlN2yWrP4",
            "singerName": "周杰伦",
            "song_count": 13
        });
        let album = parse_qq_search_album(&album_raw).unwrap();
        assert_eq!(album.album_mid, "0041WVfh2vtlJE");
        assert_eq!(album.singer_mid, "0025NhlN2yWrP4");
        assert_eq!(album.song_count, 13);

        let detail_json = json!({
            "detail": {
                "code": 0,
                "data": {
                    "singer_list": [{
                        "basic_info": { "name": "周杰伦", "singer_mid": "0025NhlN2yWrP4" },
                        "ex_info": { "desc": "华语流行男歌手" },
                        "pic": { "pic": "http://y.gtimg.cn/music/photo_new/T001R300x300M0000025NhlN2yWrP4_11.jpg" }
                    }]
                }
            },
            "songs": {
                "code": 0,
                "data": {
                    "totalNum": 1012,
                    "songList": [{
                        "songInfo": {
                            "id": 97773,
                            "mid": "0039MnYb0qxYhV",
                            "title": "晴天",
                            "interval": 269,
                            "singer": [{"mid": "0025NhlN2yWrP4", "name": "周杰伦"}],
                            "album": {"mid": "000MkMni19ClKG", "name": "叶惠美"},
                            "file": {"media_mid": "003Qui1q2u1Zho", "size_flac": 100},
                            "pay": {"pay_play": 1}
                        }
                    }]
                }
            },
            "albums": {
                "code": 0,
                "data": {
                    "total": 43,
                    "albumList": [{
                        "albumMid": "0041WVfh2vtlJE",
                        "albumName": "太阳之子",
                        "publishDate": "2026-03-25",
                        "singerName": "周杰伦"
                    }]
                }
            }
        });
        let detail = parse_qq_artist_detail("0025NhlN2yWrP4", &detail_json).unwrap();
        assert_eq!(detail.name, "周杰伦");
        assert_eq!(detail.brief_desc, "华语流行男歌手");
        assert!(detail.avatar_url.starts_with("https://"));
        assert_eq!(detail.song_count, 1012);
        assert_eq!(detail.album_count, 43);
        assert_eq!(detail.hot_songs.len(), 1);
        assert_eq!(detail.albums.len(), 1);
        assert_eq!(detail.albums[0].singer_mid, "0025NhlN2yWrP4");
    }
}

use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

use anyhow::{anyhow, Result};
use parking_lot::Mutex;
use reqwest::header::{COOKIE, REFERER, SET_COOKIE, USER_AGENT};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use super::cache::ensure_cached_audio;
use super::crypto::{eapi_decrypt, eapi_encrypt, weapi_encrypt};
use super::models::*;
use super::session_store;

const NCM_BASE: &str = "https://music.163.com";
const NCM_EAPI_BASE: &str = "https://interface.music.163.com";
const DEFAULT_UA: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const EAPI_UA: &str =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 CloudMusic/0.1.1 NeteaseMusic/8.10.90";

#[derive(Debug, Default, Serialize, Deserialize)]
struct PersistedSession {
    cookies: HashMap<String, String>,
    custom_api_base: Option<String>,
}

pub struct NeteaseClient {
    http: Client,
    session: Mutex<PersistedSession>,
    scrobble_status: Mutex<ScrobbleStatus>,
}

impl NeteaseClient {
    pub fn new() -> Result<Self> {
        let http = Client::builder()
            .timeout(std::time::Duration::from_secs(15))
            .build()?;

        let mut persisted = session_store::load_session::<PersistedSession>().unwrap_or_default();
        // Ensure standard PC/web baseline cookies exist
        persisted
            .cookies
            .entry("os".into())
            .or_insert_with(|| "pc".into());
        persisted
            .cookies
            .entry("appver".into())
            .or_insert_with(|| "3.1.3.203419".into());

        Ok(Self {
            http,
            session: Mutex::new(persisted),
            scrobble_status: Mutex::new(ScrobbleStatus {
                synced_count: 0,
                synced_secs: 0,
                last_track_title: None,
                last_synced_at_ms: None,
            }),
        })
    }

    pub fn scrobble_status(&self) -> ScrobbleStatus {
        self.scrobble_status.lock().clone()
    }

    pub fn set_custom_api_base(&self, base: Option<String>) {
        let cleaned = base
            .map(|s| s.trim().trim_end_matches('/').to_string())
            .filter(|s| !s.is_empty());
        let mut s = self.session.lock();
        s.custom_api_base = cleaned;
        let _ = save_session(&s);
    }

    pub fn get_custom_api_base(&self) -> Option<String> {
        self.session.lock().custom_api_base.clone()
    }

    pub fn logout(&self) {
        let mut s = self.session.lock();
        s.cookies.clear();
        s.cookies.insert("os".into(), "pc".into());
        s.cookies.insert("appver".into(), "3.1.3.203419".into());
        let _ = save_session(&s);
    }

    pub fn has_login_cookie(&self) -> bool {
        self.session
            .lock()
            .cookies
            .get("MUSIC_U")
            .map(|v| !v.is_empty())
            .unwrap_or(false)
    }

    fn cookie_header(&self) -> (String, String) {
        let s = self.session.lock();
        let csrf = s.cookies.get("__csrf").cloned().unwrap_or_default();
        let header = s
            .cookies
            .iter()
            .map(|(k, v)| format!("{k}={v}"))
            .collect::<Vec<_>>()
            .join("; ");
        (header, csrf)
    }

    fn absorb_set_cookies(&self, headers: &reqwest::header::HeaderMap) {
        let mut changed = false;
        let mut s = self.session.lock();
        for val in headers.get_all(SET_COOKIE) {
            if let Ok(raw) = val.to_str() {
                if let Some(pair) = raw.split(';').next() {
                    if let Some((k, v)) = pair.split_once('=') {
                        let key = k.trim().to_string();
                        let value = v.trim().to_string();
                        if !key.is_empty() && !value.is_empty() {
                            s.cookies.insert(key, value);
                            changed = true;
                        }
                    }
                }
            }
        }
        if changed {
            let _ = save_session(&s);
        }
    }

    /// Perform an encrypted `weapi` POST directly to music.163.com (zero Node.js process).
    async fn weapi_post(&self, path: &str, mut payload: Value) -> Result<Value> {
        let (cookie_str, csrf) = self.cookie_header();
        if let Some(obj) = payload.as_object_mut() {
            obj.insert("csrf_token".into(), Value::String(csrf.clone()));
        }

        let json_str = serde_json::to_string(&payload)?;
        let (params, enc_sec_key) = weapi_encrypt(&json_str);
        let url = format!("{NCM_BASE}{path}?csrf_token={csrf}");

        let resp = self
            .http
            .post(&url)
            .header(USER_AGENT, DEFAULT_UA)
            .header(REFERER, "https://music.163.com/")
            .header(COOKIE, cookie_str)
            .form(&[("params", params), ("encSecKey", enc_sec_key)])
            .send()
            .await?;

        self.absorb_set_cookies(resp.headers());
        let text = resp.text().await?;
        let val: Value = serde_json::from_str(&text)
            .map_err(|e| anyhow!("Invalid NetEase JSON from {path}: {e}"))?;
        Ok(val)
    }

    /// Perform an encrypted `eapi` POST directly to interface.music.163.com (zero Node.js process).
    /// `api_path` should start with `/api/...`, e.g. `/api/listen/together/room/create`.
    pub async fn eapi_post(&self, api_path: &str, mut payload: Value) -> Result<Value> {
        let (cookie_str, csrf, music_u) = {
            let s = self.session.lock();
            let csrf = s.cookies.get("__csrf").cloned().unwrap_or_default();
            let music_u = s.cookies.get("MUSIC_U").cloned().unwrap_or_default();
            let header = s
                .cookies
                .iter()
                .map(|(k, v)| format!("{k}={v}"))
                .collect::<Vec<_>>()
                .join("; ");
            (header, csrf, music_u)
        };

        let now_ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let req_id = format!("{now_ms}_{:04}", (now_ms % 10000));

        let eapi_header = json!({
            "osver": "17.4",
            "appver": "8.10.90",
            "versioncode": "140",
            "os": "ios",
            "channel": "appstore",
            "requestId": req_id,
            "__csrf": csrf,
            "MUSIC_U": music_u,
            "e_r": false
        });

        if let Some(obj) = payload.as_object_mut() {
            obj.insert(
                "header".into(),
                Value::String(serde_json::to_string(&eapi_header)?),
            );
            obj.insert("e_r".into(), Value::Bool(false));
        }

        let json_str = serde_json::to_string(&payload)?;
        let params = eapi_encrypt(api_path, &json_str);
        let eapi_route = api_path.trim_start_matches("/api/");
        let url = format!("{NCM_EAPI_BASE}/eapi/{eapi_route}");

        let resp = self
            .http
            .post(&url)
            .header(USER_AGENT, EAPI_UA)
            .header(REFERER, "https://music.163.com/")
            .header(COOKIE, cookie_str)
            .form(&[("params", params)])
            .send()
            .await?;

        self.absorb_set_cookies(resp.headers());
        let raw_bytes = resp.bytes().await?;

        if let Ok(val) = serde_json::from_slice::<Value>(&raw_bytes) {
            return Ok(val);
        }

        if let Some(decrypted) = eapi_decrypt(&raw_bytes) {
            let val: Value = serde_json::from_slice(&decrypted)
                .map_err(|e| anyhow!("Invalid decrypted EAPI JSON from {api_path}: {e}"))?;
            return Ok(val);
        }

        let preview = String::from_utf8_lossy(&raw_bytes);
        Err(anyhow!(
            "Unexpected EAPI response from {api_path}: {}",
            &preview[..preview.len().min(180)]
        ))
    }

    // ---------- Auth & QR Login ----------

    pub async fn get_qr_key(&self) -> Result<QrKeyInfo> {
        let res = self
            .weapi_post("/weapi/login/qrcode/unikey", json!({ "type": 1 }))
            .await?;
        let unikey = res
            .get("unikey")
            .and_then(|v| v.as_str())
            .ok_or_else(|| anyhow!("Failed to get QR unikey: {res}"))?
            .to_string();
        let qr_url = format!("https://music.163.com/login?codekey={unikey}");
        Ok(QrKeyInfo { unikey, qr_url })
    }

    pub async fn check_qr_status(&self, unikey: &str) -> Result<QrCheckStatus> {
        let res = self
            .weapi_post(
                "/weapi/login/qrcode/client/login",
                json!({ "key": unikey, "type": 1 }),
            )
            .await?;
        let code = res.get("code").and_then(|v| v.as_i64()).unwrap_or(800);
        let message = res
            .get("message")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let nickname = res
            .get("nickname")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());
        let avatar_url = res
            .get("avatarUrl")
            .and_then(|v| v.as_str())
            .map(ensure_https);
        Ok(QrCheckStatus {
            code,
            message,
            nickname,
            avatar_url,
        })
    }

    pub async fn get_account(&self) -> Result<Option<NeteaseUser>> {
        let res = self
            .weapi_post("/weapi/w/nuser/account/get", json!({}))
            .await?;
        let profile = match res.get("profile") {
            Some(p) if p.is_object() => p,
            _ => return Ok(None),
        };
        let user_id = profile.get("userId").and_then(|v| v.as_i64()).unwrap_or(0);
        if user_id == 0 {
            return Ok(None);
        }
        Ok(Some(NeteaseUser {
            user_id,
            nickname: profile
                .get("nickname")
                .and_then(|v| v.as_str())
                .unwrap_or("网易云用户")
                .to_string(),
            avatar_url: profile
                .get("avatarUrl")
                .and_then(|v| v.as_str())
                .map(ensure_https)
                .unwrap_or_default(),
            vip_type: profile.get("vipType").and_then(|v| v.as_i64()).unwrap_or(0),
            signature: profile
                .get("signature")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
        }))
    }

    // ---------- Discovery & Recommendations ----------

    pub async fn get_daily_tracks(&self) -> Result<Vec<NeteaseTrack>> {
        let res = self
            .weapi_post("/weapi/v3/discovery/recommend/songs", json!({}))
            .await?;
        let arr = res
            .pointer("/data/dailySongs")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        Ok(arr.iter().filter_map(parse_track).collect())
    }

    pub async fn get_personal_fm(&self) -> Result<Vec<NeteaseTrack>> {
        let res = self.weapi_post("/weapi/v1/radio/get", json!({})).await?;
        let arr = res
            .get("data")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        Ok(arr.iter().filter_map(parse_track).collect())
    }

    pub async fn get_recommend_playlists(&self, limit: i64) -> Result<Vec<NeteasePlaylist>> {
        let res = self
            .weapi_post(
                "/weapi/personalized/playlist",
                json!({ "limit": limit, "total": true, "n": 1000 }),
            )
            .await?;
        let arr = res
            .get("result")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        Ok(arr.iter().filter_map(|p| parse_playlist(p, None)).collect())
    }

    pub async fn get_top_playlists(&self, cat: &str, limit: i64) -> Result<Vec<NeteasePlaylist>> {
        let res = self
            .weapi_post(
                "/weapi/playlist/list",
                json!({
                    "cat": cat,
                    "order": "hot",
                    "limit": limit,
                    "offset": 0,
                    "total": true
                }),
            )
            .await?;
        let arr = res
            .get("playlists")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        Ok(arr.iter().filter_map(|p| parse_playlist(p, None)).collect())
    }

    // ---------- Library, Playlists & Favorites ----------

    pub async fn get_user_playlists(&self, uid: i64) -> Result<Vec<NeteasePlaylist>> {
        let res = self
            .weapi_post(
                "/weapi/user/playlist",
                json!({ "uid": uid, "limit": 60, "offset": 0, "includeVideo": true }),
            )
            .await?;
        let arr = res
            .get("playlist")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        Ok(arr
            .iter()
            .filter_map(|p| parse_playlist(p, Some(uid)))
            .collect())
    }

    pub async fn get_playlist_detail(&self, id: i64) -> Result<NeteasePlaylistDetail> {
        let res = self
            .weapi_post(
                "/weapi/v6/playlist/detail",
                json!({ "id": id, "n": 1000, "s": 8 }),
            )
            .await?;
        let pl_val = res
            .get("playlist")
            .ok_or_else(|| anyhow!("Playlist {id} not found"))?;
        let playlist =
            parse_playlist(pl_val, None).ok_or_else(|| anyhow!("Invalid playlist payload"))?;

        // Collect all track IDs (up to 150 for fast response) and fetch full metadata if truncated
        let mut tracks: Vec<NeteaseTrack> = pl_val
            .get("tracks")
            .and_then(|v| v.as_array())
            .map(|a| a.iter().filter_map(parse_track).collect())
            .unwrap_or_default();

        if let Some(track_ids) = pl_val.get("trackIds").and_then(|v| v.as_array()) {
            if track_ids.len() > tracks.len() && tracks.len() < 150 {
                let ids: Vec<i64> = track_ids
                    .iter()
                    .filter_map(|o| o.get("id").and_then(|v| v.as_i64()))
                    .take(150)
                    .collect();
                if let Ok(full) = self.get_song_details(&ids).await {
                    if !full.is_empty() {
                        tracks = full;
                    }
                }
            }
        }

        Ok(NeteasePlaylistDetail { playlist, tracks })
    }

    pub async fn get_song_details(&self, ids: &[i64]) -> Result<Vec<NeteaseTrack>> {
        if ids.is_empty() {
            return Ok(Vec::new());
        }
        let c_items: Vec<Value> = ids.iter().map(|id| json!({ "id": id })).collect();
        let res = self
            .weapi_post(
                "/weapi/v3/song/detail",
                json!({ "c": serde_json::to_string(&c_items)? }),
            )
            .await?;
        let arr = res
            .get("songs")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        Ok(arr.iter().filter_map(parse_track).collect())
    }

    pub async fn get_liked_ids(&self, uid: i64) -> Result<Vec<i64>> {
        let res = self
            .weapi_post("/weapi/song/like/get", json!({ "uid": uid }))
            .await?;
        let ids = res
            .get("ids")
            .and_then(|v| v.as_array())
            .map(|a| a.iter().filter_map(|v| v.as_i64()).collect())
            .unwrap_or_default();
        Ok(ids)
    }

    pub async fn like_track(&self, track_id: i64, like: bool) -> Result<bool> {
        let res = self
            .weapi_post(
                "/weapi/radio/like",
                json!({
                    "alg": "itembased",
                    "trackId": track_id,
                    "like": like,
                    "time": "3"
                }),
            )
            .await?;
        Ok(res.get("code").and_then(|v| v.as_i64()) == Some(200))
    }

    pub async fn playlist_add_track(&self, playlist_id: i64, track_id: i64) -> Result<bool> {
        let res = self
            .weapi_post(
                "/weapi/playlist/manipulate/tracks",
                json!({
                    "op": "add",
                    "pid": playlist_id,
                    "trackIds": format!("[{track_id}]"),
                    "imme": "true"
                }),
            )
            .await?;
        Ok(res.get("status").and_then(|v| v.as_i64()) == Some(200)
            || res.get("code").and_then(|v| v.as_i64()) == Some(200))
    }

    pub async fn create_playlist(&self, name: &str) -> Result<NeteasePlaylist> {
        let res = self
            .weapi_post(
                "/weapi/playlist/create",
                json!({ "name": name, "privacy": 0, "type": "NORMAL" }),
            )
            .await?;
        let pl = res
            .get("playlist")
            .ok_or_else(|| anyhow!("Failed to create playlist: {res}"))?;
        parse_playlist(pl, None).ok_or_else(|| anyhow!("Invalid created playlist payload"))
    }

    pub async fn get_user_record(&self, uid: i64, week_only: bool) -> Result<Vec<NeteaseTrack>> {
        let rtype = if week_only { 1 } else { 0 };
        let res = self
            .weapi_post(
                "/weapi/v1/play/record",
                json!({ "uid": uid, "type": rtype }),
            )
            .await?;
        let key = if week_only { "weekData" } else { "allData" };
        let arr = res
            .get(key)
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        Ok(arr
            .iter()
            .filter_map(|item| item.get("song").and_then(parse_track))
            .collect())
    }

    // ---------- Search, Artists, Albums, Lyrics & Song URL ----------

    pub async fn search_songs(&self, keywords: &str, limit: i64) -> Result<Vec<NeteaseTrack>> {
        let res = self
            .weapi_post(
                "/weapi/cloudsearch/get/web",
                json!({
                    "s": keywords,
                    "type": 1,
                    "limit": limit,
                    "offset": 0,
                    "total": true
                }),
            )
            .await?;
        let arr = res
            .pointer("/result/songs")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        Ok(arr.iter().filter_map(parse_track).collect())
    }

    pub async fn search_all(&self, keywords: &str) -> Result<NeteaseSearchAll> {
        let f_songs = self.weapi_post(
            "/weapi/cloudsearch/get/web",
            json!({ "s": keywords, "type": 1, "limit": 24, "offset": 0, "total": true }),
        );
        let f_artists = self.weapi_post(
            "/weapi/cloudsearch/get/web",
            json!({ "s": keywords, "type": 100, "limit": 8, "offset": 0, "total": true }),
        );
        let f_albums = self.weapi_post(
            "/weapi/cloudsearch/get/web",
            json!({ "s": keywords, "type": 10, "limit": 10, "offset": 0, "total": true }),
        );
        let f_playlists = self.weapi_post(
            "/weapi/cloudsearch/get/web",
            json!({ "s": keywords, "type": 1000, "limit": 10, "offset": 0, "total": true }),
        );

        let (r_songs, r_artists, r_albums, r_playlists) =
            tokio::join!(f_songs, f_artists, f_albums, f_playlists);

        let songs = r_songs
            .ok()
            .and_then(|v| {
                v.pointer("/result/songs")
                    .and_then(|x| x.as_array())
                    .cloned()
            })
            .unwrap_or_default()
            .iter()
            .filter_map(parse_track)
            .collect();

        let artists = r_artists
            .ok()
            .and_then(|v| {
                v.pointer("/result/artists")
                    .and_then(|x| x.as_array())
                    .cloned()
            })
            .unwrap_or_default()
            .iter()
            .filter_map(parse_artist_card)
            .collect();

        let albums = r_albums
            .ok()
            .and_then(|v| {
                v.pointer("/result/albums")
                    .and_then(|x| x.as_array())
                    .cloned()
            })
            .unwrap_or_default()
            .iter()
            .filter_map(parse_album_card)
            .collect();

        let playlists = r_playlists
            .ok()
            .and_then(|v| {
                v.pointer("/result/playlists")
                    .and_then(|x| x.as_array())
                    .cloned()
            })
            .unwrap_or_default()
            .iter()
            .filter_map(|p| parse_playlist(p, None))
            .collect();

        Ok(NeteaseSearchAll {
            songs,
            artists,
            albums,
            playlists,
        })
    }

    pub async fn get_subscribed_albums(&self) -> Result<Vec<NeteaseAlbumCard>> {
        let res = self
            .weapi_post(
                "/weapi/album/sublist",
                json!({ "limit": 60, "offset": 0, "total": true }),
            )
            .await?;
        let arr = res
            .get("data")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        Ok(arr.iter().filter_map(parse_album_card).collect())
    }

    pub async fn get_album_detail(&self, album_id: i64) -> Result<NeteaseAlbumDetail> {
        let res = self
            .weapi_post(&format!("/weapi/v1/album/{album_id}"), json!({}))
            .await?;
        let album_val = res
            .get("album")
            .ok_or_else(|| anyhow!("Album {album_id} not found"))?;
        let album = parse_album_card(album_val)
            .ok_or_else(|| anyhow!("Invalid album payload for {album_id}"))?;
        let description = album_val
            .get("description")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let tracks = res
            .get("songs")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|s| {
                        let mut tr = parse_track(s)?;
                        if tr.cover_url.is_empty() {
                            tr.cover_url = album.cover_url.clone();
                        }
                        if tr.album_id == 0 {
                            tr.album_id = album.id;
                        }
                        Some(tr)
                    })
                    .collect()
            })
            .unwrap_or_default();

        Ok(NeteaseAlbumDetail {
            album,
            description,
            tracks,
        })
    }

    pub async fn get_artist_detail(&self, artist_id: i64) -> Result<NeteaseArtistDetail> {
        let path_main = format!("/weapi/v1/artist/{artist_id}");
        let path_albums = format!("/weapi/artist/albums/{artist_id}");
        let f_main = self.weapi_post(&path_main, json!({}));
        let f_albums = self.weapi_post(
            &path_albums,
            json!({ "limit": 30, "offset": 0, "total": true }),
        );
        let (r_main, r_albums) = tokio::join!(f_main, f_albums);

        let main_val = r_main?;
        let artist_val = main_val
            .get("artist")
            .ok_or_else(|| anyhow!("Artist {artist_id} not found"))?;

        let id = artist_val
            .get("id")
            .and_then(|v| v.as_i64())
            .unwrap_or(artist_id);
        let name = artist_val
            .get("name")
            .and_then(|v| v.as_str())
            .unwrap_or("Unknown Artist")
            .to_string();
        let avatar_url = artist_val
            .get("picUrl")
            .or_else(|| artist_val.get("img1v1Url"))
            .and_then(|v| v.as_str())
            .map(ensure_https)
            .unwrap_or_default();
        let brief_desc = artist_val
            .get("briefDesc")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let album_size = artist_val
            .get("albumSize")
            .and_then(|v| v.as_i64())
            .unwrap_or(0);
        let music_size = artist_val
            .get("musicSize")
            .and_then(|v| v.as_i64())
            .unwrap_or(0);

        let hot_songs = main_val
            .get("hotSongs")
            .and_then(|v| v.as_array())
            .map(|a| a.iter().filter_map(parse_track).collect())
            .unwrap_or_default();

        let albums = r_albums
            .ok()
            .and_then(|v| v.get("hotAlbums").and_then(|x| x.as_array()).cloned())
            .unwrap_or_default()
            .iter()
            .filter_map(parse_album_card)
            .collect();

        Ok(NeteaseArtistDetail {
            id,
            name,
            avatar_url,
            brief_desc,
            album_size,
            music_size,
            hot_songs,
            albums,
        })
    }

    pub async fn get_lyric(&self, track_id: i64) -> Result<Vec<LyricLineDto>> {
        let res = self
            .weapi_post(
                "/weapi/song/lyric",
                json!({ "id": track_id, "lv": -1, "tv": -1, "rv": -1 }),
            )
            .await?;
        let lrc = res
            .pointer("/lrc/lyric")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let tlyric = res
            .pointer("/tlyric/lyric")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        Ok(parse_bilingual_lrc(lrc, tlyric))
    }

    pub async fn get_song_url(&self, track_id: i64) -> Result<SongUrlInfo> {
        let res = self
            .weapi_post(
                "/weapi/song/enhance/player/url/v1",
                json!({
                    "ids": format!("[{track_id}]"),
                    "level": "exhigh",
                    "encodeType": "mp3"
                }),
            )
            .await?;

        let item = res
            .pointer("/data/0")
            .ok_or_else(|| anyhow!("No audio URL returned for track {track_id}"))?;
        let url = item
            .get("url")
            .and_then(|v| v.as_str())
            .filter(|s| !s.is_empty())
            .map(ensure_https)
            .ok_or_else(|| anyhow!("该歌曲暂无可用版权音源（可能需要黑胶 VIP 或已下架）"))?;

        let br = item.get("br").and_then(|v| v.as_i64()).unwrap_or(128000);
        let level = item
            .get("level")
            .and_then(|v| v.as_str())
            .unwrap_or("standard")
            .to_string();
        let is_trial = item
            .get("freeTrialInfo")
            .map(|v| v.is_object())
            .unwrap_or(false);

        Ok(SongUrlInfo {
            id: track_id,
            url,
            br,
            level,
            is_trial,
        })
    }

    pub async fn resolve_and_cache_track(&self, track_id: i64) -> Result<(String, SongUrlInfo)> {
        let info = self.get_song_url(track_id).await?;
        let local_path = ensure_cached_audio(&self.http, track_id, &info.url).await?;
        Ok((local_path, info))
    }

    // ---------- Anti-Abuse Listening Time Sync (Scrobble) ----------

    pub async fn scrobble(
        &self,
        track_id: i64,
        source_id: i64,
        played_secs: u64,
        track_title: &str,
    ) -> Result<bool> {
        let logs = json!([{
            "action": "play",
            "json": {
                "download": 0,
                "end": "playend",
                "id": track_id,
                "sourceId": source_id.to_string(),
                "time": played_secs,
                "type": "song",
                "wifi": 0,
                "source": "list"
            }
        }]);

        let res = self
            .weapi_post(
                "/weapi/feedback/weblog",
                json!({ "logs": serde_json::to_string(&logs)? }),
            )
            .await?;

        let ok = res.get("code").and_then(|v| v.as_i64()) == Some(200);
        if ok {
            let now_ms = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0);
            let mut st = self.scrobble_status.lock();
            st.synced_count = st.synced_count.saturating_add(1);
            st.synced_secs = st.synced_secs.saturating_add(played_secs);
            st.last_track_title = Some(track_title.to_string());
            st.last_synced_at_ms = Some(now_ms);
        }
        Ok(ok)
    }
}

// ---------- Helpers & Parsers ----------

fn save_session(session: &PersistedSession) -> Result<()> {
    session_store::save_session(session)
}

fn ensure_https(url: &str) -> String {
    if let Some(rest) = url.strip_prefix("http://") {
        format!("https://{rest}")
    } else {
        url.to_string()
    }
}

fn parse_track(v: &Value) -> Option<NeteaseTrack> {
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

fn parse_artist_card(v: &Value) -> Option<NeteaseArtistCard> {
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

fn parse_album_card(v: &Value) -> Option<NeteaseAlbumCard> {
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

fn parse_playlist(v: &Value, current_uid: Option<i64>) -> Option<NeteasePlaylist> {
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

fn parse_bilingual_lrc(lrc: &str, tlyric: &str) -> Vec<LyricLineDto> {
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

fn parse_lrc_raw(raw: &str) -> Vec<(f64, String)> {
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

fn parse_lrc_timestamp(tag: &str) -> Option<f64> {
    let (min_s, sec_s) = tag.split_once(':')?;
    let mins: f64 = min_s.trim().parse().ok()?;
    let secs: f64 = sec_s.trim().parse().ok()?;
    Some(mins * 60.0 + secs)
}

#[cfg(test)]
mod tests {
    use super::*;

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

        // Missing artist falls back cleanly; missing id/name returns None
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
}

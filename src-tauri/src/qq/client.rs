use std::collections::HashMap;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use anyhow::{anyhow, Result};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use parking_lot::Mutex;
use reqwest::header::{CONTENT_TYPE, COOKIE, ORIGIN, REFERER, SET_COOKIE, USER_AGENT};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::error::AppError;
use crate::netease::parser::ensure_https;
use crate::netease::LyricLineDto;
use crate::storage::audio_cache::{ensure_cached_audio_namespaced, sanitize_quality_key};
use crate::storage::session::{self as session_store, SessionLoadOutcome};

use super::models::{
    QqAudioResolved, QqPlaylist, QqPlaylistDetail, QqQrCheckStatus, QqQrInit, QqTrack, QqUser,
};
use super::parser::{
    json_to_i64, parse_playlist_base_read, parse_profile_playlists, parse_qq_lyric_response,
    parse_qq_search_playlist, parse_qq_track, vkey_quality_candidates,
};
use super::sign::{hash33, zzc_sign};
use super::wx_login::{PendingWxQr, LOGIN_TYPE_WECHAT};

pub(crate) const QQ_SESSION_ENC_FILE: &str = "qq_session.enc";
pub(crate) const QQ_UA: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const QQ_REFERER: &str = "https://y.qq.com/";
const QQ_APPID: &str = "716027609";
const QQ_DAID: &str = "383";
const QQ_3RD_AID: &str = "100497308";
const LOGIN_TYPE_QQ: u8 = 2;

fn default_qq_login_type() -> u8 {
    LOGIN_TYPE_QQ
}

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
pub(crate) struct QqPersistedSession {
    pub(crate) music_id: i64,
    pub(crate) musickey: String,
    pub(crate) encrypt_uin: String,
    pub(crate) nickname: String,
    pub(crate) avatar_url: String,
    pub(crate) expires_at_ms: Option<u64>,
    #[serde(default = "default_qq_login_type")]
    pub(crate) login_type: u8,
    #[serde(default)]
    pub(crate) wx_openid: String,
}

struct PendingQr {
    qr_key: String,
    ptqrtoken: i64,
    cookies: HashMap<String, String>,
    created_ms: u128,
}

pub struct QqClient {
    pub(crate) http: Client,
    no_redirect: Client,
    pub(crate) session: Mutex<Option<QqPersistedSession>>,
    pending_qr: Mutex<Option<PendingQr>>,
    pub(crate) pending_wx_qr: Mutex<Option<PendingWxQr>>,
    preferred_quality: Mutex<String>,
    startup_warnings: Mutex<Vec<String>>,
}

impl QqClient {
    pub fn new() -> Result<Self> {
        let http = Client::builder().timeout(Duration::from_secs(15)).build()?;
        let no_redirect = Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(15))
            .build()?;

        let mut startup_warnings = Vec::new();
        let persisted = match session_store::load_named_session::<QqPersistedSession>(
            QQ_SESSION_ENC_FILE,
            None,
        ) {
            Ok(SessionLoadOutcome::Loaded(loaded))
                if loaded.music_id > 0 && !loaded.musickey.is_empty() =>
            {
                Some(loaded)
            }
            Ok(SessionLoadOutcome::Loaded(_))
            | Ok(SessionLoadOutcome::Empty)
            | Ok(SessionLoadOutcome::LegacyKeychainCleared) => None,
            Err(e) => {
                log::warn!("Failed to load persisted QQ Music session: {e}");
                startup_warnings.push(
                    "本地 QQ 音乐登录态读取失败（凭证文件可能已损坏），请重新扫码登录".to_string(),
                );
                None
            }
        };

        Ok(Self {
            http,
            no_redirect,
            session: Mutex::new(persisted),
            pending_qr: Mutex::new(None),
            pending_wx_qr: Mutex::new(None),
            preferred_quality: Mutex::new("exhigh".to_string()),
            startup_warnings: Mutex::new(startup_warnings),
        })
    }

    pub fn take_startup_warnings(&self) -> Vec<String> {
        std::mem::take(&mut *self.startup_warnings.lock())
    }

    pub fn set_preferred_quality(&self, quality: &str) {
        *self.preferred_quality.lock() = sanitize_quality_key(quality).to_string();
    }

    pub fn preferred_quality(&self) -> String {
        self.preferred_quality.lock().clone()
    }

    pub(crate) fn active_session(&self) -> Option<QqPersistedSession> {
        let guard = self.session.lock();
        let sess = guard.as_ref()?;
        if let Some(exp) = sess.expires_at_ms {
            if now_ms() >= exp {
                return None;
            }
        }
        Some(sess.clone())
    }

    pub fn get_account(&self) -> Option<QqUser> {
        let guard = self.session.lock();
        let s = guard.as_ref()?;
        let is_expired = s.expires_at_ms.is_some_and(|exp| now_ms() >= exp);
        let login_type = if s.login_type == LOGIN_TYPE_WECHAT {
            "wechat".to_string()
        } else {
            "qq".to_string()
        };
        Some(QqUser {
            music_id: s.music_id,
            nickname: if s.nickname.is_empty() {
                if s.login_type == LOGIN_TYPE_WECHAT {
                    "微信音乐用户".to_string()
                } else {
                    format!("QQ用户 {}", s.music_id)
                }
            } else {
                s.nickname.clone()
            },
            avatar_url: s.avatar_url.clone(),
            expires_at_ms: s.expires_at_ms,
            login_type,
            is_expired,
        })
    }

    pub fn logout(&self) {
        *self.session.lock() = None;
        *self.pending_qr.lock() = None;
        *self.pending_wx_qr.lock() = None;
        session_store::remove_named_session(QQ_SESSION_ENC_FILE, None);
    }

    pub(crate) fn build_session_cookie_header(sess: &QqPersistedSession) -> String {
        let login_type = if sess.login_type == LOGIN_TYPE_WECHAT {
            LOGIN_TYPE_WECHAT
        } else {
            LOGIN_TYPE_QQ
        };
        let mut parts = vec![
            format!("uin={}", sess.music_id),
            format!("qqmusic_uin={}", sess.music_id),
            format!("qm_keyst={}", sess.musickey),
            format!("qqmusic_key={}", sess.musickey),
            format!("tmeLoginType={login_type}"),
        ];
        if !sess.encrypt_uin.is_empty() {
            parts.push(format!("euin={}", sess.encrypt_uin));
        }
        if login_type == LOGIN_TYPE_WECHAT {
            parts.push(format!("wxuin={}", sess.music_id));
            if !sess.wx_openid.is_empty() {
                parts.push(format!("wxopenid={}", sess.wx_openid));
            }
        }
        parts.join("; ")
    }

    pub(crate) fn build_session_comm(sess: &QqPersistedSession) -> Value {
        let login_type = if sess.login_type == LOGIN_TYPE_WECHAT {
            LOGIN_TYPE_WECHAT
        } else {
            LOGIN_TYPE_QQ
        };
        let uin = sess.music_id.to_string();
        json!({
            "ct": "19",
            "cv": "1859",
            "uin": uin,
            "qq": sess.music_id.to_string(),
            "authst": sess.musickey,
            "tmeLoginType": login_type,
            "tmeAppID": "qqmusic"
        })
    }

    pub(crate) async fn musicu_post(
        &self,
        payload: Value,
        extra_cookies: Option<&str>,
    ) -> Result<Value> {
        let body = serde_json::to_string(&payload)?;
        let sign = zzc_sign(&body);
        let url = format!("https://u6.y.qq.com/cgi-bin/musics.fcg?sign={sign}&_=1");

        let mut req = self
            .http
            .post(&url)
            .header(USER_AGENT, QQ_UA)
            .header(REFERER, QQ_REFERER)
            .header(ORIGIN, "https://y.qq.com")
            .header(CONTENT_TYPE, "application/json;charset=UTF-8")
            .body(body);

        if let Some(cookie) = extra_cookies {
            if !cookie.is_empty() {
                req = req.header(COOKIE, cookie);
            }
        } else if let Some(sess) = self.active_session() {
            req = req.header(COOKIE, Self::build_session_cookie_header(&sess));
        }

        let resp = req.send().await?;
        let text = resp.text().await?;
        serde_json::from_str(&text)
            .map_err(|e| anyhow!("QQ Music API returned non-JSON response: {e}"))
    }

    // ---------- QQ QR Login Flow ----------

    pub async fn init_qr_login(&self) -> Result<QqQrInit> {
        let ts = now_millis_u128();
        let qr_url = format!(
            "https://ssl.ptlogin2.qq.com/ptqrshow?appid={QQ_APPID}&e=2&l=M&s=3&d=72&v=4&t=0.{ts}&daid={QQ_DAID}&pt_3rd_aid={QQ_3RD_AID}"
        );

        let resp = self
            .http
            .get(&qr_url)
            .header(USER_AGENT, QQ_UA)
            .header(REFERER, "https://xui.ptlogin2.qq.com/")
            .send()
            .await?;

        let mut cookies = HashMap::new();
        absorb_cookies(&mut cookies, resp.headers());
        let bytes = resp.bytes().await?;
        if !bytes.starts_with(b"\x89PNG") {
            return Err(AppError::Network("QQ 登录二维码获取失败，请稍后重试".into()).into());
        }

        let qrsig = cookies
            .get("qrsig")
            .cloned()
            .ok_or_else(|| AppError::Network("QQ 二维码响应缺少 qrsig 凭证".into()))?;
        let ptqrtoken = hash33(&qrsig, 0);
        let qr_key = format!("qqqr-{ts}");
        let qr_image_data_url = format!("data:image/png;base64,{}", BASE64.encode(&bytes));

        *self.pending_qr.lock() = Some(PendingQr {
            qr_key: qr_key.clone(),
            ptqrtoken,
            cookies,
            created_ms: ts,
        });

        Ok(QqQrInit {
            qr_key,
            qr_image_data_url,
        })
    }

    pub async fn check_qr_status(&self, qr_key: &str) -> Result<QqQrCheckStatus> {
        let (ptqrtoken, mut cookies, created_ms) = {
            let guard = self.pending_qr.lock();
            match guard.as_ref() {
                Some(p) if p.qr_key == qr_key => (p.ptqrtoken, p.cookies.clone(), p.created_ms),
                _ => {
                    return Ok(QqQrCheckStatus {
                        status: "expired".into(),
                        message: "二维码会话已失效，请刷新二维码".into(),
                        user: None,
                    });
                }
            }
        };

        let now = now_millis_u128();
        let poll_url = format!(
            "https://ssl.ptlogin2.qq.com/ptqrlogin?u1=https%3A%2F%2Fgraph.qq.com%2Foauth2.0%2Flogin_jump&ptqrtoken={ptqrtoken}&ptredirect=0&h=1&t=1&g=1&from_ui=1&ptlang=2052&action=0-0-{now}&js_ver=20102616&js_type=1&login_sig=&pt_uistyle=40&aid={QQ_APPID}&daid={QQ_DAID}&pt_3rd_aid={QQ_3RD_AID}&"
        );
        let resp = self
            .http
            .get(&poll_url)
            .header(USER_AGENT, QQ_UA)
            .header(REFERER, "https://xui.ptlogin2.qq.com/")
            .header(COOKIE, join_cookies(&cookies))
            .send()
            .await?;
        absorb_cookies(&mut cookies, resp.headers());
        let text = resp.text().await?;

        if text.contains("ptuiCB('66'") {
            return Ok(QqQrCheckStatus {
                status: "waiting".into(),
                message: "等待手机 QQ 扫码".into(),
                user: None,
            });
        }
        if text.contains("ptuiCB('67'") {
            return Ok(QqQrCheckStatus {
                status: "confirming".into(),
                message: "已扫码，请在手机 QQ 上确认登录".into(),
                user: None,
            });
        }
        if text.contains("ptuiCB('65'") {
            *self.pending_qr.lock() = None;
            return Ok(QqQrCheckStatus {
                status: "expired".into(),
                message: "二维码已过期，请点击刷新".into(),
                user: None,
            });
        }
        if !text.contains("ptuiCB('0'") {
            return Ok(QqQrCheckStatus {
                status: "waiting".into(),
                message: "正在确认扫码状态...".into(),
                user: None,
            });
        }

        // Confirmed: extract check_sig URL and complete OAuth2 -> QQConnectLogin exchange
        let parts: Vec<&str> = text.split('\'').collect();
        let check_sig_url = parts
            .get(5)
            .copied()
            .filter(|s| s.starts_with("https://"))
            .ok_or_else(|| AppError::Network("QQ 登录跳转校验链接缺失".into()))?;

        let sig_resp = self
            .no_redirect
            .get(check_sig_url)
            .header(USER_AGENT, QQ_UA)
            .header(COOKIE, join_cookies(&cookies))
            .send()
            .await?;
        absorb_cookies(&mut cookies, sig_resp.headers());

        let p_skey = cookies
            .get("p_skey")
            .cloned()
            .ok_or_else(|| AppError::Network("未能从 QQ 授权跳转获取 p_skey".into()))?;
        let g_tk = hash33(&p_skey, 5381);

        let auth_resp = self
            .no_redirect
            .post("https://graph.qq.com/oauth2.0/authorize")
            .header(USER_AGENT, QQ_UA)
            .header(REFERER, "https://graph.qq.com/oauth2.0/show")
            .header(COOKIE, join_cookies(&cookies))
            .form(&[
                ("response_type", "code"),
                ("client_id", QQ_3RD_AID),
                (
                    "redirect_uri",
                    "https://y.qq.com/portal/wx_redirect.html?login_type=1&surl=https://y.qq.com/",
                ),
                ("scope", "get_user_info,get_app_friends"),
                ("state", "state"),
                ("switch", ""),
                ("from_ptlogin", "1"),
                ("src", "1"),
                ("update_auth", "1"),
                ("openapi", "1010_1030"),
                ("g_tk", &g_tk.to_string()),
                ("auth_time", &created_ms.to_string()),
                ("ui", "1"),
            ])
            .send()
            .await?;

        let loc = auth_resp
            .headers()
            .get(reqwest::header::LOCATION)
            .and_then(|v| v.to_str().ok())
            .ok_or_else(|| AppError::Network("QQ OAuth 授权响应缺少重定向地址".into()))?;
        let parsed_loc = url::Url::parse(loc)?;
        let oauth_code = parsed_loc
            .query_pairs()
            .find(|(k, _)| k == "code")
            .map(|(_, v)| v.into_owned())
            .ok_or_else(|| AppError::Network("QQ OAuth 授权码获取失败".into()))?;

        let cookie_str = join_cookies(&cookies);
        let login_res = self
            .musicu_post(
                json!({
                    "comm": {
                        "g_tk": g_tk,
                        "platform": "yqq",
                        "ct": 24,
                        "cv": 0,
                        "tmeLoginType": 2,
                        "tmeAppID": "qqmusic"
                    },
                    "req_0": {
                        "module": "QQConnectLogin.LoginServer",
                        "method": "QQLogin",
                        "param": { "code": oauth_code }
                    }
                }),
                Some(&cookie_str),
            )
            .await?;

        let req_code = login_res.pointer("/req_0/code").and_then(|v| v.as_i64());
        let data = login_res.pointer("/req_0/data");
        let music_id =
            json_to_i64(data.and_then(|d| d.get("musicid").or_else(|| d.get("str_musicid"))));
        let musickey = data
            .and_then(|d| d.get("musickey"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        if req_code != Some(0) || music_id <= 0 || musickey.is_empty() {
            return Err(AppError::AuthExpired(format!(
                "QQ 音乐登录态换取失败（code={req_code:?}）"
            ))
            .into());
        }

        let encrypt_uin = data
            .and_then(|d| d.get("encryptUin"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let key_expires_in = json_to_i64(data.and_then(|d| d.get("keyExpiresIn")));
        let expires_at_ms = if key_expires_in > 0 {
            Some(now_ms().saturating_add((key_expires_in as u64).saturating_mul(1000)))
        } else {
            // Default 72h TTL observed from QQConnectLogin
            Some(now_ms().saturating_add(72 * 3600 * 1000))
        };

        let mut persisted = QqPersistedSession {
            music_id,
            musickey,
            encrypt_uin,
            nickname: data
                .and_then(|d| d.get("nick"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .to_string(),
            avatar_url: data
                .and_then(|d| d.get("logo"))
                .and_then(|v| v.as_str())
                .map(ensure_https)
                .unwrap_or_default(),
            expires_at_ms,
            login_type: LOGIN_TYPE_QQ,
            wx_openid: String::new(),
        };

        // Enrich nickname & avatar from profile homepage if login response left them blank
        if persisted.nickname.is_empty() || persisted.avatar_url.is_empty() {
            if let Ok(profile) = self.fetch_profile_homepage(&persisted).await {
                if persisted.nickname.is_empty() {
                    if let Some(nick) = profile
                        .pointer("/data/creator/nick")
                        .and_then(|v| v.as_str())
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                    {
                        persisted.nickname = nick.to_string();
                    }
                }
                if persisted.avatar_url.is_empty() {
                    if let Some(head) = profile
                        .pointer("/data/creator/headpic")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.is_empty())
                    {
                        persisted.avatar_url = ensure_https(head);
                    }
                }
            }
        }
        if persisted.nickname.is_empty() {
            persisted.nickname = format!("QQ用户 {}", persisted.music_id);
        }

        if let Err(e) = session_store::save_named_session(QQ_SESSION_ENC_FILE, None, &persisted) {
            log::warn!("Failed to persist encrypted QQ Music session: {e}");
        }

        let user = QqUser {
            music_id: persisted.music_id,
            nickname: persisted.nickname.clone(),
            avatar_url: persisted.avatar_url.clone(),
            expires_at_ms: persisted.expires_at_ms,
            login_type: "qq".into(),
            is_expired: false,
        };
        *self.session.lock() = Some(persisted);
        *self.pending_qr.lock() = None;

        Ok(QqQrCheckStatus {
            status: "confirmed".into(),
            message: "QQ 音乐登录成功".into(),
            user: Some(user),
        })
    }

    pub(crate) async fn fetch_profile_homepage(&self, sess: &QqPersistedSession) -> Result<Value> {
        let user_id_param = if !sess.encrypt_uin.is_empty() {
            sess.encrypt_uin.clone()
        } else {
            sess.music_id.to_string()
        };
        let url = format!(
            "https://c.y.qq.com/rsc/fcgi-bin/fcg_get_profile_homepage.fcg?format=json&inCharset=utf8&outCharset=utf-8&cid=205360838&userid={user_id_param}&reqfrom=1&reqtype=0"
        );
        let resp = self
            .http
            .get(&url)
            .header(USER_AGENT, QQ_UA)
            .header(REFERER, QQ_REFERER)
            .header(COOKIE, Self::build_session_cookie_header(sess))
            .send()
            .await?;
        let text = resp.text().await?;
        serde_json::from_str(&text)
            .map_err(|e| anyhow!("QQ profile homepage returned non-JSON: {e}"))
    }

    // ---------- Playlists & Search ----------

    pub async fn get_user_playlists(&self) -> Result<Vec<QqPlaylist>> {
        let Some(sess) = self.active_session() else {
            return Err(AppError::AuthExpired("请先扫码登录 QQ 音乐".into()).into());
        };

        let cookie = Self::build_session_cookie_header(&sess);
        let base_read_fut = self.musicu_post(
            json!({
                "comm": Self::build_session_comm(&sess),
                "req_0": {
                    "module": "music.musicasset.PlaylistBaseRead",
                    "method": "GetPlaylistByUin",
                    "param": { "uin": sess.music_id.to_string() }
                }
            }),
            Some(&cookie),
        );
        let profile_fut = self.fetch_profile_homepage(&sess);
        let collected_fut = self.get_collected_playlists();

        let (base_res, profile_res, collected_list) =
            tokio::join!(base_read_fut, profile_fut, collected_fut);

        let mut merged = Vec::new();
        if let Ok(base_json) = base_res {
            for pl in parse_playlist_base_read(&base_json, &sess.nickname) {
                if !merged.iter().any(|p: &QqPlaylist| p.id == pl.id) {
                    merged.push(pl);
                }
            }
        }
        if let Ok(profile_json) = profile_res {
            for pl in parse_profile_playlists(&profile_json, &sess.nickname) {
                if !merged.iter().any(|p: &QqPlaylist| p.id == pl.id) {
                    merged.push(pl);
                }
            }
        }
        for pl in collected_list {
            if !merged.iter().any(|p: &QqPlaylist| p.id == pl.id) {
                merged.push(pl);
            }
        }

        merged.sort_by_key(|p| !p.is_liked);
        Ok(merged)
    }

    pub async fn get_featured_playlists(
        &self,
        category: Option<&str>,
        limit: i64,
    ) -> Result<Vec<QqPlaylist>> {
        let query = match category.map(str::trim).filter(|s| !s.is_empty()) {
            None | Some("全部") => "热门精选",
            Some(cat) => cat,
        };
        let res = self
            .musicu_post(
                json!({
                    "comm": { "ct": "19", "cv": "1859", "uin": "0" },
                    "req_0": {
                        "method": "DoSearchForQQMusicDesktop",
                        "module": "music.search.SearchCgiService",
                        "param": {
                            "grp": 1,
                            "num_per_page": limit.clamp(6, 24),
                            "page_num": 1,
                            "query": query,
                            "search_type": 3
                        }
                    }
                }),
                None,
            )
            .await?;

        let playlists = res
            .pointer("/req_0/data/body/songlist/list")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(parse_qq_search_playlist)
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();
        Ok(playlists)
    }

    pub async fn get_playlist_detail(&self, dissid: i64) -> Result<QqPlaylistDetail> {
        let (comm, cookie) = match self.active_session() {
            Some(sess) => (
                Self::build_session_comm(&sess),
                Some(Self::build_session_cookie_header(&sess)),
            ),
            None => (json!({ "ct": "19", "cv": "1859", "uin": "0" }), None),
        };

        let res = self
            .musicu_post(
                json!({
                    "comm": comm,
                    "req_0": {
                        "module": "music.srfDissInfo.aiDissInfo",
                        "method": "uniform_get_Dissinfo",
                        "param": {
                            "disstid": dissid,
                            "userinfo": 1,
                            "tag": 1,
                            "song_begin": 0,
                            "song_num": 300
                        }
                    }
                }),
                cookie.as_deref(),
            )
            .await?;

        let code = res.pointer("/req_0/code").and_then(|v| v.as_i64());
        if code != Some(0) {
            return Err(AppError::Network(format!("获取 QQ 音乐歌单失败（code={code:?}）")).into());
        }

        let dirinfo = res.pointer("/req_0/data/dirinfo");
        let title = dirinfo
            .and_then(|d| d.get("title"))
            .and_then(|v| v.as_str())
            .unwrap_or("QQ 音乐歌单")
            .trim()
            .to_string();
        let subtitle = dirinfo
            .and_then(|d| d.get("desc"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        let creator = dirinfo
            .and_then(|d| d.pointer("/creator/nick"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_string();
        let cover_url = dirinfo
            .and_then(|d| d.get("picurl").or_else(|| d.get("picurl2")))
            .and_then(|v| v.as_str())
            .map(ensure_https)
            .unwrap_or_default();
        let total_song_num = json_to_i64(dirinfo.and_then(|d| d.get("songnum")));

        let tracks: Vec<QqTrack> = res
            .pointer("/req_0/data/songlist")
            .and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(parse_qq_track).collect())
            .unwrap_or_default();

        let track_count = if total_song_num > 0 {
            total_song_num
        } else {
            tracks.len() as i64
        };

        let dir_id = json_to_i64(dirinfo.and_then(|d| d.get("dirid").or_else(|| d.get("dirId"))));
        Ok(QqPlaylistDetail {
            playlist: QqPlaylist {
                id: dissid,
                dir_id,
                title,
                subtitle,
                creator,
                cover_url,
                track_count,
                is_liked: dir_id == 201,
                is_user_created: false,
            },
            tracks,
        })
    }

    pub async fn get_lyric(
        &self,
        song_id: i64,
        song_mid: &str,
        title: &str,
    ) -> Result<Vec<LyricLineDto>> {
        let res = self
            .musicu_post(
                json!({
                    "comm": { "ct": "19", "cv": "1859", "uin": "0" },
                    "req_0": {
                        "module": "music.musichallSong.PlayLyricInfo",
                        "method": "GetPlayLyricInfo",
                        "param": {
                            "crypt": 0,
                            "ct": 19,
                            "cv": 1859,
                            "lrc_t": 0,
                            "qrc": 0,
                            "qrc_t": 0,
                            "roma": 0,
                            "roma_t": 0,
                            "songID": song_id,
                            "songMid": song_mid,
                            "songName": BASE64.encode(title.as_bytes()),
                            "trans": 1,
                            "trans_t": 0,
                            "type": 0
                        }
                    }
                }),
                None,
            )
            .await?;

        Ok(parse_qq_lyric_response(&res))
    }

    /// Resolve an authorized unencrypted audio URL (`F000`/`M800`/`M500`) via `CgiGetVkey`
    /// and stream it into the shared LRU disk audio cache.
    pub async fn resolve_and_cache_track(
        &self,
        song_mid: &str,
        media_mid: &str,
    ) -> Result<(String, QqAudioResolved)> {
        let effective_media = if media_mid.trim().is_empty() {
            song_mid
        } else {
            media_mid
        };
        let preferred = self.preferred_quality();
        let candidates = vkey_quality_candidates(effective_media, &preferred);

        let (uin_str, comm, cookie) = match self.active_session() {
            Some(sess) => {
                let c = Self::build_session_comm(&sess);
                let ck = Self::build_session_cookie_header(&sess);
                (sess.music_id.to_string(), c, Some(ck))
            }
            None => (
                "0".to_string(),
                json!({ "ct": "19", "cv": "1859", "uin": "0" }),
                None,
            ),
        };

        for (filename, level, quality_tag) in candidates {
            let vkey_res = self
                .musicu_post(
                    json!({
                        "comm": comm,
                        "req_0": {
                            "module": "vkey.GetVkeyServer",
                            "method": "CgiGetVkey",
                            "param": {
                                "guid": "1429839143",
                                "songmid": [song_mid],
                                "filename": [filename],
                                "songtype": [0],
                                "uin": uin_str,
                                "loginflag": 1,
                                "platform": "20"
                            }
                        }
                    }),
                    cookie.as_deref(),
                )
                .await?;

            let sip = vkey_res
                .pointer("/req_0/data/sip/0")
                .and_then(|v| v.as_str())
                .unwrap_or("");
            let purl = vkey_res
                .pointer("/req_0/data/midurlinfo/0/purl")
                .and_then(|v| v.as_str())
                .unwrap_or("");

            if sip.is_empty() || purl.is_empty() {
                continue;
            }

            let audio_url = format!("{sip}{purl}");
            let local_path = ensure_cached_audio_namespaced(
                &self.http, "qq", song_mid, level, &audio_url, QQ_REFERER,
            )
            .await?;

            return Ok((
                local_path,
                QqAudioResolved {
                    quality_tag: quality_tag.to_string(),
                    is_trial: false,
                },
            ));
        }

        Err(AppError::TrackUnavailable(
            "该 QQ 音乐曲目暂不可播放（可能需要绿钻 VIP 或暂无版权）".into(),
        )
        .into())
    }
}

fn absorb_cookies(jar: &mut HashMap<String, String>, headers: &reqwest::header::HeaderMap) {
    for val in headers.get_all(SET_COOKIE) {
        if let Ok(s) = val.to_str() {
            if let Some(pair) = s.split(';').next() {
                if let Some((k, v)) = pair.split_once('=') {
                    let key = k.trim();
                    let val = v.trim();
                    if !key.is_empty() && !val.is_empty() {
                        jar.insert(key.to_string(), val.to_string());
                    }
                }
            }
        }
    }
}

fn join_cookies(jar: &HashMap<String, String>) -> String {
    jar.iter()
        .map(|(k, v)| format!("{k}={v}"))
        .collect::<Vec<_>>()
        .join("; ")
}

pub(crate) fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub(crate) fn now_millis_u128() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_v140_qq_session_defaults_to_qq_login_type() {
        let raw = r#"{
            "music_id": 123456,
            "musickey": "Q_H_L_sample",
            "encrypt_uin": "euin123",
            "nickname": "Tester",
            "avatar_url": "",
            "expires_at_ms": 9999999999999
        }"#;
        let parsed: QqPersistedSession = serde_json::from_str(raw).unwrap();
        assert_eq!(parsed.login_type, LOGIN_TYPE_QQ);
        assert!(parsed.wx_openid.is_empty());
        let cookie = QqClient::build_session_cookie_header(&parsed);
        assert!(cookie.contains("tmeLoginType=2"));
        assert!(!cookie.contains("wxopenid="));
    }

    #[test]
    fn wechat_session_builds_wechat_cookie_and_comm_headers() {
        let sess = QqPersistedSession {
            music_id: 1_152_921_505_218_342_591,
            musickey: "W_X_sample".into(),
            encrypt_uin: "euin_wx".into(),
            nickname: "WxUser".into(),
            avatar_url: String::new(),
            expires_at_ms: Some(9_999_999_999_999),
            login_type: LOGIN_TYPE_WECHAT,
            wx_openid: "o_openid_123".into(),
        };
        let cookie = QqClient::build_session_cookie_header(&sess);
        assert!(cookie.contains("tmeLoginType=1"));
        assert!(cookie.contains("wxopenid=o_openid_123"));
        assert!(cookie.contains("wxuin=1152921505218342591"));
        let comm = QqClient::build_session_comm(&sess);
        assert_eq!(comm["tmeLoginType"], 1);
        assert_eq!(comm["uin"], "1152921505218342591");
    }
}

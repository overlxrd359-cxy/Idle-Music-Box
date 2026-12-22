use anyhow::{anyhow, Result};
use reqwest::header::{COOKIE, REFERER, USER_AGENT};
use serde_json::{json, Value};

use crate::error::AppError;

use super::client::{QqClient, QQ_UA};
use super::models::{QqAlbumCard, QqAlbumDetail, QqPlaylist};
use super::parser::{parse_qq_album_detail, parse_qq_collected_playlists, parse_qq_fav_albums};

const PROFILE_REFERER: &str = "https://y.qq.com/portal/profile.html";

impl QqClient {
    async fn fetch_profile_order_asset(&self, reqtype: u8, user_id_param: &str) -> Result<Value> {
        let Some(sess) = self.active_session() else {
            return Err(AppError::AuthExpired("请先扫码登录 QQ 音乐".into()).into());
        };
        let url = format!(
            "https://c.y.qq.com/fav/fcgi-bin/fcg_get_profile_order_asset.fcg?format=json&inCharset=utf8&outCharset=utf-8&ct=20&cid=205360956&reqtype={reqtype}&sin=0&ein=100&userid={user_id_param}&hostuin={}",
            sess.music_id
        );
        let resp = self
            .http
            .get(&url)
            .header(USER_AGENT, QQ_UA)
            .header(REFERER, PROFILE_REFERER)
            .header(COOKIE, Self::build_session_cookie_header(&sess))
            .send()
            .await?;
        let text = resp.text().await?;
        serde_json::from_str(&text)
            .map_err(|e| anyhow!("QQ order asset response was not valid JSON: {e}"))
    }

    /// Fetch the logged-in user's collected/subscribed QQ Music albums (`reqtype=2`).
    pub async fn get_subscribed_albums(&self) -> Result<Vec<QqAlbumCard>> {
        let Some(sess) = self.active_session() else {
            return Err(AppError::AuthExpired("请先扫码登录 QQ 音乐".into()).into());
        };

        let primary_id = sess.music_id.to_string();
        let mut albums = match self.fetch_profile_order_asset(2, &primary_id).await {
            Ok(json) => parse_qq_fav_albums(&json),
            Err(e) => {
                log::warn!("QQ favorite albums query by music_id failed: {e}");
                Vec::new()
            }
        };

        if albums.is_empty() && !sess.encrypt_uin.is_empty() {
            if let Ok(json) = self.fetch_profile_order_asset(2, &sess.encrypt_uin).await {
                albums = parse_qq_fav_albums(&json);
            }
        }

        Ok(albums)
    }

    /// Fetch the logged-in user's collected third-party QQ Music playlists (`reqtype=3`).
    pub(crate) async fn get_collected_playlists(&self) -> Vec<QqPlaylist> {
        let Some(sess) = self.active_session() else {
            return Vec::new();
        };
        let primary_id = sess.music_id.to_string();
        if let Ok(json) = self.fetch_profile_order_asset(3, &primary_id).await {
            let parsed = parse_qq_collected_playlists(&json);
            if !parsed.is_empty() {
                return parsed;
            }
        }
        if !sess.encrypt_uin.is_empty() {
            if let Ok(json) = self.fetch_profile_order_asset(3, &sess.encrypt_uin).await {
                return parse_qq_collected_playlists(&json);
            }
        }
        Vec::new()
    }

    /// Fetch QQ Music album metadata + full tracklist in a single batched `musicu` call.
    pub async fn get_album_detail(&self, album_mid: &str) -> Result<QqAlbumDetail> {
        let trimmed = album_mid.trim();
        if trimmed.is_empty() {
            return Err(AppError::InvalidInput("专辑标识不能为空".into()).into());
        }

        let res = self
            .musicu_post(
                json!({
                    "comm": { "ct": 24, "cv": 0 },
                    "detail": {
                        "module": "music.musichallAlbum.AlbumInfoServer",
                        "method": "GetAlbumDetail",
                        "param": { "albumMid": trimmed }
                    },
                    "songs": {
                        "module": "music.musichallAlbum.AlbumSongList",
                        "method": "GetAlbumSongList",
                        "param": {
                            "albumMid": trimmed,
                            "begin": 0,
                            "num": 150,
                            "order": 2
                        }
                    }
                }),
                None,
            )
            .await?;

        parse_qq_album_detail(trimmed, &res)
            .ok_or_else(|| AppError::Network("获取 QQ 音乐专辑详情失败".into()).into())
    }
}

use anyhow::Result;
use serde_json::{json, Value};

use crate::error::AppError;

use super::client::{QqClient, QqPersistedSession};
use super::wx_login::LOGIN_TYPE_WECHAT;

pub const QQ_LIKED_DIR_ID: i64 = 201;

pub(crate) fn build_write_comm(sess: &QqPersistedSession) -> Value {
    let login_type = if sess.login_type == LOGIN_TYPE_WECHAT {
        LOGIN_TYPE_WECHAT
    } else {
        2
    };
    json!({
        "ct": 11,
        "cv": 12080008,
        "uin": sess.music_id.to_string(),
        "authst": sess.musickey,
        "tmeLoginType": login_type,
        "tmeAppID": "qqmusic",
        "QIMEI36": "8888888888888888"
    })
}

pub(crate) fn check_qq_write_response(res: &Value, action_label: &str) -> Result<()> {
    let top_code = res.get("code").and_then(|v| v.as_i64()).unwrap_or(-1);
    let req_code = res.pointer("/req_0/code").and_then(|v| v.as_i64());
    let ret_code = res
        .pointer("/req_0/data/retCode")
        .and_then(|v| v.as_i64())
        .unwrap_or(0);

    if top_code == 0 && req_code == Some(0) && ret_code == 0 {
        return Ok(());
    }

    let effective = req_code.unwrap_or(top_code);
    if matches!(effective, 1000 | 1001 | 104400 | 200001 | 40001) {
        return Err(AppError::AuthExpired("QQ 音乐登录态已失效，请重新扫码登录".into()).into());
    }

    let msg = res
        .pointer("/req_0/data/msg")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty());

    let detail = match msg {
        Some(m) => format!("{action_label}失败：{m}（code={effective}）"),
        None => format!("{action_label}失败（code={effective}）"),
    };
    Err(AppError::Network(detail).into())
}

pub(crate) fn check_qq_fav_write_response(
    res: &Value,
    action_label: &str,
    failed_list_field: &str,
) -> Result<()> {
    let top_code = res.get("code").and_then(|v| v.as_i64()).unwrap_or(-1);
    let req_code = res.pointer("/req_0/code").and_then(|v| v.as_i64());
    let result_code = res
        .pointer("/req_0/data/result")
        .and_then(|v| v.as_i64())
        .unwrap_or(0);
    let failed_non_empty = res
        .pointer(&format!("/req_0/data/{failed_list_field}"))
        .and_then(|v| v.as_array())
        .is_some_and(|arr| !arr.is_empty());

    if top_code == 0 && req_code == Some(0) && result_code == 0 && !failed_non_empty {
        return Ok(());
    }

    let effective = req_code.filter(|&c| c != 0).unwrap_or(if result_code != 0 {
        result_code
    } else {
        top_code
    });
    if matches!(effective, 1000 | 1001 | 104400 | 200001 | 40001) {
        return Err(AppError::AuthExpired("QQ 音乐登录态已失效，请重新扫码登录".into()).into());
    }

    let reason = res
        .pointer("/req_0/data/reason")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty());

    let detail = match reason {
        Some(r) => format!("{action_label}失败：{r}（code={effective}）"),
        None if failed_non_empty => format!("{action_label}失败：目标资源不可操作"),
        None => format!("{action_label}失败（code={effective}）"),
    };
    Err(AppError::Network(detail).into())
}

impl QqClient {
    /// Add or remove a track from a user-owned QQ Music playlist (`dir_id=201` for Liked Songs).
    pub async fn modify_playlist_song(&self, dir_id: i64, song_id: i64, add: bool) -> Result<bool> {
        let Some(sess) = self.active_session() else {
            return Err(
                AppError::AuthExpired("QQ 音乐登录已过期或未登录，请先扫码登录".into()).into(),
            );
        };
        if dir_id <= 0 {
            return Err(AppError::InvalidInput("目标 QQ 音乐歌单不可写入".into()).into());
        }
        if song_id <= 0 {
            return Err(AppError::InvalidInput("歌曲数字 ID 缺失，无法同步收藏".into()).into());
        }

        let method = if add { "AddSonglist" } else { "DelSonglist" };
        let action_label = if dir_id == QQ_LIKED_DIR_ID {
            if add {
                "添加到 QQ 音乐「我喜欢」"
            } else {
                "取消 QQ 音乐「我喜欢」"
            }
        } else if add {
            "收藏到 QQ 音乐歌单"
        } else {
            "从 QQ 音乐歌单移除"
        };

        let cookie = Self::build_session_cookie_header(&sess);
        let res = self
            .musicu_post(
                json!({
                    "comm": build_write_comm(&sess),
                    "req_0": {
                        "module": "music.musicasset.PlaylistDetailWrite",
                        "method": method,
                        "param": {
                            "dirId": dir_id,
                            "v_songInfo": [{ "songType": 0, "songId": song_id }]
                        }
                    }
                }),
                Some(&cookie),
            )
            .await?;

        check_qq_write_response(&res, action_label)?;
        Ok(true)
    }

    /// Like or unlike a QQ Music track (`dirId = 201`).
    pub async fn like_track(&self, song_id: i64, like: bool) -> Result<bool> {
        self.modify_playlist_song(QQ_LIKED_DIR_ID, song_id, like)
            .await
    }

    /// Favorite or unfavorite another user's / public QQ Music playlist (`PlaylistFavWrite`).
    pub async fn fav_playlist(&self, dissid: i64, fav: bool) -> Result<bool> {
        let Some(sess) = self.active_session() else {
            return Err(
                AppError::AuthExpired("QQ 音乐登录已过期或未登录，请先扫码登录".into()).into(),
            );
        };
        if dissid <= 0 {
            return Err(AppError::InvalidInput("QQ 音乐歌单 ID 无效".into()).into());
        }

        let method = if fav {
            "FavPlaylist"
        } else {
            "CancelFavPlaylist"
        };
        let action_label = if fav {
            "收藏 QQ 音乐歌单"
        } else {
            "取消收藏 QQ 音乐歌单"
        };

        let cookie = Self::build_session_cookie_header(&sess);
        let res = self
            .musicu_post(
                json!({
                    "comm": build_write_comm(&sess),
                    "req_0": {
                        "module": "music.musicasset.PlaylistFavWrite",
                        "method": method,
                        "param": {
                            "v_playlistId": [dissid]
                        }
                    }
                }),
                Some(&cookie),
            )
            .await?;

        check_qq_fav_write_response(&res, action_label, "v_failedPlaylistId")?;
        Ok(true)
    }

    /// Favorite or unfavorite a QQ Music album (`AlbumFavWrite`).
    pub async fn fav_album(&self, album_mid: &str, fav: bool) -> Result<bool> {
        let Some(sess) = self.active_session() else {
            return Err(
                AppError::AuthExpired("QQ 音乐登录已过期或未登录，请先扫码登录".into()).into(),
            );
        };
        let trimmed = album_mid.trim();
        if trimmed.is_empty() {
            return Err(AppError::InvalidInput("QQ 音乐专辑标识不能为空".into()).into());
        }

        let method = if fav { "FavAlbum" } else { "CancelFavAlbum" };
        let action_label = if fav {
            "收藏 QQ 音乐专辑"
        } else {
            "取消收藏 QQ 音乐专辑"
        };

        let cookie = Self::build_session_cookie_header(&sess);
        let res = self
            .musicu_post(
                json!({
                    "comm": build_write_comm(&sess),
                    "req_0": {
                        "module": "music.musicasset.AlbumFavWrite",
                        "method": method,
                        "param": {
                            "v_albumMid": [trimmed]
                        }
                    }
                }),
                Some(&cookie),
            )
            .await?;

        check_qq_fav_write_response(&res, action_label, "v_failedAlbumMid")?;
        Ok(true)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn write_comm_sets_client_type_11_and_respects_login_type() {
        let wx = QqPersistedSession {
            music_id: 1_152_921_505_218_342_591,
            musickey: "W_X_token".into(),
            encrypt_uin: "euin".into(),
            nickname: "Wx".into(),
            avatar_url: String::new(),
            expires_at_ms: None,
            login_type: LOGIN_TYPE_WECHAT,
            wx_openid: "o_id".into(),
        };
        let comm = build_write_comm(&wx);
        assert_eq!(comm["ct"], 11);
        assert_eq!(comm["tmeLoginType"], 1);
        assert_eq!(comm["uin"], "1152921505218342591");

        let qq = QqPersistedSession {
            login_type: 2,
            ..wx
        };
        assert_eq!(build_write_comm(&qq)["tmeLoginType"], 2);
    }

    #[test]
    fn write_response_checker_classifies_ok_auth_expired_and_network_errors() {
        let ok = json!({
            "code": 0,
            "req_0": { "code": 0, "data": { "retCode": 0, "msg": "" } }
        });
        assert!(check_qq_write_response(&ok, "收藏").is_ok());

        let expired = json!({
            "code": 0,
            "req_0": { "code": 1000, "data": { "msg": "not login" } }
        });
        let err = check_qq_write_response(&expired, "收藏").unwrap_err();
        let app_err = err.downcast_ref::<AppError>().expect("typed AppError");
        assert!(matches!(app_err, AppError::AuthExpired(_)));

        let biz = json!({
            "code": 0,
            "req_0": { "code": 80105, "data": { "msg": "param err" } }
        });
        let err = check_qq_write_response(&biz, "收藏").unwrap_err();
        let app_err = err.downcast_ref::<AppError>().expect("typed AppError");
        assert!(matches!(app_err, AppError::Network(_)));
    }

    #[test]
    fn fav_write_response_checker_handles_ok_failed_list_and_auth_expired() {
        let ok = json!({
            "code": 0,
            "req_0": {
                "code": 0,
                "data": { "reason": "", "result": 0, "v_failedPlaylistId": [] }
            }
        });
        assert!(check_qq_fav_write_response(&ok, "收藏歌单", "v_failedPlaylistId").is_ok());

        let partial_fail = json!({
            "code": 0,
            "req_0": {
                "code": 0,
                "data": { "reason": "", "result": 0, "v_failedAlbumMid": ["000MkMni19ClKG"] }
            }
        });
        let err =
            check_qq_fav_write_response(&partial_fail, "收藏专辑", "v_failedAlbumMid").unwrap_err();
        assert!(matches!(
            err.downcast_ref::<AppError>(),
            Some(AppError::Network(_))
        ));

        let expired = json!({
            "code": 0,
            "req_0": { "code": 1001, "data": { "reason": "not login", "result": 1001 } }
        });
        let err =
            check_qq_fav_write_response(&expired, "收藏歌单", "v_failedPlaylistId").unwrap_err();
        assert!(matches!(
            err.downcast_ref::<AppError>(),
            Some(AppError::AuthExpired(_))
        ));
    }
}

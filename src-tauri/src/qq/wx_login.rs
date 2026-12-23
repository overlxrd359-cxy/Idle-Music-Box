use std::time::Duration;

use anyhow::Result;
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use reqwest::header::{REFERER, USER_AGENT};
use serde_json::json;

use crate::error::AppError;
use crate::netease::parser::ensure_https;
use crate::storage::session as session_store;

use super::client::{
    now_millis_u128, now_ms, QqClient, QqPersistedSession, QQ_SESSION_ENC_FILE, QQ_UA,
};
use super::models::{QqQrCheckStatus, QqQrInit, QqUser};
use super::parser::json_to_i64;

const WX_APPID: &str = "wx48db31d50e334801";
const WX_REDIRECT: &str = "https%3A%2F%2Fy.qq.com%2Fportal%2Fwx_redirect.html%3Flogin_type%3D2%26surl%3Dhttps%3A%2F%2Fy.qq.com%2F";
pub(crate) const LOGIN_TYPE_WECHAT: u8 = 1;

pub(crate) struct PendingWxQr {
    pub(crate) qr_key: String,
    pub(crate) uuid: String,
    pub(crate) last_code: Option<u16>,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum WxPollEvent {
    Waiting,
    ScannedConfirming,
    Confirmed(String),
    ExpiredOrCancelled,
}

pub(crate) fn extract_wx_qr_uuid(html: &str) -> Option<String> {
    let marker = "/connect/qrcode/";
    let start = html.find(marker)? + marker.len();
    let rest = &html[start..];
    let end = rest
        .find(|c: char| !c.is_ascii_alphanumeric() && c != '_' && c != '-')
        .unwrap_or(rest.len());
    let uuid = &rest[..end];
    if uuid.len() >= 8 {
        Some(uuid.to_string())
    } else {
        None
    }
}

pub(crate) fn parse_wx_poll_response(text: &str) -> WxPollEvent {
    if text.contains("wx_errcode=405") {
        let code = text
            .split("wx_code=")
            .nth(1)
            .and_then(|s| s.split(';').next())
            .map(|s| s.trim().trim_matches(|c| c == '\'' || c == '"'))
            .filter(|s| !s.is_empty());
        if let Some(wx_code) = code {
            return WxPollEvent::Confirmed(wx_code.to_string());
        }
        return WxPollEvent::Waiting;
    }
    if text.contains("wx_errcode=404") {
        return WxPollEvent::ScannedConfirming;
    }
    if text.contains("wx_errcode=402")
        || text.contains("wx_errcode=403")
        || text.contains("wx_errcode=500")
    {
        return WxPollEvent::ExpiredOrCancelled;
    }
    WxPollEvent::Waiting
}

impl QqClient {
    /// Initialize WeChat Open Platform QR code for QQ Music OAuth2 login.
    pub async fn init_wx_qr_login(&self) -> Result<QqQrInit> {
        let qr_page_url = format!(
            "https://open.weixin.qq.com/connect/qrconnect?appid={WX_APPID}&redirect_uri={WX_REDIRECT}&response_type=code&scope=snsapi_login&state=STATE#wechat_redirect"
        );
        let html = self
            .http
            .get(&qr_page_url)
            .header(USER_AGENT, QQ_UA)
            .header(REFERER, "https://y.qq.com/")
            .send()
            .await?
            .text()
            .await?;

        let uuid = extract_wx_qr_uuid(&html)
            .ok_or_else(|| AppError::Network("微信登录二维码初始化失败，请稍后重试".into()))?;

        let img_url = format!("https://open.weixin.qq.com/connect/qrcode/{uuid}");
        let img_resp = self
            .http
            .get(&img_url)
            .header(USER_AGENT, QQ_UA)
            .header(REFERER, "https://open.weixin.qq.com/")
            .send()
            .await?;
        let bytes = img_resp.bytes().await?;
        if bytes.len() < 128 {
            return Err(AppError::Network("微信二维码图片响应异常，请稍后重试".into()).into());
        }
        let mime = if bytes.starts_with(b"\x89PNG") {
            "image/png"
        } else {
            "image/jpeg"
        };
        let qr_image_data_url = format!("data:{mime};base64,{}", BASE64.encode(&bytes));
        let qr_key = format!("wxqr-{}", now_millis_u128());

        *self.pending_wx_qr.lock() = Some(PendingWxQr {
            qr_key: qr_key.clone(),
            uuid,
            last_code: None,
        });

        Ok(QqQrInit {
            qr_key,
            qr_image_data_url,
        })
    }

    /// Poll WeChat QR status via short-bounded long-poll and exchange `wx_code` for QQ Music `musickey`.
    pub async fn check_wx_qr_status(&self, qr_key: &str) -> Result<QqQrCheckStatus> {
        let (uuid, last_code) = {
            let guard = self.pending_wx_qr.lock();
            match guard.as_ref() {
                Some(p) if p.qr_key == qr_key => (p.uuid.clone(), p.last_code),
                _ => {
                    return Ok(QqQrCheckStatus {
                        status: "expired".into(),
                        message: "微信二维码会话已失效，请刷新二维码".into(),
                        user: None,
                    });
                }
            }
        };

        let poll_url = match last_code {
            Some(code) => {
                format!("https://lp.open.weixin.qq.com/connect/l/qrconnect?uuid={uuid}&last={code}")
            }
            None => format!("https://lp.open.weixin.qq.com/connect/l/qrconnect?uuid={uuid}"),
        };

        // Bounded long-poll timeout: returns immediately when user scans/confirms,
        // and yields back cleanly on timeout so the modal never blocks or leaks requests.
        let poll_res = self
            .http
            .get(&poll_url)
            .header(USER_AGENT, QQ_UA)
            .header(REFERER, "https://open.weixin.qq.com/")
            .timeout(Duration::from_secs(4))
            .send()
            .await;

        let text = match poll_res {
            Ok(resp) => resp.text().await.unwrap_or_default(),
            Err(e) if e.is_timeout() => {
                return Ok(if last_code == Some(404) {
                    QqQrCheckStatus {
                        status: "confirming".into(),
                        message: "已扫码，请在手机微信上点击「允许」确认登录".into(),
                        user: None,
                    }
                } else {
                    QqQrCheckStatus {
                        status: "waiting".into(),
                        message: "请打开手机「微信」扫一扫授权登录 QQ 音乐".into(),
                        user: None,
                    }
                });
            }
            Err(e) => return Err(e.into()),
        };

        match parse_wx_poll_response(&text) {
            WxPollEvent::Waiting => Ok(if last_code == Some(404) {
                QqQrCheckStatus {
                    status: "confirming".into(),
                    message: "已扫码，请在手机微信上点击「允许」确认登录".into(),
                    user: None,
                }
            } else {
                QqQrCheckStatus {
                    status: "waiting".into(),
                    message: "请打开手机「微信」扫一扫授权登录 QQ 音乐".into(),
                    user: None,
                }
            }),
            WxPollEvent::ScannedConfirming => {
                if let Some(p) = self.pending_wx_qr.lock().as_mut() {
                    if p.qr_key == qr_key {
                        p.last_code = Some(404);
                    }
                }
                Ok(QqQrCheckStatus {
                    status: "confirming".into(),
                    message: "已扫码，请在手机微信上点击「允许」确认登录".into(),
                    user: None,
                })
            }
            WxPollEvent::ExpiredOrCancelled => {
                *self.pending_wx_qr.lock() = None;
                Ok(QqQrCheckStatus {
                    status: "expired".into(),
                    message: "微信二维码已过期或已取消，请点击刷新".into(),
                    user: None,
                })
            }
            WxPollEvent::Confirmed(wx_code) => self.complete_wx_login(&wx_code).await,
        }
    }

    async fn complete_wx_login(&self, wx_code: &str) -> Result<QqQrCheckStatus> {
        let login_res = self
            .musicu_post(
                json!({
                    "comm": {
                        "tmeAppID": "qqmusic",
                        "tmeLoginType": LOGIN_TYPE_WECHAT,
                        "ct": 24,
                        "cv": 0,
                        "platform": "yqq"
                    },
                    "req_0": {
                        "module": "music.login.LoginServer",
                        "method": "Login",
                        "param": {
                            "code": wx_code,
                            "strAppid": WX_APPID
                        }
                    }
                }),
                None,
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
                "微信换取 QQ 音乐登录态失败（code={req_code:?}）"
            ))
            .into());
        }

        let encrypt_uin = data
            .and_then(|d| d.get("encryptUin"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let wx_openid = data
            .and_then(|d| d.get("openid"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let key_expires_in = json_to_i64(data.and_then(|d| d.get("keyExpiresIn")));
        let expires_at_ms = if key_expires_in > 0 {
            Some(now_ms().saturating_add((key_expires_in as u64).saturating_mul(1000)))
        } else {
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
            login_type: LOGIN_TYPE_WECHAT,
            wx_openid,
        };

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
            persisted.nickname = "微信音乐用户".to_string();
        }

        if let Err(e) = session_store::save_named_session(QQ_SESSION_ENC_FILE, None, &persisted) {
            log::warn!("Failed to persist encrypted WeChat QQ Music session: {e}");
        }

        let user = QqUser {
            music_id: persisted.music_id,
            nickname: persisted.nickname.clone(),
            avatar_url: persisted.avatar_url.clone(),
            expires_at_ms: persisted.expires_at_ms,
            login_type: "wechat".into(),
            is_expired: false,
        };
        *self.session.lock() = Some(persisted);
        *self.pending_wx_qr.lock() = None;

        Ok(QqQrCheckStatus {
            status: "confirmed".into(),
            message: "微信登录 QQ 音乐成功".into(),
            user: Some(user),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_wx_uuid_from_qrconnect_html() {
        let html = r#"<img class="js_qrcode_img" src="/connect/qrcode/061bUElz0wXRFa1U"/>"#;
        assert_eq!(
            extract_wx_qr_uuid(html).as_deref(),
            Some("061bUElz0wXRFa1U")
        );
        assert_eq!(extract_wx_qr_uuid("<html>no qr here</html>"), None);
    }

    #[test]
    fn parses_wx_long_poll_events_across_quote_styles() {
        assert_eq!(
            parse_wx_poll_response("window.wx_errcode=408;window.wx_code='';"),
            WxPollEvent::Waiting
        );
        assert_eq!(
            parse_wx_poll_response("window.wx_errcode=404;window.wx_code='';"),
            WxPollEvent::ScannedConfirming
        );
        assert_eq!(
            parse_wx_poll_response(
                "window.wx_errcode=405;window.wx_code='051bhSFa1lVb0N0ptqHa1cfn2g0bhSFI';"
            ),
            WxPollEvent::Confirmed("051bhSFa1lVb0N0ptqHa1cfn2g0bhSFI".into())
        );
        assert_eq!(
            parse_wx_poll_response(r#"window.wx_errcode=405;window.wx_code="DOUBLEQUOTE123";"#),
            WxPollEvent::Confirmed("DOUBLEQUOTE123".into())
        );
        assert_eq!(
            parse_wx_poll_response("window.wx_errcode=402;window.wx_code='';"),
            WxPollEvent::ExpiredOrCancelled
        );
        assert_eq!(
            parse_wx_poll_response("window.wx_errcode=403;window.wx_code='';"),
            WxPollEvent::ExpiredOrCancelled
        );
    }
}

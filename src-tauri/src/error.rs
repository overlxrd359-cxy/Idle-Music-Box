use serde::Serialize;

use crate::audio::AudioError;

/// Unified, strongly-typed application error returned by Tauri IPC commands.
/// Serializes as `{ "kind": "<camelCase>", "detail": "..." }` so the frontend
/// can branch cleanly on error category (auth expired, VIP/copyright, network, etc.)
/// instead of parsing arbitrary error strings.
#[derive(Debug, Clone, thiserror::Error, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", content = "detail", rename_all = "camelCase")]
pub enum AppError {
    #[error("网络请求失败：{0}")]
    Network(String),
    #[error("登录态已失效，请重新扫码登录")]
    AuthExpired(String),
    #[error("{0}")]
    TrackUnavailable(String),
    #[error("音频处理失败：{0}")]
    Audio(String),
    #[error("本地文件读写失败：{0}")]
    Io(String),
    #[error("{0}")]
    InvalidInput(String),
    #[error("{0}")]
    Internal(String),
}

/// Convert an `anyhow::Error` into `AppError` purely via typed error chain inspection.
/// Domain modules construct the exact `AppError` variant at the error birthplace (or let
/// concrete `reqwest::Error` / `std::io::Error` propagate); no message-substring heuristics.
impl From<anyhow::Error> for AppError {
    fn from(err: anyhow::Error) -> Self {
        for cause in err.chain() {
            if let Some(app_err) = cause.downcast_ref::<AppError>() {
                return app_err.clone();
            }
        }
        for cause in err.chain() {
            if cause.is::<AudioError>() {
                return Self::Audio(err.to_string());
            }
            if cause.is::<reqwest::Error>() {
                return Self::Network(err.to_string());
            }
            if cause.is::<std::io::Error>() {
                return Self::Io(err.to_string());
            }
        }
        Self::Internal(err.to_string())
    }
}

impl From<AudioError> for AppError {
    fn from(err: AudioError) -> Self {
        Self::Audio(err.0)
    }
}

impl From<std::io::Error> for AppError {
    fn from(err: std::io::Error) -> Self {
        Self::Io(err.to_string())
    }
}

impl From<reqwest::Error> for AppError {
    fn from(err: reqwest::Error) -> Self {
        Self::Network(err.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_tagged_json_for_frontend() {
        let err = AppError::AuthExpired("登录态已失效".into());
        let json = serde_json::to_value(&err).expect("serialize");
        assert_eq!(json["kind"], "authExpired");
        assert_eq!(json["detail"], "登录态已失效");
    }

    #[test]
    fn preserves_typed_app_error_across_anyhow_and_context_layers() {
        let auth_any: anyhow::Error =
            AppError::AuthExpired("登录状态已失效，请重新扫码登录".into()).into();
        let wrapped = auth_any.context("failed while creating listen together room");
        assert_eq!(
            AppError::from(wrapped),
            AppError::AuthExpired("登录状态已失效，请重新扫码登录".into())
        );

        let unavail_any: anyhow::Error =
            AppError::TrackUnavailable("该歌曲暂无可用版权音源".into()).into();
        assert_eq!(
            AppError::from(unavail_any),
            AppError::TrackUnavailable("该歌曲暂无可用版权音源".into())
        );

        let io_any: anyhow::Error =
            std::io::Error::new(std::io::ErrorKind::PermissionDenied, "denied").into();
        assert!(matches!(AppError::from(io_any), AppError::Io(_)));

        let audio_any: anyhow::Error = AudioError("未找到可用的音频输出设备".into()).into();
        assert_eq!(
            AppError::from(audio_any),
            AppError::Audio("未找到可用的音频输出设备".into())
        );
    }

    #[test]
    fn never_misclassifies_untyped_prose_by_substring() {
        // Untyped errors containing keywords like "http" or "登录" must stay Internal,
        // proving classification happens at construction sites rather than by text parsing.
        let prose_http: AppError =
            anyhow::anyhow!("unexpected config field http_proxy in local template").into();
        assert!(matches!(prose_http, AppError::Internal(_)));

        let prose_auth: AppError = anyhow::anyhow!("登录日志格式异常").into();
        assert!(matches!(prose_auth, AppError::Internal(_)));

        let prose_audio: AppError = anyhow::anyhow!("audio label formatting bug").into();
        assert!(matches!(prose_audio, AppError::Internal(_)));
    }
}

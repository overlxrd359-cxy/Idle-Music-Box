use serde::Serialize;

/// Unified, strongly-typed application error returned by Tauri IPC commands.
/// Serializes as `{ "kind": "<camelCase>", "detail": "..." }` so the frontend
/// can branch cleanly on error category (auth expired, VIP/copyright, network, etc.)
/// instead of parsing arbitrary error strings.
#[derive(Debug, thiserror::Error, Serialize, PartialEq, Eq)]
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

impl From<anyhow::Error> for AppError {
    fn from(err: anyhow::Error) -> Self {
        let msg = err.to_string();
        let lower = msg.to_lowercase();

        if msg.contains("登录")
            && (msg.contains("失效") || msg.contains("扫码") || msg.contains("未登录"))
        {
            return Self::AuthExpired(msg);
        }
        if msg.contains("版权") || msg.contains("黑胶") || msg.contains("下架") {
            return Self::TrackUnavailable(msg);
        }
        if lower.contains("timeout")
            || lower.contains("dns")
            || lower.contains("connect")
            || lower.contains("http")
            || msg.contains("网络")
        {
            return Self::Network(msg);
        }
        if msg.contains("仅允许")
            || msg.contains("无效")
            || msg.contains("格式")
            || msg.contains("不能为空")
        {
            return Self::InvalidInput(msg);
        }
        if lower.contains("audio")
            || lower.contains("decode")
            || msg.contains("解码")
            || msg.contains("音频")
        {
            return Self::Audio(msg);
        }
        if err.downcast_ref::<std::io::Error>().is_some() {
            return Self::Io(msg);
        }
        Self::Internal(msg)
    }
}

impl From<std::io::Error> for AppError {
    fn from(err: std::io::Error) -> Self {
        Self::Io(err.to_string())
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
    fn classifies_anyhow_errors_into_domain_variants() {
        let auth: AppError = anyhow::anyhow!("登录状态已失效，请重新扫码登录").into();
        assert!(matches!(auth, AppError::AuthExpired(_)));

        let unavail: AppError =
            anyhow::anyhow!("该歌曲暂无可用版权音源（可能需要黑胶 VIP）").into();
        assert!(matches!(unavail, AppError::TrackUnavailable(_)));

        let net: AppError = anyhow::anyhow!("NetEase HTTP error: 502").into();
        assert!(matches!(net, AppError::Network(_)));

        let bad: AppError = anyhow::anyhow!("仅允许打开官方 GitHub Release 页面").into();
        assert!(matches!(bad, AppError::InvalidInput(_)));
    }
}

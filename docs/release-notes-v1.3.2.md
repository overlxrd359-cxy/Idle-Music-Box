## ✨ Idle Music Box v1.3.2 更新说明

本次为聚焦工程可靠性与错误链路的维护版本，包含 **3 项核心修复**：接入本地滚动日志后端、将 `AppError` 重构为源头强类型构造并补齐 `weapi` 业务码校验、修复扫码登录弹窗错误渲染为 `[object Object]` 的问题。

---

### 📋 日志可观测性与降级透明化
- **挂载 `tauri-plugin-log` 滚动日志**：在 `src-tauri/src/lib.rs` 启用标准错误输出与系统日志目录滚动文件（单文件上限 2 MB、`KeepOne` 轮转，过滤 `reqwest`/`hyper`/`rustls`/`tao`/`wry` 冗余调试噪声），让全仓后台警告与错误真正可追踪。
- **区分“无会话”与“会话读取失败”**：`session_store::load_session` 升级为 `Result<Option<T>>`（单测 `load_session_distinguishes_empty_dir_from_corrupt_file`），当加密凭证损坏或系统钥匙串拒绝访问时记录日志并通过一次性 `take_startup_warnings` 提醒用户重新扫码；非 Windows/macOS 平台无原生密钥库回退时亦会显式记录警告并提示。
- **配置与会话写盘可见化**：`game_guard::save_settings` 升级为 `write_atomic_private` 原子私有写盘并记录失败日志；`NeteaseClient` 会话持久化失败不再静默吞错。

### 🧩 强类型 `AppError` 源头构造 & `weapi` 业务码校验
- **彻底移除消息子串分类器**：删除 `src-tauri/src/error.rs` 中 `From<anyhow::Error>` 基于关键词 `contains` 的启发式匹配，改为沿 `anyhow::Error::chain()` 精确还原 `AppError`、`AudioError`、`reqwest::Error` 与 `std::io::Error`（单测 `preserves_typed_app_error_across_anyhow_and_context_layers` 与 `never_misclassifies_untyped_prose_by_substring`）。
- **在错误诞生处直接构造类型**：`netease/client.rs`、`listen_together/mod.rs`、`updater/mod.rs`、`shortcuts/mod.rs`、`wallpaper/mod.rs`、`netease/cache.rs` 与 `audio/*`（通过零内部依赖的 `AudioError`）均在源头返回明确错误分类。
- **补齐 `weapi` HTTP 状态与业务码校验**：`check_weapi_business_code`（`netease/parser.rs`，附单测）显式识别 `code: 301`（`AuthExpired`）与 `-460`/`-462` 风控（`Network`），扫码轮询（`800`–`803`）独立走 `weapi_post_raw`；同时 `eapi_post` 不再把原始响应正文拼进用户可见提示。

### 🔐 修复扫码登录 `[object Object]` 渲染
- **统一走 `parseAppError`**：`src/components/QrLoginModal.tsx` 两处 `catch` 改为 `parseAppError(err).message`，避免在网络抖动或后端返回结构化 `AppError` 时显示 `[object Object]`。
- **补齐缺 `detail` 兜底文案**：`src/lib/errors.ts` 在 `kind` 合法但 `detail` 缺失、空串或非字符串时自动回退至该分类的默认中文可读提示，并在 `src/lib/errors.test.ts` 补齐回归单测。

---

### 🌐 English Summary — v1.3.2
- **Observable Logging & Explicit Degradation**: Wired `tauri-plugin-log` (`Stderr` + 2 MB `KeepOne` rotating log file in OS log dir); distinguished missing session (`Ok(None)`) from unreadable/corrupt session (`Err`) with one-shot startup warnings (`take_startup_warnings`); upgraded `settings.json` persistence to atomic private writes with error logging.
- **Typed Error Construction & `weapi` Status Checks**: Removed substring heuristics from `From<anyhow::Error> for AppError` in favor of typed error-chain downcasting (`AppError`, self-contained `AudioError`, `reqwest::Error`, `std::io::Error`); added HTTP status and NetEase business-code validation (`301` → `AuthExpired`, `-460`/`-462` → `Network`) with dedicated unit tests.
- **QR Login Error Rendering Fix**: Switched `QrLoginModal.tsx` catch blocks from `String(err)` to `parseAppError(err).message` so structured `AppError` objects never render as `[object Object]`, plus default fallback messages and Vitest coverage when `detail` is missing or non-string.

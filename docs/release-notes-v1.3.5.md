## ✨ Idle Music Box v1.3.5 更新说明

本次更新完成 `v1.3.x` 工程质量收口，包含 **3 项核心改进**：壁纸导入路径规范化校验与 Windows DPAPI 封装跨平台测试、听歌打卡失败有限重试状态机、以及 Game Guard 潜行态零唤醒与即时退出响应。

---

### 🔒 壁纸路径 `canonicalize` 校验 & DPAPI 封装跨平台单测
- **壁纸来源严格校验**：`src-tauri/src/wallpaper/mod.rs` 新增 `validate_wallpaper_source`，在读取解码前先执行 `fs::canonicalize`，并校验普通文件、扩展名白名单（`jpg`/`jpeg`/`png`/`webp`）与 25 MB 上限（单测 `validate_wallpaper_source_rejects_dirs_missing_and_non_image_extensions`）。
- **跨平台测试 Windows DPAPI 格式**：`src-tauri/src/netease/session_store.rs` 抽离 `wrap_dpapi_blob` / `unwrap_dpapi_blob` 纯函数，在 macOS 与 Windows CI 同步验证魔数头、空负载与截断异常（单测 `dpapi_blob_framing_roundtrip_and_rejects_bad_magic_or_empty_payload`）。
- **Win32 安全注释补全**：为 `src-tauri/src/game_guard/mod.rs` 两处 Win32 `unsafe` 调用补全 `// SAFETY:` 不变量说明。

### 🎵 听歌打卡（Scrobble）有限重试状态机
- **显式状态流转**：将 `ActiveListenSession.scrobbled: bool` 升级为 `ScrobbleState`（`Pending` / `InFlight` / `Succeeded` / `RetryCooldown` / `Exhausted`）。
- **瞬断自愈 + 防风控上限**：网络抖动或非 200 导致首次打卡失败后，冷却 **10 秒**允许**最多重试 1 次**（硬上限 2 次，杜绝无限重发），且异步回调严格核对 `track_id` 防止切歌串状态（单测 `scrobble_retries_once_after_cooldown_and_exhausts_on_second_failure`、`stale_track_scrobble_outcome_does_not_mutate_new_session`）。

### 👻 Game Guard 潜行态零唤醒 & 0ms 响应退出
- **潜行零空转**：`src-tauri/src/game_guard/mod.rs` 抽离 `evaluate_guard_loop_mode`（附单测），当主窗口销毁进入潜行态或关闭自动潜行时线程在 `Condvar` 彻底休眠（**0 唤醒/秒**），并在 `tray::show_or_recreate_main_window` 重建窗口后自动 `notify_window_alive()` 唤醒守护。
- **0ms 退出响应**：将阻塞式 `std::thread::sleep(3s)` 替换为 `settings_cvar.wait_for(3s)`，关闭开关或退出应用时即时响应，不再空等剩余睡眠时间。

---

### 🌐 English Summary — v1.3.5
- **Wallpaper `canonicalize` Validation & Cross-Platform DPAPI Framing Tests**: Added `validate_wallpaper_source` (`fs::canonicalize` + regular-file + `jpg/jpeg/png/webp` allowlist + 25 MB cap); extracted `wrap_dpapi_blob` / `unwrap_dpapi_blob` pure functions in `session_store.rs` so DPAPI framing is tested across macOS & Windows CI; added `// SAFETY:` invariants to Win32 blocks in `game_guard/mod.rs`.
- **Bounded Scrobble Retry State Machine**: Replaced `scrobbled: bool` with explicit `ScrobbleState` allowing at most 1 retry after a 10s cooldown on transient failures (hard cap of 2 attempts total, plus stale track-ID guards) backed by deterministic unit tests.
- **Zero-Wakeup Stealth Game Guard**: Replaced blocking `thread::sleep(3s)` with `Condvar::wait_for(3s)` for 0ms shutdown/toggle latency, and parked the guard thread with zero wakeups while the main window is destroyed in Stealth Mode (automatically re-armed via `notify_window_alive()` on window recall).

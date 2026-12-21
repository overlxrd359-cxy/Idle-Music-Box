## ✨ Idle Music Box v1.3.0 更新说明

本次更新带来 **视觉主题与本地静态壁纸 DIY 工坊、流式分块缓存 + 无损 FLAC / Hi-Res 音质切换、升级后首次启动「更新亮点弹窗」**，并完成核心 **P2 工程架构深度重构**（移除前端第二真相源、强类型错误体系、大文件模块化拆分与「一起听」显式状态机）。

---

### 🎨 视觉主题与本地静态壁纸 DIY 工坊
- **5 套内置视觉主题**：在「设置 → 视觉主题与壁纸工坊」中自由切换 **极光夜空（Aurora）**、**黑胶黑曜（Vinyl Obsidian，零动效深邃护眼纯黑）**、**专辑漫反射（Album Glow，封面柔焦光晕随曲变换）**、**磨砂雾灰（Matte Slate，极简办公美学）** 与 **本地壁纸 DIY（Custom Wallpaper）**。
- **轻量、隐私优先的静态壁纸处理**：选择本地 JPG / PNG / WebP 图片后，由纯 Rust 原生缩放至 `≤ 1920px` 并重编码落盘——**自动清除全部 EXIF / GPS 元数据**、绝不扫描系统目录、不支持重负载视频壁纸，确保主界面依然极轻流畅、潜行销毁窗口后占用回归 ~10–15 MB。
- **智能主色提取与微调**：自动对导入壁纸进行 64×64 色相桶采样提取主色并执行深色可读性 HSL 钳制，支持暗幕压暗度（15%–85%）、高斯模糊强度（0–28px）及一键恢复自动色或手动自定义点缀色。

### 🎧 流式分块磁盘缓存 + 无损 FLAC / Hi-Res 音质
- **64 KB 流式分块落盘**：在线音频下载彻底告别整首缓冲入内存，改用 `BufWriter` 分块流式写入本地缓存（带单文件 250 MB 安全上限与按音质分键缓存），播放几十 MB 的 FLAC / Hi-Res 无损文件也不再出现内存尖峰。
- **四档音质自由切换**：设置中心新增 **标准（128k）/ 极高（320k）/ 无损（FLAC）/ Hi-Res（24bit）** 偏好切换，账号无更高权限时自动平滑降级；切换后自动失效队列中待播曲目的旧音质路径，下一首即刻生效并实时更新界面音质徽章。

### 🎉 升级后「更新亮点弹窗」
- **纯本地零静默联网**：每次覆盖安装升级新版本后首次打开软件，通过对比本地 `lastSeenVersion` 自动弹出简洁的一页卡片，展示当前版本号与核心新增/改进；关闭后立即记住不再重复打扰，也可随时在「设置 → 版本与软件更新 → 更新亮点」中重看。

### 🏗️ P2 工程架构重构与稳定性提升
- **单一真相源（移除前端 Mock 假状态）**：彻底移除早期 Phase 2 遗留的 `musicService` 演示曲库与 `tickDemo` 250ms 定时器，所有播放状态 100% 由 Rust 音频引擎驱动。
- **强类型错误架构（`AppError`）**：Rust 后端引入 `thiserror` 强类型错误枚举（`network` / `authExpired` / `trackUnavailable` / `audio` / `io` / `invalidInput` / `internal`），前端新增统一 `parseAppError` 解析与 Toast 反馈，清理各页面静默吞错 `catch`。
- **超大模块拆分 + 显式状态机**：拆分 3 个超千行 Rust 模块（`state/`、`netease/parser.rs`、`netease/listen_together/fsm.rs`），所有 Rust 源文件均保持 `< 1000` 行；为「一起听」抽离纯函数显式状态机（FSM）并补齐 Rust + Vitest 自动化单元测试；同步修复 Windows CI 严格 Clippy 告警。

---

### 🌐 English Summary — v1.3.0
- **Visual Theme & Local Static Wallpaper Workshop**: Added 5 themes (**Arctic Aurora**, **Vinyl Obsidian**, **Album Glow**, **Matte Slate**, and **Custom Static Wallpaper DIY**). Imported JPG/PNG/WebP wallpapers are resized to `≤ 1920px` and re-encoded in pure Rust (automatically stripping EXIF/GPS metadata), with 64×64 contrast-clamped dominant color extraction plus dim, blur, and manual accent controls.
- **Streaming Chunked Cache & Lossless FLAC / Hi-Res Quality**: Upgraded audio caching to 64 KB chunked streaming writes (eliminating memory spikes on large FLAC/Hi-Res files) with quality-keyed LRU caching and a 4-tier quality selector (`standard` / `exhigh` / `lossless` / `hires`) that gracefully falls back when unavailable.
- **Post-Update "What's New" Modal**: Automatically presents a concise changelog card on first launch after upgrading via local `lastSeenVersion` tracking (zero silent network traffic), reopenable anytime from Settings.
- **P2 Architecture Overhaul**: Removed legacy frontend mock tracks and the `tickDemo` timer (100% pure Rust single source of truth), introduced strongly-typed `thiserror` `AppError` across all Tauri commands with unified frontend `parseAppError` handling, split all 3 >1000-line Rust modules (including a pure-function Listen Together FSM with table-driven unit tests), and resolved Windows-only Clippy warnings.

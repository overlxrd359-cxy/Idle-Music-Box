## ✨ Idle Music Box v1.2.2 更新说明

本次更新聚焦 **工程安全底盘加固（MIT 协议、系统级会话加密、严格 CSP、真 LRU 并发安全缓存、零 `unsafe` 音频引擎、CI 自动化门禁）** 以及 **8 项一线播控、视觉与潜行体验精修**。

---

### 🛠️ 8 项播控、视觉与潜行体验精修
- **0 延迟丝滑音量 / Crossfade 调节**：彻底根治 Windows 调音量滑块延迟与回弹问题——Rust 端改为直接原子写入音量/过渡并移除全队列 `PlayerSnapshot` 克隆序列化，前端配合 0ms 乐观更新与 25ms 节流同步。
- **潜行模式双痛点修复**：
  - **单实例守护唤回潜行窗口**：接入 `tauri-plugin-single-instance`，潜行后台运行时再次点击桌面快捷方式不再多开新进程，而是直接将已有播放器窗口拉回前台。
  - **本局游戏主动唤醒豁免**：打游戏期间主动唤出窗口切歌/选歌时，Game Guard 尊重用户操作不再 3 秒强行踢回潜行，直至手动潜行或退出本局游戏后自动重新武装；同时将开关关闭后的后台线程改为 `Condvar` 彻底休眠零唤醒。
- **沉浸歌词播放页体验全面补齐**：
  - 移除播放时专辑封面的低频呼吸缩放，保持高清封面静止稳重展示。
  - 顶部栏全面支持 `data-tauri-drag-region` 长按拖拽移动窗口与双击最大化（macOS 同步对齐左上角红黄绿三键留白，Windows 融入极简 `— / □ / ×` 三键）。
  - 播控区补齐**播放模式、连播过渡（Crossfade）、竖向音量滑块与播放队列**，并统一梳理全局弹窗 `z-index` 层级（修复歌词页内打开队列/收藏歌单被遮挡的问题）。
- **3D Coverflow 交互打磨**：
  - 沉浸播放页开启 3D Coverflow 模式时，封面自动跟随切歌/连播/一起听远端切歌同步切换。
  - 改用原生 `{ passive: false }` 滚轮监听与节流，鼠标悬停在首页 3D Coverflow 区域滚动滚轮时彻底阻止外层页面跟着上下滚动。
- **背景极光律动改为可选开关（默认关闭）**：设置中心新增「极光随音乐节奏律动」开关，默认保持静谧柔和的极光微风漂移，按需开启鼓点律动。

### 🛡️ 工程安全与质量基建（P0 + P1）
- **MIT 开源协议**：补齐根目录 `LICENSE` 与 `Cargo.toml` / `package.json` 元数据。
- **系统级会话加密存储**：Windows 使用原生 DPAPI、macOS 使用 Keychain + AES-256-CBC Encrypt-then-MAC（自动无缝迁移老版本 `netease_session.json`，并支持 `0o600` 原子写盘回退）。
- **真 LRU 并发安全缓存**：命中缓存刷新 `mtime` 实现真正 LRU 淘汰，增加按 `track_id` 并发下载锁、唯一 `.part` 临时文件与淘汰互斥锁。
- **安全边界与零 `unsafe` 音频引擎**：收紧 `tauri.conf.json` 内容安全策略（CSP）；`updater` 改用 `Url::parse` 严格校验官方 Release 路径防 `..` 穿越；将 `cpal::Stream` 移入 `idle-audio-mixer` 专用线程持有，彻底移除 `AudioEngine` 的 `unsafe impl Send/Sync`。
- **CI 护栏与自动化测试**：新增 `.github/workflows/ci.yml`（Rust `fmt` / `clippy -D warnings` / `test --locked` + 前端 `tsc` / Vitest / `build`）并接入发布前置门禁；新增可复现的 Stealth 内存/CPU 实测脚本（`scripts/bench-stealth.ps1` / `.sh`）。

---

### 🌐 English Summary — v1.2.2
- **8 UX & Playback Fixes**:
  - **0ms Responsive Volume & Crossfade**: Eliminated stale-snapshot race and full-queue IPC cloning; added optimistic UI + 25ms throttling.
  - **Stealth Ergonomics & Single Instance**: Added `tauri-plugin-single-instance` so re-launching the shortcut brings back the stealthed window; Game Guard now honors manual window wakes for the current game session and parks with zero wakeups via `Condvar` when disabled.
  - **Full Lyrics Stage Polish**: Removed album cover breathing scale, added full playback controls (play mode, crossfade, volume, queue), fixed global modal z-index layering, and added draggable top bar (`data-tauri-drag-region`) with macOS traffic-light clearance & Windows controls.
  - **3D Coverflow & Calm Aurora**: Coverflow now auto-tracks song changes in Lyrics Stage and uses native `{ passive: false }` wheel trapping on Home; audio-reactive aurora is now an opt-in Settings toggle (OFF by default).
- **Security & Engineering Foundations**: Added MIT `LICENSE`, OS-native session encryption (Windows DPAPI / macOS Keychain + AES-256-CBC-EtM with seamless migration), strict CSP, `Url::parse` updater allowlisting, true LRU concurrent-safe audio cache, zero-`unsafe` `AudioEngine`, GitHub Actions CI + release gates, Vitest + Rust unit tests, and reproducible Stealth benchmark scripts.

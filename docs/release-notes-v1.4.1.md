# Idle Music Box v1.4.1

> 补齐 QQ 音乐接入后的三大高频日常体验闭环：**微信扫码登录**、**完整 5-Tab 搜索（艺人/专辑）与歌手主页**，以及 **QQ 曲目统一右键菜单与 72h 会话临期/过期优雅护栏**。零新增第三方依赖，潜行内存与 0% GPU 占用完全保持不变。

---

## 更新亮点（简体中文）

### 1. QQ 音乐接入微信扫码登录（QQ / 微信双入口）
- 新增纯 Rust 微信开放平台 OAuth2 扫码模块（`src-tauri/src/qq/wx_login.rs`）：由后端直接抓取二维码并转为 Data URL 返回前端（零 CSP 额外放宽），通过 4 秒有界长轮询对接 `lp.open.weixin.qq.com/connect/l/qrconnect` 并换取 QQ 音乐 `musickey`（`tmeLoginType = 1`）。
- 扩展 `QqPersistedSession` 持久化 `login_type` 与 `wx_openid`（通过 `#[serde(default)]` 无缝向后兼容 `v1.4.0` 已有 `qq_session.enc`），统一歌单、专辑与 `CgiGetVkey` 的双登录方式鉴权头。
- 「双平台账号中心」的 QQ 音乐 Tab 新增 **`手机 QQ 扫码 | 微信扫码`** 切换胶囊，并改用序列式轮询与代际取消令牌，消除快速切换扫码方式时的并发竞态与跳回已登录卡片问题。

### 2. QQ 完整 5-Tab 搜索（艺人 / 专辑）+ 纯 Rust QQ 歌手主页
- 新增 `src-tauri/src/qq/artists.rs`，并发扩展 `qq_search_all` 覆盖单曲（`0`）、艺人（`1`）、专辑（`2`）与歌单（`3`），并新增三合一批量接口 `qq_artist_detail` 拉取歌手详情、热门单曲与专辑列表。
- `QqTrack` 与共享 `TrackItem` 补齐结构化 `singers`（含 `singerMid`），`ArtistLinks` 与 `ArtistDetailView` 全面打通 QQ 歌手跳转——搜索页、歌单页、专辑页、收藏专辑、底栏播放条与全屏歌词舞台中的 QQ 歌手名均可点击直达歌手主页。
- `SearchView` 与顶栏搜索提示在 QQ 模式下开放全部 5 个标签（综合 / 单曲 / 艺人 / 专辑 / 歌单），与网易云体验对称一致。

### 3. QQ 曲目统一右键菜单 + `musickey` 临期/过期优雅护栏
- `TrackContextMenu` 升级为双平台判别联合类型，搜索页、歌单页、专辑页、歌手主页与 QQ 音乐库红心速览全面支持右键「立即播放 / 下一首播放 / 加入队尾 / 前往艺人 / 前往专辑」。
- 新增纯本地零网络会话健康评估模块（`src/lib/qqSession.ts`）：当 `musickey` 剩余 `< 6 小时` 或已过期时，跳过无效网络请求，在顶栏、QQ 首页、音乐库与专辑页给出醒目状态提示与一键重新扫码入口，且同一次会话最多 Toast 提醒一次不打扰。

### 工程与测试
- 全仓自动化单元测试扩充至 **98 项**（**66 项 Rust** + **32 项 Vitest**），新增微信扫码解析、旧版会话兼容、微信 Cookie/Comm 组装、QQ 艺人/专辑搜索与歌手主页解析及会话过期护栏防重测例。
- 同步修复跨平台 CI 细节：消除 Windows 条件编译 Clippy 警告、新增 `.gitattributes` 锁定跨平台 LF 换行符，并将 `release.yml` 发版前检拆分为独立步骤防止 Windows PowerShell 多行吞错。

---

## Highlights (English)

- **WeChat QR Login for QQ Music**: Added zero-dependency pure-Rust WeChat Open Platform OAuth2 QR login (`src-tauri/src/qq/wx_login.rs`) alongside mobile QQ QR login with a `QQ | WeChat` switcher in the dual-platform Account Center, preserving full backward compatibility with `v1.4.0` encrypted sessions.
- **Full 5-Tab QQ Search & Native QQ Artist Pages**: Expanded `qq_search_all` to search Songs, Artists, Albums, and Playlists in parallel and added batched `qq_artist_detail` (`src-tauri/src/qq/artists.rs`). Structured `singers` make QQ artist names clickable across Search, Playlists, Albums, PlayerBar, and Lyrics Stage.
- **Unified QQ Track Context Menu & Local Session Expiry Guard**: Extended `TrackContextMenu` to support QQ tracks across all views and added zero-network local `musickey` expiry detection (`src/lib/qqSession.ts`) with non-intrusive expiring-soon / expired prompts and one-click re-scan recovery.
- **Verification**: Expanded automated test coverage to **98 tests** (**66 Rust** + **32 Vitest**), plus cross-platform Windows Clippy/CRLF CI hardening.

---

## 升级方式 / Upgrade Guide

- **覆盖安装即可无损保留**当前登录会话、歌单缓存、主题壁纸与快捷键配置（升级前请先从系统托盘退出正在运行的旧版本）。
- **macOS**：下载 `Idle.Music.Box_1.4.1_universal.dmg` 拖入「应用程序」覆盖即可。
- **Windows**：下载 `Idle.Music.Box_1.4.1_x64-setup.exe` 或 `.msi` 直接覆盖安装。

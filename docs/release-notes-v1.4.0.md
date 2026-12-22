## ✨ Idle Music Box v1.4.0 更新说明

本次为重要功能大版本更新：Idle Music Box 正式从单平台升级为**纯 Rust 多源桌面音乐盒（本地 + 网易云音乐 + QQ 音乐）**，同时完成底层共享存储、多源缓存与在线播放编排解耦，保持**零新增第三方依赖**与潜行 **~10–15 MB / 0% GPU** 轻量化基线。

---

### 🎵 纯 Rust QQ 音乐协议引擎（零新增依赖）
- **纯 Rust 签名与协议栈**：新增 `src-tauri/src/qq/{sign,models,parser,client}.rs`，以零外部依赖纯 Rust 实现 RFC 3174 SHA-1、`zzc_sign` 与 `hash33`（覆盖 `sha1_matches_rfc3174_test_vectors`、`zzc_sign_produces_expected_prefix_and_stable_vector`、`hash33_matches_ptqrtoken_and_gtk_seeds` 单测）。
- **手机 QQ 扫码登录**：打通 `ptqrshow` → `ptqrlogin` → `check_sig` → OAuth2 `authorize` → `QQConnectLogin.LoginServer.QQLogin` 全链路，独立加密落盘至 `qq_session.enc`（Windows 静默 DPAPI / macOS `0o600` 本机主密钥 AES-256-CBC-EtM，零系统弹窗），清晰展示 72 小时会话有效期。
- **搜索、歌单、专辑、双语歌词与合规直链**：支持 `DoSearchForQQMusicDesktop`（单曲与歌单）、`fcg_get_profile_homepage.fcg` + `PlaylistBaseRead.GetPlaylistByUin` + `fcg_get_profile_order_asset.fcg`（个人我喜欢、自建/收藏歌单与收藏专辑）、`uniform_get_Dissinfo`（歌单详情）、`GetAlbumDetail` + `GetAlbumSongList`（专辑详情与曲目）、`GetPlayLyricInfo`（原词+翻译双语歌词）与 `CgiGetVkey`（仅请求账号合法授权的未加密 `F000` FLAC / `M800` 320k / `M500` 128k 音频流并逐级回退，绝不破解私有 DRM）。

### 🧩 全局音乐源视角切换与跨平台混合队列
- **全局 `activeProvider` 视角切换**：顶栏新增「网易云 / QQ」轻量切换胶囊，启动时按登录态智能默认（只登 QQ 自动进 QQ 视角），切换时仅切换当前浏览平台而不打断播放；双平台账号中心（`QrLoginModal`）支持独立登录/退出及一键设为当前使用平台。
- **全站原生适配（零跨平台催登干扰）**：新增专属 `QqHomeView`、`QqLibraryView` 并升级 `ExploreView`、`AlbumsView`、`AlbumDetailView`、`SearchView`、`PlaylistDetailView`——QQ 模式下首页、发现歌单广场、收藏专辑与专辑详情、音乐库（含「我喜欢」曲目速览、歌单与收藏专辑）、搜索页全部原汁原味展示 QQ 音乐，双平台 4 大主导航完全对称。
- **三源同队混排与双语歌词**：本地音频、网易云曲目、QQ 音乐曲目可自由混排在同一 Rust 队列无缝 Crossfade，`PlayerBar` 与 `QueueDrawer` 展示来源微标（`本地` / `网易` / `QQ`）；`useUnifiedPlayback` 自动按当前曲目来源拉取对应平台双语歌词；`src-tauri/tauri.conf.json` 按最小白名单补充 QQ 封面/头像 HTTPS 图片域。

### 🏗️ 底层共享存储与多源播放编排解耦
- **抽离通用存储模块**：新增 `src-tauri/src/storage/{fs,session,audio_cache}.rs`，统一全仓原子私有写盘（`write_atomic_private`）、多命名空间加密会话存储（`netease_session.enc` / `qq_session.enc` 隔离）与共享 500 MB 跨源流式 LRU 磁盘缓存（`ncm_*` 与 `qq_*` 命名空间隔离，含 HTML/JSON 错误页嗅探与路径穿越过滤）。
- **强类型 `TrackSource` 与无损兼容**：`src-tauri/src/state/types.rs` 引入 `TrackSource::{Local, Netease, Qq}`，旧版 `v1.3.x` 持久化队列 JSON 自动无损迁移（单测 `legacy_v13_persisted_track_migrates_source_cleanly`）。
- **拆分在线编排与收拢广播样板**：拆出 `src-tauri/src/state/online.rs` 统一多源异步解析、预载与连续失败熔断；收拢 `src-tauri/src/lib.rs` 中重复的一起听本地广播逻辑；自动化测试扩充至 **90 项（61 Rust + 29 Vitest）**。

---

### 🌐 English Summary — v1.4.0
- **Pure-Rust QQ Music Provider (Zero New Dependencies)**: Added `src-tauri/src/qq/*` implementing pure-Rust SHA-1 + `zzc_sign` + `hash33`, mobile QQ QR OAuth login (`QQConnectLogin.LoginServer.QQLogin`, stored independently in encrypted `qq_session.enc`), song/playlist search, user "Liked" & created playlists, bilingual lyrics, and authorized unencrypted audio streaming (`F000`/`M800`/`M500` quality fallback via `CgiGetVkey`, strictly zero DRM cracking).
- **Unified Multi-Source Workspace & Hybrid Queue**: Added topbar global `NetEase / QQ` active-source switching (`activeProvider`) with dedicated `QqHomeView`, `QqLibraryView`, and category-aware `ExploreView` / `SearchView` / `PlaylistDetailView` so QQ users never see stray NetEase login prompts; upgraded `QrLoginModal` into a dual-platform account switcher; enabled seamless mixed queues (Local + NetEase + QQ) with crossfade, `SourceBadge` tags, automatic per-source bilingual lyrics, and strictly scoped HTTPS image CSP allowlists.
- **Shared Storage & Multi-Source State Decoupling**: Extracted `src-tauri/src/storage/{fs,session,audio_cache}.rs` for isolated multi-provider encrypted sessions and namespaced 500 MB streaming LRU caching; introduced typed `TrackSource` with lossless migration of legacy v1.3.x persisted queues; extracted `src-tauri/src/state/online.rs` and expanded automated coverage to **90 tests (61 Rust + 29 Vitest)**.

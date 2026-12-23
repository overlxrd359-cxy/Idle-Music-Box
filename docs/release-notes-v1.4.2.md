# Idle Music Box v1.4.2

> 补齐 QQ 音乐三期核心体验：**官方巅峰排行榜**、**红心「我喜欢」云端双向同步**，以及 **QQ 曲目收藏到自建歌单与 `AddToPlaylistModal` 双平台适配**。零新增第三方依赖，潜行内存（~10–15 MB）与 0% GPU 占用保持不变。

---

## 更新亮点（简体中文）

### 1. QQ 官方巅峰排行榜（发现页专区 + 榜单详情）
- 新增纯 Rust 榜单模块（`src-tauri/src/qq/toplists.rs`）与命令 `qq_toplists`、`qq_toplist_detail`，直连 `musicToplist.ToplistInfoServer` 获取飙升榜、热歌榜、新歌榜等官方巅峰榜。
- 「发现」页（`ExploreView`）在 QQ 模式下顶部新增官方巅峰榜横排卡片区，支持悬浮一键整榜播放，点击进入全新榜单详情页（`QqToplistDetailView`），展示 Top 3 高亮排位、榜单说明、榜内搜索筛选及完整播控/收藏/右键菜单，未登录亦可自由浏览。

### 2. QQ 红心「我喜欢」云端双向同步
- 新增纯 Rust 写操作模块（`src-tauri/src/qq/mutations.rs`）与命令 `qq_like_track`、`qq_playlist_add_track`，通过 `music.musicasset.PlaylistDetailWrite`（`AddSonglist` / `DelSonglist`）真实同步到用户 QQ 音乐账号「我喜欢」（`dirId = 201`），同时兼容手机 QQ 与微信登录会话。
- 全站打通底栏 `PlayerBar`、全屏 `LyricsStageModal`、搜索/歌单/专辑/歌手/榜单页与 `TrackContextMenu` 的 QQ 红心按钮，支持 0ms 乐观更新、单曲并发防重入锁、写失败自动回滚与过期鉴权显式引导（绝不自动重试写接口）。

### 3. QQ 曲目「收藏到歌单」与 `AddToPlaylistModal` 双平台适配
- `QqPlaylist` 补齐 `dirId` 与 `isUserCreated` 字段，严格过滤仅允许向本人自建歌单与「我喜欢」写入。
- 重构 `AddToPlaylistModal` 为真正双平台弹窗：按曲目来源自动分流至网易云自建歌单或 QQ 自建歌单/我喜欢，并彻底修复播放 QQ 曲目点「+」误提示「本地音频文件暂不支持收藏到网易云在线歌单」的文案缺陷。

### 工程与测试
- 全仓自动化单元测试扩充至 **103 项**（**69 项 Rust** + **34 项 Vitest**），新增官方榜单解析、QQ 写接口响应码分类、红心乐观更新/并发去重/失败回滚与歌单加歌测试用例。

---

## Highlights (English)

- **Official QQ Music Toplists**: Added pure-Rust `qq/toplists.rs` (`GetAll` / `GetDetail`), a featured official charts row inside QQ Explore, and a dedicated `QqToplistDetailView` with one-click chart playback, in-chart search, and Top 3 rank highlights—accessible even while logged out.
- **Cloud Red-Heart Sync for QQ Music**: Added `qq/mutations.rs` (`PlaylistDetailWrite.AddSonglist` / `DelSonglist`) supporting both QQ and WeChat sessions, wired across PlayerBar, Lyrics Stage, Search, Playlists, Albums, Artists, Toplists, and Context Menu with 0ms optimistic updates, per-track concurrency guards, and automatic rollback on failure.
- **Dual-Platform Add-to-Playlist Modal**: Added `dirId` and `isUserCreated` to `QqPlaylist` and upgraded `AddToPlaylistModal` to route NetEase and QQ tracks to their respective writable playlists (fixing the mislabeled local-file message when adding QQ tracks).
- **Verification**: Expanded automated test coverage to **103 tests** (**69 Rust** + **34 Vitest**), zero new dependencies.

---

## 升级方式 / Upgrade Guide

- **覆盖安装即可无损保留**当前登录会话、歌单缓存、主题壁纸与快捷键配置（升级前请先从系统托盘退出正在运行的旧版本）。
- **macOS**：下载 `Idle.Music.Box_1.4.2_universal.dmg` 拖入「应用程序」覆盖即可。
- **Windows**：下载 `Idle.Music.Box_1.4.2_x64-setup.exe` 或 `.msi` 直接覆盖安装。

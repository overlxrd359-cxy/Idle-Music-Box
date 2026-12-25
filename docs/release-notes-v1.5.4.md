# Idle Music Box v1.5.4 — QQ 每日 30 首推荐 & 收藏他人歌单与专辑

`v1.5.4` 补齐 QQ 音乐发现推荐与个人曲库管理的最后两块高频能力，零新增第三方依赖，潜行模式依然维持 **~10–15 MB 内存与 0% GPU**。

## ✨ 更新亮点

### 1. 纯 Rust 接入 QQ 音乐「每日 30 首」个性化推荐
- 新增独立解析模块 [daily.rs](src-tauri/src/qq/daily.rs)，在已登录 QQ / 微信会话下按需拉取 `music.recommend.RecommendFeed.get_recommend_feed` 并定位当日「每日 30 首」动态歌单，复用既有歌单解析返回 30 首个性化曲目（未登录绝不发静默请求）。
- **QQ 首页 Hero 卡片 & 每日推荐页对称打通**：`QqHomeView` 右侧 Hero 卡片升级为「每日 30 首（QQ DAILY 30）」，支持一键畅听或进入 `DailyTracksView` 浏览完整 30 首（支持红心收藏、加入歌单、插播/加队列、右键菜单与手动刷新）；切换「网易云 / QQ」工作区时 `daily` 作为共享路由平滑保留。

### 2. 云端收藏 / 取消收藏他人 QQ 歌单与专辑
- 后端 [mutations.rs](src-tauri/src/qq/mutations.rs) 新增 `fav_playlist`（`PlaylistFavWrite`：`FavPlaylist` / `CancelFavPlaylist`）与 `fav_album`（`AlbumFavWrite`：`FavAlbum` / `CancelFavAlbum`），严格校验返回码与失败列表为空，并在 `lib.rs` 注册 `qq_fav_playlist` / `qq_fav_album`。
- 在 `PlaylistDetailView` 查看他人 QQ 歌单以及在 `AlbumDetailView` 查看 QQ 专辑时，「播放全部」旁新增「收藏 / 已收藏」按钮：具备 0ms 乐观更新、按目标 ID/MID 并发防重锁、失败自动回滚与鉴权过期识别，实时同步至 QQ 音乐库与手机 QQ 音乐。

## 🧪 质量与安全校验

- 新增 Rust `qq::daily::tests`（2 项）与 `qq::mutations::tests::fav_write_response_checker` 单测，前端新增 `useQqStore.test.ts`（每日 30 首加载/缓存/登出清理、收藏歌单与专辑乐观更新/防重/回滚）与 `useAppStore.test.ts` 共享 `daily` 路由单测。
- 全仓自动化单测增至 **135 项**（78 Rust + 57 Vitest），零新增 Cargo / npm 依赖。

## 📦 下载与无损升级

- **Windows**：下载 `Idle.Music.Box_1.5.4_x64-setup.exe` 或 `.msi` 直接覆盖安装。
- **macOS**：下载 `Idle.Music.Box_1.5.4_universal.dmg` 拖入「应用程序」替换即可；老版本网易云/QQ 登录态、歌单缓存与主题配置 100% 保留。

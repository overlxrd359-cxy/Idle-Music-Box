# Idle Music Box v1.5.3 — 小uu 独立常驻与滚轮调音 & QQ 自建歌单移出单曲

`v1.5.3` 是聚焦日常听歌交互闭环的轻量补丁，包含 2 项实用升级，零新增第三方依赖，潜行模式依然维持 **~10–15 MB 内存与 0% GPU**。

## ✨ 更新亮点

### 1. 「小uu」音乐桌宠独立常驻开关 + 滚轮调音量 / 一键红心
- **全年常驻独立开关**：在 Rust `AppSettings`（`petEnabled`，默认 `true`，完全兼容旧版 `settings.json`）与设置页「视觉与壁纸工坊」中将小uu 从圣诞限定装扮彻底解耦——即使过了 1 月 3 日圣诞季或关闭圣诞装扮，小uu 依然可以常驻陪伴，也可随时独立关闭（关闭即卸载，潜行依然 0 MB / 0% GPU）。
- **应季/日常台词自动区分**：非圣诞模式下单击摸头与转圈彩蛋自动使用全年通用暖心台词。
- **滚轮微调音量 & 胶囊一键红心**：悬停小uu 滚动鼠标滚轮以 `5%` 步长顺滑调节 Rust 音频音量（自动阻止背景页面滚动并弹出实时音量百分比气泡）；双击/右键播控胶囊新增一键「喜欢 / 取消喜欢当前曲目」按钮（无缝支持网易云、QQ 音乐与本地曲目）。

### 2. 本人自建 QQ 音乐歌单「从歌单移出」UI 与 IPC 闭环
- 后端新增薄 Command `qq_playlist_remove_track` 复用已实测通过的 `DelSonglist` 写接口，前端 `useQqStore.removeTrackFromQqPlaylist` 内置按 `(dirId, songId)` 的防并发去重锁与鉴权过期检测。
- 在 `PlaylistDetailView` 浏览本人自建 QQ 歌单时，曲目行悬浮操作区与 `TrackContextMenu` 右键菜单同步提供「从当前歌单移出」入口（他人歌单与公开榜单不展示）；移出成功后即时更新页面曲目列表与歌单曲目数，若目标为「我喜欢」（`dirId=201`）同步更新全站红心状态。

## 🧪 质量与安全校验

- 新增/扩充 Rust `AppSettings` 旧配置默认 `pet_enabled` 反序列化校验（[game_guard/mod.rs](src-tauri/src/game_guard/mod.rs)）、前端 `petEnabled` 归一化（[settingsHydration.test.ts](src/lib/settingsHydration.test.ts)）、小uu 滚轮音量钳制与日常/节日台词单测（[petPosition.test.ts](src/lib/petPosition.test.ts)），以及 `removeTrackFromQqPlaylist` 并发去重/红心同步/鉴权过期单测（[useQqStore.test.ts](src/stores/useQqStore.test.ts)）。
- 全仓自动化单测增至 **129 项**（75 Rust + 54 Vitest），零新增 Cargo / npm 依赖。

## 📦 下载与无损升级

- **Windows**：下载 `Idle.Music.Box_1.5.3_x64-setup.exe` 或 `.msi` 直接覆盖安装。
- **macOS**：下载 `Idle.Music.Box_1.5.3_universal.dmg` 拖入「应用程序」替换即可；老版本网易云/QQ 登录态、歌单缓存与主题配置 100% 保留。

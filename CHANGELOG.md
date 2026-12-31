# Changelog

Idle Music Box 遵循 [Semantic Versioning (SemVer)](https://semver.org/)，版本升级策略与规划规范见 [`docs/engineering/workflow.md`](docs/engineering/workflow.md)。

## [v1.7.1] - 2026-12-31

- 完整说明：[`docs/release-notes-v1.7.1.md`](docs/release-notes-v1.7.1.md)
- 核心变化：**电影级实景主题升级、可自定义通透毛玻璃与 Pointer Capture 磁吸滑块小版本**——将「海盐晴空」「流体唱片」「极光夜空」与设置页 4 张主题预览卡全面接入轻量 WebP 实景原画（三张合计仅 171.8 KB）并保留实时 WebGL2 阳光碎浪、封面取色液态丝绸与极光流星；顶栏、底部悬浮岛与右侧播放队列抽屉升级为穿层通透毛玻璃，新增「设置 → 外观与舞台 → 毛玻璃透明度」（`15%–95%` 实时调节 + 微型三件套实时预览 + Rust 落盘持久化）；重写 `PrecisionSlider` 为原生 Pointer Capture + 3% 磁吸刻度交互，零新增依赖，全仓 156 项自动化单测（89 Rust + 67 Vitest）全绿，潜行依然维持 ~10–15 MB 与 0% GPU。

## [v1.7.0] - 2026-12-30

- 完整说明：[`docs/release-notes-v1.7.0.md`](docs/release-notes-v1.7.0.md)
- 更新说明图：[`docs/promo-v1.7.0.png`](docs/promo-v1.7.0.png)
- 核心变化：**去 AI 味视觉交互重构、两大电影级活体主题重做、封面零跨域真取色与播放一致性加固大版本**——全面落地 `ui-guidelines.md` 与全套自研交互原语（`NordicSwitch` / `NordicSelect` / `SegmentedControl` / `PrecisionSlider` / `WaveformSeekbar` / `PlayingEqualizer` / `StyleWireframes`），升级 2 栏 5 Tab 可视化设置工作台并收紧悬浮岛比例；彻底重做「霓虹雨窗」（真实东京塔雨夜 WebP + Mipmap 物理球冠折射雨滴与完整重力滑落轨迹 + 无抖动灯光律动）与「海盐晴空」（新海诚立体积云 + 碎金海面 + 冰瓷白浅色），并将设置页 5 张主题统一升级为微型实景预览卡；新增 Rust 白名单封面取色与极简白/黑/灰封面识别算法，修复音量拖拽卡顿与 30Hz 无效全局重渲染、连播过渡（含 `0.0s`）重启回退，以及 Rust 播放代际校验防曲目/音频串台，全仓自动化单测增至 156 项（89 Rust + 67 Vitest），潜行依然维持 ~10–15 MB 与 0% GPU。

## [v1.6.0] - 2026-12-29

- 完整说明：[`docs/release-notes-v1.6.0.md`](docs/release-notes-v1.6.0.md)
- 更新说明图：[`docs/promo-v1.6.0.png`](docs/promo-v1.6.0.png)
- 核心变化：**五大 WebGL2 活体主题（含首款高质感浅色模式）、多样式播放器与桌面级顺手交互大版本**——将全部 4 套动态预设拉齐至极光同级 WebGL2 + Canvas2D 活体引擎并接入主题专属玻璃换肤与统一三档画质/低频律动：新增「绯樱暮色」（晚霞云海 + 双层远山 + 3D 樱瓣 + 暖玫瑰玻璃）、「流体唱片」（32×32 封面真取色驱动 Domain-Warped FBM 液态丝绸）与「晨雾晴空」（日光云海 + 丁达尔光束 + 全站 Apple 级瓷白浅色模式，全屏歌词与浅银黑胶同步适配）；上线 3 套底栏形态（经典全宽 / 悬浮灵动岛 / 黑胶紧凑条）× 4 套全屏沉浸舞台（流体画报 / 拟真黑胶唱机含落针抬针 / 大字专注自动隐控件 / 3D 队列）；新增 `Cmd/Ctrl+K` 全局快捷指令面板、Rust 驱动队列拖拽排序/一键置顶下一首/队内搜索、`L/Q/M/↑↓` 快捷键与微光骨架屏，全仓自动化单测扩充至 141 项（79 Rust + 62 Vitest），潜行依然维持 ~10–15 MB 与 0% GPU。

## [v1.5.4] - 2026-12-25

- 完整说明：[`docs/release-notes-v1.5.4.md`](docs/release-notes-v1.5.4.md)
- 核心变化：纯 Rust 新增 QQ 音乐「每日 30 首」个性化推荐（`qq/daily.rs` + QQ 首页 Hero 卡片 + 共享 `DailyTracksView` 详情页与刷新/播控闭环）；新增云端收藏 / 取消收藏他人 QQ 歌单与专辑（`PlaylistFavWrite` / `AlbumFavWrite`，详情页一键操作 + 0ms 乐观更新 + 并发防重 + 失败回滚），全仓自动化单测扩充至 135 项（78 Rust + 57 Vitest）。

## [v1.5.3] - 2026-12-25

- 完整说明：[`docs/release-notes-v1.5.3.md`](docs/release-notes-v1.5.3.md)
- 核心变化：将「小uu」音乐桌宠从圣诞装扮解耦为全年默认常驻独立开关（`petEnabled`，设置页随时独立开关、非圣诞自动切日常台词），新增悬停滚轮微调音量（不误滚页面）与双击/右键胶囊一键红心收藏；新增本人自建 QQ 音乐歌单「从歌单移出」行操作与右键菜单闭环（复用后端 `DelSonglist`，内置防并发去重锁与红心同步），全仓自动化单测扩充至 129 项（75 Rust + 54 Vitest）。

## [v1.5.2] - 2026-12-23

- 完整说明：[`docs/release-notes-v1.5.2.md`](docs/release-notes-v1.5.2.md)
- 核心变化：优化「小uu」桌宠对话框与快捷播控胶囊的智能视口避让（拖到偏上位置时优先自动移至右侧，右上改左侧、窄窗退下方，解决被顶栏遮挡与贴边窄条/胶囊溢出问题）；升级网易云与 QQ 双平台音乐库「我喜欢的音乐」Hero 卡片（模糊封面环境光底纹、3 层扇形封面叠层、单首红心真歌词摘录与「换一句」切换、以及新增一键「随机播放」按钮），全仓自动化单测扩充至 126 项（75 Rust + 51 Vitest）。

## [v1.5.1] - 2026-12-23

- 完整说明：[`docs/release-notes-v1.5.1.md`](docs/release-notes-v1.5.1.md)
- 核心变化：顶栏彩灯全面焕新为通透高级的**北欧冰晶钻石垂坠灯串**（客户端与官网同步）、圣诞模式双平台首页欢迎语升级为**双行电影感鎏金艺术字 `Merry Christmas`**、移除底栏姜饼人并上线界面内可自由拖动/位置记忆/待机摇摆打盹/单击摸头/双击快捷播控与一键潜行的**「小uu」音乐桌宠**（潜行零开销），全仓自动化单测扩充至 118 项（75 Rust + 43 Vitest）。

## [v1.5.0] - 2026-12-23

- 完整说明：[`docs/release-notes-v1.5.0.md`](docs/release-notes-v1.5.0.md)
- 更新说明图：[`docs/promo-v1.5.0.png`](docs/promo-v1.5.0.png)
- 核心变化：**圣诞极光限定特别版（Nordic Aurora Christmas）**——零新增依赖打造顶栏北欧极光彩灯串、两层景深飘雪 Canvas（≤54 粒子、支持全屏歌词慢雪、失焦/极简 0fps 冻结、潜行零开销）、底栏磨砂积雪与可点击迷你圣诞树星屑祝福彩蛋、雪人/姜饼人挂饰、封面圣诞帽、首页双平台冬青铃铛角标，以及顶栏快捷 🎄 开关与离线持久化应季预设（12.20–1.3 自动点亮 / 常驻开启 / 关闭 + 独立雪花开关），全仓自动化单测扩充至 114 项（75 Rust + 39 Vitest）。

## [v1.4.4] - 2026-12-23

- 完整说明：[`docs/release-notes-v1.4.4.md`](docs/release-notes-v1.4.4.md)
- 核心变化：`prev_track` 抽离纯函数 `compute_prev_action` 并补齐单测、`PlayerSnapshot` 引入锁内严格单调 `revision` 序号杜绝前后端异步快照竞态覆盖并清理无消费者 `usePlayerStore.error` 死字段、双语 README 工程口径全面校准、统一 Windows/macOS `bench-stealth` 累计 CPU 时间与内存测量方法论，全仓自动化单测扩充至 109 项（74 Rust + 35 Vitest）。

## [v1.4.3] - 2026-12-23

- 完整说明：[`docs/release-notes-v1.4.3.md`](docs/release-notes-v1.4.3.md)
- 核心变化：一起听全生命周期移交具名枚举 FSM（`Idle | Active` 杜绝非法状态、跨代际循环保护与 `lib.rs` 广播样板收拢）、加固音频与存储健壮性（移除 `prev_frame` 死字段、`AudioEngine::send` 通道告警、Windows 备份回滚式安全替换 `replace_file_safely`、敏感会话数据目录显式校验）、本地加密会话升级至标准 RFC 2104 HMAC-SHA256（`IMB_FK_V2`，100% 向后兼容 `IMB_FK_V1`），全仓自动化单测扩充至 107 项（73 Rust + 34 Vitest）。

## [v1.4.2] - 2026-12-23

- 完整说明：[`docs/release-notes-v1.4.2.md`](docs/release-notes-v1.4.2.md)
- 核心变化：新增 QQ 官方巅峰排行榜（发现页榜单专区 + 独立榜单详情页）、全站打通 QQ 红心「我喜欢」云端双向同步（兼容 QQ/微信登录，0ms 乐观更新 + 防并发 + 失败回滚）、重构 `AddToPlaylistModal` 适配双平台自建歌单写入，全仓自动化单测扩充至 103 项（69 Rust + 34 Vitest）。

## [v1.4.1] - 2026-12-23

- 完整说明：[`docs/release-notes-v1.4.1.md`](docs/release-notes-v1.4.1.md)
- 核心变化：QQ 音乐接入纯 Rust 微信扫码登录（与手机 QQ 扫码双入口自由切换，加密落盘且兼容 `v1.4.0` 会话）、QQ 完整 5-Tab 搜索（补齐艺人/专辑）与纯 Rust QQ 歌手主页（全站歌手名可点击直达）、QQ 曲目统一右键菜单与纯本地零联网 `musickey` 临期/过期优雅护栏，全仓自动化单测扩充至 98 项（66 Rust + 32 Vitest）。

## [v1.4.0] - 2026-12-22

- 完整说明：[`docs/release-notes-v1.4.0.md`](docs/release-notes-v1.4.0.md)
- 更新说明图：[`docs/promo-v1.4.0.png`](docs/promo-v1.4.0.png)
- 核心变化：零新增依赖纯 Rust 接入 QQ 音乐（`zzc` 签名、手机 QQ 扫码登录、单曲/歌单搜索、我喜欢/个人歌单、双语歌词、授权未加密音频流 FLAC/HQ/STD 逐级回退）、双平台账号中心与本地/网易云/QQ 三源混合队列（带来源微标与自动双语歌词）、抽离共享 `storage/{fs,session,audio_cache}` 与 `state/online.rs` 多源编排解耦（强类型 `TrackSource` 无损兼容旧版队列）。

## [v1.3.5] - 2026-12-21

- 完整说明：[`docs/release-notes-v1.3.5.md`](docs/release-notes-v1.3.5.md)
- 核心变化：壁纸导入新增 `fs::canonicalize` 与图片扩展名白名单校验、Windows DPAPI 封装抽纯函数实现跨平台单测并补全 Win32 `// SAFETY:` 注释、听歌打卡（Scrobble）升级为 10 秒冷却有限重试状态机（最多重试 1 次）、Game Guard 潜行态升级为 Condvar 零唤醒且 0ms 响应退出。

## [v1.3.4] - 2026-12-21

- 完整说明：[`docs/release-notes-v1.3.4.md`](docs/release-notes-v1.3.4.md)
- 核心变化：根治 macOS 钥匙串反复弹窗（移除 `keyring`，改为 `0o600` 仅当前用户可读 `OsRng` 随机主密钥 + AES-256-CBC-EtM 与内存缓存，Windows 保持静默 DPAPI）、修复音频非 EOF 解码异常/设备重连失败假播放/Crossfade 提前 EOF 串音及启动清扫残留 `.part` 文件、将超千行 `SettingsModal.tsx` 拆为 4 个子组件并抽离统一 `settingsHydration.ts`。

## [v1.3.3] - 2026-12-21

- 完整说明：[`docs/release-notes-v1.3.3.md`](docs/release-notes-v1.3.3.md)
- 核心变化：收敛前端 Store 层静默吞错（区分 `authExpired` 与局部失败并补齐 Vitest 单测）、消除歌词失败负缓存并接入全局 `ErrorBoundary`、整链移除无效自建备用地址死设置并补齐 README 架构图脚注、重写一起听 FSM 为 15 组真表驱动单测并补齐 `release.yml` Windows 双平台门禁。

## [v1.3.2] - 2026-12-21

- 完整说明：[`docs/release-notes-v1.3.2.md`](docs/release-notes-v1.3.2.md)
- 核心变化：接入 `tauri-plugin-log` 滚动日志后端与启动降级提醒（区分无会话与损坏会话、原子写 `settings.json`）、移除 `AppError` 子串分类改由源头构造强类型错误并补齐 `weapi` `code: 301`/风控校验、修复扫码登录 `[object Object]` 渲染并补强 `parseAppError` 缺 `detail` 兜底。

## [v1.3.1] - 2026-12-21

- 完整说明：[`docs/release-notes-v1.3.1.md`](docs/release-notes-v1.3.1.md)
- 核心变化：Windows SMTC / macOS 正在播放系统媒体集成、音频输出设备热切换与断连自动重连、本地音乐 ID3/Vorbis/MP4 标签与懒加载封面解析、自定义全局快捷键录制、潜行级睡眠定时器、私人 FM 自动续杯与垃圾桶反馈、协作式优雅退出 `ShutdownSignal`。

## [v1.3.0] - 2026-12-21

- 完整说明：[`docs/release-notes-v1.3.0.md`](docs/release-notes-v1.3.0.md)
- 核心变化：5 套内置视觉主题 + 本地静态壁纸 DIY 工坊（自动缩放并清除 EXIF）、64 KB 流式分块缓存 + 无损 FLAC / Hi-Res 音质切换、升级后首次启动「更新亮点弹窗」（`WhatsNewModal`）、P2 工程架构重构（移除前端假状态、引入强类型 `AppError`、拆分超大 Rust 模块、一起听显式状态机与单测）。

## [v1.2.2] - 2026-12-20

- 完整说明：[`docs/release-notes-v1.2.2.md`](docs/release-notes-v1.2.2.md)
- 核心变化：8 项一线播控与潜行体验精修（0ms 音量/Crossfade 调节、单实例唤回潜行窗口、本局游戏主动唤醒豁免、沉浸歌词页完整控件、3D Coverflow 同步与滚轮隔离、极光律动可选开关）；工程安全基建加固（MIT 协议、Windows DPAPI / macOS Keychain 会话加密、真 LRU 并发安全缓存、严格 CSP、零 `unsafe` 音频引擎、CI/Release 门禁与 Stealth 基准采样脚本）。

## [v1.2.1] - 2026-12-16

- 完整说明：[`docs/release-notes-v1.2.1.md`](docs/release-notes-v1.2.1.md)
- 核心变化：隐私优先的应用内版本更新检查器（可选启动检查，默认零静默外联）与官网无损覆盖升级指引。

## [v1.2.0] - 2026-12-16

- 完整说明：[`docs/release-notes-v1.2.0.md`](docs/release-notes-v1.2.0.md)
- 核心变化：无边框一体化顶栏（Windows 自绘极简三键 / macOS 原生 Overlay）、网易云「一起听」（纯 Rust `eapi`、潜行不断线）、播放队列与 IPC 轻量化拆分、断点续播持久化、全局 Toast 与无版权灰歌防风控熔断、歌单内筛选与歌词舞台打磨。

## [v1.0.0] - 2026-12-15

- 首个正式版本：纯 Rust 解码/双轨预加载/Crossfade 音频引擎、WebGL2 北极极光与 3D Coverflow、一键潜行与游戏守护模式、纯 Rust 网易云二维码登录与直连播控。

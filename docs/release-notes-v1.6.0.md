# Idle Music Box v1.6.0 — 五大 WebGL2 活体主题（含浅色模式）· 多样式播放器 · 桌面级顺手交互

`v1.6.0` 是面向亮窗视觉美学与日常桌面操控顺手度的 Minor 功能大版本。零新增第三方 Cargo / npm 依赖，将全部 4 套动态预设拉齐至与「极光夜空」同级的 **WebGL2 + Canvas2D 活体场景引擎**，并推出主题专属玻璃材质与首款旗舰浅色模式；所有视觉动效在窗口失焦、`balanced/lite` 与减弱动态下自动 **0fps 冻结**，潜行销毁 WebView 后依然维持 **~10–15 MB 内存与 0% GPU**。

## ✨ 更新亮点

### 1. 五大旗舰活体主题重塑 + 全站玻璃材质换肤 + 首款高质感浅色模式
- **全员 WebGL2 / Canvas2D 活体引擎 + 统一三档画质与低频律动**：全部 4 套动态主题统一接入「全效动效 / 静态画卷 / 极简省电」三档控制与可选「背景随音乐节奏律动」（默认关闭、失焦自动 0fps 冻结）：
  - **极光夜空（Aurora）**：旗舰 24 层 WebGL2 北极极光 + 远山剪影 + 5 种流星雨 + 冷青极夜玻璃；
  - **绯樱暮色（Sakura Twilight，[SakuraTwilightSky.tsx](src/components/visuals/SakuraTwilightSky.tsx)）**：电影级新海诚黄昏 WebGL2 Shader（暮紫→绯红→暖金晚霞云海 + 日落丁达尔光束 + 双层薄雾远山剪影）+ Canvas2D 3D 翻飞樱花瓣与暮色微尘 + 暖玫瑰红木磨砂玻璃；
  - **流体唱片（Fluid Album，[FluidAlbumSky.tsx](src/components/visuals/FluidAlbumSky.tsx) & [colorPalette.ts](src/lib/colorPalette.ts)）**：前端离屏 `32×32` Canvas 实时采样每首歌封面主/辅/高光三色（64 项 LRU + 无图/跨域安全回退，零额外外联），驱动 Apple Music 级双阶段 Domain-Warped FBM 液态丝绸 Shader 平滑换色 + 封面呼应玻璃描边；
  - **晨雾晴空（Morning Mist · 旗舰浅色主题，[MorningMistSky.tsx](src/components/visuals/MorningMistSky.tsx)）**：WebGL2 晴空天蓝→乳白日光云海 + 斜射丁达尔暖光束 + 漂浮日光微尘，全站 40 个页面同步切换至 **Apple 级瓷白磨砂玻璃与高对比深墨排版**（暗色摄影 Hero 卡与 Toast 自动保留纯白隔离层），全屏歌词舞台与黑胶唱机同步提供明亮日光浅银版；
  - **壁纸工坊 2.0**：本地静态壁纸自动缩放 ≤1920px、清除 EXIF 并联动全站主题强调色。

### 2. 多样式播放器（3 套底栏形态 × 4 套全屏沉浸舞台）
- **底部播放栏 3 套形态（[PlayerBar.tsx](src/components/PlayerBar.tsx)）**：持久化配置 `playerBarStyle`（兼容旧版 `settings.json`），支持在设置页、底栏切换按钮或 `Cmd/Ctrl+K` 一键切换：
  - **经典全宽栏（Classic）**：稳重铺底与顶边主题渐变进度条；
  - **悬浮灵动岛（Floating Pill）**：圆角悬浮磨砂岛，四周透出动态场景与柔和光晕描边；
  - **黑胶紧凑条（Vinyl Compact）**：左侧迷你旋转唱片封面 + 居中紧凑内嵌进度条与播控。
- **全屏沉浸播放舞台 4 套样式（[LyricsStageModal.tsx](src/components/LyricsStageModal.tsx) & [VinylTurntable.tsx](src/components/VinylTurntable.tsx)）**：
  - **流体画报（Editorial）**：大封面氛围光晕 + Apple Music 风格景深微模糊双语歌词；
  - **黑胶唱机（Vinyl Turntable）**：纯 CSS/SVG 旋转黑胶盘面 + 中心专辑标 + **播放落针 / 暂停抬针**动态金属唱针（浅色主题下自动切换浅银瓷白唱机底座）；
  - **大字专注（Lyric Focus）**：屏幕中央电影感超大双语歌词，鼠标静置 3.5 秒自动淡出上下工具栏；
  - **3D Coverflow 队列**：整合进统一样式选择器一键切换。

### 3. User-Friendly 桌面级顺手交互升级
- **`Cmd/Ctrl + K` 全局快捷指令面板（[CommandPaletteModal.tsx](src/components/CommandPaletteModal.tsx)）**：全键盘导航（`↑/↓/Enter/Esc`），输入歌名即刻直搜网易云/QQ，或一键切换 5 大主题（含浅色模式）、底栏/舞台样式、小uu 桌宠、潜行模式、睡眠定时器与常用页面；顶栏同步提供 `⌘K` / `Ctrl K` 入口。
- **播放队列搜索与顺序调整（[QueueDrawer.tsx](src/components/QueueDrawer.tsx) & [state/queue.rs](src-tauri/src/state/queue.rs)）**：新增 Rust Command `move_queue_item(from, to)` 同步维护 `current_index` 与 Deck B 预加载；队列抽屉支持**队内即时搜索过滤**、**拖拽排序**与每行**一键移至下一首**。
- **窗内快捷键补全 & Shimmer 骨架屏（[App.tsx](src/App.tsx) & [Skeletons.tsx](src/components/Skeletons.tsx)）**：新增 `L` 开关全屏歌词、`Q` 开关队列、`M` 静音、`↑/↓` 调音量（±5%）、`Cmd/Ctrl + ,` 打开设置（输入聚焦时自动屏蔽）；歌单/专辑/每日推荐加载态升级为轻量玻璃微光骨架屏。

## 🧪 质量与安全校验

- 新增 Rust `compute_moved_current_index` 队列重排全方向单测与 `AppSettings` 旧配置向后兼容断言（79 项 Rust 单测）；新增前端 `colorPalette.test.ts`（含浅色主题识别与主题色 Token）、`settingsHydration.test.ts` 与 `useAppStore.test.ts` 单测（62 项 Vitest 单测），全仓自动化单测增至 **141 项**。
- 零新增 Cargo / npm 依赖，保持零 `unsafe` 音频引擎、严格 CSP 与零静默外联红线。

## 📦 下载与无损升级

- **Windows**：下载 `Idle.Music.Box_1.6.0_x64-setup.exe` 或 `.msi` 直接覆盖安装。
- **macOS**：下载 `Idle.Music.Box_1.6.0_universal.dmg` 拖入「应用程序」替换即可；老版本网易云/QQ 登录态、歌单缓存、主题壁纸与快捷键配置 100% 保留。

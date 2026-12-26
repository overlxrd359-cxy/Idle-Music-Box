# Idle Music Box v1.6.0 — 视觉美学重塑 · 多样式播放器 · 桌面级顺手交互

`v1.6.0` 是面向亮窗视觉美学与日常桌面操控顺手度的 Minor 功能大版本。零新增第三方 Cargo / npm 依赖，所有视觉动效在窗口失焦、`visual-lite` 与减弱动态下自动 **0fps 冻结**，潜行销毁 WebView 后依然维持 **~10–15 MB 内存与 0% GPU**。

## ✨ 更新亮点

### 1. 五大主题全面重塑 + 真实封面动态取色与全站换肤
- **实时封面取色引擎（[colorPalette.ts](src/lib/colorPalette.ts)）**：每切一首歌在前端离屏 `32×32` Canvas 瞬时采样主/辅/高光三色（内置 64 项 LRU 缓存、对比度安全钳位与跨域无图确定性回退，零额外网络请求）。
- **全站 CSS 强调色联动**：进度条渐变、音量条、活跃高亮与焦点描边随所选主题实时联动换肤。
- **其余 4 套主题全面升级至旗舰质感（[ThemeBackdrop.tsx](src/components/visuals/ThemeBackdrop.tsx)）**：
  - **流体弥散（原专辑漫反射）**：4 团随当前封面真取色缓慢呼吸漂移的流体光斑，切歌平滑过渡色系；
  - **黑胶暗房（原黑胶黑曜）**：OLED 深黑底色 + 胆机暖琥珀顶光晕 + 缓慢旋转的唱盘斜光反射微沟槽，全站强调色自动切为香槟暖金；
  - **北欧晨雾（原磨砂雾灰）**：以柔和斜向自然窗光束、细腻微点纸纹与冷银雾蓝光晕取代硬网格；
  - **壁纸工坊 2.0**：自适应提色联动全站强调色，叠加顶部/底部氛围微光与可读性暗角。

### 2. 多样式播放器（3 套底栏形态 × 4 套全屏沉浸舞台）
- **底部播放栏 3 套形态（[PlayerBar.tsx](src/components/PlayerBar.tsx)）**：持久化配置 `playerBarStyle`（兼容旧版 `settings.json`），支持在设置页、底栏切换按钮或 `Cmd/Ctrl+K` 一键切换：
  - **经典全宽栏（Classic）**：稳重铺底与顶边主题渐变进度条；
  - **悬浮灵动岛（Floating Pill）**：圆角悬浮磨砂岛，四周透出极光/流体背景与柔和光晕描边；
  - **黑胶紧凑条（Vinyl Compact）**：左侧迷你旋转唱片封面 + 居中紧凑内嵌进度条与播控。
- **全屏沉浸播放舞台 4 套样式（[LyricsStageModal.tsx](src/components/LyricsStageModal.tsx) & [VinylTurntable.tsx](src/components/VinylTurntable.tsx)）**：
  - **流体画报（Editorial）**：大封面氛围光晕 + Apple Music 风格景深微模糊双语歌词；
  - **黑胶唱机（Vinyl Turntable）**：纯 CSS/SVG 旋转黑胶盘面 + 中心专辑标 + **播放落针 / 暂停抬针**动态金属唱针；
  - **大字专注（Lyric Focus）**：屏幕中央电影感超大双语歌词，鼠标静置 3.5 秒自动淡出上下工具栏；
  - **3D Coverflow 队列**：整合进统一样式选择器一键切换。

### 3. User-Friendly 桌面级顺手交互升级
- **`Cmd/Ctrl + K` 全局快捷指令面板（[CommandPaletteModal.tsx](src/components/CommandPaletteModal.tsx)）**：全键盘导航（`↑/↓/Enter/Esc`），输入歌名即刻直搜网易云/QQ，或一键切换主题、底栏/舞台样式、小uu 桌宠、潜行模式、睡眠定时器与常用页面；顶栏同步提供 `⌘K` / `Ctrl K` 入口。
- **播放队列搜索与顺序调整（[QueueDrawer.tsx](src/components/QueueDrawer.tsx) & [state/queue.rs](src-tauri/src/state/queue.rs)）**：新增 Rust Command `move_queue_item(from, to)` 同步维护 `current_index` 与 Deck B 预加载；队列抽屉支持**队内即时搜索过滤**、**拖拽排序**与每行**一键移至下一首**。
- **窗内快捷键补全 & Shimmer 骨架屏（[App.tsx](src/App.tsx) & [Skeletons.tsx](src/components/Skeletons.tsx)）**：新增 `L` 开关全屏歌词、`Q` 开关队列、`M` 静音、`↑/↓` 调音量（±5%）、`Cmd/Ctrl + ,` 打开设置（输入聚焦时自动屏蔽）；歌单/专辑/每日推荐加载态升级为轻量玻璃微光骨架屏。

## 🧪 质量与安全校验

- 新增 Rust `compute_moved_current_index` 队列重排全方向单测与 `AppSettings` 旧配置向后兼容断言（79 项 Rust 单测）；新增前端 `colorPalette.test.ts`、`settingsHydration.test.ts` 与 `useAppStore.test.ts` 指令过滤/样式状态单测（62 项 Vitest 单测），全仓自动化单测增至 **141 项**。
- 零新增 Cargo / npm 依赖，保持零 `unsafe` 音频引擎、严格 CSP 与零静默外联红线。

## 📦 下载与无损升级

- **Windows**：下载 `Idle.Music.Box_1.6.0_x64-setup.exe` 或 `.msi` 直接覆盖安装。
- **macOS**：下载 `Idle.Music.Box_1.6.0_universal.dmg` 拖入「应用程序」替换即可；老版本网易云/QQ 登录态、歌单缓存、主题壁纸与快捷键配置 100% 保留。

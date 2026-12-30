# Idle Music Box v1.7.0 — 去 AI 味视觉交互重构 · 霓虹雨窗 & 海盐晴空 · 封面真取色与播放一致性加固

`v1.7.0` 是聚焦「精致桌面质感、电影级活体主题与底层播放可靠性」的 Minor 功能大版本。零新增第三方 Cargo / npm 依赖，全面重构前端交互原语与视觉层级，重做两大旗舰活体主题并统一 5 张设置页微型实景预览卡，打通 Rust 零跨域封面真取色，同时彻底根治跨切歌串台、音量调节卡顿与连播过渡重启复位问题；潜行销毁 WebView 后依然稳定维持 **~10–15 MB 内存与 0% GPU**。

## ✨ 更新亮点

### 1. 两大电影级活体主题重做 + 设置页 5 张微型实景预览卡统一
- **霓虹雨窗（Neon Rain Window，[SakuraTwilightSky.tsx](src/components/visuals/SakuraTwilightSky.tsx) & [tokyo-rain-night.webp](src/assets/themes/tokyo-rain-night.webp)）**：
  - 接入本地轻量 `1280×720` 东京深夜高楼雨夜实景（`172 KB`，离线可用），以 WebGL2 Mipmap 链 + 8 采样圆盘散景模糊构建真实湿润玻璃雾面；
  - 大雨滴采用完整物理重力生命周期（凝聚膨胀 → 突破表面张力沿固定弯曲路径单调滑落 → 留下不漂移的擦雾轨迹与少量静止微珠 → 滑出底缘后雾面缓缓愈合），水珠内部通过球冠凸透镜 3D 法线折射清晰倒置的东京塔与大厦灯火；
  - 开启「背景随音乐律动」时，雨滴重力时间完全单调推进绝不上下抖动，仅让窗外暖琥珀灯光与水珠高光随低频轻柔呼吸，配套深靛烟熏玻璃与暖琥珀金强调色（`#f59e0b`）。
- **海盐晴空（Sea Salt Sky · 旗舰浅色主题，[MorningMistSky.tsx](src/components/visuals/MorningMistSky.tsx)）**：
  - 重做为新海诚夏日云海海平线 WebGL2 场景：顶部清透浅钴蓝留白、多瓣平滑融合立体白金积云峰（暖白亮脊 + 矢车菊蓝冷阴影）、底部碎金波光远海平线与轻盈海风日光微尘；
  - 同步升级高对比冰瓷白磨砂玻璃、深墨蓝正文（`#0c1e33`）与清冽钴海蓝强调色（`#0284c7`）。
- **设置页 5 张主题预览卡统一升级（[ThemePreviewSwatch.tsx](src/components/settings/ThemePreviewSwatch.tsx)）**：极光夜空、霓虹雨窗、流体唱片、海盐晴空、自定义壁纸（已上传壁纸直接展示实拍缩略图）全面升级为微型实景插画预览卡，告别平淡色块。

### 2. 全站去 AI 味交互体系重构 & 极速跟手操控
- **零原生表单 + 统一精致视觉原语（`src/components/ui/` & [ui-guidelines.md](docs/engineering/ui-guidelines.md)）**：全站替换原生复选框与下拉框，落地 `NordicSwitch`、`NordicSelect`、`SegmentedControl`（滑动磨砂胶囊）、`PrecisionSlider`（磁吸刻度滑块）、`WaveformSeekbar`（纯 CSS 40–48 柱声波进度条）、`PlayingEqualizer`（三柱律动 + 悬停播控切换）、`QualityBadge` 与 `StyleWireframes`。
- **布局与控件精修**：首页双平台升级 7:5 非对称 Hero 与 3 曲预览；设置弹窗升级为 2 栏 5 Tab 可视化工作台；底部「悬浮岛」收紧至更紧凑精致的比例（`max-w-[780px]`、`h-[54px]`）并移除冗余按钮；睡眠定时新增环形进度指示。
- **彻底解决音量调节卡顿（[PlaybackControlPopovers.tsx](src/components/PlaybackControlPopovers.tsx)、[usePlayerStore.ts](src/stores/usePlayerStore.ts)、[useUnifiedPlayback.ts](src/hooks/useUnifiedPlayback.ts)）**：
  - 摒弃 WKWebView 下生涩的 `-rotate-90` 原生滑块，重写为 **Pointer Capture 竖向指针直追滑块**（拖拽期间仅气泡内 60/120fps 局部更新 + 16ms 节流直发 Rust 原子音量，适配 macOS 触控板细粒度滚轮与完整键盘无障碍）；
  - 移除 `useUnifiedPlayback()` 中无人消费的 30Hz `energy` React 订阅，消除播放期间全站每秒 20–30 次无效重渲染。

### 3. 「流体唱片」Rust 零跨域真封面取色 & 连播过渡记忆
- **Rust 白名单缩略图取色（[cover_palette.rs](src-tauri/src/wallpaper/cover_palette.rs) & [colorPalette.ts](src/lib/colorPalette.ts)）**：新增 `extract_cover_palette` 命令，复用内置 `reqwest` + `image` 从音乐 CDN 白名单拉取 64px/150px 微缩封面并做 128 条有界内存缓存，彻底绕开 QQ 音乐 `y.gtimg.cn` 无 CORS 头与 macOS WKWebView 缓存投毒。
- **极简白/黑/灰封面精准识别**：改用面积加权 + 圆形色相平均算法，彩色面积 `< 14%` 的纯白/米白/黑白胶片封面准确呈现珍珠银白、暖象牙或曜石烟灰丝绸，不再误退默认青绿或被角落小图标染绿；同步消除液态丝绸底色蓝紫偏色。
- **连播过渡持久记忆（[lib.rs](src-tauri/src/lib.rs) & [game_guard/mod.rs](src-tauri/src/game_guard/mod.rs)）**：在底栏或歌词页调整过渡时长（含 `0.0s` 无缝）即刻落盘至 `settings.json`，重启应用或修改其它设置后不再重置为 `3.0s`。

### 4. 纯 Rust 播放显示与实际音频一致性加固
- **播放代际与身份强校验（[audio/engine.rs](src-tauri/src/audio/engine.rs) & [state/queue.rs](src-tauri/src/state/queue.rs)）**：为 `LoadAndPlay` / `PreloadNext` / `TrackTransitioned` 引入单调 `play_generation` / `preload_generation` 与 `track_id` 校验；随机播放提前锁定 `planned_next`；切歌/改播放模式即时驱逐旧 Deck B；解码失败清空主轨并发出错误提示，彻底杜绝界面显示歌曲与实际播放音频不一致，同时完整保留平滑淡入淡出过渡。

## 🧪 质量与安全校验

- 新增 Rust 回归单测 10 项（覆盖音频加载失败清轨、随机预加载 100 次连续晋升一致、切歌/切歌单过时异步解析拦截、白封面小绿标/纯绿/暗黑取色与 CDN 白名单校验、`0.0s` 过渡落盘重读，共 **89 项 Rust 单测**）及前端 `uiHelpers.test.ts`、封面取色与设置水合单测（共 **67 项 Vitest 单测**），全仓自动化单测增至 **156 项**。
- Biome 102 文件 0 错 0 警，Rust `cargo fmt` & `cargo clippy --all-targets -- -D warnings` 零告警，零新增 Cargo / npm 依赖。

## 📦 下载与无损升级

- **Windows**：下载 `Idle.Music.Box_1.7.0_x64-setup.exe` 或 `.msi` 直接覆盖安装。
- **macOS**：下载 `Idle.Music.Box_1.7.0_universal.dmg` 拖入「应用程序」替换即可；老版本网易云/QQ 登录态、歌单缓存、主题壁纸与快捷键配置 100% 保留。

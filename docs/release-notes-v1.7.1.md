# Idle Music Box v1.7.1 — 电影级实景主题 · 可调通透毛玻璃 · 磁吸跟手滑块

`v1.7.1` 是面向日常观感与手感的视觉细节精修小版本，**零新增 Cargo / npm 依赖**，潜行模式依然维持 **~10–15 MB 内存与 0% GPU**。

---

## ✨ 更新亮点

### 1. 四大活体主题与设置缩略图全线升级实景原画
- 新增三张轻量 WebP 实景纹理（[`sea-salt-sky.webp`](src/assets/themes/sea-salt-sky.webp)、[`fluid-silk-base.webp`](src/assets/themes/fluid-silk-base.webp)、[`arctic-aurora-fjord.webp`](src/assets/themes/arctic-aurora-fjord.webp)，三张合计仅 **171.8 KB**）：
  - **海盐晴空**（[`MorningMistSky.tsx`](src/components/visuals/MorningMistSky.tsx)）：WebGL2 采样夏日云海原画，叠加云层缓漂、左上角阳光呼吸、海面碎金闪烁与单调时间音乐辉光，省电模式清晰直出原画。
  - **流体唱片**（[`FluidAlbumSky.tsx`](src/components/visuals/FluidAlbumSky.tsx)）：WebGL2 双阶域扭曲驱动 3D 液态丝绸实景，按专辑封面提取主色做保明度三色重着色（纯白封面呈现珍珠银白丝绸）。
  - **极光夜空**（[`ArcticAuroraSky.tsx`](src/components/visuals/ArcticAuroraSky.tsx)）：极地峡湾雪山实景叠加 24 层实时 WebGL2 极光幕、繁星与流星。
  - **设置页主题卡片**（[`ThemePreviewSwatch.tsx`](src/components/settings/ThemePreviewSwatch.tsx)）：全部 4 套活体主题预览同步切换为对应实景缩略图。

### 2. 顶栏、悬浮岛与右侧播放队列通透毛玻璃 + 透明度自定义
- 顶部菜单栏（[`Navbar.tsx`](src/components/Navbar.tsx)）、底部悬浮播放岛（[`PlayerBar.tsx`](src/components/PlayerBar.tsx)）与右侧播放队列抽屉（[`QueueDrawer.tsx`](src/components/QueueDrawer.tsx)）统一升级为低遮挡通透毛玻璃材质；顶栏与悬浮岛改为穿层覆盖布局，滚动歌单时封面与文字可从毛玻璃背后柔和滑过。
- **新增「设置 → 外观与舞台 → 毛玻璃透明度」**（[`ThemeWallpaperSection.tsx`](src/components/settings/ThemeWallpaperSection.tsx)）：支持 `15%–95%` 连续调节（默认 `42%`，内置 `极透 20% / 通透 42% / 磨砂 68% / 凝实 90%` 四档磁吸刻度），并附带实时微型三件套预览条；通过根节点 `--glass-opacity` CSS 变量 60fps 无重渲染驱动，后端 [`game_guard/mod.rs`](src-tauri/src/game_guard/mod.rs) 持久保存（范围钳制 `0.15..=0.95`），省电模式自动禁用模糊。

### 3. 全局横向滑块升级 Pointer Capture 磁吸交互
- 重写 [`PrecisionSlider.tsx`](src/components/ui/PrecisionSlider.tsx) 为原生 `setPointerCapture` 指针追踪 + 拖拽期轨道几何缓存，消除 WebKit 原生 `<input type="range">` 卡顿；靠近离散刻度 3% 范围内轻柔磁吸，拖拽时浮出实时读数气泡，统一提升毛玻璃透明度、连播过渡及壁纸压暗/模糊滑块手感。

---

## 🧪 质量与验证

- Rust 侧新增 `glass_opacity` 持久化回环测试（`game_guard::tests::zero_crossfade_round_trips_through_persisted_settings_without_reverting`），前端补齐 `settingsHydration.test.ts` 与 `releaseHighlights.test.ts` 校验。
- 全仓自动化检查（Biome / TypeScript / Vitest 67 项 / Vite 构建 / Rust `fmt` / `clippy` / 89 项单测 / `check-release.mjs`）全部通过。

---

## 📦 下载与无损升级

- **Windows**：下载 `Idle.Music.Box_1.7.1_x64-setup.exe` 或 `.msi` 直接覆盖安装。
- **macOS**：下载 `Idle.Music.Box_1.7.1_universal.dmg` 拖入「应用程序」替换即可；原有网易云/QQ 登录态、歌单缓存与主题设置 100% 保留。

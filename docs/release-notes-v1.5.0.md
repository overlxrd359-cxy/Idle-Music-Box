# Idle Music Box v1.5.0 — 圣诞极光限定特别版

> 🎄 **北欧极光圣诞限定特别版（Nordic Aurora Christmas Edition）** 正式上线！零新增第三方依赖、零联网、零潜行额外开销，将极光夜空与北欧冬日圣诞氛围完美融合。

---

## 更新亮点（简体中文）

### 1. 北欧极光圣诞装扮（顶栏彩灯 + 底栏积雪 + 可点击圣诞树彩蛋）
- **顶栏微光彩灯串**：`Navbar` 底部自然垂挂一条暖香槟金、极光青、冰川蓝与圣诞莓红交替呼吸的北欧彩灯串，严格 `pointer-events: none` 不影响窗口拖拽与导航操作。
- **底栏磨砂积雪 & 可爱节日挂饰**：`PlayerBar` 顶部覆盖半透明磨砂积雪轮廓（不遮挡进度条拖拽热区），两侧点缀手绘迷你**小雪人**与**姜饼人**（窄屏自动收起防拥挤），底栏封面与全屏歌词舞台专辑封面左上角戴上迷你**圣诞帽**，首页网易云/QQ 双视角 Hero 卡片点缀细腻的**冬青叶与金色铃铛**角标。
- **可点击迷你北欧圣诞树彩蛋**：点击播放栏中的手绘多层圣诞树，触发俏皮弹性律动与顶部 8 颗星屑绽放动效，并弹出 12 条随机不重复的北欧冬日音乐祝福语。

### 2. 两层景深飘雪引擎 & 全屏歌词舞台慢雪
- 纯 Canvas 2D 实现远景微雪 + 近景雪晶两层景深飘雪（总粒子严格 `≤ 54`），无缝叠加在极光夜空、黑胶黑曜、专辑漫反射、磨砂雾灰与本地自定义壁纸全部 5 套主题之上。
- 全屏沉浸歌词舞台（`LyricsStageModal`）自动切换为更舒缓柔和的慢速散景雪花，兼顾氛围感与歌词可读性。
- **严守轻量化红线**：窗口失焦、`document.hidden`、系统 `prefers-reduced-motion` 或「极简省电」模式自动 **0fps 冻结**；进入潜行/游戏模式销毁 `WebView2` / `WKWebView` 后随 DOM 彻底释放，维持 **~10–15 MB 内存与 0% GPU**。

### 3. 顶栏快捷 🎄 开关 & 离线可持久化节日预设
- 纯本地日历判断（零网络请求）：默认「自动应季」在 **12 月 20 日 – 次年 1 月 3 日** 自动点亮，也可在顶栏一键切换或前往「设置 → 视觉主题与壁纸工坊」选择 **自动应季 / 常驻开启 / 关闭**，并配备独立的 **落雪特效开关**，过完圣诞也可随时重温。
- 新增 Rust `AppSettings` 持久化字段（`holidayDecorMode`、`holidaySnowEnabled`），100% 向后兼容旧版 `settings.json`。

### 工程与测试
- 全仓自动化单元测试扩充至 **114 项**（**75 项 Rust** + **39 项 Vitest**），新增跨年圣诞日期边界、飘雪降级策略、随机不重复祝福语、设置归一化与旧版 `settings.json` 反序列化兼容测试，零新增第三方依赖。

---

## Highlights (English)

- **Nordic Aurora Christmas Decor**: Draped a gentle multi-tone fairy-light garland along the Navbar, frosted snowdrift cap & cute Snowman/Gingerbread charms on PlayerBar, miniature Santa hats on PlayerBar & Lyrics Stage album art, subtle holly & golden bell corner accents on NetEase/QQ Home hero cards, and a **clickable handcrafted Nordic Christmas tree** that bursts golden sparkles with 12 winter music greetings.
- **Two-Layer Depth Snow Engine**: Pure Canvas 2D snowfall (`≤ 54` particles across far/near depth layers, plus slow bokeh snow in the fullscreen Lyrics Stage) overlaying all 5 themes—automatically freezing to **0fps** on window blur, `prefers-reduced-motion`, or `lite` mode, and freeing to **0 MB / 0% GPU** when Stealth Mode destroys WebView2 / WKWebView.
- **Offline Persistent Controls**: Pure local calendar seasonal activation (**Dec 20 – Jan 3**) with a topbar quick-toggle button and Settings controls (`Auto / Always On / Off` + independent snowfall toggle), persisted to `settings.json` with 100% backward compatibility.
- **Verification**: Expanded automated test coverage to **114 tests** (**75 Rust** + **39 Vitest**) with zero new third-party dependencies.

---

## 升级方式 / Upgrade Guide

- **覆盖安装即可无损保留**当前网易云/QQ 登录会话、歌单缓存、主题壁纸与快捷键配置（升级前请先从系统托盘退出正在运行的旧版本）。
- **macOS**：下载 `Idle.Music.Box_1.5.0_universal.dmg` 拖入「应用程序」覆盖即可。
- **Windows**：下载 `Idle.Music.Box_1.5.0_x64-setup.exe` 或 `.msi` 直接覆盖安装。

# Idle Music Box v1.5.0 — 圣诞极光限定特别版

> 🎄 **北欧极光圣诞限定特别版（Nordic Aurora Christmas Edition）** 正式上线！零新增第三方依赖、零联网、零潜行额外开销，将极光夜空与北欧冬日圣诞氛围完美融合。

---

## 更新亮点（简体中文）

### 1. 3D 渲染级北欧圣诞装扮（松枝彩灯花环 + 真积雪冰凌 + 108px 发光圣诞树）
- **顶栏 3D 霜雪松针彩灯花环**：`Navbar` 底部以 `42px` 1:1 比例无缝横向平铺 3D 霜雪松针花环（丝绒红蝴蝶结、松果、红浆果、C7 玻璃彩灯），叠加实时呼吸体积灯晕，严格 `pointer-events: none` 不挡屏不抢拖拽。
- **底栏 3D 粉末真积雪与透明冰凌**：`PlayerBar` 顶部覆以三维粉末结晶雪坡与晶莹垂坠冰凌，绝不遮挡进度条拖拽；专辑封面与全屏歌词舞台封面左上角斜扣 `-28°` 3D 丝绒羊羔绒**圣诞帽**；左下角点缀 3D **提灯雪人**（带暖黄灯笼呼吸光晕），右下角矗立 **108px 3D 发光圣诞树 + 礼盒群**与 **3D 姜饼人**（点击圣诞树触发弹跳、12 颗星屑绽放与 12 条不重复冬日音乐祝福彩蛋）。
- **官方网站同款 3D 圣诞特别版**：同步装修 `website/public/`，上线导航栏 3D 松枝花环、Logo 斜扣圣诞帽、真冰晶全屏飘雪、4 段物理雪橇、积雪展台与 3D 圣诞树/雪人，并内置中英双语一键开关。

### 2. 微距真冰晶飘雪 & 4 段物理铰接驯鹿雪橇
- 4 种微距 6 瓣自然冰晶雪花（枝状、羽状、冰盘、星芒）全屏旋转洒落（默认 120 粒子，支持鼠标微风轻摆与落地微闪）；全屏沉浸歌词舞台同步启用舒缓慢速雪效。
- 3D 圣诞老人与 3 只奔腾驯鹿（红鼻鲁道夫）拆分为 **4 个独立物理铰接部件**，严格在顶栏花环下方安全空域按曲线飞行，实时计算切线仰俯角 + 错拍 ±8° 奔腾起伏 + 柔性拉伸 + 动态金色悬链缰绳，配以极细渐隐极光流光尾迹与 4 角锐利星芒。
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

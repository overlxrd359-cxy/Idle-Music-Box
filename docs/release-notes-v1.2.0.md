## ✨ Idle Music Box v1.2.0 更新说明

本次更新在严守 **极致轻量化（潜行 ~10–15 MB / 0% GPU / 零新增第三方依赖）** 与 **用户隐私安全** 底线的前提下，重点打磨了桌面端视觉一体化观感、日常播控顺手度，并原生接入了网易云「一起听」功能。

---

### 🎨 界面美学与无边框一体化顶栏
- **Windows 无边框一体化顶栏**：彻底移除多余的黑色系统标题栏，极光背景直达窗口顶端，极简 `— / □ / ×` 融合进导航栏右侧，空白区域支持拖拽移动与双击最大化（严格保持非透明窗口，零额外 GPU 合成开销）。
- **macOS 原生 Overlay 融合**：原生红黄绿三键无缝嵌合极光顶栏左上角，消除多余标题栏高度。
- **顶栏与底栏精简重排**：
  - 「前进 / 后退」下放至主内容区顶部（仅存在浏览历史时浮现，释放顶栏空间）。
  - 潜行按钮精简为纯幽灵图标 + 悬停「潜行模式」轻气泡提示。
  - 右上角用户名旁新增原创**轻奢金冠「V」VIP 徽章**（仅网易云 VIP 显示，复用已有账号字段，零额外请求）。
  - 播放底栏音量收起为单图标按钮，点击向上弹出竖向滑块（支持一键静音及悬停滚轮微调，与连播过渡弹窗互斥）。

### 🎧 新增：网易云「一起听」（纯 Rust 原生）
- 新增纯 Rust `eapi` 加密通道与隔离的「一起听」模块（零 Node.js、零 IM SDK、零新增依赖）。
- 支持**创建房间并复制分享链接**、**粘贴好友分享文案/链接/房间号加入**、以及**一键接管手机端当前已在进行的房间**。
- **潜行模式不断线**：同步逻辑常驻 Rust 核心，进游戏销毁界面期间依然与好友同步歌单、切歌、播控与进度。
- **轻量与隐私护栏**：未进房间时 **0 后台轮询**；进房后采用 4 秒低频同步 + 3 秒本地操作防回环 + 3.5 秒进度偏差防抖；遇房间结束（488）或连续 3 次异常自动熔断断开；绝不读取用户私信。

### ⚡ 播放体验升级与底层减负
- **IPC 轻量化减负**：将高频进度刷新拆分为极轻量 `player://tick` 事件，避免大歌单（500+ 首）高频全量序列化，亮窗 CPU / GC 占用更低。
- **播放队列全面升级**：修复队列真实封面与标签显示；新增**下一首播放**、**加入队尾**（同步补入右键菜单）、**单曲移除**、**一键定位当前曲目**与**清空队列**。
- **断点续播本地持久化 & 隐私可控**：自动记住上次音量、播放模式、视觉档位与上次队列/进度（冷启动默认暂停不打扰）；设置页支持随时关闭并一键清除本地播放记录。
- **全局轻提示（Toast）+ 灰歌自动跳过熔断**：清晰提示无版权/试听/操作反馈；连续播放遇灰歌自动冷却跳过，连续 3 首失败自动熔断停止，保护网易云账号防风控。
- **细节打磨**：歌词舞台新增双语翻译开关（`译`）、字号三档调节与 900px 窄窗显示修复；系统托盘 Tooltip 动态显示当前播放曲目；歌单内筛选支持匹配数提示与一键清空。

---

### 🌐 English Summary — v1.2.0
- **Frameless Unified Titlebar**: Removed redundant dark system titlebar on Windows (custom minimal `— / □ / ×` integrated into the navbar, `transparent: false` for zero GPU overhead) and enabled native Overlay titlebar on macOS.
- **Refined Chrome**: Moved Back/Forward navigation to the main view, compacted Stealth button into icon + hover tooltip, added a sleek crown "V" VIP badge for NetEase VIP users, and redesigned PlayerBar volume into a vertical popover with scroll-wheel support.
- **Native NetEase "Listen Together" (一起听)**: Pure Rust `eapi` implementation with zero new dependencies. Create/join via invite link or room ID, attach to an existing mobile session, and stay synced even in Stealth/Gaming mode—with strict zero-idle-polling, anti-loop, and circuit-breaker guardrails.
- **Core Polish & Lighter IPC**: Split high-frequency progress ticks from full queue snapshots, upgraded Queue Drawer & Context Menu (Play Next / Enqueue / Remove / Locate / Clear), added opt-in local breakpoint resume with one-click privacy clear, global Toasts with gray-track auto-skip circuit breaker, lyrics translation/font controls, and dynamic tray tooltips.

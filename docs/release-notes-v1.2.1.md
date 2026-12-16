## ✨ Idle Music Box v1.2.1 更新说明

本次小版本新增了**隐私优先、零新增依赖**的软件内版本更新检查机制，解决老版本用户获取新版本提醒的痛点，同时继续严守极致轻量化与零静默外联底线。

### 🔔 新增：隐私优先的软件内版本检查（方案 B）
- **设置中心「版本与软件更新」**：直观展示当前版本号，支持一键手动**「检查更新」**，发现新版本时弹出简洁更新日志并一键跳转默认浏览器前往官方下载页。
- **可选的启动自动提醒（默认关闭）**：新增「启动时自动提醒新版本」开关——**默认关闭（零静默外联）**；用户主动开启后，启动时每 **24 小时最多检查 1 次** GitHub 公开最新版本号，并在设置图标上显示柔和提示圆点。
- **零自动执行风险 & 零新增依赖**：复用现有纯 Rust 网络栈，绝不在后台自动下载或拉起未签名安装包（杜绝杀软误报与供应链风险）；跳转浏览器下载新版直接覆盖安装即可，**登录态、队列与设置完整保留**。
- **官网同步完善**：官网「安装小贴士」新增老版本无缝覆盖升级说明。

---

### 🌐 English Summary — v1.2.1
- **Privacy-First In-App Update Checker (Zero New Dependencies)**:
  - Added a **Version & Updates** section in Settings showing the current version with a manual **Check for Updates** button and release-notes modal.
  - Added an **opt-in startup update check toggle (OFF by default for zero silent network traffic)**, throttled to at most once every 24 hours when enabled.
  - Strictly allowlists official release URLs and opens the system browser for transparent overwrite upgrades (never auto-executes binaries; preserves login session and settings).

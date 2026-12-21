## ✨ Idle Music Box v1.3.1 更新说明

本次更新补齐 **系统级媒体控制融合（Windows SMTC / macOS Now Playing）、音频输出设备热切换与断连自动重连、本地音乐元数据与内嵌封面懒加载、自定义全局快捷键、潜行级睡眠定时器、私人 FM 自动续杯与垃圾桶反馈**，并升级全链路优雅退出信号。

---

### 🖥️ 系统级媒体中心融合（Windows SMTC / macOS 正在播放）
- **原生接管系统媒体卡片**：接入纯 Rust 轻量媒体控制桥接，当前曲目、歌手、专辑封面与进度同步至 **Windows 任务栏/锁屏/Xbox Game Bar 媒体浮窗** 及 **macOS 控制中心/锁屏卡片**，并直接响应系统媒体键播放/暂停/切歌/进度跳转。
- **潜行模式不断连 + 隐私开关**：Windows 侧采用常驻零 UI 消息窗口（`HWND_MESSAGE`），潜行销毁 WebView 后 SMTC 依然丝滑可用；设置中心新增独立隐私开关，关闭即刻清除系统广播信息。

### 🎧 音频输出热切换、自动重连 & 本地音乐标签解析
- **自由切换输出设备 & 拔插容错**：设置页支持枚举并实时切换系统扬声器、蓝牙耳机或外置声卡（零后台轮询）；当音频设备意外断开时自动重建输出流并平滑回退至系统默认设备，自动保持当前播放进度。
- **零新增依赖解析本地音乐标签**：复用现有 `symphonia` + `image` 原生读取本地 MP3 / FLAC / M4A / OGG 的 ID3 / Vorbis / MP4 真实歌名、歌手与专辑信息，并为当前播放的本地曲目按需懒加载缩放至 `≤ 320px` 的内嵌专辑封面。

### ⌨️ 自定义全局快捷键 & 🌙 潜行级睡眠定时器
- **可视化录制改键**：设置页支持点击录制自定义全局快捷键（播放/暂停、下一首、上一首、一键潜行），内置组合键合法性校验、冲突检测与一键「恢复默认」；硬件媒体键始终生效。
- **睡眠定时器（潜行模式同样有效）**：底栏与沉浸歌词页新增睡眠定时器弹窗，支持 **15 / 30 / 45 / 60 分钟 / 自定义分钟** 以及 **「播完当前曲目后暂停」**；倒计时最后 3 秒自动线性淡出音量并安全恢复用户原音量，即使销毁界面潜行也能准时暂停。

### 📻 私人 FM 进阶 & 🛡️ 协作式优雅退出
- **私人 FM 自动续杯 & 垃圾桶反馈**：首页点击私人 FM 播放进入专属 FM 队列，曲目即将播完时后台自动续杯（潜行同样续播）；底栏与沉浸歌词页新增「不喜欢 / 垃圾桶」按钮，一键上报网易云并切换下一首。
- **全后台优雅退出**：统一引入协作式 `ShutdownSignal`，退出应用时有序回收音频混音线程、UI 定时线程、游戏守护线程、一起听同步任务与系统媒体控制句柄。

---

### 🌐 English Summary — v1.3.1
- **OS Media Controls (Windows SMTC & macOS Now Playing)**: Integrated pure-Rust OS media controls (using a zero-UI `HWND_MESSAGE` anchor on Windows so SMTC stays alive in Stealth Mode) with an opt-out privacy toggle in Settings.
- **Audio Output Device Switching & Auto-Reconnect**: Enumerate and hot-switch speakers, Bluetooth headsets, or USB DACs at runtime; automatic stream recovery on device disconnect with zero idle polling.
- **Local Audio Tagging & Lazy Embedded Artwork**: Native `symphonia` ID3/Vorbis/MP4 metadata parsing (title, artist, album) plus on-demand `≤ 320px` JPEG embedded cover art extraction for active local tracks.
- **Customizable Global Shortcuts & Stealth-Safe Sleep Timer**: Interactive shortcut recorder with conflict validation & reset-to-defaults; countdown (1–240 min with 3s fade-out) and "Stop after current track" sleep timer running natively in Rust even in Stealth Mode.
- **Personal FM Auto-Refill, FM Trash & Graceful Shutdown**: Seamless automatic FM queue refill, one-click FM trash feedback, and cooperative `ShutdownSignal` cleanup across all background threads on exit.

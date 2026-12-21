<div align="center">

<img src="./docs/icon.png" alt="Idle Music Box Icon" width="112" height="112" />

# Idle Music Box

**专为 Windows 游戏与高负载场景打造的超轻量化、前卫极简网易云音乐桌面播放器。**

[English](./README.md) · [简体中文](./README_zh.md)

![Release](https://img.shields.io/badge/Release-v1.3.1-10B981?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-3B82F6?style=flat-square)
![Tauri 2](https://img.shields.io/badge/Tauri-2.x-24C8DB?style=flat-square&logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-纯原生音频与协议-DEA584?style=flat-square&logo=rust&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![Platform](https://img.shields.io/badge/支持平台-Windows%2010%2F11%20%7C%20macOS-0078D6?style=flat-square&logo=windows&logoColor=white)

</div>

---

## 界面预览

<div align="center">

### 首页 — 原生 WebGL2 北极极光夜空与多彩流星雨
![Idle Music Box 首页](./docs/screenshots/home.png)

### 全屏沉浸歌词舞台 — 双语同步歌词与点击跳转
![Idle Music Box 全屏歌词](./docs/screenshots/lyrics.png)

</div>

---

## 为什么要做 Idle Music Box？

打游戏、写代码、剪视频或跑大型程序时想放点音乐，但主流官方音乐客户端（以及绝大多数 Electron 套壳第三方客户端）往往内嵌臃肿的浏览器内核、广告、直播与信息流，后台动辄吃掉 **300–600 MB 内存**，还会持续抢占 CPU / GPU 资源导致游戏掉帧。

**Idle Music Box** 的初心很简单：**打破「高颜值」与「极致轻量不卡游戏」之间的二选一**。

| 对比维度 | 官方 / Electron 客户端 | Idle Music Box（打开界面） | Idle Music Box（潜行 / 游戏模式） |
| :--- | :--- | :--- | :--- |
| **后台内存占用** | ~350–650 MB | ~50–80 MB | **~10–15 MB***（彻底销毁 WebView2） |
| **后台显卡占用** | 2%–10% 持续渲染 | 窗口失焦立即 **0fps 冻结** | **0%**（无任何浏览器渲染进程） |
| **Node.js 额外进程** | 需要（多占 50+ MB） | **零 Node 进程**（纯 Rust 直连） | **零 Node 进程** |
| **网易云听歌时长同步** | 支持 | 支持 | **完整支持**（Rust 后台精准上报） |

*\*为潜行销毁 WebView 后播放本地/缓存曲目时的典型参考区间，实际常驻内存随系统内存分配器与解码格式略有波动；可使用仓库自带的 [`scripts/bench-stealth.ps1`](./scripts/bench-stealth.ps1)（Windows）或 [`scripts/bench-stealth.sh`](./scripts/bench-stealth.sh)（macOS）在你的机器上复现 60 秒实测采样。*

---

## 这个软件可以干什么？

### 1. 为游戏而生的极致轻量与自动休眠
- **潜行模式（销毁界面，不断音乐）**：点击右上角「潜行」或直接关闭窗口，软件会**彻底销毁 WebView2 渲染进程**以释放全部浏览器内存和显卡占用，仅由 Rust 音频核心在后台极轻播放。随时点击系统托盘即可秒级重建窗口并恢复当前进度与歌单。
- **Windows 游戏自动感知休眠**：自动检测全屏 Direct3D 游戏以及可自定义的窗口化游戏进程（预置英雄联盟、无畏契约、CS2、赛博朋克 2077、原神、星穹铁道、黑神话悟空等），进游戏自动切入潜行模式，全程零打扰。
- **窗口失焦 0fps 冻结 & 三档视觉切换**：亮窗时只要切去别的软件，极光与流星动画立刻冻结至 0fps；设置中心支持一键切换 **极光全效 / 静态夜空 / 极简省电**。

### 2. 纯 Rust 自研双轨音频引擎
- 基于 `symphonia` + `cpal` + 无锁环形缓冲区 `ringbuf` 与自研 Catmull-Rom 立体声重采样：
  - 原生解码 **MP3 / FLAC / WAV / OGG / M4A / AAC**，不依赖外部解码器。
  - 支持 **0ms Gapless 无缝衔接** 与 **等功率 Crossfade 淡入淡出连播过渡**（0–8 秒自由调节）。
  - 内置 **500 MB 流式分块自动 LRU 磁盘缓存**，支持 **标准 / 极高 / 无损 FLAC / Hi-Res** 音质偏好自由切换（64 KB 分块落盘无内存尖峰），在线歌曲也能像本地无损一样实现零卡顿精准快进/后退（Seek）。
  - 支持 **音频输出设备热切换与断连自动重连**（拔插蓝牙耳机/外置声卡不断音）、**潜行级睡眠定时器**（最后 3 秒自动柔和淡出），以及本地音频 **ID3 / FLAC / M4A 元数据与内嵌封面懒加载**，与网易云曲库无缝混播。
  - 原生集成 **Windows SMTC / macOS 正在播放** 系统媒体控制中心（潜行模式同样有效，附独立隐私开关）与 **可视化自定义全局快捷键**。

### 3. 原生接入网易云音乐（零 Node.js 依赖）
- **手机扫码登录**：纯 Rust 原生加密请求，登录凭证经由系统级保护加密落盘（**Windows DPAPI** / **macOS Keychain + AES-256-CBC-EtM**，不可用时回退至 `0o600` 原子写盘），下次启动自动静默登录。
- **完整音乐体验**：
  - **首页**：个性化 `Welcome, {用户名}`、每日推荐（点击进入完整 30 首日推页）、私人 FM、推荐歌单。
  - **发现页**：按华语 / 欧美 / 日语 / 电子 / ACG / 游戏 / 轻音乐等分类浏览精选歌单。
  - **专辑页**：独立查看你收藏的全部专辑，点进专辑详情页浏览发行年份、简介与全部曲目。
  - **全站可点击艺人主页**：歌曲列表、底栏、专辑页、搜索页中的任意歌手名（含合作曲目）均可点击，直达艺人简介、**热门单曲 Top 50** 与全部专辑。
  - **全维度搜索**：一次搜索同步展示 **艺人、专辑、歌单、单曲**，支持分类筛选。
  - **高效桌面交互**：红心喜欢、新建/收藏到歌单、听歌排行、全屏双语同步歌词（支持翻译开关/字号调节与点词跳转）、曲目右键菜单（下一首播放/加入队尾）、断点续播与一键隐私清除。
  - **网易云「一起听」（纯 Rust 原生）**：支持创建房间生成邀请链接、粘贴链接/房间号加入或一键接管手机端房间；**潜行打游戏销毁窗口后依然不断线**，未进房间 0 后台轮询且绝不读取私信。
  - **无边框一体化视觉**：Windows 去除多余系统黑框并融入极简窗口控制，macOS 原生 Overlay 融合顶栏，底栏支持弹出式竖向音量调节与滚轮微调。
- **潜行级听歌时长同步（Scrobble）**：严格按真实播放时长统计（暂停不计时、防刷防风控），单曲真实播放满 ≥ 60 秒或 ≥ 2/3 时长自动同步至网易云听歌数与听歌时长——**即使在打游戏销毁界面期间也照常同步！**

### 4. 前卫极简美学与主题壁纸工坊
- **5 套主题与本地静态壁纸 DIY**：内置 **极光夜空、黑胶黑曜、专辑漫反射、磨砂雾灰** 与 **本地静态壁纸** 模式；支持自定义 JPG/PNG/WebP 壁纸（Rust 原生缩放 `≤ 1920px` 并自动剥离 EXIF 隐私信息）、自动提取深色可读主色，以及压暗度/高斯模糊/点缀色微调。
- **WebGL2 北极极光夜空**：24 层体积感丝绸极光帷幕着色器 + 极地远山剪影，支持在设置中按需开启「极光随音乐节奏律动」（默认关闭以保持静谧柔和观感）。
- **5 种特色多彩流星雨**：每隔数秒随机划过 4–8 颗大小与特效各异的流星（冰晶星芒、鎏金余烬火流星、极光丝绸双尾、幻彩棱镜彗星、银白裂空流星），带加色光学光晕与脱落火星粒子。
- **YesPlayMusic 风格排版 × 3D Coverflow**：去框化大留白布局、封面同色系底部弥散阴影、光学深色毛玻璃与丝滑 3D Coverflow 封面流。

---

## 快捷键一览

| 生效范围 | 快捷键 | 功能 |
| :--- | :--- | :--- |
| **全局（全屏游戏 / 潜行模式均有效）** | `Alt + Shift + P` / 键盘媒体播放键 | 播放 / 暂停 |
| **全局（全屏游戏 / 潜行模式均有效）** | `Alt + Shift + →` / 键盘下一曲键 | 下一首（带平滑过渡） |
| **全局（全屏游戏 / 潜行模式均有效）** | `Alt + Shift + ←` / 键盘上一曲键 | 上一首 |
| **全局（全屏游戏 / 潜行模式均有效）** | `Alt + Shift + H` | 一键潜行 / 唤出主界面 |
| **窗口内** | `Space` | 播放 / 暂停 |
| **窗口内** | `←` / `→` | 快退 / 快进 5 秒 |
| **窗口内** | `Ctrl + K` / `Cmd + K` | 聚焦顶部搜索框 |
| **窗口内** | `Esc` | 关闭当前弹窗 / 沉浸歌词页 |

---

## 技术架构

```
┌────────────────────────────────────────────────────────────────────┐
│  前端视觉层 (React 19 + TS + Tailwind v4 + WebGL2 北极极光/流星)    │
│  潜行 / 游戏时直接销毁 WebView2 -> 0% GPU、浏览器内存归零           │
└───────────────────────────────▲────────────────────────────────────┘
                                │ Tauri IPC 与毫秒级状态水合
┌───────────────────────────────▼────────────────────────────────────┐
│  常驻 Rust 核心层 (~10–15 MB 内存 · CPU < 1%)                       │
│  ├── 纯 Rust 双轨音频引擎 (symphonia + cpal + ringbuf + Crossfade) │
│  ├── 原生网易云协议层 (weapi 加解密 + 500MB 自动磁盘音频缓存)       │
│  ├── 后台防风控 Scrobble 听歌时长同步器                             │
│  ├── Windows 游戏守护 (全屏 Direct3D + 游戏进程名单自动潜行)        │
│  └── 系统托盘 + 全局快捷键 + 硬件媒体键                             │
└────────────────────────────────────────────────────────────────────┘
```

---

## 本地运行与打包

### 环境要求
- **Node.js** >= 20 与 **pnpm** >= 10
- **Rust**（stable 工具链）
- **Windows**：Visual Studio C++ Build Tools 与 WebView2 Runtime（Windows 10/11 默认内置）
- **macOS**：Xcode Command Line Tools

### 启动开发预览
```bash
git clone https://github.com/overlxrd359-cxy/Idle-Music-Box.git
cd Idle-Music-Box
pnpm install
pnpm tauri dev
```

### 打包安装程序
```bash
pnpm tauri build
```
*(推送 `v*` 标签也会自动触发 GitHub Actions 中的 `.github/workflows/release.yml`，通过 CI 门禁后自动编译产出 Windows `.exe` / `.msi` 与 macOS Universal `.dmg` 安装包。)*

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。

---

## 免责声明

本项目仅用于个人学习、技术研究与轻量化音乐播放体验。所有网易云音乐相关功能均严格遵循用户自身账号权限与会员权益，与网易云音乐官方无任何隶属关系。

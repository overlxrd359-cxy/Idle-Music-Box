<div align="center">

# Idle Music Box

**专为 Windows 游戏与高负载场景打造的超轻量化、前卫极简音乐播放器。**

[English](./README.md) · [简体中文](./README_zh.md)

![Tauri 2](https://img.shields.io/badge/Tauri-2.x-24C8DB?style=flat-square&logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-纯原生音频引擎-DEA584?style=flat-square&logo=rust&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![Platform](https://img.shields.io/badge/目标平台-Windows%2010%2F11-0078D6?style=flat-square&logo=windows&logoColor=white)

</div>

---

## 为什么做 Idle Music Box？

主流音乐软件官方桌面端普遍内嵌臃肿的浏览器内核、广告、直播与社交信息流，后台常驻内存动辄 **300–600 MB**，在打游戏或运行重度程序时容易抢占系统资源造成卡顿。

**Idle Music Box** 采用**前后端彻底解耦**的双态架构：
- **交互态（打开窗口）**：借鉴 YesPlayMusic 极简高效的布局体系，融合「曜石律动 × 通透深色毛玻璃 × 专辑取色极光流体 × 音频响应粒子」与 3D Coverflow 视觉体验。
- **潜行态（打游戏 / 最小化托盘）**：自动**彻底销毁 WebView2 渲染进程**，释放浏览器内存并将 GPU 占用压至 **0%**；仅由纯 Rust 原生音频引擎在后台极轻运行（约 10–15 MB 内存、CPU < 1%），音乐连播不断流。

---

## 核心架构与特性

- **纯 Rust 自研双轨音频引擎**（`symphonia` + `cpal` + `ringbuf`）：
  - 无锁实时音频回调管线，在高负载游戏场景下不卡顿、不爆音。
  - 原生支持 MP3 / FLAC / WAV / OGG / M4A / AAC，内置 Catmull-Rom 立体声重采样，跨采样率切歌无变调。
  - 支持毫秒级精准拖拽快进/后退（Seek）。
  - 支持 **0ms Gapless 无缝连播** 与 **等功率 Crossfade 淡入淡出过渡**（0–8 秒自由调节）。
  - 超低开销实时低频 / RMS / 峰值能量提取，驱动前端粒子律动（窗口销毁后自动休眠停止推送）。
- **WebView 销毁与秒级状态水合**：
  - 点击「进入潜行模式」或关闭窗口时直接销毁 WebView 释放内存，Rust 后端作为单一数据源继续播放与维护队列。
  - 点击系统托盘图标可秒级重建界面并瞬间恢复当前播放进度、歌单与状态。
- **研发路线图（Roadmap）**：
  - [x] **Phase 1**：Tauri 2 + React 19 工程骨架、纯 Rust 双轨音频引擎、精准 Seek、Gapless/Crossfade 连播过渡、托盘销毁/重建机制、Windows 自动打包工作流。
  - [x] **Phase 2 & 2.5**：完整复刻并升级 YesPlayMusic 全套无框极简布局（首页、发现、音乐库、歌单详情、底部播放条、全屏歌词页、3D Coverflow）+ 纯原生 WebGL2 北极极光帷幕着色器与 5 种特色多彩流星雨系统（窗口失焦自动 0fps 冻结）。
  - [x] **Phase 3**：纯 Rust 原生接入网易云音乐（零 Node.js 进程，内置 `weapi` 加密、扫码登录、我的歌单、每日推荐、私人 FM、全网搜索、红心与收藏、真实高清封面、双语同步歌词、500MB 自动音频缓存与潜行级**听歌时长 / Scrobble 自动同步**）。
  - [ ] **Phase 4**：Windows 游戏专项优化（Win32 全屏游戏自动检测休眠、自定义游戏进程名单、全局快捷键、Windows SMTC 系统媒体联动）。

---

## 技术栈

| 层级 | 选型 |
| :--- | :--- |
| **桌面框架** | Tauri 2（Rust 后端 + Windows 原生 WebView2） |
| **音频引擎** | `symphonia`（解码）+ `cpal`（音频输出）+ `ringbuf`（无锁环形缓冲）+ 自研 Catmull-Rom 重采样与双轨等功率混音器 |
| **前端界面** | React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Zustand |
| **自动构建** | GitHub Actions（`windows-latest` 自动产出 NSIS `.exe` 与 `.msi` 安装包） |

---

## 本地开发与运行

### 环境依赖

- **Node.js** >= 20 与 **pnpm** >= 10
- **Rust**（stable 工具链）
- **Windows**：Visual Studio C++ Build Tools 与 WebView2 Runtime（Windows 10/11 默认内置）
- **macOS**（开发预览）：Xcode Command Line Tools

### 启动开发调试

```bash
git clone https://github.com/overlxrd359-cxy/Idle-Music-Box.git
cd Idle-Music-Box
pnpm install
pnpm tauri dev
```

### 打包正式版

```bash
pnpm tauri build
```

---

## 免责声明

本项目仅用于个人学习、技术研究与轻量化音频播放体验。后续接入的第三方音乐平台接口严格受限于用户自身账号权限，与任何官方音乐平台无隶属关系。

<div align="center">

<img src="./docs/icon.png" alt="Idle Music Box Icon" width="108" height="108" />

# Idle Music Box

**打游戏不断歌，后台仅占 ~12 MB 的纯 Rust 极光桌面音乐盒。**

[English](./README.md) · **简体中文**

<p>
  <a href="https://github.com/overlxrd359-cxy/Idle-Music-Box/actions/workflows/ci.yml">
    <img src="https://github.com/overlxrd359-cxy/Idle-Music-Box/actions/workflows/ci.yml/badge.svg" alt="CI" />
  </a>
  <a href="https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest">
    <img src="https://img.shields.io/badge/Release-v1.7.1-10B981?style=flat-square" alt="Release v1.7.1" />
  </a>
  <a href="https://github.com/overlxrd359-cxy/Idle-Music-Box/releases">
    <img src="https://img.shields.io/github/downloads/overlxrd359-cxy/Idle-Music-Box/total?style=flat-square&color=38BDF8&label=Downloads" alt="Downloads" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-3B82F6?style=flat-square" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Tauri-2.x-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/Rust-纯原生核心-DEA584?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
  <img src="https://img.shields.io/badge/Platform-Windows%2010%2F11%20%7C%20macOS-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Windows & macOS" />
</p>

<p>
  <a href="https://idlemusicbox.overlxrd.xyz/"><strong>🌐 官方网站</strong></a>
  &nbsp;·&nbsp;
  <a href="#-极速下载与安装"><strong>⬇ 极速下载</strong></a>
  &nbsp;·&nbsp;
  <a href="#-核心能力矩阵"><strong>✨ 核心特性</strong></a>
  &nbsp;·&nbsp;
  <a href="#-潜行性能实测对比"><strong>👻 潜行性能</strong></a>
  &nbsp;·&nbsp;
  <a href="#-系统架构"><strong>🏗️ 系统架构</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/overlxrd359-cxy/Idle-Music-Box/releases"><strong>📦 全部版本</strong></a>
</p>

</div>

---

<table>
  <tr>
    <td align="center" width="25%"><strong><code>~10–15 MB</code></strong><br /><sub>潜行模式常驻内存</sub></td>
    <td align="center" width="25%"><strong><code>0% GPU</code></strong><br /><sub>游戏潜行显卡占用</sub></td>
    <td align="center" width="25%"><strong><code>FLAC / Hi-Res</code></strong><br /><sub>64 KB 流式缓冲</sub></td>
    <td align="center" width="25%"><strong><code>0 Node.js</code></strong><br /><sub>纯 Rust 直连 · 零静默外联</sub></td>
  </tr>
</table>

<br />

## 🖼️ 界面预览

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/screenshots/home.png" alt="Idle Music Box 首页极光与流星雨界面" />
      <br />
      <strong>首页 — WebGL2 北极极光夜空 · 3D Coverflow · 5 套主题工坊</strong>
    </td>
    <td width="50%" align="center">
      <img src="./docs/screenshots/lyrics.png" alt="Idle Music Box 全屏沉浸双语歌词" />
      <br />
      <strong>全屏沉浸歌词舞台 — 双语点词跳转 · 完整播控 · 睡眠定时</strong>
    </td>
  </tr>
</table>

---

## ⬇ 极速下载与安装

> [!TIP]
> **推荐使用官方网站边缘加速直链下载**（无需代理，国内直连满速）；覆盖安装会自动保留网易云与 QQ 音乐登录态、歌单缓存、主题壁纸与自定义快捷键。

| 平台 | 官网全球边缘直链（推荐） | GitHub Releases 备用 | 系统要求 |
| :--- | :--- | :--- | :--- |
| **Windows** | [**⬇ 下载 Windows 安装包 (.exe)**](https://idlemusicbox.overlxrd.xyz/download/win) | [GitHub Releases](https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest) | Windows 10 / 11 (x64) |
| **macOS** | [**⬇ 下载 macOS 通用版 (.dmg)**](https://idlemusicbox.overlxrd.xyz/download/mac) | [GitHub Releases](https://github.com/overlxrd359-cxy/Idle-Music-Box/releases/latest) | macOS 12+ (Apple Silicon & Intel) |

<details>
<summary><strong>首次安装提示（Windows SmartScreen / macOS 隔离属性 / 无损升级）</strong></summary>

- **老版本无损升级**：先在系统托盘右键彻底退出旧版，直接运行新版安装包覆盖（macOS 拖入「应用程序」替换）即可，登录凭证与所有本地配置完整保留。
- **Windows 首次运行**：个人开源构建未购买商业 EV 签名，如弹出蓝色 SmartScreen 提示，点击 **「更多信息 → 仍要运行」** 即可。
- **macOS 首次打开**：拖入「应用程序」后如提示“无法验证开发者 / 已损坏”，在终端运行一行命令移除隔离属性：
  ```bash
  xattr -cr "/Applications/Idle Music Box.app"
  ```

</details>

---

## 👻 潜行性能实测对比

主流官方客户端及大多数 Electron 第三方客户端内嵌完整浏览器内核与广告/直播模块，后台常驻 **350–650 MB 内存** 并持续抢占 GPU 导致游戏掉帧。**Idle Music Box** 在切入潜行或游戏模式时直接**销毁 WebView 渲染进程**（Windows `WebView2` / macOS `WKWebView`），只留下极轻的纯 Rust 音频与协议核心：

| 对比维度 | 官方 / Electron 客户端 | Idle Music Box（亮窗交互） | Idle Music Box（潜行 / 游戏模式） |
| :--- | :--- | :--- | :--- |
| **后台常驻内存** | ~350–650 MB | ~50–80 MB | **~10–15 MB\***（`WebView2` / `WKWebView` 彻底销毁） |
| **后台显卡占用** | 2%–10% 持续渲染 | 窗口失焦自动 **0fps 冻结** | **0%**（无任何浏览器进程） |
| **Node.js 额外进程** | 需要（多占 50+ MB） | **零 Node 进程**（纯 Rust 直连） | **零 Node 进程** |
| **系统媒体控制 & 听歌同步** | 支持 | 完整支持 | **完整支持**（SMTC / Scrobble / 一起听均常驻） |

<sub>* 潜行销毁 WebView 后播放本地或缓存曲目时的典型常驻区间。双平台基准脚本统一采用「累计进程 CPU 时间差值 / (墙钟耗时 × 逻辑核心数)」输出总机 CPU % 与单核等效 %，并同步记录常驻物理内存（`WorkingSet64` / `RSS`），方便直接横向复现对比。</sub>

<details>
<summary><strong>📊 在你的电脑上复现 60 秒潜行内存 / CPU 基准采样</strong></summary>

- **Windows (PowerShell)**：
  ```powershell
  .\scripts\bench-stealth.ps1 -DurationSeconds 60
  ```
- **macOS (Bash / Zsh)**：
  ```bash
  ./scripts/bench-stealth.sh 60
  ```

</details>

---

## ✨ 核心能力矩阵

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>👻 游戏自动潜行 & 系统媒体融合</h3>
      <ul>
        <li><strong>销毁界面不断音乐</strong>：点击潜行或关闭窗口即销毁 WebView 释放全部浏览器内存，点击托盘或快捷方式单实例秒级唤回。</li>
        <li><strong>Windows 游戏守护</strong>：自动识别全屏 Direct3D 与自定义游戏进程名单；游戏内主动唤出窗口享有「本局豁免」不再 3 秒踢回。</li>
        <li><strong>Windows SMTC & macOS 正在播放</strong>：直连系统任务栏、锁屏与 Xbox Game Bar 媒体浮窗（Windows 侧采用零 UI <code>HWND_MESSAGE</code> 常驻，潜行照常可用，带独立隐私开关）。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🎧 纯 Rust 双轨音频 & 无损 FLAC</h3>
      <ul>
        <li><strong>自研双轨引擎</strong>：基于 <code>symphonia</code> + <code>cpal</code> + 无锁 <code>ringbuf</code> 与 Catmull-Rom 重采样，支持 0ms Gapless 与等功率 Crossfade（0–8s）。</li>
        <li><strong>流式无损缓存</strong>：64 KB 流式缓冲落盘（<code>BufWriter</code>）+ 500 MB 真 LRU 按音质分键缓存与 Windows 备份回滚式安全替换，支持标准 / 极高 / 无损 FLAC / Hi-Res 切换与零卡顿 Seek。</li>
        <li><strong>热切设备 & 本地标签</strong>：自由切换耳机 / 音箱 / 外置声卡并支持拔插自动重连；零新增依赖解析本地 MP3/FLAC/M4A 标签与懒加载内嵌封面。</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>☁️ 原生双平台生态：网易云 + QQ 音乐（零 Node.js）</h3>
      <ul>
        <li><strong>双平台引擎 & 全局视角切换</strong>：零新增依赖纯 Rust 同时直连<strong>网易云音乐</strong>与 <strong>QQ 音乐</strong>（原生 <code>zzc</code> 签名）；顶栏一键切换平台视角不打断播放，本地 + 网易云 + QQ 曲目可自由混排在同一队列无缝 Crossfade。</li>
        <li><strong>免弹窗隔离加密登录</strong>：双平台账号独立扫码（网易云 + 手机 QQ + 微信）、独立加密落盘（<code>netease_session.enc</code> / <code>qq_session.enc</code>），Windows 使用原生静默 <strong>DPAPI</strong>，macOS 使用 <code>0o600</code> 本地主密钥 + <strong>AES-256-CBC + RFC 2104 HMAC-SHA256</strong>（<code>IMB_FK_V2</code>，无缝兼容旧版 <code>IMB_FK_V1</code>），彻底告别钥匙串反复弹窗。</li>
        <li><strong>双源完整曲库体验</strong>：网易云支持每日推荐、私人 FM（自动续杯+垃圾桶）、一起听具名枚举 FSM 与潜行 Scrobble（<code>[25, 60]s</code> 阈值 + 有限重试）；QQ 音乐支持完整 5-Tab 搜索、歌手主页、官方巅峰排行榜、红心云端双向同步、双平台自建歌单收藏、72h 本地过期护栏与双语歌词（仅播合法授权未加密音源，绝不破解 DRM）。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🎨 视觉主题工坊 & 日常播控</h3>
      <ul>
        <li><strong>5 套主题 + 壁纸 DIY + 圣诞极光限定</strong>：内置极光夜空、黑胶黑曜、专辑漫反射、磨砂雾灰与静态壁纸模式（<code>≤1920px</code> 剥离 EXIF + 智能提色），并支持零新增依赖的 <strong>v1.5.0 北欧极光圣诞限定装扮</strong>（顶栏彩灯、≤54 粒子两层飘雪且失焦 0fps 冻结、底栏积雪与可点击圣诞树祝福彩蛋、雪人/姜饼人挂饰、封面圣诞帽与离线自动应季/常驻/关闭预设）。</li>
        <li><strong>极光美学按需定制</strong>：WebGL2 北极极光 + 5 种多彩流星雨，极光随音乐律动默认关闭可按需开启；3D Coverflow 随切歌同步且拦截滚轮穿透。</li>
        <li><strong>自定义热键 & 睡眠定时</strong>：设置页可视化录制全局快捷键（冲突校验）；潜行级睡眠定时器支持定时 3 秒渐弱停播或播完本曲暂停。</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🏗️ 系统架构

```mermaid
flowchart TB
    subgraph UI["前端交互层 · React 19 + TypeScript + Tailwind v4 + WebGL2"]
        direction LR
        Theme["5 套主题工坊 / 极光流星 / 壁纸 DIY"]
        Views["全局网易云/QQ 切源 · 歌单 / 专辑 / 艺人 / 沉浸歌词 / 3D Coverflow"]
        Controls["0ms 乐观播控 / 三源混合队列 / 快捷键录制 / 睡眠定时"]
    end

    UI <==>|"Tauri IPC (强类型 AppError + 轻量进度 Tick)"| Core
    NoteStealth["👻 潜行 / 游戏模式：彻底销毁 WebView2 / WKWebView -> 0% GPU，浏览器内存归零"] -.-> UI

    subgraph Core["常驻纯 Rust 核心层 · 典型 ~10–15 MB 内存* · CPU < 1%*"]
        direction TB
        Audio["双轨音频引擎 (symphonia + cpal + ringbuf + 输出设备热切/重连)"]
        Providers["原生网易云 (weapi/eapi) & QQ 音乐 (zzc + OAuth) 客户端 + TrackSource 多源编排"]
        Storage["共享存储层 (隔离 DPAPI / AES-EtM 会话 + 500 MB 跨源流式 LRU 缓存)"]
        SMTC["系统媒体控制桥接 (Windows SMTC HWND_MESSAGE / macOS Now Playing)"]
        Guard["潜行零唤醒游戏守护 + 单实例唤回 + 协作式优雅退出"]
        Sync["一起听显式状态机 (FSM) + 有限重试潜行 Scrobble 听歌时长同步"]
        Util["全局快捷键 + 潜行睡眠定时器 + 本地标签/壁纸处理器"]
    end
```

<sub>* 潜行销毁 WebView 后播放本地或缓存曲目时的典型常驻区间，实际数值随系统与格式略有波动；口径详见上方性能对比表及 `scripts/bench-stealth.{sh,ps1}` 复现脚本。</sub>

---

## 🛡️ 隐私、安全与工程质量承诺

> [!IMPORTANT]
> **Idle Music Box** 坚持「极致轻量、隐私透明、工程可验证」三条不可突破的红线：
> - **零静默外联与零遥测**：不收集任何使用数据、不扫描本地游戏/壁纸目录；更新检查默认关闭（仅在用户手动点击或主动开启后每 24h 最多查询一次公开版本号），升级弹窗 100% 本地比对。
> - **本机安全防护**：登录态在 Windows 经由静默 DPAPI 加密，在 macOS / Unix 经由 `0o600` `OsRng` 独立主密钥 + AES-256-CBC Encrypt-then-HMAC-SHA256（`IMB_FK_V2`，RFC 2104）加密（零钥匙串弹窗，且绝不静默回退 `temp_dir`）；收紧严格 CSP；自定义壁纸自动剥离 EXIF / GPS 元数据；`AudioEngine` 零 `unsafe impl`。
> - **双平台 CI 自动化门禁**：每次提交均强制通过 Windows + macOS `cargo fmt --check`、`cargo clippy --all-targets -- -D warnings`、`cargo test --locked`（75 项 Rust 单测）以及前端 Biome + `tsc` + Vitest（39 项单测）+ 生产构建（合计 **114 项自动化单测**）。

---

## 📚 进阶文档与开发指南

<details>
<summary><strong>⌨️ 默认快捷键一览（支持在设置页自由录制改键）</strong></summary>

| 生效范围 | 默认快捷键 | 功能 |
| :--- | :--- | :--- |
| **全局（全屏游戏 / 潜行模式均有效）** | `Alt + Shift + P` / 硬件播放键 | 播放 / 暂停 |
| **全局（全屏游戏 / 潜行模式均有效）** | `Alt + Shift + →` / 硬件下一曲键 | 下一首（带平滑过渡） |
| **全局（全屏游戏 / 潜行模式均有效）** | `Alt + Shift + ←` / 硬件上一曲键 | 上一首 |
| **全局（全屏游戏 / 潜行模式均有效）** | `Alt + Shift + H` | 一键潜行 / 唤出主界面 |
| **窗口内** | `Space` / `←` `→` | 播放暂停 / 快退快进 5 秒 |
| **窗口内** | `Ctrl + K` (`Cmd + K`) / `Esc` | 聚焦搜索框 / 关闭当前弹窗 |

</details>

<details>
<summary><strong>🛠️ 本地源码构建与打包</strong></summary>

### 环境要求
- **Node.js** `>= 20` 与 **pnpm** `>= 9`
- **Rust**（stable 工具链）
- **Windows**：Visual Studio C++ Build Tools & WebView2 Runtime（Win10/11 默认内置）
- **macOS**：Xcode Command Line Tools

### 开发与打包命令
```bash
git clone https://github.com/overlxrd359-cxy/Idle-Music-Box.git
cd Idle-Music-Box
pnpm install

# 启动桌面开发预览
pnpm tauri dev

# 运行全套前后端校验与单测
pnpm test && pnpm build
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml --locked --lib

# 编译本地安装包
pnpm tauri build
```

<sub>推送 `v*` 标签将自动触发 `.github/workflows/release.yml`，通过前置 CI 门禁后自动构建发布 Windows `.exe` / `.msi` 与 macOS Universal `.dmg`。</sub>

</details>

<details>
<summary><strong>📝 近期版本发布记录</strong></summary>

- [**v1.6.0**](./docs/release-notes-v1.6.0.md) — **视觉美学重塑、多样式播放器与桌面级顺手交互大版本**：新增 32×32 离屏封面取色与全站 CSS 强调色联动换肤（五大主题全面升级至旗舰质感），上线 3 套底栏形态（经典全宽 / 悬浮灵动岛 / 黑胶紧凑条）× 4 套全屏沉浸舞台（流体画报 / 拟真黑胶唱机含落针抬针动画 / 大字专注自动隐控件 / 3D 队列）与景深双语歌词，新增 `Cmd/Ctrl+K` 全局快捷指令面板、Rust 驱动队列搜歌/拖拽调序/置顶下一首、`L/Q/M/↑↓` 窗内快捷键与微光骨架屏（**141 项自动化单测**）。
- [**v1.5.4**](./docs/release-notes-v1.5.4.md) — 纯 Rust 接入 QQ 音乐「每日 30 首」个性化推荐（QQ 首页 Hero 卡片 + 共享每日推荐页），新增云端收藏 / 取消收藏他人 QQ 歌单与专辑（0ms 乐观更新 + 防重 + 失败回滚，**135 项自动化单测**）。
- [**v1.5.3**](./docs/release-notes-v1.5.3.md) — 「小uu」桌宠独立常驻开关（与圣诞装扮解耦，默认常驻）、悬停滚轮调音量与播控胶囊一键红心，以及本人自建 QQ 音乐歌单「从歌单移出」行操作与右键菜单闭环（**129 项自动化单测**）。
- [**v1.5.2**](./docs/release-notes-v1.5.2.md) — 小uu 对话气泡与播控胶囊智能避让顶栏及边缘，网易云与 QQ 双平台音乐库「我喜欢的音乐」Hero 卡片焕新（封面叠层、单首真歌词摘录与一键随机播放）。
- [**v1.5.1**](./docs/release-notes-v1.5.1.md) — 顶栏焕新北欧冰晶钻石垂坠彩灯（双端同步）、电影感鎏金 Merry Christmas 欢迎语、上线可拖动与快捷播控的「小uu」音乐桌宠。
- [**v1.5.0**](./docs/release-notes-v1.5.0.md) — **圣诞极光限定特别版**：零新增依赖打造顶栏北欧极光彩灯串、两层景深飘雪 Canvas（≤54 粒子 + 全屏歌词慢雪、失焦/极简 0fps 冻结、潜行零占用）、底栏磨砂积雪与可点击圣诞树星屑祝福彩蛋、雪人/姜饼人挂饰、封面圣诞帽、首页冬青铃铛角标，以及离线持久化应季（12.20–1.3）/ 常驻 / 关闭控制开关（**114 项自动化单测**）。
- [**v1.4.4**](./docs/release-notes-v1.4.4.md) — `prev_track` 抽纯函数补齐单测、`PlayerSnapshot` 引入锁内单调 `revision` 序号杜绝前端旧包竞态覆盖并清理 `usePlayerStore.error` 死字段、双语 README 细节口径全面对齐、统一 Windows/macOS `bench-stealth` CPU/内存测量方法论。
- [**v1.4.3**](./docs/release-notes-v1.4.3.md) — 一起听全生命周期移交具名枚举 FSM（`Idle | Active`）、音频与存储加固（备份回滚式安全替换 `replace_file_safely` + 显式敏感目录校验）、本地加密会话升级至标准 RFC 2104 HMAC-SHA256（`IMB_FK_V2`，100% 兼容 `IMB_FK_V1`）。
- [**v1.4.2**](./docs/release-notes-v1.4.2.md) — 新增 QQ 官方巅峰排行榜（发现页专区 + 榜单详情）、全站 QQ 红心「我喜欢」云端双向同步（兼容 QQ/微信登录）、双平台 `AddToPlaylistModal` 收藏自建歌单。
- [**v1.4.1**](./docs/release-notes-v1.4.1.md) — QQ 音乐纯 Rust 微信扫码登录、完整 5-Tab 搜索与纯 Rust QQ 歌手主页、QQ 曲目统一右键菜单与纯本地 72h `musickey` 过期护栏。
- [**v1.4.0**](./docs/release-notes-v1.4.0.md) — 零新增依赖纯 Rust 接入 **QQ 音乐**（手机 QQ 扫码登录、我喜欢、自建与收藏歌单、收藏专辑与专辑详情、双语歌词、合规 FLAC/HQ/STD 回退）、顶栏全局「网易云 / QQ」视角切换、本地 + 网易云 + QQ 三源同队无缝混排与来源微标、共享存储与多源缓存解耦。
- [**v1.3.5**](./docs/release-notes-v1.3.5.md) — 壁纸导入 `canonicalize` 校验、Windows DPAPI 封装跨平台单测、Scrobble 有限重试状态机与 Game Guard 潜行零唤醒升级。
- [**v1.3.4**](./docs/release-notes-v1.3.4.md) — 根治 macOS 钥匙串反复弹窗（`0o600` 随机主密钥 + AES-256-CBC-EtM，Windows 保持静默 DPAPI）、音频/缓存错误边界修复与 `.part` 自动清扫、拆分超千行 `SettingsModal` 并统一设置水合。
- [**v1.3.3**](./docs/release-notes-v1.3.3.md) — 收敛前端 Store 静默吞错与歌词负缓存、新增顶层 `ErrorBoundary`、移除无效备用地址死设置、重写 15 组真表驱动 FSM 单测并补齐双平台 Tag 发布门禁。
- [**v1.3.2**](./docs/release-notes-v1.3.2.md) — 接入 `tauri-plugin-log` 滚动日志与启动降级提醒、源头强类型 `AppError` 与 `weapi` 业务码校验、修复扫码登录 `[object Object]` 错误渲染。
- [**v1.3.1**](./docs/release-notes-v1.3.1.md) — Windows SMTC / macOS 正在播放、音频输出热切换与断连自动重连、本地音乐标签/封面解析、自定义全局快捷键、潜行级睡眠定时器、私人 FM 自动续杯与垃圾桶反馈。
- [**v1.3.0**](./docs/release-notes-v1.3.0.md) — 5 套视觉主题与本地静态壁纸 DIY 工坊、64 KB 流式分块缓存 + 无损 FLAC / Hi-Res 切换、纯本地升级亮点弹窗、P2 底层重构（移除 Mock / 强类型 `AppError` / 模块拆分 / 一起听状态机）。
- [**v1.2.2**](./docs/release-notes-v1.2.2.md) — MIT 开源协议、DPAPI / Keychain 会话加密、真 LRU 并发安全缓存、零 `unsafe` 音频引擎、0ms 音量调节与 8 项核心交互精修。
- [**v1.2.0**](./docs/release-notes-v1.2.0.md) — 无边框一体化顶栏、纯 Rust 网易云「一起听」、队列管理与本地断点续播。

</details>

---

## 📄 开源协议与免责声明

本项目基于 [**MIT License**](./LICENSE) 开源。仅用于个人学习、技术研究与轻量化桌面音频播放体验；所有网易云音乐与 QQ 音乐相关功能均严格遵循用户自身账号权限与会员权益（绝不破解私有 DRM），与网易云音乐及腾讯音乐官方无任何隶属关系。

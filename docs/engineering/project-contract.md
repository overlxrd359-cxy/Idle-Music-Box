# Idle Music Box 项目契约与长期红线

本文定义 Idle Music Box 长期成立的产品身份、工程不变量与架构分层边界。它不罗列易漂移的细节清单；具体执行流程见 [`workflow.md`](workflow.md)，模块入口与验证矩阵见 [`task-routing.md`](task-routing.md)。

## 1. 产品身份

Idle Music Box 是面向游戏玩家与专注办公场景的**极致轻量纯 Rust 桌面音乐盒**。核心价值是：亮窗时提供沉浸优雅的视觉与听歌体验，切入潜行/游戏模式后销毁 WebView，只保留极轻量的纯 Rust 音频与同步核心。

- 所有设计与选型优先服务于**轻量化、流畅度、隐私可控与稳定性**。
- 不引入重型常驻运行时（如独立 Node.js 进程、内置浏览器广告/社交组件、重型 IM 长连接 SDK、动态视频壁纸引擎）。
- 新抽象必须消除真实复杂度或建立清晰模块边界，不为了追求“看起来高级”引入无价值的间接层。

## 2. 不可逾越的五条产品红线

### 红线 A：极致轻量化与潜行性能

- **潜行内存基准**：销毁 WebView 窗口后，播放本地或缓存曲目时常驻内存维持在 **~10–15 MB** 区间，**0% GPU 占用**。
- **零无效后台唤醒**：未开启或未处于活跃态的功能必须保持 **0 后台线程、0 定时轮询**（如关闭 Game Guard 时通过 `Condvar` 彻底休眠、未加入一起听房间时不启动心跳任务）。
- **大文件流式处理**：网络音频下载、图片缩放等操作必须走流式分块或受限尺寸缓冲，设置明确单文件上限，严禁整首无损 FLAC 一次性全量缓冲进内存造成尖峰。
- **窗口性能底线**：Windows 保持 `transparent: false`，避免 WebView2 透明合成带来的 GPU 额外损耗；潜行销毁与重建窗口必须复用同一套参数。

### 红线 B：隐私、零静默外联与防风控

- **零静默外联**：除用户显式操作触发的业务请求（如播放网易云/QQ 音乐曲目、手动点击或显式开启检查更新）外，严禁任何遥测、统计、埋点或静默联网行为。
- **凭据安全**：在线平台会话（网易云 `netease_session.enc`、QQ 音乐 `qq_session.enc`）必须独立加密落盘——Windows 使用原生静默 **DPAPI**；macOS / Unix 因开源免费应用未配备商业 Apple Developer ID 签名，停用系统 Login Keychain 以消除反复密码弹窗，改用应用数据目录 `0o600` 仅当前用户可读的 `OsRng` 随机主密钥 + AES-256-CBC Encrypt-then-MAC 加密落盘并进程内缓存；**绝不**将 Cookie、Token 或用户隐私明文写入日志、错误信息或提交到仓库。
- **用户文件隐私**：本地壁纸与封面处理仅针对用户主动选择的文件，不扫描无关系统目录；导入的本地壁纸经 Rust 缩放重编码落盘时自动剥离 EXIF / GPS 元数据。
- **合规与防账号风控**：仅播放用户账号合法授权的未加密音频流，绝不集成 DRM 破解或灰产解锁；涉及批量、重试或定时同步接口（如灰歌跳过、一起听心跳、私人 FM 续杯）必须内置**速率限制 / 防抖与连续失败熔断机制**，禁止无限重试死循环。

### 红线 C：单一真相源（Single Source of Truth）

- **播放真相全归 Rust**：播放队列、当前曲目、播放进度、音量、Crossfade、播放模式、睡眠定时器与一起听状态均由 Rust 后端拥有。
- **前端仅做投影与交互**：React / Zustand store 只订阅后端事件并做必要的 0ms 乐观更新，禁止在前端维护第二套独立计时器或模拟播放状态。
- **高频事件瘦身**：高频进度推送必须与大体积队列快照分离，避免在大歌单（500+ 首）场景下高频克隆与 IPC 序列化。

### 红线 D：安全边界与优雅生命周期

- **零 `unsafe` 音频引擎**：`cpal::Stream` 归属专用音频线程管理，不通过手写 `unsafe impl Send/Sync` 绕过 Rust 并发安全检查。
- **严格安全配置**：保持 `tauri.conf.json` 中的严格 CSP 与最小化 Tauri Capabilities 权限；外部 URL（如更新器链接）必须经 `Url::parse` 白名单校验。
- **并发与落盘安全**：缓存与状态文件写入采用唯一临时文件 + 原子 rename；缓存淘汰与并发下载必须带互斥保护。
- **协作式优雅退出**：所有常驻线程与后台异步任务必须接入 `ShutdownSignal`，应用退出时有序回收资源，不遗留僵尸线程或占用音频设备。
- **显式错误传播**：Rust 后端统一使用 `thiserror` 强类型 `AppError`，前端统一走 `parseAppError`；禁止静默吞错（无理由的 `let _ =` 或空 `catch {}`）。

### 红线 E：最终形态优先与可维护体量

- **直接实现合理形态**：边界明确时一步到位实现目标架构，不在内部保留长期共存的临时双轨代码或纯透传薄转发函数。
- **控制单文件体量**：单个源文件超过 **~1000 行** 作为拆分警戒线，优先按领域职责拆成清晰子模块（类似 `state/`、`netease/` 的拆分方式）。

## 3. 架构分层契约

### Rust 后端（`src-tauri/src/`）

```text
Tauri Commands (lib.rs)
  -> State / Orchestration (state/*)
  -> Domain & Protocol Modules (audio/*, netease/*, qq/*, storage/*, tray/*, game_guard/*, media_controls/*, shortcuts/*, wallpaper/*, updater/*)
```

- **`lib.rs`**：只负责 Tauri 插件装配、窗口初始化与 Command 薄转发，不堆积复杂业务逻辑。
- **`state/`**：编排播放器核心状态机、多源队列（`TrackSource`）、在线解析与预载（`online.rs`）、持久化、听歌打卡与睡眠定时，向前端分发瘦身后的事件。
- **`audio/`**：专注解码、重采样、双轨混音、设备枚举/热切与本地标签提取，不感知在线平台协议或 UI 状态。
- **`storage/`**：共享原子私有写盘（`fs.rs`）、多平台隔离加密会话存储（`session.rs`）与命名空间化 500 MB 流式 LRU 磁盘缓存（`audio_cache.rs`）。
- **`netease/` & `qq/`**：分别封装网易云（`weapi`/`eapi`、一起听 FSM）与 QQ 音乐（纯 Rust `zzc` 签名、手机 QQ 扫码 OAuth、`CgiGetVkey` 与解析器）原生客户端。
- **系统集成模块**（`tray` / `game_guard` / `media_controls` / `shortcuts` / `wallpaper` / `updater`）：彼此低耦合，通过清晰句柄或事件与 `state` 协作，平台条件编译代码（`#[cfg(target_os = ...)]`）尽量局限在模块内部。

### React 前端（`src/`）

```text
Views & Components (src/views/*, src/components/*)
  -> Hooks & Stores (src/hooks/*, src/stores/*)
  -> IPC & Helpers (src/lib/tauri.ts, src/lib/errors.ts, src/lib/*)
```

- **视图与组件**：负责渲染与用户交互，不直接写底层 `invoke` 字符串或复杂跨 Store 竞态编排。
- **Store / Hook**：负责订阅 Tauri 事件、处理乐观更新和统一错误 Toast。
- **`src/lib/tauri.ts`**：前后端 IPC 契约的唯一前端入口，所有新增 Tauri Command 与事件类型统一在此登记。

## 4. 依赖准入原则

新增 Cargo crate 或 npm 依赖前必须先评估：

1. **必要性**：是否能直接复用现有依赖（如 `symphonia`、`image`、`reqwest`、`tokio`）解决？
2. **协议兼容**：必须兼容本项目 MIT 开源协议。
3. **体量与性能代价**：对最终安装包大小、冷启动时间、潜行内存和跨平台编译（Windows + macOS Universal）有何影响？
4. **开发依赖隔离**：前端 Lint / 测试类工具严格放入 `devDependencies`，绝不打入运行时产物。

## 5. 契约变更规则

- 本文件只在长期产品边界或核心红线变化时修改。
- 如果某项新需求确实需要放宽或调整红线，必须**先在规划文档中明确论证代价与护栏并获维护者确认**，先改契约再改代码，禁止代码悄悄形成既成事实。

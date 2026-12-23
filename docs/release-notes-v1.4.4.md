# Idle Music Box v1.4.4

> 工程质量收口收官补丁：**`PlayerSnapshot` 单调序号防旧包覆盖 + `prev_track` 纯函数化与死字段清理**、**双语 README 工程口径全面校准**，以及 **Windows / macOS 双平台潜行基准脚本测量方法论对齐**。零新增第三方依赖，潜行内存（~10–15 MB）与 0% GPU 占用保持不变。

---

## 更新亮点（简体中文）

### 1. 状态与前端健壮性收口
- 在 `src-tauri/src/state/queue.rs` 抽离 `PrevTrackAction` 与纯函数 `compute_prev_action(st, position_secs)`，统一覆盖空队列、播放超 3 秒重播当前曲、首曲回绕尾曲与越界安全兜底，并补充完整 Rust 单元测试。
- 为 `PlayerSnapshot` 引入锁内严格单调递增的 `revision: u64`（在 `PlayerController::snapshot()` 持有 `QueueState` 互斥锁期间递增，确保跨线程线性化顺序）；前端 `usePlayerStore` 新增 `shouldAcceptSnapshot(current, incoming)` 与统一 `applySnapshot` 入口，所有 `invoke` 返回值与 `player://state` 事件均按序号丢弃乱序旧包，彻底杜绝异步回退。
- 清理 `usePlayerStore.error` 与 `useUnifiedPlayback.error` 无消费者死字段（所有错误均已统一经由 `Toast` 即时展示），消除冗余重渲染。

### 2. 双语 README 技术口径全面对齐
- 校准 `README.md` 与 `README_zh.md` 全部工程细节：明确「64 KB 流式缓冲（`BufWriter`）」、「5 套主题」、潜行销毁 Windows `WebView2` / macOS `WKWebView`、网易云 Scrobble `[25, 60]s` 阈值与有限重试、macOS/Unix 本地会话 `IMB_FK_V2` 标准 HMAC-SHA256 认证、QQ 音乐完整生态能力、近期发版记录补齐至 `v1.4.4` 以及准确的单测数量。

### 3. Windows / macOS 双平台潜行基准脚本口径对齐
- 重构 `scripts/bench-stealth.sh`（macOS），以精确的累计进程 CPU 时间差值（`ps -o cputime=`，支持 `M:SS.cc` / `H:MM:SS.cc` / `D-HH:MM:SS.cc` 三类格式）替代 1 分钟衰减滞后的 `ps %cpu`，与 Windows `scripts/bench-stealth.ps1` 统一按 `cpuDelta / (elapsed × logicalCores)` 输出总机 CPU % 与单核等效 %。
- 同步对齐 `scripts/bench-stealth.ps1` 输出格式，并补充 `PrivateMemorySize64` 与 `WorkingSet64` 双内存指标，为接下来的 `v1.5.0` 大版本发版前基准采样建立一致基线。

### 工程与测试
- 全仓自动化单元测试扩充至 **109 项**（**74 项 Rust** + **35 项 Vitest**），零新增第三方依赖。

---

## Highlights (English)

- **State & Frontend Hardening**: Extracted pure `compute_prev_action` with unit tests in `state/queue.rs`, added a lock-linearizable monotonic `revision: u64` to `PlayerSnapshot` with `shouldAcceptSnapshot` gating both IPC invoke replies and `player://state` events against stale rollbacks, and removed the unused `usePlayerStore.error` field.
- **Bilingual README Accuracy Alignment**: Aligned `README.md` and `README_zh.md` across all engineering details—64 KB buffered streaming (`BufWriter`), 5 themes, Windows `WebView2` / macOS `WKWebView` destruction in Stealth Mode, NetEase `[25, 60]s` Scrobble threshold, `IMB_FK_V2` RFC 2104 HMAC-SHA256 sessions, complete QQ Music capabilities, recent release history, and exact CI test counts (**109 tests**).
- **Unified Dual-OS Stealth Benchmark Methodology**: Upgraded `scripts/bench-stealth.sh` (macOS) from lagging `ps %cpu` to exact cumulative `cputime` deltas normalized by logical cores—matching `scripts/bench-stealth.ps1` (Windows) so both scripts output aligned total-machine CPU %, single-core CPU %, and resident memory stats.
- **Verification**: Expanded automated test coverage to **109 tests** (**74 Rust** + **35 Vitest**), zero new dependencies.

---

## 升级方式 / Upgrade Guide

- **覆盖安装即可无损保留**当前网易云/QQ 登录会话、歌单缓存、主题壁纸与快捷键配置（升级前请先从系统托盘退出正在运行的旧版本）。
- **macOS**：下载 `Idle.Music.Box_1.4.4_universal.dmg` 拖入「应用程序」覆盖即可。
- **Windows**：下载 `Idle.Music.Box_1.4.4_x64-setup.exe` 或 `.msi` 直接覆盖安装。

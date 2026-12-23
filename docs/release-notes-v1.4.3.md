# Idle Music Box v1.4.3

> 纯 Rust 后端工程质量加固补丁：**一起听全生命周期移交具名枚举 FSM**、**备份式安全原子替换与音频/存储健壮性加固**，以及 **本地加密会话升级至标准 RFC 2104 HMAC-SHA256（`IMB_FK_V2`，100% 兼容 `IMB_FK_V1`）**。零新增第三方依赖，潜行内存（~10–15 MB）与 0% GPU 占用保持不变。

---

## 更新亮点（简体中文）

### 1. 一起听全生命周期移交具名枚举 FSM
- 将 `netease/listen_together/fsm.rs` 中的 `SyncFsmState` 从布尔 + 计数器结构体升级为具名枚举（`Idle | Active { generation, consecutive_errors }`），从 Rust 编译期彻底杜绝 `in_room == false` 伴随非零错误计数等非法状态。
- 将进房（`EnterRoom`）、退房/停机（`LeaveRoom`）与跨代际循环校验（`GenerationCheck` 及全事件携带 `loop_generation`）全部交由 `RoomRuntime` 托管的 FSM 驱动，旧房间延迟回调不会误断新房间；移除仪式性状态调用，补齐关键网络错误日志，并收拢 `lib.rs` 中重复的一起听本地广播样板。

### 2. 音频与存储健壮性加固（安全备份替换、死字段清理与敏感目录显式校验）
- 在 `storage/fs.rs` 新增共享 `replace_file_safely` 与备份恢复机制（Windows 覆盖前先将旧目标移至同目录唯一 `.bak`，若新文件重命名失败则自动还原 `.bak`），统一供 `write_atomic_private` 与 `storage/audio_cache.rs` 使用，消除先删后移的丢数据窗口期。
- 清理 `StereoResampler::prev_frame` 只写不读死字段；`AudioEngine::send` 改为混音通道关闭时显式记告警日志。
- 新增 `resolve_app_data_dir()` 供 `storage/session.rs` 使用，确保敏感加密会话与主密钥绝不静默回退写入系统临时目录 `temp_dir`；非敏感路径回退也记录显式日志。

### 3. 本地加密会话升级至标准 RFC 2104 HMAC-SHA256（`IMB_FK_V2`）
- 基于现有 `sha2` crate 纯 Rust 实现标准 RFC 2104 `hmac_sha256`（零新增依赖），macOS/Unix 本地会话写入统一采用 `IMB_FK_V2`（AES-256-CBC Encrypt-then-HMAC-SHA256）。
- 读取路径 100% 向后兼容 `v1.3.4–v1.4.2` 的 `IMB_FK_V1` 密文，老用户无感平滑升级、零强制重登，后续保存自动迁移为 `IMB_FK_V2`。

### 工程与测试
- 全仓自动化单元测试扩充至 **107 项**（**73 项 Rust** + **34 项 Vitest**），新增 RFC 4231 官方 HMAC-SHA256 测试向量（Test Cases 1、2、3、6）、`IMB_FK_V1` 向后兼容解密测试、备份替换正常覆盖与失败回滚恢复测试、以及 22 组一起听 FSM 表驱动用例。

---

## Highlights (English)

- **Named-Enum FSM for Listen Together**: Refactored `SyncFsmState` into a named enum (`Idle | Active { generation, consecutive_errors }`), making illegal states unrepresentable at compile time. Room entry, exit, shutdown, and loop generation checks now flow exclusively through `transition_sync`, preventing stale loop callbacks from clobbering newer rooms; consolidated local broadcast helpers in `lib.rs`.
- **Audio & Storage Robustness**: Removed dead `StereoResampler::prev_frame`, added disconnect warning logs in `AudioEngine::send`, introduced shared backup-and-restore `replace_file_safely` for Windows overwrite safety across `storage/fs.rs` and `storage/audio_cache.rs`, and added `resolve_app_data_dir()` so encrypted sessions never silently fall back to `temp_dir`.
- **RFC 2104 HMAC-SHA256 Session Auth (`IMB_FK_V2`)**: Upgraded Unix/macOS Encrypt-then-MAC session files to standard pure-Rust HMAC-SHA256 (`IMB_FK_V2`) with zero new crates, while preserving 100% seamless decryption of legacy `IMB_FK_V1` sessions.
- **Verification**: Expanded automated test coverage to **107 tests** (**73 Rust** + **34 Vitest**), including official RFC 4231 test vectors, `IMB_FK_V1` backward compatibility, backup-replace recovery, and 22 table-driven Listen Together FSM cases.

---

## 升级方式 / Upgrade Guide

- **覆盖安装即可无损保留**当前网易云/QQ 登录会话（含旧版 `IMB_FK_V1` 密文自动兼容）、歌单缓存、主题壁纸与快捷键配置（升级前请先从系统托盘退出正在运行的旧版本）。
- **macOS**：下载 `Idle.Music.Box_1.4.3_universal.dmg` 拖入「应用程序」覆盖即可。
- **Windows**：下载 `Idle.Music.Box_1.4.3_x64-setup.exe` 或 `.msi` 直接覆盖安装。

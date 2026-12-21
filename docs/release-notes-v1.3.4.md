## ✨ Idle Music Box v1.3.4 更新说明

本次更新聚焦 **根治 macOS 钥匙串弹窗、音频/缓存错误边界修复与设置中心模块化拆分**，包含 **3 项核心更新**：

---

### 🔐 彻底消除 macOS 钥匙串反复弹窗
- **免弹窗本机加密存储**：针对开源无商业 Apple Developer ID 签名导致 macOS Login Keychain 每次更新/重编反复弹密码的问题，`src-tauri/src/netease/session_store.rs` 移除 `keyring` 依赖——**Windows 继续使用原生静默 DPAPI**，**macOS / Unix** 改用应用数据目录 `0o600` 仅当前用户可读的 `OsRng` 随机主密钥（`session_master.key`，进程内缓存）+ AES-256-CBC Encrypt-then-MAC 加密落盘，实现 0 弹窗静默续登（单测 `private_file_key_session_roundtrip_sets_0600_key_and_caches_in_memory`）。
- **老版本无弹窗平滑迁移**：检测到旧版 `IMB_KC_V1` Keychain 密文时不再访问系统钥匙串，自动清理旧密文并在启动时给出一次性提示引导重新扫码登录一次（单测 `load_session_distinguishes_empty_dir_from_corrupt_file_and_legacy_keychain`）。
- **契约与文档同步**：已同步更新 `docs/engineering/project-contract.md` 红线 B、双语 README 与官网说明。

### 🎧 音频引擎与磁盘缓存错误边界修复
- **区分真正 EOF 与解码异常**：`src-tauri/src/audio/decoder.rs` 抽出 `classify_packet_error`（附单测）并在 `AudioDeck` 记录不可恢复读取/解码错误；`engine.rs` 遇到解码异常时停止伪装自然切歌，直接复位播放状态并上报 `AudioEvent::Error`。
- **消除设备假播放与 Crossfade 提前 EOF 串音**：`engine.rs` 在 cpal 音频流异常且自动重连（含回退默认设备）失败时同步复位 `is_playing` 并报错；入轨提前 EOF 晋升分支清理 `active_fade`，防止旧曲残音混入下一首。
- **彻底回收崩溃残留 `.part` 文件**：`src-tauri/src/netease/cache.rs` 新增启动清扫 `sweep_stale_part_files()`（挂载于 `lib.rs` 启动流程），且 `clear_audio_cache()` 一并回收 `*.part`（单测 `sweep_and_clear_reclaim_stale_part_files`）。

### 🧩 拆分超千行 `SettingsModal.tsx` & 统一设置水合
- **组件解耦**：将原 1060 行 `src/components/SettingsModal.tsx` 拆分为 `ThemeWallpaperSection`、`GameGuardSection`、`ShortcutsSection`、`UpdateCenterSection` 四个独立子组件，主文件压缩至 552 行，同时移除重复定义的本地 `formatBytes`。
- **统一设置水合白名单**：抽离 `src/lib/settingsHydration.ts`（附 Vitest 单测 `src/lib/settingsHydration.test.ts`）统一视觉模式、主题预设、音质与壁纸滑块边界裁剪，`App.tsx` 与 `SettingsModal.tsx` 共用同一套校验逻辑。

---

### 🌐 English Summary — v1.3.4
- **Zero-Popup Local Session Encryption on macOS**: Removed `keyring` on macOS/Unix in favor of an `OsRng` per-user `0o600` master key (`session_master.key`, cached in memory) + AES-256-CBC Encrypt-then-MAC (`IMB_FK_V1`), eliminating repeated unsigned-build macOS Keychain prompts while keeping native silent **Windows DPAPI**. Legacy `IMB_KC_V1` blobs are cleared cleanly with a one-shot re-login notice; `project-contract.md`, READMEs, and website copy updated to match.
- **Audio & Disk Cache Error Boundary Hardening**: Separated genuine EOF from fatal decode/packet errors in `audio/decoder.rs` so failures surface via `AudioEvent::Error` instead of disguised auto-skip; reset `is_playing` on unrecoverable cpal stream failures; cleared `active_fade` on early-EOF track promotion; added startup `sweep_stale_part_files()` and included `.part` cleanup in `clear_audio_cache()`.
- **SettingsModal Split & Unified Settings Hydration**: Split the 1060-line `SettingsModal.tsx` into 4 focused subcomponents (bringing the host modal down to 552 lines), removed duplicate `formatBytes`, and unified settings allowlist validation/clamping in `src/lib/settingsHydration.ts` (with Vitest tests).

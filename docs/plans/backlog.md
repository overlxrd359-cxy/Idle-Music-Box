# Idle Music Box 待办池（Backlog）

本文件用于承接日常开发过程中冒出的新想法、非紧急优化或超出当前 Patch 小版本（2–3 项）容量上限的事项，防止正在开发的版本范围膨胀。

## 使用规则

- 任何未纳入当前版本规划的新点子，先记入此处，不顺手塞进正在进行的 Patch 提交。
- 规划下一个版本时，从此处挑选高价值条目进入 `docs/plans/vX.Y.Z-plan.md` 并补齐「预期效果 / 代价 / 风险与护栏」评估。
- 已合入或决定放弃的条目及时清理，保持清单轻便可读。

---

## 候选优化（Patch 小版本池，每版挑 2–3 项）

### 规划中：`v1.3.3`（macOS 钥匙串弹窗根治 + 剩余高优 Major：M-4 / M-5）
1. **彻底消除 macOS 钥匙串反复弹窗（会话存储方案调整 + 契约红线 B 更新）**
   - 根因：开源未购买 Apple Developer ID 商业签名（ad-hoc 签名每次发版/重编 CDHash 变化，导致「始终允许」失效），且 `session_store.rs` 未做内存密钥缓存，每次 `save_session` 重复触发 Keychain 弹窗。
   - 方案（已获维护者拍板）：Windows 继续使用静默原生 **DPAPI**；macOS 停用 Login Keychain（移除 `keyring` 依赖），改为应用目录 `0o600` 仅当前用户可读的随机主密钥（`OsRng`）+ AES-256-CBC Encrypt-then-MAC 加密落盘，并缓存进程内密钥实现 0 弹窗。
   - 护栏与文档：先同步更新 [`docs/engineering/project-contract.md`](../engineering/project-contract.md) 红线 B、双语 README 与官网说明；启动遇旧 Keychain 加密文件无法无弹窗解密时，清理旧密文并展示清晰的一次性「会话存储升级，请重新扫码登录（此后不再弹钥匙串密码）」提示。
2. **Store 层静默吞错收敛 + 歌词去负缓存 + 全局 `ErrorBoundary`（M-4 + 前端 Minor）**
   - 收敛 `useNeteaseStore.ts`（9 处 `.catch(() => [])`）、`usePlayerStore.ts`、`useListenTogetherStore.ts`、`useUpdateStore.ts` 与 `App.tsx` 启动水合吞错，确保 `authExpired` 触发清晰登录过期提示而非空列表。
   - 歌词拉取失败不写入 `lyricsCache`（避免整个会话永不重试）。
   - `src/main.tsx` 顶层接入 `ErrorBoundary`，渲染期崩溃提供可恢复界面而非白屏。
3. **整链删除“自建备用地址”死设置 + 文档声明口径收敛（M-5 + README Minor）**
   - 删除 `SettingsModal.tsx` 备用地址 UI、`tauri.ts` 封装、`lib.rs` 命令及 `client.rs` `custom_api_base` 字段（底层走原生 `weapi`/`eapi` 加密协议，与 REST 代理不兼容且存在 Cookie 泄露面）。
   - 双语 README 架构图中的裸数字补齐口径脚注；补充 macOS Gatekeeper / Windows SmartScreen 首次打开指引。

### 规划中：`v1.3.4`（M-6 补齐 + 音频/缓存错误边界 + 大组件拆分）
1. **重写 `listen_together/fsm.rs` 为真表驱动单测 + 补齐 Windows Tag 发布门禁（M-6 + CI Minor）**
   - 将 `sync_fsm_table_driven_transitions` 改写为 `(state, event, expected)` 用例表迭代，补齐 5 个未覆盖转移对（`HeartbeatCode(404)`、`StatusReply{488,true}`、`StatusReply{非200非488,true}`、`HeartbeatCode` 第 3 连错、死态不变量）。
   - `.github/workflows/release.yml` 的 `verify` job 补齐 `windows-latest` 矩阵，并为 `clippy` 补充 `--locked`。
2. **音频与缓存错误边界修复**
   - `audio/decoder.rs` 非 EOF/ResetRequired 解码错误走 `AudioEvent::Error` 上报，不冒充自然切歌。
   - `audio/engine.rs` cpal 流错误复位 `is_playing` 并上报；crossfade 中入轨提前 EOF 晋升分支清理 `active_fade` 防止串音。
   - `netease/cache.rs` 启动时清扫残留 `*.part`，`clear_audio_cache` 一并回收。
3. **拆分超千行 `SettingsModal.tsx`（1138 行）+ 统一设置水合**
   - 拆出壁纸工坊、更新中心、快捷键等独立子组件，主文件压回 400 行以内。
   - 抽取共享设置水合与白名单校验模块，删除 `SettingsModal.tsx` 重复定义的 `formatBytes`。

### 规划中：`v1.3.5`（安全校验与后台细节收口）
1. **安全校验、跨平台凭证纯函数测试与后台细节**
   - `import_custom_wallpaper` 补充来源路径 `canonicalize` 与校验。
   - `session_store.rs` 抽离 DPAPI blob 组装与 macOS 私有密钥加密为纯函数并补齐跨平台单测，测试名如实命名。
   - `state/scrobble.rs` 失败回滚 `scrobbled` 标志允许下轮重试一次；`game_guard/mod.rs` 潜行态降低轮询频率。

---

## 中长期特性（Minor 大版本池：`v1.4.0` 架构解耦）

- **`listen_together` 生命周期全权移交 FSM**：将进房/退房与 `generation` 失效纳入 FSM Event，移除 `mod.rs` 中直接覆写 `rt.state` 与仪式性 `let (_, _) = transition_sync(...)` 调用。
- **抽离通用 `util/fs.rs` 并打破模块依赖三环**：把 `app_data_dir` / `write_atomic_private` 迁出 `netease::session_store`，用事件/回调反转 `netease → state` 倒挂并解除 `state ↔ tray`、`tray ↔ game_guard` 依赖环。
- **拆分 `PlayerController` 上帝类型与统一一起听广播编排**：将在线解析、预载、scrobble 编排拆出独立协作者，合并 `state/mod.rs` 锁窗口；把 `lib.rs` 中 6 处重复的一起听本地广播样板收拢到控制器单点。

---

## 工程与基础设施改进（Nit 追踪池）

- **本地 Commit 签名**：开启 `git config commit.gpgsign true`（GPG 或 SSH Signing），保证后续提交带 `Verified` 标记。
- **音频 / 缓存 Nit**：清理或实现 `StereoResampler::prev_frame`；`AudioEngine::send` 通道关闭时记录日志；`touch_mtime` 失败记日志；Windows `cache.rs` rename 回退改先移备份再覆盖。
- **安全与加密 Nit**：`game_guard/mod.rs` 两处 Win32 `unsafe` 补 `// SAFETY:` 注释；`session_store.rs` MAC 升级为 HMAC-SHA256、主密钥直采 `OsRng`、Windows 回退文件 ACL 加固；数据目录解析失败显式报错而非静默回退 `temp_dir`；`eapi` 错误预览截断不把服务端响应体拼进 Toast。
- **状态与前端 Nit**：`SyncFsmState` 改命名枚举；`prev_track` 抽纯函数补测试；清理或消费 `usePlayerStore.error` 死字段；快照双入口按时间戳丢弃旧包。
- **CI / 文档口径 Nit**：`ci.yml` 补充 `cargo-audit` / `cargo-deny` 与 `tauri build` 校验；对齐双平台 `bench-stealth` CPU 测量方法论；修正 README 细节措辞（"64 KB 写缓冲"、"4+1 主题"、macOS `WKWebView`、scrobble `[25, 60]s` 阈值、双语对齐）；在 `workflow.md` 发版核对单补充“release notes 每条声明须标注证据位”。

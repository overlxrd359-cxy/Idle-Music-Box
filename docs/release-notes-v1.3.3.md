## ✨ Idle Music Box v1.3.3 更新说明

本次更新聚焦 **前端错误链路收口、清理死设置与双平台测试门禁**，包含 **3 项核心改进**：

---

### 🛡️ Store 层错误收敛、歌词去负缓存 & 全局 `ErrorBoundary`
- **收敛前端静默吞错**：重构 `src/stores/useNeteaseStore.ts`，移除 9 处 `.catch(() => [])` / `.catch(() => null)`，改为 `Promise.allSettled` 保留成功区块，并在遇到 `authExpired` 时清除过期用户态并弹出重新扫码提示，其余失败单次汇总 Toast（新增回归单测 `src/stores/useNeteaseStore.test.ts`）。
- **修复歌词负缓存**：`loadLyric` 在网络失败时不再把空数组写入 `lyricsCache`，避免单次抖动导致整场会话无法重新加载歌词。
- **启动水合可见化与防白屏**：`src/App.tsx` 读取设置或壁纸失败时弹出可见 Toast 提示，`usePlayerStore` / `useListenTogetherStore` / `useUpdateStore` 清理空 `catch`；`src/main.tsx` 顶层接入 `src/components/ErrorBoundary.tsx`，渲染异常时展示可恢复界面（Rust 音频继续播放）。

### 🧹 整链移除无效“自建备用地址”配置 & 统一文档口径
- **删除死设置**：全栈移除未接入 `weapi_post` / `eapi_post` 请求路径的 `custom_api_base` 配置项（`SettingsModal.tsx`、`src/lib/tauri.ts`、`src-tauri/src/lib.rs`、`src-tauri/src/netease/client.rs`），保留老版本会话 JSON 向上兼容反序列化。
- **对齐 README 架构图口径**：为 `README.md` 与 `README_zh.md` Mermaid 架构图中的潜行内存与 CPU 典型数字补齐与性能对比表一致的口径脚注。

### 🧪 一起听真表驱动 FSM 单测 & 双平台发布门禁
- **真表驱动状态机单测**：将 `src-tauri/src/netease/listen_together/fsm.rs` 中的 `sync_fsm_table_driven_transitions` 改写为 15 组 `(name, initial, event, expected_state, expected_effect)` 表驱动循环，补齐 `HeartbeatCode(404)`、`StatusReply { code: 488, in_room: true }`、`StatusReply { code: 500, in_room: true }`、`HeartbeatCode` 第 3 连错熔断与 `!in_room` 死态不变量覆盖。
- **补齐 Windows Tag 发布门禁**：`.github/workflows/release.yml` 的 `verify` job 升级为 `[macos-latest, windows-latest]` 双平台矩阵，并为 `.github/workflows/ci.yml` 与 `release.yml` 的 `cargo clippy` 统一加入 `--locked`。

---

### 🌐 English Summary — v1.3.3
- **Frontend Error Convergence, Lyric Retry & `ErrorBoundary`**: Replaced silent `.catch(() => [])` chains in `useNeteaseStore.ts` with `Promise.allSettled` + explicit `authExpired` / partial-failure Toast feedback (covered by `src/stores/useNeteaseStore.test.ts`); stopped caching failed lyric fetches as negative cache entries; surfaced startup hydration errors in `App.tsx`; wrapped `<App />` in `ErrorBoundary` to prevent blank screens on render exceptions.
- **Removed Dead Custom API Setting & Aligned Architecture Footnotes**: Removed the unused `custom_api_base` input, IPC commands, and session field end-to-end while preserving backward-compatible session deserialization; added benchmark methodology footnotes to the Mermaid architecture diagrams in `README.md` and `README_zh.md`.
- **True Table-Driven FSM Tests & Dual-OS Release Gate**: Rewrote `sync_fsm_table_driven_transitions` in `listen_together/fsm.rs` into a 15-case table-driven matrix covering 404/488/3rd-error circuit breaking and dead-state invariants; expanded `.github/workflows/release.yml` `verify` job to `[macos-latest, windows-latest]` and added `--locked` to Clippy in CI & Release workflows.

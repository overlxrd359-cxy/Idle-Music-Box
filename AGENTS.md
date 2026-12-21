# Idle Music Box

Idle Music Box 是面向游戏与专注场景的极致轻量纯 Rust 桌面音乐盒（Tauri 2 + Rust 音频/协议核心 + React/TypeScript 界面，无常驻 Node.js 进程，潜行销毁 WebView 后维持 ~10–15 MB 内存与 0% GPU 占用）。

## 开始工作

涉及代码修改、架构设计或版本规划的任务，按以下顺序建立上下文：

1. 阅读 [`docs/engineering/project-contract.md`](docs/engineering/project-contract.md)，确认产品边界和长期不可逾越红线。
2. 阅读 [`docs/engineering/task-routing.md`](docs/engineering/task-routing.md)，按任务定位代码入口与最低验证命令。
3. 涉及版本规划、范围切分或发版时，阅读 [`docs/engineering/workflow.md`](docs/engineering/workflow.md)。
4. 检查当前 Git 状态（`git branch --show-current`、`git rev-parse --short HEAD`、`git status --short`）；一切结论以当前工作区代码为准，不拿旧文档或历史结果替代当前事实。
5. 沿调用链阅读相邻代码和测试，确认模式后再动手修改。

任务开始后（非纯咨询/方案讨论），默认连续完成「侦察 → 定边界 → 实现 → 验证 → 修复 → 文档同步 → 最终检查」闭环，不在中间停下来等待说“继续”。只有遇到下方“何时需要确认”的高代价歧义时才暂停。

## 事实来源与冲突处理

| 来源 | 负责回答 |
| --- | --- |
| 当前用户任务与对应版本规划 | 本次目标、容量边界与明确不做项 |
| 当前 branch、HEAD、代码与测试 | 当前实现事实 |
| `docs/engineering/project-contract.md` | 长期产品红线与架构分层契约 |
| `docs/engineering/workflow.md` / `task-routing.md` | 规划、开发、发版流程与验证入口 |
| `docs/plans/*`、`docs/v1.1.0-plan.md` | 阶段性规划与历史记录，不代表当前已实现代码 |

当前任务、代码与项目契约出现实质冲突时，必须停下来向维护者说明冲突点与权衡，不凭猜测单方面打破红线。

## 版本与规划铁律（速记）

完整规则见 [`docs/engineering/workflow.md`](docs/engineering/workflow.md)：

- **更新说明图**：仅大版本（Minor / Major，如 `v1.4.0`、`v1.5.0`、`v2.0.0`）生成 `docs/promo-vX.Y.0.png`；Patch 小版本（如 `v1.3.2`）严禁生成更新说明图。
- **小版本容量红线**：每个 Patch 小版本（`vX.Y.Z`，`Z > 0`）严格只做 **2–3 项** 升级或修复，禁止堆叠任务；中途冒出的想法记入 [`docs/plans/backlog.md`](docs/plans/backlog.md)。
- **规划必填三要素**：编写版本/功能规划时，每一项更新必须明确列出 **预期实现效果、代价（内存/CPU/GPU/潜行影响/包体）、风险与护栏**（使用 [`docs/plans/TEMPLATE-plan.md`](docs/plans/TEMPLATE-plan.md)）。
- **更新亮点弹窗**：**每一次版本更新（包括 Patch 小版本）** 都会在升级后首次启动弹出 `WhatsNewModal`，必须同步更新 `src/data/releaseHighlights.ts`。

## 硬约束

- **尊重现有工作区**：仓库中可能存在未跟踪或未提交的本地素材（如 `docs/promo-*.png`、`promo-video/` 等），绝不回滚、删除或覆盖无关改动。
- **严控范围**：不顺手把 Backlog 或未来版本事项提前塞进当前改动。
- **零薄转发层**：内部重命名或架构调整应在同一变更中同步迁移全部调用方、测试和文档，不留无意义的薄兼容壳。
- **禁止静默吞错**：Rust 侧后台任务失败必须记录日志，不使用无理由的 `let _ =` 吞掉关键错误；前端异步调用统一走 `parseAppError` + `Toast`，禁止空 `catch {}`。
- **单文件体量**：Rust 与前端核心模块保持单一职责，单文件超过 ~1000 行时优先按领域拆分。

## 约束优先级：能编译器挡就编译器挡，不能再用 Lint / CI

规则能用工具机械检查的，就放到能表达它的**最强一层**，不靠口头提醒：

1. **编译器**：强类型错误（`AppError`）、显式状态机（如 `listen_together/fsm.rs`）、枚举替代魔法字符串、Strict TypeScript。
2. **Lint 与格式化**：Rust 侧 `cargo fmt --check` + `cargo clippy --all-targets -- -D warnings`；前端侧 `pnpm lint`（Biome）。例外必须写明原因注释（`#[expect(..., reason = "...")]` 或 `// biome-ignore ...: <reason>`）。
3. **脚本与 CI 守卫**：`pnpm check:release`（`scripts/check-release.mjs`）校验多文件版本号同步、`releaseHighlights.ts`、发版说明、官网同步和更新图红线；CI 跑全套双端检查。
4. **文档与 Review**：只承接工具无法自动检查的设计边界和双平台实机体感验收。

同类 Bug 在 Review 或测试中第二次出现时，必须在同一次修复中把防线加进最高可用层级（单测、Lint、脚本或契约文档）。

## 前后端分层速记

- **Rust 后端**（`src-tauri/src/`）：
  - `lib.rs`：Tauri Command 入口、参数校验与薄分发，不堆长业务流程。
  - `state/`：播放队列、持久化、Scrobble、睡眠定时与统一状态编排（唯一真相源）。
  - `audio/`：零 `unsafe` 解码、重采样、混音输出、设备热切换与本地标签解析。
  - `netease/`：加密、HTTP 客户端、解析、流式 LRU 缓存、OS 会话加密与一起听 FSM。
  - `tray/`、`game_guard/`、`media_controls/`、`shortcuts/`、`updater/`、`wallpaper/`、`shutdown.rs`：独立系统能力模块，统一接入 `ShutdownSignal`。
- **React 前端**（`src/`）：
  - `src/lib/tauri.ts` & `src/lib/errors.ts`：IPC 封装与统一错误解析。
  - `src/stores/` & `src/hooks/`：状态投影、乐观更新与跨模块协调。
  - `src/components/` & `src/views/`：纯展示与交互，不自建第二套播放时钟或绕过 `tauri.ts` 直调底层 IPC。

## 何时需要暂停确认

遇到以下情况先向维护者确认，不自行拍板：

- 本次改动会突破 Patch 小版本 **2–3 项** 容量上限，或需要把 Patch 升格为 Minor 大版本。
- 需要打破 `project-contract.md` 中的轻量化、隐私、安全或单一真相源红线。
- 涉及破坏性本地配置/缓存/会话迁移，或新增第三方外部依赖（Cargo crate / npm 包）。
- 涉及网易云高风控敏感接口，且 PoC 结果与预期方案不一致。

以下事项属于正常推进范围，无需反复请示：

- 在既定架构内选择文件命名与模块位置。
- 补齐对应单测、修复本次改动引发的 Biome / tsc / Clippy / 测试报错。
- 同步本次改动直接影响的工程文档或任务路由。

## 测试与交付标准

- 编译通过或单个单测变绿不代表验收完成。提交或发版前运行 `pnpm check:all` 及 `git diff --check`。
- 最终交付必须如实列出：**实际运行通过的命令**、**未运行的项及原因**（例如在 macOS 开发机上未实机验证 Windows 专属路径），绝不拿历史绿色结果充当当前证据。
- 实质性任务结束时做一次轻量自检：如果遇到了可复用的工程摩擦，顺手补进 `task-routing.md`、校验脚本或测试辅助中。

## 文档入口

- [产品契约与长期红线](docs/engineering/project-contract.md)
- [版本规划、开发与发版工作流](docs/engineering/workflow.md)
- [开发任务路由与验收矩阵](docs/engineering/task-routing.md)
- [版本规划模板](docs/plans/TEMPLATE-plan.md)
- [待办 Backlog](docs/plans/backlog.md)
- [贡献指南](CONTRIBUTING.md)
- [更新日志总索引](CHANGELOG.md)

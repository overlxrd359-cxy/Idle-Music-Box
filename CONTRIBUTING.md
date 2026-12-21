# Contributing to Idle Music Box

感谢你关注并参与 Idle Music Box！在提交 Issue、PR 或进行本地开发前，请先阅读 [产品契约与长期红线](docs/engineering/project-contract.md) 与 [工程工作流](docs/engineering/workflow.md)。

## 开发环境准备

- **Node.js**：推荐 `22.x`（与 CI 一致）
- **包管理器**：`pnpm`（CI 使用 `pnpm 10`，锁文件为 lockfile v9）
- **Rust 工具链**：仓库根目录的 [`rust-toolchain.toml`](rust-toolchain.toml) 会自动对齐 `stable` + `rustfmt` + `clippy`
- **Tauri 2 系统依赖**：Windows 需 MSVC Build Tools + WebView2；macOS 需 Xcode Command Line Tools

安装与启动：

```bash
pnpm install --frozen-lockfile
pnpm tauri dev
```

## 分支与提交规范

### 分支命名

- `feat/<short-topic>` — 新功能开发
- `fix/<short-topic>` — Bug 修复
- `refactor/<short-topic>` — 模块拆分或架构重构
- `docs/<short-topic>` — 文档与工程规范更新
- `chore/<short-topic>` — 构建、CI、依赖或发版维护

### Conventional Commits

提交信息统一采用 Conventional Commits，常用 `scope` 如下：

```text
feat(rust): add output device hot-switch and reconnect
feat(ui): add sleep timer popover to lyrics stage
fix(audio): prevent stale deck preload after queue clear
fix(netease): handle 488 room closed state in listen together
refactor(state): extract queue operations into dedicated module
style: format frontend codebase with biome
docs(engineering): add project contract and release workflow
chore(release): prepare v1.3.2 release notes, highlights, and website
```

- 建议按职责拆分为清晰、可独立回滚的原子提交（例如后端核心 / 前端 UI / 发版文档分离）。
- 禁止把无关的格式化改动混入业务修复提交。

## AI 辅助开发规范

欢迎负责任地使用 AI 编码助手阅读代码、编写实现、补充测试或做 Code Review，但**提交者本人对每一行合入的代码负全责**：

- 提交前必须理解改动意图、架构归属及其对潜行内存、隐私安全的影响。
- 对照当前代码和项目契约核查 AI 输出，不盲目接受未经验证的改动。
- 为新增或修改的行为补充自动化测试（Rust 单测 / Vitest）。
- 如实报告实际运行过的测试命令、已实机验证的平台以及尚未验证的部分。
- 严禁将任何个人 Cookie、密钥、本地凭据或未经授权的版权素材带入提交。

AI 协作的详细上下文与执行边界见根目录 [`AGENTS.md`](AGENTS.md)。

## 提交前本地门禁

提交 PR 或合入 `main` 前，请至少通过以下检查：

```bash
# 一键全量检查（Biome + TypeScript + Vitest + Vite build + Rust fmt/clippy/test + 发版元数据）
pnpm check:all

# 或按端分别执行
pnpm check:frontend
pnpm check:rust
pnpm check:release

# 如需自动修复前端格式与安全 lint 问题
pnpm lint:fix

# 检查空白符与冲突标记
git diff --check
```

涉及窗口、托盘、系统媒体控制、全局快捷键、DPAPI/Keychain 或潜行模式时，还需对照 [`docs/engineering/task-routing.md`](docs/engineering/task-routing.md) 完成对应平台的实机冒烟验证。

## 开源协议

本项目采用 [MIT License](LICENSE)。提交贡献即表示你同意你的代码按 MIT 协议开源。

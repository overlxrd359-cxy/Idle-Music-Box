# Idle Music Box 工程与版本工作流

本文定义 Idle Music Box 从**版本规划 → 开发实现 → 质量验证 → 正式发版 → 自迭代沉淀**的标准操作流程。产品红线见 [`project-contract.md`](project-contract.md)，模块入口与测试矩阵见 [`task-routing.md`](task-routing.md)。

---

## 1. 版本分级与容量规则（SemVer）

版本号严格遵循 `MAJOR.MINOR.PATCH`（如 `v1.4.0`、`v1.3.2`）：

| 版本类型 | 版本号示例 | 定位 | 单版任务容量 | 更新说明图 (`promo-*.png`) | `WhatsNewModal` 弹窗 |
| --- | --- | --- | --- | --- | --- |
| **大版本（Major）** | `v2.0.0` | 架构/交互范式重大演进或破坏性变更 | 独立里程碑规划 | **必须生成** `docs/promo-v2.0.0.png` | **自动弹出**（必更 `releaseHighlights.ts`） |
| **功能大版本（Minor）** | `v1.4.0`、`v1.5.0` | 成体系的新功能模块或重要底层升级 | 按模块规划，不无节制堆砌 | **必须生成** `docs/promo-vX.Y.0.png` | **自动弹出**（必更 `releaseHighlights.ts`） |
| **小版本（Patch）** | `v1.3.2`、`v1.3.3` | Bug 修复、细节打磨、小幅体验增强 | **严格限制 2–3 项** | **严禁生成** | **自动弹出**（必更 `releaseHighlights.ts`） |

### 硬约束补充

1. **小版本严禁堆任务**：每次 Patch 更新只做 **2–3 项**清晰可控的改动。如果规划或开发途中发现需求膨胀到 4 项以上或包含完整新模块，必须二选一：
   - 将多余条目移入 [`docs/plans/backlog.md`](../plans/backlog.md)，留到下一小版本；或
   - 经维护者确认后升格为 Minor 大版本（`vX.Y.0`）并走大版本流程。
2. **仅大版本产出更新说明图**：只有 `vX.Y.0` 需要生成 `docs/promo-vX.Y.0.png`；Patch 小版本不生成宣传/更新说明图（`scripts/check-release.mjs` 会自动拦截 Patch 版的 `promo-*.png`）。
3. **全版本弹窗提醒**：无论大版本还是小版本，覆盖安装升级后首次启动都会弹出 `WhatsNewModal`，因此每次发版都必须同步更新 `src/data/releaseHighlights.ts`。

---

## 2. 规划阶段规范（先评估，再写代码）

凡是 Minor/Major 大版本，或包含行为变化/跨模块修改的 Patch 版本，动手写代码前先在 `docs/plans/vX.Y.Z-plan.md` 写明规划（直接复制 [`docs/plans/TEMPLATE-plan.md`](../plans/TEMPLATE-plan.md)）。

### 每项更新必填字段

规划文档中的**每一项更新操作**都必须逐项写清：

1. **预期实现效果**：用户能直接感知到的变化 + 明确标注“本期不做”的边界。
2. **代价评估**：对亮窗开销、**潜行内存/GPU**、后台线程/定时唤醒、包体大小与维护复杂度的影响。
3. **风险与护栏**：隐私暴露面、网易云账号风控、跨平台（Windows / macOS）差异、状态竞态/回环，以及对应的强制护栏（熔断、防抖、降级、开关）。
4. **验收标准**：需要补齐的自动化单测 + 需要实机验证的场景。

### 高风险特性 PoC 门禁

凡涉及**网易云未文档化接口**、**新系统底层 API**（如 Windows Win32 / macOS AppKit / 音频驱动）或**高不确定性方案**时，实施顺序强制为：

```text
最小可验证 PoC -> 实测确认协议/权限行为 -> 若可行再进入正式开发与 UI -> 若不可行立即降级或止损
```

禁止在底层可行性未验证前大面积铺开 UI 和文档。

---

## 3. 日常开发执行闭环

```text
固定 Git 现场 -> 按 task-routing 读最小上下文 -> 定边界 -> 分批实现 -> 局部验证 -> 全量门禁 -> 文档同步 -> 交付报告
```

### 实施纪律

- **先看现场**：开工前确认当前分支、HEAD 和 `git status --short`，严禁覆盖或格式化无关的未提交改动。
- **按依赖方向分批推进**：
  1. 类型、错误码、IPC 契约或纯函数状态机
  2. Rust 核心实现与单元测试
  3. 前端 Store / Hook / 组件与 Vitest 单测
  4. 全量门禁检查与文档同步
- **聚焦验证先行，高风险必扩大**：迭代中优先跑单模块测试（如 `cargo test --manifest-path src-tauri/Cargo.toml --lib <filter>`、`pnpm exec vitest run <file>`），收尾前必须跑完 `pnpm check:all`。
- **机械防线优先**：发现任何可用类型系统、Clippy、Biome 或校验脚本兜底的规则，直接加进工具配置，不满足于口头约定。

---

## 4. 正式发版流程与核对单

每次准备发布 `vX.Y.Z` 时，按顺序逐项打勾（不得跳步）：

### Step 1：同步版本号与发版内容（7 处核心位置）

- [ ] [`package.json`](../../package.json) — `"version": "X.Y.Z"`
- [ ] [`src-tauri/Cargo.toml`](../../src-tauri/Cargo.toml)（及同步更新 `src-tauri/Cargo.lock`）— `version = "X.Y.Z"`
- [ ] [`src-tauri/tauri.conf.json`](../../src-tauri/tauri.conf.json) — `"version": "X.Y.Z"`
- [ ] [`src/data/releaseHighlights.ts`](../../src/data/releaseHighlights.ts) — 新增 `"X.Y.Z"` 弹窗亮点并更新兜底默认版本
- [ ] `docs/release-notes-vX.Y.Z.md` — 撰写中英双语更新说明（GitHub Actions `release.yml` 会自动读取该文件作为 Release 正文；**每条声明须核对对应代码文件或测试名，禁止无证据夸大**）
- [ ] [`CHANGELOG.md`](../../CHANGELOG.md)、[`README.md`](../../README.md)、[`README_zh.md`](../../README_zh.md) — 更新版本徽章与历史索引
- [ ] [`website/public/index.html`](../../website/public/index.html) — 更新顶部版本号、Badge 文案与更新日志 Tab

### Step 2：大版本专属事项（仅 `vX.Y.0`）

- [ ] 生成并核对更新说明图 `docs/promo-vX.Y.0.png`（Patch 版本跳过且严禁生成）
- [ ] 跑一次潜行性能基准采样（macOS 运行 `./scripts/bench-stealth.sh`，Windows 运行 `.\scripts\bench-stealth.ps1`），确认常驻内存未发生显著回退
- [ ] 将对应规划文档 `docs/plans/vX.Y.0-plan.md` 顶部状态更新为 `已发布`

### Step 3：本地全量门禁与冒烟验证

- [ ] 运行全量自动化检查：
  ```bash
  pnpm check:all
  git diff --check
  ```
- [ ] 大版本（`vX.Y.0`）额外运行带更新图硬校验的检查：
  ```bash
  node scripts/check-release.mjs --tag vX.Y.0 --require-promo
  ```
- [ ] 按 [`task-routing.md`](task-routing.md) 完成当前平台的 2 分钟核心冒烟验证，并记录尚未验证的另一平台清单

### Step 4：提交、打 Tag 与发布观察

- [ ] 将发版元数据整理为独立提交：`chore(release): prepare vX.Y.Z release notes, highlights, and website`
- [ ] 推送 `main` 并等待 CI 全绿
- [ ] 打上注解标签并推送触发 [`.github/workflows/release.yml`](../../.github/workflows/release.yml)：
  ```bash
  git tag -a vX.Y.Z -m "Release vX.Y.Z"
  git push origin vX.Y.Z
  ```
- [ ] 确认 Windows（`.exe` / `.msi`）与 macOS Universal（`.dmg`）构建产物全部成功挂载至 GitHub Release

---

## 5. 交付报告与自迭代闭环

### 交付说明模板

每次完成开发或发版准备，最终回复中应明确给出：

1. **改动摘要**：改变了哪些可观察行为或契约。
2. **验证证据**：实际跑过的命令及结果（例如 `pnpm check:all` 通过）。
3. **未验证边界**：明确列出因环境限制未实机验证的平台或场景（例如“Windows SMTC / DPAPI 待 Windows 实机验收”）。
4. **工作区说明**：确认保留了无关未提交文件。

### 自迭代闭环（踩坑必沉淀）

每完成一个版本或实质性修复后，快速复盘：

- 同一类 Bug 是否出现了第二次？→ 立即补单测、Lint 规则或 `scripts/check-release.mjs` 守卫。
- 某项排查是否反复翻找多个文件？→ 补充进 [`task-routing.md`](task-routing.md)。
- 只沉淀**已验证、会复发、影响后续任务**的规则，不把一次性偶发环境问题写进长期规范。

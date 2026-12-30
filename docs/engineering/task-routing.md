# 开发任务路由与验证矩阵

本表把常见开发任务直接映射到对应代码入口、必读约束和最低验证命令，减少每次从全仓盲搜。执行原则以 [`project-contract.md`](project-contract.md) 和 [`workflow.md`](workflow.md) 为准。

---

## 1. 模块任务路由

| 任务类型 | 先读 | 核心代码入口 | 最低验证 |
| --- | --- | --- | --- |
| **音频解码 / 混音 / 音质 / 设备热切** | [项目契约](project-contract.md)（红线 A、D） | `src-tauri/src/audio/{engine,decoder,resampler,devices,metadata}.rs` | `cargo test --manifest-path src-tauri/Cargo.toml --lib audio` + 实机切歌/调音量/拔插耳机 |
| **播放状态 / 多源队列 / 持久化 / 睡眠定时 / 打卡** | [项目契约](project-contract.md)（红线 C） | `src-tauri/src/state/{mod,online,queue,persistence,sleep_timer,scrobble,types,extensions}.rs`、`src/stores/usePlayerStore.ts` | Rust `state` 单测 + `pnpm check:frontend` + 潜行下切歌/倒计时验收 |
| **共享加密存储 / 多源流式 LRU 缓存** | [项目契约](project-contract.md)（红线 A、B） | `src-tauri/src/storage/{fs,session,audio_cache}.rs` | `cargo test --manifest-path src-tauri/Cargo.toml --lib storage` |
| **网易云接口 / 加密 / 解析** | [项目契约](project-contract.md)（红线 A、B） | `src-tauri/src/netease/{client,crypto,parser,models}.rs` | Rust `netease` 单测 + 断网/无版权/过期鉴权边界检查 |
| **QQ 音乐接口 / 签名 / 扫码 / 解析** | [项目契约](project-contract.md)（红线 A、B） | `src-tauri/src/qq/{client,sign,parser,models,albums,artists,daily,toplists,mutations,wx_login}.rs`、`src/stores/useQqStore.ts`、`src/lib/qqSession.ts` | Rust `qq` 单测 + `useQqStore.test.ts` + `qqSession.test.ts` + QQ/微信扫码、每日 30 首、排行榜与红心/歌单/专辑写回验证 |
| **网易云「一起听」** | [项目契约](project-contract.md)（红线 B） | `src-tauri/src/netease/listen_together/{mod,fsm}.rs`、`src/stores/useListenTogetherStore.ts`、`src/components/ListenTogetherModal.tsx` | Rust `listen_together` 状态机单测 + 建房/退房/异常码熔断验证 |
| **潜行模式 / 托盘 / 无边框顶栏 / 游戏守护** | [项目契约](project-contract.md)（红线 A） | `src-tauri/src/tray/mod.rs`、`src-tauri/src/game_guard/mod.rs`、`src-tauri/src/lib.rs`、`src-tauri/tauri.conf.json`、`src/components/Navbar.tsx` | `pnpm check:all` + 双平台潜行销毁与重建窗口参数一致性检查 |
| **系统媒体控制 / 全局快捷键 / 优雅退出** | [项目契约](project-contract.md)（红线 B、D） | `src-tauri/src/media_controls/mod.rs`、`src-tauri/src/shortcuts/mod.rs`、`src-tauri/src/shutdown.rs`、`src/lib/shortcuts.ts` | Rust 单测 + `pnpm test` + 潜行状态媒体键/快捷键与退出无残留检查 |
| **视觉主题 / 本地壁纸 DIY / 极光渲染 / 多样式播放器** | [项目契约](project-contract.md)（红线 A、B） | `src-tauri/src/wallpaper/mod.rs`、`src/components/visuals/*`、`src/lib/colorPalette.ts`、`src/components/{PlayerBar,LyricsStageModal,VinylTurntable,CommandPaletteModal}.tsx`、`src/stores/useAppStore.ts` | Rust `wallpaper` 单测 + `colorPalette.test.ts` + `pnpm check:frontend` + 失焦 0fps / 壁纸去 EXIF 验证 |
| **节日装扮 / 圣诞彩灯 / 「小uu」桌宠** | [项目契约](project-contract.md)（红线 A） | `src/components/christmas/*`、`src/lib/{holiday,petPosition}.ts`、`src/index.css`（`.xmas-*` 动画与 `.xmas-paused` 冻结）、`website/public/christmas.js` | `pnpm exec vitest run src/lib/petPosition.test.ts` + `pnpm check:frontend` + 失焦 / `lite` / 减弱动态下动画冻结验证 |
| **自动更新检查 / What's New 弹窗** | [工作流](workflow.md)（第 1 节） | `src-tauri/src/updater/mod.rs`、`src/data/releaseHighlights.ts`、`src/components/{UpdateModal,WhatsNewModal}.tsx`、`src/stores/useUpdateStore.ts` | Rust `updater` 单测 + `src/data/releaseHighlights.test.ts` + `pnpm check:release` |
| **前端页面 / 组件 / 弹窗 / 错误提示** | [项目契约](project-contract.md)（第 3 节）+ [UI 设计护栏](ui-guidelines.md) | `src/views/*`、`src/components/*`、`src/components/ui/*`、`src/lib/{tauri,errors,format,uiHelpers}.ts`、`src/stores/useToastStore.ts` | `pnpm check:frontend`（Biome + `tsc` + Vitest + Vite build） |
| **CI / Release / 发版元数据与官网** | [工作流](workflow.md)（第 4 节） | `.github/workflows/{ci,release}.yml`、`scripts/check-release.mjs`、`website/public/index.html`、`README*.md`、`CHANGELOG.md` | `pnpm check:all` + `git diff --check` |

---

## 2. 扩大验证的触发条件

出现以下任意一种改动时，**不能停在局部单测**，必须执行 `pnpm check:all` 并补充跨模块/实机验收：

- 修改 Tauri Command 签名、IPC 事件格式或 `AppError` 枚举变体。
- 修改 `src-tauri/tauri.conf.json`（窗口配置、CSP、权限、版本号）。
- 修改持久化 JSON 结构、缓存键规则或加密会话读写逻辑（必须验证老版本升级兼容）。
- 修改平台条件编译代码（`#[cfg(windows)]` / `#[cfg(target_os = "macos")]`）——必须明确标出另一平台待实机验证，并留意 CI 跨平台 Clippy 告警。
- 修改 `ShutdownSignal`、音频线程生命周期或潜行窗口销毁/重建链路。

---

## 3. 常用验证命令速查

```bash
# 全量门禁（推荐提交和发版前执行）
pnpm check:all

# 前端专项
pnpm lint                 # Biome 格式 + lint 检查
pnpm lint:fix             # Biome 自动修复格式与安全 lint
pnpm typecheck            # TypeScript 严格类型检查
pnpm test                 # Vitest 单元测试
pnpm build                # tsc + Vite 生产打包

# Rust 专项
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml --locked --lib

# 聚焦运行单个 Rust 模块测试
cargo test --manifest-path src-tauri/Cargo.toml --lib listen_together

# 发版一致性检查（pnpm 可能自动生成 pnpm-workspace.yaml，校验前先删除，否则 check:release 会拦截）
rm -f pnpm-workspace.yaml
pnpm check:release
node scripts/check-release.mjs --tag v1.4.0 --require-promo   # 大版本发版前

# 潜行 60 秒性能基准采样（大版本必跑）
./scripts/bench-stealth.sh                                    # macOS
.\scripts\bench-stealth.ps1 -DurationSeconds 60               # Windows
```

---

## 4. 发版前双平台 2 分钟冒烟清单

凡涉及核心播放、潜行、窗口或平台集成的改动，发版前按平台走一遍：

1. **冷启动与升级弹窗**：启动应用无报错；模拟/覆盖升级后首次启动弹出 `WhatsNewModal`，关闭后二次启动不再重复弹出。
2. **核心播控**：播放本地曲目与网易云在线曲目，测试暂停/继续、切歌、拖动进度、0ms 音量调节、Crossfade 与队列增删。
3. **潜行闭环**：点击潜行（或窗口 `×`）销毁 WebView 后音乐不断；测试系统托盘 Tooltip、全局快捷键、系统媒体键（Windows SMTC / macOS Now Playing）；再通过托盘或再次点击应用图标（单实例守护）唤回窗口，确认顶栏无边框/红绿灯布局无错位。
4. **隐私与容错**：确认未主动开启联网功能时无多余外联；测试无版权曲目自动跳过不会无限连跳。
5. **优雅退出**：从托盘选择彻底退出，确认进程完全结束、无残留后台线程或音频设备占用。

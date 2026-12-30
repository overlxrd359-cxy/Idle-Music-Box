# 前端 UI 设计与交互护栏（去 AI 味契约）

本文沉淀 Idle Music Box 前端的视觉与微交互不变量，确保后续迭代不回流「AI 模板味」与粗糙原生控件，同时严格守住 [`project-contract.md`](project-contract.md) 的轻量化与潜行 0% GPU 红线。

---

## 两条核心原则

1. **Let the layout do the explaining.**（让布局自己说话）
   - 靠空间留白、主次尺寸比例、对齐和极细分隔线建立层级，而非写长段说明书。
2. **Make it visual.**（能用画面讲清楚的，别用文字解释）
   - 样式选择用迷你线框/实时预览图，正在播放用动态音律条，定时状态用进度环，不靠文字补丁。

---

## 五条硬性禁用项

1. **禁止重复语义英文小标（Eyebrow）**：不在中文标题正上方堆砌 `DAILY TRACKS`、`NETEASE PLAYLIST` 等同义大写英文标签。
2. **禁止把工程架构词写进日常 UI**：不在队列、设置或弹窗文案里罗列 `纯 Rust`、`WebGL2`、`0fps`、`流式分块`、`0 MB` 等底层卖点。
3. **禁止三层及以上“框套框”**：弹窗和设置面板内部使用 `divide-y divide-white/[0.06]` 分隔线与留白分层，禁止 `rounded-3xl` 套 `rounded-2xl` 再套 `rounded-xl`。
4. **禁止直接裸露原生表单控件**：全仓开关、下拉选择、滑块统一复用 `src/components/ui/` 原语，不使用裸 `<input type="checkbox">`、`<select>` 或未定制轨道的 `<input type="range">`。
5. **禁止无重点贴标与霓虹发光**：曲目列表只通过 `<QualityBadge>` 标出 `Hi-Res` / `无损` / `FLAC` / `试听` / `VIP`，不铺常规 `HQ`；避免 `shadow-[0_0_*]` 霓虹小点和无意义的青紫多色渐变按钮，强调色统一走 `--theme-accent`。

---

## 共享原语清单（`src/components/ui/`）

| 组件 | 用途 | 性能护栏 |
| :--- | :--- | :--- |
| `NordicSwitch` | 布尔开关（替代原生 checkbox） | 纯 CSS `transform/width`，支持 `prefers-reduced-motion` |
| `NordicSelect` | 光学玻璃下拉框（替代原生 select） | 纯 DOM + 键盘无障碍，无 OS 白底菜单割裂 |
| `SegmentedControl` | 滑动毛玻璃胶囊分段/导航切换 | 单元素 `translate3d` + `ResizeObserver` |
| `PrecisionSlider` | 连续精度滑轨 & 离散磁吸刻度滑块 | 原生 `<input type="range">` 驱动，零额外依赖 |
| `WaveformSeekbar` | 全屏舞台确定性波形进度条 | 纯哈希轮廓 + 逐柱染色，零 FFT / 0% 闲置开销 |
| `PlayingEqualizer` | 列表与队列正在播放 3 柱音律条 | 纯 `scaleY` 合成，失焦/`.visual-lite`/减弱动态自动暂停 |
| `QualityBadge` | 高价值/异常音质标签过滤器 | 纯函数 [`resolveNotableQualityBadge`](../../src/lib/uiHelpers.ts) 兜底 |
| `StyleWireframes` | 底栏/舞台/画面动态迷你 SVG 线框 | 静态轻量 SVG |

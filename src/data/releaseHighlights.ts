export interface ReleaseHighlightItem {
  tag: string;
  title: string;
  description: string;
}

export interface ReleaseHighlightsEntry {
  version: string;
  headline: string;
  subtitle: string;
  items: ReleaseHighlightItem[];
}

export const RELEASE_HIGHLIGHTS: Record<string, ReleaseHighlightsEntry> = {
  "1.3.3": {
    version: "1.3.3",
    headline: "错误链路全面收敛、防白屏恢复与双平台发布门禁",
    subtitle:
      "清零全部高优工程审计项：消除前端静默吞错与歌词负缓存，移除无效备用地址配置，补齐真表驱动状态机单测与双平台门禁。",
    items: [
      {
        tag: "前端健壮",
        title: "收敛 Store 静默吞错、修复歌词负缓存 & 全局 ErrorBoundary",
        description:
          "网易云曲库加载不再把登录过期静默吞成空列表；歌词拉取失败不再固化为整会话空缓存；顶层接入 ErrorBoundary，渲染异常可一键恢复而非白屏。",
      },
      {
        tag: "诚实精简",
        title: "整链移除无效「自建备用地址」配置 & 统一文档口径",
        description:
          "彻底清理不参与 weapi/eapi 协议请求的死设置输入框与后端命令，降低配置误导与凭据风险；双语 README 架构图补齐性能口径脚注。",
      },
      {
        tag: "测试与门禁",
        title: "一起听真表驱动 FSM 单测 & 双平台 Tag 发布门禁",
        description:
          "一起听同步状态机测试重写为 15 组用例表驱动矩阵（覆盖 404/488/连错熔断/死态不变量）；Release 预检升级为 macOS + Windows 双平台矩阵并锁定 Clippy 依赖。",
      },
    ],
  },
  "1.3.2": {
    version: "1.3.2",
    headline: "日志可观测性、强类型错误链路与登录体验修复",
    subtitle:
      "一次专注工程健壮性的维护更新：打通本地滚动日志、消除字符串猜测分类，并修复扫码登录错误展示。",
    items: [
      {
        tag: "可观测性",
        title: "接入本地滚动日志与启动降级提醒",
        description:
          "集成 tauri-plugin-log（stderr + 2 MB 单文件轮转），让所有后台警告真正可见；会话解密失败、非原生密钥库回退与配置写盘失败均记录日志并原子落盘。",
      },
      {
        tag: "错误架构",
        title: "强类型 AppError 源头构造 & 业务码校验",
        description:
          "移除按中文子串猜测错误类型的逻辑，改为在错误产生处直接构造强类型变体（含独立 AudioError）；weapi_post 新增 301 登录过期与风控状态码识别。",
      },
      {
        tag: "登录体验",
        title: "修复扫码登录错误显示 [object Object]",
        description:
          "扫码弹窗接入统一 parseAppError 解析，并补齐 detail 缺失或非字符串时的分类默认中文兜底文案与单元测试。",
      },
    ],
  },
  "1.3.1": {
    version: "1.3.1",
    headline: "系统媒体控制、输出设备热切与日常听歌进阶",
    subtitle: "补齐系统级媒体融合、硬件热插拔容错与高频实用播控，依然保持 ~10–15 MB 极轻潜行体验。",
    items: [
      {
        tag: "系统融合",
        title: "Windows SMTC & macOS 正在播放集成",
        description:
          "当前曲目与封面直连任务栏、锁屏与 Xbox Game Bar 媒体浮窗（潜行销毁窗口后依然常驻有效），设置页附带独立隐私开关随时停播。",
      },
      {
        tag: "音频进阶",
        title: "输出设备热切换、断连自动重连 & 本地标签解析",
        description:
          "可在设置中自由切换耳机/音箱/外置声卡，拔出设备自动平滑回退不中断；导入本地 MP3/FLAC/M4A 自动解析 ID3/Vorbis 歌名歌手专辑并懒加载内嵌封面。",
      },
      {
        tag: "随心播控",
        title: "自定义全局快捷键 & 潜行级睡眠定时器",
        description:
          "全局快捷键支持设置页可视化录制改键与冲突检测；底栏与沉浸歌词页新增睡眠定时器（支持定时淡出或播完本曲暂停，潜行同样生效）。",
      },
      {
        tag: "电台与稳定",
        title: "私人 FM 自动续杯 / 垃圾桶 & 优雅退出回收",
        description:
          "播放私人 FM 快见底时自动续杯，新增「不喜欢/垃圾桶」一键切歌反馈；全后台线程与协程统一接入协作式退出信号。",
      },
    ],
  },
  "1.3.0": {
    version: "1.3.0",
    headline: "主题工坊、无损 FLAC 音质与架构焕新",
    subtitle: "更纯粹的极轻架构、更自由的桌面视觉美学，以及零内存峰值的无损听觉体验。",
    items: [
      {
        tag: "无损音质",
        title: "流式分块缓存 + 无损 FLAC / Hi-Res 切换",
        description:
          "在线音频下载升级为 64 KB 流式分块落盘，消除大文件内存峰值；设置页现已支持自由切换标准 / 极高 / 无损 FLAC / Hi-Res 音质。",
      },
      {
        tag: "视觉工坊",
        title: "5 套风格主题 + 本地静态壁纸 DIY",
        description:
          "新增纯黑黑胶、专辑流光、哑光硬朗与自定义静态壁纸模式；选图后自动压缩至 1920px 并剥离 EXIF 隐私元数据，支持自动取色与遮罩/模糊微调。",
      },
      {
        tag: "版本提示",
        title: "升级后首次启动「更新亮点弹窗」",
        description:
          "每次覆盖安装升级新版本后首次打开软件，自动用一页简洁卡片介绍本版新增与改进（纯本地记录，零静默外联），也可在设置页随时重看。",
      },
      {
        tag: "底层重构",
        title: "移除前端假状态与强类型错误架构",
        description:
          "彻底贯彻 Rust 唯一真相源，移除残留演示假时间轴；后端引入强类型 AppError 并拆分超大模块，含「一起听」显式状态机与核心自动化单测。",
      },
    ],
  },
};

export function getHighlightsForVersion(version: string): ReleaseHighlightsEntry {
  const clean = version.trim().replace(/^[vV]/, "");
  return (
    RELEASE_HIGHLIGHTS[clean] ?? {
      version: clean || "1.3.3",
      headline: `已更新至 v${clean || "1.3.3"}`,
      subtitle: "感谢持续使用 Idle Music Box，本次版本带来了体验优化与底层稳定性提升。",
      items: RELEASE_HIGHLIGHTS["1.3.3"].items,
    }
  );
}

/**
 * Determine whether to automatically show the What's New dialog on launch.
 * Pure local comparison (zero network calls).
 */
export function shouldShowWhatsNew(
  currentVersion: string,
  lastSeenVersion: string | null | undefined,
): boolean {
  const cur = currentVersion.trim().replace(/^[vV]/, "");
  if (!cur) return false;
  const seen = (lastSeenVersion ?? "").trim().replace(/^[vV]/, "");
  return seen !== cur;
}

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
          "彻底贯彻 Rust 唯一真相源，移除残留演示假时间轴；后端引入强类型 AppError 并拆分超大模块，含「一起听」显式状态机与完整自动化单测。",
      },
    ],
  },
};

export function getHighlightsForVersion(version: string): ReleaseHighlightsEntry {
  const clean = version.trim().replace(/^[vV]/, "");
  return (
    RELEASE_HIGHLIGHTS[clean] ?? {
      version: clean || "1.3.1",
      headline: `已更新至 v${clean || "1.3.1"}`,
      subtitle: "感谢持续使用 Idle Music Box，本次版本带来了体验优化与底层稳定性提升。",
      items: RELEASE_HIGHLIGHTS["1.3.1"].items,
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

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
      version: clean || "1.3.0",
      headline: `已更新至 v${clean || "1.3.0"}`,
      subtitle: "感谢持续使用 Idle Music Box，本次版本带来了体验优化与底层稳定性提升。",
      items: RELEASE_HIGHLIGHTS["1.3.0"].items,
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

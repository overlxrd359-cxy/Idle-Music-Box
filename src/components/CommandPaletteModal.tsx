import {
  ArrowRightLeft,
  CalendarHeart,
  Compass,
  Disc3,
  Ghost,
  Home,
  LayoutTemplate,
  Library,
  ListMusic,
  Maximize2,
  Moon,
  Palette,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { isTauriEnv, settingsApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useToastStore } from "@/stores/useToastStore";
import type { LyricsStageStyle, PlayerBarStyle, ThemePreset } from "@/types/music";

export interface PaletteCommand {
  id: string;
  group: string;
  label: string;
  keywords: string;
  badge?: string;
  icon: typeof Search;
  run: () => void;
}

export function filterPaletteCommands<T extends { label: string; keywords: string; group: string }>(
  items: readonly T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter(
    (it) =>
      it.label.toLowerCase().includes(q) ||
      it.keywords.toLowerCase().includes(q) ||
      it.group.toLowerCase().includes(q),
  );
}

export function CommandPaletteModal() {
  const isOpen = useAppStore((s) => s.isCommandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const navigate = useAppStore((s) => s.navigate);
  const activeProvider = useAppStore((s) => s.activeProvider);
  const setActiveProvider = useAppStore((s) => s.setActiveProvider);
  const themePreset = useAppStore((s) => s.themePreset);
  const setThemePreset = useAppStore((s) => s.setThemePreset);
  const playerBarStyle = useAppStore((s) => s.playerBarStyle);
  const setPlayerBarStyle = useAppStore((s) => s.setPlayerBarStyle);
  const lyricsStageStyle = useAppStore((s) => s.lyricsStageStyle);
  const setLyricsStageStyle = useAppStore((s) => s.setLyricsStageStyle);
  const petEnabled = useAppStore((s) => s.petEnabled);
  const setPetEnabled = useAppStore((s) => s.setPetEnabled);
  const isLyricsOpen = useAppStore((s) => s.isLyricsOpen);
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);
  const isQueueOpen = useAppStore((s) => s.isQueueOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);

  const showToast = useToastStore((s) => s.showToast);
  const { enterStealthMode, setSleepTimer } = useUnifiedPlayback();

  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const commands = useMemo<PaletteCommand[]>(() => {
    const patchSetting = (patch: Record<string, unknown>) => {
      if (!isTauriEnv()) return;
      void settingsApi
        .getSettings()
        .then((cfg) => settingsApi.saveSettings({ ...cfg, ...patch }))
        .catch((err) => {
          console.warn("Command palette failed to persist setting:", parseAppError(err).message);
        });
    };

    const switchTheme = (preset: ThemePreset, label: string) => {
      setThemePreset(preset);
      patchSetting({ themePreset: preset });
      showToast(`已切换主题：${label}`, "info", 1800);
    };

    const switchBar = (style: PlayerBarStyle, label: string) => {
      setPlayerBarStyle(style);
      patchSetting({ playerBarStyle: style });
      showToast(`已切换底栏样式：${label}`, "info", 1800);
    };

    const switchStage = (style: LyricsStageStyle, label: string) => {
      setLyricsStageStyle(style);
      patchSetting({ lyricsStageStyle: style });
      setLyricsOpen(true);
      showToast(`已切换全屏舞台：${label}`, "info", 1800);
    };

    const trimmed = query.trim();
    const list: PaletteCommand[] = [];

    if (trimmed) {
      list.push({
        id: "search-current",
        group: "直达搜索",
        label: `搜索「${trimmed}」（${activeProvider === "qq" ? "QQ 音乐" : "网易云音乐"}）`,
        keywords: `search 搜索 ${trimmed}`,
        badge: "Enter",
        icon: Search,
        run: () => navigate({ name: "search", query: trimmed }),
      });
    }

    list.push(
      // Quick Actions
      {
        id: "action-stealth",
        group: "常用操作",
        label: "进入潜行模式（销毁 WebView · ~12 MB）",
        keywords: "stealth qianxing 潜行 游戏 省内存",
        icon: Ghost,
        run: () => void enterStealthMode(),
      },
      {
        id: "action-provider",
        group: "常用操作",
        label: `切换音乐平台至 ${activeProvider === "qq" ? "网易云音乐" : "QQ 音乐"}`,
        keywords: "provider qq netease 网易云 平台 切换",
        icon: ArrowRightLeft,
        run: () => {
          const next = activeProvider === "qq" ? "netease" : "qq";
          setActiveProvider(next);
          showToast(`已切换至 ${next === "qq" ? "QQ 音乐" : "网易云音乐"} 工作区`, "info", 1800);
        },
      },
      {
        id: "action-lyrics",
        group: "常用操作",
        label: isLyricsOpen ? "收起全屏歌词舞台" : "展开全屏沉浸歌词舞台",
        keywords: "lyrics stage 歌词 全屏 L",
        badge: "L",
        icon: Maximize2,
        run: () => setLyricsOpen(!isLyricsOpen),
      },
      {
        id: "action-queue",
        group: "常用操作",
        label: isQueueOpen ? "关闭播放队列抽屉" : "打开播放队列（支持搜歌与排序）",
        keywords: "queue 队列 列表 Q",
        badge: "Q",
        icon: ListMusic,
        run: () => setQueueOpen(!isQueueOpen),
      },
      {
        id: "action-pet",
        group: "常用操作",
        label: petEnabled ? "隐藏「小uu」音乐桌宠" : "显示「小uu」音乐桌宠",
        keywords: "pet xiaouu 小uu 桌宠",
        icon: Sparkles,
        run: () => {
          const next = !petEnabled;
          setPetEnabled(next);
          patchSetting({ petEnabled: next });
          showToast(next ? "已唤醒「小uu」音乐桌宠" : "已隐藏「小uu」音乐桌宠", "info", 1800);
        },
      },
      {
        id: "action-sleep-30",
        group: "常用操作",
        label: "睡眠定时器：30 分钟后柔和淡出暂停",
        keywords: "sleep timer 30 睡眠 定时",
        icon: Moon,
        run: () => {
          void setSleepTimer("countdown", 30);
          showToast("已开启睡眠定时器：30 分钟后暂停", "success", 2200);
        },
      },
      {
        id: "action-sleep-after",
        group: "常用操作",
        label: "睡眠定时器：播完当前曲目后暂停",
        keywords: "sleep after track 播完本曲 睡眠",
        icon: Moon,
        run: () => {
          void setSleepTimer("afterTrack", null);
          showToast("已设定：播完当前曲目后自动暂停", "success", 2200);
        },
      },
      {
        id: "action-settings",
        group: "常用操作",
        label: "打开设置中心",
        keywords: "settings config 设置 偏好 主题",
        badge: "⌘,",
        icon: Settings,
        run: () => setSettingsOpen(true),
      },
      // Navigation
      {
        id: "nav-home",
        group: "页面导航",
        label: "前往首页",
        keywords: "home 首页",
        icon: Home,
        run: () => navigate({ name: "home" }),
      },
      {
        id: "nav-daily",
        group: "页面导航",
        label: activeProvider === "qq" ? "前往 QQ 每日 30 首推荐" : "前往网易云每日推荐",
        keywords: "daily 每日推荐 30首",
        icon: CalendarHeart,
        run: () => navigate({ name: "daily" }),
      },
      {
        id: "nav-explore",
        group: "页面导航",
        label: "前往发现广场 / 排行榜",
        keywords: "explore 发现 榜单 歌单",
        icon: Compass,
        run: () => navigate({ name: "explore" }),
      },
      {
        id: "nav-library",
        group: "页面导航",
        label: "前往我的音乐库",
        keywords: "library 音乐库 我喜欢 本地",
        icon: Library,
        run: () => navigate({ name: "library" }),
      },
      // Themes
      {
        id: "theme-aurora",
        group: "视觉主题",
        label: "主题：极光夜空（WebGL2 北极光 + 流星）",
        keywords: "theme aurora 极光 夜空 主题",
        badge: themePreset === "aurora" ? "当前" : undefined,
        icon: Palette,
        run: () => switchTheme("aurora", "极光夜空"),
      },
      {
        id: "theme-vinyl",
        group: "视觉主题",
        label: "主题：绯樱暮色（WebGL2 晚霞云海 + 樱瓣暖玻璃）",
        keywords: "theme sakura twilight sunset vinyl 绯樱 暮色 晚霞 日落 樱花 主题",
        badge: themePreset === "vinyl_obsidian" ? "当前" : undefined,
        icon: Palette,
        run: () => switchTheme("vinyl_obsidian", "绯樱暮色"),
      },
      {
        id: "theme-mesh",
        group: "视觉主题",
        label: "主题：流体唱片（WebGL2 随当前封面液态流光）",
        keywords: "theme album glow fluid mesh 流体 唱片 专辑 变色 液态 主题",
        badge: themePreset === "album_glow" ? "当前" : undefined,
        icon: Palette,
        run: () => switchTheme("album_glow", "流体唱片"),
      },
      {
        id: "theme-slate",
        group: "视觉主题",
        label: "主题：晨雾晴空（WebGL2 日光云海 · 瓷白浅色模式）",
        keywords: "theme morning mist light daylight 晨雾 晴空 浅色 白天 亮色 日光 主题",
        badge: themePreset === "matte_slate" ? "当前" : undefined,
        icon: Palette,
        run: () => switchTheme("matte_slate", "晨雾晴空"),
      },
      {
        id: "theme-wallpaper",
        group: "视觉主题",
        label: "主题：壁纸工坊 2.0（静态壁纸 + 智能提色）",
        keywords: "theme wallpaper diy 壁纸 主题",
        badge: themePreset === "custom_wallpaper" ? "当前" : undefined,
        icon: Palette,
        run: () => switchTheme("custom_wallpaper", "壁纸工坊"),
      },
      // Player Styles
      {
        id: "bar-classic",
        group: "播放器样式",
        label: "底栏样式：经典全宽玻璃栏",
        keywords: "player bar classic 经典 底栏 样式",
        badge: playerBarStyle === "classic" ? "当前" : undefined,
        icon: LayoutTemplate,
        run: () => switchBar("classic", "经典全宽栏"),
      },
      {
        id: "bar-floating",
        group: "播放器样式",
        label: "底栏样式：悬浮灵动岛",
        keywords: "player bar floating 悬浮 灵动岛 胶囊 底栏 样式",
        badge: playerBarStyle === "floating" ? "当前" : undefined,
        icon: LayoutTemplate,
        run: () => switchBar("floating", "悬浮灵动岛"),
      },
      {
        id: "bar-vinyl",
        group: "播放器样式",
        label: "底栏样式：黑胶紧凑条",
        keywords: "player bar vinyl 黑胶 紧凑 底栏 样式",
        badge: playerBarStyle === "vinyl" ? "当前" : undefined,
        icon: LayoutTemplate,
        run: () => switchBar("vinyl", "黑胶紧凑条"),
      },
      {
        id: "stage-editorial",
        group: "播放器样式",
        label: "全屏舞台：流体画报",
        keywords: "stage editorial 画报 全屏 歌词 样式",
        badge: lyricsStageStyle === "editorial" ? "当前" : undefined,
        icon: Disc3,
        run: () => switchStage("editorial", "流体画报"),
      },
      {
        id: "stage-vinyl",
        group: "播放器样式",
        label: "全屏舞台：拟真黑胶唱片机",
        keywords: "stage vinyl 黑胶 唱片机 唱针 全屏 样式",
        badge: lyricsStageStyle === "vinyl" ? "当前" : undefined,
        icon: Disc3,
        run: () => switchStage("vinyl", "黑胶唱片机"),
      },
      {
        id: "stage-focus",
        group: "播放器样式",
        label: "全屏舞台：大字专注模式",
        keywords: "stage focus 专注 大字 全屏 歌词 样式",
        badge: lyricsStageStyle === "focus" ? "当前" : undefined,
        icon: Disc3,
        run: () => switchStage("focus", "大字专注模式"),
      },
      {
        id: "stage-coverflow",
        group: "播放器样式",
        label: "全屏舞台：3D Coverflow 队列",
        keywords: "stage coverflow 3d 封面流 队列 样式",
        badge: lyricsStageStyle === "coverflow" ? "当前" : undefined,
        icon: Disc3,
        run: () => switchStage("coverflow", "3D Coverflow 队列"),
      },
    );

    return list;
  }, [
    query,
    activeProvider,
    themePreset,
    playerBarStyle,
    lyricsStageStyle,
    petEnabled,
    isLyricsOpen,
    isQueueOpen,
    navigate,
    enterStealthMode,
    setActiveProvider,
    setLyricsOpen,
    setQueueOpen,
    setPetEnabled,
    setSleepTimer,
    setSettingsOpen,
    setThemePreset,
    setPlayerBarStyle,
    setLyricsStageStyle,
    showToast,
  ]);

  const filtered = useMemo(() => filterPaletteCommands(commands, query), [commands, query]);
  const safeIndex = Math.min(selectedIdx, Math.max(0, filtered.length - 1));

  if (!isOpen) return null;

  const execute = (cmd: PaletteCommand | undefined) => {
    if (!cmd) return;
    setOpen(false);
    cmd.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-panel flex max-h-[68vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
          <Search className="theme-accent-text h-4 w-4 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIdx((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIdx((i) =>
                  filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0,
                );
              } else if (e.key === "Enter") {
                e.preventDefault();
                execute(filtered[safeIndex]);
              } else if (e.key === "Escape") {
                e.preventDefault();
                setOpen(false);
              }
            }}
            placeholder="输入歌名直搜，或搜索指令（主题、黑胶、悬浮岛、潜行、睡眠定时...）"
            className="w-full bg-transparent text-sm text-white placeholder-white/40 focus:outline-none"
          />
          <kbd className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/55">
            ESC
          </kbd>
        </div>

        {/* Filtered Results */}
        <div className="flex-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-white/45">没有匹配的快捷指令</p>
          ) : (
            <ul className="space-y-0.5">
              {filtered.map((cmd, idx) => {
                const Icon = cmd.icon;
                const selected = idx === safeIndex;
                return (
                  <li key={cmd.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onClick={() => execute(cmd)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition ${
                        selected ? "bg-white/14 text-white" : "text-white/75 hover:bg-white/8"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            selected ? "theme-accent-text" : "text-white/50"
                          }`}
                        />
                        <span className="truncate font-medium">{cmd.label}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {cmd.badge && (
                          <span className="theme-accent-pill rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                            {cmd.badge}
                          </span>
                        )}
                        <span className="text-[10px] text-white/35">{cmd.group}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/8 px-4 py-2 text-[10px] text-white/40">
          <span>↑↓ 选择 · Enter 执行 · Esc 关闭</span>
          <span>窗内快捷键：L 歌词 · Q 队列 · M 静音 · ↑↓ 音量</span>
        </div>
      </div>
    </div>
  );
}

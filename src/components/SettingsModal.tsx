import { useEffect, useState } from "react";
import {
  ArrowUpCircle,
  Gamepad2,
  HardDrive,
  Image as ImageIcon,
  Keyboard,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Speaker,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  isTauriEnv,
  neteaseApi,
  playerApi,
  settingsApi,
  wallpaperApi,
  type AppSettingsDto,
  type CacheStatsDto,
  type PlatformInfoDto,
  type WallpaperInfoDto,
} from "@/lib/tauri";
import { parseAppError } from "@/lib/errors";
import {
  DEFAULT_GLOBAL_SHORTCUTS,
  formatShortcutLabel,
  keyboardEventToShortcut,
} from "@/lib/shortcuts";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useToastStore } from "@/stores/useToastStore";
import { useUpdateStore } from "@/stores/useUpdateStore";
import type { AudioQualityLevel, ThemePreset } from "@/types/music";
import type {
  AudioOutputDeviceDto,
  GlobalShortcutsDto,
} from "@/types/player";

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const DEFAULT_SETTINGS: AppSettingsDto = {
  autoStealthOnGame: true,
  detectFullscreen: true,
  gameProcesses: [
    "League of Legends.exe",
    "VALORANT-Win64-Shipping.exe",
    "cs2.exe",
    "Cyberpunk2077.exe",
    "GenshinImpact.exe",
  ],
  defaultCrossfadeSecs: 3.0,
  persistPlaybackState: true,
  visualMode: "full",
  auroraAudioReactive: false,
  autoCheckUpdates: false,
  lastUpdateCheckMs: 0,
  audioQuality: "exhigh",
  themePreset: "aurora",
  wallpaperDim: 0.52,
  wallpaperBlur: 8.0,
  wallpaperAccent: null,
  lastSeenVersion: null,
  audioOutputDevice: null,
  systemMediaControls: true,
  shortcuts: DEFAULT_GLOBAL_SHORTCUTS,
};

const SHORTCUT_ITEMS: Array<{
  key: keyof GlobalShortcutsDto;
  label: string;
  hint: string;
}> = [
  { key: "playPause", label: "播放 / 暂停", hint: "硬件媒体播放键始终生效" },
  { key: "nextTrack", label: "下一首 (Crossfade)", hint: "硬件下一曲键始终生效" },
  { key: "prevTrack", label: "上一首", hint: "硬件上一曲键始终生效" },
  { key: "toggleStealth", label: "一键潜行 / 唤出窗口", hint: "全屏游戏内一键切出/收起" },
];

const THEME_PRESETS: Array<{
  key: ThemePreset;
  label: string;
  desc: string;
  preview: string;
}> = [
  {
    key: "aurora",
    label: "极光夜空",
    desc: "经典极光 + 流星氛围",
    preview:
      "linear-gradient(135deg, #0b1628 0%, #115e59 52%, #1d4ed8 100%)",
  },
  {
    key: "vinyl_obsidian",
    label: "黑胶黑曜",
    desc: "零动效深邃护眼纯黑",
    preview:
      "radial-gradient(circle at 30% 25%, #27272a 0%, #09090b 65%, #050507 100%)",
  },
  {
    key: "album_glow",
    label: "专辑漫反射",
    desc: "封面柔焦光晕随曲变换",
    preview:
      "linear-gradient(135deg, #1e1b4b 0%, #4c1d95 45%, #0f172a 100%)",
  },
  {
    key: "matte_slate",
    label: "磨砂雾灰",
    desc: "低对比度极简办公美学",
    preview:
      "linear-gradient(135deg, #1e293b 0%, #111827 55%, #0b0f17 100%)",
  },
  {
    key: "custom_wallpaper",
    label: "本地壁纸 DIY",
    desc: "静态图 + 智能提色",
    preview:
      "linear-gradient(135deg, #0f172a 0%, #0d9488 45%, #6366f1 100%)",
  },
];

const AUDIO_QUALITIES: Array<{
  key: AudioQualityLevel;
  label: string;
  badge: string;
  desc: string;
}> = [
  { key: "standard", label: "标准", badge: "128k", desc: "极省流量与磁盘" },
  { key: "exhigh", label: "极高", badge: "320k", desc: "默认均衡推荐" },
  { key: "lossless", label: "无损", badge: "FLAC", desc: "CD 级无损分块流式" },
  { key: "hires", label: "Hi-Res", badge: "24bit", desc: "母带解析，自动降级" },
];

const ACCENT_SWATCHES = [
  "#5eead4",
  "#38bdf8",
  "#818cf8",
  "#c084fc",
  "#f472b6",
  "#fbbf24",
];

export function SettingsModal() {
  const isOpen = useAppStore((s) => s.isSettingsOpen);
  const setOpen = useAppStore((s) => s.setSettingsOpen);
  const openWhatsNew = useAppStore((s) => s.openWhatsNew);
  const visualMode = useAppStore((s) => s.visualMode);
  const setVisualMode = useAppStore((s) => s.setVisualMode);
  const auroraAudioReactive = useAppStore((s) => s.auroraAudioReactive);
  const setAuroraAudioReactive = useAppStore((s) => s.setAuroraAudioReactive);
  const themePreset = useAppStore((s) => s.themePreset);
  const setThemePreset = useAppStore((s) => s.setThemePreset);
  const audioQuality = useAppStore((s) => s.audioQuality);
  const setAudioQuality = useAppStore((s) => s.setAudioQuality);
  const wallpaperDataUrl = useAppStore((s) => s.wallpaperDataUrl);
  const setWallpaperDataUrl = useAppStore((s) => s.setWallpaperDataUrl);
  const wallpaperDim = useAppStore((s) => s.wallpaperDim);
  const setWallpaperDim = useAppStore((s) => s.setWallpaperDim);
  const wallpaperBlur = useAppStore((s) => s.wallpaperBlur);
  const setWallpaperBlur = useAppStore((s) => s.setWallpaperBlur);
  const wallpaperAccent = useAppStore((s) => s.wallpaperAccent);
  const setWallpaperAccent = useAppStore((s) => s.setWallpaperAccent);

  const scrobble = usePlayerStore((s) => s.snapshot.scrobbleStatus);
  const stealthCount = usePlayerStore((s) => s.snapshot.stealthCount);
  const showToast = useToastStore((s) => s.showToast);
  const appVersion = useUpdateStore((s) => s.appVersion);
  const updateResult = useUpdateStore((s) => s.result);
  const checkingUpdates = useUpdateStore((s) => s.checking);
  const checkUpdates = useUpdateStore((s) => s.checkUpdates);
  const openDownloadPage = useUpdateStore((s) => s.openDownloadPage);

  const [settings, setSettings] = useState<AppSettingsDto>(DEFAULT_SETTINGS);
  const [platform, setPlatform] = useState<PlatformInfoDto | null>(null);
  const [cache, setCache] = useState<CacheStatsDto | null>(null);
  const [audioDevices, setAudioDevices] = useState<AudioOutputDeviceDto[]>([]);
  const [recordingShortcut, setRecordingShortcut] = useState<
    keyof GlobalShortcutsDto | null
  >(null);
  const [wallpaperInfo, setWallpaperInfo] = useState<WallpaperInfoDto | null>(
    null,
  );
  const [importingWp, setImportingWp] = useState(false);
  const [customApi, setCustomApi] = useState("");
  const [newProc, setNewProc] = useState("");
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!isOpen || !isTauriEnv()) return;
    void Promise.all([
      settingsApi.getSettings().then((cfg) => {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...cfg,
          shortcuts: {
            ...DEFAULT_GLOBAL_SHORTCUTS,
            ...(cfg.shortcuts ?? {}),
          },
        });
        setAuroraAudioReactive(Boolean(cfg.auroraAudioReactive));
        if (cfg.themePreset) setThemePreset(cfg.themePreset as ThemePreset);
        if (cfg.audioQuality) {
          setAudioQuality(cfg.audioQuality as AudioQualityLevel);
        }
        if (typeof cfg.wallpaperDim === "number") {
          setWallpaperDim(cfg.wallpaperDim);
        }
        if (typeof cfg.wallpaperBlur === "number") {
          setWallpaperBlur(cfg.wallpaperBlur);
        }
        setWallpaperAccent(cfg.wallpaperAccent ?? null);
      }),
      settingsApi.getPlatformInfo().then(setPlatform),
      settingsApi.getCacheStats().then(setCache),
      playerApi.listAudioOutputDevices().then(setAudioDevices),
      neteaseApi.getCustomApiBase().then((v) => setCustomApi(v ?? "")),
      wallpaperApi.getWallpaper().then((wp) => {
        setWallpaperInfo(wp);
        if (wp) setWallpaperDataUrl(wp.dataUrl);
      }),
    ]).catch((err) => {
      showToast(parseAppError(err).message, "error");
    });
  }, [
    isOpen,
    setAuroraAudioReactive,
    setThemePreset,
    setAudioQuality,
    setWallpaperDim,
    setWallpaperBlur,
    setWallpaperAccent,
    setWallpaperDataUrl,
    showToast,
  ]);

  useEffect(() => {
    if (!recordingShortcut) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setRecordingShortcut(null);
        return;
      }
      const combo = keyboardEventToShortcut(e);
      if (!combo) return;

      const targetKey = recordingShortcut;
      setRecordingShortcut(null);
      const prevSettings = settings;
      const nextSettings: AppSettingsDto = {
        ...settings,
        shortcuts: {
          ...settings.shortcuts,
          [targetKey]: combo,
        },
      };
      setSettings(nextSettings);
      if (isTauriEnv()) {
        void settingsApi
          .saveSettings(nextSettings)
          .then((saved) => {
            setSettings(saved);
            setSavedToast(true);
            window.setTimeout(() => setSavedToast(false), 1200);
          })
          .catch((err) => {
            setSettings(prevSettings);
            showToast(parseAppError(err).message, "error", 4000);
          });
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [recordingShortcut, settings, showToast]);

  if (!isOpen) return null;

  const persist = async (next: AppSettingsDto) => {
    const prev = settings;
    setSettings(next);
    if (isTauriEnv()) {
      try {
        const saved = await settingsApi.saveSettings(next);
        setSettings(saved);
        setSavedToast(true);
        window.setTimeout(() => setSavedToast(false), 1200);
      } catch (err) {
        setSettings(prev);
        showToast(parseAppError(err).message, "error");
      }
    }
  };

  const handleSelectTheme = (preset: ThemePreset) => {
    setThemePreset(preset);
    if (preset === "custom_wallpaper" && !wallpaperDataUrl && isTauriEnv()) {
      void wallpaperApi
        .getWallpaper()
        .then((wp) => {
          setWallpaperInfo(wp);
          if (wp) {
            setWallpaperDataUrl(wp.dataUrl);
            if (!wallpaperAccent) setWallpaperAccent(wp.accentHex);
          }
        })
        .catch(() => {});
    }
    void persist({ ...settings, themePreset: preset });
  };

  const handlePickWallpaper = async () => {
    if (!isTauriEnv() || importingWp) return;
    try {
      const picked = await wallpaperApi.pickImageFile();
      if (!picked) return;
      setImportingWp(true);
      const info = await wallpaperApi.importWallpaper(picked);
      setWallpaperInfo(info);
      setWallpaperDataUrl(info.dataUrl);
      setWallpaperAccent(info.accentHex);
      setThemePreset("custom_wallpaper");
      await persist({
        ...settings,
        themePreset: "custom_wallpaper",
        wallpaperAccent: info.accentHex,
      });
      showToast(
        `已导入壁纸（${info.width}×${info.height}）并自动提取主题色`,
        "success",
      );
    } catch (err) {
      showToast(parseAppError(err).message, "error", 4000);
    } finally {
      setImportingWp(false);
    }
  };

  const handleClearWallpaper = async () => {
    if (!isTauriEnv()) return;
    try {
      await wallpaperApi.clearWallpaper();
      setWallpaperInfo(null);
      setWallpaperDataUrl(null);
      setWallpaperAccent(null);
      await persist({
        ...settings,
        wallpaperAccent: null,
      });
      showToast("已清除自定义壁纸", "success");
    } catch (err) {
      showToast(parseAppError(err).message, "error");
    }
  };

  const handleSelectQuality = (quality: AudioQualityLevel) => {
    setAudioQuality(quality);
    void persist({ ...settings, audioQuality: quality }).then(() => {
      const item = AUDIO_QUALITIES.find((q) => q.key === quality);
      showToast(
        `音质偏好已切换为「${item?.label ?? quality}」，下一首起生效`,
        "info",
      );
    });
  };

  const addProcess = () => {
    const trimmed = newProc.trim();
    if (!trimmed) return;
    if (settings.gameProcesses.includes(trimmed)) {
      setNewProc("");
      return;
    }
    void persist({
      ...settings,
      gameProcesses: [...settings.gameProcesses, trimmed],
    });
    setNewProc("");
  };

  const removeProcess = (name: string) => {
    void persist({
      ...settings,
      gameProcesses: settings.gameProcesses.filter((p) => p !== name),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-panel flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold text-white">设置与游戏优化中心</h3>
            {savedToast && (
              <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                已保存
              </span>
            )}
          </div>
          <button
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm">
          {/* 0. Theme & Wallpaper Workshop */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-teal-300 uppercase">
              <Palette className="h-4 w-4" />
              视觉主题与壁纸工坊
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {THEME_PRESETS.map((item) => {
                const active = themePreset === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => handleSelectTheme(item.key)}
                    className={`cursor-pointer rounded-2xl p-2.5 text-left transition ${
                      active
                        ? "bg-white/16 ring-1 ring-teal-300/60"
                        : "bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    <div
                      className="mb-2 h-8 w-full rounded-xl border border-white/10"
                      style={{ background: item.preview }}
                    />
                    <p className="text-xs font-bold text-white">{item.label}</p>
                    <p className="mt-0.5 text-[11px] text-white/45">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Aurora sub-controls */}
            {themePreset === "aurora" && (
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: "full", label: "极光全效", desc: "动态极光 + 流星雨" },
                      { key: "balanced", label: "静态夜空", desc: "柔和极光无动画" },
                      { key: "lite", label: "极简省电", desc: "纯黑基底最低占用" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      onClick={() => {
                        setVisualMode(item.key);
                        void persist({ ...settings, visualMode: item.key });
                      }}
                      className={`cursor-pointer rounded-2xl p-3 text-left transition ${
                        visualMode === item.key
                          ? "bg-white/16 ring-1 ring-teal-300/50"
                          : "bg-white/5 hover:bg-white/10"
                      }`}
                    >
                      <p className="text-xs font-bold text-white">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/45">
                        {item.desc}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
                  <div>
                    <p className="font-semibold text-white">极光随音乐节奏律动</p>
                    <p className="text-xs text-white/50">
                      开启后背景极光将随歌曲低频鼓点起伏；默认关闭以保持静谧柔和的视觉观感
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={auroraAudioReactive}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      setAuroraAudioReactive(enabled);
                      void persist({
                        ...settings,
                        auroraAudioReactive: enabled,
                      });
                    }}
                    className="h-4 w-4 cursor-pointer accent-teal-400"
                  />
                </div>
              </div>
            )}

            {/* Custom Static Wallpaper DIY panel */}
            {themePreset === "custom_wallpaper" && (
              <div className="space-y-3.5 rounded-2xl border border-white/8 bg-white/5 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-18 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/12 bg-black/40">
                      {wallpaperDataUrl ? (
                        <img
                          src={wallpaperDataUrl}
                          alt="自定义壁纸预览"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="h-5 w-5 text-white/35" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white">
                        {wallpaperInfo
                          ? `已载入壁纸 (${wallpaperInfo.width}×${wallpaperInfo.height})`
                          : "选择本地静态壁纸（JPG / PNG / WebP）"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/45">
                        自动缩放至 ≤1920px 并清除 EXIF 元数据，零后台额外占用
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      disabled={importingWp}
                      onClick={() => void handlePickWallpaper()}
                      className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-white/90 disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {importingWp ? "处理中..." : "选择图片"}
                    </button>
                    {wallpaperDataUrl && (
                      <button
                        onClick={() => void handleClearWallpaper()}
                        className="cursor-pointer rounded-xl bg-white/10 p-1.5 text-white/65 transition hover:bg-rose-500/25 hover:text-rose-200"
                        title="清除壁纸"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-white/75">
                      <span>暗幕压暗度（保证可读性）</span>
                      <span className="font-mono text-white/55">
                        {Math.round(wallpaperDim * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={0.85}
                      step={0.01}
                      value={wallpaperDim}
                      onChange={(e) => setWallpaperDim(Number(e.target.value))}
                      onPointerUp={() =>
                        void persist({
                          ...settings,
                          wallpaperDim,
                        })
                      }
                      onKeyUp={() =>
                        void persist({
                          ...settings,
                          wallpaperDim,
                        })
                      }
                      className="w-full cursor-pointer accent-teal-400"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-white/75">
                      <span>高斯模糊强度</span>
                      <span className="font-mono text-white/55">
                        {Math.round(wallpaperBlur)} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={28}
                      step={1}
                      value={wallpaperBlur}
                      onChange={(e) => setWallpaperBlur(Number(e.target.value))}
                      onPointerUp={() =>
                        void persist({
                          ...settings,
                          wallpaperBlur,
                        })
                      }
                      onKeyUp={() =>
                        void persist({
                          ...settings,
                          wallpaperBlur,
                        })
                      }
                      className="w-full cursor-pointer accent-teal-400"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                  <span className="text-white/70">主题点缀色（自动提色 / 手动微调）</span>
                  <div className="flex items-center gap-1.5">
                    {wallpaperInfo?.accentHex && (
                      <button
                        onClick={() => {
                          setWallpaperAccent(wallpaperInfo.accentHex);
                          void persist({
                            ...settings,
                            wallpaperAccent: wallpaperInfo.accentHex,
                          });
                        }}
                        className="cursor-pointer rounded-lg bg-white/10 px-2 py-1 text-[11px] font-medium text-white/85 hover:bg-white/18"
                        title="恢复图片自动提取主色"
                      >
                        自动色
                      </button>
                    )}
                    {ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        onClick={() => {
                          setWallpaperAccent(hex);
                          void persist({ ...settings, wallpaperAccent: hex });
                        }}
                        className={`h-5 w-5 cursor-pointer rounded-full border transition ${
                          wallpaperAccent?.toLowerCase() === hex
                            ? "scale-110 border-white ring-2 ring-white/40"
                            : "border-white/20 hover:scale-105"
                        }`}
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                    <input
                      type="color"
                      value={wallpaperAccent ?? "#5eead4"}
                      onChange={(e) => {
                        const hex = e.target.value;
                        setWallpaperAccent(hex);
                        void persist({ ...settings, wallpaperAccent: hex });
                      }}
                      className="h-6 w-6 cursor-pointer rounded-md border border-white/15 bg-transparent"
                      title="自定义取色"
                    />
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 1. Windows Game Guard */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-teal-300 uppercase">
              <Gamepad2 className="h-4 w-4" />
              游戏自动潜行休眠
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
              <div>
                <p className="font-semibold text-white">进入游戏自动收起界面</p>
                <p className="text-xs text-white/50">
                  {platform?.gameGuardSupported
                    ? "游戏运行时自动释放界面内存与显卡占用，音乐持续播放"
                    : "该选项将在 Windows 电脑上自动生效"}
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoStealthOnGame}
                onChange={(e) =>
                  void persist({
                    ...settings,
                    autoStealthOnGame: e.target.checked,
                  })
                }
                className="h-4 w-4 cursor-pointer accent-teal-400"
              />
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
              <div>
                <p className="font-semibold text-white">自动识别全屏游戏</p>
                <p className="text-xs text-white/50">
                  检测到全屏游戏时自动切入极轻潜行模式
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.detectFullscreen}
                onChange={(e) =>
                  void persist({
                    ...settings,
                    detectFullscreen: e.target.checked,
                  })
                }
                className="h-4 w-4 cursor-pointer accent-teal-400"
              />
            </div>

            {/* Game Process Whitelist */}
            <div className="rounded-2xl bg-white/5 p-4">
              <p className="text-xs font-semibold text-white/85">
                窗口化游戏进程名单（检测到以下进程即自动潜行）
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {settings.gameProcesses.map((proc) => (
                  <span
                    key={proc}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 font-mono text-[11px] text-white/80"
                  >
                    {proc}
                    <button
                      onClick={() => removeProcess(proc)}
                      className="cursor-pointer text-white/45 hover:text-rose-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newProc}
                  onChange={(e) => setNewProc(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addProcess();
                  }}
                  placeholder="添加进程名，如 EldenRing.exe"
                  className="flex-1 rounded-lg bg-white/8 px-3 py-1.5 font-mono text-xs text-white placeholder-white/35 focus:outline-none"
                />
                <button
                  onClick={addProcess}
                  className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/14 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/22"
                >
                  <Plus className="h-3.5 w-3.5" />
                  添加
                </button>
              </div>
            </div>
          </section>

          {/* 2. Customizable Global Shortcuts */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-sky-300 uppercase">
                <Keyboard className="h-4 w-4" />
                自定义全局快捷键（全屏游戏 / 潜行模式均生效）
              </div>
              <button
                onClick={() => {
                  setRecordingShortcut(null);
                  void persist({
                    ...settings,
                    shortcuts: DEFAULT_GLOBAL_SHORTCUTS,
                  });
                }}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/8 px-2 py-1 text-[11px] font-medium text-white/70 transition hover:bg-white/15 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                恢复默认
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 rounded-2xl bg-white/5 p-4 text-xs sm:grid-cols-2">
              {SHORTCUT_ITEMS.map((sc) => {
                const isRecording = recordingShortcut === sc.key;
                const combo =
                  settings.shortcuts?.[sc.key] ?? DEFAULT_GLOBAL_SHORTCUTS[sc.key];
                return (
                  <div
                    key={sc.key}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white/90">{sc.label}</p>
                      <p className="truncate text-[10px] text-white/40">
                        {sc.hint}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        setRecordingShortcut(isRecording ? null : sc.key)
                      }
                      className={`shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-semibold transition ${
                        isRecording
                          ? "animate-pulse bg-sky-400/25 text-sky-200 ring-1 ring-sky-300/60"
                          : "bg-white/10 text-white/90 hover:bg-white/18"
                      }`}
                      title="点击后按下新组合键（Esc 取消）"
                    >
                      {isRecording ? "请按组合键..." : formatShortcutLabel(combo)}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. Audio Output, System Media Controls, Quality & Cache */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-indigo-300 uppercase">
              <HardDrive className="h-4 w-4" />
              音频输出、音质偏好与缓存
            </div>

            {/* Audio Output Device Selector + Auto-Reconnect */}
            <div className="space-y-2 rounded-2xl bg-white/5 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Speaker className="h-4 w-4 text-indigo-300" />
                  <div>
                    <p className="font-semibold text-white">音频输出设备（拔插自动重连）</p>
                    <p className="text-[11px] text-white/45">
                      支持指定扬声器 / 蓝牙耳机 / 外置声卡，拔出设备时自动平滑切回默认输出
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (!isTauriEnv()) return;
                    void playerApi
                      .listAudioOutputDevices()
                      .then((list) => {
                        setAudioDevices(list);
                        showToast(`已刷新 ${list.length} 个音频输出设备`, "info");
                      })
                      .catch((err) =>
                        showToast(parseAppError(err).message, "error"),
                      );
                  }}
                  className="shrink-0 cursor-pointer rounded-lg bg-white/10 p-1.5 text-white/75 transition hover:bg-white/18 hover:text-white"
                  title="刷新音频设备列表"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
              <select
                value={settings.audioOutputDevice ?? ""}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  void persist({
                    ...settings,
                    audioOutputDevice: val ? val : null,
                  });
                }}
                className="w-full cursor-pointer rounded-xl border border-white/10 bg-slate-900/90 px-3 py-2 text-xs text-white focus:border-indigo-400 focus:outline-none"
              >
                <option value="">跟随系统默认输出</option>
                {audioDevices.map((dev) => (
                  <option key={dev.name} value={dev.name}>
                    {dev.name}
                    {dev.isDefault ? "（系统默认）" : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* OS Media Controls (Windows SMTC / macOS Now Playing) */}
            <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
              <div>
                <p className="font-semibold text-white">
                  系统媒体控制中心（Windows SMTC / macOS 正在播放）
                </p>
                <p className="text-xs text-white/50">
                  在系统任务栏、锁屏与 Xbox Game Bar 展示当前曲目并响应切歌（关闭即停止广播）
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.systemMediaControls}
                onChange={(e) =>
                  void persist({
                    ...settings,
                    systemMediaControls: e.target.checked,
                  })
                }
                className="h-4 w-4 cursor-pointer accent-teal-400"
              />
            </div>

            <div className="space-y-2 rounded-2xl bg-white/5 p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-white/90">
                  优先播放音质（流式分块缓存，无损不涨内存）
                </p>
                <span className="text-[11px] text-white/45">
                  账号无权限时自动平滑降级
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {AUDIO_QUALITIES.map((q) => {
                  const active = audioQuality === q.key;
                  return (
                    <button
                      key={q.key}
                      onClick={() => handleSelectQuality(q.key)}
                      className={`cursor-pointer rounded-xl p-2.5 text-left transition ${
                        active
                          ? "bg-white/16 ring-1 ring-indigo-300/60"
                          : "bg-white/6 hover:bg-white/11"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-white">
                          {q.label}
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-200">
                          {q.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] text-white/45">{q.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
              <div>
                <p className="font-semibold text-white">本地磁盘音频缓存（上限 500 MB LRU）</p>
                <p className="text-xs text-white/50">
                  {cache
                    ? `已缓存 ${cache.fileCount} 首 · 占用 ${formatBytes(cache.totalBytes)}`
                    : "用于在桌面端提供零卡顿 Seek 与无缝连播"}
                </p>
              </div>
              <button
                onClick={async () => {
                  if (!isTauriEnv()) return;
                  try {
                    const updated = await settingsApi.clearAudioCache();
                    setCache(updated);
                    showToast("已清理本地音频缓存", "success");
                  } catch (err) {
                    showToast(parseAppError(err).message, "error");
                  }
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/85 transition hover:bg-rose-500/25 hover:text-rose-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                清理缓存
              </button>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
              <div>
                <p className="font-semibold text-white">记住上次播放队列与进度（断点续播）</p>
                <p className="text-xs text-white/50">
                  仅保存在本机应用目录、绝不上传；关闭后会立即清除本地播放记录
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.persistPlaybackState}
                onChange={(e) =>
                  void persist({
                    ...settings,
                    persistPlaybackState: e.target.checked,
                  })
                }
                className="h-4 w-4 cursor-pointer accent-teal-400"
              />
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
              <div>
                <p className="font-semibold text-white">本地播放记录隐私清理</p>
                <p className="text-xs text-white/50">
                  立即删除本机保存的上次队列、音量与进度记录
                </p>
              </div>
              <button
                onClick={async () => {
                  if (!isTauriEnv()) return;
                  try {
                    await playerApi.clearPersistedPlaybackState();
                    showToast("已清除本地播放记录", "success");
                  } catch (err) {
                    showToast(parseAppError(err).message, "error");
                  }
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/85 transition hover:bg-rose-500/25 hover:text-rose-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                清除记录
              </button>
            </div>
          </section>

          {/* 4. Scrobble Stats & Escape Hatch */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-emerald-300 uppercase">
              <ShieldCheck className="h-4 w-4" />
              听歌时长同步与逃生舱
            </div>
            <div className="space-y-3 rounded-2xl bg-white/5 p-4 text-xs">
              <p className="text-white/75">
                本次运行已潜行 <strong className="text-white">{stealthCount}</strong> 次 · 已同步网易云听歌{" "}
                <strong className="text-emerald-300">{scrobble.syncedCount}</strong> 首（约{" "}
                <strong className="text-emerald-300">
                  {Math.round(scrobble.syncedSecs / 60)}
                </strong>{" "}
                分钟）
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customApi}
                  onChange={(e) => setCustomApi(e.target.value)}
                  placeholder="可选：自建 NeteaseCloudMusicApi 备用地址（留空使用纯 Rust 原生直连）"
                  className="flex-1 rounded-lg bg-white/8 px-3 py-1.5 text-xs text-white placeholder-white/35 focus:outline-none"
                />
                <button
                  onClick={async () => {
                    if (!isTauriEnv()) return;
                    try {
                      await neteaseApi.setCustomApiBase(customApi || null);
                      setSavedToast(true);
                      window.setTimeout(() => setSavedToast(false), 1200);
                    } catch (err) {
                      showToast(parseAppError(err).message, "error");
                    }
                  }}
                  className="cursor-pointer rounded-lg bg-white/14 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/22"
                >
                  保存
                </button>
              </div>
            </div>
          </section>

          {/* 5. Version & Privacy-First Update Checker */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-teal-300 uppercase">
              <ArrowUpCircle className="h-4 w-4" />
              版本与软件更新
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/5 px-4 py-3">
              <div>
                <p className="font-semibold text-white">
                  当前版本 <span className="font-mono text-teal-300">v{appVersion}</span>
                  {updateResult?.hasUpdate && (
                    <span className="ml-2 rounded-md bg-teal-400/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-200">
                      发现 v{updateResult.latestVersion}
                    </span>
                  )}
                </p>
                <p className="text-xs text-white/50">
                  仅查询公开版本号，更新跳转浏览器下载覆盖安装，不丢登录与设置
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  onClick={() => {
                    setOpen(false);
                    openWhatsNew(false);
                  }}
                  className="flex cursor-pointer items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-teal-200 transition hover:bg-white/18"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  更新亮点
                </button>
                {updateResult?.hasUpdate && (
                  <button
                    onClick={() => void openDownloadPage()}
                    className="cursor-pointer rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:brightness-95"
                  >
                    去下载
                  </button>
                )}
                <button
                  disabled={checkingUpdates}
                  onClick={() => void checkUpdates(true)}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90 transition hover:bg-white/18 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${checkingUpdates ? "animate-spin" : ""}`}
                  />
                  {checkingUpdates ? "检查中..." : "检查更新"}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
              <div>
                <p className="font-semibold text-white">
                  启动时自动提醒新版本（默认关闭）
                </p>
                <p className="text-xs text-white/50">
                  开启后启动时每 24 小时最多检查 1 次 GitHub 公开版本；关闭即零静默联网
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoCheckUpdates}
                onChange={(e) =>
                  void persist({
                    ...settings,
                    autoCheckUpdates: e.target.checked,
                  })
                }
                className="h-4 w-4 cursor-pointer accent-teal-400"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

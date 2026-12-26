import { HardDrive, RefreshCw, ShieldCheck, Speaker, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { GameGuardSection } from "@/components/settings/GameGuardSection";
import { ShortcutsSection } from "@/components/settings/ShortcutsSection";
import { ThemeWallpaperSection } from "@/components/settings/ThemeWallpaperSection";
import { UpdateCenterSection } from "@/components/settings/UpdateCenterSection";
import { parseAppError } from "@/lib/errors";
import { formatBytes } from "@/lib/format";
import {
  DEFAULT_APP_SETTINGS,
  extractVisualSettings,
  normalizeAppSettings,
} from "@/lib/settingsHydration";
import { DEFAULT_GLOBAL_SHORTCUTS, keyboardEventToShortcut } from "@/lib/shortcuts";
import {
  type AppSettingsDto,
  type CacheStatsDto,
  isTauriEnv,
  type PlatformInfoDto,
  playerApi,
  settingsApi,
  type WallpaperInfoDto,
  wallpaperApi,
} from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useToastStore } from "@/stores/useToastStore";
import { useUpdateStore } from "@/stores/useUpdateStore";
import type { AudioQualityLevel, ThemePreset } from "@/types/music";
import type { AudioOutputDeviceDto, GlobalShortcutsDto } from "@/types/player";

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
  const holidayDecorMode = useAppStore((s) => s.holidayDecorMode);
  const setHolidayDecorMode = useAppStore((s) => s.setHolidayDecorMode);
  const holidaySnowEnabled = useAppStore((s) => s.holidaySnowEnabled);
  const setHolidaySnowEnabled = useAppStore((s) => s.setHolidaySnowEnabled);
  const petEnabled = useAppStore((s) => s.petEnabled);
  const setPetEnabled = useAppStore((s) => s.setPetEnabled);
  const playerBarStyle = useAppStore((s) => s.playerBarStyle);
  const setPlayerBarStyle = useAppStore((s) => s.setPlayerBarStyle);
  const lyricsStageStyle = useAppStore((s) => s.lyricsStageStyle);
  const setLyricsStageStyle = useAppStore((s) => s.setLyricsStageStyle);

  const scrobble = usePlayerStore((s) => s.snapshot.scrobbleStatus);
  const stealthCount = usePlayerStore((s) => s.snapshot.stealthCount);
  const showToast = useToastStore((s) => s.showToast);
  const appVersion = useUpdateStore((s) => s.appVersion);
  const updateResult = useUpdateStore((s) => s.result);
  const checkingUpdates = useUpdateStore((s) => s.checking);
  const checkUpdates = useUpdateStore((s) => s.checkUpdates);
  const openDownloadPage = useUpdateStore((s) => s.openDownloadPage);

  const [settings, setSettings] = useState<AppSettingsDto>(DEFAULT_APP_SETTINGS);
  const [platform, setPlatform] = useState<PlatformInfoDto | null>(null);
  const [cache, setCache] = useState<CacheStatsDto | null>(null);
  const [audioDevices, setAudioDevices] = useState<AudioOutputDeviceDto[]>([]);
  const [recordingShortcut, setRecordingShortcut] = useState<keyof GlobalShortcutsDto | null>(null);
  const [wallpaperInfo, setWallpaperInfo] = useState<WallpaperInfoDto | null>(null);
  const [importingWp, setImportingWp] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!isOpen || !isTauriEnv()) return;
    void Promise.all([
      settingsApi.getSettings().then((cfg) => {
        const normalized = normalizeAppSettings(cfg);
        const visual = extractVisualSettings(normalized);
        setSettings(normalized);
        setVisualMode(visual.visualMode);
        setAuroraAudioReactive(visual.auroraAudioReactive);
        setThemePreset(visual.themePreset);
        setAudioQuality(visual.audioQuality);
        setWallpaperDim(visual.wallpaperDim);
        setWallpaperBlur(visual.wallpaperBlur);
        setWallpaperAccent(visual.wallpaperAccent);
        setHolidayDecorMode(visual.holidayDecorMode);
        setHolidaySnowEnabled(visual.holidaySnowEnabled);
        setPetEnabled(visual.petEnabled);
        setPlayerBarStyle(visual.playerBarStyle);
        setLyricsStageStyle(visual.lyricsStageStyle);
      }),
      settingsApi.getPlatformInfo().then(setPlatform),
      settingsApi.getCacheStats().then(setCache),
      playerApi.listAudioOutputDevices().then(setAudioDevices),
      wallpaperApi.getWallpaper().then((wp) => {
        setWallpaperInfo(wp);
        if (wp) setWallpaperDataUrl(wp.dataUrl);
      }),
    ]).catch((err) => {
      showToast(parseAppError(err).message, "error");
    });
  }, [
    isOpen,
    setVisualMode,
    setAuroraAudioReactive,
    setThemePreset,
    setAudioQuality,
    setWallpaperDim,
    setWallpaperBlur,
    setWallpaperAccent,
    setHolidayDecorMode,
    setHolidaySnowEnabled,
    setPetEnabled,
    setPlayerBarStyle,
    setLyricsStageStyle,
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
            setSettings(normalizeAppSettings(saved));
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
        setSettings(normalizeAppSettings(saved));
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
        .catch((err) => {
          showToast(`自定义壁纸加载失败：${parseAppError(err).message}`, "error");
        });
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
      showToast(`已导入壁纸（${info.width}×${info.height}）并自动提取主题色`, "success");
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
      showToast(`音质偏好已切换为「${item?.label ?? quality}」，下一首起生效`, "info");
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
            type="button"
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm">
          <ThemeWallpaperSection
            themePreset={themePreset}
            visualMode={visualMode}
            auroraAudioReactive={auroraAudioReactive}
            wallpaperInfo={wallpaperInfo}
            wallpaperDataUrl={wallpaperDataUrl}
            wallpaperDim={wallpaperDim}
            wallpaperBlur={wallpaperBlur}
            wallpaperAccent={wallpaperAccent}
            holidayDecorMode={holidayDecorMode}
            holidaySnowEnabled={holidaySnowEnabled}
            petEnabled={petEnabled}
            playerBarStyle={playerBarStyle}
            lyricsStageStyle={lyricsStageStyle}
            importingWp={importingWp}
            onSelectTheme={handleSelectTheme}
            onSelectVisualMode={(mode) => {
              setVisualMode(mode);
              void persist({ ...settings, visualMode: mode });
            }}
            onToggleAudioReactive={(enabled) => {
              setAuroraAudioReactive(enabled);
              void persist({ ...settings, auroraAudioReactive: enabled });
            }}
            onSelectHolidayMode={(mode) => {
              setHolidayDecorMode(mode);
              void persist({ ...settings, holidayDecorMode: mode });
            }}
            onToggleHolidaySnow={(enabled) => {
              setHolidaySnowEnabled(enabled);
              void persist({ ...settings, holidaySnowEnabled: enabled });
            }}
            onTogglePetEnabled={(enabled) => {
              setPetEnabled(enabled);
              void persist({ ...settings, petEnabled: enabled });
            }}
            onSelectPlayerBarStyle={(style) => {
              setPlayerBarStyle(style);
              void persist({ ...settings, playerBarStyle: style });
            }}
            onSelectLyricsStageStyle={(style) => {
              setLyricsStageStyle(style);
              void persist({ ...settings, lyricsStageStyle: style });
            }}
            onPickWallpaper={() => void handlePickWallpaper()}
            onClearWallpaper={() => void handleClearWallpaper()}
            onChangeDim={setWallpaperDim}
            onCommitDim={(dim) => void persist({ ...settings, wallpaperDim: dim })}
            onChangeBlur={setWallpaperBlur}
            onCommitBlur={(blur) => void persist({ ...settings, wallpaperBlur: blur })}
            onSelectAccent={(hex) => {
              setWallpaperAccent(hex);
              void persist({ ...settings, wallpaperAccent: hex });
            }}
          />

          <GameGuardSection
            settings={settings}
            platform={platform}
            onPersist={(next) => void persist(next)}
          />

          <ShortcutsSection
            shortcuts={settings.shortcuts}
            recordingShortcut={recordingShortcut}
            onToggleRecord={setRecordingShortcut}
            onResetDefaults={() => {
              setRecordingShortcut(null);
              void persist({
                ...settings,
                shortcuts: DEFAULT_GLOBAL_SHORTCUTS,
              });
            }}
          />

          {/* Audio Output, System Media Controls, Quality & Cache */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-indigo-300 uppercase">
              <HardDrive className="h-4 w-4" />
              音频输出、音质偏好与缓存
            </div>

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
                  type="button"
                  onClick={() => {
                    if (!isTauriEnv()) return;
                    void playerApi
                      .listAudioOutputDevices()
                      .then((list) => {
                        setAudioDevices(list);
                        showToast(`已刷新 ${list.length} 个音频输出设备`, "info");
                      })
                      .catch((err) => showToast(parseAppError(err).message, "error"));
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
                <span className="text-[11px] text-white/45">账号无权限时自动平滑降级</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {AUDIO_QUALITIES.map((q) => {
                  const active = audioQuality === q.key;
                  return (
                    <button
                      type="button"
                      key={q.key}
                      onClick={() => handleSelectQuality(q.key)}
                      className={`cursor-pointer rounded-xl p-2.5 text-left transition ${
                        active
                          ? "bg-white/16 ring-1 ring-indigo-300/60"
                          : "bg-white/6 hover:bg-white/11"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-white">{q.label}</span>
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
                type="button"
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
                <p className="text-xs text-white/50">立即删除本机保存的上次队列、音量与进度记录</p>
              </div>
              <button
                type="button"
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

          {/* Scrobble & Stealth Stats */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-emerald-300 uppercase">
              <ShieldCheck className="h-4 w-4" />
              潜行统计与听歌时长同步
            </div>
            <div className="rounded-2xl bg-white/5 p-4 text-xs">
              <p className="text-white/75">
                本次运行已潜行 <strong className="text-white">{stealthCount}</strong> 次 ·
                已同步网易云听歌{" "}
                <strong className="text-emerald-300">{scrobble.syncedCount}</strong> 首（约{" "}
                <strong className="text-emerald-300">{Math.round(scrobble.syncedSecs / 60)}</strong>{" "}
                分钟）
              </p>
            </div>
          </section>

          <UpdateCenterSection
            appVersion={appVersion}
            updateResult={updateResult}
            checkingUpdates={checkingUpdates}
            autoCheckUpdates={settings.autoCheckUpdates}
            onOpenWhatsNew={() => {
              setOpen(false);
              openWhatsNew(false);
            }}
            onOpenDownloadPage={() => void openDownloadPage()}
            onCheckUpdates={() => void checkUpdates(true)}
            onToggleAutoCheck={(enabled) =>
              void persist({
                ...settings,
                autoCheckUpdates: enabled,
              })
            }
          />
        </div>
      </div>
    </div>
  );
}

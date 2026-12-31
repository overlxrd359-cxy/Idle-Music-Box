import {
  ArrowUpCircle,
  Gamepad2,
  Keyboard,
  Palette,
  RefreshCw,
  Speaker,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { GameGuardSection } from "@/components/settings/GameGuardSection";
import { ShortcutsSection } from "@/components/settings/ShortcutsSection";
import { ThemeWallpaperSection } from "@/components/settings/ThemeWallpaperSection";
import { UpdateCenterSection } from "@/components/settings/UpdateCenterSection";
import { NordicSelect } from "@/components/ui/NordicSelect";
import { NordicSwitch } from "@/components/ui/NordicSwitch";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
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

type SettingsTab = "appearance" | "audio" | "game" | "shortcuts" | "about";

const SETTINGS_TABS: ReadonlyArray<{
  key: SettingsTab;
  label: string;
  Icon: typeof Palette;
}> = [
  { key: "appearance", label: "外观与舞台", Icon: Palette },
  { key: "audio", label: "播放与音质", Icon: Speaker },
  { key: "game", label: "游戏潜行", Icon: Gamepad2 },
  { key: "shortcuts", label: "快捷键", Icon: Keyboard },
  { key: "about", label: "关于与更新", Icon: ArrowUpCircle },
];

const AUDIO_QUALITIES: ReadonlyArray<{
  key: AudioQualityLevel;
  label: string;
}> = [
  { key: "standard", label: "标准 128k" },
  { key: "exhigh", label: "极高 320k" },
  { key: "lossless", label: "无损 FLAC" },
  { key: "hires", label: "Hi-Res" },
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
  const glassOpacity = useAppStore((s) => s.glassOpacity);
  const setGlassOpacity = useAppStore((s) => s.setGlassOpacity);

  const scrobble = usePlayerStore((s) => s.snapshot.scrobbleStatus);
  const stealthCount = usePlayerStore((s) => s.snapshot.stealthCount);
  const showToast = useToastStore((s) => s.showToast);
  const appVersion = useUpdateStore((s) => s.appVersion);
  const updateResult = useUpdateStore((s) => s.result);
  const checkingUpdates = useUpdateStore((s) => s.checking);
  const checkUpdates = useUpdateStore((s) => s.checkUpdates);
  const openDownloadPage = useUpdateStore((s) => s.openDownloadPage);

  const [activeTab, setActiveTab] = useState<SettingsTab>("appearance");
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
        setGlassOpacity(visual.glassOpacity);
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
    setGlassOpacity,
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
      showToast("已应用壁纸并提取主题色", "success");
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
      showToast(`音质已设为 ${item?.label ?? quality}，下一首生效`, "info");
    });
  };

  const activeTitle = SETTINGS_TABS.find((t) => t.key === activeTab)?.label ?? "设置";

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass-panel surface-enter flex h-[min(630px,84vh)] w-full max-w-3xl overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Navigation Sidebar */}
        <aside className="flex w-44 shrink-0 flex-col justify-between border-r border-white/[0.07] bg-white/[0.02] p-3">
          <div>
            <h3 className="px-2.5 pt-1.5 pb-3 text-sm font-bold text-white">设置</h3>
            <nav className="space-y-1" aria-label="设置分类">
              {SETTINGS_TABS.map(({ key, label, Icon }) => {
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={`relative flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? "bg-white/12 text-white"
                        : "text-white/55 hover:bg-white/[0.06] hover:text-white/90"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "theme-accent-text" : "text-white/45"
                      }`}
                    />
                    <span className="truncate">{label}</span>
                    {key === "about" && updateResult?.hasUpdate && (
                      <span className="theme-progress-fill ml-auto h-1.5 w-1.5 rounded-full" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center justify-between px-2.5 py-1 text-[11px] text-white/40">
            <span className="font-mono">v{appVersion}</span>
            {savedToast && <span className="theme-accent-text font-medium">已保存</span>}
          </div>
        </aside>

        {/* Right Focused Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-6 py-4">
            <h4 className="text-sm font-bold text-white">{activeTitle}</h4>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer rounded-lg p-1.5 text-white/55 transition hover:bg-white/10 hover:text-white"
              aria-label="关闭设置"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {activeTab === "appearance" && (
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
                glassOpacity={glassOpacity}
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
                onChangeGlassOpacity={setGlassOpacity}
                onCommitGlassOpacity={(opacity) =>
                  void persist({ ...settings, glassOpacity: opacity })
                }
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
            )}

            {activeTab === "audio" && (
              <div className="divide-y divide-white/[0.06]">
                {/* Output Device */}
                <div className="space-y-2.5 pb-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">输出设备</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isTauriEnv()) return;
                        void playerApi
                          .listAudioOutputDevices()
                          .then((list) => {
                            setAudioDevices(list);
                            showToast(`已刷新 ${list.length} 个音频设备`, "info");
                          })
                          .catch((err) => showToast(parseAppError(err).message, "error"));
                      }}
                      className="flex cursor-pointer items-center gap-1 rounded-lg bg-white/8 px-2 py-1 text-[11px] text-white/70 transition hover:bg-white/15 hover:text-white"
                      title="刷新音频设备"
                    >
                      <RefreshCw className="h-3 w-3" />
                      刷新
                    </button>
                  </div>
                  <NordicSelect
                    ariaLabel="音频输出设备"
                    value={settings.audioOutputDevice ?? ""}
                    onChange={(val) => {
                      const trimmed = val.trim();
                      void persist({
                        ...settings,
                        audioOutputDevice: trimmed ? trimmed : null,
                      });
                    }}
                    options={[
                      { value: "", label: "跟随系统默认输出" },
                      ...audioDevices.map((dev) => ({
                        value: dev.name,
                        label: dev.name,
                        meta: dev.isDefault ? "系统默认" : undefined,
                      })),
                    ]}
                  />
                </div>

                {/* Preferred Quality */}
                <div className="space-y-2.5 py-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">优先音质</span>
                    <span className="text-[11px] text-white/45">无权限时自动降级</span>
                  </div>
                  <SegmentedControl
                    fullWidth
                    size="xs"
                    ariaLabel="优先播放音质"
                    value={audioQuality}
                    onChange={handleSelectQuality}
                    options={AUDIO_QUALITIES}
                    indicatorClassName="theme-accent-pill"
                    activeTextClassName="theme-accent-text"
                  />
                </div>

                {/* System Media Controls */}
                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-xs font-semibold text-white">系统媒体控制</p>
                    <p className="mt-0.5 text-[11px] text-white/45">同步至系统锁屏与控制中心</p>
                  </div>
                  <NordicSwitch
                    checked={settings.systemMediaControls}
                    onChange={(checked) =>
                      void persist({
                        ...settings,
                        systemMediaControls: checked,
                      })
                    }
                    ariaLabel="系统媒体控制"
                  />
                </div>

                {/* Playback Persistence */}
                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-xs font-semibold text-white">断点续播</p>
                    <p className="mt-0.5 text-[11px] text-white/45">记住上次播放队列与进度</p>
                  </div>
                  <NordicSwitch
                    checked={settings.persistPlaybackState}
                    onChange={(checked) =>
                      void persist({
                        ...settings,
                        persistPlaybackState: checked,
                      })
                    }
                    ariaLabel="断点续播"
                  />
                </div>

                {/* Disk Cache */}
                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-xs font-semibold text-white">本地音频缓存</p>
                    <p className="mt-0.5 font-mono text-[11px] text-white/45">
                      {cache
                        ? `${cache.fileCount} 首 · ${formatBytes(cache.totalBytes)} / 500 MB`
                        : "上限 500 MB"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!isTauriEnv()) return;
                      try {
                        const updated = await settingsApi.clearAudioCache();
                        setCache(updated);
                        showToast("已清理音频缓存", "success");
                      } catch (err) {
                        showToast(parseAppError(err).message, "error");
                      }
                    }}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/8 px-3 py-1.5 text-xs font-semibold text-white/85 transition hover:bg-rose-500/22 hover:text-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    清理
                  </button>
                </div>

                {/* Clear Playback History */}
                <div className="flex items-center justify-between gap-4 pt-4">
                  <div>
                    <p className="text-xs font-semibold text-white">本地播放记录</p>
                    <p className="mt-0.5 text-[11px] text-white/45">删除本机保存的队列与进度</p>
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
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/8 px-3 py-1.5 text-xs font-semibold text-white/85 transition hover:bg-rose-500/22 hover:text-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    清除
                  </button>
                </div>
              </div>
            )}

            {activeTab === "game" && (
              <GameGuardSection
                settings={settings}
                platform={platform}
                onPersist={(next) => void persist(next)}
              />
            )}

            {activeTab === "shortcuts" && (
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
            )}

            {activeTab === "about" && (
              <UpdateCenterSection
                appVersion={appVersion}
                updateResult={updateResult}
                checkingUpdates={checkingUpdates}
                autoCheckUpdates={settings.autoCheckUpdates}
                stealthCount={stealthCount}
                scrobbleCount={scrobble.syncedCount}
                scrobbleMins={Math.round(scrobble.syncedSecs / 60)}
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

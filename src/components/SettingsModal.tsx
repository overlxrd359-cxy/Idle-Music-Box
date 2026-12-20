import { useEffect, useState } from "react";
import {
  ArrowUpCircle,
  Gamepad2,
  HardDrive,
  Keyboard,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  isTauriEnv,
  neteaseApi,
  playerApi,
  settingsApi,
  type AppSettingsDto,
  type CacheStatsDto,
  type PlatformInfoDto,
} from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { useToastStore } from "@/stores/useToastStore";
import { useUpdateStore } from "@/stores/useUpdateStore";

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
};

export function SettingsModal() {
  const isOpen = useAppStore((s) => s.isSettingsOpen);
  const setOpen = useAppStore((s) => s.setSettingsOpen);
  const visualMode = useAppStore((s) => s.visualMode);
  const setVisualMode = useAppStore((s) => s.setVisualMode);
  const auroraAudioReactive = useAppStore((s) => s.auroraAudioReactive);
  const setAuroraAudioReactive = useAppStore((s) => s.setAuroraAudioReactive);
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
  const [customApi, setCustomApi] = useState("");
  const [newProc, setNewProc] = useState("");
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!isOpen || !isTauriEnv()) return;
    void Promise.all([
      settingsApi.getSettings().then((cfg) => {
        setSettings(cfg);
        setAuroraAudioReactive(Boolean(cfg.auroraAudioReactive));
      }),
      settingsApi.getPlatformInfo().then(setPlatform),
      settingsApi.getCacheStats().then(setCache),
      neteaseApi.getCustomApiBase().then((v) => setCustomApi(v ?? "")),
    ]);
  }, [isOpen]);

  if (!isOpen) return null;

  const persist = async (next: AppSettingsDto) => {
    setSettings(next);
    if (isTauriEnv()) {
      await settingsApi.saveSettings(next);
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 1200);
    }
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
        className="glass-panel flex max-h-[84vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl shadow-2xl"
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
          {/* 0. Visual Quality */}
          <section className="space-y-2.5">
            <p className="text-xs font-bold tracking-wider text-white/60 uppercase">
              视觉效果档位
            </p>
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
                  <p className="text-xs font-bold text-white">{item.label}</p>
                  <p className="mt-0.5 text-[11px] text-white/45">{item.desc}</p>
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

          {/* 2. Global Shortcuts */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-sky-300 uppercase">
              <Keyboard className="h-4 w-4" />
              游戏内免切屏全局快捷键（潜行模式同样生效）
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/5 p-4 text-xs">
              {[
                { label: "播放 / 暂停", keys: "Alt + Shift + P / 媒体键" },
                { label: "下一首 (Crossfade)", keys: "Alt + Shift + → / 媒体键" },
                { label: "上一首", keys: "Alt + Shift + ← / 媒体键" },
                { label: "一键潜行 / 唤出窗口", keys: "Alt + Shift + H" },
              ].map((sc) => (
                <div key={sc.label} className="flex flex-col gap-0.5">
                  <span className="text-white/50">{sc.label}</span>
                  <span className="font-mono font-semibold text-white/90">
                    {sc.keys}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Audio Cache & Crossfade */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-indigo-300 uppercase">
              <HardDrive className="h-4 w-4" />
              音频缓存与连播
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
                  const updated = await settingsApi.clearAudioCache();
                  setCache(updated);
                  showToast("已清理本地音频缓存", "success");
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
                  await playerApi.clearPersistedPlaybackState();
                  showToast("已清除本地播放记录", "success");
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
                    await neteaseApi.setCustomApiBase(customApi || null);
                    setSavedToast(true);
                    window.setTimeout(() => setSavedToast(false), 1200);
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

            <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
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
              <div className="flex items-center gap-2">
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

import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ChevronDown,
  Copy,
  Disc3,
  Ghost,
  Heart,
  Image as ImageIcon,
  Languages,
  Layers,
  ListMusic,
  ListPlus,
  Maximize2,
  Minus,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  ThumbsDown,
  Type,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArtistLinks } from "@/components/ArtistLinks";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { ChristmasSnowCanvas } from "@/components/christmas/ChristmasSnowCanvas";
import { CoverSantaHat } from "@/components/christmas/PlayerBarHolidayDecor";
import {
  CrossfadeControlPopover,
  PlayModeButton,
  SleepTimerPopover,
  VolumeControlPopover,
} from "@/components/PlaybackControlPopovers";
import { VinylTurntable } from "@/components/VinylTurntable";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { isLightThemePreset } from "@/lib/colorPalette";
import { parseAppError } from "@/lib/errors";
import { findActiveLyricIndex, formatTime } from "@/lib/format";
import { isHolidayDecorActive } from "@/lib/holiday";
import { isTauriEnv, settingsApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import type { LyricsStageStyle } from "@/types/music";

function detectIsMac(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
}

const STAGE_STYLES: ReadonlyArray<{
  key: LyricsStageStyle;
  label: string;
  Icon: typeof ImageIcon;
}> = [
  { key: "editorial", label: "画报", Icon: ImageIcon },
  { key: "vinyl", label: "黑胶", Icon: Disc3 },
  { key: "focus", label: "专注", Icon: Maximize2 },
  { key: "coverflow", label: "3D队列", Icon: Layers },
];

export function LyricsStageModal() {
  const isLyricsOpen = useAppStore((s) => s.isLyricsOpen);
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);
  const isQueueOpen = useAppStore((s) => s.isQueueOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const holidayDecorMode = useAppStore((s) => s.holidayDecorMode);
  const holidayActive = isHolidayDecorActive(holidayDecorMode);
  const activeAurora = useAppStore((s) => s.activeAurora);
  const themePreset = useAppStore((s) => s.themePreset);
  const lyricsStageStyle = useAppStore((s) => s.lyricsStageStyle);
  const setLyricsStageStyle = useAppStore((s) => s.setLyricsStageStyle);

  const {
    currentTrack,
    isPlaying,
    positionSecs,
    durationSecs,
    isLiked,
    volume,
    crossfadeSecs,
    playMode,
    sleepTimerMode,
    sleepTimerRemainingSecs,
    isPersonalFm,
    rustQueue,
    togglePlay,
    next,
    prev,
    seek,
    setVolume,
    setCrossfade,
    cyclePlayMode,
    setSleepTimer,
    fmTrashCurrent,
    playRustIndex,
    toggleCurrentLike,
    enterStealthMode,
  } = useUnifiedPlayback();

  const [showTranslation, setShowTranslation] = useState(true);
  const [fontScale, setFontScale] = useState<"sm" | "md" | "lg">("md");
  const [draggingPos, setDraggingPos] = useState<number | null>(null);
  const [showCrossfade, setShowCrossfade] = useState(false);
  const [showSleepTimer, setShowSleepTimer] = useState(false);
  const [showVolume, setShowVolume] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [focusChromeHidden, setFocusChromeHidden] = useState(false);

  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const popoverAreaRef = useRef<HTMLDivElement | null>(null);
  const focusIdleTimerRef = useRef<number | null>(null);

  const inTauri = isTauriEnv();
  const isMac = detectIsMac();
  const showWinControls = inTauri && !isMac;

  const lyrics = currentTrack?.lyrics ?? [
    { time: 0, text: "纯音乐 / 暂无歌词", subText: "静享旋律与极光夜色" },
  ];
  const hasTranslation = lyrics.some((l) => Boolean(l.subText));

  const isFocusMode = lyricsStageStyle === "focus";

  const lyricFontClass = isFocusMode
    ? fontScale === "sm"
      ? "text-xl sm:text-2xl"
      : fontScale === "lg"
        ? "text-3xl sm:text-[42px]"
        : "text-2xl sm:text-[36px]"
    : fontScale === "sm"
      ? "text-lg sm:text-xl"
      : fontScale === "lg"
        ? "text-2xl sm:text-[34px]"
        : "text-xl sm:text-[28px]";

  const activeLyricIdx = findActiveLyricIndex(lyrics, positionSecs);

  const handleSelectStageStyle = useCallback(
    (style: LyricsStageStyle) => {
      setLyricsStageStyle(style);
      setFocusChromeHidden(false);
      if (!inTauri) return;
      void settingsApi
        .getSettings()
        .then((cfg) => settingsApi.saveSettings({ ...cfg, lyricsStageStyle: style }))
        .catch((err) => {
          console.warn("Failed to persist lyricsStageStyle:", parseAppError(err).message);
        });
    },
    [inTauri, setLyricsStageStyle],
  );

  // Auto-hide chrome in Focus mode after 3.5s of pointer inactivity (always stays visible when popovers are open)
  const bumpFocusChrome = useCallback(() => {
    setFocusChromeHidden(false);
    if (focusIdleTimerRef.current !== null) {
      window.clearTimeout(focusIdleTimerRef.current);
      focusIdleTimerRef.current = null;
    }
    if (!isLyricsOpen || !isFocusMode || showCrossfade || showSleepTimer || showVolume) return;
    focusIdleTimerRef.current = window.setTimeout(() => {
      setFocusChromeHidden(true);
    }, 3500);
  }, [isLyricsOpen, isFocusMode, showCrossfade, showSleepTimer, showVolume]);

  useEffect(() => {
    bumpFocusChrome();
    return () => {
      if (focusIdleTimerRef.current !== null) {
        window.clearTimeout(focusIdleTimerRef.current);
        focusIdleTimerRef.current = null;
      }
    };
  }, [bumpFocusChrome]);

  useEffect(() => {
    if (isLyricsOpen) {
      activeLineRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeLyricIdx, isLyricsOpen, lyricsStageStyle]);

  useEffect(() => {
    if (!showCrossfade && !showSleepTimer && !showVolume) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (popoverAreaRef.current && !popoverAreaRef.current.contains(e.target as Node)) {
        setShowCrossfade(false);
        setShowSleepTimer(false);
        setShowVolume(false);
      }
    };
    window.addEventListener("mousedown", onOutsideClick);
    return () => window.removeEventListener("mousedown", onOutsideClick);
  }, [showCrossfade, showSleepTimer, showVolume]);

  useEffect(() => {
    if (!isLyricsOpen) {
      setShowCrossfade(false);
      setShowSleepTimer(false);
      setShowVolume(false);
      setFocusChromeHidden(false);
    }
  }, [isLyricsOpen]);

  useEffect(() => {
    if (!showWinControls || !isLyricsOpen) return;
    const win = getCurrentWindow();
    let mounted = true;
    const syncMax = () => {
      win
        .isMaximized()
        .then((v) => {
          if (mounted) setIsMaximized(v);
        })
        .catch(() => {});
    };
    syncMax();
    window.addEventListener("resize", syncMax);
    return () => {
      mounted = false;
      window.removeEventListener("resize", syncMax);
    };
  }, [showWinControls, isLyricsOpen]);

  if (!isLyricsOpen || !currentTrack) return null;

  const displayPos = draggingPos ?? positionSecs;
  const progressPct = Math.min(100, Math.max(0, (displayPos / durationSecs) * 100));

  const handleHeaderDoubleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!inTauri) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, input, form, a")) return;
    void getCurrentWindow().toggleMaximize();
  };

  const isLightTheme = isLightThemePreset(themePreset);

  const renderLyricsList = (centered: boolean) => (
    <div className={centered ? "mx-auto max-w-3xl space-y-8 py-32 text-center" : "space-y-7 py-28"}>
      {lyrics.map((line, i) => {
        const active = i === activeLyricIdx;
        const dist = Math.abs(i - activeLyricIdx);
        const depthClass = active
          ? isLightTheme
            ? "scale-[1.03] text-white opacity-100"
            : "scale-[1.03] text-white opacity-100 drop-shadow-[0_4px_20px_rgba(0,0,0,0.68)]"
          : dist === 1
            ? "lyric-inactive-blur text-white/75 opacity-45 blur-[0.45px] hover:opacity-85 hover:blur-0"
            : "lyric-inactive-blur text-white/65 opacity-24 blur-[1px] hover:opacity-75 hover:blur-0";
        return (
          <button
            type="button"
            key={`${line.time}-${i}`}
            ref={active ? activeLineRef : null}
            onClick={() => seek(line.time)}
            className={`block w-full cursor-pointer transition-all duration-300 ${
              centered ? "origin-center text-center" : "origin-left text-left"
            } ${depthClass}`}
          >
            <p className={`${lyricFontClass} font-extrabold leading-snug tracking-tight`}>
              {line.text}
            </p>
            {showTranslation && line.subText && (
              <p
                className={`mt-1.5 font-medium text-white/60 ${centered ? "text-base" : "text-sm"}`}
              >
                {line.subText}
              </p>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    /* Translucent frosted stage lets all 5 flagship living scenes shine through (dark OR luminous light) */
    <div
      onMouseMove={isFocusMode ? bumpFocusChrome : undefined}
      className="lyrics-stage-backdrop fixed inset-0 z-40 flex flex-col backdrop-blur-md"
    >
      {/* Subtle dynamic cover-reactive ambient glow layer */}
      {themePreset !== "aurora" && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-all duration-1000 ${
            isLightTheme ? "opacity-24" : "opacity-42"
          }`}
          style={{
            backgroundImage: `
              radial-gradient(58% 48% at 22% 28%, ${activeAurora.primary}44 0%, transparent 72%),
              radial-gradient(52% 48% at 80% 72%, ${activeAurora.secondary}36 0%, transparent 74%)
            `,
          }}
        />
      )}

      <ChristmasSnowCanvas variant="lyrics" />

      {/* Top Action Bar */}
      <header
        data-tauri-drag-region
        onDoubleClick={handleHeaderDoubleClick}
        className={`relative z-20 flex h-16 shrink-0 items-center justify-between gap-3 transition-opacity duration-500 ${
          inTauri && isMac ? "pl-[84px] pr-6" : showWinControls ? "pl-6 pr-2.5" : "px-10"
        } ${isFocusMode && focusChromeHidden ? "opacity-0" : "opacity-100"}`}
      >
        <button
          type="button"
          onClick={() => setLyricsOpen(false)}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/8 text-white/80 backdrop-blur-md transition hover:bg-white/16 hover:text-white"
          title="收起沉浸播放页 (Esc / L)"
        >
          <ChevronDown className="h-5 w-5" />
        </button>

        {/* Center: Focus Mode compact track pill OR drag spacer */}
        {isFocusMode ? (
          <div data-tauri-drag-region className="flex min-w-0 flex-1 items-center justify-center">
            <div className="flex max-w-md items-center gap-2.5 rounded-full border border-white/12 bg-white/8 px-3 py-1.5 backdrop-blur-xl">
              <CoverArt
                gradient={currentTrack.coverGradient}
                coverUrl={currentTrack.coverUrl}
                title={currentTrack.title}
                size="xs"
                rounded="rounded-full"
                className="h-6 w-6 shrink-0"
              />
              <span className="truncate text-xs font-bold text-white">{currentTrack.title}</span>
              <span className="text-white/35">·</span>
              <span className="truncate text-xs text-white/65">{currentTrack.artist}</span>
            </div>
          </div>
        ) : (
          <div data-tauri-drag-region className="h-full flex-1" />
        )}

        <div className="flex shrink-0 items-center gap-2">
          {/* 4-Style Stage Switcher */}
          <div className="flex items-center rounded-xl bg-white/8 p-0.5 backdrop-blur-md">
            {STAGE_STYLES.map(({ key, label, Icon }) => {
              const active = lyricsStageStyle === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectStageStyle(key)}
                  className={`flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    active ? "theme-accent-pill" : "text-white/65 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              );
            })}
          </div>

          {hasTranslation && (
            <button
              type="button"
              onClick={() => setShowTranslation((v) => !v)}
              title={showTranslation ? "隐藏翻译歌词" : "显示翻译歌词"}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold backdrop-blur-md transition ${
                showTranslation
                  ? "theme-accent-pill"
                  : "bg-white/8 text-white/65 hover:bg-white/16 hover:text-white"
              }`}
            >
              <Languages className="h-3.5 w-3.5" />译
            </button>
          )}

          <button
            type="button"
            onClick={() => setFontScale((s) => (s === "sm" ? "md" : s === "md" ? "lg" : "sm"))}
            title="切换歌词字号"
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/8 px-2.5 py-2 text-xs font-semibold text-white/75 backdrop-blur-md transition hover:bg-white/16 hover:text-white"
          >
            <Type className="h-3.5 w-3.5" />
            {fontScale === "sm" ? "小" : fontScale === "lg" ? "大" : "中"}
          </button>

          <div className="group relative">
            <button
              type="button"
              onClick={enterStealthMode}
              aria-label="潜行模式"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-teal-300 backdrop-blur-md transition hover:bg-white/18"
            >
              <Ghost className="h-4 w-4" />
            </button>
            <div className="pointer-events-none absolute top-full right-0 z-40 mt-2 whitespace-nowrap rounded-lg border border-white/12 bg-slate-950/92 px-2.5 py-1 text-[11px] font-medium text-white/95 opacity-0 shadow-xl backdrop-blur-md transition duration-150 group-hover:opacity-100">
              潜行模式
            </div>
          </div>

          {showWinControls && (
            <div className="ml-1 flex items-center gap-0.5 border-l border-white/10 pl-2">
              <button
                type="button"
                onClick={() => void getCurrentWindow().minimize()}
                title="最小化"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  void getCurrentWindow()
                    .toggleMaximize()
                    .then(() => getCurrentWindow().isMaximized())
                    .then(setIsMaximized);
                }}
                title={isMaximized ? "向下还原" : "最大化"}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
              >
                {isMaximized ? (
                  <Copy className="h-3.5 w-3.5" />
                ) : (
                  <Square className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void getCurrentWindow().close()}
                title="关闭窗口（进入潜行后台播放）"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-rose-500/80 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Stage Body */}
      {isFocusMode ? (
        /* Style 3: Cinema Focus Centered Lyrics Stage */
        <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-between px-8 pb-8">
          <div
            className="h-full max-h-[72vh] w-full overflow-y-auto px-4"
            style={{
              maskImage:
                "linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)",
            }}
          >
            {renderLyricsList(true)}
          </div>

          {/* Floating Focus Transport Dock (auto-fades on idle) */}
          <div
            ref={popoverAreaRef}
            className={`glass-panel mt-4 flex w-full max-w-xl flex-col gap-2.5 rounded-2xl px-5 py-3.5 transition-all duration-500 ${
              focusChromeHidden ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="w-9 font-mono text-[11px] text-white/55">
                {formatTime(displayPos)}
              </span>
              <div className="relative flex h-4 flex-1 items-center">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/14">
                  <div
                    className="theme-progress-fill h-full"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={durationSecs}
                  step={0.1}
                  value={Math.min(displayPos, durationSecs)}
                  onChange={(e) => setDraggingPos(Number(e.target.value))}
                  onMouseUp={() => {
                    if (draggingPos !== null) {
                      seek(draggingPos);
                      setDraggingPos(null);
                    }
                  }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  aria-label="播放进度"
                />
              </div>
              <span className="w-9 text-right font-mono text-[11px] text-white/55">
                {formatTime(durationSecs)}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <PlayModeButton playMode={playMode} onCycle={cyclePlayMode} />
                <button
                  type="button"
                  onClick={toggleCurrentLike}
                  title={isLiked ? "取消红心" : "喜欢这首歌"}
                  className="cursor-pointer rounded-lg p-2 text-white/65 transition hover:bg-white/10 hover:text-rose-400"
                >
                  <Heart className={`h-4 w-4 ${isLiked ? "fill-rose-500 text-rose-500" : ""}`} />
                </button>
              </div>

              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={prev}
                  title="上一首"
                  className="cursor-pointer rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  <SkipBack className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  title={isPlaying ? "暂停" : "播放"}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 shadow-xl transition hover:scale-105"
                >
                  {isPlaying ? (
                    <Pause className="h-5 w-5 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={next}
                  title="下一首"
                  className="cursor-pointer rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  <SkipForward className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <VolumeControlPopover
                  volume={volume}
                  onChange={setVolume}
                  isOpen={showVolume}
                  onToggle={() => {
                    setShowCrossfade(false);
                    setShowSleepTimer(false);
                    setShowVolume((v) => !v);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setQueueOpen(!isQueueOpen)}
                  title="播放队列"
                  className={`cursor-pointer rounded-lg p-2 transition ${
                    isQueueOpen
                      ? "theme-accent-pill"
                      : "text-slate-400 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <ListMusic className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Split Stage: Editorial / Vinyl Turntable / 3D Coverflow */
        <div className="relative z-10 grid min-h-0 flex-1 grid-cols-1 items-center gap-8 px-8 pb-10 md:grid-cols-12 md:px-12">
          {/* Left: Cover / Vinyl Turntable / 3D Coverflow + Full Playback Controls */}
          <div className="flex flex-col items-center justify-center md:col-span-5 lg:col-span-6">
            {lyricsStageStyle === "coverflow" ? (
              <div className="w-full max-w-xl">
                <Coverflow3D
                  compact
                  activeItemId={currentTrack.id}
                  items={rustQueue.map((q) => ({
                    id: q.id,
                    title: q.title,
                    subtitle: q.artist,
                    coverUrl: q.coverUrl || undefined,
                    coverGradient: "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)",
                    palette: activeAurora,
                    meta: q.album,
                  }))}
                  onPlayItem={(item) => {
                    const idx = rustQueue.findIndex((x) => x.id === item.id);
                    if (idx >= 0) void playRustIndex(idx);
                  }}
                />
              </div>
            ) : lyricsStageStyle === "vinyl" ? (
              <VinylTurntable
                coverUrl={currentTrack.coverUrl}
                coverGradient={currentTrack.coverGradient}
                title={currentTrack.title}
                isPlaying={isPlaying}
                lightMode={isLightTheme}
                accentHex={
                  themePreset === "vinyl_obsidian"
                    ? "#fb7185"
                    : isLightTheme
                      ? "#0284c7"
                      : activeAurora.primary
                }
              />
            ) : (
              <div className="relative h-72 w-72 sm:h-84 sm:w-84">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-6 rounded-3xl opacity-35 blur-3xl transition-colors duration-1000"
                  style={{
                    background: `radial-gradient(circle, ${activeAurora.primary} 0%, transparent 72%)`,
                  }}
                />
                {holidayActive && <CoverSantaHat size="lg" />}
                <CoverArt
                  gradient={currentTrack.coverGradient}
                  coverUrl={currentTrack.coverUrl}
                  title={currentTrack.title}
                  subtitle={currentTrack.artist}
                  size="xl"
                  rounded="rounded-2xl"
                  ambientShadow
                  className="relative h-full w-full shadow-2xl"
                />
              </div>
            )}

            {/* Track Meta, Seekbar, Transport & Utility Controls */}
            <div className="mt-7 w-full max-w-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-extrabold tracking-tight text-white">
                    {currentTrack.title}
                  </h2>
                  <div className="mt-0.5 flex items-center gap-1.5 truncate text-sm font-medium text-white/55">
                    <ArtistLinks
                      artistText={currentTrack.artist}
                      artists={currentTrack.artists}
                      qqSingers={currentTrack.qqSingers}
                      className="text-sm font-medium text-white/60"
                    />
                    {currentTrack.album && (
                      <>
                        <span className="opacity-45">—</span>
                        <span className="truncate">{currentTrack.album}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={toggleCurrentLike}
                    title={isLiked ? "取消红心" : "喜欢这首歌"}
                    className="cursor-pointer rounded-xl p-2 text-white/65 transition hover:bg-white/10 hover:text-rose-400"
                  >
                    <Heart className={`h-5 w-5 ${isLiked ? "fill-rose-500 text-rose-500" : ""}`} />
                  </button>
                  {isPersonalFm && (
                    <button
                      type="button"
                      onClick={() => void fmTrashCurrent()}
                      title="不喜欢（移入私人 FM 垃圾桶并切下一首）"
                      className="cursor-pointer rounded-xl p-2 text-white/65 transition hover:bg-white/10 hover:text-amber-300"
                    >
                      <ThumbsDown className="h-5 w-5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openAddToPlaylist(currentTrack)}
                    title="添加到收藏歌单"
                    className="cursor-pointer rounded-xl p-2 text-white/65 transition hover:bg-white/10 hover:text-white"
                  >
                    <ListPlus className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Theme-linked Seekbar */}
              <div className="mt-5 flex items-center gap-2.5">
                <span className="w-9 font-mono text-[11px] text-white/50">
                  {formatTime(displayPos)}
                </span>
                <div className="relative flex h-4 flex-1 items-center">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/14">
                    <div
                      className="theme-progress-fill h-full"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={durationSecs}
                    step={0.1}
                    value={Math.min(displayPos, durationSecs)}
                    onChange={(e) => setDraggingPos(Number(e.target.value))}
                    onMouseUp={() => {
                      if (draggingPos !== null) {
                        seek(draggingPos);
                        setDraggingPos(null);
                      }
                    }}
                    onTouchEnd={() => {
                      if (draggingPos !== null) {
                        seek(draggingPos);
                        setDraggingPos(null);
                      }
                    }}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    aria-label="播放进度"
                  />
                </div>
                <span className="w-9 text-right font-mono text-[11px] text-white/50">
                  {formatTime(durationSecs)}
                </span>
              </div>

              {/* Transport */}
              <div className="mt-5 flex items-center justify-center gap-7">
                <button
                  type="button"
                  onClick={prev}
                  title="上一首"
                  className="cursor-pointer rounded-full p-2.5 text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  <SkipBack className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  title={isPlaying ? "暂停" : "播放"}
                  className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 shadow-xl transition hover:scale-105"
                >
                  {isPlaying ? (
                    <Pause className="h-6 w-6 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-6 w-6 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={next}
                  title="下一首"
                  className="cursor-pointer rounded-full p-2.5 text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  <SkipForward className="h-6 w-6" />
                </button>
              </div>

              {/* Playback Utility Controls */}
              <div ref={popoverAreaRef} className="mt-4 flex items-center justify-center gap-2">
                <PlayModeButton playMode={playMode} onCycle={cyclePlayMode} />

                <SleepTimerPopover
                  mode={sleepTimerMode}
                  remainingSecs={sleepTimerRemainingSecs}
                  onSelect={(mode, mins) => void setSleepTimer(mode, mins)}
                  isOpen={showSleepTimer}
                  align="center"
                  onToggle={() => {
                    setShowCrossfade(false);
                    setShowVolume(false);
                    setShowSleepTimer((v) => !v);
                  }}
                />

                <CrossfadeControlPopover
                  crossfadeSecs={crossfadeSecs}
                  onChange={setCrossfade}
                  isOpen={showCrossfade}
                  align="center"
                  onToggle={() => {
                    setShowSleepTimer(false);
                    setShowVolume(false);
                    setShowCrossfade((v) => !v);
                  }}
                />

                <VolumeControlPopover
                  volume={volume}
                  onChange={setVolume}
                  isOpen={showVolume}
                  onToggle={() => {
                    setShowCrossfade(false);
                    setShowSleepTimer(false);
                    setShowVolume((v) => !v);
                  }}
                />

                <button
                  type="button"
                  onClick={() => setQueueOpen(!isQueueOpen)}
                  title="播放队列 (Q)"
                  className={`cursor-pointer rounded-lg p-2 transition ${
                    isQueueOpen
                      ? "theme-accent-pill"
                      : "text-slate-400 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <ListMusic className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Synced Click-to-Seek Depth-of-Field Lyrics */}
          <div
            className="hidden h-full max-h-[70vh] flex-col justify-start overflow-y-auto pl-2 pr-4 md:col-span-7 md:flex lg:col-span-6 lg:pl-4 lg:pr-6"
            style={{
              maskImage:
                "linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)",
            }}
          >
            {renderLyricsList(false)}
          </div>
        </div>
      )}
    </div>
  );
}

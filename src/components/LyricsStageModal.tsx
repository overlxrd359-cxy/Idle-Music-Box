import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ChevronDown,
  Copy,
  Ghost,
  Heart,
  Languages,
  Layers,
  ListMusic,
  ListPlus,
  Minus,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Type,
  X,
} from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { ArtistLinks } from "@/components/ArtistLinks";
import {
  CrossfadeControlPopover,
  PlayModeButton,
  VolumeControlPopover,
} from "@/components/PlaybackControlPopovers";
import { isTauriEnv } from "@/lib/tauri";
import { findActiveLyricIndex, formatTime } from "@/lib/format";
import { useAppStore } from "@/stores/useAppStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

function detectIsMac(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
}

export function LyricsStageModal() {
  const isLyricsOpen = useAppStore((s) => s.isLyricsOpen);
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);
  const isQueueOpen = useAppStore((s) => s.isQueueOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const tracks = useAppStore((s) => s.tracks);

  const {
    currentTrack,
    isPlaying,
    positionSecs,
    durationSecs,
    isLiked,
    volume,
    crossfadeSecs,
    playMode,
    usingRust,
    rustQueue,
    togglePlay,
    next,
    prev,
    seek,
    setVolume,
    setCrossfade,
    cyclePlayMode,
    playTrack,
    toggleCurrentLike,
    enterStealthMode,
  } = useUnifiedPlayback();

  const [coverflowMode, setCoverflowMode] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [fontScale, setFontScale] = useState<"sm" | "md" | "lg">("md");
  const [draggingPos, setDraggingPos] = useState<number | null>(null);
  const [showCrossfade, setShowCrossfade] = useState(false);
  const [showVolume, setShowVolume] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);

  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const popoverAreaRef = useRef<HTMLDivElement | null>(null);

  const inTauri = isTauriEnv();
  const isMac = detectIsMac();
  const showWinControls = inTauri && !isMac;

  const lyrics = currentTrack?.lyrics ?? [
    { time: 0, text: "纯音乐 / 暂无歌词", subText: "静享旋律与极光夜色" },
  ];
  const hasTranslation = lyrics.some((l) => Boolean(l.subText));

  const lyricFontClass =
    fontScale === "sm"
      ? "text-lg sm:text-xl"
      : fontScale === "lg"
        ? "text-2xl sm:text-[34px]"
        : "text-xl sm:text-[28px]";

  const activeLyricIdx = findActiveLyricIndex(lyrics, positionSecs);

  useEffect(() => {
    if (isLyricsOpen) {
      activeLineRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeLyricIdx, isLyricsOpen]);

  // Close popovers when clicking outside or closing modal
  useEffect(() => {
    if (!showCrossfade && !showVolume) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (
        popoverAreaRef.current &&
        !popoverAreaRef.current.contains(e.target as Node)
      ) {
        setShowCrossfade(false);
        setShowVolume(false);
      }
    };
    window.addEventListener("mousedown", onOutsideClick);
    return () => window.removeEventListener("mousedown", onOutsideClick);
  }, [showCrossfade, showVolume]);

  useEffect(() => {
    if (!isLyricsOpen) {
      setShowCrossfade(false);
      setShowVolume(false);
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

  const handleHeaderDoubleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!inTauri) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, input, form, a")) return;
    void getCurrentWindow().toggleMaximize();
  };

  return (
    /* Translucent scrim lets the live WebGL2 Arctic Aurora + shooting stars shine right through! */
    <div className="fixed inset-0 z-40 flex flex-col bg-[#040711]/52 backdrop-blur-md">
      {/* Top Action Bar — draggable window titlebar matching Navbar on macOS & Windows */}
      <header
        data-tauri-drag-region
        onDoubleClick={handleHeaderDoubleClick}
        className={`flex h-16 shrink-0 items-center justify-between gap-3 ${
          inTauri && isMac
            ? "pl-[84px] pr-6"
            : showWinControls
              ? "pl-6 pr-2.5"
              : "px-10"
        }`}
      >
        <button
          onClick={() => setLyricsOpen(false)}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/8 text-white/80 backdrop-blur-md transition hover:bg-white/16 hover:text-white"
          title="收起沉浸播放页 (Esc)"
        >
          <ChevronDown className="h-5 w-5" />
        </button>

        {/* Explicit flex-1 drag spacer so dragging works smoothly across the entire header */}
        <div data-tauri-drag-region className="h-full flex-1" />

        <div className="flex shrink-0 items-center gap-2">
          {hasTranslation && (
            <button
              onClick={() => setShowTranslation((v) => !v)}
              title={showTranslation ? "隐藏翻译歌词" : "显示翻译歌词"}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold backdrop-blur-md transition ${
                showTranslation
                  ? "bg-teal-400/20 text-teal-200 ring-1 ring-teal-300/35"
                  : "bg-white/8 text-white/65 hover:bg-white/16 hover:text-white"
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              译
            </button>
          )}

          <button
            onClick={() =>
              setFontScale((s) => (s === "sm" ? "md" : s === "md" ? "lg" : "sm"))
            }
            title="切换歌词字号"
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/8 px-3 py-2 text-xs font-semibold text-white/75 backdrop-blur-md transition hover:bg-white/16 hover:text-white"
          >
            <Type className="h-3.5 w-3.5" />
            {fontScale === "sm" ? "小" : fontScale === "lg" ? "大" : "中"}
          </button>

          <button
            onClick={() => setCoverflowMode((v) => !v)}
            className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold backdrop-blur-md transition ${
              coverflowMode
                ? "bg-white/20 text-white"
                : "bg-white/8 text-white/75 hover:bg-white/16 hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {coverflowMode ? "单封面视图" : "3D Coverflow 队列"}
          </button>

          <div className="group relative">
            <button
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
                onClick={() => void getCurrentWindow().minimize()}
                title="最小化"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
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
                  <Square className="h-3 w-3" />
                )}
              </button>
              <button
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

      {/* Main Split Stage (supports 900px min desktop width cleanly via md:grid-cols-12) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 items-center gap-8 px-8 pb-10 md:grid-cols-12 md:px-12">
        {/* Left: Editorial Cover / 3D Coverflow + Full Playback Controls */}
        <div className="flex flex-col items-center justify-center md:col-span-5 lg:col-span-6">
          {coverflowMode ? (
            <div className="w-full max-w-xl">
              <Coverflow3D
                compact
                activeItemId={currentTrack.id}
                items={
                  usingRust && rustQueue.length > 0
                    ? rustQueue.map((q) => ({
                        id: q.id,
                        title: q.title,
                        subtitle: q.artist,
                        coverUrl: q.coverUrl || undefined,
                        coverGradient:
                          "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)",
                        palette: {
                          primary: "#2dd4bf",
                          secondary: "#38bdf8",
                          accent: "#818cf8",
                        },
                        meta: q.album,
                      }))
                    : tracks.map((tr) => ({
                        id: tr.id,
                        title: tr.title,
                        subtitle: tr.artist,
                        coverUrl: tr.coverUrl,
                        coverGradient: tr.coverGradient,
                        palette: tr.palette,
                        meta: tr.album,
                      }))
                }
                onPlayItem={(item) => {
                  if (usingRust) {
                    const q = rustQueue.find((x) => x.id === item.id);
                    if (q) {
                      playTrack({
                        id: q.id,
                        title: q.title,
                        artist: q.artist,
                        album: q.album,
                        coverUrl: q.coverUrl || undefined,
                        durationSecs: q.durationSecs,
                        coverGradient: item.coverGradient,
                        coverAccent: "#5eead4",
                        palette: item.palette,
                        qualityTag: "HQ",
                        localPath: q.path || undefined,
                        neteaseId: q.neteaseId ?? undefined,
                      });
                    }
                  } else {
                    const tr = tracks.find((t) => t.id === item.id);
                    if (tr) playTrack(tr);
                  }
                }}
              />
            </div>
          ) : (
            <div className="relative h-72 w-72 sm:h-84 sm:w-84">
              <CoverArt
                gradient={currentTrack.coverGradient}
                coverUrl={currentTrack.coverUrl}
                title={currentTrack.title}
                subtitle={currentTrack.artist}
                size="xl"
                rounded="rounded-2xl"
                ambientShadow
                className="h-full w-full shadow-2xl"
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
                  onClick={toggleCurrentLike}
                  title={isLiked ? "取消红心" : "喜欢这首歌"}
                  className="cursor-pointer rounded-xl p-2 text-white/65 transition hover:bg-white/10 hover:text-rose-400"
                >
                  <Heart
                    className={`h-5 w-5 ${
                      isLiked ? "fill-rose-500 text-rose-500" : ""
                    }`}
                  />
                </button>
                <button
                  onClick={() => openAddToPlaylist(currentTrack)}
                  title="添加到收藏歌单"
                  className="cursor-pointer rounded-xl p-2 text-white/65 transition hover:bg-white/10 hover:text-white"
                >
                  <ListPlus className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Seekbar */}
            <div className="mt-5 flex items-center gap-2.5">
              <span className="w-9 font-mono text-[11px] text-white/50">
                {formatTime(displayPos)}
              </span>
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
                className="h-1 flex-1 cursor-pointer accent-teal-300"
                aria-label="播放进度"
              />
              <span className="w-9 text-right font-mono text-[11px] text-white/50">
                {formatTime(durationSecs)}
              </span>
            </div>

            {/* Transport */}
            <div className="mt-5 flex items-center justify-center gap-7">
              <button
                onClick={prev}
                title="上一首"
                className="cursor-pointer rounded-full p-2.5 text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <SkipBack className="h-6 w-6" />
              </button>
              <button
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
                onClick={next}
                title="下一首"
                className="cursor-pointer rounded-full p-2.5 text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <SkipForward className="h-6 w-6" />
              </button>
            </div>

            {/* Playback Utility Controls: Play Mode + Crossfade + Volume + Queue */}
            <div
              ref={popoverAreaRef}
              className="mt-4 flex items-center justify-center gap-2"
            >
              <PlayModeButton playMode={playMode} onCycle={cyclePlayMode} />

              <CrossfadeControlPopover
                crossfadeSecs={crossfadeSecs}
                onChange={setCrossfade}
                isOpen={showCrossfade}
                align="center"
                onToggle={() => {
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
                  setShowVolume((v) => !v);
                }}
              />

              <button
                onClick={() => setQueueOpen(!isQueueOpen)}
                title="播放队列"
                className={`cursor-pointer rounded-lg p-2 transition ${
                  isQueueOpen
                    ? "bg-indigo-500/25 text-indigo-200"
                    : "text-slate-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                <ListMusic className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Synced Click-to-Seek Lyrics */}
        <div
          className="hidden h-full max-h-[70vh] flex-col justify-start overflow-y-auto pl-2 pr-4 md:col-span-7 md:flex lg:col-span-6 lg:pl-4 lg:pr-6"
          style={{
            maskImage:
              "linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)",
          }}
        >
          <div className="space-y-7 py-28">
            {lyrics.map((line, i) => {
              const active = i === activeLyricIdx;
              return (
                <button
                  key={`${line.time}-${i}`}
                  ref={active ? activeLineRef : null}
                  onClick={() => seek(line.time)}
                  className={`block w-full origin-left cursor-pointer text-left transition-all duration-300 ${
                    active
                      ? "scale-[1.03] text-white opacity-100 drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]"
                      : "text-white/70 opacity-30 blur-[0.4px] hover:opacity-75 hover:blur-0"
                  }`}
                >
                  <p
                    className={`${lyricFontClass} font-extrabold leading-snug tracking-tight`}
                  >
                    {line.text}
                  </p>
                  {showTranslation && line.subText && (
                    <p className="mt-1.5 text-sm font-medium text-white/60">
                      {line.subText}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

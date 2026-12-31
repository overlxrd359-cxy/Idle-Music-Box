import {
  ChevronUp,
  Heart,
  ListMusic,
  ListPlus,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  ThumbsDown,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ArtistLinks } from "@/components/ArtistLinks";
import { CoverArt } from "@/components/CoverArt";
import {
  CoverSantaHat,
  PlayerBarHolidayCharms,
  PlayerBarSnowCap,
} from "@/components/christmas/PlayerBarHolidayDecor";
import {
  CrossfadeControlPopover,
  PlayModeButton,
  SleepTimerPopover,
  VolumeControlPopover,
} from "@/components/PlaybackControlPopovers";
import { QualityBadge } from "@/components/ui/QualityBadge";
import { MiniVinylCover } from "@/components/VinylTurntable";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { formatTime } from "@/lib/format";
import { isHolidayDecorActive } from "@/lib/holiday";
import { useAppStore } from "@/stores/useAppStore";

export function PlayerBar() {
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);
  const isQueueOpen = useAppStore((s) => s.isQueueOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const holidayDecorMode = useAppStore((s) => s.holidayDecorMode);
  const holidayActive = isHolidayDecorActive(holidayDecorMode);
  const playerBarStyle = useAppStore((s) => s.playerBarStyle);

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
    togglePlay,
    next,
    prev,
    seek,
    setVolume,
    setCrossfade,
    cyclePlayMode,
    setSleepTimer,
    fmTrashCurrent,
    toggleCurrentLike,
  } = useUnifiedPlayback();

  const [draggingPos, setDraggingPos] = useState<number | null>(null);
  const [hoverPercent, setHoverPercent] = useState<number | null>(null);
  const [showCrossfade, setShowCrossfade] = useState(false);
  const [showSleepTimer, setShowSleepTimer] = useState(false);
  const [showVolume, setShowVolume] = useState(false);
  const popoverAreaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showCrossfade && !showSleepTimer && !showVolume) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (popoverAreaRef.current && !popoverAreaRef.current.contains(e.target as Node)) {
        setShowCrossfade(false);
        setShowSleepTimer(false);
        setShowVolume(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowCrossfade(false);
        setShowSleepTimer(false);
        setShowVolume(false);
      }
    };
    window.addEventListener("mousedown", onOutsideClick);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutsideClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [showCrossfade, showSleepTimer, showVolume]);

  const safeDuration = Math.max(0.1, durationSecs);
  const displayPos = draggingPos ?? positionSecs;
  const progressPct = Math.min(100, Math.max(0, (displayPos / safeDuration) * 100));

  const isFloating = playerBarStyle === "floating";
  const isVinyl = playerBarStyle === "vinyl";

  const seekbar = (
    <div
      className={`group relative flex cursor-pointer items-center ${
        isVinyl ? "h-4 w-full" : isFloating ? "mx-5 -mt-0.5 h-2.5" : "-mt-1.5 h-3 w-full"
      }`}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        setHoverPercent(pct);
      }}
      onMouseLeave={() => setHoverPercent(null)}
    >
      <div
        className={`w-full overflow-hidden bg-white/12 transition-[height] duration-150 ${
          isVinyl
            ? "h-1.5 rounded-full group-hover:h-2"
            : isFloating
              ? "h-[2.5px] rounded-full group-hover:h-[4px]"
              : "h-[3px] group-hover:h-[5px]"
        }`}
      >
        <div
          className="theme-progress-fill h-full transition-[width] duration-100"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Tactile handle emerges smoothly on hover or drag */}
      {currentTrack && (
        <span
          aria-hidden="true"
          className={`slider-thumb pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-150 ${
            draggingPos !== null
              ? "scale-115 opacity-100"
              : "scale-75 opacity-0 group-hover:scale-100 group-hover:opacity-100"
          }`}
          style={{ left: `${progressPct}%` }}
        />
      )}

      {hoverPercent !== null && (
        <div
          className="pointer-events-none absolute -top-7 z-40 -translate-x-1/2 rounded-md border border-white/12 bg-slate-950/92 px-2 py-0.5 font-mono text-[11px] tabular-nums text-white shadow-lg"
          style={{ left: `${hoverPercent * 100}%` }}
        >
          {formatTime(hoverPercent * safeDuration)}
        </div>
      )}

      <input
        type="range"
        min={0}
        max={safeDuration}
        step={0.1}
        value={Math.min(displayPos, safeDuration)}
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
  );

  return (
    <div
      className={
        isFloating
          ? "pointer-events-none absolute inset-x-0 bottom-0 z-30 px-6 pb-3.5 pt-0.5"
          : "relative z-30 shrink-0"
      }
    >
      <footer
        className={`glass-player pointer-events-auto relative transition-all duration-300 ${
          isFloating ? "glass-player-floating mx-auto w-full max-w-[780px] rounded-[20px]" : ""
        }`}
      >
        {holidayActive && !isFloating && <PlayerBarSnowCap />}
        {holidayActive && !isFloating && <PlayerBarHolidayCharms />}

        {!isVinyl && seekbar}

        {/* Main 3-Column Bar */}
        <div
          className={`flex items-center justify-between ${
            isVinyl ? "h-[74px] gap-4 px-5" : isFloating ? "h-[54px] gap-3 px-3.5" : "h-[68px] px-6"
          }`}
        >
          {/* Left: Cover + Track Info + Like + Add to Playlist */}
          <div
            className={`flex min-w-0 items-center ${
              isFloating ? "flex-1 gap-2.5" : "w-[32%] gap-3.5"
            }`}
          >
            {currentTrack && (
              <div className="relative shrink-0">
                {holidayActive && !isVinyl && <CoverSantaHat size="sm" />}
                <button
                  type="button"
                  onClick={() => setLyricsOpen(true)}
                  className={`group relative cursor-pointer transition hover:scale-105 ${
                    isVinyl
                      ? "h-12 w-12 rounded-full"
                      : isFloating
                        ? "h-9 w-9 overflow-hidden rounded-lg shadow-sm shadow-black/35"
                        : "h-11 w-11 overflow-hidden rounded-lg shadow-md shadow-black/35"
                  }`}
                  title="展开歌词舞台 (L)"
                >
                  {isVinyl ? (
                    <MiniVinylCover
                      coverUrl={currentTrack.coverUrl}
                      coverGradient={currentTrack.coverGradient}
                      title={currentTrack.title}
                      isPlaying={isPlaying}
                    />
                  ) : (
                    <CoverArt
                      gradient={currentTrack.coverGradient}
                      coverUrl={currentTrack.coverUrl}
                      title={currentTrack.title}
                      size="xs"
                      rounded="rounded-lg"
                      className="h-full w-full"
                    />
                  )}
                  <div
                    className={`theme-surface-dark absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition group-hover:opacity-100 ${
                      isVinyl ? "rounded-full" : ""
                    }`}
                  >
                    <ChevronUp className="h-5 w-5 text-white" />
                  </div>
                </button>
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p
                  onClick={() => currentTrack && setLyricsOpen(true)}
                  className={`truncate font-semibold text-white ${
                    isFloating ? "text-[13px]" : "text-sm"
                  } ${currentTrack ? "cursor-pointer hover:underline" : ""}`}
                >
                  {currentTrack?.title ?? "Idle Music Box"}
                </p>
                {currentTrack && (
                  <QualityBadge
                    qualityTag={currentTrack.qualityTag}
                    isTrial={currentTrack.isTrial}
                  />
                )}
              </div>
              <div className="flex">
                {currentTrack ? (
                  <ArtistLinks
                    artistText={currentTrack.artist}
                    artists={currentTrack.artists}
                    qqSingers={currentTrack.qqSingers}
                    className={isFloating ? "text-[11px] text-slate-400" : "text-xs text-slate-400"}
                  />
                ) : (
                  <p
                    className={`truncate text-slate-400 ${isFloating ? "text-[11px]" : "text-xs"}`}
                  >
                    安静待机中
                  </p>
                )}
              </div>
            </div>

            {currentTrack && (
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={toggleCurrentLike}
                  title={isLiked ? "取消喜欢" : "喜欢"}
                  aria-label={isLiked ? "取消喜欢" : "喜欢"}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-rose-400 active:scale-90"
                >
                  <Heart
                    key={isLiked ? "liked" : "unliked"}
                    className={`h-4 w-4 ${isLiked ? "heart-pop fill-rose-500 text-rose-500" : ""}`}
                  />
                </button>
                {isPersonalFm && (
                  <button
                    type="button"
                    onClick={() => void fmTrashCurrent()}
                    title="不喜欢并切下一首"
                    className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-amber-300"
                  >
                    <ThumbsDown className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openAddToPlaylist(currentTrack)}
                  title="收藏到歌单"
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                >
                  <ListPlus className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Center: Transport Controls */}
          <div
            className={`flex flex-col items-center ${
              isVinyl ? "w-[36%] max-w-md" : isFloating ? "shrink-0" : ""
            }`}
          >
            <div className={`flex items-center ${isFloating ? "gap-1.5" : "gap-2.5"}`}>
              <PlayModeButton playMode={playMode} onCycle={cyclePlayMode} />

              <button
                type="button"
                onClick={prev}
                title="上一首"
                className={`cursor-pointer rounded-lg text-slate-200 transition hover:bg-white/10 ${
                  isFloating ? "p-1.5" : "p-2"
                }`}
              >
                <SkipBack className={isFloating ? "h-4 w-4" : "h-5 w-5"} />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                title={isPlaying ? "暂停 (Space)" : "播放 (Space)"}
                className={`flex cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 shadow-md transition hover:scale-105 active:scale-95 ${
                  isVinyl || isFloating ? "h-9 w-9" : "h-10 w-10"
                }`}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={next}
                title="下一首"
                className={`cursor-pointer rounded-lg text-slate-200 transition hover:bg-white/10 ${
                  isFloating ? "p-1.5" : "p-2"
                }`}
              >
                <SkipForward className={isFloating ? "h-4 w-4" : "h-5 w-5"} />
              </button>

              {!isVinyl && (
                <span
                  className={`hidden font-mono tabular-nums text-slate-400 ${
                    isFloating ? "ml-0.5 text-[10px] md:inline" : "ml-1 w-20 text-[11px] sm:inline"
                  }`}
                >
                  {formatTime(displayPos)} / {formatTime(durationSecs)}
                </span>
              )}
            </div>

            {isVinyl && (
              <div className="mt-1 flex w-full items-center gap-2">
                <span className="w-9 text-right font-mono text-[10px] tabular-nums text-slate-400">
                  {formatTime(displayPos)}
                </span>
                <div className="flex-1">{seekbar}</div>
                <span className="w-9 font-mono text-[10px] tabular-nums text-slate-400">
                  {formatTime(durationSecs)}
                </span>
              </div>
            )}
          </div>

          {/* Right: 4 Focused Audio Controls (Sleep · Crossfade · Queue · Volume) */}
          <div
            ref={popoverAreaRef}
            className={`relative flex items-center justify-end ${
              isFloating ? "flex-1 gap-0.5" : "w-[32%] gap-1"
            }`}
          >
            <SleepTimerPopover
              mode={sleepTimerMode}
              remainingSecs={sleepTimerRemainingSecs}
              onSelect={(mode, mins) => void setSleepTimer(mode, mins)}
              isOpen={showSleepTimer}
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
              onToggle={() => {
                setShowSleepTimer(false);
                setShowVolume(false);
                setShowCrossfade((v) => !v);
              }}
            />

            <button
              type="button"
              onClick={() => setQueueOpen(!isQueueOpen)}
              title="播放队列 (Q)"
              aria-label="播放队列"
              className={`cursor-pointer rounded-lg p-2 transition ${
                isQueueOpen
                  ? "theme-accent-pill"
                  : "text-slate-400 hover:bg-white/10 hover:text-white"
              }`}
            >
              <ListMusic className="h-4 w-4" />
            </button>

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
          </div>
        </div>
      </footer>
    </div>
  );
}

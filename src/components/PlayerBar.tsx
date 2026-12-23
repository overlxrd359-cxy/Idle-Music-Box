import {
  ChevronUp,
  Ghost,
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
  InteractiveChristmasTree,
  PlayerBarHolidayCharms,
  PlayerBarSnowCap,
} from "@/components/christmas/PlayerBarHolidayDecor";
import {
  CrossfadeControlPopover,
  PlayModeButton,
  SleepTimerPopover,
  VolumeControlPopover,
} from "@/components/PlaybackControlPopovers";
import { SourceBadge } from "@/components/SourceBadge";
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
    scrobbleStatus,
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
    enterStealthMode,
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

  const displayPos = draggingPos ?? positionSecs;
  const progressPct = Math.min(100, Math.max(0, (displayPos / durationSecs) * 100));

  return (
    <footer className="glass-player relative z-30 shrink-0">
      {holidayActive && <PlayerBarSnowCap />}
      {holidayActive && <PlayerBarHolidayCharms />}
      {/* Top Edge Precision Seekbar (YesPlayMusic signature full-width thin progress bar) */}
      <div
        className="group relative -mt-1 flex h-2.5 w-full cursor-pointer items-center"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
          setHoverPercent(pct);
        }}
        onMouseLeave={() => setHoverPercent(null)}
      >
        {/* Background track */}
        <div className="h-[3px] w-full bg-white/10 transition-all group-hover:h-[5px]">
          <div
            className="h-full bg-gradient-to-r from-indigo-400 via-sky-400 to-purple-400 transition-[width] duration-100"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Hover time tooltip */}
        {hoverPercent !== null && (
          <div
            className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded-md bg-slate-900/95 px-2 py-0.5 font-mono text-[11px] text-slate-200 ring-1 ring-white/15"
            style={{ left: `${hoverPercent * 100}%` }}
          >
            {formatTime(hoverPercent * durationSecs)}
          </div>
        )}

        {/* Interactive native range input overlaid seamlessly */}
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

      {/* Main 3-Column Bar */}
      <div className="flex h-[70px] items-center justify-between px-6">
        {/* Left: Cover + Track Info + Like + Add to Playlist */}
        <div className="flex w-[32%] min-w-0 items-center gap-3.5">
          {currentTrack && (
            <div className="relative shrink-0">
              {holidayActive && <CoverSantaHat size="sm" />}
              <button
                onClick={() => setLyricsOpen(true)}
                className="group relative h-12 w-12 cursor-pointer overflow-hidden rounded-xl shadow-lg shadow-black/40 transition hover:scale-105"
                title="展开沉浸歌词舞台"
              >
                <CoverArt
                  gradient={currentTrack.coverGradient}
                  coverUrl={currentTrack.coverUrl}
                  title={currentTrack.title}
                  size="xs"
                  className="h-full w-full"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition group-hover:opacity-100">
                  <ChevronUp className="h-5 w-5 text-white" />
                </div>
              </button>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p
                onClick={() => setLyricsOpen(true)}
                className="cursor-pointer truncate text-sm font-semibold text-white hover:underline"
              >
                {currentTrack?.title ?? "Idle Music Box"}
              </p>
              {currentTrack && (
                <SourceBadge
                  source={currentTrack.source}
                  neteaseId={currentTrack.neteaseId}
                  qqMid={currentTrack.qqMid}
                />
              )}
              {currentTrack && (
                <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-sky-300">
                  {currentTrack.isTrial
                    ? "试听"
                    : usingRust
                      ? currentTrack.qualityTag
                      : currentTrack.qualityTag}
                </span>
              )}
            </div>
            <div className="flex">
              {currentTrack ? (
                <ArtistLinks
                  artistText={currentTrack.artist}
                  artists={currentTrack.artists}
                  qqSingers={currentTrack.qqSingers}
                  className="text-xs text-slate-400"
                />
              ) : (
                <p className="truncate text-xs text-slate-400">选择曲目或导入本地音频</p>
              )}
            </div>
          </div>

          {currentTrack && (
            <div className="flex items-center gap-1">
              <button
                onClick={toggleCurrentLike}
                title={isLiked ? "取消红心" : "喜欢这首歌"}
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-rose-400"
              >
                <Heart className={`h-4 w-4 ${isLiked ? "fill-rose-500 text-rose-500" : ""}`} />
              </button>
              {isPersonalFm && (
                <button
                  onClick={() => void fmTrashCurrent()}
                  title="不喜欢（移入私人 FM 垃圾桶并切下一首）"
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-amber-300"
                >
                  <ThumbsDown className="h-4 w-4" />
                </button>
              )}
              <button
                onClick={() => openAddToPlaylist(currentTrack)}
                title="添加到收藏歌单"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <ListPlus className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Center: Transport Controls */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-3">
            <PlayModeButton playMode={playMode} onCycle={cyclePlayMode} />

            <button
              onClick={prev}
              title="上一首"
              className="cursor-pointer rounded-lg p-2 text-slate-200 transition hover:bg-white/10"
            >
              <SkipBack className="h-5 w-5" />
            </button>

            <button
              onClick={togglePlay}
              title={isPlaying ? "暂停" : "播放"}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 shadow-lg shadow-indigo-500/20 transition hover:scale-105 active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              )}
            </button>

            <button
              onClick={next}
              title="下一首"
              className="cursor-pointer rounded-lg p-2 text-slate-200 transition hover:bg-white/10"
            >
              <SkipForward className="h-5 w-5" />
            </button>

            <span className="ml-1 hidden w-20 font-mono text-[11px] text-slate-400 sm:inline">
              {formatTime(displayPos)} / {formatTime(durationSecs)}
            </span>

            {holidayActive && <InteractiveChristmasTree />}
          </div>
        </div>

        {/* Right: Scrobble Status Dot + Crossfade Popover + Queue + Vertical Volume Popover + Stealth */}
        <div
          ref={popoverAreaRef}
          className="relative flex w-[32%] items-center justify-end gap-1.5"
        >
          <div
            title={
              scrobbleStatus.syncedCount > 0
                ? `已同步网易云听歌 ${scrobbleStatus.syncedCount} 首（累计 ${Math.round(scrobbleStatus.syncedSecs / 60)} 分钟），最近：${scrobbleStatus.lastTrackTitle ?? ""}`
                : "网易云听歌时长自动同步就绪（单曲真实播放 ≥60s 或 ≥2/3 自动上报）"
            }
            className="mr-1 hidden items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] text-white/45 xl:flex"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                scrobbleStatus.syncedCount > 0
                  ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]"
                  : "bg-white/25"
              }`}
            />
            <span className="font-mono">
              {scrobbleStatus.syncedCount > 0 ? `${scrobbleStatus.syncedCount}首` : "SYNC"}
            </span>
          </div>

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

          <div className="group relative">
            <button
              onClick={enterStealthMode}
              aria-label="潜行模式"
              className="cursor-pointer rounded-lg p-2 text-slate-400 transition hover:bg-indigo-500/20 hover:text-teal-300"
            >
              <Ghost className="h-4 w-4" />
            </button>
            <div className="pointer-events-none absolute right-0 bottom-full z-40 mb-2 whitespace-nowrap rounded-lg border border-white/12 bg-slate-950/92 px-2.5 py-1 text-[11px] font-medium text-white/95 opacity-0 shadow-xl backdrop-blur-md transition duration-150 group-hover:opacity-100">
              潜行模式
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

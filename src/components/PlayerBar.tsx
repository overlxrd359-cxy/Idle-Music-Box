import { useState } from "react";
import {
  ChevronUp,
  Ghost,
  Heart,
  ListMusic,
  ListPlus,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { ArtistLinks } from "@/components/ArtistLinks";
import { useAppStore } from "@/stores/useAppStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return "0:00";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function PlayerBar() {
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);
  const isQueueOpen = useAppStore((s) => s.isQueueOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);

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
    togglePlay,
    next,
    prev,
    seek,
    setVolume,
    setCrossfade,
    cyclePlayMode,
    toggleCurrentLike,
    enterStealthMode,
  } = useUnifiedPlayback();

  const [draggingPos, setDraggingPos] = useState<number | null>(null);
  const [hoverPercent, setHoverPercent] = useState<number | null>(null);
  const [showCrossfade, setShowCrossfade] = useState(false);

  const displayPos = draggingPos ?? positionSecs;
  const progressPct = Math.min(100, Math.max(0, (displayPos / durationSecs) * 100));

  return (
    <footer className="glass-player relative z-30 shrink-0">
      {/* Top Edge Precision Seekbar (YesPlayMusic signature full-width thin progress bar) */}
      <div
        className="group relative h-2.5 w-full cursor-pointer -mt-1 flex items-center"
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
            <button
              onClick={() => setLyricsOpen(true)}
              className="group relative h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-xl shadow-lg shadow-black/40 transition hover:scale-105"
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
                  className="text-xs text-slate-400"
                />
              ) : (
                <p className="truncate text-xs text-slate-400">
                  选择曲目或导入本地音频
                </p>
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
                <Heart
                  className={`h-4 w-4 ${
                    isLiked ? "fill-rose-500 text-rose-500" : ""
                  }`}
                />
              </button>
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
            <button
              onClick={cyclePlayMode}
              title={`播放模式：${playMode}`}
              className="cursor-pointer rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              {playMode === "shuffle" ? (
                <Shuffle className="h-4 w-4 text-indigo-300" />
              ) : playMode === "repeatOne" ? (
                <Repeat1 className="h-4 w-4 text-indigo-300" />
              ) : (
                <Repeat
                  className={`h-4 w-4 ${
                    playMode === "repeatAll" ? "text-indigo-300" : ""
                  }`}
                />
              )}
            </button>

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
          </div>
        </div>

        {/* Right: Scrobble Status Dot + Crossfade Popover + Queue + Volume + Stealth */}
        <div className="relative flex w-[32%] items-center justify-end gap-2">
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
              {scrobbleStatus.syncedCount > 0
                ? `${scrobbleStatus.syncedCount}首`
                : "SYNC"}
            </span>
          </div>
          {/* Crossfade quick control */}
          <div className="relative">
            <button
              onClick={() => setShowCrossfade((v) => !v)}
              title="连播过渡 (Gapless / Crossfade)"
              className={`flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-xs transition ${
                showCrossfade
                  ? "bg-indigo-500/25 text-indigo-200"
                  : "text-slate-400 hover:bg-white/10 hover:text-white"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden font-mono text-[11px] lg:inline">
                {crossfadeSecs <= 0.05 ? "0s" : `${crossfadeSecs.toFixed(1)}s`}
              </span>
            </button>

            {showCrossfade && (
              <div className="glass-panel absolute right-0 bottom-12 w-60 rounded-2xl p-4 shadow-2xl">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">连播过渡</span>
                  <span className="font-mono text-indigo-300">
                    {crossfadeSecs <= 0.05
                      ? "Gapless 无缝"
                      : `${crossfadeSecs.toFixed(1)}s 淡入淡出`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.5}
                  value={crossfadeSecs}
                  onChange={(e) => setCrossfade(Number(e.target.value))}
                  className="w-full accent-indigo-400"
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  切歌与自然连播时平滑淡入淡出过渡。
                </p>
              </div>
            )}
          </div>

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

          {/* Volume */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
              className="cursor-pointer p-1 text-slate-400 hover:text-white"
            >
              {volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-20 cursor-pointer accent-indigo-400"
              aria-label="音量"
            />
          </div>

          <button
            onClick={enterStealthMode}
            title="一键进入潜行模式"
            className="cursor-pointer rounded-lg p-2 text-slate-400 transition hover:bg-indigo-500/20 hover:text-indigo-200"
          >
            <Ghost className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}

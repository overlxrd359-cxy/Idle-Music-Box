import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Ghost,
  Heart,
  Layers,
  ListPlus,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { ArtistLinks } from "@/components/ArtistLinks";
import { useAppStore } from "@/stores/useAppStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return "0:00";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function LyricsStageModal() {
  const isLyricsOpen = useAppStore((s) => s.isLyricsOpen);
  const setLyricsOpen = useAppStore((s) => s.setLyricsOpen);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const tracks = useAppStore((s) => s.tracks);

  const {
    currentTrack,
    isPlaying,
    positionSecs,
    durationSecs,
    isLiked,
    energy,
    usingRust,
    rustQueue,
    togglePlay,
    next,
    prev,
    seek,
    playTrack,
    toggleCurrentLike,
    enterStealthMode,
  } = useUnifiedPlayback();

  const [coverflowMode, setCoverflowMode] = useState(false);
  const [draggingPos, setDraggingPos] = useState<number | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  const lyrics = currentTrack?.lyrics ?? [
    { time: 0, text: "纯音乐 / 暂无歌词", subText: "静享旋律与极光夜色" },
  ];

  let activeLyricIdx = 0;
  for (let i = 0; i < lyrics.length; i++) {
    if (positionSecs >= lyrics[i].time) activeLyricIdx = i;
  }

  useEffect(() => {
    if (isLyricsOpen) {
      activeLineRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeLyricIdx, isLyricsOpen]);

  if (!isLyricsOpen || !currentTrack) return null;

  const displayPos = draggingPos ?? positionSecs;
  const breathScale = 1 + (usingRust ? energy.bass * 0.04 : 0);

  return (
    /* Translucent scrim lets the live WebGL2 Arctic Aurora + shooting stars shine right through! */
    <div className="fixed inset-0 z-50 flex flex-col bg-[#040711]/52 backdrop-blur-md">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between px-10 py-6">
        <button
          onClick={() => setLyricsOpen(false)}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/8 text-white/80 backdrop-blur-md transition hover:bg-white/16 hover:text-white"
          title="收起沉浸播放页 (Esc)"
        >
          <ChevronDown className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5">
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

          <button
            onClick={enterStealthMode}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-3.5 py-2 text-xs font-semibold text-white/90 backdrop-blur-md transition hover:bg-white/18"
          >
            <Ghost className="h-3.5 w-3.5 text-teal-300" />
            潜行模式
          </button>
        </div>
      </div>

      {/* Main Split Stage */}
      <div className="grid min-h-0 flex-1 grid-cols-1 items-center gap-10 px-12 pb-12 lg:grid-cols-12">
        {/* Left: Editorial Cover / 3D Coverflow + Controls */}
        <div className="flex flex-col items-center justify-center lg:col-span-6">
          {coverflowMode ? (
            <div className="w-full max-w-xl">
              <Coverflow3D
                compact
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
            <div
              className="relative h-72 w-72 transition-transform duration-150 sm:h-84 sm:w-84"
              style={{ transform: `scale(${breathScale})` }}
            >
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

          {/* Track Meta & Transport */}
          <div className="mt-8 w-full max-w-sm">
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
                className="h-1 flex-1 cursor-pointer accent-teal-300"
              />
              <span className="w-9 text-right font-mono text-[11px] text-white/50">
                {formatTime(durationSecs)}
              </span>
            </div>

            {/* Transport */}
            <div className="mt-5 flex items-center justify-center gap-7">
              <button
                onClick={prev}
                className="cursor-pointer rounded-full p-2.5 text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <SkipBack className="h-6 w-6" />
              </button>
              <button
                onClick={togglePlay}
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
                className="cursor-pointer rounded-full p-2.5 text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <SkipForward className="h-6 w-6" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Synced Click-to-Seek Lyrics */}
        <div
          className="hidden h-full max-h-[70vh] flex-col justify-start overflow-y-auto pl-4 pr-6 lg:col-span-6 lg:flex"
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
                  <p className="text-2xl font-extrabold leading-snug tracking-tight sm:text-[30px]">
                    {line.text}
                  </p>
                  {line.subText && (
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

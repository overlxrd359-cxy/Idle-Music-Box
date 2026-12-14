import { X, Play, Disc3 } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { CoverArt } from "@/components/CoverArt";

export function QueueDrawer() {
  const isQueueOpen = useAppStore((s) => s.isQueueOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const tracks = useAppStore((s) => s.tracks);
  const demoQueueIds = useAppStore((s) => s.demoQueueIds);

  const { usingRust, rustQueue, currentTrack, playTrack } = useUnifiedPlayback();

  if (!isQueueOpen) return null;

  const displayTracks = usingRust
    ? rustQueue.map((r) => ({
        id: r.id,
        title: r.title,
        artist: r.artist,
        album: "本地高解析音频",
        durationSecs: r.durationSecs,
        coverGradient: "linear-gradient(135deg, #1e1b4b 0%, #4f46e5 50%, #06b6d4 100%)",
        coverAccent: "#818cf8",
        palette: { primary: "#6366f1", secondary: "#22d3ee", accent: "#a855f7" },
        qualityTag: "LOCAL" as const,
        localPath: r.path,
      }))
    : demoQueueIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/35" onClick={() => setQueueOpen(false)}>
      <aside
        className="glass-panel flex h-full w-88 flex-col p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-white">当前播放队列</h3>
            <p className="text-xs text-slate-400">
              {usingRust ? "纯 Rust 本地引擎" : "精选演示队列"} · 共 {displayTracks.length} 首
            </p>
          </div>
          <button
            onClick={() => setQueueOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="flex-1 space-y-1.5 overflow-y-auto pr-1">
          {displayTracks.map((track) => {
            const active = currentTrack?.id === track.id;
            return (
              <li
                key={track.id}
                onClick={() => playTrack(track)}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 transition ${
                  active
                    ? "bg-indigo-500/20 ring-1 ring-indigo-400/30"
                    : "hover:bg-white/7"
                }`}
              >
                <div className="relative h-10 w-10 shrink-0">
                  <CoverArt
                    gradient={track.coverGradient}
                    title={track.title}
                    size="xs"
                    className="h-full w-full"
                    rounded="rounded-lg"
                  />
                  <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/40 opacity-0 transition group-hover:opacity-100">
                    {active ? (
                      <Disc3 className="h-4 w-4 animate-spin text-indigo-300" />
                    ) : (
                      <Play className="h-4 w-4 fill-white text-white" />
                    )}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-sm font-medium ${
                      active ? "text-indigo-200" : "text-slate-100"
                    }`}
                  >
                    {track.title}
                  </p>
                  <p className="truncate text-xs text-slate-400">{track.artist}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}

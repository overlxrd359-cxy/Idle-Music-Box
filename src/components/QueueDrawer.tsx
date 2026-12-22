import { Crosshair, Disc3, FolderPlus, Play, Trash2, X } from "lucide-react";
import { useRef } from "react";
import { CoverArt } from "@/components/CoverArt";
import { SourceBadge } from "@/components/SourceBadge";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { useAppStore } from "@/stores/useAppStore";
import { useToastStore } from "@/stores/useToastStore";

const FALLBACK_GRAD = "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

export function QueueDrawer() {
  const isQueueOpen = useAppStore((s) => s.isQueueOpen);
  const setQueueOpen = useAppStore((s) => s.setQueueOpen);
  const showToast = useToastStore((s) => s.showToast);

  const {
    rustQueue,
    rustCurrentIndex,
    playRustIndex,
    removeFromQueue,
    clearQueue,
    pickLocalFiles,
  } = useUnifiedPlayback();

  const activeItemRef = useRef<HTMLLIElement | null>(null);

  if (!isQueueOpen) return null;

  const displayTracks = rustQueue.map((r, idx) => ({
    key: `${r.id}-${idx}`,
    index: idx,
    id: r.id,
    source: r.source,
    neteaseId: r.neteaseId,
    qqMid: r.qqMid,
    title: r.title,
    artist: r.artist,
    album: r.album || "本地音频",
    coverUrl: r.coverUrl || undefined,
    coverGradient: FALLBACK_GRAD,
    qualityTag: r.isTrial ? "试听" : r.qualityTag || "LOCAL",
    active: rustCurrentIndex === idx,
  }));

  const scrollToActive = () => {
    activeItemRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35"
      onClick={() => setQueueOpen(false)}
    >
      <aside
        className="glass-panel flex h-full w-96 max-w-[92vw] flex-col p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white">当前播放队列</h3>
            <p className="text-xs text-slate-400">
              纯 Rust 双轨引擎 · 共 {displayTracks.length} 首
            </p>
          </div>

          <div className="flex items-center gap-1">
            {displayTracks.length > 0 && (
              <button
                onClick={scrollToActive}
                title="定位当前播放曲目"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-teal-300"
              >
                <Crosshair className="h-4 w-4" />
              </button>
            )}
            {displayTracks.length > 0 && (
              <button
                onClick={async () => {
                  await clearQueue();
                  showToast("已清空当前播放队列", "info");
                }}
                title="清空播放队列"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={() => setQueueOpen(false)}
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="关闭队列"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {displayTracks.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <Disc3 className="h-10 w-10 text-white/25" />
            <p className="text-sm font-medium text-white/70">播放队列为空</p>
            <p className="text-xs text-white/45">
              从搜索/歌单播放网易云或 QQ 音乐，或直接导入本地无损音频
            </p>
            <button
              onClick={() => void pickLocalFiles()}
              className="mt-2 flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/12 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              导入本地音频
            </button>
          </div>
        ) : (
          <ul className="flex-1 space-y-1 overflow-y-auto pr-1">
            {displayTracks.map((track) => (
              <li
                key={track.key}
                ref={track.active ? activeItemRef : null}
                onClick={() => void playRustIndex(track.index)}
                className={`group flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 transition ${
                  track.active ? "bg-teal-400/16 ring-1 ring-teal-300/35" : "hover:bg-white/8"
                }`}
              >
                <div className="relative h-10 w-10 shrink-0">
                  <CoverArt
                    gradient={track.coverGradient}
                    coverUrl={track.coverUrl}
                    title={track.title}
                    size="xs"
                    className="h-full w-full"
                    rounded="rounded-lg"
                  />
                  <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45 opacity-0 transition group-hover:opacity-100">
                    {track.active ? (
                      <Disc3 className="h-4 w-4 animate-spin text-teal-300" />
                    ) : (
                      <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                    )}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p
                      className={`truncate text-sm font-medium ${
                        track.active ? "text-teal-200" : "text-slate-100"
                      }`}
                    >
                      {track.title}
                    </p>
                    <SourceBadge
                      source={track.source}
                      neteaseId={track.neteaseId}
                      qqMid={track.qqMid}
                    />
                    <span className="shrink-0 rounded bg-white/10 px-1 py-0.5 font-mono text-[9px] font-semibold text-sky-300/90">
                      {track.qualityTag}
                    </span>
                  </div>
                  <p className="truncate text-xs text-slate-400">{track.artist}</p>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    void removeFromQueue(track.index);
                  }}
                  title="移出队列"
                  className="cursor-pointer rounded-lg p-1.5 text-white/35 opacity-0 transition group-hover:opacity-100 hover:bg-rose-500/18 hover:text-rose-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

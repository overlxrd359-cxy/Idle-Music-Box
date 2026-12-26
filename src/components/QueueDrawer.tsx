import {
  ArrowUpToLine,
  Crosshair,
  Disc3,
  FolderPlus,
  GripVertical,
  Play,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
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
    moveQueueItem,
    clearQueue,
    pickLocalFiles,
  } = useUnifiedPlayback();

  const [filter, setFilter] = useState("");
  const [dragFromIdx, setDragFromIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const activeItemRef = useRef<HTMLLIElement | null>(null);

  if (!isQueueOpen) return null;

  const trimmedFilter = filter.trim().toLowerCase();
  const canDragReorder = trimmedFilter.length === 0;

  const displayTracks = rustQueue
    .map((r, idx) => ({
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
    }))
    .filter((t) => {
      if (!trimmedFilter) return true;
      return (
        t.title.toLowerCase().includes(trimmedFilter) ||
        t.artist.toLowerCase().includes(trimmedFilter) ||
        t.album.toLowerCase().includes(trimmedFilter)
      );
    });

  const scrollToActive = () => {
    setFilter("");
    window.setTimeout(() => {
      activeItemRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 0);
  };

  const handleMoveToPlayNext = (fromIdx: number, title: string) => {
    if (rustQueue.length < 2) return;
    const cur = rustCurrentIndex ?? -1;
    let target = cur >= 0 ? cur + 1 : 0;
    if (fromIdx < target) {
      target -= 1;
    }
    target = Math.max(0, Math.min(rustQueue.length - 1, target));
    if (target === fromIdx) {
      showToast(`《${title}》已经在下一首位置`, "info", 1800);
      return;
    }
    void moveQueueItem(fromIdx, target);
    showToast(`已将《${title}》移至下一首播放`, "success", 2000);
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
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-white">当前播放队列</h3>
            <p className="text-xs text-slate-400">
              纯 Rust 双轨引擎 · 共 {rustQueue.length} 首
              {trimmedFilter ? `（匹配 ${displayTracks.length} 首）` : " · 支持拖拽调序"}
            </p>
          </div>

          <div className="flex items-center gap-1">
            {rustQueue.length > 0 && (
              <button
                type="button"
                onClick={scrollToActive}
                title="定位当前播放曲目"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-teal-300"
              >
                <Crosshair className="h-4 w-4" />
              </button>
            )}
            {rustQueue.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await clearQueue();
                  setFilter("");
                  showToast("已清空当前播放队列", "info");
                }}
                title="清空播放队列"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setQueueOpen(false)}
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="关闭队列"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* In-Queue Quick Search */}
        {rustQueue.length > 0 && (
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="在队列内搜歌名 / 歌手 / 专辑..."
              className="w-full rounded-xl bg-white/8 py-2 pr-8 pl-8 text-xs text-white placeholder-white/40 focus:bg-white/12 focus:outline-none"
            />
            {filter && (
              <button
                type="button"
                onClick={() => setFilter("")}
                aria-label="清空队列搜索"
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-white/45 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {rustQueue.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <Disc3 className="h-10 w-10 text-white/25" />
            <p className="text-sm font-medium text-white/70">播放队列为空</p>
            <p className="text-xs text-white/45">
              从搜索/歌单播放网易云或 QQ 音乐，或直接导入本地无损音频
            </p>
            <button
              type="button"
              onClick={() => void pickLocalFiles()}
              className="mt-2 flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/12 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              导入本地音频
            </button>
          </div>
        ) : displayTracks.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <p className="text-xs text-white/50">队列中未找到包含「{filter}」的曲目</p>
            <button
              type="button"
              onClick={() => setFilter("")}
              className="cursor-pointer rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white/80 hover:bg-white/18"
            >
              清空筛选
            </button>
          </div>
        ) : (
          <ul className="flex-1 space-y-1 overflow-y-auto pr-1">
            {displayTracks.map((track) => {
              const isDropTarget = dragOverIdx === track.index && dragFromIdx !== track.index;
              return (
                <li
                  key={track.key}
                  ref={track.active ? activeItemRef : null}
                  draggable={canDragReorder}
                  onDragStart={(e) => {
                    if (!canDragReorder) return;
                    setDragFromIdx(track.index);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    if (!canDragReorder || dragFromIdx === null) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverIdx !== track.index) {
                      setDragOverIdx(track.index);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (canDragReorder && dragFromIdx !== null && dragFromIdx !== track.index) {
                      void moveQueueItem(dragFromIdx, track.index);
                    }
                    setDragFromIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragFromIdx(null);
                    setDragOverIdx(null);
                  }}
                  onClick={() => void playRustIndex(track.index)}
                  className={`group flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2 transition ${
                    track.active
                      ? "theme-accent-pill"
                      : isDropTarget
                        ? "bg-white/16 ring-1 ring-teal-300/60"
                        : "hover:bg-white/8"
                  }`}
                >
                  {canDragReorder && (
                    <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-white/25 opacity-0 transition group-hover:opacity-100" />
                  )}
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
                          track.active ? "theme-accent-text" : "text-slate-100"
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

                  <div className="flex items-center gap-0.5">
                    {!track.active && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveToPlayNext(track.index, track.title);
                        }}
                        title="移至下一首播放"
                        className="cursor-pointer rounded-lg p-1.5 text-white/35 opacity-0 transition group-hover:opacity-100 hover:bg-white/12 hover:text-teal-300"
                      >
                        <ArrowUpToLine className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void removeFromQueue(track.index);
                      }}
                      title="移出队列"
                      className="cursor-pointer rounded-lg p-1.5 text-white/35 opacity-0 transition group-hover:opacity-100 hover:bg-rose-500/18 hover:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </div>
  );
}

import { Heart, ListEnd, ListPlus, Play, Search, SkipForward, Trophy, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ArtistLinks } from "@/components/ArtistLinks";
import { CoverArt } from "@/components/CoverArt";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { qqTrackToMusicTrack } from "@/lib/qqSession";
import { isTauriEnv, type QqToplistDetailDto, qqApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";

const FALLBACK_GRAD = "linear-gradient(145deg, #0f2928 0%, #164e4a 55%, #0a1420 100%)";

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function QqToplistDetailView({ topId, period }: { topId: number; period?: string }) {
  const navigate = useAppStore((s) => s.navigate);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const showToast = useToastStore((s) => s.showToast);

  const qqLikedMids = useQqStore((s) => s.likedSongMids);
  const qqToggleLike = useQqStore((s) => s.toggleLikeQq);
  const { currentTrack, playQqTracks, playNextQq, enqueueQq } = useUnifiedPlayback();

  const [detail, setDetail] = useState<QqToplistDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [expandDesc, setExpandDesc] = useState(false);

  useEffect(() => {
    if (!isTauriEnv()) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setFilter("");
    setExpandDesc(false);
    qqApi
      .getToplistDetail(topId, period, 100)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(parseAppError(err).message, "error", 3600);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [topId, period, showToast]);

  if (loading && !detail) {
    return <div className="py-20 text-center text-sm text-white/50">正在加载 QQ 音乐巅峰榜...</div>;
  }

  if (!detail) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <p className="text-sm text-white/55">QQ 音乐排行榜加载失败，请稍后重试</p>
        <button
          onClick={() => navigate({ name: "explore" })}
          className="cursor-pointer rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white/85 transition hover:bg-white/18"
        >
          返回发现页
        </button>
      </div>
    );
  }

  const { toplist, description, totalNum, tracks } = detail;
  const filtered = tracks.filter((t) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-[1200px] space-y-10 pb-14">
      <div className="flex flex-col gap-8 sm:flex-row sm:items-end">
        <div className="h-56 w-56 shrink-0">
          <CoverArt
            gradient={FALLBACK_GRAD}
            coverUrl={toplist.coverUrl}
            title={toplist.title}
            size="lg"
            rounded="rounded-2xl"
            ambientShadow
            className="h-full w-full"
          />
        </div>

        <div className="flex flex-1 flex-col justify-between">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-widest text-emerald-300/90 uppercase">
              <Trophy className="h-3.5 w-3.5" />
              QQ MUSIC TOPLIST
            </p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-white">
              {toplist.title}
            </h1>
            <p className="mt-2 text-xs font-medium text-white/50">
              {[
                toplist.period,
                toplist.updateTips,
                `共 ${totalNum} 首（展示前 ${tracks.length} 首）`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {description && (
              <p
                onClick={() => setExpandDesc((v) => !v)}
                className={`mt-3 max-w-2xl cursor-pointer whitespace-pre-line text-xs leading-relaxed text-white/60 ${
                  expandDesc ? "" : "line-clamp-2"
                }`}
              >
                {description}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                if (filtered.length > 0) {
                  playQqTracks(filtered, 0);
                }
              }}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:scale-[1.02]"
            >
              <Play className="h-4 w-4 fill-current" />
              播放全部
            </button>

            <div className="relative ml-auto flex items-center gap-2">
              {filter.trim() && (
                <span className="text-[11px] font-medium text-emerald-300/85">
                  {filtered.length} / {tracks.length} 首
                </span>
              )}
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="搜索榜单内音乐"
                  className="w-52 rounded-lg bg-white/8 py-2 pr-7 pl-8 text-xs text-white placeholder-white/40 focus:bg-white/12 focus:outline-none"
                />
                {filter && (
                  <button
                    type="button"
                    onClick={() => setFilter("")}
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-white/45 hover:text-white"
                    aria-label="清空筛选"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ul className="space-y-1">
        {filtered.map((tr, idx) => {
          const active = currentTrack?.qqMid === tr.songMid;
          const liked = qqLikedMids.includes(tr.songMid);
          const rank = idx + 1;
          return (
            <li
              key={tr.songMid}
              onClick={() => playQqTracks(filtered, idx)}
              onContextMenu={(e) => {
                e.preventDefault();
                openContextMenu({
                  provider: "qq",
                  x: e.clientX,
                  y: e.clientY,
                  track: tr,
                  queue: filtered,
                  index: idx,
                });
              }}
              className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                active ? "bg-white/14" : "hover:bg-white/8"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <span
                  className={`w-6 text-right font-mono text-xs font-bold ${
                    rank <= 3 ? "text-emerald-300" : "text-white/35"
                  }`}
                >
                  {rank}
                </span>
                <CoverArt
                  gradient={FALLBACK_GRAD}
                  coverUrl={tr.coverUrl}
                  title={tr.title}
                  size="xs"
                  rounded="rounded-lg"
                  className="h-11 w-11 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p
                      className={`truncate text-[15px] font-semibold ${
                        active ? "text-emerald-300" : "text-white"
                      }`}
                    >
                      {tr.title}
                    </p>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white/65">
                      {tr.qualityTag}
                    </span>
                    {tr.payPlay === 1 && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                        VIP
                      </span>
                    )}
                  </div>
                  <div className="flex">
                    <ArtistLinks
                      artistText={tr.artist}
                      qqSingers={tr.singers}
                      className="text-xs text-white/50"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (tr.albumMid) {
                    navigate({ name: "album", qqAlbumMid: tr.albumMid });
                  }
                }}
                className="hidden w-52 cursor-pointer truncate text-left text-xs text-white/45 hover:text-white hover:underline md:block"
              >
                {tr.album}
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void qqToggleLike(
                      { songId: tr.songId, songMid: tr.songMid, title: tr.title },
                      tr,
                    );
                  }}
                  title={liked ? "取消喜欢" : "添加到我喜欢"}
                  className="cursor-pointer rounded-lg p-1.5 text-white/45 transition hover:bg-white/10 hover:text-rose-400"
                >
                  <Heart className={`h-4 w-4 ${liked ? "fill-rose-500 text-rose-500" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openAddToPlaylist(qqTrackToMusicTrack(tr));
                  }}
                  title="收藏到 QQ 歌单"
                  className="cursor-pointer rounded-lg p-1.5 text-white/45 opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-white"
                >
                  <ListPlus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playNextQq(tr);
                    showToast(`已插播下一首：${tr.title}`, "success");
                  }}
                  title="下一首播放"
                  className="cursor-pointer rounded-lg p-1.5 text-white/45 opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-emerald-300"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    enqueueQq(tr);
                    showToast(`已加入播放队列：${tr.title}`, "info");
                  }}
                  title="加入播放队列"
                  className="cursor-pointer rounded-lg p-1.5 text-white/45 opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-white"
                >
                  <ListEnd className="h-4 w-4" />
                </button>
                <span className="w-11 text-right font-mono text-xs text-white/45">
                  {formatDuration(tr.durationSecs)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

import { Heart, ListEnd, ListPlus, Play, Search, SkipForward, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArtistLinks } from "@/components/ArtistLinks";
import { CoverArt } from "@/components/CoverArt";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { qqTrackToMusicTrack } from "@/lib/qqSession";
import {
  isTauriEnv,
  type NeteasePlaylistDetailDto,
  neteaseApi,
  type QqPlaylistDetailDto,
  qqApi,
} from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";

const FALLBACK_GRAD = "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function PlaylistDetailView({
  neteaseId,
  qqDissId,
}: {
  playlistId?: string;
  neteaseId?: number;
  qqDissId?: number;
}) {
  const navigate = useAppStore((s) => s.navigate);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const showToast = useToastStore((s) => s.showToast);

  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const ncmToggleLike = useNeteaseStore((s) => s.toggleLikeNetease);
  const qqUser = useQqStore((s) => s.user);
  const qqUserPlaylists = useQqStore((s) => s.userPlaylists);
  const qqLikedMids = useQqStore((s) => s.likedSongMids);
  const qqToggleLike = useQqStore((s) => s.toggleLikeQq);
  const qqRemoveFromPlaylist = useQqStore((s) => s.removeTrackFromQqPlaylist);
  const qqRemovePendingKeys = useQqStore((s) => s.playlistRemovePendingKeys);
  const qqToggleFavPlaylist = useQqStore((s) => s.toggleFavQqPlaylist);
  const qqPlaylistFavPendingIds = useQqStore((s) => s.playlistFavPendingIds);

  const { currentTrack, playNeteaseTracks, playQqTracks, playNextQq, enqueueQq } =
    useUnifiedPlayback();

  const [filter, setFilter] = useState("");
  const [ncmDetail, setNcmDetail] = useState<NeteasePlaylistDetailDto | null>(null);
  const [qqDetail, setQqDetail] = useState<QqPlaylistDetailDto | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isTauriEnv()) return;
    if (neteaseId) {
      let cancelled = false;
      setLoading(true);
      neteaseApi
        .getPlaylistDetail(neteaseId)
        .then((res) => {
          if (!cancelled) setNcmDetail(res);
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
    }
    if (qqDissId) {
      let cancelled = false;
      setLoading(true);
      qqApi
        .getPlaylistDetail(qqDissId)
        .then((res) => {
          if (!cancelled) setQqDetail(res);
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
    }
  }, [neteaseId, qqDissId, showToast]);

  const ownedQqPlaylist = useMemo(() => {
    if (!qqDissId || !qqUser || qqUser.isExpired) return null;
    const matched = qqUserPlaylists.find((p) => p.id === qqDissId && p.isUserCreated);
    if (!matched) return null;
    const dirId =
      matched.dirId && matched.dirId > 0 ? matched.dirId : (qqDetail?.playlist.dirId ?? 0);
    return dirId > 0 ? { ...matched, dirId } : null;
  }, [qqDissId, qqUser, qqUserPlaylists, qqDetail]);

  const handleQqTrackRemovedLocally = useCallback((removedMid: string) => {
    setQqDetail((prev) => {
      if (!prev) return prev;
      const nextTracks = prev.tracks.filter((t) => t.songMid !== removedMid);
      if (nextTracks.length === prev.tracks.length) return prev;
      return {
        ...prev,
        playlist: {
          ...prev.playlist,
          trackCount: Math.max(0, prev.playlist.trackCount - 1),
        },
        tracks: nextTracks,
      };
    });
  }, []);

  if (qqDissId) {
    if (loading && !qqDetail) {
      return (
        <div className="py-20 text-center text-sm text-white/50">正在加载 QQ 音乐歌单详情...</div>
      );
    }
    if (!qqDetail) {
      return (
        <div className="py-20 text-center text-sm text-white/50">
          QQ 音乐歌单加载失败，请检查网络或登录状态
        </div>
      );
    }

    const { playlist, tracks } = qqDetail;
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
              coverUrl={playlist.coverUrl}
              title={playlist.title}
              size="lg"
              rounded="rounded-2xl"
              ambientShadow
              className="h-full w-full"
            />
          </div>

          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-widest text-emerald-300/90 uppercase">
                QQ MUSIC PLAYLIST
              </p>
              <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-white">
                {playlist.title}
              </h1>
              {playlist.subtitle && (
                <p className="mt-3 line-clamp-2 max-w-2xl text-sm leading-relaxed text-white/65">
                  {playlist.subtitle}
                </p>
              )}
              <p className="mt-2 text-xs font-medium text-white/45">
                {playlist.creator ? `by ${playlist.creator} · ` : ""}
                {playlist.trackCount} 首歌
              </p>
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

              {!ownedQqPlaylist && (
                <button
                  type="button"
                  disabled={Boolean(qqPlaylistFavPendingIds[playlist.id])}
                  onClick={() => void qqToggleFavPlaylist(playlist)}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                    qqUserPlaylists.some((p) => p.id === playlist.id && !p.isUserCreated)
                      ? "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40 hover:bg-rose-500/30"
                      : "bg-white/10 text-white/85 hover:bg-white/16"
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      qqUserPlaylists.some((p) => p.id === playlist.id && !p.isUserCreated)
                        ? "fill-rose-400 text-rose-400"
                        : ""
                    }`}
                  />
                  {qqUserPlaylists.some((p) => p.id === playlist.id && !p.isUserCreated)
                    ? "已收藏歌单"
                    : "收藏歌单"}
                </button>
              )}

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
                    placeholder="搜索歌单内音乐"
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
                    removableFromPlaylist: ownedQqPlaylist
                      ? {
                          dirId: ownedQqPlaylist.dirId,
                          playlistTitle: playlist.title,
                          onRemoved: handleQqTrackRemovedLocally,
                        }
                      : undefined,
                  });
                }}
                className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                  active ? "bg-white/14" : "hover:bg-white/8"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <span className="w-6 text-right font-mono text-xs text-white/35">{idx + 1}</span>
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
                    title={qqLikedMids.includes(tr.songMid) ? "取消喜欢" : "添加到我喜欢"}
                    className="cursor-pointer rounded-lg p-1.5 text-white/45 transition hover:bg-white/10 hover:text-rose-400"
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        qqLikedMids.includes(tr.songMid) ? "fill-rose-500 text-rose-500" : ""
                      }`}
                    />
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
                  {ownedQqPlaylist && tr.songId > 0 && (
                    <button
                      type="button"
                      disabled={Boolean(
                        qqRemovePendingKeys[`${ownedQqPlaylist.dirId}:${tr.songId}`],
                      )}
                      onClick={(e) => {
                        e.stopPropagation();
                        void qqRemoveFromPlaylist(
                          ownedQqPlaylist.dirId,
                          tr.songId,
                          playlist.title,
                          tr.songMid,
                          tr.title,
                        ).then((ok) => {
                          if (ok) handleQqTrackRemovedLocally(tr.songMid);
                        });
                      }}
                      title="从当前自建歌单移出"
                      aria-label={`从当前歌单移出 ${tr.title}`}
                      className="cursor-pointer rounded-lg p-1.5 text-white/45 opacity-0 transition group-hover:opacity-100 hover:bg-rose-500/15 hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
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

  if (neteaseId) {
    if (loading && !ncmDetail) {
      return (
        <div className="py-20 text-center text-sm text-white/50">正在加载网易云歌单详情...</div>
      );
    }
    if (!ncmDetail) {
      return (
        <div className="py-20 text-center text-sm text-white/50">歌单加载失败，请检查网络连接</div>
      );
    }

    const { playlist, tracks } = ncmDetail;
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
              coverUrl={playlist.coverUrl}
              title={playlist.title}
              size="lg"
              rounded="rounded-2xl"
              ambientShadow
              className="h-full w-full"
            />
          </div>

          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-widest text-teal-300/90 uppercase">
                NETEASE PLAYLIST
              </p>
              <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-white">
                {playlist.title}
              </h1>
              {playlist.subtitle && (
                <p className="mt-3 line-clamp-2 max-w-2xl text-sm leading-relaxed text-white/65">
                  {playlist.subtitle}
                </p>
              )}
              <p className="mt-2 text-xs font-medium text-white/45">
                by {playlist.creator} · {playlist.trackCount} 首歌
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                onClick={() => {
                  if (filtered.length > 0) {
                    playNeteaseTracks(filtered, 0, playlist.id);
                  }
                }}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:scale-[1.02]"
              >
                <Play className="h-4 w-4 fill-current" />
                播放全部
              </button>

              <div className="relative ml-auto flex items-center gap-2">
                {filter.trim() && (
                  <span className="text-[11px] font-medium text-teal-300/85">
                    {filtered.length} / {tracks.length} 首
                  </span>
                )}
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                  <input
                    type="text"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="搜索歌单内音乐"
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
            const active = currentTrack?.neteaseId === tr.id;
            const liked = ncmLikedIds.includes(tr.id);
            return (
              <li
                key={tr.id}
                onClick={() => playNeteaseTracks(filtered, idx, playlist.id)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openContextMenu({
                    x: e.clientX,
                    y: e.clientY,
                    track: tr,
                    queue: filtered,
                    index: idx,
                    sourceId: playlist.id,
                  });
                }}
                className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                  active ? "bg-white/14" : "hover:bg-white/8"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <span className="w-6 text-right font-mono text-xs text-white/35">{idx + 1}</span>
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
                          active ? "text-teal-300" : "text-white"
                        }`}
                      >
                        {tr.title}
                      </p>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white/65">
                        {tr.qualityTag}
                      </span>
                      {tr.fee === 1 && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                          VIP
                        </span>
                      )}
                    </div>
                    <div className="flex">
                      <ArtistLinks
                        artistText={tr.artist}
                        artists={tr.artists}
                        className="text-xs text-white/50"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (tr.albumId > 0) {
                      navigate({ name: "album", albumId: tr.albumId });
                    }
                  }}
                  className="hidden w-52 cursor-pointer truncate text-left text-xs text-white/45 hover:text-white hover:underline md:block"
                >
                  {tr.album}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void ncmToggleLike(tr.id);
                    }}
                    className="cursor-pointer rounded-lg p-1.5 text-white/45 transition hover:bg-white/10 hover:text-rose-400"
                    title="喜欢"
                  >
                    <Heart className={`h-4 w-4 ${liked ? "fill-rose-500 text-rose-500" : ""}`} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openAddToPlaylist({
                        id: `ncm-${tr.id}`,
                        neteaseId: tr.id,
                        title: tr.title,
                        artist: tr.artist,
                        album: tr.album,
                        coverUrl: tr.coverUrl,
                        durationSecs: tr.durationSecs,
                        coverGradient: FALLBACK_GRAD,
                        coverAccent: "#5eead4",
                        palette: {
                          primary: "#2dd4bf",
                          secondary: "#38bdf8",
                          accent: "#818cf8",
                        },
                        qualityTag: (tr.qualityTag as "Hi-Res" | "SQ" | "HQ") || "HQ",
                      });
                    }}
                    className="cursor-pointer rounded-lg p-1.5 text-white/45 opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-white"
                    title="收藏到歌单"
                  >
                    <ListPlus className="h-4 w-4" />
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

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <p className="text-sm text-white/55">未找到该歌单</p>
      <button
        onClick={() => navigate({ name: "home" })}
        className="cursor-pointer rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white/85 transition hover:bg-white/18"
      >
        返回首页
      </button>
    </div>
  );
}

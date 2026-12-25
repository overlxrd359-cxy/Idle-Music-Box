import { Heart, ListEnd, ListPlus, Play, SkipForward } from "lucide-react";
import { useEffect, useState } from "react";
import { ArtistLinks } from "@/components/ArtistLinks";
import { CoverArt } from "@/components/CoverArt";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { qqTrackToMusicTrack } from "@/lib/qqSession";
import {
  isTauriEnv,
  type NeteaseAlbumDetailDto,
  neteaseApi,
  type QqAlbumDetailDto,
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

function formatYear(ts: number): string {
  if (!ts) return "";
  return new Date(ts).getFullYear().toString();
}

export function AlbumDetailView({
  albumId,
  qqAlbumMid,
}: {
  albumId?: number;
  qqAlbumMid?: string;
}) {
  const navigate = useAppStore((s) => s.navigate);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const showToast = useToastStore((s) => s.showToast);
  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const ncmToggleLike = useNeteaseStore((s) => s.toggleLikeNetease);
  const qqLikedMids = useQqStore((s) => s.likedSongMids);
  const qqToggleLike = useQqStore((s) => s.toggleLikeQq);
  const qqSubscribedAlbums = useQqStore((s) => s.subscribedAlbums);
  const qqToggleFavAlbum = useQqStore((s) => s.toggleFavQqAlbum);
  const qqAlbumFavPendingMids = useQqStore((s) => s.albumFavPendingMids);

  const { currentTrack, playNeteaseTracks, playQqTracks, playNextQq, enqueueQq } =
    useUnifiedPlayback();

  const [detail, setDetail] = useState<NeteaseAlbumDetailDto | null>(null);
  const [qqDetail, setQqDetail] = useState<QqAlbumDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandDesc, setExpandDesc] = useState(false);

  useEffect(() => {
    if (!isTauriEnv()) {
      setLoading(false);
      return;
    }
    if (qqAlbumMid) {
      let cancelled = false;
      setLoading(true);
      qqApi
        .getAlbumDetail(qqAlbumMid)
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
    if (albumId) {
      let cancelled = false;
      setLoading(true);
      neteaseApi
        .getAlbumDetail(albumId)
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
    }
    setLoading(false);
  }, [albumId, qqAlbumMid, showToast]);

  if (qqAlbumMid) {
    if (loading && !qqDetail) {
      return (
        <div className="py-20 text-center text-sm text-white/50">正在加载 QQ 音乐专辑详情...</div>
      );
    }
    if (!qqDetail) {
      return <div className="py-20 text-center text-sm text-white/50">QQ 音乐专辑加载失败</div>;
    }

    const { album, description, tracks } = qqDetail;
    return (
      <div className="mx-auto max-w-[1200px] space-y-10 pb-14">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-end">
          <div className="h-56 w-56 shrink-0">
            <CoverArt
              gradient={FALLBACK_GRAD}
              coverUrl={album.coverUrl}
              title={album.name}
              size="lg"
              rounded="rounded-2xl"
              ambientShadow
              className="h-full w-full"
            />
          </div>

          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-widest text-emerald-300/90 uppercase">
                QQ MUSIC ALBUM
              </p>
              <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-white">
                {album.name}
              </h1>
              <p className="mt-2.5 text-sm font-medium text-white/75">
                Album by{" "}
                {album.singerMid ? (
                  <button
                    type="button"
                    onClick={() => navigate({ name: "artist", qqSingerMid: album.singerMid })}
                    className="cursor-pointer font-bold text-white hover:underline"
                  >
                    {album.artist}
                  </button>
                ) : (
                  <span className="font-bold text-white">{album.artist}</span>
                )}
                {album.publishDate && ` · ${album.publishDate.slice(0, 4)}`} · {tracks.length} 首歌
              </p>

              {description && (
                <p
                  onClick={() => setExpandDesc((v) => !v)}
                  className={`mt-3 max-w-2xl cursor-pointer text-xs leading-relaxed text-white/55 ${
                    expandDesc ? "" : "line-clamp-2"
                  }`}
                >
                  {description}
                </p>
              )}
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                onClick={() => {
                  if (tracks.length > 0) playQqTracks(tracks, 0);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:scale-[1.02]"
              >
                <Play className="h-4 w-4 fill-current" />
                播放全部
              </button>
              <button
                type="button"
                disabled={Boolean(qqAlbumFavPendingMids[album.albumMid])}
                onClick={() => void qqToggleFavAlbum(album)}
                className={`flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  qqSubscribedAlbums.some((a) => a.albumMid === album.albumMid)
                    ? "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40 hover:bg-rose-500/30"
                    : "bg-white/10 text-white/85 hover:bg-white/16"
                }`}
              >
                <Heart
                  className={`h-3.5 w-3.5 ${
                    qqSubscribedAlbums.some((a) => a.albumMid === album.albumMid)
                      ? "fill-rose-400 text-rose-400"
                      : ""
                  }`}
                />
                {qqSubscribedAlbums.some((a) => a.albumMid === album.albumMid)
                  ? "已收藏专辑"
                  : "收藏专辑"}
              </button>
            </div>
          </div>
        </div>

        <ul className="space-y-1">
          {tracks.map((tr, idx) => {
            const active = currentTrack?.qqMid === tr.songMid;
            return (
              <li
                key={tr.songMid}
                onClick={() => playQqTracks(tracks, idx)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openContextMenu({
                    provider: "qq",
                    x: e.clientX,
                    y: e.clientY,
                    track: tr,
                    queue: tracks,
                    index: idx,
                  });
                }}
                className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                  active ? "bg-white/14" : "hover:bg-white/8"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <span className="w-6 text-right font-mono text-xs text-white/35">{idx + 1}</span>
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

  if (loading && !detail) {
    return <div className="py-20 text-center text-sm text-white/50">正在加载专辑详情...</div>;
  }

  if (!detail) {
    return <div className="py-20 text-center text-sm text-white/50">专辑加载失败</div>;
  }

  const { album, description, tracks } = detail;

  return (
    <div className="mx-auto max-w-[1200px] space-y-10 pb-14">
      {/* Editorial Album Header */}
      <div className="flex flex-col gap-8 sm:flex-row sm:items-end">
        <div className="h-56 w-56 shrink-0">
          <CoverArt
            gradient={FALLBACK_GRAD}
            coverUrl={album.coverUrl}
            title={album.name}
            size="lg"
            rounded="rounded-2xl"
            ambientShadow
            className="h-full w-full"
          />
        </div>

        <div className="flex flex-1 flex-col justify-between">
          <div>
            <p className="text-xs font-semibold tracking-widest text-teal-300/90 uppercase">
              ALBUM
            </p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-white">{album.name}</h1>
            <p className="mt-2.5 text-sm font-medium text-white/75">
              Album by{" "}
              <button
                type="button"
                onClick={() => {
                  if (album.artistId > 0) {
                    navigate({ name: "artist", artistId: album.artistId });
                  }
                }}
                className="cursor-pointer font-bold text-white hover:underline"
              >
                {album.artist}
              </button>
              {album.publishTime > 0 && ` · ${formatYear(album.publishTime)}`} · {tracks.length}{" "}
              首歌
            </p>

            {description && (
              <p
                onClick={() => setExpandDesc((v) => !v)}
                className={`mt-3 max-w-2xl cursor-pointer text-xs leading-relaxed text-white/55 ${
                  expandDesc ? "" : "line-clamp-2"
                }`}
              >
                {description}
              </p>
            )}
          </div>

          <div className="mt-6 flex items-center gap-3">
            <button
              onClick={() => {
                if (tracks.length > 0) playNeteaseTracks(tracks, 0, album.id);
              }}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:scale-[1.02]"
            >
              <Play className="h-4 w-4 fill-current" />
              播放全部
            </button>
          </div>
        </div>
      </div>

      {/* Track List */}
      <ul className="space-y-1">
        {tracks.map((tr, idx) => {
          const active = currentTrack?.neteaseId === tr.id;
          const liked = ncmLikedIds.includes(tr.id);
          return (
            <li
              key={tr.id}
              onClick={() => playNeteaseTracks(tracks, idx, album.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                openContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  track: tr,
                  queue: tracks,
                  index: idx,
                  sourceId: album.id,
                });
              }}
              className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                active ? "bg-white/14" : "hover:bg-white/8"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <span className="w-6 text-right font-mono text-xs text-white/35">{idx + 1}</span>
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

              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    void ncmToggleLike(tr.id);
                  }}
                  className="cursor-pointer rounded-lg p-1.5 text-white/45 hover:text-rose-400"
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
                      artists: tr.artists,
                      album: tr.album,
                      albumId: tr.albumId,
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
                  className="cursor-pointer rounded-lg p-1.5 text-white/45 opacity-0 transition group-hover:opacity-100 hover:text-white"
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

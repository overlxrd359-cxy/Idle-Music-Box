import { Heart, ListEnd, ListPlus, Play, SkipForward } from "lucide-react";
import { useEffect, useState } from "react";
import { ArtistLinks } from "@/components/ArtistLinks";
import { CoverArt } from "@/components/CoverArt";
import { TrackRowsSkeleton } from "@/components/Skeletons";
import { PlayingEqualizer } from "@/components/ui/PlayingEqualizer";
import { QualityBadge } from "@/components/ui/QualityBadge";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { qqTrackToMusicTrack } from "@/lib/qqSession";
import {
  isTauriEnv,
  type NeteaseSearchAllDto,
  neteaseApi,
  type QqSearchAllDto,
  qqApi,
} from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";

const FALLBACK_GRAD = "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

type SearchTab = "all" | "songs" | "artists" | "albums" | "playlists";
type SearchSource = "netease" | "qq";

export function SearchView({ query }: { query: string }) {
  const navigate = useAppStore((s) => s.navigate);
  const activeProvider = useAppStore((s) => s.activeProvider);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const showToast = useToastStore((s) => s.showToast);
  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const ncmToggleLike = useNeteaseStore((s) => s.toggleLikeNetease);
  const qqLikedMids = useQqStore((s) => s.likedSongMids);
  const qqToggleLike = useQqStore((s) => s.toggleLikeQq);

  const { playNeteaseTracks, playQqTracks, playNextQq, enqueueQq, currentTrack, isPlaying } =
    useUnifiedPlayback();

  const [source, setSource] = useState<SearchSource>(activeProvider);
  const [tab, setTab] = useState<SearchTab>("all");
  const [data, setData] = useState<NeteaseSearchAllDto | null>(null);
  const [qqData, setQqData] = useState<QqSearchAllDto | null>(null);
  const [loading, setLoading] = useState(false);

  // Follow topbar activeProvider switches immediately
  useEffect(() => {
    setSource(activeProvider);
    setTab("all");
  }, [activeProvider]);

  useEffect(() => {
    if (!isTauriEnv() || !query.trim()) return;
    let cancelled = false;
    setLoading(true);
    if (source === "netease") {
      neteaseApi
        .searchAll(query)
        .then((res) => {
          if (!cancelled) setData(res);
        })
        .catch((err) => {
          if (!cancelled) {
            showToast(parseAppError(err).message, "error", 3600);
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else {
      qqApi
        .searchAll(query, 25)
        .then((res) => {
          if (!cancelled) setQqData(res);
        })
        .catch((err) => {
          if (!cancelled) {
            showToast(parseAppError(err).message, "error", 3600);
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [query, source, showToast]);

  const tabs: { key: SearchTab; label: string }[] =
    source === "netease"
      ? [
          { key: "all", label: "综合" },
          { key: "songs", label: `单曲 (${data?.songs.length ?? 0})` },
          { key: "artists", label: `艺人 (${data?.artists.length ?? 0})` },
          { key: "albums", label: `专辑 (${data?.albums.length ?? 0})` },
          { key: "playlists", label: `歌单 (${data?.playlists.length ?? 0})` },
        ]
      : [
          { key: "all", label: "综合" },
          { key: "songs", label: `单曲 (${qqData?.songs.length ?? 0})` },
          { key: "artists", label: `艺人 (${qqData?.artists.length ?? 0})` },
          { key: "albums", label: `专辑 (${qqData?.albums.length ?? 0})` },
          { key: "playlists", label: `歌单 (${qqData?.playlists.length ?? 0})` },
        ];

  return (
    <div className="mx-auto max-w-[1200px] space-y-9 pb-14">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-[28px] font-extrabold tracking-tight text-white">“{query}”</h2>
          <SegmentedControl
            size="xs"
            ariaLabel="搜索平台"
            value={source}
            onChange={(next) => {
              setSource(next);
              setTab("all");
            }}
            options={[
              { key: "netease", label: "网易云音乐" },
              { key: "qq", label: "QQ 音乐" },
            ]}
            indicatorClassName={source === "qq" ? "bg-emerald-500/24" : "bg-white/14"}
            activeTextClassName={source === "qq" ? "text-emerald-200" : "text-white"}
          />
        </div>
        <div className="mt-4">
          <SegmentedControl
            size="sm"
            ariaLabel="搜索结果分类"
            value={tab}
            onChange={setTab}
            options={tabs}
          />
        </div>
      </div>

      {source === "qq" ? (
        loading && !qqData ? (
          <TrackRowsSkeleton rows={8} />
        ) : !qqData ||
          (qqData.songs.length === 0 &&
            qqData.artists.length === 0 &&
            qqData.albums.length === 0 &&
            qqData.playlists.length === 0) ? (
          <p className="py-14 text-center text-sm text-white/50">QQ 音乐暂无匹配结果</p>
        ) : (
          <div className="space-y-11">
            {(tab === "all" || tab === "artists") && qqData.artists.length > 0 && (
              <section>
                <h3 className="mb-4 text-xl font-extrabold text-white">QQ 音乐艺人</h3>
                <div className="grid grid-cols-3 gap-6 sm:grid-cols-4 lg:grid-cols-6">
                  {(tab === "all" ? qqData.artists.slice(0, 6) : qqData.artists).map((ar) => (
                    <div
                      key={ar.singerMid}
                      onClick={() => navigate({ name: "artist", qqSingerMid: ar.singerMid })}
                      className="group flex cursor-pointer flex-col items-center text-center"
                    >
                      <div className="relative h-28 w-28 transition duration-300 group-hover:-translate-y-1">
                        {ar.avatarUrl && (
                          <img
                            src={ar.avatarUrl}
                            alt=""
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-1 h-full w-full rounded-full object-cover opacity-45 blur-xl"
                          />
                        )}
                        <img
                          src={ar.avatarUrl}
                          alt={ar.name}
                          loading="lazy"
                          className="relative h-full w-full rounded-full object-cover shadow-lg ring-1 ring-emerald-400/25"
                        />
                      </div>
                      <p className="mt-3 w-full truncate text-sm font-semibold text-white/95">
                        {ar.name}
                      </p>
                      {(ar.songCount > 0 || ar.albumCount > 0) && (
                        <p className="mt-0.5 text-[11px] text-white/45">
                          {ar.songCount} 首 · {ar.albumCount} 专辑
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(tab === "all" || tab === "albums") && qqData.albums.length > 0 && (
              <section>
                <h3 className="mb-4 text-xl font-extrabold text-white">QQ 音乐专辑</h3>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
                  {(tab === "all" ? qqData.albums.slice(0, 5) : qqData.albums).map((al) => (
                    <div
                      key={al.albumMid}
                      onClick={() => navigate({ name: "album", qqAlbumMid: al.albumMid })}
                      className="group cursor-pointer"
                    >
                      <div className="relative aspect-square transition duration-300 group-hover:-translate-y-1">
                        <CoverArt
                          gradient={FALLBACK_GRAD}
                          coverUrl={al.coverUrl}
                          title={al.name}
                          size="md"
                          rounded="rounded-xl"
                          ambientShadow
                          className="h-full w-full"
                        />
                      </div>
                      <p className="mt-3 truncate text-sm font-semibold text-white/95">{al.name}</p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (al.singerMid) {
                            navigate({ name: "artist", qqSingerMid: al.singerMid });
                          }
                        }}
                        className="mt-0.5 block max-w-full cursor-pointer truncate text-xs text-white/45 hover:text-white hover:underline"
                      >
                        {al.artist}
                        {al.publishDate ? ` · ${al.publishDate.slice(0, 4)}` : ""}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(tab === "all" || tab === "songs") && qqData.songs.length > 0 && (
              <section>
                <h3 className="mb-4 text-xl font-extrabold text-white">QQ 音乐单曲</h3>
                <ul className="space-y-1">
                  {(tab === "all" ? qqData.songs.slice(0, 15) : qqData.songs).map((tr, idx) => {
                    const active = currentTrack?.qqMid === tr.songMid;
                    return (
                      <li
                        key={tr.songMid}
                        onClick={() => playQqTracks(qqData.songs, idx)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          openContextMenu({
                            provider: "qq",
                            x: e.clientX,
                            y: e.clientY,
                            track: tr,
                            queue: qqData.songs,
                            index: idx,
                          });
                        }}
                        className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                          active ? "bg-white/14" : "hover:bg-white/8"
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3.5">
                          <div className="relative h-11 w-11 shrink-0">
                            <CoverArt
                              gradient={FALLBACK_GRAD}
                              coverUrl={tr.coverUrl}
                              title={tr.title}
                              size="xs"
                              rounded="rounded-lg"
                              className="h-full w-full"
                            />
                            {active && (
                              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45">
                                <PlayingEqualizer isPlaying={isPlaying} />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p
                                className={`truncate text-sm font-semibold ${
                                  active ? "theme-accent-text" : "text-white"
                                }`}
                              >
                                {tr.title}
                              </p>
                              <QualityBadge qualityTag={tr.qualityTag} />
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
                                qqLikedMids.includes(tr.songMid)
                                  ? "fill-rose-500 text-rose-500"
                                  : ""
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
                          <Play className="h-4 w-4 text-white/40" />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {(tab === "all" || tab === "playlists") && qqData.playlists.length > 0 && (
              <section>
                <h3 className="mb-4 text-xl font-extrabold text-white">QQ 音乐歌单</h3>
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
                  {(tab === "all" ? qqData.playlists.slice(0, 5) : qqData.playlists).map((pl) => (
                    <div
                      key={pl.id}
                      onClick={() =>
                        navigate({
                          name: "playlist",
                          id: `qq-${pl.id}`,
                          qqDissId: pl.id,
                        })
                      }
                      className="group cursor-pointer"
                    >
                      <div className="relative aspect-square transition duration-300 group-hover:-translate-y-1">
                        <CoverArt
                          gradient={FALLBACK_GRAD}
                          coverUrl={pl.coverUrl}
                          title={pl.title}
                          size="md"
                          rounded="rounded-xl"
                          ambientShadow
                          className="h-full w-full"
                        />
                      </div>
                      <p className="mt-3 line-clamp-2 text-sm font-semibold text-white/95">
                        {pl.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-white/45">
                        {pl.creator ? `by ${pl.creator}` : pl.subtitle}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )
      ) : loading && !data ? (
        <TrackRowsSkeleton rows={8} />
      ) : !data ? (
        <p className="py-14 text-center text-sm text-white/50">暂无结果</p>
      ) : (
        <div className="space-y-11">
          {/* Artists Section */}
          {(tab === "all" || tab === "artists") && data.artists.length > 0 && (
            <section>
              <h3 className="mb-4 text-xl font-extrabold text-white">艺人</h3>
              <div className="grid grid-cols-3 gap-6 sm:grid-cols-4 lg:grid-cols-6">
                {(tab === "all" ? data.artists.slice(0, 6) : data.artists).map((ar) => (
                  <div
                    key={ar.id}
                    onClick={() => navigate({ name: "artist", artistId: ar.id })}
                    className="group flex cursor-pointer flex-col items-center text-center"
                  >
                    <div className="relative h-28 w-28 transition duration-300 group-hover:-translate-y-1">
                      {ar.avatarUrl && (
                        <img
                          src={`${ar.avatarUrl}?param=240y240`}
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-1 h-full w-full rounded-full object-cover opacity-45 blur-xl"
                        />
                      )}
                      <img
                        src={`${ar.avatarUrl}?param=240y240`}
                        alt={ar.name}
                        loading="lazy"
                        className="relative h-full w-full rounded-full object-cover shadow-lg ring-1 ring-white/15"
                      />
                    </div>
                    <p className="mt-3 w-full truncate text-sm font-semibold text-white/95">
                      {ar.name}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Albums Section */}
          {(tab === "all" || tab === "albums") && data.albums.length > 0 && (
            <section>
              <h3 className="mb-4 text-xl font-extrabold text-white">专辑</h3>
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
                {(tab === "all" ? data.albums.slice(0, 5) : data.albums).map((al) => (
                  <div
                    key={al.id}
                    onClick={() => navigate({ name: "album", albumId: al.id })}
                    className="group cursor-pointer"
                  >
                    <div className="relative aspect-square transition duration-300 group-hover:-translate-y-1">
                      <CoverArt
                        gradient={FALLBACK_GRAD}
                        coverUrl={al.coverUrl}
                        title={al.name}
                        size="md"
                        rounded="rounded-xl"
                        ambientShadow
                        className="h-full w-full"
                      />
                    </div>
                    <p className="mt-3 truncate text-sm font-semibold text-white/95">{al.name}</p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (al.artistId > 0) {
                          navigate({ name: "artist", artistId: al.artistId });
                        }
                      }}
                      className="mt-0.5 block max-w-full cursor-pointer truncate text-xs text-white/45 hover:text-white hover:underline"
                    >
                      {al.artist}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Songs Section */}
          {(tab === "all" || tab === "songs") && data.songs.length > 0 && (
            <section>
              <h3 className="mb-4 text-xl font-extrabold text-white">单曲</h3>
              <ul className="space-y-1">
                {(tab === "all" ? data.songs.slice(0, 12) : data.songs).map((tr, idx) => {
                  const active = currentTrack?.neteaseId === tr.id;
                  const liked = ncmLikedIds.includes(tr.id);
                  return (
                    <li
                      key={tr.id}
                      onClick={() => playNeteaseTracks(data.songs, idx, null)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openContextMenu({
                          x: e.clientX,
                          y: e.clientY,
                          track: tr,
                          queue: data.songs,
                          index: idx,
                          sourceId: null,
                        });
                      }}
                      className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                        active ? "bg-white/14" : "hover:bg-white/8"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3.5">
                        <div className="relative h-11 w-11 shrink-0">
                          <CoverArt
                            gradient={FALLBACK_GRAD}
                            coverUrl={tr.coverUrl}
                            title={tr.title}
                            size="xs"
                            rounded="rounded-lg"
                            className="h-full w-full"
                          />
                          {active && (
                            <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45">
                              <PlayingEqualizer isPlaying={isPlaying} />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-semibold ${
                              active ? "theme-accent-text" : "text-white"
                            }`}
                          >
                            {tr.title}
                          </p>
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
                          className="cursor-pointer rounded-lg p-1.5 text-white/45 hover:text-rose-400"
                        >
                          <Heart
                            className={`h-4 w-4 ${liked ? "fill-rose-500 text-rose-500" : ""}`}
                          />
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
                        <Play className="h-4 w-4 text-white/40" />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Playlists Section */}
          {(tab === "all" || tab === "playlists") && data.playlists.length > 0 && (
            <section>
              <h3 className="mb-4 text-xl font-extrabold text-white">歌单</h3>
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
                {(tab === "all" ? data.playlists.slice(0, 5) : data.playlists).map((pl) => (
                  <div
                    key={pl.id}
                    onClick={() =>
                      navigate({
                        name: "playlist",
                        id: `ncm-${pl.id}`,
                        neteaseId: pl.id,
                      })
                    }
                    className="group cursor-pointer"
                  >
                    <div className="relative aspect-square transition duration-300 group-hover:-translate-y-1">
                      <CoverArt
                        gradient={FALLBACK_GRAD}
                        coverUrl={pl.coverUrl}
                        title={pl.title}
                        size="md"
                        rounded="rounded-xl"
                        ambientShadow
                        className="h-full w-full"
                      />
                    </div>
                    <p className="mt-3 line-clamp-2 text-sm font-semibold text-white/95">
                      {pl.title}
                    </p>
                    <p className="mt-0.5 text-xs text-white/45">by {pl.creator}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

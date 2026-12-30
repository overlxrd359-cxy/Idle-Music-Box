import {
  AlertTriangle,
  Disc3,
  FolderPlus,
  Heart,
  LayoutGrid,
  LogIn,
  Play,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArtistLinks } from "@/components/ArtistLinks";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { LikedSongsHeroCard } from "@/components/LikedSongsHeroCard";
import { SourceBadge } from "@/components/SourceBadge";
import { PlayingEqualizer } from "@/components/ui/PlayingEqualizer";
import { QualityBadge } from "@/components/ui/QualityBadge";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { type LikedCardTrack, pickRandomStartIndex } from "@/lib/likedCard";
import { evaluateQqSessionHealth } from "@/lib/qqSession";
import { qqApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";

const FALLBACK_GRAD = "linear-gradient(145deg, #0f2928 0%, #164e4a 55%, #0a1420 100%)";
const DEFAULT_PALETTE = {
  primary: "#34d399",
  secondary: "#2dd4bf",
  accent: "#38bdf8",
};
const QQ_FALLBACK_LINES: [string, string, string] = [
  "Emerald aurora drifting through the quiet night",
  "Pure Rust streaming with zero friction",
  "Your QQ Music favorites, always ready",
];

type QqLibraryTab = "playlists" | "collectedAlbums" | "albums" | "local";

export function QqLibraryView() {
  const navigate = useAppStore((s) => s.navigate);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const showToast = useToastStore((s) => s.showToast);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);

  const qqUser = useQqStore((s) => s.user);
  const qqPlaylists = useQqStore((s) => s.userPlaylists);
  const qqAlbums = useQqStore((s) => s.subscribedAlbums);
  const qqLikedTracks = useQqStore((s) => s.likedTracks);
  const qqLyricsCache = useQqStore((s) => s.lyricsCache);
  const qqLoadLyric = useQqStore((s) => s.loadLyric);
  const setPreferredLoginTab = useQqStore((s) => s.setPreferredLoginTab);
  const notifySessionHealthIfNeeded = useQqStore((s) => s.notifySessionHealthIfNeeded);

  const {
    rustQueue,
    isPlaying,
    playRustIndex,
    playQqTracks,
    setPlayMode,
    pickLocalFiles,
    currentTrack,
  } = useUnifiedPlayback();

  const [tab, setTab] = useState<QqLibraryTab>("playlists");
  const [useCoverflow, setUseCoverflow] = useState(false);

  useEffect(() => {
    notifySessionHealthIfNeeded();
  }, [notifySessionHealthIfNeeded]);

  const sessionHealth = evaluateQqSessionHealth(qqUser);
  const qqSessionUsable = Boolean(qqUser && sessionHealth.status !== "expired");
  const likedPlaylist = qqPlaylists.find((p) => p.isLiked) ?? qqPlaylists[0] ?? null;

  const openQqLogin = () => {
    setPreferredLoginTab("qq");
    setLoginModalOpen(true);
  };

  const playQqPlaylist = async (dissid: number, shuffle = false) => {
    try {
      const detail = await qqApi.getPlaylistDetail(dissid);
      if (detail.tracks.length > 0) {
        if (shuffle) {
          await setPlayMode("shuffle");
        }
        const startIndex = shuffle ? pickRandomStartIndex(detail.tracks.length) : 0;
        playQqTracks(detail.tracks, startIndex);
      } else {
        showToast("该 QQ 音乐歌单暂无可播放曲目", "info");
      }
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3600);
    }
  };

  const qqLikedTrackMap = useMemo(
    () => new Map(qqLikedTracks.map((tr) => [`qq-${tr.songMid}`, tr])),
    [qqLikedTracks],
  );

  const qqLikedCandidates = useMemo<LikedCardTrack[]>(
    () =>
      qqLikedTracks.slice(0, 30).map((tr) => ({
        key: `qq-${tr.songMid}`,
        title: tr.title,
        artist: tr.artist,
        coverUrl: tr.coverUrl,
      })),
    [qqLikedTracks],
  );

  const getQqCachedLyrics = useCallback(
    (track: LikedCardTrack) => {
      const found = qqLikedTrackMap.get(track.key);
      return found ? qqLyricsCache[found.songMid] : undefined;
    },
    [qqLikedTrackMap, qqLyricsCache],
  );

  const loadQqTrackLyric = useCallback(
    async (track: LikedCardTrack) => {
      const found = qqLikedTrackMap.get(track.key);
      if (!found) return [];
      return qqLoadLyric(found.songId, found.songMid, found.title);
    },
    [qqLikedTrackMap, qqLoadLyric],
  );

  const playQqAlbum = async (albumMid: string) => {
    try {
      const detail = await qqApi.getAlbumDetail(albumMid);
      if (detail.tracks.length > 0) {
        playQqTracks(detail.tracks, 0);
      } else {
        showToast("该 QQ 音乐专辑暂无可播放曲目", "info");
      }
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3600);
    }
  };

  const tabs: { key: QqLibraryTab; label: string }[] = [
    {
      key: "playlists",
      label: `QQ 歌单${qqPlaylists.length > 0 ? ` (${qqPlaylists.length})` : ""}`,
    },
    {
      key: "collectedAlbums",
      label: `收藏专辑${qqAlbums.length > 0 ? ` (${qqAlbums.length})` : ""}`,
    },
    { key: "albums", label: "3D 封面流" },
    { key: "local", label: `本地曲库 (${rustQueue.length})` },
  ];

  return (
    <div className="mx-auto max-w-[1200px] space-y-11 pb-14">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {qqUser?.avatarUrl && (
            <img
              src={qqUser.avatarUrl}
              alt={qqUser.nickname}
              className="h-11 w-11 rounded-full object-cover ring-2 ring-emerald-400/35"
            />
          )}
          <h2 className="text-[28px] font-extrabold tracking-tight text-white">
            {qqUser ? `${qqUser.nickname} 的音乐库` : "我的音乐库"}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {!qqSessionUsable && (
            <button
              type="button"
              onClick={openQqLogin}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:opacity-90"
            >
              <LogIn className="h-3.5 w-3.5" />
              {sessionHealth.status === "expired" ? "重新扫码" : "登录 QQ 音乐"}
            </button>
          )}
          <button
            type="button"
            onClick={pickLocalFiles}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/16"
          >
            <FolderPlus className="theme-accent-text h-3.5 w-3.5" />
            导入本地
          </button>
        </div>
      </div>

      {(sessionHealth.status === "expired" || sessionHealth.status === "expiring_soon") && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-500/12 px-4 py-3 text-xs text-amber-100 ring-1 ring-amber-400/30">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
            <span>{sessionHealth.summary}</span>
          </div>
          <button
            type="button"
            onClick={openQqLogin}
            className="cursor-pointer rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
          >
            重新扫码登录
          </button>
        </div>
      )}

      {/* Top Section: QQ Liked Songs Hero + Quick 2x4 Track Grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <LikedSongsHeroCard
          provider="qq"
          connected={Boolean(qqUser)}
          subtitle={
            qqUser
              ? `${likedPlaylist?.trackCount || qqLikedTracks.length} 首歌`
              : "扫码登录同步我喜欢"
          }
          fallbackLines={QQ_FALLBACK_LINES}
          fallbackCoverUrl={likedPlaylist?.coverUrl}
          candidates={qqLikedCandidates}
          getCachedLyrics={getQqCachedLyrics}
          loadLyric={loadQqTrackLyric}
          onOpen={() => {
            if (likedPlaylist) {
              navigate({
                name: "playlist",
                id: `qq-${likedPlaylist.id}`,
                qqDissId: likedPlaylist.id,
              });
            } else if (!qqUser) {
              openQqLogin();
            }
          }}
          onPlay={() => {
            if (qqLikedTracks.length > 0) {
              playQqTracks(qqLikedTracks, 0);
            } else if (likedPlaylist) {
              void playQqPlaylist(likedPlaylist.id, false);
            } else {
              openQqLogin();
            }
          }}
          onShufflePlay={() => {
            if (qqLikedTracks.length > 0) {
              void setPlayMode("shuffle").then(() => {
                playQqTracks(qqLikedTracks, pickRandomStartIndex(qqLikedTracks.length));
              });
            } else if (likedPlaylist) {
              void playQqPlaylist(likedPlaylist.id, true);
            } else {
              openQqLogin();
            }
          }}
        />

        {/* Right: Quick 2x4 QQ Liked Track Grid */}
        <div className="grid grid-cols-1 content-start gap-1.5 sm:grid-cols-2 lg:col-span-7">
          {qqLikedTracks.length > 0 ? (
            qqLikedTracks.slice(0, 8).map((track, idx) => {
              const active = currentTrack?.qqMid === track.songMid;
              return (
                <div
                  key={track.songMid}
                  onClick={() => playQqTracks(qqLikedTracks, idx)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    openContextMenu({
                      provider: "qq",
                      x: e.clientX,
                      y: e.clientY,
                      track,
                      queue: qqLikedTracks,
                      index: idx,
                    });
                  }}
                  className={`group flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 transition ${
                    active ? "bg-white/14" : "hover:bg-white/8"
                  }`}
                >
                  <div className="relative h-11 w-11 shrink-0">
                    <CoverArt
                      gradient={FALLBACK_GRAD}
                      coverUrl={track.coverUrl}
                      title={track.title}
                      size="xs"
                      rounded="rounded-lg"
                      className="h-full w-full"
                    />
                    <div
                      className={`absolute inset-0 flex items-center justify-center rounded-lg bg-black/40 transition ${
                        active ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      {active ? (
                        <PlayingEqualizer isPlaying={isPlaying} />
                      ) : (
                        <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                      )}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-semibold ${
                        active ? "theme-accent-text" : "text-white/95"
                      }`}
                    >
                      {track.title}
                    </p>
                    <div className="flex">
                      <ArtistLinks
                        artistText={track.artist}
                        qqSingers={track.singers}
                        className="text-xs text-white/45"
                      />
                    </div>
                  </div>
                  <Heart className="h-3.5 w-3.5 shrink-0 fill-emerald-400 text-emerald-400" />
                </div>
              );
            })
          ) : (
            <div className="col-span-full flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/4 py-14 text-center">
              <p className="text-sm font-medium text-white/75">
                {qqUser
                  ? "暂未检测到「我喜欢」曲目，可先通过搜索栏畅听 QQ 音乐曲库"
                  : "登录 QQ 音乐后在此展示你的「我喜欢」红心速览"}
              </p>
              <div className="flex items-center gap-2">
                {!qqUser && (
                  <button
                    onClick={openQqLogin}
                    className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-300"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    扫码登录 QQ 音乐
                  </button>
                )}
                <button
                  onClick={pickLocalFiles}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/12 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  导入本地音乐
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Tabs + Grid / Coverflow / Local Queue */}
      <section>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
          <SegmentedControl
            size="sm"
            ariaLabel="QQ 音乐库视图"
            value={tab}
            onChange={setTab}
            options={tabs}
          />

          {tab === "playlists" && qqPlaylists.length > 0 && (
            <button
              type="button"
              onClick={() => setUseCoverflow((v) => !v)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                useCoverflow
                  ? "bg-white/15 text-white"
                  : "text-white/60 hover:bg-white/8 hover:text-white"
              }`}
            >
              {useCoverflow ? (
                <>
                  <LayoutGrid className="h-3.5 w-3.5" />
                  网格视图
                </>
              ) : (
                <>
                  <Sparkles className="theme-accent-text h-3.5 w-3.5" />
                  3D 封面流
                </>
              )}
            </button>
          )}
        </div>

        {tab === "playlists" &&
          (qqPlaylists.length > 0 ? (
            useCoverflow ? (
              <Coverflow3D
                items={qqPlaylists.map((pl) => ({
                  id: String(pl.id),
                  title: pl.title,
                  subtitle: pl.creator || "QQ 音乐",
                  coverUrl: pl.coverUrl,
                  coverGradient: FALLBACK_GRAD,
                  palette: DEFAULT_PALETTE,
                  meta: `${pl.trackCount} 首`,
                }))}
                onPlayItem={(item) => void playQqPlaylist(Number(item.id))}
                onOpenItem={(item) =>
                  navigate({
                    name: "playlist",
                    id: `qq-${item.id}`,
                    qqDissId: Number(item.id),
                  })
                }
              />
            ) : (
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
                {qqPlaylists.map((pl) => (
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
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void playQqPlaylist(pl.id);
                        }}
                        className="absolute right-2.5 bottom-2.5 flex h-10 w-10 translate-y-1 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 opacity-0 shadow-lg transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105"
                      >
                        <Play className="ml-0.5 h-4 w-4 fill-current" />
                      </button>
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 truncate text-sm font-semibold text-white/95">
                      {pl.isLiked && (
                        <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-400 text-rose-400" />
                      )}
                      <span className="truncate">{pl.title}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-white/45">
                      {pl.trackCount > 0 ? `${pl.trackCount} 首 · ` : ""}
                      {pl.creator || "QQ 音乐"}
                    </p>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/4 py-14 text-center">
              <p className="text-sm font-medium text-white/70">
                {qqUser
                  ? "暂未获取到你的 QQ 音乐歌单"
                  : "扫码登录 QQ 音乐后，这里将同步你的我喜欢与自建歌单"}
              </p>
              {!qqUser && (
                <button
                  onClick={openQqLogin}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-300"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  扫码登录 QQ 音乐
                </button>
              )}
            </div>
          ))}

        {tab === "collectedAlbums" &&
          (qqAlbums.length > 0 ? (
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
              {qqAlbums.map((al) => (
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
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void playQqAlbum(al.albumMid);
                      }}
                      className="absolute right-2.5 bottom-2.5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-emerald-400 text-slate-950 opacity-0 shadow-lg transition group-hover:opacity-100 hover:scale-105"
                    >
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    </button>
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
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/4 py-14 text-center">
              <p className="text-sm font-medium text-white/70">
                {qqUser
                  ? "暂未检测到你收藏的 QQ 音乐专辑"
                  : "扫码登录 QQ 音乐后，这里将同步你收藏的专辑"}
              </p>
              {!qqUser && (
                <button
                  onClick={openQqLogin}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-300"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  扫码登录 QQ 音乐
                </button>
              )}
            </div>
          ))}

        {tab === "albums" &&
          (qqPlaylists.length > 0 ? (
            <div className="py-2">
              <Coverflow3D
                items={qqPlaylists.map((pl) => ({
                  id: String(pl.id),
                  title: pl.title,
                  subtitle: pl.creator || "QQ 音乐",
                  coverUrl: pl.coverUrl,
                  coverGradient: FALLBACK_GRAD,
                  palette: DEFAULT_PALETTE,
                  meta: `${pl.trackCount} 首`,
                }))}
                onPlayItem={(item) => void playQqPlaylist(Number(item.id))}
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/4 py-14 text-center">
              <p className="text-sm font-medium text-white/70">
                登录 QQ 音乐后即可用 3D Coverflow 浏览你的个人歌单
              </p>
            </div>
          ))}

        {tab === "local" &&
          (rustQueue.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/4 py-14 text-center">
              <Disc3 className="h-10 w-10 text-white/25" />
              <p className="text-sm font-medium text-white/70">当前尚未导入本地音频</p>
              <button
                onClick={pickLocalFiles}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-white/90"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                选择本地音频文件
              </button>
            </div>
          ) : (
            <ul className="space-y-1">
              {rustQueue.map((item, idx) => (
                <li
                  key={`${item.id}-${item.path || item.title}`}
                  onClick={() => void playRustIndex(idx)}
                  className="group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition hover:bg-white/8"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-6 text-right font-mono text-xs text-white/35">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                        <SourceBadge
                          source={item.source}
                          neteaseId={item.neteaseId}
                          qqMid={item.qqMid}
                        />
                      </div>
                      <p className="truncate text-xs text-white/45">{item.artist}</p>
                    </div>
                  </div>
                  <QualityBadge qualityTag={item.qualityTag} isTrial={item.isTrial} />
                </li>
              ))}
            </ul>
          ))}
      </section>
    </div>
  );
}

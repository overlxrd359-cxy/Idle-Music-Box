import { Disc3, FolderPlus, Heart, LayoutGrid, LogIn, Play, Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { LikedSongsHeroCard } from "@/components/LikedSongsHeroCard";
import { PlayingEqualizer } from "@/components/ui/PlayingEqualizer";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { type LikedCardTrack, pickRandomStartIndex } from "@/lib/likedCard";
import { type NeteaseTrackDto, neteaseApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";
import type { LibraryTab } from "@/types/music";
import { QqLibraryView } from "@/views/QqLibraryView";

const FALLBACK_GRAD = "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";
const DEFAULT_PALETTE = {
  primary: "#2dd4bf",
  secondary: "#38bdf8",
  accent: "#818cf8",
};
const NCM_FALLBACK_LINES: [string, string, string] = [
  "Northern lights drifting above the silent sea",
  "A silver comet cuts across the midnight blue",
  "Zero friction, pure arctic stillness",
];

// Session-scoped cache for NetEase liked playlist fallback preview (avoids repeat fetches)
const likedPreviewCache = new Map<number, NeteaseTrackDto[]>();
const likedPreviewAttempted = new Set<number>();

export function LibraryView() {
  const activeProvider = useAppStore((s) => s.activeProvider);
  if (activeProvider === "qq") {
    return <QqLibraryView />;
  }
  return <NeteaseLibraryView />;
}

function NeteaseLibraryView() {
  const navigate = useAppStore((s) => s.navigate);
  const showToast = useToastStore((s) => s.showToast);

  const user = useNeteaseStore((s) => s.user);
  const userPlaylists = useNeteaseStore((s) => s.userPlaylists);
  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const weekRecords = useNeteaseStore((s) => s.weekRecords);
  const dailyTracks = useNeteaseStore((s) => s.dailyTracks);
  const personalFm = useNeteaseStore((s) => s.personalFm);
  const lyricsCache = useNeteaseStore((s) => s.lyricsCache);
  const loadLyric = useNeteaseStore((s) => s.loadLyric);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);
  const setPreferredLoginTab = useQqStore((s) => s.setPreferredLoginTab);

  const {
    rustQueue,
    isPlaying,
    playRustIndex,
    playNeteaseTracks,
    setPlayMode,
    pickLocalFiles,
    currentTrack,
  } = useUnifiedPlayback();

  const [tab, setTab] = useState<LibraryTab>("playlists");
  const [useCoverflow, setUseCoverflow] = useState(false);

  // First playlist in NetEase user playlists is always "我喜欢的音乐"
  const likedPlaylist = userPlaylists[0];
  const likedPlaylistId = likedPlaylist?.id ?? null;
  const hasRealPlaylists = userPlaylists.length > 0;
  const quickNcmTracks = weekRecords.length > 0 ? weekRecords : dailyTracks;

  const [fetchedLikedPreview, setFetchedLikedPreview] = useState<NeteaseTrackDto[]>(() =>
    likedPlaylistId ? (likedPreviewCache.get(likedPlaylistId) ?? []) : [],
  );

  // Zero-request in-memory liked tracks matched from already-loaded lists
  const inMemoryLikedTracks = useMemo(() => {
    if (!user || ncmLikedIds.length === 0) return [];
    const likedSet = new Set(ncmLikedIds);
    const seen = new Set<number>();
    const result: NeteaseTrackDto[] = [];
    for (const tr of [...weekRecords, ...dailyTracks, ...personalFm]) {
      if (likedSet.has(tr.id) && !seen.has(tr.id)) {
        seen.add(tr.id);
        result.push(tr);
      }
    }
    return result;
  }, [user, ncmLikedIds, weekRecords, dailyTracks, personalFm]);

  // Only fetch liked playlist preview once per session if in-memory matching found zero tracks
  useEffect(() => {
    if (!user || !likedPlaylistId || inMemoryLikedTracks.length > 0) return;
    const cached = likedPreviewCache.get(likedPlaylistId);
    if (cached) {
      setFetchedLikedPreview(cached);
      return;
    }
    if (likedPreviewAttempted.has(likedPlaylistId)) return;
    likedPreviewAttempted.add(likedPlaylistId);

    let cancelled = false;
    void neteaseApi
      .getPlaylistDetail(likedPlaylistId)
      .then((detail) => {
        if (cancelled) return;
        const preview = detail.tracks.slice(0, 24);
        likedPreviewCache.set(likedPlaylistId, preview);
        setFetchedLikedPreview(preview);
      })
      .catch((err) => {
        console.warn("Failed to load NetEase liked playlist preview:", parseAppError(err).message);
      });
    return () => {
      cancelled = true;
    };
  }, [user, likedPlaylistId, inMemoryLikedTracks.length]);

  const likedCandidates = useMemo<LikedCardTrack[]>(() => {
    const source = inMemoryLikedTracks.length > 0 ? inMemoryLikedTracks : fetchedLikedPreview;
    return source.map((tr) => ({
      key: `ncm-${tr.id}`,
      title: tr.title,
      artist: tr.artist,
      coverUrl: tr.coverUrl,
    }));
  }, [inMemoryLikedTracks, fetchedLikedPreview]);

  const fallbackCoverPool = useMemo<LikedCardTrack[]>(
    () =>
      quickNcmTracks.slice(0, 6).map((tr) => ({
        key: `ncm-quick-${tr.id}`,
        title: tr.title,
        artist: tr.artist,
        coverUrl: tr.coverUrl,
      })),
    [quickNcmTracks],
  );

  const getNcmCachedLyrics = useCallback(
    (track: LikedCardTrack) => {
      const id = Number(track.key.replace("ncm-", ""));
      return Number.isFinite(id) ? lyricsCache[id] : undefined;
    },
    [lyricsCache],
  );

  const loadNcmLyric = useCallback(
    async (track: LikedCardTrack) => {
      const id = Number(track.key.replace("ncm-", ""));
      if (!Number.isFinite(id) || id <= 0) return [];
      return loadLyric(id);
    },
    [loadLyric],
  );

  const tabs: { key: LibraryTab; label: string }[] = [
    {
      key: "playlists",
      label: `全部歌单${hasRealPlaylists ? ` (${userPlaylists.length})` : ""}`,
    },
    { key: "albums", label: "3D 封面流" },
    { key: "local", label: `本地曲库 (${rustQueue.length})` },
    { key: "history", label: "听歌排行" },
  ];

  const openNeteaseLogin = () => {
    setPreferredLoginTab("netease");
    setLoginModalOpen(true);
  };

  const playRealPlaylist = async (id: number, shuffle = false) => {
    try {
      const detail = await neteaseApi.getPlaylistDetail(id);
      if (detail.tracks.length > 0) {
        if (id === likedPlaylistId) {
          likedPreviewCache.set(id, detail.tracks.slice(0, 24));
        }
        if (shuffle) {
          await setPlayMode("shuffle");
        }
        const startIndex = shuffle ? pickRandomStartIndex(detail.tracks.length) : 0;
        playNeteaseTracks(detail.tracks, startIndex, id);
      }
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3600);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-11 pb-14">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {user?.avatarUrl && (
            <img
              src={`${user.avatarUrl}?param=96y96`}
              alt={user.nickname}
              className="h-11 w-11 rounded-full object-cover ring-2 ring-white/15"
            />
          )}
          <h2 className="text-[28px] font-extrabold tracking-tight text-white">
            {user ? `${user.nickname} 的音乐库` : "我的音乐库"}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {!user && (
            <button
              type="button"
              onClick={openNeteaseLogin}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:opacity-90"
            >
              <LogIn className="h-3.5 w-3.5" />
              登录网易云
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

      {/* YesPlayMusic Signature Top Section: Liked Songs Hero + Quick Track Grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <LikedSongsHeroCard
          provider="netease"
          connected={Boolean(user)}
          subtitle={
            user
              ? `${ncmLikedIds.length || likedPlaylist?.trackCount || 0} 首歌`
              : "扫码登录同步红心歌单"
          }
          fallbackLines={NCM_FALLBACK_LINES}
          fallbackCoverUrl={likedPlaylist?.coverUrl}
          fallbackCoverPool={fallbackCoverPool}
          candidates={likedCandidates}
          getCachedLyrics={getNcmCachedLyrics}
          loadLyric={loadNcmLyric}
          onOpen={() => {
            if (likedPlaylist) {
              navigate({
                name: "playlist",
                id: `ncm-${likedPlaylist.id}`,
                neteaseId: likedPlaylist.id,
              });
            } else if (!user) {
              openNeteaseLogin();
            }
          }}
          onPlay={() => {
            if (likedPlaylist) {
              void playRealPlaylist(likedPlaylist.id, false);
            } else if (!user) {
              openNeteaseLogin();
            }
          }}
          onShufflePlay={() => {
            if (likedPlaylist) {
              void playRealPlaylist(likedPlaylist.id, true);
            } else if (!user) {
              openNeteaseLogin();
            }
          }}
        />

        {/* Right: Quick 2x4 Track Grid (Real Recent/Daily NetEase Tracks or Local Queue) */}
        <div className="grid grid-cols-1 content-start gap-1.5 sm:grid-cols-2 lg:col-span-7">
          {quickNcmTracks.length > 0 ? (
            quickNcmTracks.slice(0, 8).map((track, idx) => {
              const active = currentTrack?.neteaseId === track.id;
              return (
                <div
                  key={track.id}
                  onClick={() => playNeteaseTracks(quickNcmTracks, idx, null)}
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
                    <p className="truncate text-xs text-white/45">{track.artist}</p>
                  </div>
                  {ncmLikedIds.includes(track.id) && (
                    <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-500 text-rose-500" />
                  )}
                </div>
              );
            })
          ) : (
            <div className="col-span-full flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/4 py-14 text-center">
              <p className="text-sm font-medium text-white/75">
                {user ? "近期听歌记录为空" : "登录后在此展示你的近期常听与红心速览"}
              </p>
              <div className="flex items-center gap-2">
                {!user && (
                  <button
                    onClick={() => setLoginModalOpen(true)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-white/90"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    扫码登录网易云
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

      {/* Tabs + Grid / 3D Coverflow Switch */}
      <section>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
          <SegmentedControl
            size="sm"
            ariaLabel="音乐库视图"
            value={tab}
            onChange={setTab}
            options={tabs}
          />

          {tab === "playlists" && (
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
          (hasRealPlaylists ? (
            useCoverflow ? (
              <Coverflow3D
                items={userPlaylists.map((pl) => ({
                  id: String(pl.id),
                  title: pl.title,
                  subtitle: pl.creator,
                  coverUrl: pl.coverUrl,
                  coverGradient: FALLBACK_GRAD,
                  palette: DEFAULT_PALETTE,
                  meta: `${pl.trackCount} 首`,
                }))}
                onPlayItem={(item) => void playRealPlaylist(Number(item.id))}
                onOpenItem={(item) =>
                  navigate({
                    name: "playlist",
                    id: `ncm-${item.id}`,
                    neteaseId: Number(item.id),
                  })
                }
              />
            ) : (
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
                {userPlaylists.map((pl) => (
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
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void playRealPlaylist(pl.id, false);
                        }}
                        aria-label={`播放 ${pl.title}`}
                        className="absolute right-2.5 bottom-2.5 flex h-10 w-10 translate-y-1 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 opacity-0 shadow-lg transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105 active:scale-95"
                      >
                        <Play className="ml-0.5 h-4 w-4 fill-current" />
                      </button>
                    </div>
                    <p className="mt-3 truncate text-sm font-semibold text-white/95">{pl.title}</p>
                    <p className="mt-0.5 text-xs text-white/45">
                      {pl.trackCount} 首 · {pl.creator}
                    </p>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/4 py-14 text-center">
              <p className="text-sm font-medium text-white/70">
                {user ? "暂未获取到你的歌单" : "扫码登录网易云后，这里将同步你的全部自建与收藏歌单"}
              </p>
              {!user && (
                <button
                  onClick={openNeteaseLogin}
                  className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-white/90"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  扫码登录网易云
                </button>
              )}
            </div>
          ))}

        {tab === "albums" &&
          (hasRealPlaylists ? (
            <div className="py-2">
              <Coverflow3D
                items={userPlaylists.map((pl) => ({
                  id: String(pl.id),
                  title: pl.title,
                  subtitle: pl.creator,
                  coverUrl: pl.coverUrl,
                  coverGradient: FALLBACK_GRAD,
                  palette: DEFAULT_PALETTE,
                  meta: `${pl.trackCount} 首`,
                }))}
                onPlayItem={(item) => void playRealPlaylist(Number(item.id))}
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/4 py-14 text-center">
              <p className="text-sm font-medium text-white/70">
                登录网易云后即可用 3D Coverflow 浏览你的个人歌单与专辑
              </p>
            </div>
          ))}

        {tab === "local" && (
          <div className="py-2">
            {rustQueue.filter((q) => !q.neteaseId).length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <Disc3 className="h-10 w-10 text-teal-300/70" />
                <p className="text-sm font-medium text-white/85">
                  尚未导入本地音频文件（MP3 / FLAC / WAV / OGG / M4A）
                </p>
                <button
                  onClick={pickLocalFiles}
                  className="mt-2 cursor-pointer rounded-xl bg-white px-5 py-2 text-xs font-semibold text-slate-950 transition hover:scale-105"
                >
                  选择本地音乐
                </button>
              </div>
            ) : (
              <ul className="space-y-1">
                {rustQueue
                  .map((item, qIdx) => ({ item, qIdx }))
                  .filter(({ item }) => !item.neteaseId)
                  .map(({ item, qIdx }, idx) => (
                    <li
                      key={item.id}
                      onClick={() => void playRustIndex(qIdx)}
                      className="flex cursor-pointer items-center justify-between rounded-xl px-4 py-3 transition hover:bg-white/8"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="w-6 font-mono text-xs text-white/35">{idx + 1}</span>
                        <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                      </div>
                      <span className="font-mono text-xs text-white/45">
                        {(item.sampleRate / 1000).toFixed(1)} kHz
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        )}

        {tab === "history" && (
          <div className="py-2">
            {weekRecords.length === 0 ? (
              <div className="py-10 text-center text-sm text-white/50">
                {user
                  ? "暂无最近一周听歌排行数据（可能账号隐私设置了隐藏听歌排行）"
                  : "扫码登录网易云音乐后将展示你的最近一周听歌排行"}
              </div>
            ) : (
              <ul className="space-y-1">
                {weekRecords.slice(0, 20).map((tr, idx) => (
                  <li
                    key={tr.id}
                    onClick={() => playNeteaseTracks(weekRecords, idx, null)}
                    className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition hover:bg-white/8"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="w-6 text-right font-mono text-xs text-white/35">
                        {idx + 1}
                      </span>
                      <CoverArt
                        gradient={FALLBACK_GRAD}
                        coverUrl={tr.coverUrl}
                        title={tr.title}
                        size="xs"
                        rounded="rounded-lg"
                        className="h-10 w-10 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{tr.title}</p>
                        <p className="truncate text-xs text-white/45">{tr.artist}</p>
                      </div>
                    </div>
                    <span className="text-xs text-white/40">{tr.album}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

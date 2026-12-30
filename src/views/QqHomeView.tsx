import { AlertTriangle, FolderPlus, Heart, LogIn, Play, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { ChristmasWelcomeHeader } from "@/components/christmas/ChristmasWelcomeHeader";
import { HolidayCornerAccent } from "@/components/christmas/HolidayCornerAccent";
import { CardGridSkeleton } from "@/components/Skeletons";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { isHolidayDecorActive } from "@/lib/holiday";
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

export function QqHomeView() {
  const navigate = useAppStore((s) => s.navigate);
  const holidayDecorMode = useAppStore((s) => s.holidayDecorMode);
  const holidayActive = isHolidayDecorActive(holidayDecorMode);
  const showToast = useToastStore((s) => s.showToast);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);

  const qqUser = useQqStore((s) => s.user);
  const qqUserPlaylists = useQqStore((s) => s.userPlaylists);
  const qqLikedTracks = useQqStore((s) => s.likedTracks);
  const qqDailyTracks = useQqStore((s) => s.dailyTracks);
  const qqDailyTitle = useQqStore((s) => s.dailyTitle);
  const qqDailyCoverUrl = useQqStore((s) => s.dailyCoverUrl);
  const loadDailyTracks = useQqStore((s) => s.loadDailyTracks);
  const qqFeatured = useQqStore((s) => s.featuredPlaylists);
  const loadFeatured = useQqStore((s) => s.loadFeaturedPlaylists);
  const setPreferredLoginTab = useQqStore((s) => s.setPreferredLoginTab);
  const notifySessionHealthIfNeeded = useQqStore((s) => s.notifySessionHealthIfNeeded);

  const { playQqTracks, pickLocalFiles } = useUnifiedPlayback();
  const [showCoverflow, setShowCoverflow] = useState(false);

  const sessionHealth = evaluateQqSessionHealth(qqUser);
  const qqSessionUsable = Boolean(qqUser && sessionHealth.status !== "expired");

  useEffect(() => {
    void loadFeatured();
    notifySessionHealthIfNeeded();
  }, [loadFeatured, notifySessionHealthIfNeeded]);

  useEffect(() => {
    if (qqSessionUsable) {
      void loadDailyTracks();
    }
  }, [qqSessionUsable, loadDailyTracks]);

  const likedPlaylist = qqUserPlaylists.find((p) => p.isLiked) ?? qqUserPlaylists[0] ?? null;
  const dailyBackdrop = qqDailyCoverUrl || qqDailyTracks[0]?.coverUrl || qqFeatured[0]?.coverUrl;

  const openQqLogin = () => {
    setPreferredLoginTab("qq");
    setLoginModalOpen(true);
  };

  const playQqPlaylist = async (dissid: number) => {
    try {
      const detail = await qqApi.getPlaylistDetail(dissid);
      if (detail.tracks.length > 0) {
        playQqTracks(detail.tracks, 0);
      } else {
        showToast("该歌单暂无可播放曲目", "info");
      }
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3600);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-11 pb-14">
      {/* Section 1: Greeting + 7:5 Asymmetric Hero */}
      <section>
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
          <ChristmasWelcomeHeader nickname={qqUser?.nickname} holidayActive={holidayActive} />

          {!qqSessionUsable && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void pickLocalFiles()}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/8 px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/14 hover:text-white"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                导入本地
              </button>
              <button
                type="button"
                onClick={openQqLogin}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:opacity-90"
              >
                <LogIn className="h-3.5 w-3.5" />
                {sessionHealth.status === "expired" ? "重新扫码" : "登录 QQ 音乐"}
              </button>
            </div>
          )}
        </div>

        {(sessionHealth.status === "expired" || sessionHealth.status === "expiring_soon") && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-500/12 px-4 py-3 text-xs text-amber-100">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
              <span>{sessionHealth.summary}</span>
            </div>
            <button
              type="button"
              onClick={openQqLogin}
              className="cursor-pointer rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
            >
              重新扫码
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Primary Focus (7 cols): QQ Daily 30 with live 3-track preview */}
          <div
            onClick={() => {
              if (qqSessionUsable) {
                navigate({ name: "daily" });
              } else {
                openQqLogin();
              }
            }}
            className="theme-surface-dark glass-hero group relative flex min-h-[196px] cursor-pointer flex-col justify-between gap-4 overflow-hidden rounded-2xl p-6 transition duration-300 hover:brightness-108 sm:flex-row sm:items-stretch lg:col-span-7"
            style={{
              background:
                "linear-gradient(135deg, rgba(16, 62, 92, 0.54) 0%, rgba(22, 42, 82, 0.46) 56%, rgba(8, 13, 26, 0.68) 100%)",
            }}
          >
            {dailyBackdrop && (
              <img
                src={dailyBackdrop}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-24 mix-blend-luminosity transition duration-500 group-hover:scale-105"
              />
            )}
            {holidayActive && <HolidayCornerAccent />}

            <div className="relative z-10 flex flex-col justify-between">
              <div>
                <h3 className="text-3xl font-extrabold tracking-tight text-white">每日 30 首</h3>
                <p className="mt-1.5 text-xs font-medium text-white/60">
                  {qqSessionUsable
                    ? qqDailyTracks.length > 0
                      ? qqDailyTitle || `${qqDailyTracks.length} 首今日私享`
                      : "正在准备今日歌单..."
                    : "扫码解锁今日 30 首"}
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!qqSessionUsable) {
                    openQqLogin();
                    return;
                  }
                  if (qqDailyTracks.length > 0) {
                    playQqTracks(qqDailyTracks, 0);
                  } else {
                    void loadDailyTracks(true).then((tracks) => {
                      if (tracks.length > 0) playQqTracks(tracks, 0);
                    });
                  }
                }}
                aria-label="播放 QQ 每日 30 首"
                className="mt-4 inline-flex w-fit cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-950 shadow-md transition hover:scale-[1.03]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {qqSessionUsable ? "立即播放" : "去登录"}
              </button>
            </div>

            {qqSessionUsable && qqDailyTracks.length > 0 && (
              <div className="relative z-10 flex w-full flex-col justify-center gap-1.5 sm:w-[54%]">
                {qqDailyTracks.slice(0, 3).map((tr, idx) => (
                  <button
                    key={tr.songMid}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      playQqTracks(qqDailyTracks, idx);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl bg-black/22 px-2.5 py-1.5 text-left backdrop-blur-md transition hover:bg-black/38"
                  >
                    <CoverArt
                      gradient={FALLBACK_GRAD}
                      coverUrl={tr.coverUrl}
                      title={tr.title}
                      size="xs"
                      rounded="rounded-md"
                      className="h-8 w-8 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{tr.title}</p>
                      <p className="truncate text-[11px] text-white/55">{tr.artist}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Secondary Focus (5 cols): QQ Liked Songs Card with distinct visual layout */}
          <div
            onClick={() => {
              if (likedPlaylist) {
                navigate({
                  name: "playlist",
                  id: `qq-${likedPlaylist.id}`,
                  qqDissId: likedPlaylist.id,
                });
              } else if (!qqUser) {
                openQqLogin();
              } else {
                navigate({ name: "library" });
              }
            }}
            className="theme-surface-dark glass-hero group relative flex min-h-[196px] cursor-pointer items-center justify-between gap-4 overflow-hidden rounded-2xl p-6 transition duration-300 hover:brightness-108 lg:col-span-5"
            style={{
              background:
                "linear-gradient(135deg, rgba(14, 86, 66, 0.56) 0%, rgba(16, 56, 70, 0.46) 56%, rgba(8, 15, 24, 0.68) 100%)",
            }}
          >
            {holidayActive && <HolidayCornerAccent />}
            <Heart
              aria-hidden="true"
              className="pointer-events-none absolute -top-4 -right-4 h-28 w-28 fill-white/[0.05] text-transparent"
            />

            <div className="relative z-10 flex h-full flex-col justify-between">
              <div>
                <h3 className="text-2xl font-extrabold tracking-tight text-white">我喜欢的音乐</h3>
                <p className="mt-1.5 text-xs font-medium text-white/60">
                  {likedPlaylist
                    ? `${likedPlaylist.trackCount || qqLikedTracks.length} 首收藏`
                    : qqUser
                      ? "查看我的收藏"
                      : "扫码同步红心歌单"}
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (qqLikedTracks.length > 0) {
                    playQqTracks(qqLikedTracks, 0);
                  } else if (likedPlaylist) {
                    void playQqPlaylist(likedPlaylist.id);
                  } else {
                    openQqLogin();
                  }
                }}
                aria-label="播放我喜欢的音乐"
                className="mt-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 shadow-lg transition group-hover:scale-105"
              >
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              </button>
            </div>

            {qqLikedTracks.length > 0 && (
              <div className="relative z-10 grid shrink-0 grid-cols-2 gap-1.5">
                {qqLikedTracks.slice(0, 4).map((tr) => (
                  <CoverArt
                    key={tr.songMid}
                    gradient={FALLBACK_GRAD}
                    coverUrl={tr.coverUrl}
                    title={tr.title}
                    size="xs"
                    rounded="rounded-lg"
                    className="h-14 w-14 shadow-md"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: User's QQ Playlists */}
      {qqUserPlaylists.length > 0 && (
        <section>
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-[22px] font-extrabold tracking-tight text-white">我的歌单</h2>
            <button
              type="button"
              onClick={() => navigate({ name: "library" })}
              className="cursor-pointer text-xs font-semibold text-white/50 transition hover:text-white"
            >
              查看全部
            </button>
          </div>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
            {qqUserPlaylists.slice(0, 5).map((pl) => (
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
                    aria-label={`播放 ${pl.title}`}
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
                  {pl.trackCount > 0 ? `${pl.trackCount} 首` : pl.creator || "QQ 音乐"}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Section 3: Curated QQ Playlists */}
      <section>
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="text-[22px] font-extrabold tracking-tight text-white">推荐歌单</h2>
          <div className="flex items-center gap-3">
            {qqFeatured.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCoverflow((v) => !v)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  showCoverflow
                    ? "bg-white/14 text-white"
                    : "text-white/55 hover:bg-white/8 hover:text-white"
                }`}
              >
                <Sparkles className="theme-accent-text h-3.5 w-3.5" />
                {showCoverflow ? "网格视图" : "3D 封面流"}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate({ name: "explore" })}
              className="cursor-pointer text-xs font-semibold text-white/50 transition hover:text-white"
            >
              查看全部
            </button>
          </div>
        </div>

        {qqFeatured.length === 0 ? (
          <CardGridSkeleton count={5} />
        ) : showCoverflow ? (
          <Coverflow3D
            items={qqFeatured.map((pl) => ({
              id: String(pl.id),
              title: pl.title,
              subtitle: pl.creator || "QQ 音乐",
              coverUrl: pl.coverUrl,
              coverGradient: FALLBACK_GRAD,
              palette: DEFAULT_PALETTE,
              meta: pl.trackCount > 0 ? `${pl.trackCount} 首` : "QQ 歌单",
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
            {qqFeatured.slice(0, 10).map((pl) => (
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
                    aria-label={`播放 ${pl.title}`}
                    className="absolute right-2.5 bottom-2.5 flex h-10 w-10 translate-y-1 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 opacity-0 shadow-lg transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105"
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </button>
                </div>
                <p className="mt-3 line-clamp-2 text-sm font-semibold text-white/95">{pl.title}</p>
                <p className="mt-0.5 truncate text-xs text-white/45">{pl.creator || pl.subtitle}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

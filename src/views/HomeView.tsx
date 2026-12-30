import { FolderPlus, Heart, LogIn, Play, Radio, SkipForward, Sparkles } from "lucide-react";
import { useState } from "react";
import { ArtistLinks } from "@/components/ArtistLinks";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { ChristmasWelcomeHeader } from "@/components/christmas/ChristmasWelcomeHeader";
import { HolidayCornerAccent } from "@/components/christmas/HolidayCornerAccent";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { isHolidayDecorActive } from "@/lib/holiday";
import { neteaseApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useToastStore } from "@/stores/useToastStore";
import { QqHomeView } from "@/views/QqHomeView";

const FALLBACK_GRAD = "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";
const DEFAULT_PALETTE = {
  primary: "#2dd4bf",
  secondary: "#38bdf8",
  accent: "#818cf8",
};

function formatPlayCount(n: number): string {
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}亿`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}万`;
  return `${n}`;
}

export function HomeView() {
  const activeProvider = useAppStore((s) => s.activeProvider);
  if (activeProvider === "qq") {
    return <QqHomeView />;
  }
  return <NeteaseHomeView />;
}

function NeteaseHomeView() {
  const navigate = useAppStore((s) => s.navigate);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const holidayDecorMode = useAppStore((s) => s.holidayDecorMode);
  const holidayActive = isHolidayDecorActive(holidayDecorMode);
  const showToast = useToastStore((s) => s.showToast);

  const ncmUser = useNeteaseStore((s) => s.user);
  const ncmDaily = useNeteaseStore((s) => s.dailyTracks);
  const ncmFm = useNeteaseStore((s) => s.personalFm);
  const ncmRec = useNeteaseStore((s) => s.recommendPlaylists);
  const ncmLiked = useNeteaseStore((s) => s.likedTrackIds);
  const ncmToggleLike = useNeteaseStore((s) => s.toggleLikeNetease);
  const refreshFm = useNeteaseStore((s) => s.refreshPersonalFm);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);

  const { playNeteaseTracks, playPersonalFm, pickLocalFiles } = useUnifiedPlayback();

  const [fmIndex, setFmIndex] = useState(0);
  const [showCoverflow, setShowCoverflow] = useState(false);

  const hasNcmFm = ncmFm.length > 0;
  const activeFmNcm = hasNcmFm ? ncmFm[fmIndex % ncmFm.length] : null;
  const hasNcmRec = ncmRec.length > 0;

  const playRealPlaylist = async (id: number) => {
    try {
      const detail = await neteaseApi.getPlaylistDetail(id);
      if (detail.tracks.length > 0) {
        playNeteaseTracks(detail.tracks, 0, id);
      }
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3600);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-11 pb-14">
      {/* Section 1: Greeting + 7:5 Asymmetric Hero */}
      <section>
        <div className="mb-5 flex items-baseline justify-between gap-3">
          <ChristmasWelcomeHeader nickname={ncmUser?.nickname} holidayActive={holidayActive} />
          {!ncmUser && (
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
                onClick={() => setLoginModalOpen(true)}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:opacity-90"
              >
                <LogIn className="h-3.5 w-3.5" />
                登录网易云
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Primary Focus (7 cols): Daily Tracks Editorial Card with live 3-track visual preview */}
          <div
            onClick={() => {
              if (ncmDaily.length > 0) {
                navigate({ name: "daily" });
              } else {
                setLoginModalOpen(true);
              }
            }}
            className="daily-hero-card theme-surface-dark glass-hero group relative flex min-h-[196px] cursor-pointer flex-col justify-between gap-4 overflow-hidden rounded-2xl p-6 transition duration-300 hover:brightness-108 sm:flex-row sm:items-stretch lg:col-span-7"
            style={{
              background:
                "linear-gradient(135deg, rgba(16, 78, 86, 0.56) 0%, rgba(18, 42, 74, 0.48) 56%, rgba(8, 13, 26, 0.68) 100%)",
            }}
          >
            {ncmDaily[0]?.coverUrl && (
              <img
                src={`${ncmDaily[0].coverUrl}?param=400y400`}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-24 mix-blend-luminosity transition duration-500 group-hover:scale-105"
              />
            )}
            {holidayActive && <HolidayCornerAccent />}

            <div className="relative z-10 flex flex-col justify-between">
              <div>
                <h3 className="text-3xl font-extrabold tracking-tight text-white">每日推荐</h3>
                <p className="mt-1.5 text-xs font-medium text-white/60">
                  {ncmDaily.length > 0 ? `${ncmDaily.length} 首今日精选` : "扫码解锁今日歌单"}
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (ncmDaily.length > 0) playNeteaseTracks(ncmDaily, 0, null);
                  else setLoginModalOpen(true);
                }}
                className="mt-4 inline-flex w-fit cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-950 shadow-md transition hover:scale-[1.03]"
                title={ncmDaily.length > 0 ? "播放每日推荐" : "登录解锁每日推荐"}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {ncmDaily.length > 0 ? "立即播放" : "去登录"}
              </button>
            </div>

            {ncmDaily.length > 0 && (
              <div className="relative z-10 flex w-full flex-col justify-center gap-1.5 sm:w-[54%]">
                {ncmDaily.slice(0, 3).map((tr, idx) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      playNeteaseTracks(ncmDaily, idx, null);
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

          {/* Secondary Focus (5 cols): Personal FM */}
          <div className="glass-hero relative flex min-h-[196px] items-center gap-5 overflow-hidden rounded-2xl p-5 lg:col-span-5">
            {holidayActive && <HolidayCornerAccent />}
            {activeFmNcm ? (
              <>
                <div className="h-32 w-32 shrink-0">
                  <CoverArt
                    gradient={FALLBACK_GRAD}
                    coverUrl={activeFmNcm.coverUrl}
                    title={activeFmNcm.title}
                    size="md"
                    rounded="rounded-xl"
                    ambientShadow
                    className="h-full w-full"
                  />
                </div>

                <div className="flex h-32 min-w-0 flex-1 flex-col justify-between">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/45">
                      <Radio className="h-3 w-3" />
                      私人漫游
                    </span>
                    <h3 className="mt-1 truncate text-xl font-bold tracking-tight text-white">
                      {activeFmNcm.title}
                    </h3>
                    <div className="mt-0.5 flex">
                      <ArtistLinks
                        artistText={activeFmNcm.artist}
                        artists={activeFmNcm.artists}
                        className="text-xs font-medium text-white/55"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => playPersonalFm(ncmFm, fmIndex % ncmFm.length)}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 transition hover:scale-105"
                      title="播放私人漫游"
                    >
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (fmIndex + 1 >= ncmFm.length) {
                          void refreshFm();
                          setFmIndex(0);
                        } else {
                          setFmIndex((i) => i + 1);
                        }
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/12 hover:text-white"
                      title="换一首"
                    >
                      <SkipForward className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void ncmToggleLike(activeFmNcm.id)}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/12 hover:text-rose-400"
                      title="喜欢"
                    >
                      <Heart
                        className={`h-4 w-4 ${
                          ncmLiked.includes(activeFmNcm.id) ? "fill-rose-500 text-rose-500" : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex w-full items-center justify-between gap-4 px-1">
                <div>
                  <div className="flex items-center gap-1.5 text-white/45">
                    <Radio className="h-4 w-4" />
                    <span className="text-xs font-medium">私人电台</span>
                  </div>
                  <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-white">
                    私人漫游
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLoginModalOpen(true)}
                  className="shrink-0 cursor-pointer rounded-lg bg-white/14 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/22"
                >
                  扫码开启
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Recommended Playlists */}
      <section>
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="text-[22px] font-extrabold tracking-tight text-white">推荐歌单</h2>
          <div className="flex items-center gap-3">
            {hasNcmRec && (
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

        {hasNcmRec ? (
          showCoverflow ? (
            <div className="py-2">
              <Coverflow3D
                items={ncmRec.slice(0, 10).map((pl) => ({
                  id: String(pl.id),
                  title: pl.title,
                  subtitle: pl.creator,
                  coverUrl: pl.coverUrl,
                  coverGradient: FALLBACK_GRAD,
                  palette: DEFAULT_PALETTE,
                  meta: formatPlayCount(pl.playCount),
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
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
              {ncmRec.slice(0, 10).map((pl) => (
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
                        void playRealPlaylist(pl.id);
                      }}
                      aria-label={`播放 ${pl.title}`}
                      className="absolute right-2.5 bottom-2.5 flex h-10 w-10 translate-y-1 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 opacity-0 shadow-lg transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105"
                    >
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    </button>
                  </div>
                  <p className="mt-3 line-clamp-2 text-[14px] font-semibold leading-snug text-white/90 group-hover:text-white">
                    {pl.title}
                  </p>
                  <p className="mt-1 text-xs font-medium text-white/45">
                    {formatPlayCount(pl.playCount)} 播放
                  </p>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-white/[0.04] py-14 text-center">
            <p className="text-sm font-medium text-white/70">
              此刻很安静，先导入本地音乐或逛逛发现页
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void pickLocalFiles()}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/12 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                导入本地音频
              </button>
              <button
                type="button"
                onClick={() => navigate({ name: "explore" })}
                className="cursor-pointer rounded-lg bg-white/8 px-4 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/14 hover:text-white"
              >
                前往发现页
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Section 3: Daily Tracks Preview */}
      {ncmDaily.length > 0 && (
        <section>
          <div className="mb-5 flex items-baseline justify-between">
            <h2 className="text-[22px] font-extrabold tracking-tight text-white">今日日推</h2>
            <button
              type="button"
              onClick={() => navigate({ name: "daily" })}
              className="cursor-pointer text-xs font-semibold text-white/50 transition hover:text-white"
            >
              查看全部
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
            {ncmDaily.slice(0, 8).map((tr, idx) => (
              <div
                key={tr.id}
                onClick={() => playNeteaseTracks(ncmDaily, idx, null)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openContextMenu({
                    x: e.clientX,
                    y: e.clientY,
                    track: tr,
                    queue: ncmDaily,
                    index: idx,
                    sourceId: null,
                  });
                }}
                className="group flex cursor-pointer items-center gap-3 rounded-xl p-2 transition hover:bg-white/8"
              >
                <div className="relative h-11 w-11 shrink-0">
                  <CoverArt
                    gradient={FALLBACK_GRAD}
                    coverUrl={tr.coverUrl}
                    title={tr.title}
                    size="xs"
                    rounded="rounded-lg"
                    className="h-full w-full"
                  />
                  <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/35 opacity-0 transition group-hover:opacity-100">
                    <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white/95">{tr.title}</p>
                  <div className="flex">
                    <ArtistLinks
                      artistText={tr.artist}
                      artists={tr.artists}
                      className="text-xs text-white/45"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

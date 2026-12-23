import { FolderPlus, Heart, LogIn, Play, Radio, SkipForward, Sparkles } from "lucide-react";
import { useState } from "react";
import { ArtistLinks } from "@/components/ArtistLinks";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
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
    <div className="mx-auto max-w-[1200px] space-y-12 pb-14">
      {/* Section 1: Welcome Greeting + Daily Tracks & Personal FM */}
      <section>
        <div className="mb-5 flex items-baseline justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-[30px] font-extrabold tracking-tight text-white">
              {ncmUser ? `Welcome, ${ncmUser.nickname}` : "Welcome"}
            </h2>
            {holidayActive && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/14 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-300/30">
                🎄 圣诞极光限定
              </span>
            )}
          </div>
          {!ncmUser && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => void pickLocalFiles()}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/8 px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/14 hover:text-white"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                导入本地音频
              </button>
              <button
                onClick={() => setLoginModalOpen(true)}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/12 px-3 py-1.5 text-xs font-semibold text-teal-300 transition hover:bg-white/18"
              >
                <LogIn className="h-3.5 w-3.5" />
                登录网易云音乐
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Left Hero: Daily Tracks -> opens full DailyTracksView */}
          <div
            onClick={() => {
              if (ncmDaily.length > 0) {
                navigate({ name: "daily" });
              } else {
                setLoginModalOpen(true);
              }
            }}
            className="glass-hero group relative flex h-48 cursor-pointer items-end justify-between overflow-hidden rounded-2xl p-7 transition duration-300 hover:brightness-110"
            style={{
              background:
                "linear-gradient(135deg, rgba(16, 78, 86, 0.52) 0%, rgba(18, 42, 74, 0.45) 55%, rgba(8, 13, 26, 0.62) 100%)",
            }}
          >
            {ncmDaily[0]?.coverUrl && (
              <img
                src={`${ncmDaily[0].coverUrl}?param=400y400`}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-28 mix-blend-luminosity transition duration-500 group-hover:scale-105"
              />
            )}
            {holidayActive && <HolidayCornerAccent />}
            <div className="z-10">
              <p className="text-[11px] font-semibold tracking-[0.22em] text-teal-300/90 uppercase">
                DAILY TRACKS
              </p>
              <h3 className="mt-1 text-4xl font-extrabold tracking-tight text-white">每日推荐</h3>
              <p className="mt-2 text-xs font-medium text-white/65">
                {ncmDaily.length > 0
                  ? `为你精选 ${ncmDaily.length} 首歌曲 · 每日更新`
                  : "扫码登录网易云，解锁你的每日专属推荐"}
              </p>
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                if (ncmDaily.length > 0) playNeteaseTracks(ncmDaily, 0, null);
                else setLoginModalOpen(true);
              }}
              className="z-10 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white/18 text-white backdrop-blur-md transition duration-200 group-hover:scale-105 group-hover:bg-white group-hover:text-slate-950"
              title={ncmDaily.length > 0 ? "播放每日推荐" : "登录解锁每日推荐"}
            >
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </button>
          </div>

          {/* Right Hero: Personal FM */}
          <div className="glass-hero relative flex h-48 items-center gap-6 overflow-hidden rounded-2xl p-5">
            {holidayActive && <HolidayCornerAccent />}
            {activeFmNcm ? (
              <>
                <div className="h-36 w-36 shrink-0">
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

                <div className="flex h-full min-w-0 flex-1 flex-col justify-between py-1">
                  <div className="min-w-0">
                    <h3 className="truncate text-2xl font-bold tracking-tight text-white">
                      {activeFmNcm.title}
                    </h3>
                    <div className="mt-1 flex">
                      <ArtistLinks
                        artistText={activeFmNcm.artist}
                        artists={activeFmNcm.artists}
                        className="text-sm font-medium text-white/55"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => playPersonalFm(ncmFm, fmIndex % ncmFm.length)}
                        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 transition hover:scale-105"
                        title="播放私人 FM（支持自动续杯与垃圾桶反馈）"
                      >
                        <Play className="ml-0.5 h-4 w-4 fill-current" />
                      </button>
                      <button
                        onClick={() => {
                          if (fmIndex + 1 >= ncmFm.length) {
                            void refreshFm();
                            setFmIndex(0);
                          } else {
                            setFmIndex((i) => i + 1);
                          }
                        }}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/12 hover:text-white"
                        title="换一首"
                      >
                        <SkipForward className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => void ncmToggleLike(activeFmNcm.id)}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/12 hover:text-rose-400"
                        title="喜欢"
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            ncmLiked.includes(activeFmNcm.id) ? "fill-rose-500 text-rose-500" : ""
                          }`}
                        />
                      </button>
                    </div>

                    <span className="flex items-center gap-1.5 text-xs font-semibold text-white/40">
                      <Radio className="h-3.5 w-3.5" />
                      私人 FM
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex w-full items-center justify-between gap-4 px-2">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.22em] text-sky-300/85 uppercase">
                    PERSONAL FM
                  </p>
                  <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                    私人漫游电台
                  </h3>
                  <p className="mt-2 text-xs text-white/55">登录后为你持续推荐契合口味的精选曲目</p>
                </div>
                <button
                  onClick={() => setLoginModalOpen(true)}
                  className="shrink-0 cursor-pointer rounded-xl bg-white/14 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/22"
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
          <h2 className="text-[28px] font-extrabold tracking-tight text-white">推荐歌单</h2>
          <div className="flex items-center gap-4">
            {hasNcmRec && (
              <button
                onClick={() => setShowCoverflow((v) => !v)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  showCoverflow
                    ? "bg-white/15 text-white"
                    : "text-white/55 hover:bg-white/8 hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                {showCoverflow ? "切换网格" : "3D Coverflow"}
              </button>
            )}
            <button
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
                      onClick={(e) => {
                        e.stopPropagation();
                        void playRealPlaylist(pl.id);
                      }}
                      className="absolute inset-0 m-auto flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white/25 text-white opacity-0 backdrop-blur-md transition duration-200 group-hover:opacity-100 hover:scale-110 hover:bg-white hover:text-slate-950"
                    >
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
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
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/4 py-14 text-center">
            <p className="text-sm font-medium text-white/70">
              正在连接网易云推荐歌单，或你可以先导入本地音乐直接畅听
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => void pickLocalFiles()}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/12 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                导入本地音频
              </button>
              <button
                onClick={() => navigate({ name: "explore" })}
                className="cursor-pointer rounded-xl bg-white/8 px-4 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/14 hover:text-white"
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
            <h2 className="text-[28px] font-extrabold tracking-tight text-white">今日日推精选</h2>
            <button
              onClick={() => navigate({ name: "daily" })}
              className="cursor-pointer text-xs font-semibold text-white/50 transition hover:text-white"
            >
              查看全部
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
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
                <div className="relative h-12 w-12 shrink-0">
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

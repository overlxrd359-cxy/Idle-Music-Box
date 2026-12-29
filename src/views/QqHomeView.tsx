import {
  AlertTriangle,
  CalendarHeart,
  FolderPlus,
  Heart,
  LogIn,
  Play,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { ChristmasWelcomeHeader } from "@/components/christmas/ChristmasWelcomeHeader";
import { HolidayCornerAccent } from "@/components/christmas/HolidayCornerAccent";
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
        showToast("该 QQ 音乐歌单暂无可播放曲目", "info");
      }
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3600);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-12 pb-14">
      {/* Section 1: Welcome + QQ Liked Songs & Curated Mix Hero */}
      <section>
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
          <ChristmasWelcomeHeader
            nickname={qqUser?.nickname}
            holidayActive={holidayActive}
            providerBadge="QQ 音乐"
          />

          {!qqSessionUsable && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => void pickLocalFiles()}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/8 px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:bg-white/14 hover:text-white"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                导入本地音频
              </button>
              <button
                onClick={openQqLogin}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/30 transition hover:bg-emerald-500/30"
              >
                <LogIn className="h-3.5 w-3.5" />
                {sessionHealth.status === "expired" ? "重新扫码续签" : "扫码登录 QQ 音乐"}
              </button>
            </div>
          )}
        </div>

        {(sessionHealth.status === "expired" || sessionHealth.status === "expiring_soon") && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-500/12 px-4 py-3 text-xs text-amber-100 ring-1 ring-amber-400/30">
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

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Left Hero: QQ Liked Songs */}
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
            className="theme-surface-dark glass-hero group relative flex h-48 cursor-pointer items-end justify-between overflow-hidden rounded-2xl p-7 transition duration-300 hover:brightness-110"
            style={{
              background:
                "linear-gradient(135deg, rgba(16, 94, 72, 0.54) 0%, rgba(18, 60, 74, 0.45) 55%, rgba(8, 15, 24, 0.62) 100%)",
            }}
          >
            {qqLikedTracks[0]?.coverUrl && (
              <img
                src={qqLikedTracks[0].coverUrl}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-26 mix-blend-luminosity transition duration-500 group-hover:scale-105"
              />
            )}
            {holidayActive && <HolidayCornerAccent />}
            <div className="z-10">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.22em] text-emerald-300/90 uppercase">
                <Heart className="h-3 w-3 fill-emerald-300" />
                QQ LIKED SONGS
              </p>
              <h3 className="mt-1 text-4xl font-extrabold tracking-tight text-white">
                我喜欢的音乐
              </h3>
              <p className="mt-2 text-xs font-medium text-white/65">
                {likedPlaylist
                  ? `${likedPlaylist.trackCount || qqLikedTracks.length} 首收藏 · 已同步 QQ 音乐`
                  : qqUser
                    ? "查看你的 QQ 音乐收藏与自建歌单"
                    : "扫码登录 QQ 音乐，同步你的「我喜欢」歌单"}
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
              className="z-10 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 shadow-xl transition group-hover:scale-105"
            >
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </button>
          </div>

          {/* Right Hero: QQ Personalized Daily 30 Recommend */}
          <div
            onClick={() => {
              if (qqSessionUsable) {
                navigate({ name: "daily" });
              } else {
                openQqLogin();
              }
            }}
            className="theme-surface-dark glass-hero group relative flex h-48 cursor-pointer items-end justify-between overflow-hidden rounded-2xl p-7 transition duration-300 hover:brightness-110"
            style={{
              background:
                "linear-gradient(135deg, rgba(16, 62, 92, 0.52) 0%, rgba(22, 42, 82, 0.45) 55%, rgba(8, 13, 26, 0.65) 100%)",
            }}
          >
            {dailyBackdrop && (
              <img
                src={dailyBackdrop}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-26 mix-blend-luminosity transition duration-500 group-hover:scale-105"
              />
            )}
            {holidayActive && <HolidayCornerAccent />}
            <div className="z-10 min-w-0 pr-4">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.22em] text-sky-300/90 uppercase">
                <CalendarHeart className="h-3 w-3" />
                QQ DAILY 30
              </p>
              <h3 className="mt-1 truncate text-4xl font-extrabold tracking-tight text-white">
                每日 30 首
              </h3>
              <p className="mt-2 truncate text-xs font-medium text-white/65">
                {qqSessionUsable
                  ? qqDailyTracks.length > 0
                    ? `${qqDailyTracks.length} 首今日私享 · ${qqDailyTitle || "根据你的口味每日精选"}`
                    : "正在获取你的 QQ 音乐今日私享歌单..."
                  : "扫码登录 QQ 音乐，解锁每日 30 首专属推荐"}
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
              className="z-10 flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-emerald-400 text-slate-950 shadow-xl transition group-hover:scale-105"
            >
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </button>
          </div>
        </div>
      </section>

      {/* Section 2: User's QQ Playlists (if logged in and present) */}
      {qqUserPlaylists.length > 0 && (
        <section>
          <div className="mb-5 flex items-baseline justify-between">
            <h3 className="text-[22px] font-extrabold tracking-tight text-white">我的 QQ 歌单</h3>
            <button
              onClick={() => navigate({ name: "library" })}
              className="cursor-pointer text-xs font-semibold text-white/50 transition hover:text-white"
            >
              进入音乐库 →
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
                    className="absolute right-2.5 bottom-2.5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-emerald-400 text-slate-950 opacity-0 shadow-lg transition group-hover:opacity-100 hover:scale-105"
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </button>
                </div>
                <p className="mt-3 truncate text-sm font-semibold text-white/95">
                  {pl.isLiked ? `♥ ${pl.title}` : pl.title}
                </p>
                <p className="mt-0.5 text-xs text-white/45">
                  {pl.trackCount > 0 ? `${pl.trackCount} 首 · ` : ""}
                  {pl.creator || "QQ 音乐"}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Section 3: Curated QQ Playlists */}
      <section>
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-[22px] font-extrabold tracking-tight text-white">QQ 音乐推荐歌单</h3>
          <div className="flex items-center gap-3">
            {qqFeatured.length > 0 && (
              <button
                onClick={() => setShowCoverflow((v) => !v)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  showCoverflow
                    ? "bg-white/15 text-white"
                    : "text-white/55 hover:bg-white/8 hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                {showCoverflow ? "网格视图" : "3D 封面流"}
              </button>
            )}
            <button
              onClick={() => navigate({ name: "explore" })}
              className="cursor-pointer text-xs font-semibold text-white/50 transition hover:text-white"
            >
              查看更多 →
            </button>
          </div>
        </div>

        {qqFeatured.length === 0 ? (
          <p className="py-12 text-center text-sm text-white/45">正在加载 QQ 音乐推荐歌单...</p>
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
                    className="absolute right-2.5 bottom-2.5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-emerald-400 text-slate-950 opacity-0 shadow-lg transition group-hover:opacity-100 hover:scale-105"
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </button>
                </div>
                <p className="mt-3 line-clamp-2 text-sm font-semibold text-white/95">{pl.title}</p>
                <p className="mt-0.5 truncate text-xs text-white/45">
                  {pl.creator ? `by ${pl.creator}` : pl.subtitle}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

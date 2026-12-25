import { Heart, ListEnd, ListPlus, LogIn, Play, RefreshCw, SkipForward } from "lucide-react";
import { useEffect } from "react";
import { ArtistLinks } from "@/components/ArtistLinks";
import { CoverArt } from "@/components/CoverArt";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { evaluateQqSessionHealth, qqTrackToMusicTrack } from "@/lib/qqSession";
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

export function DailyTracksView() {
  const activeProvider = useAppStore((s) => s.activeProvider);
  const navigate = useAppStore((s) => s.navigate);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const showToast = useToastStore((s) => s.showToast);

  const dailyTracks = useNeteaseStore((s) => s.dailyTracks);
  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const ncmToggleLike = useNeteaseStore((s) => s.toggleLikeNetease);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);

  const qqUser = useQqStore((s) => s.user);
  const qqDailyTracks = useQqStore((s) => s.dailyTracks);
  const qqDailyTitle = useQqStore((s) => s.dailyTitle);
  const qqDailyLoading = useQqStore((s) => s.dailyLoading);
  const qqLoadDaily = useQqStore((s) => s.loadDailyTracks);
  const qqLikedMids = useQqStore((s) => s.likedSongMids);
  const qqToggleLike = useQqStore((s) => s.toggleLikeQq);
  const setPreferredLoginTab = useQqStore((s) => s.setPreferredLoginTab);

  const { currentTrack, playNeteaseTracks, playQqTracks, playNextQq, enqueueQq } =
    useUnifiedPlayback();

  const qqUsable = Boolean(qqUser && evaluateQqSessionHealth(qqUser).status !== "expired");

  useEffect(() => {
    if (activeProvider === "qq" && qqUsable && qqDailyTracks.length === 0) {
      void qqLoadDaily();
    }
  }, [activeProvider, qqUsable, qqDailyTracks.length, qqLoadDaily]);

  if (activeProvider === "qq") {
    if (!qqUsable) {
      return (
        <div className="mx-auto flex max-w-[600px] flex-col items-center justify-center gap-4 py-24 text-center">
          <p className="text-xs font-semibold tracking-[0.22em] text-emerald-300/90 uppercase">
            QQ DAILY 30
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">QQ 每日 30 首推荐</h1>
          <p className="text-xs text-white/55">
            {qqUser
              ? "你的 QQ 音乐登录态已过期，请重新扫码续签以加载今日私享歌单"
              : "扫码登录 QQ 音乐后即可同步你的每日 30 首专属推荐"}
          </p>
          <button
            type="button"
            onClick={() => {
              setPreferredLoginTab("qq");
              setLoginModalOpen(true);
            }}
            className="mt-2 flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-300"
          >
            <LogIn className="h-4 w-4" />
            {qqUser ? "重新扫码登录" : "扫码登录 QQ 音乐"}
          </button>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-[1200px] space-y-9 pb-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.22em] text-emerald-300/90 uppercase">
              QQ DAILY 30
            </p>
            <h1 className="mt-1.5 text-4xl font-extrabold tracking-tight text-white">
              每日 30 首推荐
            </h1>
            <p className="mt-2 text-xs text-white/50">
              {qqDailyTitle ? `${qqDailyTitle} · ` : ""}根据你的 QQ 音乐听歌口味每日精选 · 共{" "}
              {qqDailyTracks.length} 首
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={qqDailyLoading}
              onClick={() => void qqLoadDaily(true)}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-semibold text-white/85 transition hover:bg-white/16 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${qqDailyLoading ? "animate-spin" : ""}`} />
              刷新
            </button>
            <button
              type="button"
              onClick={() => {
                if (qqDailyTracks.length > 0) playQqTracks(qqDailyTracks, 0);
              }}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:scale-[1.02]"
            >
              <Play className="h-4 w-4 fill-current" />
              播放全部
            </button>
          </div>
        </div>

        {qqDailyLoading && qqDailyTracks.length === 0 ? (
          <div className="py-20 text-center text-sm text-white/50">
            正在加载 QQ 音乐每日 30 首推荐...
          </div>
        ) : qqDailyTracks.length === 0 ? (
          <div className="py-20 text-center text-sm text-white/50">
            暂未获取到今日推荐曲目，请点击右上角「刷新」重试
          </div>
        ) : (
          <ul className="space-y-1">
            {qqDailyTracks.map((tr, idx) => {
              const active = currentTrack?.qqMid === tr.songMid;
              const liked = qqLikedMids.includes(tr.songMid);
              return (
                <li
                  key={tr.songMid}
                  onClick={() => playQqTracks(qqDailyTracks, idx)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    openContextMenu({
                      provider: "qq",
                      x: e.clientX,
                      y: e.clientY,
                      track: tr,
                      queue: qqDailyTracks,
                      index: idx,
                    });
                  }}
                  className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                    active ? "bg-white/14" : "hover:bg-white/8"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <span className="w-6 text-right font-mono text-xs text-white/35">
                      {idx + 1}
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
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-9 pb-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.22em] text-teal-300/90 uppercase">
            DAILY TRACKS
          </p>
          <h1 className="mt-1.5 text-4xl font-extrabold tracking-tight text-white">每日歌曲推荐</h1>
          <p className="mt-2 text-xs text-white/50">
            根据你的听歌口味每日 6:00 更新 · 共 {dailyTracks.length} 首
          </p>
        </div>

        <button
          onClick={() => {
            if (dailyTracks.length > 0) playNeteaseTracks(dailyTracks, 0, null);
          }}
          className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:scale-[1.02]"
        >
          <Play className="h-4 w-4 fill-current" />
          播放全部
        </button>
      </div>

      <ul className="space-y-1">
        {dailyTracks.map((tr, idx) => {
          const active = currentTrack?.neteaseId === tr.id;
          const liked = ncmLikedIds.includes(tr.id);
          return (
            <li
              key={tr.id}
              onClick={() => playNeteaseTracks(dailyTracks, idx, null)}
              onContextMenu={(e) => {
                e.preventDefault();
                openContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  track: tr,
                  queue: dailyTracks,
                  index: idx,
                  sourceId: null,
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

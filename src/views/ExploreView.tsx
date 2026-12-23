import { Play, RefreshCw, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { CoverArt } from "@/components/CoverArt";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import {
  isTauriEnv,
  type NeteasePlaylistDto,
  neteaseApi,
  type QqPlaylistDto,
  qqApi,
} from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";

const EXPLORE_CATS = [
  "全部",
  "华语",
  "欧美",
  "日语",
  "电子",
  "ACG",
  "游戏",
  "轻音乐",
  "摇滚",
  "民谣",
];
const FALLBACK_GRAD = "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

export function ExploreView() {
  const navigate = useAppStore((s) => s.navigate);
  const activeProvider = useAppStore((s) => s.activeProvider);
  const showToast = useToastStore((s) => s.showToast);
  const qqToplists = useQqStore((s) => s.toplists);
  const loadQqToplists = useQqStore((s) => s.loadToplists);
  const { playNeteaseTracks, playQqTracks } = useUnifiedPlayback();

  const [selectedCat, setSelectedCat] = useState("全部");
  const [ncmPlaylists, setNcmPlaylists] = useState<NeteasePlaylistDto[]>([]);
  const [qqPlaylists, setQqPlaylists] = useState<QqPlaylistDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (activeProvider === "qq") {
      void loadQqToplists();
    }
  }, [activeProvider, loadQqToplists]);

  useEffect(() => {
    if (!isTauriEnv()) return;
    let cancelled = false;
    setLoading(true);
    if (activeProvider === "qq") {
      qqApi
        .getFeaturedPlaylists(20, selectedCat)
        .then((list) => {
          if (!cancelled) setQqPlaylists(list);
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
      neteaseApi
        .getTopPlaylists(selectedCat, 20)
        .then((list) => {
          if (!cancelled) setNcmPlaylists(list);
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
  }, [activeProvider, selectedCat, reloadNonce, showToast]);

  const playNcmPlaylist = async (id: number) => {
    try {
      const detail = await neteaseApi.getPlaylistDetail(id);
      if (detail.tracks.length > 0) {
        playNeteaseTracks(detail.tracks, 0, id);
      }
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3600);
    }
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

  const playQqToplist = async (topId: number, period?: string) => {
    try {
      const detail = await qqApi.getToplistDetail(topId, period, 100);
      if (detail.tracks.length > 0) {
        playQqTracks(detail.tracks, 0);
      } else {
        showToast("该排行榜暂无可播放曲目", "info");
      }
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3600);
    }
  };

  const isQq = activeProvider === "qq";
  const isEmpty = isQq ? qqPlaylists.length === 0 : ncmPlaylists.length === 0;
  const featuredToplists = qqToplists.slice(0, 6);

  return (
    <div className="mx-auto max-w-[1200px] space-y-10 pb-14">
      {isQq && featuredToplists.length > 0 && (
        <section>
          <div className="mb-4 flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-emerald-300" />
            <h3 className="text-[22px] font-extrabold tracking-tight text-white">
              QQ 音乐官方巅峰榜
            </h3>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/25">
              每日更新
            </span>
          </div>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">
            {featuredToplists.map((top) => (
              <div
                key={top.topId}
                onClick={() =>
                  navigate({ name: "toplist", topId: top.topId, period: top.period || undefined })
                }
                className="group cursor-pointer"
              >
                <div className="relative aspect-square transition duration-300 group-hover:-translate-y-1">
                  <CoverArt
                    gradient={FALLBACK_GRAD}
                    coverUrl={top.coverUrl}
                    title={top.title}
                    size="md"
                    rounded="rounded-xl"
                    ambientShadow
                    className="h-full w-full"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void playQqToplist(top.topId, top.period || undefined);
                    }}
                    aria-label={`播放${top.title}`}
                    className="absolute right-2 bottom-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-emerald-400 text-slate-950 opacity-0 shadow-lg transition group-hover:opacity-100 hover:scale-105"
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </button>
                </div>
                <p className="mt-2.5 truncate text-sm font-semibold text-white/95">{top.title}</p>
                <p className="mt-0.5 truncate text-[11px] text-white/45">
                  {top.updateTips || top.period || top.groupName}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div>
        <div className="flex items-center gap-3">
          <h2 className="text-[32px] font-extrabold tracking-tight text-white">发现</h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
              isQq
                ? "bg-emerald-500/18 text-emerald-300 ring-emerald-400/30"
                : "bg-white/10 text-white/70 ring-white/12"
            }`}
          >
            {isQq ? "QQ 音乐歌单广场" : "网易云歌单广场"}
          </span>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {EXPLORE_CATS.map((cat) => {
            const active = selectedCat === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCat(cat)}
                className={`cursor-pointer rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                  active
                    ? isQq
                      ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/30"
                      : "bg-white/16 text-white"
                    : "bg-white/6 text-white/55 hover:bg-white/12 hover:text-white"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {loading && isEmpty ? (
        <div className="py-16 text-center text-sm text-white/50">
          正在从{isQq ? " QQ 音乐" : "网易云"}加载「{selectedCat}」精选歌单...
        </div>
      ) : !isEmpty ? (
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
          {isQq
            ? qqPlaylists.map((pl) => (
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
                      className="absolute inset-0 m-auto flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-emerald-400/35 text-white opacity-0 backdrop-blur-md transition group-hover:opacity-100 hover:scale-110 hover:bg-emerald-400 hover:text-slate-950"
                    >
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </button>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm font-semibold text-white/95">
                    {pl.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-white/45">
                    {pl.creator ? `by ${pl.creator}` : pl.subtitle}
                  </p>
                </div>
              ))
            : ncmPlaylists.map((pl) => (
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
                        void playNcmPlaylist(pl.id);
                      }}
                      className="absolute inset-0 m-auto flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white/25 text-white opacity-0 backdrop-blur-md transition group-hover:opacity-100 hover:scale-110 hover:bg-white hover:text-slate-950"
                    >
                      <Play className="ml-0.5 h-5 w-5 fill-current" />
                    </button>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm font-semibold text-white/95">
                    {pl.title}
                  </p>
                  <p className="mt-0.5 text-xs text-white/45">by {pl.creator}</p>
                </div>
              ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/4 py-16 text-center">
          <p className="text-sm font-medium text-white/70">暂未加载到「{selectedCat}」分类歌单</p>
          <button
            onClick={() => setReloadNonce((n) => n + 1)}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/12 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            重新加载
          </button>
        </div>
      )}
    </div>
  );
}

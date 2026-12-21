import { useEffect, useState } from "react";
import { Play, RefreshCw } from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { useAppStore } from "@/stores/useAppStore";
import { useToastStore } from "@/stores/useToastStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import {
  isTauriEnv,
  neteaseApi,
  type NeteasePlaylistDto,
} from "@/lib/tauri";
import { parseAppError } from "@/lib/errors";

const NETEASE_CATS = ["全部", "华语", "欧美", "日语", "电子", "ACG", "游戏", "轻音乐", "摇滚", "民谣"];
const FALLBACK_GRAD =
  "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

export function ExploreView() {
  const navigate = useAppStore((s) => s.navigate);
  const showToast = useToastStore((s) => s.showToast);
  const { playNeteaseTracks } = useUnifiedPlayback();

  const [selectedCat, setSelectedCat] = useState("全部");
  const [realPlaylists, setRealPlaylists] = useState<NeteasePlaylistDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!isTauriEnv()) return;
    let cancelled = false;
    setLoading(true);
    neteaseApi
      .getTopPlaylists(selectedCat, 20)
      .then((list) => {
        if (!cancelled) setRealPlaylists(list);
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
  }, [selectedCat, reloadNonce, showToast]);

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
    <div className="mx-auto max-w-[1200px] space-y-8 pb-14">
      <div>
        <h2 className="text-[32px] font-extrabold tracking-tight text-white">发现</h2>
        <div className="mt-5 flex flex-wrap gap-2">
          {NETEASE_CATS.map((cat) => {
            const active = selectedCat === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCat(cat)}
                className={`cursor-pointer rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                  active
                    ? "bg-white/16 text-white"
                    : "bg-white/6 text-white/55 hover:bg-white/12 hover:text-white"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {loading && realPlaylists.length === 0 ? (
        <div className="py-16 text-center text-sm text-white/50">
          正在从网易云加载「{selectedCat}」精选歌单...
        </div>
      ) : realPlaylists.length > 0 ? (
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
          {realPlaylists.map((pl) => (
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
          <p className="text-sm font-medium text-white/70">
            暂未加载到「{selectedCat}」分类歌单
          </p>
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

import { LayoutGrid, LogIn, Play, Sparkles } from "lucide-react";
import { useState } from "react";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { neteaseApi, qqApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";

const FALLBACK_GRAD = "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";
const DEFAULT_PALETTE = {
  primary: "#2dd4bf",
  secondary: "#38bdf8",
  accent: "#818cf8",
};
const QQ_PALETTE = {
  primary: "#34d399",
  secondary: "#2dd4bf",
  accent: "#38bdf8",
};

export function AlbumsView() {
  const activeProvider = useAppStore((s) => s.activeProvider);
  if (activeProvider === "qq") {
    return <QqAlbumsView />;
  }
  return <NeteaseAlbumsView />;
}

function QqAlbumsView() {
  const navigate = useAppStore((s) => s.navigate);
  const qqUser = useQqStore((s) => s.user);
  const qqAlbums = useQqStore((s) => s.subscribedAlbums);
  const setPreferredLoginTab = useQqStore((s) => s.setPreferredLoginTab);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);
  const showToast = useToastStore((s) => s.showToast);
  const { playQqTracks } = useUnifiedPlayback();

  const [useCoverflow, setUseCoverflow] = useState(false);

  const openQqLogin = () => {
    setPreferredLoginTab("qq");
    setLoginModalOpen(true);
  };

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

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 pb-14">
      <div className="flex items-baseline justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-[32px] font-extrabold tracking-tight text-white">收藏的专辑</h2>
            <span className="rounded-full bg-emerald-500/18 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
              QQ 音乐
            </span>
          </div>
          {qqUser && (
            <p className="mt-1 text-xs font-medium text-white/45">
              共收藏 {qqAlbums.length} 张专辑
            </p>
          )}
        </div>

        {qqAlbums.length > 0 && (
          <button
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
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                3D Coverflow
              </>
            )}
          </button>
        )}
      </div>

      {!qqUser || qqUser.isExpired ? (
        <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
          <p className="text-sm text-white/60">
            {qqUser?.isExpired
              ? "QQ 音乐登录态已过期，请重新扫码同步你收藏的专辑"
              : "登录 QQ 音乐后查看你收藏的全部专辑"}
          </p>
          <button
            onClick={openQqLogin}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:scale-105"
          >
            <LogIn className="h-4 w-4" />
            {qqUser?.isExpired ? "重新扫码续签" : "扫码登录 QQ 音乐"}
          </button>
        </div>
      ) : qqAlbums.length === 0 ? (
        <div className="py-20 text-center text-sm text-white/50">
          暂无收藏的 QQ 音乐专辑，可以在 QQ 音乐手机端收藏后自动同步
        </div>
      ) : useCoverflow ? (
        <div className="py-2">
          <Coverflow3D
            items={qqAlbums.map((al) => ({
              id: al.albumMid,
              title: al.name,
              subtitle: al.artist,
              coverUrl: al.coverUrl,
              coverGradient: FALLBACK_GRAD,
              palette: QQ_PALETTE,
              meta: al.songCount > 0 ? `${al.songCount} 首` : al.publishDate || "QQ 专辑",
            }))}
            onPlayItem={(item) => void playQqAlbum(item.id)}
            onOpenItem={(item) => navigate({ name: "album", qqAlbumMid: item.id })}
          />
        </div>
      ) : (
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
                  className="absolute inset-0 m-auto flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-emerald-400/35 text-white opacity-0 backdrop-blur-md transition group-hover:opacity-100 hover:scale-110 hover:bg-emerald-400 hover:text-slate-950"
                >
                  <Play className="ml-0.5 h-5 w-5 fill-current" />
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
      )}
    </div>
  );
}

function NeteaseAlbumsView() {
  const navigate = useAppStore((s) => s.navigate);
  const user = useNeteaseStore((s) => s.user);
  const subscribedAlbums = useNeteaseStore((s) => s.subscribedAlbums);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);
  const setPreferredLoginTab = useQqStore((s) => s.setPreferredLoginTab);
  const showToast = useToastStore((s) => s.showToast);
  const { playNeteaseTracks } = useUnifiedPlayback();

  const [useCoverflow, setUseCoverflow] = useState(false);

  const playAlbum = async (albumId: number) => {
    try {
      const detail = await neteaseApi.getAlbumDetail(albumId);
      if (detail.tracks.length > 0) {
        playNeteaseTracks(detail.tracks, 0, albumId);
      }
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3600);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 pb-14">
      <div className="flex items-baseline justify-between">
        <div>
          <h2 className="text-[32px] font-extrabold tracking-tight text-white">收藏的专辑</h2>
          {user && (
            <p className="mt-1 text-xs font-medium text-white/45">
              共收藏 {subscribedAlbums.length} 张专辑
            </p>
          )}
        </div>

        {subscribedAlbums.length > 0 && (
          <button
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
                <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                3D Coverflow
              </>
            )}
          </button>
        )}
      </div>

      {!user ? (
        <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
          <p className="text-sm text-white/60">登录网易云音乐后查看你收藏的全部专辑</p>
          <button
            onClick={() => {
              setPreferredLoginTab("netease");
              setLoginModalOpen(true);
            }}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:scale-105"
          >
            <LogIn className="h-4 w-4" />
            扫码登录
          </button>
        </div>
      ) : subscribedAlbums.length === 0 ? (
        <div className="py-20 text-center text-sm text-white/50">
          暂无收藏的专辑，可以在搜索或艺人主页中发现喜欢的专辑
        </div>
      ) : useCoverflow ? (
        <div className="py-2">
          <Coverflow3D
            items={subscribedAlbums.map((al) => ({
              id: String(al.id),
              title: al.name,
              subtitle: al.artist,
              coverUrl: al.coverUrl,
              coverGradient: FALLBACK_GRAD,
              palette: DEFAULT_PALETTE,
              meta: `${al.size} 首`,
            }))}
            onPlayItem={(item) => void playAlbum(Number(item.id))}
            onOpenItem={(item) => navigate({ name: "album", albumId: Number(item.id) })}
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
          {subscribedAlbums.map((al) => (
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
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    void playAlbum(al.id);
                  }}
                  className="absolute inset-0 m-auto flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white/25 text-white opacity-0 backdrop-blur-md transition group-hover:opacity-100 hover:scale-110 hover:bg-white hover:text-slate-950"
                >
                  <Play className="ml-0.5 h-5 w-5 fill-current" />
                </button>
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
      )}
    </div>
  );
}

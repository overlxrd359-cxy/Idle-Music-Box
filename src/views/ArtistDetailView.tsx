import { useEffect, useState } from "react";
import { Heart, ListPlus, Play } from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useToastStore } from "@/stores/useToastStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import {
  isTauriEnv,
  neteaseApi,
  type NeteaseArtistDetailDto,
} from "@/lib/tauri";
import { parseAppError } from "@/lib/errors";

const FALLBACK_GRAD =
  "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function ArtistDetailView({ artistId }: { artistId: number }) {
  const navigate = useAppStore((s) => s.navigate);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const showToast = useToastStore((s) => s.showToast);
  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const ncmToggleLike = useNeteaseStore((s) => s.toggleLikeNetease);

  const { currentTrack, playNeteaseTracks } = useUnifiedPlayback();

  const [detail, setDetail] = useState<NeteaseArtistDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAllSongs, setShowAllSongs] = useState(false);
  const [expandBio, setExpandBio] = useState(false);

  useEffect(() => {
    if (!isTauriEnv()) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setShowAllSongs(false);
    neteaseApi
      .getArtistDetail(artistId)
      .then((res) => {
        if (!cancelled) setDetail(res);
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
  }, [artistId, showToast]);

  if (loading && !detail) {
    return (
      <div className="py-20 text-center text-sm text-white/50">
        正在加载艺人主页...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="py-20 text-center text-sm text-white/50">
        艺人信息加载失败
      </div>
    );
  }

  const displayedSongs = showAllSongs
    ? detail.hotSongs
    : detail.hotSongs.slice(0, 12);

  return (
    <div className="mx-auto max-w-[1200px] space-y-12 pb-14">
      {/* YesPlayMusic Signature Artist Header with Large Circular Avatar */}
      <div className="flex flex-col items-start gap-8 sm:flex-row sm:items-center">
        <div className="relative h-48 w-48 shrink-0">
          {detail.avatarUrl && (
            <img
              src={`${detail.avatarUrl}?param=400y400`}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 h-full w-full scale-95 rounded-full object-cover opacity-50 blur-2xl"
            />
          )}
          <img
            src={`${detail.avatarUrl}?param=400y400`}
            alt={detail.name}
            className="relative h-full w-full rounded-full object-cover shadow-2xl ring-1 ring-white/15"
          />
        </div>

        <div className="flex-1">
          <p className="text-xs font-semibold tracking-widest text-teal-300/90 uppercase">
            ARTIST
          </p>
          <h1 className="mt-1.5 text-4xl font-extrabold tracking-tight text-white">
            {detail.name}
          </h1>
          <p className="mt-2 text-xs font-medium text-white/50">
            {detail.musicSize} 首单曲 · {detail.albumSize} 张专辑
          </p>
          {detail.briefDesc && (
            <p
              onClick={() => setExpandBio((v) => !v)}
              className={`mt-3 max-w-2xl cursor-pointer text-xs leading-relaxed text-white/60 ${
                expandBio ? "" : "line-clamp-2"
              }`}
            >
              {detail.briefDesc}
            </p>
          )}

          <div className="mt-5 flex items-center gap-3">
            <button
              onClick={() => {
                if (detail.hotSongs.length > 0) {
                  playNeteaseTracks(detail.hotSongs, 0, null);
                }
              }}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:scale-[1.02]"
            >
              <Play className="h-4 w-4 fill-current" />
              播放热门单曲
            </button>
          </div>
        </div>
      </div>

      {/* Hot Songs Section */}
      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-2xl font-extrabold tracking-tight text-white">
            热门单曲
          </h2>
          {detail.hotSongs.length > 12 && (
            <button
              onClick={() => setShowAllSongs((v) => !v)}
              className="cursor-pointer text-xs font-semibold text-white/50 hover:text-white"
            >
              {showAllSongs ? "收起" : `显示全部 (${detail.hotSongs.length})`}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-1.5 md:grid-cols-2">
          {displayedSongs.map((tr, idx) => {
            const active = currentTrack?.neteaseId === tr.id;
            const liked = ncmLikedIds.includes(tr.id);
            return (
              <div
                key={tr.id}
                onClick={() => playNeteaseTracks(detail.hotSongs, idx, null)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openContextMenu({
                    x: e.clientX,
                    y: e.clientY,
                    track: tr,
                    queue: detail.hotSongs,
                    index: idx,
                    sourceId: null,
                  });
                }}
                className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 transition ${
                  active ? "bg-white/14" : "hover:bg-white/8"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <CoverArt
                    gradient={FALLBACK_GRAD}
                    coverUrl={tr.coverUrl}
                    title={tr.title}
                    size="xs"
                    rounded="rounded-lg"
                    className="h-11 w-11 shrink-0"
                  />
                  <div className="min-w-0">
                    <p
                      className={`truncate text-sm font-semibold ${
                        active ? "text-teal-300" : "text-white"
                      }`}
                    >
                      {tr.title}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (tr.albumId > 0) {
                          navigate({ name: "album", albumId: tr.albumId });
                        }
                      }}
                      className="block max-w-full cursor-pointer truncate text-xs text-white/45 hover:text-white hover:underline"
                    >
                      {tr.album}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void ncmToggleLike(tr.id);
                    }}
                    className="cursor-pointer rounded-lg p-1.5 text-white/40 hover:text-rose-400"
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        liked ? "fill-rose-500 text-rose-500" : ""
                      }`}
                    />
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
                        qualityTag:
                          (tr.qualityTag as "Hi-Res" | "SQ" | "HQ") || "HQ",
                      });
                    }}
                    className="cursor-pointer rounded-lg p-1.5 text-white/40 opacity-0 transition group-hover:opacity-100 hover:text-white"
                  >
                    <ListPlus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-right font-mono text-xs text-white/40">
                    {formatDuration(tr.durationSecs)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Artist Albums Grid */}
      {detail.albums.length > 0 && (
        <section>
          <h2 className="mb-5 text-2xl font-extrabold tracking-tight text-white">
            专辑
          </h2>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
            {detail.albums.map((al) => (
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
                </div>
                <p className="mt-3 truncate text-sm font-semibold text-white/95">
                  {al.name}
                </p>
                <p className="mt-0.5 text-xs text-white/45">
                  {al.publishTime > 0 ? new Date(al.publishTime).getFullYear() : ""}{" "}
                  · {al.size} 首
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

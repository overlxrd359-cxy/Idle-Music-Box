import { useState } from "react";
import { Heart, Play, Radio, SkipForward, Sparkles } from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { Coverflow3D } from "@/components/Coverflow3D";
import { useAppStore } from "@/stores/useAppStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

export function HomeView() {
  const playlists = useAppStore((s) => s.playlists);
  const tracks = useAppStore((s) => s.tracks);
  const likedIds = useAppStore((s) => s.likedIds);
  const toggleLikeTrack = useAppStore((s) => s.toggleLikeTrack);
  const navigate = useAppStore((s) => s.navigate);

  const { playTrack } = useUnifiedPlayback();

  const [fmIndex, setFmIndex] = useState(1);
  const [showCoverflow, setShowCoverflow] = useState(false);

  const fmTrack = tracks[fmIndex % tracks.length];
  const dailyPlaylist = playlists[0];

  const playPlaylist = (plId: string) => {
    const pl = playlists.find((p) => p.id === plId);
    if (!pl || pl.trackIds.length === 0) return;
    const first = tracks.find((t) => t.id === pl.trackIds[0]);
    if (first) playTrack(first, pl.trackIds);
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-12 pb-14">
      {/* Section 1: YesPlayMusic Signature "For You" Dual Hero Cards */}
      <section>
        <h2 className="mb-5 text-[28px] font-extrabold tracking-tight text-white">
          For You
        </h2>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Left Hero: Daily Tracks */}
          <div
            onClick={() => navigate({ name: "playlist", id: dailyPlaylist.id })}
            className="glass-hero group relative flex h-48 cursor-pointer items-end justify-between overflow-hidden rounded-2xl p-7 transition duration-300 hover:brightness-110"
            style={{
              background:
                "linear-gradient(135deg, rgba(16, 78, 86, 0.52) 0%, rgba(18, 42, 74, 0.45) 55%, rgba(8, 13, 26, 0.62) 100%)",
            }}
          >
            <div className="z-10">
              <p className="text-[11px] font-semibold tracking-[0.22em] text-teal-300/90 uppercase">
                DAILY TRACKS
              </p>
              <h3 className="mt-1 text-4xl font-extrabold tracking-tight text-white">
                每日推荐
              </h3>
              <p className="mt-2 text-xs font-medium text-white/60">
                极光之夜精选 · {dailyPlaylist.trackIds.length} 首无损曲目
              </p>
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                playPlaylist(dailyPlaylist.id);
              }}
              className="z-10 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white/18 text-white backdrop-blur-md transition duration-200 group-hover:scale-105 group-hover:bg-white group-hover:text-slate-950"
              title="播放每日推荐"
            >
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </button>
          </div>

          {/* Right Hero: Personal FM */}
          {fmTrack && (
            <div className="glass-hero relative flex h-48 items-center gap-6 overflow-hidden rounded-2xl p-5">
              <div className="h-36 w-36 shrink-0">
                <CoverArt
                  gradient={fmTrack.coverGradient}
                  title={fmTrack.title}
                  size="md"
                  rounded="rounded-xl"
                  ambientShadow
                  className="h-full w-full"
                />
              </div>

              <div className="flex h-full min-w-0 flex-1 flex-col justify-between py-1">
                <div>
                  <h3 className="truncate text-2xl font-bold tracking-tight text-white">
                    {fmTrack.title}
                  </h3>
                  <p className="mt-1 truncate text-sm font-medium text-white/55">
                    {fmTrack.artist}
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => playTrack(fmTrack)}
                      className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 transition hover:scale-105"
                      title="播放私人 FM"
                    >
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    </button>
                    <button
                      onClick={() => setFmIndex((i) => (i + 1) % tracks.length)}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/12 hover:text-white"
                      title="换一首 FM"
                    >
                      <SkipForward className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => toggleLikeTrack(fmTrack.id)}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/12 hover:text-rose-400"
                      title="红心收藏"
                    >
                      <Heart
                        className={`h-4 w-4 ${
                          likedIds.includes(fmTrack.id)
                            ? "fill-rose-500 text-rose-500"
                            : ""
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
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Borderless Recommended Playlists (YesPlayMusic signature cover-first grid) */}
      <section>
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="text-[28px] font-extrabold tracking-tight text-white">
            推荐歌单
          </h2>
          <div className="flex items-center gap-4">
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
            <button
              onClick={() => navigate({ name: "explore" })}
              className="cursor-pointer text-xs font-semibold text-white/50 transition hover:text-white"
            >
              查看全部
            </button>
          </div>
        </div>

        {showCoverflow ? (
          <div className="py-2">
            <Coverflow3D
              items={playlists.map((pl) => ({
                id: pl.id,
                title: pl.title,
                subtitle: pl.creator,
                coverGradient: pl.coverGradient,
                palette: pl.palette,
                meta: pl.playCount,
              }))}
              onPlayItem={(item) => playPlaylist(item.id)}
              onOpenItem={(item) => navigate({ name: "playlist", id: item.id })}
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
            {playlists.slice(1, 6).map((pl) => (
              <div
                key={pl.id}
                onClick={() => navigate({ name: "playlist", id: pl.id })}
                className="group cursor-pointer"
              >
                <div className="relative aspect-square transition duration-300 group-hover:-translate-y-1">
                  <CoverArt
                    gradient={pl.coverGradient}
                    title={pl.title}
                    size="md"
                    rounded="rounded-xl"
                    ambientShadow
                    className="h-full w-full"
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      playPlaylist(pl.id);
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
                  {pl.playCount}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Borderless New Releases (Editorial List, Zero Box Clutter) */}
      <section>
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="text-[28px] font-extrabold tracking-tight text-white">
            新专速递
          </h2>
          <span className="text-xs font-medium text-white/45">
            Hi-Res · 无缝连播
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tracks.slice(0, 4).map((tr) => (
            <div
              key={tr.id}
              onClick={() => playTrack(tr)}
              className="group flex cursor-pointer items-center gap-3.5 rounded-xl p-2 transition hover:bg-white/8"
            >
              <div className="relative h-14 w-14 shrink-0">
                <CoverArt
                  gradient={tr.coverGradient}
                  title={tr.album}
                  size="xs"
                  rounded="rounded-lg"
                  ambientShadow
                  className="h-full w-full"
                />
                <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/35 opacity-0 transition group-hover:opacity-100">
                  <Play className="ml-0.5 h-5 w-5 fill-white text-white" />
                </div>
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white/95">
                  {tr.album}
                </p>
                <p className="mt-0.5 truncate text-xs text-white/50">
                  {tr.artist}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

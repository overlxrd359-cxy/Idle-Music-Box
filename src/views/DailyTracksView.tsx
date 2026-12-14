import { Heart, ListPlus, Play } from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { ArtistLinks } from "@/components/ArtistLinks";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

const FALLBACK_GRAD =
  "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function DailyTracksView() {
  const navigate = useAppStore((s) => s.navigate);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const openContextMenu = useAppStore((s) => s.openContextMenu);

  const dailyTracks = useNeteaseStore((s) => s.dailyTracks);
  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const ncmToggleLike = useNeteaseStore((s) => s.toggleLikeNetease);

  const { currentTrack, playNeteaseTracks } = useUnifiedPlayback();

  return (
    <div className="mx-auto max-w-[1200px] space-y-9 pb-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.22em] text-teal-300/90 uppercase">
            DAILY TRACKS
          </p>
          <h1 className="mt-1.5 text-4xl font-extrabold tracking-tight text-white">
            每日歌曲推荐
          </h1>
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
                  <Heart
                    className={`h-4 w-4 ${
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

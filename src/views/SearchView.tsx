import { useEffect, useState } from "react";
import { Heart, ListPlus, Play } from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import {
  isTauriEnv,
  neteaseApi,
  type NeteaseTrackDto,
} from "@/lib/tauri";

const FALLBACK_GRAD =
  "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

export function SearchView({ query }: { query: string }) {
  const mockTracks = useAppStore((s) => s.tracks);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const ncmLikedIds = useNeteaseStore((s) => s.likedTrackIds);
  const ncmToggleLike = useNeteaseStore((s) => s.toggleLikeNetease);

  const { playTrack, playNeteaseTracks, currentTrack } = useUnifiedPlayback();

  const [results, setResults] = useState<NeteaseTrackDto[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isTauriEnv() || !query.trim()) return;
    let cancelled = false;
    setLoading(true);
    neteaseApi
      .searchSongs(query, 30)
      .then((list) => {
        if (!cancelled) setResults(list);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const fallbackTracks = mockTracks.filter(
    (t) =>
      t.title.toLowerCase().includes(query.toLowerCase()) ||
      t.artist.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 pb-14">
      <div>
        <p className="text-xs font-medium text-white/45">网易云全网搜索</p>
        <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-white">
          “{query}”
        </h2>
      </div>

      {loading ? (
        <p className="py-12 text-center text-sm text-white/50">正在搜索...</p>
      ) : results.length > 0 ? (
        <ul className="space-y-1">
          {results.map((tr, idx) => {
            const active = currentTrack?.neteaseId === tr.id;
            const liked = ncmLikedIds.includes(tr.id);
            return (
              <li
                key={tr.id}
                onClick={() => playNeteaseTracks(results, idx, null)}
                className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                  active ? "bg-white/14" : "hover:bg-white/8"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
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
                    <p className="truncate text-xs text-white/50">
                      {tr.artist} · {tr.album}
                    </p>
                  </div>
                </div>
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
                        album: tr.album,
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
                  <Play className="h-4 w-4 text-white/40" />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="space-y-2">
          {fallbackTracks.length === 0 ? (
            <p className="text-sm text-white/50">未找到相关结果</p>
          ) : (
            fallbackTracks.map((tr) => (
              <div
                key={tr.id}
                onClick={() => playTrack(tr)}
                className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 hover:bg-white/8"
              >
                <p className="text-sm font-semibold text-white">{tr.title}</p>
                <Play className="h-4 w-4 text-white/45" />
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

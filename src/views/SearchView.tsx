import { Play } from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { useAppStore } from "@/stores/useAppStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

export function SearchView({ query }: { query: string }) {
  const tracks = useAppStore((s) => s.tracks);
  const playlists = useAppStore((s) => s.playlists);
  const navigate = useAppStore((s) => s.navigate);
  const { playTrack } = useUnifiedPlayback();

  const q = query.toLowerCase();
  const matchedTracks = tracks.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q),
  );
  const matchedPlaylists = playlists.filter(
    (p) =>
      p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-10">
      <div>
        <p className="text-xs text-slate-400">搜索结果</p>
        <h2 className="text-2xl font-bold text-white">“{query}”</h2>
      </div>

      <section>
        <h3 className="mb-3 text-sm font-semibold tracking-wider text-slate-400 uppercase">
          歌曲 ({matchedTracks.length})
        </h3>
        {matchedTracks.length === 0 ? (
          <p className="text-xs text-slate-500">暂无匹配歌曲（Phase 3 将接入网易云全网实时搜索）</p>
        ) : (
          <div className="glass-card rounded-2xl p-2">
            {matchedTracks.map((tr) => (
              <div
                key={tr.id}
                onClick={() => playTrack(tr)}
                className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition hover:bg-white/8"
              >
                <div className="flex items-center gap-3">
                  <CoverArt
                    gradient={tr.coverGradient}
                    title={tr.title}
                    size="xs"
                    rounded="rounded-lg"
                    className="h-10 w-10"
                  />
                  <div>
                    <p className="text-sm font-medium text-white">{tr.title}</p>
                    <p className="text-xs text-slate-400">
                      {tr.artist} · {tr.album}
                    </p>
                  </div>
                </div>
                <Play className="h-4 w-4 text-slate-400" />
              </div>
            ))}
          </div>
        )}
      </section>

      {matchedPlaylists.length > 0 && (
        <section>
          <h3 className="mb-3 text-sm font-semibold tracking-wider text-slate-400 uppercase">
            歌单 ({matchedPlaylists.length})
          </h3>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            {matchedPlaylists.map((pl) => (
              <div
                key={pl.id}
                onClick={() => navigate({ name: "playlist", id: pl.id })}
                className="cursor-pointer"
              >
                <CoverArt
                  gradient={pl.coverGradient}
                  title={pl.title}
                  size="md"
                  rounded="rounded-2xl"
                  className="aspect-square w-full"
                />
                <p className="mt-2 truncate text-sm font-semibold text-white">
                  {pl.title}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

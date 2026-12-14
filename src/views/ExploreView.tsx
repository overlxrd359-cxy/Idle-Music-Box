import { useState } from "react";
import { Play } from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { musicService } from "@/services/musicService";
import { useAppStore } from "@/stores/useAppStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

export function ExploreView() {
  const playlists = useAppStore((s) => s.playlists);
  const tracks = useAppStore((s) => s.tracks);
  const navigate = useAppStore((s) => s.navigate);
  const { playTrack } = useUnifiedPlayback();

  const categories = musicService.getCategories();
  const [selectedCat, setSelectedCat] = useState("全部");

  const filtered =
    selectedCat === "全部"
      ? playlists
      : playlists.filter((p) => p.category === selectedCat);

  const playPlaylist = (plId: string) => {
    const pl = playlists.find((p) => p.id === plId);
    if (!pl || pl.trackIds.length === 0) return;
    const first = tracks.find((t) => t.id === pl.trackIds[0]);
    if (first) playTrack(first, pl.trackIds);
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 pb-14">
      <div>
        <h2 className="text-[32px] font-extrabold tracking-tight text-white">发现</h2>
        <div className="mt-5 flex flex-wrap gap-2">
          {categories.map((cat) => {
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

      {filtered.length === 0 ? (
        <div className="py-16 text-center text-sm text-white/50">
          该分类将在 Phase 3 接入网易云音乐后实时加载海量精选歌单。
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
          {filtered.map((pl) => (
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
      )}
    </div>
  );
}

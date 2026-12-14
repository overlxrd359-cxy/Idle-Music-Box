import { useEffect, useState } from "react";
import { Heart, ListPlus, Play, Search } from "lucide-react";
import { CoverArt } from "@/components/CoverArt";
import { useAppStore } from "@/stores/useAppStore";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function PlaylistDetailView({ playlistId }: { playlistId: string }) {
  const playlist = useAppStore((s) =>
    s.playlists.find((p) => p.id === playlistId),
  );
  const tracks = useAppStore((s) => s.tracks);
  const likedIds = useAppStore((s) => s.likedIds);
  const toggleLikeTrack = useAppStore((s) => s.toggleLikeTrack);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const setActiveAurora = useAppStore((s) => s.setActiveAurora);

  const { currentTrack, playTrack } = useUnifiedPlayback();
  const [filter, setFilter] = useState("");

  useEffect(() => {
    if (playlist) setActiveAurora(playlist.palette);
  }, [playlist, setActiveAurora]);

  if (!playlist) {
    return (
      <div className="py-20 text-center text-sm text-white/50">未找到该歌单</div>
    );
  }

  const listTracks = playlist.trackIds
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .filter((t) => {
      if (!filter.trim()) return true;
      const q = filter.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
      );
    });

  return (
    <div className="mx-auto max-w-[1200px] space-y-10 pb-14">
      {/* Borderless Editorial Header */}
      <div className="flex flex-col gap-8 sm:flex-row sm:items-end">
        <div className="h-56 w-56 shrink-0">
          <CoverArt
            gradient={playlist.coverGradient}
            title={playlist.title}
            size="lg"
            rounded="rounded-2xl"
            ambientShadow
            className="h-full w-full"
          />
        </div>

        <div className="flex flex-1 flex-col justify-between">
          <div>
            <p className="text-xs font-semibold tracking-widest text-teal-300/90 uppercase">
              {playlist.category}
            </p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-white">
              {playlist.title}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/65">
              {playlist.subtitle}
            </p>
            <p className="mt-2 text-xs font-medium text-white/45">
              Playlist by {playlist.creator} · {playlist.trackIds.length} 首歌 ·{" "}
              {playlist.playCount}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                if (listTracks[0]) playTrack(listTracks[0], playlist.trackIds);
              }}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:scale-[1.02]"
            >
              <Play className="h-4 w-4 fill-current" />
              播放
            </button>

            <div className="relative ml-auto">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="搜索歌单内音乐"
                className="w-48 rounded-lg bg-white/8 py-2 pr-3 pl-8 text-xs text-white placeholder-white/40 focus:bg-white/12 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Borderless YesPlayMusic Track Rows */}
      <ul className="space-y-1">
        {listTracks.map((tr, idx) => {
          const active = currentTrack?.id === tr.id;
          const liked = likedIds.includes(tr.id);
          return (
            <li
              key={tr.id}
              onClick={() => playTrack(tr, playlist.trackIds)}
              className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 transition ${
                active ? "bg-white/14" : "hover:bg-white/8"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <span className="w-6 text-right font-mono text-xs text-white/35">
                  {idx + 1}
                </span>
                <CoverArt
                  gradient={tr.coverGradient}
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
                  <p className="truncate text-xs text-white/50">{tr.artist}</p>
                </div>
              </div>

              <p className="hidden w-52 truncate text-xs text-white/45 md:block">
                {tr.album}
              </p>

              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleLikeTrack(tr.id);
                  }}
                  className="cursor-pointer rounded-lg p-1.5 text-white/45 transition hover:bg-white/10 hover:text-rose-400"
                  title="喜欢"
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
                    openAddToPlaylist(tr);
                  }}
                  className="cursor-pointer rounded-lg p-1.5 text-white/45 opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-white"
                  title="收藏到歌单"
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

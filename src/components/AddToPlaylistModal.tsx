import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { CoverArt } from "@/components/CoverArt";

export function AddToPlaylistModal() {
  const track = useAppStore((s) => s.addToPlaylistTrack);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const playlists = useAppStore((s) => s.playlists);
  const addTrackToPlaylist = useAppStore((s) => s.addTrackToPlaylist);
  const createPlaylist = useAppStore((s) => s.createPlaylist);

  const [newName, setNewName] = useState("");

  if (!track) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createPlaylist(newName, track.id);
    setNewName("");
    openAddToPlaylist(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={() => openAddToPlaylist(null)}
    >
      <div
        className="glass-panel w-full max-w-md rounded-2xl p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-white">收藏到歌单</h3>
            <p className="truncate text-xs text-slate-400">
              {track.title} — {track.artist}
            </p>
          </div>
          <button
            onClick={() => openAddToPlaylist(null)}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Create new playlist inline */}
        <form onSubmit={handleCreate} className="mb-4 flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="新建歌单名称..."
            className="flex-1 rounded-xl border border-white/10 bg-white/6 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-400/50 focus:outline-none"
          />
          <button
            type="submit"
            className="flex cursor-pointer items-center gap-1 rounded-xl bg-indigo-500/80 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            新建并收藏
          </button>
        </form>

        {/* Existing playlists */}
        <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {playlists.map((pl) => {
            const exists = pl.trackIds.includes(track.id);
            return (
              <li
                key={pl.id}
                onClick={() => {
                  addTrackToPlaylist(pl.id, track.id);
                  openAddToPlaylist(null);
                }}
                className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 transition hover:bg-white/8"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <CoverArt
                    gradient={pl.coverGradient}
                    title={pl.title}
                    size="xs"
                    className="h-10 w-10 shrink-0"
                    rounded="rounded-lg"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">
                      {pl.title}
                    </p>
                    <p className="text-xs text-slate-400">{pl.trackIds.length} 首</p>
                  </div>
                </div>
                {exists && <Check className="h-4 w-4 text-emerald-400" />}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

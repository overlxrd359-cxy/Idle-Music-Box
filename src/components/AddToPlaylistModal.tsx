import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { CoverArt } from "@/components/CoverArt";
import { isTauriEnv, neteaseApi } from "@/lib/tauri";

const FALLBACK_GRAD =
  "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

export function AddToPlaylistModal() {
  const track = useAppStore((s) => s.addToPlaylistTrack);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);
  const mockPlaylists = useAppStore((s) => s.playlists);
  const addMockTrack = useAppStore((s) => s.addTrackToPlaylist);
  const createMockPlaylist = useAppStore((s) => s.createPlaylist);

  const user = useNeteaseStore((s) => s.user);
  const userPlaylists = useNeteaseStore((s) => s.userPlaylists);
  const refreshUserLibrary = useNeteaseStore((s) => s.refreshUserLibrary);

  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  if (!track) return null;

  const isNeteaseTrack = Boolean(track.neteaseId && user && isTauriEnv());
  const myCreatedNcmPlaylists = userPlaylists.filter((p) => p.isUserCreated);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;

    if (isNeteaseTrack && track.neteaseId && user) {
      setBusy(true);
      try {
        const created = await neteaseApi.createPlaylist(trimmed);
        await neteaseApi.playlistAddTrack(created.id, track.neteaseId);
        await refreshUserLibrary(user.userId);
      } finally {
        setBusy(false);
        setNewName("");
        openAddToPlaylist(null);
      }
      return;
    }

    createMockPlaylist(trimmed, track.id);
    setNewName("");
    openAddToPlaylist(null);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={() => openAddToPlaylist(null)}
    >
      <div
        className="glass-panel w-full max-w-md rounded-2xl p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-white">收藏到歌单</h3>
            <p className="truncate text-xs text-white/50">
              {track.title} — {track.artist}
            </p>
          </div>
          <button
            onClick={() => openAddToPlaylist(null)}
            className="cursor-pointer rounded-lg p-1.5 text-white/55 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="mb-4 flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="新建歌单名称..."
            className="flex-1 rounded-xl border border-white/10 bg-white/6 px-3 py-2 text-xs text-white placeholder-white/40 focus:border-teal-400/50 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="flex cursor-pointer items-center gap-1 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:scale-[1.02] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            新建并收藏
          </button>
        </form>

        <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {isNeteaseTrack && myCreatedNcmPlaylists.length > 0
            ? myCreatedNcmPlaylists.map((pl) => (
                <li
                  key={pl.id}
                  onClick={async () => {
                    if (!track.neteaseId || !user) return;
                    setBusy(true);
                    try {
                      await neteaseApi.playlistAddTrack(pl.id, track.neteaseId);
                      await refreshUserLibrary(user.userId);
                    } finally {
                      setBusy(false);
                      openAddToPlaylist(null);
                    }
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-white/10"
                >
                  <CoverArt
                    gradient={FALLBACK_GRAD}
                    coverUrl={pl.coverUrl}
                    title={pl.title}
                    size="xs"
                    className="h-10 w-10 shrink-0"
                    rounded="rounded-lg"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {pl.title}
                    </p>
                    <p className="text-xs text-white/45">{pl.trackCount} 首</p>
                  </div>
                </li>
              ))
            : mockPlaylists.map((pl) => {
                const exists = pl.trackIds.includes(track.id);
                return (
                  <li
                    key={pl.id}
                    onClick={() => {
                      addMockTrack(pl.id, track.id);
                      openAddToPlaylist(null);
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 transition hover:bg-white/10"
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
                        <p className="truncate text-sm font-semibold text-white">
                          {pl.title}
                        </p>
                        <p className="text-xs text-white/45">
                          {pl.trackIds.length} 首
                        </p>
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

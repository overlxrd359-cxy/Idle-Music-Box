import { useState } from "react";
import { LogIn, Plus, X } from "lucide-react";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useToastStore } from "@/stores/useToastStore";
import { CoverArt } from "@/components/CoverArt";
import { isTauriEnv, neteaseApi } from "@/lib/tauri";
import { parseAppError } from "@/lib/errors";

const FALLBACK_GRAD =
  "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

export function AddToPlaylistModal() {
  const track = useAppStore((s) => s.addToPlaylistTrack);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);

  const user = useNeteaseStore((s) => s.user);
  const userPlaylists = useNeteaseStore((s) => s.userPlaylists);
  const refreshUserLibrary = useNeteaseStore((s) => s.refreshUserLibrary);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);
  const showToast = useToastStore((s) => s.showToast);

  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  if (!track) return null;

  const canSyncNetease = Boolean(track.neteaseId && user && isTauriEnv());
  const myCreatedNcmPlaylists = userPlaylists.filter((p) => p.isUserCreated);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || !canSyncNetease || !track.neteaseId || !user) return;

    setBusy(true);
    try {
      const created = await neteaseApi.createPlaylist(trimmed);
      await neteaseApi.playlistAddTrack(created.id, track.neteaseId);
      await refreshUserLibrary(user.userId);
      showToast(`已新建歌单「${trimmed}」并收藏歌曲`, "success");
      setNewName("");
      openAddToPlaylist(null);
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3800);
    } finally {
      setBusy(false);
    }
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

        {!user ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="text-xs text-white/65">
              登录网易云音乐账号后，即可将歌曲收藏到你的自建歌单
            </p>
            <button
              onClick={() => {
                openAddToPlaylist(null);
                setLoginModalOpen(true);
              }}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-white/90"
            >
              <LogIn className="h-3.5 w-3.5" />
              扫码登录网易云
            </button>
          </div>
        ) : !track.neteaseId ? (
          <div className="py-8 text-center text-xs text-white/55">
            本地音频文件暂不支持收藏到网易云在线歌单
          </div>
        ) : (
          <>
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

            {myCreatedNcmPlaylists.length === 0 ? (
              <p className="py-6 text-center text-xs text-white/45">
                还没有自建歌单，可以在上方直接新建一个
              </p>
            ) : (
              <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {myCreatedNcmPlaylists.map((pl) => (
                  <li
                    key={pl.id}
                    onClick={async () => {
                      if (!track.neteaseId || !user || busy) return;
                      setBusy(true);
                      try {
                        await neteaseApi.playlistAddTrack(pl.id, track.neteaseId);
                        await refreshUserLibrary(user.userId);
                        showToast(`已收藏到「${pl.title}」`, "success");
                        openAddToPlaylist(null);
                      } catch (err) {
                        showToast(parseAppError(err).message, "error", 3800);
                      } finally {
                        setBusy(false);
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
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}

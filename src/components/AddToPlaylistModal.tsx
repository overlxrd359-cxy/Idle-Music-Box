import { Heart, LogIn, Plus, X } from "lucide-react";
import { useState } from "react";
import { CoverArt } from "@/components/CoverArt";
import { parseAppError } from "@/lib/errors";
import { evaluateQqSessionHealth } from "@/lib/qqSession";
import { isTauriEnv, neteaseApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";

const FALLBACK_GRAD = "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";
const QQ_FALLBACK_GRAD = "linear-gradient(145deg, #0f2928 0%, #164e4a 55%, #0a1420 100%)";

export function AddToPlaylistModal() {
  const track = useAppStore((s) => s.addToPlaylistTrack);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);

  const user = useNeteaseStore((s) => s.user);
  const userPlaylists = useNeteaseStore((s) => s.userPlaylists);
  const refreshUserLibrary = useNeteaseStore((s) => s.refreshUserLibrary);
  const setLoginModalOpen = useNeteaseStore((s) => s.setLoginModalOpen);

  const qqUser = useQqStore((s) => s.user);
  const qqPlaylists = useQqStore((s) => s.userPlaylists);
  const setPreferredLoginTab = useQqStore((s) => s.setPreferredLoginTab);
  const addTrackToQqPlaylist = useQqStore((s) => s.addTrackToQqPlaylist);

  const showToast = useToastStore((s) => s.showToast);

  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  if (!track) return null;

  const isQqTrack = track.source === "qq" || Boolean(track.qqMid);
  const isNeteaseTrack = !isQqTrack && Boolean(track.neteaseId);

  const qqHealth = evaluateQqSessionHealth(qqUser);
  const qqSessionValid = Boolean(qqUser && qqHealth.status !== "expired");
  const writableQqPlaylists = qqPlaylists.filter((pl) => {
    const dirId = pl.dirId ?? (pl.isLiked ? 201 : 0);
    return (pl.isUserCreated || pl.isLiked) && dirId > 0;
  });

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
            <h3 className="text-base font-bold text-white">
              {isQqTrack ? "收藏到 QQ 音乐歌单" : "收藏到歌单"}
            </h3>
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

        {isQqTrack ? (
          !qqSessionValid ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-xs text-white/65">
                {qqUser?.isExpired
                  ? "QQ 音乐登录态已过期，请重新扫码后再收藏到歌单"
                  : "登录 QQ 音乐账号（支持手机 QQ / 微信扫码）后，即可将歌曲收藏到你的 QQ 歌单"}
              </p>
              <button
                onClick={() => {
                  openAddToPlaylist(null);
                  setPreferredLoginTab("qq");
                  setLoginModalOpen(true);
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-300"
              >
                <LogIn className="h-3.5 w-3.5" />
                {qqUser?.isExpired ? "重新扫码续签" : "扫码登录 QQ 音乐"}
              </button>
            </div>
          ) : !track.qqSongId ? (
            <div className="py-8 text-center text-xs text-white/55">
              该 QQ 曲目缺少数字歌曲 ID，暂无法写入在线歌单
            </div>
          ) : writableQqPlaylists.length === 0 ? (
            <div className="space-y-3 py-8 text-center">
              <p className="text-xs text-white/65">暂未检测到可写入的自建 QQ 音乐歌单</p>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (!track.qqSongId || busy) return;
                  setBusy(true);
                  const ok = await addTrackToQqPlaylist(201, track.qqSongId, "我喜欢", track.qqMid);
                  setBusy(false);
                  if (ok) openAddToPlaylist(null);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-50"
              >
                <Heart className="h-3.5 w-3.5 fill-current" />
                直接收藏到「我喜欢」
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {writableQqPlaylists.map((pl) => {
                  const targetDirId = pl.dirId ?? (pl.isLiked ? 201 : 0);
                  return (
                    <li
                      key={pl.id}
                      onClick={async () => {
                        if (!track.qqSongId || targetDirId <= 0 || busy) return;
                        setBusy(true);
                        const ok = await addTrackToQqPlaylist(
                          targetDirId,
                          track.qqSongId,
                          pl.title,
                          track.qqMid,
                        );
                        setBusy(false);
                        if (ok) openAddToPlaylist(null);
                      }}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-white/10"
                    >
                      <CoverArt
                        gradient={QQ_FALLBACK_GRAD}
                        coverUrl={pl.coverUrl}
                        title={pl.title}
                        size="xs"
                        className="h-10 w-10 shrink-0"
                        rounded="rounded-lg"
                      />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-white">
                          {pl.isLiked && (
                            <Heart className="h-3.5 w-3.5 shrink-0 fill-rose-400 text-rose-400" />
                          )}
                          <span className="truncate">{pl.title}</span>
                        </p>
                        <p className="text-xs text-white/45">{pl.trackCount} 首</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="text-center text-[11px] text-white/40">仅显示自建歌单与「我喜欢」</p>
            </div>
          )
        ) : !isNeteaseTrack ? (
          <div className="py-8 text-center text-xs text-white/55">
            本地音频文件暂不支持收藏到在线平台歌单
          </div>
        ) : !user ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="text-xs text-white/65">
              登录网易云音乐账号后，即可将歌曲收藏到你的自建歌单
            </p>
            <button
              onClick={() => {
                openAddToPlaylist(null);
                setPreferredLoginTab("netease");
                setLoginModalOpen(true);
              }}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-white/90"
            >
              <LogIn className="h-3.5 w-3.5" />
              扫码登录网易云
            </button>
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
                      <p className="truncate text-sm font-semibold text-white">{pl.title}</p>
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

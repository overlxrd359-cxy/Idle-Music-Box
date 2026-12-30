import { Disc3, Heart, ListEnd, ListPlus, ListStart, Play, Trash2, User } from "lucide-react";
import { useEffect } from "react";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { qqTrackToMusicTrack } from "@/lib/qqSession";
import { useAppStore } from "@/stores/useAppStore";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useQqStore } from "@/stores/useQqStore";
import { useToastStore } from "@/stores/useToastStore";

const FALLBACK_GRAD = "linear-gradient(145deg, #132238 0%, #1d4e68 55%, #0c1424 100%)";

export function TrackContextMenu() {
  const menu = useAppStore((s) => s.contextMenu);
  const openContextMenu = useAppStore((s) => s.openContextMenu);
  const navigate = useAppStore((s) => s.navigate);
  const openAddToPlaylist = useAppStore((s) => s.openAddToPlaylist);

  const likedIds = useNeteaseStore((s) => s.likedTrackIds);
  const toggleLike = useNeteaseStore((s) => s.toggleLikeNetease);
  const qqLikedMids = useQqStore((s) => s.likedSongMids);
  const toggleLikeQq = useQqStore((s) => s.toggleLikeQq);
  const removeTrackFromQqPlaylist = useQqStore((s) => s.removeTrackFromQqPlaylist);
  const showToast = useToastStore((s) => s.showToast);

  const {
    playNeteaseTracks,
    playNextNetease,
    enqueueNetease,
    playQqTracks,
    playNextQq,
    enqueueQq,
  } = useUnifiedPlayback();

  useEffect(() => {
    if (!menu) return;
    const close = () => openContextMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [menu, openContextMenu]);

  if (!menu) return null;

  // Keep menu cleanly inside viewport bounds
  const left = Math.min(menu.x, window.innerWidth - 224);
  const top = Math.min(menu.y, window.innerHeight - 310);

  if (menu.provider === "qq") {
    const { track, queue, index, removableFromPlaylist } = menu;
    const primarySinger = track.singers?.find((s) => Boolean(s.singerMid));
    const qqLiked = qqLikedMids.includes(track.songMid);

    return (
      <div
        className="glass-panel surface-enter fixed z-50 w-52 rounded-xl p-1.5 text-xs text-white/90 shadow-2xl"
        style={{ left, top }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-white/8 px-2.5 py-2">
          <p className="truncate font-semibold text-white">{track.title}</p>
          <p className="truncate text-[11px] text-white/45">{track.artist}</p>
        </div>

        <div className="mt-1 space-y-0.5">
          <button
            type="button"
            onClick={() => {
              if (queue && index !== undefined) {
                playQqTracks(queue, index);
              } else {
                playQqTracks([track], 0);
              }
              openContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/10"
          >
            <Play className="theme-accent-text h-3.5 w-3.5" />
            立即播放
          </button>

          <button
            type="button"
            onClick={() => {
              playNextQq(track);
              showToast(`已将《${track.title}》设为下一首播放`, "success");
              openContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/10"
          >
            <ListStart className="h-3.5 w-3.5 text-white/70" />
            下一首播放
          </button>

          <button
            onClick={() => {
              enqueueQq(track);
              showToast(`已将《${track.title}》加入队列末尾`, "success");
              openContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
          >
            <ListEnd className="h-3.5 w-3.5 text-white/70" />
            加入队尾
          </button>

          <button
            onClick={() => {
              void toggleLikeQq(
                { songId: track.songId, songMid: track.songMid, title: track.title },
                track,
              );
              openContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
          >
            <Heart
              className={`h-3.5 w-3.5 ${qqLiked ? "fill-rose-500 text-rose-500" : "text-white/70"}`}
            />
            {qqLiked ? "取消喜欢" : "添加到我喜欢"}
          </button>

          <button
            onClick={() => {
              openAddToPlaylist(qqTrackToMusicTrack(track));
              openContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
          >
            <ListPlus className="h-3.5 w-3.5 text-white/70" />
            收藏到 QQ 歌单
          </button>

          {removableFromPlaylist && track.songId > 0 && (
            <button
              onClick={() => {
                const { dirId, playlistTitle, onRemoved } = removableFromPlaylist;
                openContextMenu(null);
                void removeTrackFromQqPlaylist(
                  dirId,
                  track.songId,
                  playlistTitle,
                  track.songMid,
                  track.title,
                ).then((ok) => {
                  if (ok) onRemoved?.(track.songMid);
                });
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-rose-300 transition hover:bg-rose-500/15"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-400" />
              从当前歌单移出
            </button>
          )}

          {primarySinger && (
            <button
              onClick={() => {
                navigate({ name: "artist", qqSingerMid: primarySinger.singerMid });
                openContextMenu(null);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
            >
              <User className="h-3.5 w-3.5 text-white/70" />
              <span className="truncate">前往艺人：{primarySinger.name}</span>
            </button>
          )}

          {track.albumMid && (
            <button
              onClick={() => {
                navigate({ name: "album", qqAlbumMid: track.albumMid });
                openContextMenu(null);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
            >
              <Disc3 className="h-3.5 w-3.5 text-white/70" />
              前往专辑
            </button>
          )}
        </div>
      </div>
    );
  }

  const { track, queue, index, sourceId } = menu;
  const liked = likedIds.includes(track.id);
  const primaryArtist = track.artists?.[0];

  return (
    <div
      className="glass-panel surface-enter fixed z-50 w-52 rounded-xl p-1.5 text-xs text-white/90 shadow-2xl"
      style={{ left, top }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="border-b border-white/8 px-2.5 py-2">
        <p className="truncate font-semibold text-white">{track.title}</p>
        <p className="truncate text-[11px] text-white/45">{track.artist}</p>
      </div>

      <div className="mt-1 space-y-0.5">
        <button
          type="button"
          onClick={() => {
            if (queue && index !== undefined) {
              playNeteaseTracks(queue, index, sourceId ?? null);
            } else {
              playNeteaseTracks([track], 0, sourceId ?? null);
            }
            openContextMenu(null);
          }}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/10"
        >
          <Play className="theme-accent-text h-3.5 w-3.5" />
          立即播放
        </button>

        <button
          type="button"
          onClick={() => {
            playNextNetease(track, sourceId ?? null);
            showToast(`已将《${track.title}》设为下一首播放`, "success");
            openContextMenu(null);
          }}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/10"
        >
          <ListStart className="h-3.5 w-3.5 text-white/70" />
          下一首播放
        </button>

        <button
          onClick={() => {
            enqueueNetease(track, sourceId ?? null);
            showToast(`已将《${track.title}》加入队列末尾`, "success");
            openContextMenu(null);
          }}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
        >
          <ListEnd className="h-3.5 w-3.5 text-white/70" />
          加入队尾
        </button>

        <button
          onClick={() => {
            void toggleLike(track.id);
            openContextMenu(null);
          }}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
        >
          <Heart
            className={`h-3.5 w-3.5 ${liked ? "fill-rose-500 text-rose-500" : "text-white/70"}`}
          />
          {liked ? "取消喜欢" : "添加到我喜欢"}
        </button>

        <button
          onClick={() => {
            openAddToPlaylist({
              id: `ncm-${track.id}`,
              neteaseId: track.id,
              title: track.title,
              artist: track.artist,
              artists: track.artists,
              album: track.album,
              albumId: track.albumId,
              coverUrl: track.coverUrl,
              durationSecs: track.durationSecs,
              coverGradient: FALLBACK_GRAD,
              coverAccent: "#5eead4",
              palette: {
                primary: "#2dd4bf",
                secondary: "#38bdf8",
                accent: "#818cf8",
              },
              qualityTag: (track.qualityTag as "Hi-Res" | "SQ" | "HQ") || "HQ",
            });
            openContextMenu(null);
          }}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
        >
          <ListPlus className="h-3.5 w-3.5 text-white/70" />
          收藏到歌单
        </button>

        {primaryArtist && primaryArtist.id > 0 && (
          <button
            onClick={() => {
              navigate({ name: "artist", artistId: primaryArtist.id });
              openContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
          >
            <User className="h-3.5 w-3.5 text-white/70" />
            <span className="truncate">前往艺人：{primaryArtist.name}</span>
          </button>
        )}

        {track.albumId > 0 && (
          <button
            onClick={() => {
              navigate({ name: "album", albumId: track.albumId });
              openContextMenu(null);
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
          >
            <Disc3 className="h-3.5 w-3.5 text-white/70" />
            前往专辑
          </button>
        )}
      </div>
    </div>
  );
}

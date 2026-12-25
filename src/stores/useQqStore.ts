import { create } from "zustand";
import { parseAppError } from "@/lib/errors";
import { evaluateQqSessionHealth } from "@/lib/qqSession";
import {
  isTauriEnv,
  type LyricLineDto,
  type QqAlbumCardDto,
  type QqPlaylistDto,
  type QqToplistCardDto,
  type QqTrackDto,
  type QqUser,
  qqApi,
} from "@/lib/tauri";
import { useNeteaseStore } from "@/stores/useNeteaseStore";
import { useToastStore } from "@/stores/useToastStore";

export type QqAuthMethod = "qq" | "wechat";

export interface QqLikeTarget {
  songId: number;
  songMid: string;
  title?: string;
}

interface QqStore {
  user: QqUser | null;
  userPlaylists: QqPlaylistDto[];
  subscribedAlbums: QqAlbumCardDto[];
  likedTracks: QqTrackDto[];
  likedSongMids: string[];
  likePendingMids: Record<string, boolean>;
  playlistRemovePendingKeys: Record<string, boolean>;
  playlistFavPendingIds: Record<number, boolean>;
  albumFavPendingMids: Record<string, boolean>;
  dailyTracks: QqTrackDto[];
  dailyTitle: string;
  dailyCoverUrl: string;
  dailyLoading: boolean;
  featuredPlaylists: QqPlaylistDto[];
  toplists: QqToplistCardDto[];
  lyricsCache: Record<string, LyricLineDto[]>;
  loading: boolean;
  initialized: boolean;
  preferredLoginTab: "netease" | "qq";
  preferredAuthMethod: QqAuthMethod;
  lastNotifiedExpiryKey: string | null;

  setPreferredLoginTab: (tab: "netease" | "qq") => void;
  setPreferredAuthMethod: (method: QqAuthMethod) => void;
  notifySessionHealthIfNeeded: (nowMs?: number) => void;
  initQq: () => Promise<void>;
  refreshUserPlaylists: () => Promise<void>;
  loadFeaturedPlaylists: () => Promise<void>;
  loadToplists: () => Promise<void>;
  loadDailyTracks: (force?: boolean) => Promise<QqTrackDto[]>;
  toggleLikeQq: (target: QqLikeTarget, fullTrack?: QqTrackDto) => Promise<void>;
  addTrackToQqPlaylist: (
    dirId: number,
    songId: number,
    playlistTitle: string,
    songMid?: string,
  ) => Promise<boolean>;
  removeTrackFromQqPlaylist: (
    dirId: number,
    songId: number,
    playlistTitle: string,
    songMid?: string,
    trackTitle?: string,
  ) => Promise<boolean>;
  toggleFavQqPlaylist: (playlist: QqPlaylistDto) => Promise<boolean>;
  toggleFavQqAlbum: (album: QqAlbumCardDto) => Promise<boolean>;
  logout: () => Promise<void>;
  loadLyric: (songId: number, songMid: string, title: string) => Promise<LyricLineDto[]>;
}

export const useQqStore = create<QqStore>((set, get) => ({
  user: null,
  userPlaylists: [],
  subscribedAlbums: [],
  likedTracks: [],
  likedSongMids: [],
  likePendingMids: {},
  playlistRemovePendingKeys: {},
  playlistFavPendingIds: {},
  albumFavPendingMids: {},
  dailyTracks: [],
  dailyTitle: "",
  dailyCoverUrl: "",
  dailyLoading: false,
  featuredPlaylists: [],
  toplists: [],
  lyricsCache: {},
  loading: false,
  initialized: false,
  preferredLoginTab: "netease",
  preferredAuthMethod: "qq",
  lastNotifiedExpiryKey: null,

  setPreferredLoginTab: (preferredLoginTab) => set({ preferredLoginTab }),
  setPreferredAuthMethod: (preferredAuthMethod) => set({ preferredAuthMethod }),

  notifySessionHealthIfNeeded: (nowMs = Date.now()) => {
    const { user, lastNotifiedExpiryKey } = get();
    if (!user) return;
    const health = evaluateQqSessionHealth(user, nowMs);
    if (health.status !== "expired" && health.status !== "expiring_soon") return;
    const key = `${user.musicId}:${user.expiresAtMs ?? 0}:${health.status}`;
    if (lastNotifiedExpiryKey === key) return;
    set({ lastNotifiedExpiryKey: key });
    useToastStore
      .getState()
      .showToast(health.summary, health.status === "expired" ? "error" : "info", 4800);
  },

  initQq: async () => {
    if (!isTauriEnv()) {
      set({ initialized: true });
      return;
    }

    set({ loading: true });
    try {
      const account = await qqApi.getAccount();
      set((s) => ({
        user: account,
        preferredAuthMethod:
          account?.loginType === "wechat"
            ? "wechat"
            : account?.loginType === "qq"
              ? "qq"
              : s.preferredAuthMethod,
      }));

      if (account && !account.isExpired) {
        const [plResult, albumResult] = await Promise.allSettled([
          qqApi.getUserPlaylists(),
          qqApi.getSubscribedAlbums(),
        ]);

        if (plResult.status === "fulfilled") {
          const playlists = plResult.value;
          set({ userPlaylists: playlists });
          const liked = playlists.find((p) => p.isLiked) ?? playlists[0];
          if (liked) {
            try {
              const detail = await qqApi.getPlaylistDetail(liked.id);
              set({
                likedTracks: detail.tracks,
                likedSongMids: detail.tracks.map((t) => t.songMid),
              });
            } catch (err) {
              console.warn("Failed to preload QQ liked tracks:", parseAppError(err).message);
            }
          } else {
            set({ likedTracks: [], likedSongMids: [] });
          }
        } else {
          useToastStore
            .getState()
            .showToast(
              `QQ 音乐歌单加载失败：${parseAppError(plResult.reason).message}`,
              "error",
              3600,
            );
        }

        if (albumResult.status === "fulfilled") {
          set({ subscribedAlbums: albumResult.value });
        } else {
          console.warn(
            "Failed to load QQ subscribed albums:",
            parseAppError(albumResult.reason).message,
          );
        }

        get().notifySessionHealthIfNeeded();
      } else {
        set({
          userPlaylists: [],
          subscribedAlbums: [],
          likedTracks: [],
          likedSongMids: [],
          dailyTracks: [],
          dailyTitle: "",
          dailyCoverUrl: "",
        });
        if (account?.isExpired) {
          get().notifySessionHealthIfNeeded();
        }
      }
    } catch (err) {
      useToastStore
        .getState()
        .showToast(`QQ 音乐账号初始化失败：${parseAppError(err).message}`, "error", 3600);
    } finally {
      set({ loading: false, initialized: true });
    }
  },

  refreshUserPlaylists: async () => {
    const user = get().user;
    if (!isTauriEnv() || !user || user.isExpired) return;
    try {
      const playlists = await qqApi.getUserPlaylists();
      set({ userPlaylists: playlists });
    } catch (err) {
      useToastStore
        .getState()
        .showToast(`刷新 QQ 音乐歌单失败：${parseAppError(err).message}`, "error", 3600);
    }
  },

  loadFeaturedPlaylists: async () => {
    if (!isTauriEnv() || get().featuredPlaylists.length > 0) return;
    try {
      const playlists = await qqApi.getFeaturedPlaylists(10);
      set({ featuredPlaylists: playlists });
    } catch (err) {
      useToastStore
        .getState()
        .showToast(`QQ 音乐精选歌单加载失败：${parseAppError(err).message}`, "error", 3600);
    }
  },

  loadToplists: async () => {
    if (!isTauriEnv() || get().toplists.length > 0) return;
    try {
      const toplists = await qqApi.getToplists();
      set({ toplists });
    } catch (err) {
      console.warn("Failed to load QQ official toplists:", parseAppError(err).message);
    }
  },

  loadDailyTracks: async (force = false) => {
    const { user, dailyTracks, dailyLoading } = get();
    if (!force && dailyTracks.length > 0) return dailyTracks;
    if (dailyLoading) return dailyTracks;
    if (!isTauriEnv() || !user || evaluateQqSessionHealth(user).status === "expired") {
      return [];
    }

    set({ dailyLoading: true });
    try {
      const detail = await qqApi.getDailyTracks();
      set({
        dailyTracks: detail.tracks,
        dailyTitle: detail.playlist.title || "每日 30 首",
        dailyCoverUrl: detail.playlist.coverUrl || detail.tracks[0]?.coverUrl || "",
      });
      return detail.tracks;
    } catch (err) {
      const parsed = parseAppError(err);
      if (parsed.kind === "authExpired") {
        set((s) => ({
          user: s.user ? { ...s.user, isExpired: true } : null,
          preferredLoginTab: "qq",
        }));
      }
      useToastStore.getState().showToast(`QQ 每日 30 首加载失败：${parsed.message}`, "error", 3600);
      return [];
    } finally {
      set({ dailyLoading: false });
    }
  },

  toggleLikeQq: async (target, fullTrack) => {
    const { user, likedSongMids, likedTracks, likePendingMids } = get();
    const health = evaluateQqSessionHealth(user);
    if (!user || health.status === "expired") {
      set({ preferredLoginTab: "qq" });
      useNeteaseStore.getState().setLoginModalOpen(true);
      useToastStore
        .getState()
        .showToast(
          user ? "QQ 音乐登录态已过期，请重新扫码后再收藏" : "请先扫码登录 QQ 音乐后再红心收藏",
          "info",
          3200,
        );
      return;
    }
    if (!target.songMid || target.songId <= 0) {
      useToastStore
        .getState()
        .showToast("该曲目缺少 QQ 数字 ID，暂无法云端红心收藏", "error", 3200);
      return;
    }
    if (likePendingMids[target.songMid]) {
      return;
    }

    const wasLiked = likedSongMids.includes(target.songMid);
    const wantLike = !wasLiked;

    // 0ms optimistic update with strict per-track concurrency guard
    const nextMids = wantLike
      ? [target.songMid, ...likedSongMids.filter((m) => m !== target.songMid)]
      : likedSongMids.filter((m) => m !== target.songMid);
    const nextTracks = wantLike
      ? fullTrack
        ? [fullTrack, ...likedTracks.filter((t) => t.songMid !== target.songMid)]
        : likedTracks
      : likedTracks.filter((t) => t.songMid !== target.songMid);

    set((s) => ({
      likedSongMids: nextMids,
      likedTracks: nextTracks,
      likePendingMids: { ...s.likePendingMids, [target.songMid]: true },
    }));

    if (!isTauriEnv()) {
      set((s) => {
        const nextPending = { ...s.likePendingMids };
        delete nextPending[target.songMid];
        return { likePendingMids: nextPending };
      });
      return;
    }

    try {
      await qqApi.likeTrack(target.songId, wantLike);
      set((s) => ({
        userPlaylists: s.userPlaylists.map((pl) =>
          pl.isLiked ? { ...pl, trackCount: Math.max(0, pl.trackCount + (wantLike ? 1 : -1)) } : pl,
        ),
      }));
      useToastStore
        .getState()
        .showToast(
          wantLike ? "已添加到 QQ 音乐「我喜欢」" : "已从 QQ 音乐「我喜欢」移除",
          "success",
          2400,
        );
    } catch (err) {
      const parsed = parseAppError(err);
      // Roll back optimistic state on any write failure (never retry write ops automatically)
      set({ likedSongMids, likedTracks });
      if (parsed.kind === "authExpired") {
        set((s) => ({
          user: s.user ? { ...s.user, isExpired: true } : null,
          preferredLoginTab: "qq",
        }));
      }
      useToastStore.getState().showToast(parsed.message, "error", 3800);
    } finally {
      set((s) => {
        const nextPending = { ...s.likePendingMids };
        delete nextPending[target.songMid];
        return { likePendingMids: nextPending };
      });
    }
  },

  addTrackToQqPlaylist: async (dirId, songId, playlistTitle, songMid) => {
    const user = get().user;
    if (!user || evaluateQqSessionHealth(user).status === "expired") {
      set({ preferredLoginTab: "qq" });
      useNeteaseStore.getState().setLoginModalOpen(true);
      useToastStore.getState().showToast("请先登录 QQ 音乐后再收藏到歌单", "info", 3200);
      return false;
    }
    if (!isTauriEnv()) return false;
    try {
      await qqApi.playlistAddTrack(dirId, songId);
      if (dirId === 201 && songMid) {
        set((s) => ({
          likedSongMids: s.likedSongMids.includes(songMid)
            ? s.likedSongMids
            : [songMid, ...s.likedSongMids],
        }));
      }
      void get().refreshUserPlaylists();
      useToastStore.getState().showToast(`已收藏到 QQ 歌单「${playlistTitle}」`, "success", 2600);
      return true;
    } catch (err) {
      const parsed = parseAppError(err);
      if (parsed.kind === "authExpired") {
        set((s) => ({
          user: s.user ? { ...s.user, isExpired: true } : null,
          preferredLoginTab: "qq",
        }));
      }
      useToastStore.getState().showToast(parsed.message, "error", 3800);
      return false;
    }
  },

  removeTrackFromQqPlaylist: async (dirId, songId, playlistTitle, songMid, trackTitle) => {
    const { user, playlistRemovePendingKeys } = get();
    if (!user || evaluateQqSessionHealth(user).status === "expired") {
      set({ preferredLoginTab: "qq" });
      useNeteaseStore.getState().setLoginModalOpen(true);
      useToastStore.getState().showToast("请先登录 QQ 音乐后再管理自建歌单", "info", 3200);
      return false;
    }
    if (dirId <= 0 || songId <= 0) {
      useToastStore.getState().showToast("该歌单或曲目缺少有效标识，暂无法移出", "error", 3200);
      return false;
    }

    const pendingKey = `${dirId}:${songId}`;
    if (playlistRemovePendingKeys[pendingKey]) {
      return false;
    }
    if (!isTauriEnv()) return false;

    set((s) => ({
      playlistRemovePendingKeys: { ...s.playlistRemovePendingKeys, [pendingKey]: true },
    }));

    try {
      await qqApi.playlistRemoveTrack(dirId, songId);
      set((s) => ({
        likedSongMids:
          dirId === 201 && songMid ? s.likedSongMids.filter((m) => m !== songMid) : s.likedSongMids,
        likedTracks:
          dirId === 201 && songMid
            ? s.likedTracks.filter((t) => t.songMid !== songMid)
            : s.likedTracks,
        userPlaylists: s.userPlaylists.map((pl) =>
          pl.dirId === dirId || (dirId === 201 && pl.isLiked)
            ? { ...pl, trackCount: Math.max(0, pl.trackCount - 1) }
            : pl,
        ),
      }));
      void get().refreshUserPlaylists();
      const label = trackTitle ? `《${trackTitle}》` : "该曲目";
      useToastStore
        .getState()
        .showToast(`已从 QQ 歌单「${playlistTitle}」移出${label}`, "success", 2600);
      return true;
    } catch (err) {
      const parsed = parseAppError(err);
      if (parsed.kind === "authExpired") {
        set((s) => ({
          user: s.user ? { ...s.user, isExpired: true } : null,
          preferredLoginTab: "qq",
        }));
      }
      useToastStore.getState().showToast(parsed.message, "error", 3800);
      return false;
    } finally {
      set((s) => {
        const nextPending = { ...s.playlistRemovePendingKeys };
        delete nextPending[pendingKey];
        return { playlistRemovePendingKeys: nextPending };
      });
    }
  },

  toggleFavQqPlaylist: async (playlist) => {
    const { user, userPlaylists, playlistFavPendingIds } = get();
    if (!user || evaluateQqSessionHealth(user).status === "expired") {
      set({ preferredLoginTab: "qq" });
      useNeteaseStore.getState().setLoginModalOpen(true);
      useToastStore.getState().showToast("请先登录 QQ 音乐后再收藏歌单", "info", 3200);
      return false;
    }
    if (playlist.id <= 0) return false;
    const ownCreated = userPlaylists.some((p) => p.id === playlist.id && p.isUserCreated);
    if (ownCreated) {
      useToastStore
        .getState()
        .showToast("该歌单是你本人创建的 QQ 歌单，无需重复收藏", "info", 2600);
      return false;
    }
    if (playlistFavPendingIds[playlist.id]) return false;

    const wasFav = userPlaylists.some((p) => p.id === playlist.id && !p.isUserCreated);
    const wantFav = !wasFav;
    const prevPlaylists = userPlaylists;
    const nextPlaylists = wantFav
      ? [...userPlaylists, { ...playlist, isUserCreated: false, isLiked: false }]
      : userPlaylists.filter((p) => !(p.id === playlist.id && !p.isUserCreated));

    set((s) => ({
      userPlaylists: nextPlaylists,
      playlistFavPendingIds: { ...s.playlistFavPendingIds, [playlist.id]: true },
    }));

    if (!isTauriEnv()) {
      set((s) => {
        const nextPending = { ...s.playlistFavPendingIds };
        delete nextPending[playlist.id];
        return { playlistFavPendingIds: nextPending };
      });
      return true;
    }

    try {
      await qqApi.favPlaylist(playlist.id, wantFav);
      void get().refreshUserPlaylists();
      useToastStore
        .getState()
        .showToast(
          wantFav
            ? `已收藏 QQ 歌单「${playlist.title}」`
            : `已取消收藏 QQ 歌单「${playlist.title}」`,
          "success",
          2600,
        );
      return true;
    } catch (err) {
      const parsed = parseAppError(err);
      set({ userPlaylists: prevPlaylists });
      if (parsed.kind === "authExpired") {
        set((s) => ({
          user: s.user ? { ...s.user, isExpired: true } : null,
          preferredLoginTab: "qq",
        }));
      }
      useToastStore.getState().showToast(parsed.message, "error", 3800);
      return false;
    } finally {
      set((s) => {
        const nextPending = { ...s.playlistFavPendingIds };
        delete nextPending[playlist.id];
        return { playlistFavPendingIds: nextPending };
      });
    }
  },

  toggleFavQqAlbum: async (album) => {
    const { user, subscribedAlbums, albumFavPendingMids } = get();
    if (!user || evaluateQqSessionHealth(user).status === "expired") {
      set({ preferredLoginTab: "qq" });
      useNeteaseStore.getState().setLoginModalOpen(true);
      useToastStore.getState().showToast("请先登录 QQ 音乐后再收藏专辑", "info", 3200);
      return false;
    }
    const mid = album.albumMid.trim();
    if (!mid || albumFavPendingMids[mid]) return false;

    const wasFav = subscribedAlbums.some((a) => a.albumMid === mid);
    const wantFav = !wasFav;
    const prevAlbums = subscribedAlbums;
    const nextAlbums = wantFav
      ? [album, ...subscribedAlbums.filter((a) => a.albumMid !== mid)]
      : subscribedAlbums.filter((a) => a.albumMid !== mid);

    set((s) => ({
      subscribedAlbums: nextAlbums,
      albumFavPendingMids: { ...s.albumFavPendingMids, [mid]: true },
    }));

    if (!isTauriEnv()) {
      set((s) => {
        const nextPending = { ...s.albumFavPendingMids };
        delete nextPending[mid];
        return { albumFavPendingMids: nextPending };
      });
      return true;
    }

    try {
      await qqApi.favAlbum(mid, wantFav);
      useToastStore
        .getState()
        .showToast(
          wantFav ? `已收藏 QQ 专辑《${album.name}》` : `已取消收藏 QQ 专辑《${album.name}》`,
          "success",
          2600,
        );
      return true;
    } catch (err) {
      const parsed = parseAppError(err);
      set({ subscribedAlbums: prevAlbums });
      if (parsed.kind === "authExpired") {
        set((s) => ({
          user: s.user ? { ...s.user, isExpired: true } : null,
          preferredLoginTab: "qq",
        }));
      }
      useToastStore.getState().showToast(parsed.message, "error", 3800);
      return false;
    } finally {
      set((s) => {
        const nextPending = { ...s.albumFavPendingMids };
        delete nextPending[mid];
        return { albumFavPendingMids: nextPending };
      });
    }
  },

  logout: async () => {
    if (isTauriEnv()) {
      await qqApi.logout();
    }
    set({
      user: null,
      userPlaylists: [],
      subscribedAlbums: [],
      likedTracks: [],
      likedSongMids: [],
      likePendingMids: {},
      playlistRemovePendingKeys: {},
      playlistFavPendingIds: {},
      albumFavPendingMids: {},
      dailyTracks: [],
      dailyTitle: "",
      dailyCoverUrl: "",
      dailyLoading: false,
      lastNotifiedExpiryKey: null,
    });
  },

  loadLyric: async (songId, songMid, title) => {
    const cached = get().lyricsCache[songMid];
    if (cached) return cached;
    if (!isTauriEnv()) return [];
    try {
      const lines = await qqApi.getLyric(songId, songMid, title);
      if (lines.length > 0) {
        set((s) => ({
          lyricsCache: { ...s.lyricsCache, [songMid]: lines },
        }));
      }
      return lines;
    } catch (err) {
      console.warn(`Failed to load QQ lyric for ${songMid}:`, parseAppError(err).message);
      return [];
    }
  },
}));

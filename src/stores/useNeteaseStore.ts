import { create } from "zustand";
import {
  isTauriEnv,
  neteaseApi,
  type LyricLineDto,
  type NeteaseAlbumCardDto,
  type NeteasePlaylistDto,
  type NeteaseTrackDto,
  type NeteaseUser,
} from "@/lib/tauri";
import { parseAppError } from "@/lib/errors";
import { useToastStore } from "@/stores/useToastStore";

interface NeteaseStore {
  user: NeteaseUser | null;
  loading: boolean;
  isLoginModalOpen: boolean;
  setLoginModalOpen: (open: boolean) => void;

  dailyTracks: NeteaseTrackDto[];
  personalFm: NeteaseTrackDto[];
  recommendPlaylists: NeteasePlaylistDto[];
  userPlaylists: NeteasePlaylistDto[];
  subscribedAlbums: NeteaseAlbumCardDto[];
  likedTrackIds: number[];
  weekRecords: NeteaseTrackDto[];
  lyricsCache: Record<number, LyricLineDto[]>;

  initNetease: () => Promise<void>;
  refreshUserLibrary: (uid: number) => Promise<void>;
  refreshPersonalFm: () => Promise<void>;
  toggleLikeNetease: (trackId: number) => Promise<void>;
  loadLyric: (trackId: number) => Promise<LyricLineDto[]>;
  logout: () => Promise<void>;
}

export const useNeteaseStore = create<NeteaseStore>((set, get) => ({
  user: null,
  loading: false,
  isLoginModalOpen: false,
  setLoginModalOpen: (isLoginModalOpen) => set({ isLoginModalOpen }),

  dailyTracks: [],
  personalFm: [],
  recommendPlaylists: [],
  userPlaylists: [],
  subscribedAlbums: [],
  likedTrackIds: [],
  weekRecords: [],
  lyricsCache: {},

  initNetease: async () => {
    if (!isTauriEnv()) return;
    set({ loading: true });
    try {
      // Public recommendations work even before login
      const recPromise = neteaseApi.getRecommendPlaylists(15).catch(() => []);
      const accPromise = neteaseApi.getAccount().catch(() => null);
      const [rec, user] = await Promise.all([recPromise, accPromise]);

      set({ recommendPlaylists: rec, user });

      if (user) {
        await get().refreshUserLibrary(user.userId);
      }
    } finally {
      set({ loading: false });
    }
  },

  refreshUserLibrary: async (uid: number) => {
    if (!isTauriEnv()) return;
    const [daily, fm, pls, albums, liked, records] = await Promise.all([
      neteaseApi.getDailyTracks().catch(() => []),
      neteaseApi.getPersonalFm().catch(() => []),
      neteaseApi.getUserPlaylists(uid).catch(() => []),
      neteaseApi.getSubscribedAlbums().catch(() => []),
      neteaseApi.getLikedIds(uid).catch(() => []),
      neteaseApi.getUserRecord(uid, true).catch(() => []),
    ]);

    set({
      dailyTracks: daily,
      personalFm: fm,
      userPlaylists: pls,
      subscribedAlbums: albums,
      likedTrackIds: liked,
      weekRecords: records,
    });
  },

  refreshPersonalFm: async () => {
    if (!isTauriEnv()) return;
    const fm = await neteaseApi.getPersonalFm().catch(() => []);
    if (fm.length > 0) set({ personalFm: fm });
  },

  toggleLikeNetease: async (trackId: number) => {
    if (!isTauriEnv()) return;
    const isLiked = get().likedTrackIds.includes(trackId);
    // Optimistic update
    set((s) => ({
      likedTrackIds: isLiked
        ? s.likedTrackIds.filter((id) => id !== trackId)
        : [trackId, ...s.likedTrackIds],
    }));
    try {
      const ok = await neteaseApi.likeTrack(trackId, !isLiked);
      if (!ok) throw new Error("收藏操作未生效");
    } catch (err) {
      // Rollback on failure and notify user
      const parsed = parseAppError(err);
      useToastStore.getState().showToast(parsed.message, "error", 3200);
      set((s) => ({
        likedTrackIds: isLiked
          ? [trackId, ...s.likedTrackIds]
          : s.likedTrackIds.filter((id) => id !== trackId),
      }));
    }
  },

  loadLyric: async (trackId: number) => {
    const cached = get().lyricsCache[trackId];
    if (cached) return cached;
    if (!isTauriEnv()) return [];
    const lines = await neteaseApi.getLyric(trackId).catch(() => []);
    set((s) => ({
      lyricsCache: { ...s.lyricsCache, [trackId]: lines },
    }));
    return lines;
  },

  logout: async () => {
    if (!isTauriEnv()) return;
    await neteaseApi.logout();
    set({
      user: null,
      dailyTracks: [],
      personalFm: [],
      userPlaylists: [],
      likedTrackIds: [],
      weekRecords: [],
    });
  },
}));

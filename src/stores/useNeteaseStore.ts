import { create } from "zustand";
import { parseAppError } from "@/lib/errors";
import {
  isTauriEnv,
  type LyricLineDto,
  type NeteaseAlbumCardDto,
  type NeteasePlaylistDto,
  type NeteaseTrackDto,
  type NeteaseUser,
  neteaseApi,
} from "@/lib/tauri";
import { useToastStore } from "@/stores/useToastStore";

interface NeteaseStore {
  user: NeteaseUser | null;
  loading: boolean;
  lastError: string | null;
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
  lastError: null,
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
    set({ loading: true, lastError: null });
    try {
      // Public recommendations work even before login
      const [recRes, accRes] = await Promise.allSettled([
        neteaseApi.getRecommendPlaylists(15),
        neteaseApi.getAccount(),
      ]);

      let authExpiredShown = false;
      let firstError: string | null = null;

      if (recRes.status === "fulfilled") {
        set({ recommendPlaylists: recRes.value });
      } else {
        const parsed = parseAppError(recRes.reason);
        firstError = `推荐歌单加载失败：${parsed.message}`;
        if (parsed.kind === "authExpired") {
          authExpiredShown = true;
          useToastStore.getState().showToast(parsed.message, "error", 4500);
        }
      }

      if (accRes.status === "fulfilled") {
        const user = accRes.value;
        set({ user });
        if (user) {
          await get().refreshUserLibrary(user.userId);
        }
      } else {
        const parsed = parseAppError(accRes.reason);
        if (parsed.kind === "authExpired") {
          set({ user: null, lastError: parsed.message });
          if (!authExpiredShown) {
            authExpiredShown = true;
            useToastStore.getState().showToast(parsed.message, "error", 4500);
          }
        } else {
          const msg = `网易云账号状态同步失败：${parsed.message}`;
          firstError ??= msg;
        }
      }

      if (firstError && !authExpiredShown) {
        set({ lastError: firstError });
        useToastStore.getState().showToast(firstError, "error", 4000);
      }
    } finally {
      set({ loading: false });
    }
  },

  refreshUserLibrary: async (uid: number) => {
    if (!isTauriEnv()) return;
    const results = await Promise.allSettled([
      neteaseApi.getDailyTracks(),
      neteaseApi.getPersonalFm(),
      neteaseApi.getUserPlaylists(uid),
      neteaseApi.getSubscribedAlbums(),
      neteaseApi.getLikedIds(uid),
      neteaseApi.getUserRecord(uid, true),
    ]);

    const [dailyRes, fmRes, plsRes, albumsRes, likedRes, recordsRes] = results;
    const nextPatch: Partial<NeteaseStore> = {};
    if (dailyRes.status === "fulfilled") nextPatch.dailyTracks = dailyRes.value;
    if (fmRes.status === "fulfilled") nextPatch.personalFm = fmRes.value;
    if (plsRes.status === "fulfilled") nextPatch.userPlaylists = plsRes.value;
    if (albumsRes.status === "fulfilled") nextPatch.subscribedAlbums = albumsRes.value;
    if (likedRes.status === "fulfilled") nextPatch.likedTrackIds = likedRes.value;
    if (recordsRes.status === "fulfilled") nextPatch.weekRecords = recordsRes.value;

    const failures = results
      .filter((r): r is PromiseRejectedResult => r.status === "rejected")
      .map((r) => parseAppError(r.reason));

    const authFailure = failures.find((f) => f.kind === "authExpired");
    if (authFailure) {
      set({
        ...nextPatch,
        user: null,
        lastError: authFailure.message,
      });
      useToastStore.getState().showToast(authFailure.message, "error", 4500);
      return;
    }

    if (failures.length > 0) {
      const summary = `部分网易云数据加载失败（${failures.length}/${results.length}）：${failures[0].message}`;
      set({ ...nextPatch, lastError: summary });
      useToastStore.getState().showToast(summary, "error", 4000);
      return;
    }

    set({ ...nextPatch, lastError: null });
  },

  refreshPersonalFm: async () => {
    if (!isTauriEnv()) return;
    try {
      const fm = await neteaseApi.getPersonalFm();
      if (fm.length > 0) {
        set({ personalFm: fm, lastError: null });
      }
    } catch (err) {
      const parsed = parseAppError(err);
      if (parsed.kind === "authExpired") {
        set({ user: null, lastError: parsed.message });
      } else {
        set({ lastError: parsed.message });
      }
      useToastStore.getState().showToast(parsed.message, "error", 3800);
    }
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
    try {
      const lines = await neteaseApi.getLyric(trackId);
      set((s) => ({
        lyricsCache: { ...s.lyricsCache, [trackId]: lines },
      }));
      return lines;
    } catch (err) {
      // Never write a failed fetch into lyricsCache, so subsequent opens can retry cleanly.
      const parsed = parseAppError(err);
      console.warn(`Failed to load lyric for track ${trackId}: ${parsed.message}`);
      return [];
    }
  },

  logout: async () => {
    if (!isTauriEnv()) return;
    await neteaseApi.logout();
    set({
      user: null,
      lastError: null,
      dailyTracks: [],
      personalFm: [],
      userPlaylists: [],
      likedTrackIds: [],
      weekRecords: [],
    });
  },
}));

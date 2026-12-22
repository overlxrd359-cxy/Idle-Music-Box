import { create } from "zustand";
import { parseAppError } from "@/lib/errors";
import {
  isTauriEnv,
  type LyricLineDto,
  type QqAlbumCardDto,
  type QqPlaylistDto,
  type QqTrackDto,
  type QqUser,
  qqApi,
} from "@/lib/tauri";
import { useToastStore } from "@/stores/useToastStore";

interface QqStore {
  user: QqUser | null;
  userPlaylists: QqPlaylistDto[];
  subscribedAlbums: QqAlbumCardDto[];
  likedTracks: QqTrackDto[];
  featuredPlaylists: QqPlaylistDto[];
  lyricsCache: Record<string, LyricLineDto[]>;
  loading: boolean;
  initialized: boolean;
  preferredLoginTab: "netease" | "qq";

  setPreferredLoginTab: (tab: "netease" | "qq") => void;
  initQq: () => Promise<void>;
  refreshUserPlaylists: () => Promise<void>;
  loadFeaturedPlaylists: () => Promise<void>;
  logout: () => Promise<void>;
  loadLyric: (songId: number, songMid: string, title: string) => Promise<LyricLineDto[]>;
}

export const useQqStore = create<QqStore>((set, get) => ({
  user: null,
  userPlaylists: [],
  subscribedAlbums: [],
  likedTracks: [],
  featuredPlaylists: [],
  lyricsCache: {},
  loading: false,
  initialized: false,
  preferredLoginTab: "netease",

  setPreferredLoginTab: (preferredLoginTab) => set({ preferredLoginTab }),

  initQq: async () => {
    if (!isTauriEnv()) {
      set({ initialized: true });
      return;
    }

    set({ loading: true });
    try {
      const account = await qqApi.getAccount();
      set({ user: account });

      if (account) {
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
              set({ likedTracks: detail.tracks });
            } catch (err) {
              console.warn("Failed to preload QQ liked tracks:", parseAppError(err).message);
            }
          } else {
            set({ likedTracks: [] });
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
      } else {
        set({ userPlaylists: [], subscribedAlbums: [], likedTracks: [] });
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
    if (!isTauriEnv() || !get().user) return;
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

  logout: async () => {
    if (isTauriEnv()) {
      await qqApi.logout();
    }
    set({
      user: null,
      userPlaylists: [],
      subscribedAlbums: [],
      likedTracks: [],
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

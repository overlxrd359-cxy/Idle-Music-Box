import { create } from "zustand";
import { musicService } from "@/services/musicService";
import type {
  AppRoute,
  AuroraPalette,
  MusicTrack,
  Playlist,
  VisualMode,
} from "@/types/music";

import type { NeteaseTrackDto } from "@/lib/tauri";

export interface TrackContextMenuState {
  x: number;
  y: number;
  track: NeteaseTrackDto;
  queue?: NeteaseTrackDto[];
  index?: number;
  sourceId?: number | null;
}

const DEFAULT_AURORA: AuroraPalette = {
  primary: "#6366f1",
  secondary: "#38bdf8",
  accent: "#a855f7",
};

interface AppStore {
  // Navigation history (YesPlayMusic-style back/forward)
  history: AppRoute[];
  historyIndex: number;
  currentRoute: () => AppRoute;
  navigate: (route: AppRoute) => void;
  goBack: () => void;
  goForward: () => void;
  canGoBack: () => boolean;
  canGoForward: () => boolean;

  // Visual & performance controls
  visualMode: VisualMode;
  setVisualMode: (mode: VisualMode) => void;
  cycleVisualMode: () => void;
  auroraAudioReactive: boolean;
  setAuroraAudioReactive: (enabled: boolean) => void;
  isWindowFocused: boolean;
  setWindowFocused: (focused: boolean) => void;
  activeAurora: AuroraPalette;
  setActiveAurora: (palette: AuroraPalette) => void;

  // Modals & Drawers
  isLyricsOpen: boolean;
  setLyricsOpen: (open: boolean) => void;
  isQueueOpen: boolean;
  setQueueOpen: (open: boolean) => void;
  isSettingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  contextMenu: TrackContextMenuState | null;
  openContextMenu: (menu: TrackContextMenuState | null) => void;
  addToPlaylistTrack: MusicTrack | null;
  openAddToPlaylist: (track: MusicTrack | null) => void;

  // Catalog & user favorites (Phase 2 mock + seamlessly replaced by NetEase in Phase 3)
  tracks: MusicTrack[];
  playlists: Playlist[];
  likedIds: string[];
  toggleLikeTrack: (trackId: string) => void;
  createPlaylist: (title: string, initialTrackId?: string) => void;
  addTrackToPlaylist: (playlistId: string, trackId: string) => void;
  getTrackById: (id: string) => MusicTrack | undefined;

  // Demo playback fallback (when playing curated Phase 2 mock tracks without local files)
  demoTrackId: string | null;
  demoIsPlaying: boolean;
  demoPositionSecs: number;
  demoQueueIds: string[];
  playDemoTrack: (trackId: string, queueIds?: string[]) => void;
  toggleDemoPlay: () => void;
  seekDemo: (secs: number) => void;
  nextDemoTrack: () => void;
  prevDemoTrack: () => void;
  tickDemo: (deltaSecs: number) => void;
  clearDemoActive: () => void;
}

const VISUAL_ORDER: VisualMode[] = ["full", "balanced", "lite"];

export const useAppStore = create<AppStore>((set, get) => ({
  history: [{ name: "home" }],
  historyIndex: 0,
  currentRoute: () => {
    const { history, historyIndex } = get();
    return history[historyIndex] ?? { name: "home" };
  },
  navigate: (route) =>
    set((s) => {
      const nextHistory = s.history.slice(0, s.historyIndex + 1);
      nextHistory.push(route);
      return { history: nextHistory, historyIndex: nextHistory.length - 1 };
    }),
  goBack: () =>
    set((s) => ({
      historyIndex: Math.max(0, s.historyIndex - 1),
    })),
  goForward: () =>
    set((s) => ({
      historyIndex: Math.min(s.history.length - 1, s.historyIndex + 1),
    })),
  canGoBack: () => get().historyIndex > 0,
  canGoForward: () => get().historyIndex < get().history.length - 1,

  visualMode: "full",
  setVisualMode: (visualMode) => set({ visualMode }),
  cycleVisualMode: () => {
    const cur = get().visualMode;
    const next = VISUAL_ORDER[(VISUAL_ORDER.indexOf(cur) + 1) % VISUAL_ORDER.length];
    set({ visualMode: next });
  },
  auroraAudioReactive: false,
  setAuroraAudioReactive: (auroraAudioReactive) => set({ auroraAudioReactive }),
  isWindowFocused: true,
  setWindowFocused: (isWindowFocused) => set({ isWindowFocused }),
  activeAurora: DEFAULT_AURORA,
  setActiveAurora: (activeAurora) => set({ activeAurora }),

  isLyricsOpen: false,
  setLyricsOpen: (isLyricsOpen) => set({ isLyricsOpen }),
  isQueueOpen: false,
  setQueueOpen: (isQueueOpen) => set({ isQueueOpen }),
  isSettingsOpen: false,
  setSettingsOpen: (isSettingsOpen) => set({ isSettingsOpen }),
  contextMenu: null,
  openContextMenu: (contextMenu) => set({ contextMenu }),
  addToPlaylistTrack: null,
  openAddToPlaylist: (addToPlaylistTrack) => set({ addToPlaylistTrack }),

  tracks: musicService.getInitialTracks(),
  playlists: musicService.getInitialPlaylists(),
  likedIds: ["tr-obsidian-01", "tr-aurora-02", "tr-neon-04", "tr-rain-05"],

  toggleLikeTrack: (trackId) =>
    set((s) => ({
      likedIds: s.likedIds.includes(trackId)
        ? s.likedIds.filter((id) => id !== trackId)
        : [trackId, ...s.likedIds],
    })),

  createPlaylist: (title, initialTrackId) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const newPl: Playlist = {
      id: `pl-user-${Date.now()}`,
      title: trimmed,
      subtitle: "我的自建收藏歌单",
      creator: "我",
      category: "自建",
      playCount: "刚刚创建",
      coverGradient: "linear-gradient(135deg, #1e1b4b 0%, #7c3aed 55%, #38bdf8 100%)",
      palette: { primary: "#8b5cf6", secondary: "#38bdf8", accent: "#ec4899" },
      trackIds: initialTrackId ? [initialTrackId] : [],
      isUserCreated: true,
    };
    set((s) => ({ playlists: [newPl, ...s.playlists] }));
  },

  addTrackToPlaylist: (playlistId, trackId) =>
    set((s) => ({
      playlists: s.playlists.map((pl) =>
        pl.id === playlistId && !pl.trackIds.includes(trackId)
          ? { ...pl, trackIds: [...pl.trackIds, trackId] }
          : pl,
      ),
    })),

  getTrackById: (id) => get().tracks.find((t) => t.id === id),

  demoTrackId: "tr-obsidian-01",
  demoIsPlaying: false,
  demoPositionSecs: 24,
  demoQueueIds: musicService.getInitialTracks().map((t) => t.id),

  playDemoTrack: (trackId, queueIds) => {
    const track = get().tracks.find((t) => t.id === trackId);
    set((s) => ({
      demoTrackId: trackId,
      demoIsPlaying: true,
      demoPositionSecs: 0,
      demoQueueIds: queueIds && queueIds.length > 0 ? queueIds : s.demoQueueIds,
      activeAurora: track ? track.palette : s.activeAurora,
    }));
  },

  toggleDemoPlay: () => set((s) => ({ demoIsPlaying: !s.demoIsPlaying })),

  seekDemo: (secs) =>
    set((s) => {
      const track = s.tracks.find((t) => t.id === s.demoTrackId);
      const max = track ? track.durationSecs : 240;
      return { demoPositionSecs: Math.max(0, Math.min(secs, max)) };
    }),

  nextDemoTrack: () => {
    const { demoQueueIds, demoTrackId, tracks } = get();
    if (demoQueueIds.length === 0) return;
    const idx = demoTrackId ? demoQueueIds.indexOf(demoTrackId) : -1;
    const nextId = demoQueueIds[(idx + 1) % demoQueueIds.length];
    const nextTrack = tracks.find((t) => t.id === nextId);
    set((s) => ({
      demoTrackId: nextId,
      demoPositionSecs: 0,
      demoIsPlaying: true,
      activeAurora: nextTrack ? nextTrack.palette : s.activeAurora,
    }));
  },

  prevDemoTrack: () => {
    const { demoQueueIds, demoTrackId, demoPositionSecs, tracks } = get();
    if (demoPositionSecs > 3) {
      set({ demoPositionSecs: 0 });
      return;
    }
    if (demoQueueIds.length === 0) return;
    const idx = demoTrackId ? demoQueueIds.indexOf(demoTrackId) : 0;
    const prevId = demoQueueIds[(idx - 1 + demoQueueIds.length) % demoQueueIds.length];
    const prevTrack = tracks.find((t) => t.id === prevId);
    set((s) => ({
      demoTrackId: prevId,
      demoPositionSecs: 0,
      demoIsPlaying: true,
      activeAurora: prevTrack ? prevTrack.palette : s.activeAurora,
    }));
  },

  tickDemo: (deltaSecs) => {
    const { demoIsPlaying, demoTrackId, demoPositionSecs, tracks } = get();
    if (!demoIsPlaying || !demoTrackId) return;
    const track = tracks.find((t) => t.id === demoTrackId);
    if (!track) return;
    const nextPos = demoPositionSecs + deltaSecs;
    if (nextPos >= track.durationSecs) {
      get().nextDemoTrack();
    } else {
      set({ demoPositionSecs: nextPos });
    }
  },

  clearDemoActive: () => set({ demoIsPlaying: false }),
}));

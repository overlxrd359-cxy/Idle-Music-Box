import { create } from "zustand";
import type {
  AppRoute,
  AudioQualityLevel,
  AuroraPalette,
  MusicTrack,
  ThemePreset,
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
  // Navigation history
  history: AppRoute[];
  historyIndex: number;
  currentRoute: () => AppRoute;
  navigate: (route: AppRoute) => void;
  goBack: () => void;
  goForward: () => void;
  canGoBack: () => boolean;
  canGoForward: () => boolean;

  // Visual, Theme & Wallpaper controls
  visualMode: VisualMode;
  setVisualMode: (mode: VisualMode) => void;
  cycleVisualMode: () => void;
  auroraAudioReactive: boolean;
  setAuroraAudioReactive: (enabled: boolean) => void;
  themePreset: ThemePreset;
  setThemePreset: (preset: ThemePreset) => void;
  audioQuality: AudioQualityLevel;
  setAudioQuality: (quality: AudioQualityLevel) => void;
  wallpaperDataUrl: string | null;
  setWallpaperDataUrl: (url: string | null) => void;
  wallpaperDim: number;
  setWallpaperDim: (dim: number) => void;
  wallpaperBlur: number;
  setWallpaperBlur: (blur: number) => void;
  wallpaperAccent: string | null;
  setWallpaperAccent: (accent: string | null) => void;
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
  isWhatsNewOpen: boolean;
  whatsNewIsUpgrade: boolean;
  openWhatsNew: (isUpgrade: boolean) => void;
  closeWhatsNew: () => void;
  contextMenu: TrackContextMenuState | null;
  openContextMenu: (menu: TrackContextMenuState | null) => void;
  addToPlaylistTrack: MusicTrack | null;
  openAddToPlaylist: (track: MusicTrack | null) => void;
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
  themePreset: "aurora",
  setThemePreset: (themePreset) => set({ themePreset }),
  audioQuality: "exhigh",
  setAudioQuality: (audioQuality) => set({ audioQuality }),
  wallpaperDataUrl: null,
  setWallpaperDataUrl: (wallpaperDataUrl) => set({ wallpaperDataUrl }),
  wallpaperDim: 0.52,
  setWallpaperDim: (wallpaperDim) =>
    set({ wallpaperDim: Math.min(0.85, Math.max(0.15, wallpaperDim)) }),
  wallpaperBlur: 8.0,
  setWallpaperBlur: (wallpaperBlur) =>
    set({ wallpaperBlur: Math.min(28, Math.max(0, wallpaperBlur)) }),
  wallpaperAccent: null,
  setWallpaperAccent: (wallpaperAccent) => set({ wallpaperAccent }),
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
  isWhatsNewOpen: false,
  whatsNewIsUpgrade: false,
  openWhatsNew: (whatsNewIsUpgrade) =>
    set({ isWhatsNewOpen: true, whatsNewIsUpgrade }),
  closeWhatsNew: () => set({ isWhatsNewOpen: false }),
  contextMenu: null,
  openContextMenu: (contextMenu) => set({ contextMenu }),
  addToPlaylistTrack: null,
  openAddToPlaylist: (addToPlaylistTrack) => set({ addToPlaylistTrack }),
}));

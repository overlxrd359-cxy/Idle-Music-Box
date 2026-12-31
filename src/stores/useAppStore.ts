import { create } from "zustand";
import type { NeteaseTrackDto, QqTrackDto } from "@/lib/tauri";
import type {
  ActiveProvider,
  AppRoute,
  AudioQualityLevel,
  AuroraPalette,
  HolidayDecorMode,
  LyricsStageStyle,
  MusicTrack,
  PlayerBarStyle,
  ThemePreset,
  VisualMode,
} from "@/types/music";

const ACTIVE_PROVIDER_KEY = "idle_active_provider";

function readStoredProvider(): { provider: ActiveProvider; explicit: boolean } {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(ACTIVE_PROVIDER_KEY);
      if (raw === "netease" || raw === "qq") {
        return { provider: raw, explicit: true };
      }
    }
  } catch {
    // ignore storage access errors in headless/test environments
  }
  return { provider: "netease", explicit: false };
}

function writeStoredProvider(provider: ActiveProvider) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(ACTIVE_PROVIDER_KEY, provider);
    }
  } catch {
    // ignore storage access errors
  }
}

export type TrackContextMenuState =
  | {
      provider?: "netease";
      x: number;
      y: number;
      track: NeteaseTrackDto;
      queue?: NeteaseTrackDto[];
      index?: number;
      sourceId?: number | null;
    }
  | {
      provider: "qq";
      x: number;
      y: number;
      track: QqTrackDto;
      queue?: QqTrackDto[];
      index?: number;
      removableFromPlaylist?: {
        dirId: number;
        playlistTitle: string;
        onRemoved?: (songMid: string) => void;
      };
    };

const DEFAULT_AURORA: AuroraPalette = {
  primary: "#6366f1",
  secondary: "#38bdf8",
  accent: "#a855f7",
};

interface AppStore {
  // Active music source workspace ("netease" | "qq"); playback queue always stays cross-platform
  activeProvider: ActiveProvider;
  activeProviderExplicit: boolean;
  setActiveProvider: (provider: ActiveProvider, explicit?: boolean) => void;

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
  holidayDecorMode: HolidayDecorMode;
  setHolidayDecorMode: (mode: HolidayDecorMode) => void;
  holidaySnowEnabled: boolean;
  setHolidaySnowEnabled: (enabled: boolean) => void;
  petEnabled: boolean;
  setPetEnabled: (enabled: boolean) => void;
  playerBarStyle: PlayerBarStyle;
  setPlayerBarStyle: (style: PlayerBarStyle) => void;
  lyricsStageStyle: LyricsStageStyle;
  setLyricsStageStyle: (style: LyricsStageStyle) => void;
  glassOpacity: number;
  setGlassOpacity: (opacity: number) => void;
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
  isCommandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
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
const INITIAL_PROVIDER = readStoredProvider();

export const useAppStore = create<AppStore>((set, get) => ({
  activeProvider: INITIAL_PROVIDER.provider,
  activeProviderExplicit: INITIAL_PROVIDER.explicit,
  setActiveProvider: (provider, explicit = true) => {
    if (explicit) {
      writeStoredProvider(provider);
    }
    set((s) => {
      const curRoute = s.history[s.historyIndex];
      const shouldRedirectHome =
        (provider === "qq" &&
          curRoute &&
          curRoute.name === "artist" &&
          Boolean(curRoute.artistId) &&
          !curRoute.qqSingerMid) ||
        (provider === "netease" &&
          curRoute &&
          (curRoute.name === "toplist" ||
            (curRoute.name === "artist" && Boolean(curRoute.qqSingerMid) && !curRoute.artistId)));
      if (!shouldRedirectHome) {
        return {
          activeProvider: provider,
          activeProviderExplicit: explicit ? true : s.activeProviderExplicit,
        };
      }
      const nextHistory = s.history.slice(0, s.historyIndex + 1);
      nextHistory.push({ name: "home" });
      return {
        activeProvider: provider,
        activeProviderExplicit: explicit ? true : s.activeProviderExplicit,
        history: nextHistory,
        historyIndex: nextHistory.length - 1,
      };
    });
  },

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
  holidayDecorMode: "auto",
  setHolidayDecorMode: (holidayDecorMode) => set({ holidayDecorMode }),
  holidaySnowEnabled: true,
  setHolidaySnowEnabled: (holidaySnowEnabled) => set({ holidaySnowEnabled }),
  petEnabled: true,
  setPetEnabled: (petEnabled) => set({ petEnabled }),
  playerBarStyle: "classic",
  setPlayerBarStyle: (playerBarStyle) => set({ playerBarStyle }),
  lyricsStageStyle: "editorial",
  setLyricsStageStyle: (lyricsStageStyle) => set({ lyricsStageStyle }),
  glassOpacity: 0.42,
  setGlassOpacity: (glassOpacity) =>
    set({ glassOpacity: Math.min(0.95, Math.max(0.15, glassOpacity)) }),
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
  isCommandPaletteOpen: false,
  setCommandPaletteOpen: (isCommandPaletteOpen) => set({ isCommandPaletteOpen }),
  isWhatsNewOpen: false,
  whatsNewIsUpgrade: false,
  openWhatsNew: (whatsNewIsUpgrade) => set({ isWhatsNewOpen: true, whatsNewIsUpgrade }),
  closeWhatsNew: () => set({ isWhatsNewOpen: false }),
  contextMenu: null,
  openContextMenu: (contextMenu) => set({ contextMenu }),
  addToPlaylistTrack: null,
  openAddToPlaylist: (addToPlaylistTrack) => set({ addToPlaylistTrack }),
}));

import { DEFAULT_GLOBAL_SHORTCUTS } from "@/lib/shortcuts";
import type { AppSettingsDto } from "@/lib/tauri";
import type {
  AudioQualityLevel,
  HolidayDecorMode,
  LyricsStageStyle,
  PlayerBarStyle,
  ThemePreset,
  VisualMode,
} from "@/types/music";

export const VALID_VISUAL_MODES: readonly VisualMode[] = ["full", "balanced", "lite"];
export const VALID_HOLIDAY_MODES: readonly HolidayDecorMode[] = ["auto", "always", "off"];
export const VALID_PLAYER_BAR_STYLES: readonly PlayerBarStyle[] = ["classic", "floating", "vinyl"];
export const VALID_LYRICS_STAGE_STYLES: readonly LyricsStageStyle[] = [
  "editorial",
  "vinyl",
  "focus",
  "coverflow",
];
export const VALID_THEMES: readonly ThemePreset[] = [
  "aurora",
  "vinyl_obsidian",
  "album_glow",
  "matte_slate",
  "custom_wallpaper",
];
export const VALID_QUALITIES: readonly AudioQualityLevel[] = [
  "standard",
  "exhigh",
  "lossless",
  "hires",
];

export const DEFAULT_APP_SETTINGS: AppSettingsDto = {
  autoStealthOnGame: true,
  detectFullscreen: true,
  gameProcesses: [
    "League of Legends.exe",
    "VALORANT-Win64-Shipping.exe",
    "cs2.exe",
    "Cyberpunk2077.exe",
    "GenshinImpact.exe",
  ],
  defaultCrossfadeSecs: 3.0,
  persistPlaybackState: true,
  visualMode: "full",
  auroraAudioReactive: false,
  autoCheckUpdates: false,
  lastUpdateCheckMs: 0,
  audioQuality: "exhigh",
  themePreset: "aurora",
  wallpaperDim: 0.52,
  wallpaperBlur: 8.0,
  wallpaperAccent: null,
  holidayDecorMode: "auto",
  holidaySnowEnabled: true,
  petEnabled: true,
  playerBarStyle: "classic",
  lyricsStageStyle: "editorial",
  glassOpacity: 0.42,
  lastSeenVersion: null,
  audioOutputDevice: null,
  systemMediaControls: true,
  shortcuts: DEFAULT_GLOBAL_SHORTCUTS,
};

export interface HydratedVisualSettings {
  visualMode: VisualMode;
  auroraAudioReactive: boolean;
  themePreset: ThemePreset;
  audioQuality: AudioQualityLevel;
  wallpaperDim: number;
  wallpaperBlur: number;
  wallpaperAccent: string | null;
  holidayDecorMode: HolidayDecorMode;
  holidaySnowEnabled: boolean;
  petEnabled: boolean;
  playerBarStyle: PlayerBarStyle;
  lyricsStageStyle: LyricsStageStyle;
  glassOpacity: number;
}

/**
 * Normalize raw persisted settings DTO with strict allowlists and bounds clamping.
 * Shared by both `App.tsx` cold-start hydration and `SettingsModal.tsx` so behavior never drifts.
 */
export function normalizeAppSettings(
  cfg: Partial<AppSettingsDto> | null | undefined,
): AppSettingsDto {
  const visualMode: VisualMode = VALID_VISUAL_MODES.includes(cfg?.visualMode as VisualMode)
    ? (cfg?.visualMode as VisualMode)
    : "full";

  const themePreset: ThemePreset = VALID_THEMES.includes(cfg?.themePreset as ThemePreset)
    ? (cfg?.themePreset as ThemePreset)
    : "aurora";

  const audioQuality: AudioQualityLevel = VALID_QUALITIES.includes(
    cfg?.audioQuality as AudioQualityLevel,
  )
    ? (cfg?.audioQuality as AudioQualityLevel)
    : "exhigh";

  const rawCrossfade = cfg?.defaultCrossfadeSecs;
  const defaultCrossfadeSecs =
    typeof rawCrossfade === "number" && Number.isFinite(rawCrossfade)
      ? Math.min(8, Math.max(0, rawCrossfade))
      : DEFAULT_APP_SETTINGS.defaultCrossfadeSecs;

  const rawDim = cfg?.wallpaperDim;
  const wallpaperDim =
    typeof rawDim === "number" && Number.isFinite(rawDim)
      ? Math.min(0.85, Math.max(0.15, rawDim))
      : DEFAULT_APP_SETTINGS.wallpaperDim;

  const rawBlur = cfg?.wallpaperBlur;
  const wallpaperBlur =
    typeof rawBlur === "number" && Number.isFinite(rawBlur)
      ? Math.min(28, Math.max(0, rawBlur))
      : DEFAULT_APP_SETTINGS.wallpaperBlur;

  const rawGlassOpacity = cfg?.glassOpacity;
  const glassOpacity =
    typeof rawGlassOpacity === "number" && Number.isFinite(rawGlassOpacity)
      ? Math.min(0.95, Math.max(0.15, rawGlassOpacity))
      : DEFAULT_APP_SETTINGS.glassOpacity;

  const holidayDecorMode: HolidayDecorMode = VALID_HOLIDAY_MODES.includes(
    cfg?.holidayDecorMode as HolidayDecorMode,
  )
    ? (cfg?.holidayDecorMode as HolidayDecorMode)
    : "auto";

  const holidaySnowEnabled =
    typeof cfg?.holidaySnowEnabled === "boolean"
      ? cfg.holidaySnowEnabled
      : DEFAULT_APP_SETTINGS.holidaySnowEnabled;

  const petEnabled =
    typeof cfg?.petEnabled === "boolean" ? cfg.petEnabled : DEFAULT_APP_SETTINGS.petEnabled;

  const playerBarStyle: PlayerBarStyle = VALID_PLAYER_BAR_STYLES.includes(
    cfg?.playerBarStyle as PlayerBarStyle,
  )
    ? (cfg?.playerBarStyle as PlayerBarStyle)
    : "classic";

  const lyricsStageStyle: LyricsStageStyle = VALID_LYRICS_STAGE_STYLES.includes(
    cfg?.lyricsStageStyle as LyricsStageStyle,
  )
    ? (cfg?.lyricsStageStyle as LyricsStageStyle)
    : "editorial";

  return {
    ...DEFAULT_APP_SETTINGS,
    ...(cfg ?? {}),
    defaultCrossfadeSecs,
    visualMode,
    auroraAudioReactive: Boolean(cfg?.auroraAudioReactive),
    themePreset,
    audioQuality,
    wallpaperDim,
    wallpaperBlur,
    wallpaperAccent: cfg?.wallpaperAccent ?? null,
    holidayDecorMode,
    holidaySnowEnabled,
    petEnabled,
    playerBarStyle,
    lyricsStageStyle,
    glassOpacity,
    shortcuts: {
      ...DEFAULT_GLOBAL_SHORTCUTS,
      ...(cfg?.shortcuts ?? {}),
    },
  };
}

export function extractVisualSettings(cfg: AppSettingsDto): HydratedVisualSettings {
  const normalized = normalizeAppSettings(cfg);
  return {
    visualMode: normalized.visualMode as VisualMode,
    auroraAudioReactive: normalized.auroraAudioReactive,
    themePreset: normalized.themePreset as ThemePreset,
    audioQuality: normalized.audioQuality as AudioQualityLevel,
    wallpaperDim: normalized.wallpaperDim,
    wallpaperBlur: normalized.wallpaperBlur,
    wallpaperAccent: normalized.wallpaperAccent,
    holidayDecorMode: normalized.holidayDecorMode as HolidayDecorMode,
    holidaySnowEnabled: normalized.holidaySnowEnabled,
    petEnabled: normalized.petEnabled,
    playerBarStyle: normalized.playerBarStyle as PlayerBarStyle,
    lyricsStageStyle: normalized.lyricsStageStyle as LyricsStageStyle,
    glassOpacity: normalized.glassOpacity,
  };
}

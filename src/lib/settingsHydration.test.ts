import { describe, expect, it } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  extractVisualSettings,
  normalizeAppSettings,
} from "@/lib/settingsHydration";

describe("settingsHydration", () => {
  it("normalizes valid settings while preserving user values", () => {
    const normalized = normalizeAppSettings({
      defaultCrossfadeSecs: 0,
      visualMode: "balanced",
      themePreset: "album_glow",
      audioQuality: "lossless",
      auroraAudioReactive: true,
      wallpaperDim: 0.65,
      wallpaperBlur: 12,
      wallpaperAccent: "#38bdf8",
      holidayDecorMode: "always",
      holidaySnowEnabled: false,
      petEnabled: false,
      playerBarStyle: "floating",
      lyricsStageStyle: "vinyl",
      glassOpacity: 0.28,
    });

    expect(normalized.defaultCrossfadeSecs).toBe(0);
    expect(normalized.visualMode).toBe("balanced");
    expect(normalized.themePreset).toBe("album_glow");
    expect(normalized.audioQuality).toBe("lossless");
    expect(normalized.auroraAudioReactive).toBe(true);
    expect(normalized.wallpaperDim).toBe(0.65);
    expect(normalized.wallpaperBlur).toBe(12);
    expect(normalized.wallpaperAccent).toBe("#38bdf8");
    expect(normalized.holidayDecorMode).toBe("always");
    expect(normalized.holidaySnowEnabled).toBe(false);
    expect(normalized.petEnabled).toBe(false);
    expect(normalized.playerBarStyle).toBe("floating");
    expect(normalized.lyricsStageStyle).toBe("vinyl");
    expect(normalized.glassOpacity).toBe(0.28);
    expect(normalized.shortcuts.playPause).toBe(DEFAULT_APP_SETTINGS.shortcuts.playPause);
  });

  it("rejects unknown enum values and clamps out-of-range numeric wallpaper sliders", () => {
    const normalized = normalizeAppSettings({
      visualMode: "bogus_mode" as never,
      themePreset: "unknown_theme" as never,
      audioQuality: "ultra_fake" as never,
      holidayDecorMode: "invalid_holiday" as never,
      playerBarStyle: "broken_bar" as never,
      lyricsStageStyle: "broken_stage" as never,
      wallpaperDim: 99,
      wallpaperBlur: -5,
      glassOpacity: 0.02,
    });

    const visual = extractVisualSettings(normalized);
    expect(visual.visualMode).toBe("full");
    expect(visual.themePreset).toBe("aurora");
    expect(visual.audioQuality).toBe("exhigh");
    expect(visual.holidayDecorMode).toBe("auto");
    expect(visual.holidaySnowEnabled).toBe(true);
    expect(visual.petEnabled).toBe(true);
    expect(visual.playerBarStyle).toBe("classic");
    expect(visual.lyricsStageStyle).toBe("editorial");
    expect(visual.wallpaperDim).toBe(0.85);
    expect(visual.wallpaperBlur).toBe(0);
    expect(visual.glassOpacity).toBe(0.15);
  });
});

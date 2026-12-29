import { describe, expect, it } from "vitest";
import {
  computeThemeAccentTokens,
  deterministicTrackPalette,
  extractPaletteFromPixels,
  hexToRgbString,
  hslToHex,
  isLightThemePreset,
  rgbToHsl,
} from "@/lib/colorPalette";

describe("colorPalette", () => {
  it("converts RGB <-> HSL <-> hex accurately", () => {
    const [h, s, l] = rgbToHsl(45, 212, 191);
    expect(h).toBeGreaterThan(165);
    expect(h).toBeLessThan(180);
    expect(s).toBeGreaterThan(0.6);
    expect(l).toBeGreaterThan(0.45);

    expect(hslToHex(0, 1, 0.5)).toBe("#ff0000");
    expect(hexToRgbString("#2dd4bf")).toBe("45, 212, 191");
    expect(hexToRgbString("bad")).toBe("45, 212, 191");
  });

  it("extracts vivid dominant hues from RGBA buffers while ignoring black/gray borders", () => {
    // 10 dark-gray border pixels + 10 vivid coral-red pixels + 5 vivid sky-blue pixels
    const rgba: number[] = [];
    for (let i = 0; i < 10; i++) rgba.push(12, 12, 14, 255);
    for (let i = 0; i < 10; i++) rgba.push(235, 64, 52, 255);
    for (let i = 0; i < 5; i++) rgba.push(46, 165, 245, 255);

    const palette = extractPaletteFromPixels(rgba);
    expect(palette.primary).toMatch(/^#[0-9a-f]{6}$/);
    expect(palette.secondary).toMatch(/^#[0-9a-f]{6}$/);
    expect(palette.accent).toMatch(/^#[0-9a-f]{6}$/);
    // Primary should lean warm red (R > B)
    const r = Number.parseInt(palette.primary.slice(1, 3), 16);
    const b = Number.parseInt(palette.primary.slice(5, 7), 16);
    expect(r).toBeGreaterThan(b);
  });

  it("falls back safely when pixel buffer is entirely monochrome or transparent", () => {
    const gray = new Uint8ClampedArray([20, 20, 20, 255, 250, 250, 250, 255, 255, 0, 0, 0]);
    const palette = extractPaletteFromPixels(gray);
    expect(palette.primary).toBe("#2dd4bf");
  });

  it("produces deterministic palettes per track seed and distinct tokens per theme", () => {
    const a1 = deterministicTrackPalette("qq-0039MnYb0qxYhV:晴天");
    const a2 = deterministicTrackPalette("qq-0039MnYb0qxYhV:晴天");
    expect(a1).toEqual(a2);

    const sakura = computeThemeAccentTokens("vinyl_obsidian", a1, null);
    expect(sakura.primary).toBe("#fb7185");
    expect(isLightThemePreset("vinyl_obsidian")).toBe(false);

    const morning = computeThemeAccentTokens("matte_slate", a1, null);
    expect(morning.primary).toBe("#0284c7");
    expect(isLightThemePreset("matte_slate")).toBe(true);

    const mesh = computeThemeAccentTokens("album_glow", a1, null);
    expect(mesh.primary).toBe(a1.primary);

    const wp = computeThemeAccentTokens("custom_wallpaper", a1, "#f472b6");
    expect(wp.primary).toBe("#f472b6");
  });
});

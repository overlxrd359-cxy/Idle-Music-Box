import type { AuroraPalette, ThemePreset } from "@/types/music";

export interface ThemeAccentTokens {
  primary: string;
  secondary: string;
  accent: string;
  primaryRgb: string;
}

const DEFAULT_PALETTE: AuroraPalette = {
  primary: "#2dd4bf",
  secondary: "#38bdf8",
  accent: "#818cf8",
};

const PALETTE_CACHE = new Map<string, AuroraPalette>();
const MAX_CACHE_ENTRIES = 64;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return [0, 0, l];
  }
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return [(h / 6) * 360, s, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 1);
  const lig = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (n: number) =>
    Math.round(clamp((n + m) * 255, 0, 255))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgbString(hex: string): string {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "45, 212, 191";
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

function buildHarmonizedTriad(baseHue: number, baseSat: number, baseLig: number): AuroraPalette {
  const sat = clamp(baseSat, 0.52, 0.86);
  const lig = clamp(baseLig, 0.52, 0.68);
  return {
    primary: hslToHex(baseHue, sat, lig),
    secondary: hslToHex(baseHue + 34, clamp(sat * 0.92, 0.45, 0.82), clamp(lig + 0.04, 0.54, 0.72)),
    accent: hslToHex(baseHue - 38, clamp(sat * 0.88, 0.44, 0.82), clamp(lig - 0.02, 0.5, 0.68)),
  };
}

/**
 * Pure pixel-buffer palette extractor (`RGBA` Uint8ClampedArray/Uint8Array).
 * Buckets pixels into 12 hue sectors, weights vivid mid-tone pixels heavily, and clamps output
 * luminance into a contrast-safe range for dark optical glass surfaces.
 */
export function extractPaletteFromPixels(rgba: ArrayLike<number>): AuroraPalette {
  const bucketWeight = new Float64Array(12);
  const bucketHueSum = new Float64Array(12);
  const bucketSatSum = new Float64Array(12);
  const bucketLigSum = new Float64Array(12);

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a < 128) continue;
    const [h, s, l] = rgbToHsl(rgba[i], rgba[i + 1], rgba[i + 2]);
    // Skip near-black, near-white, and dull grays so album borders don't wash out the mood
    if (l < 0.1 || l > 0.92 || s < 0.14) continue;

    const sector = Math.floor((((h % 360) + 360) % 360) / 30) % 12;
    const midtoneBoost = 1 - Math.abs(l - 0.52) * 1.1;
    const w = Math.max(0.05, s * s * Math.max(0.2, midtoneBoost));
    bucketWeight[sector] += w;
    bucketHueSum[sector] += h * w;
    bucketSatSum[sector] += s * w;
    bucketLigSum[sector] += l * w;
  }

  const ranked = Array.from({ length: 12 }, (_, idx) => ({
    idx,
    weight: bucketWeight[idx],
  }))
    .filter((b) => b.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  if (ranked.length === 0) {
    return DEFAULT_PALETTE;
  }

  const top = ranked[0];
  const primaryHue = bucketHueSum[top.idx] / top.weight;
  const primarySat = clamp(bucketSatSum[top.idx] / top.weight, 0.52, 0.88);
  const primaryLig = clamp(bucketLigSum[top.idx] / top.weight, 0.52, 0.68);

  // Pick a distinct secondary sector at least 2 sectors (~60°) away when available
  const second = ranked.find((b) => {
    const dist = Math.min(Math.abs(b.idx - top.idx), 12 - Math.abs(b.idx - top.idx));
    return dist >= 2 && b.weight >= top.weight * 0.18;
  });
  const third = ranked.find((b) => {
    if (b.idx === top.idx || b.idx === second?.idx) return false;
    return b.weight >= top.weight * 0.12;
  });

  const secondary = second
    ? hslToHex(
        bucketHueSum[second.idx] / second.weight,
        clamp(bucketSatSum[second.idx] / second.weight, 0.48, 0.84),
        clamp(bucketLigSum[second.idx] / second.weight, 0.52, 0.7),
      )
    : hslToHex(
        primaryHue + 36,
        clamp(primarySat * 0.9, 0.46, 0.82),
        clamp(primaryLig + 0.04, 0.54, 0.72),
      );

  const accent = third
    ? hslToHex(
        bucketHueSum[third.idx] / third.weight,
        clamp(bucketSatSum[third.idx] / third.weight, 0.48, 0.84),
        clamp(bucketLigSum[third.idx] / third.weight, 0.54, 0.72),
      )
    : hslToHex(
        primaryHue - 42,
        clamp(primarySat * 0.88, 0.46, 0.82),
        clamp(primaryLig + 0.02, 0.52, 0.7),
      );

  return {
    primary: hslToHex(primaryHue, primarySat, primaryLig),
    secondary,
    accent,
  };
}

/**
 * Deterministic fallback palette derived from track identity when a cover URL has no CORS header
 * or the track has no artwork (local audio without embedded cover).
 */
export function deterministicTrackPalette(seed: string): AuroraPalette {
  const clean = seed.trim();
  if (!clean) return DEFAULT_PALETTE;
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hue = Math.abs(hash) % 360;
  return buildHarmonizedTriad(hue, 0.68, 0.6);
}

export function isLightThemePreset(themePreset: ThemePreset): boolean {
  return themePreset === "matte_slate";
}

/**
 * Resolve site-wide CSS accent tokens for the active theme preset so progress bars,
 * active states, and ambient glows harmonize with the selected theme.
 */
export function computeThemeAccentTokens(
  themePreset: ThemePreset,
  activeAurora: AuroraPalette,
  wallpaperAccent: string | null,
): ThemeAccentTokens {
  if (themePreset === "vinyl_obsidian") {
    // 绯樱暮色 (Makoto Shinkai Sunset Sakura): rose-coral -> sakura pink -> sunset gold
    return {
      primary: "#fb7185",
      secondary: "#f472b6",
      accent: "#fbbf24",
      primaryRgb: hexToRgbString("#fb7185"),
    };
  }
  if (themePreset === "matte_slate") {
    // 晨雾晴空 (Flagship Light Theme): deep sky-azure accents for crisp contrast on porcelain glass
    return {
      primary: "#0284c7",
      secondary: "#0ea5e9",
      accent: "#6366f1",
      primaryRgb: hexToRgbString("#0284c7"),
    };
  }
  if (themePreset === "album_glow") {
    const isDefaultAurora =
      activeAurora.primary === "#2dd4bf" &&
      activeAurora.secondary === "#38bdf8" &&
      activeAurora.accent === "#818cf8";
    const primary = isDefaultAurora ? "#22d3ee" : activeAurora.primary || "#22d3ee";
    const secondary = isDefaultAurora ? "#a78bfa" : activeAurora.secondary || "#a78bfa";
    const accent = isDefaultAurora ? "#f472b6" : activeAurora.accent || "#f472b6";
    return {
      primary,
      secondary,
      accent,
      primaryRgb: hexToRgbString(primary),
    };
  }
  if (
    themePreset === "custom_wallpaper" &&
    wallpaperAccent &&
    /^#[0-9a-fA-F]{6}$/.test(wallpaperAccent)
  ) {
    const r = Number.parseInt(wallpaperAccent.slice(1, 3), 16);
    const g = Number.parseInt(wallpaperAccent.slice(3, 5), 16);
    const b = Number.parseInt(wallpaperAccent.slice(5, 7), 16);
    const [h, s, l] = rgbToHsl(r, g, b);
    const triad = buildHarmonizedTriad(h, Math.max(s, 0.56), clamp(l, 0.54, 0.68));
    return {
      primary: wallpaperAccent,
      secondary: triad.secondary,
      accent: triad.accent,
      primaryRgb: hexToRgbString(wallpaperAccent),
    };
  }

  // `aurora` (flagship Arctic Aurora)
  return {
    primary: "#2dd4bf",
    secondary: "#38bdf8",
    accent: "#818cf8",
    primaryRgb: hexToRgbString("#2dd4bf"),
  };
}

export function applyThemeAccentTokens(tokens: ThemeAccentTokens): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement.style;
  root.setProperty("--theme-accent", tokens.primary);
  root.setProperty("--theme-accent-2", tokens.secondary);
  root.setProperty("--theme-accent-3", tokens.accent);
  root.setProperty("--theme-accent-rgb", tokens.primaryRgb);
}

function rememberPalette(key: string, palette: AuroraPalette) {
  if (PALETTE_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldest = PALETTE_CACHE.keys().next().value;
    if (oldest) PALETTE_CACHE.delete(oldest);
  }
  PALETTE_CACHE.set(key, palette);
}

/**
 * Sample an album artwork URL on a tiny 32x32 offscreen canvas (<= 1024 pixels, zero extra deps).
 * Falls back gracefully to a deterministic track-seeded palette if CORS or image decode fails.
 */
export function extractCoverPalette(
  coverUrl: string | undefined,
  fallbackSeed: string,
): Promise<AuroraPalette> {
  const key = coverUrl?.trim();
  if (!key) {
    return Promise.resolve(deterministicTrackPalette(fallbackSeed));
  }
  const cached = PALETTE_CACHE.get(key);
  if (cached) {
    return Promise.resolve(cached);
  }
  if (typeof Image === "undefined" || typeof document === "undefined") {
    return Promise.resolve(deterministicTrackPalette(fallbackSeed));
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";

    const fallback = () => {
      const pal = deterministicTrackPalette(fallbackSeed || key);
      rememberPalette(key, pal);
      resolve(pal);
    };

    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          fallback();
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        const extracted = extractPaletteFromPixels(data);
        rememberPalette(key, extracted);
        resolve(extracted);
      } catch {
        // Cross-origin tainted canvas without CORS header -> deterministic fallback
        fallback();
      }
    };
    img.onerror = fallback;
    img.src = key;
  });
}

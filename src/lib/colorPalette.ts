import { wallpaperApi } from "@/lib/tauri";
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
 * Balances area coverage with chroma so dominant backgrounds beat tiny neon stickers,
 * and recognizes minimalist white / cream / monochrome / noir covers cleanly instead of
 * falling back to green/teal.
 */
export function extractPaletteFromPixels(rgba: ArrayLike<number>): AuroraPalette {
  const bucketWeight = new Float64Array(12);
  const bucketHueSin = new Float64Array(12);
  const bucketHueCos = new Float64Array(12);
  const bucketSatSum = new Float64Array(12);
  const bucketLigSum = new Float64Array(12);

  let totalOpaque = 0;
  let chromaticPixels = 0;
  let brightNeutralPixels = 0;
  let sumR = 0;
  let sumB = 0;
  let sumL = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a < 128) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);

    totalOpaque += 1;
    sumR += r;
    sumB += b;
    sumL += l;

    if (l >= 0.78 && s < 0.16) {
      brightNeutralPixels += 1;
    }

    if (l < 0.08 || l > 0.94 || s < 0.14) continue;

    chromaticPixels += 1;
    const sector = Math.floor((((h % 360) + 360) % 360) / 30) % 12;
    const midtoneBoost = Math.max(0.1, 1 - Math.abs(l - 0.52) * 1.15);
    const w = (0.35 + 0.65 * s) * (0.45 + 0.55 * midtoneBoost);
    const rad = (h * Math.PI) / 180;
    bucketWeight[sector] += w;
    bucketHueSin[sector] += Math.sin(rad) * w;
    bucketHueCos[sector] += Math.cos(rad) * w;
    bucketSatSum[sector] += s * w;
    bucketLigSum[sector] += l * w;
  }

  if (totalOpaque === 0) {
    return {
      primary: "#dfe4ec",
      secondary: "#cbd5e1",
      accent: "#f1f5f9",
    };
  }

  const chromaticRatio = chromaticPixels / totalOpaque;
  const avgR = sumR / totalOpaque;
  const avgB = sumB / totalOpaque;
  const avgL = sumL / totalOpaque;

  // Minimalist white / cream / monochrome / noir covers (< 14% chromatic area)
  if (chromaticRatio < 0.14) {
    const warmBias = (avgR - avgB) / 255;
    if (avgL >= 0.58) {
      const [hue, sat] =
        warmBias > 0.025 ? [38, 0.18] : warmBias < -0.025 ? [214, 0.18] : [215, 0.08];
      return {
        primary: hslToHex(hue, sat, 0.84),
        secondary: hslToHex(hue + 14, sat * 0.85, 0.75),
        accent: hslToHex(hue - 12, sat * 0.7, 0.91),
      };
    }
    const [hue, sat] = warmBias > 0.025 ? [32, 0.13] : [218, 0.13];
    return {
      primary: hslToHex(hue, sat, 0.62),
      secondary: hslToHex(hue + 16, sat * 0.9, 0.5),
      accent: hslToHex(hue - 14, sat * 0.8, 0.74),
    };
  }

  const ranked = Array.from({ length: 12 }, (_, idx) => ({
    idx,
    weight: bucketWeight[idx],
  }))
    .filter((b) => b.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  const bucketHsl = (idx: number): [number, number, number] => {
    const w = bucketWeight[idx];
    const hue = ((Math.atan2(bucketHueSin[idx], bucketHueCos[idx]) * 180) / Math.PI + 360) % 360;
    return [hue, bucketSatSum[idx] / w, bucketLigSum[idx] / w];
  };

  const top = ranked[0];
  const [primaryHue, primarySatRaw, primaryLigRaw] = bucketHsl(top.idx);
  const primarySat = clamp(primarySatRaw, 0.34, 0.86);
  const primaryLig = clamp(primaryLigRaw, 0.48, 0.72);

  // Pick a distinct secondary sector at least 2 sectors (~60°) away when available
  const second = ranked.find((b) => {
    const dist = Math.min(Math.abs(b.idx - top.idx), 12 - Math.abs(b.idx - top.idx));
    return dist >= 2 && b.weight >= top.weight * 0.16;
  });
  const third = ranked.find((b) => {
    if (b.idx === top.idx || b.idx === second?.idx) return false;
    return b.weight >= top.weight * 0.12;
  });

  const brightNeutralRatio = brightNeutralPixels / totalOpaque;

  const secondary = second
    ? (() => {
        const [h, s, l] = bucketHsl(second.idx);
        return hslToHex(h, clamp(s, 0.32, 0.84), clamp(l, 0.48, 0.74));
      })()
    : brightNeutralRatio >= 0.3
      ? hslToHex(
          primaryHue + 12,
          clamp(primarySat * 0.42, 0.14, 0.42),
          clamp(primaryLig + 0.16, 0.68, 0.84),
        )
      : hslToHex(
          primaryHue + 26,
          clamp(primarySat * 0.88, 0.32, 0.82),
          clamp(primaryLig + 0.05, 0.5, 0.74),
        );

  const accent = third
    ? (() => {
        const [h, s, l] = bucketHsl(third.idx);
        return hslToHex(h, clamp(s, 0.32, 0.84), clamp(l, 0.5, 0.74));
      })()
    : hslToHex(
        primaryHue - 28,
        clamp(primarySat * 0.85, 0.3, 0.82),
        clamp(primaryLig - 0.04, 0.46, 0.7),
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
    // 霓虹雨窗 (Tokyo Midnight Rain Window): warm amber streetlamp gold + restrained neon rose
    return {
      primary: "#f59e0b",
      secondary: "#fbbf24",
      accent: "#fb7185",
      primaryRgb: hexToRgbString("#f59e0b"),
    };
  }
  if (themePreset === "matte_slate") {
    // 海盐晴空 (Flagship Light Theme): crisp marine cobalt-azure accents for sharp contrast on ice-porcelain glass
    return {
      primary: "#0284c7",
      secondary: "#0ea5e9",
      accent: "#0369a1",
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

function sampleImageViaCanvas(url: string): Promise<AuroraPalette | null> {
  if (typeof Image === "undefined" || typeof document === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";

    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        resolve(extractPaletteFromPixels(data));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Extract an accurate 3-color palette from an album artwork URL:
 * 1. Remote HTTP(S) covers go through Rust's allowlisted thumbnail fetcher first to completely
 *    bypass browser CORS restrictions (e.g. QQ Music `y.gtimg.cn`) and WKWebView cache poisoning.
 * 2. Local `data:` covers (embedded ID3/FLAC artwork) or non-Tauri browser fallback sample directly
 *    on a tiny 32x32 offscreen canvas.
 * 3. Only if decoding genuinely fails does it fall back to a deterministic track-seeded palette
 *    (without poisoning the cache on transient network errors).
 */
export async function extractCoverPalette(
  coverUrl: string | undefined,
  fallbackSeed: string,
): Promise<AuroraPalette> {
  const key = coverUrl?.trim();
  if (!key) {
    return deterministicTrackPalette(fallbackSeed);
  }
  const cached = PALETTE_CACHE.get(key);
  if (cached) {
    return cached;
  }

  const isRemoteHttp = /^https?:\/\//i.test(key);
  if (isRemoteHttp) {
    try {
      const remote = await wallpaperApi.extractCoverPalette(key);
      if (remote?.primary && remote?.secondary && remote?.accent) {
        rememberPalette(key, remote);
        return remote;
      }
    } catch (err) {
      // Expected in pure browser dev preview without Tauri IPC, or if a host is outside CDN allowlist
      console.warn("[colorPalette] backend cover extraction fallback:", err);
    }

    // Append a lightweight cache-busting query token on canvas retry so WKWebView does not
    // serve an earlier no-cors cached entry from `<CoverArt>`.
    const corsRetryUrl = key.includes("?") ? `${key}&_imb_cors=1` : `${key}?_imb_cors=1`;
    const fromCanvas = await sampleImageViaCanvas(corsRetryUrl);
    if (fromCanvas) {
      rememberPalette(key, fromCanvas);
      return fromCanvas;
    }
    return deterministicTrackPalette(fallbackSeed || key);
  }

  const fromLocalData = await sampleImageViaCanvas(key);
  if (fromLocalData) {
    rememberPalette(key, fromLocalData);
    return fromLocalData;
  }
  return deterministicTrackPalette(fallbackSeed || key);
}

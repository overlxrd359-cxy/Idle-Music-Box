/**
 * Pure UI presentation helpers for "Let the layout do the explaining" & "Make it visual".
 */

/**
 * Rule 07: Only display quality badges for truly notable / exceptional states
 * (Hi-Res, lossless SQ/FLAC, or trial excerpts). Suppress routine HQ/standard noise.
 */
export function resolveNotableQualityBadge(
  qualityTag?: string | null,
  isTrial?: boolean,
): { label: string; tone: "accent" | "amber" } | null {
  if (isTrial) {
    return { label: "试听", tone: "amber" };
  }
  const normalized = (qualityTag ?? "").trim().toUpperCase();
  if (!normalized) return null;
  if (
    normalized === "HI-RES" ||
    normalized === "HIRES" ||
    normalized === "HR" ||
    normalized === "24BIT"
  ) {
    return { label: "Hi-Res", tone: "accent" };
  }
  if (normalized === "SQ" || normalized === "FLAC" || normalized === "LOSSLESS") {
    return { label: normalized === "FLAC" ? "FLAC" : "无损", tone: "accent" };
  }
  return null;
}

/**
 * Rule 12: Warm, natural Chinese greeting tuned to the listener's time of day
 * instead of generic English "Welcome, ...".
 */
export function getTimeAwareGreeting(nickname?: string | null, hour?: number): string {
  const h = typeof hour === "number" ? hour : new Date().getHours();
  let prefix: string;
  if (h >= 5 && h < 9) {
    prefix = "早安";
  } else if (h >= 9 && h < 12) {
    prefix = "上午好";
  } else if (h >= 12 && h < 14) {
    prefix = "午间小憩";
  } else if (h >= 14 && h < 18) {
    prefix = "午后好";
  } else if (h >= 18 && h < 22) {
    prefix = "晚上好";
  } else {
    prefix = "夜深了";
  }

  const trimmed = nickname?.trim();
  return trimmed ? `${prefix}，${trimmed}` : prefix;
}

/**
 * Deterministic lightweight waveform profile for the full-screen stage seekbar.
 * Pure math (zero FFT, 0% idle CPU) with natural musical verse/chorus envelope.
 */
export function generateWaveformHeights(seed: string, barCount = 44): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const heights: number[] = [];
  for (let i = 0; i < barCount; i++) {
    // Advance LCG deterministically per bar
    hash = Math.imul(hash ^ (i + 17), 1664525) + 1013904223;
    const rand = ((hash >>> 0) % 1000) / 1000;
    const pos = i / Math.max(1, barCount - 1);
    // Gentle musical contour: quieter intro/outro, richer middle phrases
    const envelope = 0.42 + 0.58 * Math.sin(Math.PI * pos ** 0.85);
    const wave = 0.5 + 0.5 * Math.sin(pos * Math.PI * 5 + (hash & 7));
    const raw = (0.28 + rand * 0.45 + wave * 0.27) * envelope;
    heights.push(Number(Math.min(1, Math.max(0.18, raw)).toFixed(3)));
  }
  return heights;
}

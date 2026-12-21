import { ArcticAuroraSky } from "@/components/visuals/ArcticAuroraSky";
import { useAppStore } from "@/stores/useAppStore";

/**
 * Unified lightweight background renderer supporting all 5 visual themes:
 * - `aurora`: Live WebGL2 24-layer Arctic Aurora + 5-archetype meteor shower
 * - `vinyl_obsidian`: Pure deep obsidian minimalist vinyl sheen (0% WebGL GPU)
 * - `album_glow`: Pure CSS multi-stop ambient glow reactive to active palette (0% WebGL GPU)
 * - `matte_slate`: Industrial matte dark slate with crisp subtle grid (0% WebGL GPU)
 * - `custom_wallpaper`: User-picked static image (EXIF-stripped <=1920px copy) with dim & blur scrim
 */
export function ThemeBackdrop() {
  const themePreset = useAppStore((s) => s.themePreset);
  const activeAurora = useAppStore((s) => s.activeAurora);
  const wallpaperDataUrl = useAppStore((s) => s.wallpaperDataUrl);
  const wallpaperDim = useAppStore((s) => s.wallpaperDim);
  const wallpaperBlur = useAppStore((s) => s.wallpaperBlur);
  const wallpaperAccent = useAppStore((s) => s.wallpaperAccent);

  if (themePreset === "aurora") {
    return <ArcticAuroraSky />;
  }

  if (themePreset === "vinyl_obsidian") {
    return (
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050608]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 35%, rgba(255,255,255,0.035) 0%, rgba(12,14,18,0.6) 42%, #040507 100%)",
        }}
      >
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "repeating-radial-gradient(circle at 50% 42%, transparent 0px, transparent 18px, rgba(255,255,255,0.025) 19px, transparent 20px)",
          }}
        />
      </div>
    );
  }

  if (themePreset === "album_glow") {
    const primary = activeAurora.primary || "#2dd4bf";
    const secondary = activeAurora.secondary || "#38bdf8";
    const accent = activeAurora.accent || "#818cf8";
    return (
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#060811] transition-all duration-700"
        style={{
          backgroundImage: `
            radial-gradient(65% 55% at 18% 15%, ${primary}38 0%, transparent 70%),
            radial-gradient(55% 50% at 82% 20%, ${secondary}30 0%, transparent 70%),
            radial-gradient(60% 55% at 50% 90%, ${accent}26 0%, transparent 72%),
            linear-gradient(180deg, #060913 0%, #090e1c 52%, #05070e 100%)
          `,
        }}
      />
    );
  }

  if (themePreset === "matte_slate") {
    return (
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0b0f17]"
        style={{
          backgroundImage: `
            radial-gradient(70% 45% at 50% 0%, rgba(148, 163, 184, 0.09) 0%, transparent 68%),
            linear-gradient(rgba(255,255,255,0.022) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.022) 1px, transparent 1px)
          `,
          backgroundSize: "100% 100%, 40px 40px, 40px 40px",
        }}
      />
    );
  }

  // `custom_wallpaper` (gracefully falls back to ambient gradient if user hasn't picked an image yet)
  const accentGlow = wallpaperAccent || "#2dd4bf";
  const clampedDim = Math.min(0.85, Math.max(0.15, wallpaperDim));
  const clampedBlur = Math.min(28, Math.max(0, wallpaperBlur));

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#060912]">
      {wallpaperDataUrl ? (
        <img
          src={wallpaperDataUrl}
          alt=""
          className="absolute inset-0 h-full w-full scale-105 object-cover transition-all duration-300"
          style={{
            filter: clampedBlur > 0.2 ? `blur(${clampedBlur}px)` : undefined,
          }}
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(65% 55% at 30% 25%, ${accentGlow}2e 0%, transparent 70%), linear-gradient(180deg, #060912 0%, #0b1222 100%)`,
          }}
        />
      )}
      {/* Adaptive contrast-safe dark scrim + subtle extracted accent wash */}
      <div
        className="absolute inset-0 transition-opacity duration-200"
        style={{
          background: `linear-gradient(180deg, rgba(4,7,17,${(clampedDim * 0.85).toFixed(2)}) 0%, rgba(4,7,17,${clampedDim.toFixed(2)}) 55%, rgba(4,7,17,${Math.min(0.92, clampedDim + 0.16).toFixed(2)}) 100%)`,
        }}
      />
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: `radial-gradient(55% 45% at 50% 0%, ${accentGlow}55 0%, transparent 72%)`,
        }}
      />
    </div>
  );
}

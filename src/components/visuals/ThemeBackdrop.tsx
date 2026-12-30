import { ArcticAuroraSky } from "@/components/visuals/ArcticAuroraSky";
import { FluidAlbumSky } from "@/components/visuals/FluidAlbumSky";
import { MorningMistSky } from "@/components/visuals/MorningMistSky";
import { SakuraTwilightSky } from "@/components/visuals/SakuraTwilightSky";
import { useAppStore } from "@/stores/useAppStore";

/**
 * Unified flagship visual backdrop dispatcher supporting all 5 distinct worlds:
 * - `aurora`: 极光夜空 — WebGL2 24-layer Arctic Aurora + starfield + 5-archetype meteors
 * - `vinyl_obsidian`: 霓虹雨窗 — WebGL2 Tokyo midnight rainy window with refractive raindrops & warm amber bokeh
 * - `album_glow`: 流体唱片 — WebGL2 domain-warped liquid silk mesh driven by real album cover palette
 * - `matte_slate`: 海盐晴空 — WebGL2 Shinkai summer cobalt sky + sculpted cumulus towers + shimmering sea horizon (Flagship Light Theme)
 * - `custom_wallpaper`: 壁纸工坊 — Local static <=1920px EXIF-stripped wallpaper + adaptive accent bloom
 *
 * Every living engine honors `visualMode` (`full` / `balanced` / `lite`), freezes to 0fps on window blur,
 * and is completely destroyed in Stealth Mode (0% GPU).
 */
export function ThemeBackdrop() {
  const themePreset = useAppStore((s) => s.themePreset);
  const wallpaperDataUrl = useAppStore((s) => s.wallpaperDataUrl);
  const wallpaperDim = useAppStore((s) => s.wallpaperDim);
  const wallpaperBlur = useAppStore((s) => s.wallpaperBlur);
  const wallpaperAccent = useAppStore((s) => s.wallpaperAccent);

  if (themePreset === "aurora") {
    return <ArcticAuroraSky />;
  }

  if (themePreset === "vinyl_obsidian") {
    return <SakuraTwilightSky />;
  }

  if (themePreset === "album_glow") {
    return <FluidAlbumSky />;
  }

  if (themePreset === "matte_slate") {
    return <MorningMistSky />;
  }

  // `custom_wallpaper` (Wallpaper Studio 2.0)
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
            backgroundImage: `
              radial-gradient(65% 55% at 26% 22%, ${accentGlow}36 0%, transparent 70%),
              radial-gradient(55% 50% at 78% 78%, rgba(56, 189, 248, 0.18) 0%, transparent 72%),
              linear-gradient(180deg, #060912 0%, #0b1222 100%)
            `,
          }}
        />
      )}
      {/* Adaptive contrast-safe dark scrim + edge vignette */}
      <div
        className="absolute inset-0 transition-opacity duration-200"
        style={{
          background: `
            radial-gradient(85% 80% at 50% 42%, transparent 32%, rgba(4, 7, 17, 0.52) 100%),
            linear-gradient(180deg, rgba(4,7,17,${(clampedDim * 0.84).toFixed(2)}) 0%, rgba(4,7,17,${clampedDim.toFixed(2)}) 55%, rgba(4,7,17,${Math.min(0.92, clampedDim + 0.18).toFixed(2)}) 100%)
          `,
        }}
      />
      {/* Subtle extracted accent wash tying wallpaper into UI chrome */}
      <div
        className="absolute inset-0 opacity-26"
        style={{
          backgroundImage: `
            radial-gradient(55% 42% at 50% -4%, ${accentGlow}66 0%, transparent 72%),
            radial-gradient(48% 36% at 50% 106%, ${accentGlow}33 0%, transparent 74%)
          `,
        }}
      />
    </div>
  );
}

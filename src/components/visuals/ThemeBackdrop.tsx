import { ArcticAuroraSky } from "@/components/visuals/ArcticAuroraSky";
import { useAppStore } from "@/stores/useAppStore";

/**
 * Unified lightweight background renderer supporting all 5 visual themes at flagship craft:
 * - `aurora`: Live WebGL2 24-layer Arctic Aurora + 5-archetype meteor shower
 * - `vinyl_obsidian`: Vinyl Atelier — OLED obsidian + warm vacuum-tube gold halo + rotating grooved sheen (0% WebGL)
 * - `album_glow`: Fluid Mesh Glow — 4 live drifting cover-reactive color orbs + film vignette (0% WebGL)
 * - `matte_slate`: Nordic Studio — diagonal architectural daylight beams + soft matte slate horizon (0% WebGL)
 * - `custom_wallpaper`: Wallpaper Studio 2.0 — static <=1920px EXIF-stripped image + adaptive accent bloom
 *
 * Every CSS animation pauses automatically on window blur (`.xmas-paused`), `.visual-lite`, and reduced-motion.
 */
export function ThemeBackdrop() {
  const themePreset = useAppStore((s) => s.themePreset);
  const visualMode = useAppStore((s) => s.visualMode);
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
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#040507]">
        {/* Warm Hi-Fi vacuum-tube amber top aura */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              radial-gradient(62% 48% at 50% -6%, rgba(245, 192, 107, 0.16) 0%, rgba(217, 119, 87, 0.06) 44%, transparent 74%),
              radial-gradient(45% 40% at 86% 88%, rgba(232, 155, 76, 0.08) 0%, transparent 70%),
              radial-gradient(circle at 50% 44%, rgba(255, 255, 255, 0.025) 0%, #040507 68%)
            `,
          }}
        />
        {/* Subtle rotating conical LP sheen (auto-paused on blur / lite) */}
        {visualMode !== "lite" && (
          <div
            className="theme-vinyl-sheen absolute top-1/2 left-1/2 h-[145vmax] w-[145vmax] -translate-x-1/2 -translate-y-1/2 opacity-22"
            style={{
              backgroundImage:
                "conic-gradient(from 25deg, transparent 0deg, rgba(253, 230, 138, 0.12) 28deg, transparent 70deg, transparent 180deg, rgba(255, 255, 255, 0.06) 215deg, transparent 255deg, transparent 360deg)",
            }}
          />
        )}
        {/* Precision LP concentric micro-grooves */}
        <div
          className="absolute inset-0 opacity-32"
          style={{
            backgroundImage:
              "repeating-radial-gradient(circle at 50% 44%, transparent 0px, transparent 14px, rgba(253, 230, 138, 0.032) 15px, transparent 16px)",
          }}
        />
        {/* Deep brushed edge vignette */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(85% 80% at 50% 46%, transparent 45%, rgba(2, 3, 5, 0.78) 100%)",
          }}
        />
      </div>
    );
  }

  if (themePreset === "album_glow") {
    const primary = activeAurora.primary || "#2dd4bf";
    const secondary = activeAurora.secondary || "#38bdf8";
    const accent = activeAurora.accent || "#818cf8";
    const useMotion = visualMode !== "lite";

    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#060812]">
        {/* Deep ambient base */}
        <div
          className="absolute inset-0 transition-colors duration-1000"
          style={{
            backgroundImage: `linear-gradient(155deg, #060914 0%, #090e1d 52%, #050710 100%)`,
          }}
        />
        {/* 4 drifting cover-reactive fluid mesh orbs */}
        <div
          className={`theme-mesh-orb ${useMotion ? "theme-mesh-orb-a" : ""} absolute -top-[18%] -left-[12%] h-[62vh] w-[62vw] rounded-full opacity-45 blur-[110px] transition-colors duration-1000`}
          style={{
            background: `radial-gradient(circle at 50% 50%, ${primary} 0%, transparent 72%)`,
          }}
        />
        <div
          className={`theme-mesh-orb ${useMotion ? "theme-mesh-orb-b" : ""} absolute top-[6%] -right-[14%] h-[58vh] w-[58vw] rounded-full opacity-38 blur-[120px] transition-colors duration-1000`}
          style={{
            background: `radial-gradient(circle at 50% 50%, ${secondary} 0%, transparent 72%)`,
          }}
        />
        <div
          className={`theme-mesh-orb ${useMotion ? "theme-mesh-orb-c" : ""} absolute -bottom-[22%] left-[22%] h-[60vh] w-[64vw] rounded-full opacity-36 blur-[125px] transition-colors duration-1000`}
          style={{
            background: `radial-gradient(circle at 50% 50%, ${accent} 0%, transparent 72%)`,
          }}
        />
        <div
          className="absolute top-[36%] left-[38%] h-[42vh] w-[42vw] rounded-full opacity-22 blur-[100px] transition-colors duration-1000"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${primary} 0%, transparent 75%)`,
          }}
        />
        {/* Optical contrast veil for effortless text legibility */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(90% 80% at 50% 35%, rgba(6, 9, 18, 0.18) 0%, rgba(4, 6, 14, 0.68) 100%)",
          }}
        />
      </div>
    );
  }

  if (themePreset === "matte_slate") {
    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0c111b]">
        {/* Architectural Nordic skylight gradient */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              radial-gradient(78% 54% at 24% -10%, rgba(147, 197, 253, 0.15) 0%, rgba(125, 211, 252, 0.05) 45%, transparent 74%),
              radial-gradient(62% 52% at 88% 10%, rgba(165, 180, 252, 0.11) 0%, transparent 68%),
              linear-gradient(180deg, #0f1624 0%, #0b101a 52%, #080c14 100%)
            `,
          }}
        />
        {/* Soft diagonal daylight window shafts */}
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "linear-gradient(122deg, transparent 18%, rgba(226, 232, 240, 0.045) 31%, transparent 45%, rgba(147, 197, 253, 0.035) 58%, transparent 72%)",
          }}
        />
        {/* Whisper-fine micro-dot tactile studio paper texture */}
        <div
          className="absolute inset-0 opacity-28"
          style={{
            backgroundImage:
              "radial-gradient(rgba(226, 232, 240, 0.14) 0.75px, transparent 0.75px)",
            backgroundSize: "26px 26px",
          }}
        />
        {/* Calm horizon vignette */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(180deg, rgba(8, 12, 20, 0.05) 0%, rgba(8, 12, 20, 0.12) 60%, rgba(6, 9, 16, 0.65) 100%)",
          }}
        />
      </div>
    );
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

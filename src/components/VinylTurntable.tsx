import { CoverArt } from "@/components/CoverArt";

interface VinylTurntableProps {
  coverUrl?: string;
  coverGradient: string;
  title: string;
  isPlaying: boolean;
  accentHex?: string;
  size?: "md" | "lg";
  lightMode?: boolean;
}

/**
 * Pure CSS/SVG tactile Hi-Fi LP turntable for the `vinyl` Lyrics Stage.
 * - Spins smoothly while playing; pauses immediately on pause, window blur, `visual-lite`, or reduced-motion.
 * - Metallic tonearm articulates cleanly onto the groove when playing and rests back when paused.
 * - Adapts seamlessly between dark Hi-Fi studio plinth and light brushed-silver porcelain deck (`lightMode`).
 */
export function VinylTurntable({
  coverUrl,
  coverGradient,
  title,
  isPlaying,
  accentHex = "#fb7185",
  size = "lg",
  lightMode = false,
}: VinylTurntableProps) {
  const dimClass =
    size === "md" ? "h-64 w-64 sm:h-72 sm:w-72" : "h-72 w-72 sm:h-[336px] sm:w-[336px]";
  const labelClass = size === "md" ? "h-28 w-28 sm:h-32 sm:w-32" : "h-32 w-32 sm:h-40 sm:w-40";

  return (
    <div className="relative flex items-center justify-center pt-5">
      {/* Ambient rim aura matching current cover / theme */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-4 rounded-full blur-3xl transition-colors duration-1000 ${
          lightMode ? "opacity-22" : "opacity-35"
        }`}
        style={{
          background: `radial-gradient(circle, ${accentHex} 0%, transparent 72%)`,
        }}
      />

      {/* Articulated Metallic Tonearm (pivots onto vinyl when playing, lifts back when paused) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 right-5 z-20 origin-[16px_16px] transition-transform duration-700 ease-out sm:right-6"
        style={{
          transform: isPlaying ? "rotate(0deg)" : "rotate(-26deg)",
        }}
      >
        <svg
          viewBox="0 0 92 178"
          className={`h-36 w-20 sm:h-44 sm:w-24 ${
            lightMode
              ? "drop-shadow-[0_10px_14px_rgba(15,23,42,0.22)]"
              : "drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)]"
          }`}
          fill="none"
        >
          <defs>
            <linearGradient id="armMetal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={lightMode ? "#ffffff" : "#f8fafc"} />
              <stop offset="45%" stopColor={lightMode ? "#cbd5e1" : "#cbd5e1"} />
              <stop offset="100%" stopColor={lightMode ? "#475569" : "#64748b"} />
            </linearGradient>
            <radialGradient id="pivotBase" cx="50%" cy="40%" r="55%">
              <stop offset="0%" stopColor={lightMode ? "#ffffff" : "#e2e8f0"} />
              <stop offset="55%" stopColor={lightMode ? "#94a3b8" : "#475569"} />
              <stop offset="100%" stopColor={lightMode ? "#475569" : "#0f172a"} />
            </radialGradient>
          </defs>
          {/* Gimbal pivot base */}
          <circle
            cx="16"
            cy="16"
            r="14"
            fill="url(#pivotBase)"
            stroke={lightMode ? "rgba(15,23,42,0.18)" : "rgba(255,255,255,0.28)"}
            strokeWidth="1.2"
          />
          <circle cx="16" cy="16" r="5" fill="#f8fafc" opacity="0.9" />
          {/* Curved S-arm shaft */}
          <path
            d="M16 18 L24 98 Q26 118 42 134 L54 146"
            stroke="url(#armMetal)"
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Subtle accent collar ring */}
          <rect
            x="44"
            y="136"
            width="12"
            height="5"
            rx="2"
            transform="rotate(44 44 136)"
            fill={accentHex}
            opacity="0.9"
          />
          {/* Headshell cartridge */}
          <path
            d="M49 141 L64 155 L56 164 L41 150 Z"
            fill={lightMode ? "#334155" : "#1e293b"}
            stroke={lightMode ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.35)"}
            strokeWidth="1.2"
          />
          <circle cx="58" cy="157" r="2.2" fill={accentHex} />
        </svg>
      </div>

      {/* Platter Outer Bezel */}
      <div
        className={`relative ${dimClass} rounded-full p-2.5 ${
          lightMode
            ? "bg-gradient-to-br from-[#ffffff] via-[#eef4fb] to-[#cfdceb] shadow-[0_24px_60px_-14px_rgba(15,42,84,0.28)] ring-1 ring-slate-900/12"
            : "bg-gradient-to-br from-white/15 via-slate-900/80 to-black/95 shadow-[0_28px_70px_-14px_rgba(0,0,0,0.88)] ring-1 ring-white/12"
        }`}
      >
        {/* Spinning Vinyl LP Disc */}
        <div
          className={`vinyl-disc-spin ${
            isPlaying ? "" : "vinyl-disc-spin-paused"
          } relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#090a0e]`}
          style={{
            backgroundImage: `
              repeating-radial-gradient(circle at 50% 50%, rgba(255,255,255,0.03) 0px, rgba(0,0,0,0.4) 1.5px, transparent 3px, transparent 5px),
              radial-gradient(circle at 50% 50%, #171922 0%, #090a0f 48%, #040507 100%)
            `,
          }}
        >
          {/* Conical specular reflections across vinyl grooves */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full opacity-55"
            style={{
              backgroundImage:
                "conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.16) 24deg, transparent 56deg, transparent 180deg, rgba(255,255,255,0.11) 208deg, transparent 242deg, transparent 360deg)",
            }}
          />

          {/* Center Album Art Label */}
          <div
            className={`relative ${labelClass} overflow-hidden rounded-full border-[5px] border-[#0b0d13] shadow-[0_0_24px_rgba(0,0,0,0.85)] ring-1 ring-white/20`}
          >
            <CoverArt
              gradient={coverGradient}
              coverUrl={coverUrl}
              title={title}
              size="md"
              rounded="rounded-full"
              className="h-full w-full"
            />
            {/* Center spindle hole */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30 bg-[#07090f] shadow-inner"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact spinning vinyl disc cover used in the `vinyl` PlayerBar style.
 */
export function MiniVinylCover({
  coverUrl,
  coverGradient,
  title,
  isPlaying,
}: {
  coverUrl?: string;
  coverGradient: string;
  title: string;
  isPlaying: boolean;
}) {
  return (
    <div
      className={`vinyl-disc-spin ${
        isPlaying ? "" : "vinyl-disc-spin-paused"
      } relative flex h-12 w-12 items-center justify-center rounded-full bg-[#090b10] p-[7px] shadow-[0_6px_18px_rgba(0,0,0,0.65)] ring-1 ring-white/18`}
      style={{
        backgroundImage:
          "repeating-radial-gradient(circle at 50% 50%, rgba(255,255,255,0.06) 0px, transparent 1.5px, transparent 3.5px)",
      }}
    >
      <CoverArt
        gradient={coverGradient}
        coverUrl={coverUrl}
        title={title}
        size="xs"
        rounded="rounded-full"
        className="h-full w-full"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute h-2 w-2 rounded-full border border-white/35 bg-[#07090f]"
      />
    </div>
  );
}

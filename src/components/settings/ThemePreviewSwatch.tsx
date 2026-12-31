import arcticAuroraFjordUrl from "@/assets/themes/arctic-aurora-fjord.webp";
import fluidSilkBaseUrl from "@/assets/themes/fluid-silk-base.webp";
import seaSaltSkyUrl from "@/assets/themes/sea-salt-sky.webp";
import tokyoRainNightUrl from "@/assets/themes/tokyo-rain-night.webp";
import type { ThemePreset } from "@/types/music";

interface ThemePreviewSwatchProps {
  preset: ThemePreset;
  wallpaperDataUrl?: string | null;
}

/**
 * Unified cinema-grade real artwork previews for all 5 theme cards in Settings.
 * Every card showcases the exact bespoke scene artwork rendered by that living theme.
 */
export function ThemePreviewSwatch({ preset, wallpaperDataUrl }: ThemePreviewSwatchProps) {
  if (preset === "aurora") {
    return (
      <>
        <img
          src={arcticAuroraFjordUrl}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover brightness-[1.06] contrast-[1.05]"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(4, 10, 22, 0.08) 0%, transparent 55%, rgba(3, 6, 14, 0.28) 100%)",
          }}
        />
      </>
    );
  }

  if (preset === "vinyl_obsidian") {
    return (
      <>
        <img
          src={tokyoRainNightUrl}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-[center_42%] blur-[0.5px] brightness-[0.96] contrast-[1.06]"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(125deg, rgba(186, 214, 255, 0.14) 0%, transparent 32%, rgba(255, 255, 255, 0.06) 46%, transparent 60%, rgba(8, 11, 22, 0.34) 100%)",
          }}
        />
        <svg
          viewBox="0 0 120 44"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id="im-prev-drop" cx="35%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.88" />
              <stop offset="32%" stopColor="#fde68a" stopOpacity="0.28" />
              <stop offset="78%" stopColor="#0f172a" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0.52" />
            </radialGradient>
          </defs>
          <ellipse cx="22" cy="20.5" rx="1.6" ry="2.0" fill="url(#im-prev-drop)" opacity="0.88" />
          <ellipse cx="58" cy="18.2" rx="1.4" ry="1.8" fill="url(#im-prev-drop)" opacity="0.82" />
          <ellipse cx="99" cy="24.5" rx="1.6" ry="2.0" fill="url(#im-prev-drop)" opacity="0.88" />
          <circle cx="38" cy="11" r="1.05" fill="url(#im-prev-drop)" opacity="0.8" />
          <circle cx="72" cy="31" r="1.2" fill="url(#im-prev-drop)" opacity="0.82" />
          <circle cx="13" cy="32" r="0.95" fill="url(#im-prev-drop)" opacity="0.75" />
          <circle cx="84" cy="13" r="0.95" fill="url(#im-prev-drop)" opacity="0.78" />
        </svg>
      </>
    );
  }

  if (preset === "album_glow") {
    return (
      <>
        <img
          src={fluidSilkBaseUrl}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover brightness-[1.04] contrast-[1.06]"
        />
        <svg
          viewBox="0 0 120 44"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Sleek translucent vinyl disc peeking from the right to signal cover-reactive playback */}
          <circle
            cx="96"
            cy="23"
            r="14.5"
            fill="rgba(7, 10, 20, 0.78)"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="0.85"
          />
          <circle
            cx="96"
            cy="23"
            r="11"
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="0.6"
          />
          <circle
            cx="96"
            cy="23"
            r="7.8"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="0.6"
          />
          <circle cx="96" cy="23" r="4.4" fill="#2dd4bf" opacity="0.92" />
          <circle cx="96" cy="23" r="1.4" fill="#0b1020" />
        </svg>
      </>
    );
  }

  if (preset === "matte_slate") {
    return (
      <img
        src={seaSaltSkyUrl}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_62%] brightness-[1.02] saturate-[1.06]"
      />
    );
  }

  // `custom_wallpaper`: live miniature of the imported wallpaper, or clean gallery frame illustration
  if (wallpaperDataUrl) {
    return (
      <>
        <img
          src={wallpaperDataUrl}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />
      </>
    );
  }

  return (
    <svg
      viewBox="0 0 120 44"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id="im-prev-wp-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="55%" stopColor="#163747" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      <rect width="120" height="44" fill="url(#im-prev-wp-bg)" />
      <rect
        x="8"
        y="6"
        width="104"
        height="32"
        rx="4"
        fill="rgba(255,255,255,0.05)"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="0.9"
        strokeDasharray="3 2.5"
      />
      <circle cx="32" cy="17" r="4.2" fill="#fbbf24" opacity="0.72" />
      <path d="M14 35 L42 19 L62 30 L80 21 L106 35 Z" fill="rgba(94, 234, 212, 0.34)" />
      <path d="M36 35 L68 23 L106 35 Z" fill="rgba(56, 189, 248, 0.28)" />
    </svg>
  );
}

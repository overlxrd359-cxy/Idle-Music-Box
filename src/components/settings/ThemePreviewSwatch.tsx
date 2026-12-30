import tokyoRainNightUrl from "@/assets/themes/tokyo-rain-night.webp";
import type { ThemePreset } from "@/types/music";

interface ThemePreviewSwatchProps {
  preset: ThemePreset;
  wallpaperDataUrl?: string | null;
}

/**
 * Unified miniature scene artwork previews for all 5 theme cards in Settings.
 * Designed so every card communicates its exact atmosphere at a glance.
 */
export function ThemePreviewSwatch({ preset, wallpaperDataUrl }: ThemePreviewSwatchProps) {
  if (preset === "aurora") {
    return (
      <svg
        viewBox="0 0 120 44"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="im-prev-aurora-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#050b18" />
            <stop offset="68%" stopColor="#0a1f36" />
            <stop offset="100%" stopColor="#0d2a40" />
          </linearGradient>
          <linearGradient id="im-prev-aurora-band1" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.06" />
            <stop offset="35%" stopColor="#2dd4bf" stopOpacity="0.9" />
            <stop offset="72%" stopColor="#38bdf8" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#818cf8" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="im-prev-aurora-band2" x1="0" y1="0" x2="1" y2="0.3">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.05" />
            <stop offset="50%" stopColor="#34d399" stopOpacity="0.72" />
            <stop offset="88%" stopColor="#6366f1" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </linearGradient>
          <filter id="im-prev-aurora-blur" x="-15%" y="-25%" width="130%" height="150%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
        </defs>
        <rect width="120" height="44" fill="url(#im-prev-aurora-sky)" />
        {/* Soft luminous polar aurora curtains */}
        <g filter="url(#im-prev-aurora-blur)">
          <path
            d="M-6 29 C18 11 40 24 64 13 C86 3 102 14 126 8 L126 24 C100 29 84 18 62 28 C38 38 16 26 -6 38 Z"
            fill="url(#im-prev-aurora-band1)"
          />
          <path
            d="M6 22 C32 6 58 17 82 6 C98 -1 110 6 126 2 L126 15 C108 19 96 12 80 20 C56 30 30 18 6 31 Z"
            fill="url(#im-prev-aurora-band2)"
          />
        </g>
        {/* Crisp starfield + shooting meteor */}
        <circle cx="15" cy="8" r="0.8" fill="#e2f8ff" opacity="0.9" />
        <circle cx="31" cy="6" r="0.6" fill="#cbd5e1" opacity="0.7" />
        <circle cx="54" cy="9" r="0.85" fill="#f8fafc" opacity="0.92" />
        <circle cx="76" cy="5" r="0.65" fill="#e0f2fe" opacity="0.8" />
        <circle cx="101" cy="11" r="0.8" fill="#f8fafc" opacity="0.85" />
        <line
          x1="86"
          y1="6"
          x2="98"
          y2="12"
          stroke="#e0f2fe"
          strokeWidth="0.85"
          strokeLinecap="round"
          opacity="0.85"
        />
        {/* Layered arctic mountain silhouette */}
        <path d="M0 44 L0 36 L18 30 L34 35 L54 28 L76 36 L98 29 L120 35 L120 44 Z" fill="#060c19" />
        <path d="M0 44 L0 39 L26 34 L52 39 L84 33 L120 38 L120 44 Z" fill="#03060d" />
      </svg>
    );
  }

  if (preset === "vinyl_obsidian") {
    return (
      <>
        {/* Real Tokyo rainy midnight cityscape softly seen through wet glass */}
        <img
          src={tokyoRainNightUrl}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-[center_42%] blur-[0.7px] brightness-[0.94] contrast-[1.06]"
        />
        {/* Subtle glass condensation mist & diagonal windowpane reflection sheen */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(125deg, rgba(186, 214, 255, 0.14) 0%, transparent 32%, rgba(255, 255, 255, 0.06) 46%, transparent 60%, rgba(8, 11, 22, 0.34) 100%)",
          }}
        />
        {/* Realistic micro water droplets glistening on the glass surface */}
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
          {/* Delicate clear moisture sheen & tiny translucent dew drops */}
          <ellipse cx="22" cy="20.5" rx="1.6" ry="2.0" fill="url(#im-prev-drop)" opacity="0.88" />
          <ellipse cx="58" cy="18.2" rx="1.4" ry="1.8" fill="url(#im-prev-drop)" opacity="0.82" />
          <ellipse cx="99" cy="24.5" rx="1.6" ry="2.0" fill="url(#im-prev-drop)" opacity="0.88" />
          <circle cx="38" cy="11" r="1.05" fill="url(#im-prev-drop)" opacity="0.8" />
          <circle cx="72" cy="31" r="1.2" fill="url(#im-prev-drop)" opacity="0.82" />
          <circle cx="13" cy="32" r="0.95" fill="url(#im-prev-drop)" opacity="0.75" />
          <circle cx="46" cy="35" r="0.9" fill="url(#im-prev-drop)" opacity="0.75" />
          <circle cx="84" cy="13" r="0.95" fill="url(#im-prev-drop)" opacity="0.78" />
        </svg>
      </>
    );
  }

  if (preset === "album_glow") {
    return (
      <svg
        viewBox="0 0 120 44"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="im-prev-silk-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#071022" />
            <stop offset="50%" stopColor="#1b1136" />
            <stop offset="100%" stopColor="#0c0e1d" />
          </linearGradient>
          <linearGradient id="im-prev-silk-wave1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#818cf8" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="im-prev-silk-wave2" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f472b6" stopOpacity="0.78" />
            <stop offset="55%" stopColor="#a78bfa" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.7" />
          </linearGradient>
          <filter id="im-prev-silk-blur" x="-15%" y="-25%" width="130%" height="150%">
            <feGaussianBlur stdDeviation="3.4" />
          </filter>
        </defs>
        <rect width="120" height="44" fill="url(#im-prev-silk-bg)" />
        {/* Soft flowing iridescent liquid silk folds */}
        <g filter="url(#im-prev-silk-blur)">
          <path
            d="M-8 36 C16 14 38 30 62 12 C82 -2 102 18 128 6 L128 26 C102 38 82 18 62 32 C38 46 16 28 -8 46 Z"
            fill="url(#im-prev-silk-wave1)"
          />
          <path
            d="M-8 18 C22 2 44 20 70 8 C92 -2 108 10 128 2 L128 15 C106 25 90 12 68 23 C44 34 20 15 -8 30 Z"
            fill="url(#im-prev-silk-wave2)"
          />
        </g>
        {/* Sleek vinyl disc peeking from the right */}
        <circle
          cx="95"
          cy="23"
          r="15.5"
          fill="rgba(7, 10, 20, 0.78)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="0.85"
        />
        <circle
          cx="95"
          cy="23"
          r="12"
          fill="none"
          stroke="rgba(255,255,255,0.13)"
          strokeWidth="0.6"
        />
        <circle
          cx="95"
          cy="23"
          r="8.6"
          fill="none"
          stroke="rgba(255,255,255,0.15)"
          strokeWidth="0.6"
        />
        <circle cx="95" cy="23" r="4.8" fill="#f472b6" opacity="0.92" />
        <circle cx="95" cy="23" r="1.5" fill="#0b1020" />
      </svg>
    );
  }

  if (preset === "matte_slate") {
    return (
      <svg
        viewBox="0 0 120 44"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="im-prev-seasalt-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b8ef0" />
            <stop offset="68%" stopColor="#7bc3fb" />
            <stop offset="100%" stopColor="#dff3ff" />
          </linearGradient>
          <radialGradient id="im-prev-seasalt-sun" cx="16%" cy="14%" r="48%">
            <stop offset="0%" stopColor="#fffdf2" stopOpacity="0.72" />
            <stop offset="48%" stopColor="#e8f6ff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#7bc3fb" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="120" height="35" fill="url(#im-prev-seasalt-sky)" />
        {/* Seamless soft sunlit upper-left solar bloom (zero hard ring) */}
        <rect width="120" height="35" fill="url(#im-prev-seasalt-sun)" />
        {/* Distant left horizon cloud bank */}
        <path d="M-2 34 C8 25 22 24 31 28 C38 24 48 26 54 34 Z" fill="rgba(244, 250, 255, 0.82)" />
        {/* Sculpted right cumulus tower — cool periwinkle shadow base */}
        <path
          d="M54 35 C58 26 66 24 72 25 C76 16 88 12 96 15 C101 8 112 9 116 16 C121 17 124 23 124 35 Z"
          fill="#8bb5e2"
        />
        {/* Sculpted right cumulus tower — sunlit ivory crown */}
        <path
          d="M58 34 C61 27 68 25 74 26 C77 16 88 11 96 14 C101 7 111 8 115 15 C119 16 122 21 122 30 C112 29 102 27 92 29 C81 28 70 31 58 34 Z"
          fill="#fffdf8"
        />
        {/* Shimmering ocean horizon + golden sea glints */}
        <rect x="0" y="34" width="120" height="10" fill="rgba(34, 114, 198, 0.9)" />
        <rect x="0" y="33.5" width="120" height="1.6" fill="rgba(232, 246, 255, 0.72)" />
        <line
          x1="16"
          y1="37.5"
          x2="34"
          y2="37.5"
          stroke="rgba(255, 250, 224, 0.82)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <line
          x1="22"
          y1="40.5"
          x2="44"
          y2="40.5"
          stroke="rgba(255, 250, 224, 0.56)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <line
          x1="76"
          y1="38.5"
          x2="96"
          y2="38.5"
          stroke="rgba(220, 242, 255, 0.48)"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </svg>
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

/**
 * Mini wireframe SVG previews for Settings -> Player Style Studio
 * ("02 Make it visual" — show the layout instead of describing it in paragraphs).
 */
import type { LyricsStageStyle, PlayerBarStyle, VisualMode } from "@/types/music";

export function PlayerBarWireframe({ style, active }: { style: PlayerBarStyle; active: boolean }) {
  const accent = active ? "var(--theme-accent)" : "currentColor";
  return (
    <svg viewBox="0 0 120 46" className="h-11 w-full" fill="none" aria-hidden="true">
      {/* Window canvas frame */}
      <rect
        x="1"
        y="1"
        width="118"
        height="44"
        rx="6"
        className="fill-white/[0.03] stroke-white/12"
        strokeWidth="1"
      />
      {style === "classic" && (
        <>
          <rect x="2" y="29" width="116" height="15" rx="3" className="fill-white/10" />
          <line x1="2" y1="29" x2="72" y2="29" stroke={accent} strokeWidth="1.6" />
          <rect x="7" y="33" width="7" height="7" rx="1.8" className="fill-white/35" />
          <rect x="17" y="35" width="16" height="2.2" rx="1" className="fill-white/30" />
          <circle cx="60" cy="36.5" r="3.4" fill={accent} />
          <rect x="96" y="35.5" width="16" height="2" rx="1" className="fill-white/25" />
        </>
      )}
      {style === "floating" && (
        <>
          <rect
            x="20"
            y="27"
            width="80"
            height="13"
            rx="5.5"
            className="fill-white/12 stroke-white/20"
            strokeWidth="0.9"
          />
          <line
            x1="27"
            y1="27.5"
            x2="66"
            y2="27.5"
            stroke={accent}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <rect x="25" y="30.5" width="6" height="6" rx="1.6" className="fill-white/35" />
          <rect x="34" y="32.5" width="13" height="2" rx="1" className="fill-white/30" />
          <circle cx="60" cy="33.5" r="3" fill={accent} />
          <rect x="82" y="32.5" width="12" height="2" rx="1" className="fill-white/25" />
        </>
      )}
      {style === "vinyl" && (
        <>
          <rect x="2" y="27" width="116" height="17" rx="3" className="fill-white/10" />
          <circle
            cx="12"
            cy="35.5"
            r="4.5"
            className="fill-white/22 stroke-white/40"
            strokeWidth="1"
          />
          <circle cx="12" cy="35.5" r="1.4" fill={accent} />
          <rect x="20" y="34" width="13" height="2.2" rx="1" className="fill-white/30" />
          <circle cx="60" cy="32.5" r="2.8" fill={accent} />
          <rect x="40" y="38.5" width="40" height="2" rx="1" className="fill-white/18" />
          <rect x="40" y="38.5" width="24" height="2" rx="1" fill={accent} />
          <rect x="98" y="34.5" width="14" height="2" rx="1" className="fill-white/25" />
        </>
      )}
    </svg>
  );
}

export function LyricsStageWireframe({
  style,
  active,
}: {
  style: LyricsStageStyle;
  active: boolean;
}) {
  const accent = active ? "var(--theme-accent)" : "currentColor";
  return (
    <svg viewBox="0 0 96 58" className="h-12 w-full" fill="none" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="94"
        height="56"
        rx="6"
        className="fill-white/[0.03] stroke-white/12"
        strokeWidth="1"
      />
      {style === "editorial" && (
        <>
          <rect x="10" y="13" width="26" height="26" rx="4" className="fill-white/22" />
          <rect x="14" y="44" width="18" height="2.2" rx="1" fill={accent} />
          <rect x="46" y="15" width="32" height="3" rx="1.5" className="fill-white/18" />
          <rect x="46" y="24" width="38" height="4.2" rx="2" fill={accent} />
          <rect x="46" y="34" width="28" height="3" rx="1.5" className="fill-white/20" />
          <rect x="46" y="42" width="22" height="2.5" rx="1.2" className="fill-white/12" />
        </>
      )}
      {style === "vinyl" && (
        <>
          <circle
            cx="25"
            cy="28"
            r="14"
            className="fill-white/14 stroke-white/30"
            strokeWidth="1.2"
          />
          <circle cx="25" cy="28" r="5" fill={accent} opacity="0.85" />
          <line
            x1="36"
            y1="12"
            x2="31"
            y2="24"
            stroke="currentColor"
            strokeOpacity="0.65"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <rect x="49" y="17" width="30" height="3" rx="1.5" className="fill-white/18" />
          <rect x="49" y="26" width="36" height="4.2" rx="2" fill={accent} />
          <rect x="49" y="36" width="26" height="3" rx="1.5" className="fill-white/20" />
        </>
      )}
      {style === "focus" && (
        <>
          <rect x="26" y="14" width="44" height="3" rx="1.5" className="fill-white/16" />
          <rect x="16" y="24" width="64" height="5.5" rx="2.5" fill={accent} />
          <rect x="28" y="35" width="40" height="3" rx="1.5" className="fill-white/18" />
          <rect x="30" y="47" width="36" height="4" rx="2" className="fill-white/14" />
        </>
      )}
      {style === "coverflow" && (
        <>
          <rect x="10" y="17" width="16" height="22" rx="3" className="fill-white/12" />
          <rect
            x="23"
            y="12"
            width="24"
            height="30"
            rx="4"
            className="fill-white/24"
            stroke={accent}
            strokeWidth="1.2"
          />
          <rect x="44" y="17" width="16" height="22" rx="3" className="fill-white/12" />
          <rect x="66" y="19" width="20" height="3" rx="1.5" className="fill-white/18" />
          <rect x="66" y="27" width="22" height="4" rx="2" fill={accent} />
          <rect x="66" y="36" width="16" height="3" rx="1.5" className="fill-white/18" />
        </>
      )}
    </svg>
  );
}

export function VisualModeGlyph({ mode, active }: { mode: VisualMode; active: boolean }) {
  const accent = active ? "var(--theme-accent)" : "currentColor";
  return (
    <svg viewBox="0 0 64 26" className="h-6 w-14" fill="none" aria-hidden="true">
      {mode === "full" && (
        <>
          <path
            d="M4 18 C14 6, 26 22, 38 10 C46 2, 54 14, 60 8"
            stroke={accent}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M6 22 C18 14, 32 24, 46 16 C52 12, 57 18, 60 15"
            stroke={accent}
            strokeOpacity="0.4"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
      {mode === "balanced" && (
        <>
          <rect
            x="6"
            y="4"
            width="52"
            height="18"
            rx="4"
            stroke={accent}
            strokeWidth="1.4"
            strokeOpacity="0.8"
          />
          <path d="M12 18 L24 10 L35 16 L44 11 L52 18 Z" fill={accent} fillOpacity="0.32" />
        </>
      )}
      {mode === "lite" && (
        <>
          <rect x="6" y="6" width="52" height="14" rx="4" fill={accent} fillOpacity="0.2" />
          <line
            x1="16"
            y1="13"
            x2="48"
            y2="13"
            stroke={accent}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

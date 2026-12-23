import type { CSSProperties } from "react";

interface FairyBulb {
  cx: number;
  cy: number;
  color: string;
  glow: string;
  dur: string;
  delay: string;
}

// Refined Nordic Aurora Christmas palette: champagne gold, aurora mint, glacier sky, soft berry crimson
const BULB_PALETTE: Array<{ color: string; glow: string }> = [
  { color: "#fde68a", glow: "rgba(253, 230, 138, 0.72)" },
  { color: "#5eead4", glow: "rgba(94, 234, 212, 0.70)" },
  { color: "#fb7185", glow: "rgba(251, 113, 133, 0.72)" },
  { color: "#7dd3fc", glow: "rgba(125, 211, 252, 0.70)" },
  { color: "#fef3c7", glow: "rgba(254, 243, 199, 0.70)" },
];

const BULBS: FairyBulb[] = Array.from({ length: 20 }, (_, i) => {
  const step = 1200 / 20;
  const cx = Math.round(step * i + step * 0.5);
  // Subtle scalloped catenary sag repeating every 240 units
  const local = ((cx % 240) / 240) * Math.PI;
  const cy = Number((4 + Math.sin(local) * 8.5).toFixed(1));
  const palette = BULB_PALETTE[i % BULB_PALETTE.length];
  return {
    cx,
    cy,
    color: palette.color,
    glow: palette.glow,
    dur: `${(3.1 + ((i * 7) % 5) * 0.42).toFixed(2)}s`,
    delay: `${((i * 0.37) % 2.8).toFixed(2)}s`,
  };
});

/**
 * Delicate Nordic fairy-light garland hanging along the lower edge of Navbar.
 * Strictly pointer-events-none so it never interferes with drag regions or navigation buttons.
 */
export function TopbarFairyLights() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -bottom-[15px] z-20 h-[18px] overflow-hidden"
    >
      <svg viewBox="0 0 1200 22" preserveAspectRatio="none" className="h-full w-full" fill="none">
        {/* Subtle scalloped pine-dark wire */}
        <path
          d="M 0 3 Q 120 17 240 3 Q 360 17 480 3 Q 600 17 720 3 Q 840 17 960 3 Q 1080 17 1200 3"
          stroke="rgba(148, 163, 184, 0.24)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {BULBS.map((b) => {
          const style = {
            "--xmas-dur": b.dur,
            "--xmas-delay": b.delay,
          } as CSSProperties;
          return (
            <g key={b.cx} className="xmas-bulb" style={style}>
              {/* Soft outer halo */}
              <circle cx={b.cx} cy={b.cy + 3.2} r="6.2" fill={b.glow} opacity="0.24" />
              {/* Tiny socket cap */}
              <rect
                x={b.cx - 1.3}
                y={b.cy - 0.5}
                width="2.6"
                height="2.1"
                rx="0.6"
                fill="rgba(226, 232, 240, 0.55)"
              />
              {/* Warm luminous bulb */}
              <ellipse cx={b.cx} cy={b.cy + 3.4} rx="2.3" ry="3.1" fill={b.color} />
              {/* Specular pinpoint */}
              <circle cx={b.cx - 0.6} cy={b.cy + 2.5} r="0.7" fill="#ffffff" opacity="0.85" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

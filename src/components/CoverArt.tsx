interface CoverArtProps {
  gradient: string;
  title: string;
  subtitle?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  rounded?: string;
  /** YesPlayMusic signature blurred cover-colored ambient shadow beneath the artwork */
  ambientShadow?: boolean;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Editorial indie-record style album sleeve (replaces plastic icon placeholders
 * until Phase 3 loads real NetEase Cloud Music high-res album photography).
 */
export function CoverArt({
  gradient,
  title,
  subtitle,
  size = "md",
  className = "",
  rounded = "rounded-xl",
  ambientShadow = false,
}: CoverArtProps) {
  const hash = hashString(title);
  const variant = hash % 5;
  const showEditorialLabel = size === "lg" || size === "xl";
  const isTiny = size === "xs";

  return (
    <div className={`relative ${className}`}>
      {/* YesPlayMusic signature soft color-bleed ambient shadow */}
      {ambientShadow && (
        <div
          className={`pointer-events-none absolute inset-1 translate-y-2.5 scale-[0.94] opacity-45 blur-xl transition-all duration-300 group-hover:translate-y-3 group-hover:opacity-70 ${rounded}`}
          style={{ background: gradient }}
        />
      )}

      {/* Main sleeve */}
      <div
        className={`relative h-full w-full overflow-hidden select-none ${rounded}`}
        style={{
          background: gradient,
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16)",
        }}
      >
        {/* Bespoke gallery-grade minimalist SVG artwork */}
        {!isTiny && (
          <svg
            viewBox="0 0 200 200"
            className="pointer-events-none absolute inset-0 h-full w-full"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <radialGradient id={`orb-${hash}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
                <stop offset="55%" stopColor="rgba(255,255,255,0.12)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </radialGradient>
              <linearGradient id={`slit-${hash}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.32)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
            </defs>

            {variant === 0 && (
              /* Eclipse / Atmospheric Horizon */
              <>
                <circle cx="132" cy="72" r="56" fill={`url(#orb-${hash})`} />
                <circle
                  cx="132"
                  cy="72"
                  r="34"
                  fill="rgba(5,8,16,0.55)"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="0.7"
                />
                <line
                  x1="0"
                  y1="142"
                  x2="200"
                  y2="142"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="0.7"
                />
              </>
            )}

            {variant === 1 && (
              /* Architectural Light Slit & Concentric Precision Arcs */
              <>
                <rect
                  x="28"
                  y="24"
                  width="64"
                  height="152"
                  rx="32"
                  fill={`url(#slit-${hash})`}
                />
                <circle
                  cx="145"
                  cy="140"
                  r="64"
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="0.8"
                />
                <circle
                  cx="145"
                  cy="140"
                  r="42"
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="0.8"
                />
              </>
            )}

            {variant === 2 && (
              /* Polar Horizon Waves */
              <>
                <path
                  d="M0 120 Q 55 88, 110 116 T 200 102 L 200 200 L 0 200 Z"
                  fill="rgba(4,7,14,0.38)"
                />
                <path
                  d="M0 144 Q 65 118, 128 142 T 200 130 L 200 200 L 0 200 Z"
                  fill="rgba(4,7,14,0.48)"
                />
                <circle cx="62" cy="58" r="24" fill={`url(#orb-${hash})`} />
              </>
            )}

            {variant === 3 && (
              /* Minimalist Bauhaus Diagonal Split */
              <>
                <polygon
                  points="0,200 200,40 200,200"
                  fill="rgba(0,0,0,0.28)"
                />
                <circle
                  cx="82"
                  cy="92"
                  r="42"
                  fill="none"
                  stroke="rgba(255,255,255,0.24)"
                  strokeWidth="0.9"
                />
                <circle cx="82" cy="92" r="14" fill="rgba(255,255,255,0.22)" />
              </>
            )}

            {variant === 4 && (
              /* Nordic Soundwave Stripes */
              <>
                <circle cx="100" cy="86" r="58" fill={`url(#orb-${hash})`} />
                <line x1="26" y1="138" x2="174" y2="138" stroke="rgba(255,255,255,0.2)" strokeWidth="0.7" />
                <line x1="26" y1="146" x2="140" y2="146" stroke="rgba(255,255,255,0.14)" strokeWidth="0.7" />
                <line x1="26" y1="154" x2="108" y2="154" stroke="rgba(255,255,255,0.1)" strokeWidth="0.7" />
              </>
            )}
          </svg>
        )}

        {/* Subtle photographic matte vignette & specular corner */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(160deg, rgba(255,255,255,0.12) 0%, transparent 38%, rgba(0,0,0,0.42) 100%)",
          }}
        />

        {showEditorialLabel && (
          <div className="pointer-events-none absolute inset-x-4 bottom-3.5">
            <p className="truncate text-[13px] font-semibold tracking-tight text-white/95 drop-shadow">
              {title}
            </p>
            {subtitle && (
              <p className="truncate text-[11px] font-medium text-white/60">
                {subtitle}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from "react";

interface CoverArtProps {
  gradient: string;
  coverUrl?: string;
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
 * Renders real NetEase Cloud Music HD artwork when `coverUrl` is available,
 * with YesPlayMusic's signature blurred artwork ambient shadow beneath it.
 * Falls back gracefully to a gallery-grade editorial sleeve offline.
 */
export function CoverArt({
  gradient,
  coverUrl,
  title,
  subtitle,
  size = "md",
  className = "",
  rounded = "rounded-xl",
  ambientShadow = false,
}: CoverArtProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const hasRealImg = Boolean(coverUrl && !imgFailed);

  // Request appropriately sized thumbnail from NetEase CDN to keep RAM minimal!
  const optimizedUrl =
    hasRealImg && coverUrl
      ? coverUrl.includes("?")
        ? coverUrl
        : `${coverUrl}?param=${size === "xs" ? "120y120" : size === "sm" ? "200y200" : size === "xl" ? "640y640" : "400y400"}`
      : undefined;

  const hash = hashString(title);
  const variant = hash % 5;
  const showEditorialLabel = !hasRealImg && (size === "lg" || size === "xl");
  const isTiny = size === "xs";

  return (
    <div className={`relative ${className}`}>
      {/* YesPlayMusic signature soft cover-colored ambient shadow */}
      {ambientShadow &&
        (optimizedUrl ? (
          <img
            src={optimizedUrl}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className={`pointer-events-none absolute inset-2 translate-y-2 scale-[0.94] object-cover opacity-50 blur-xl transition-all duration-300 group-hover:translate-y-2.5 group-hover:opacity-75 ${rounded}`}
          />
        ) : (
          <div
            className={`pointer-events-none absolute inset-2 translate-y-2 scale-[0.94] opacity-45 blur-xl transition-all duration-300 group-hover:translate-y-2.5 group-hover:opacity-70 ${rounded}`}
            style={{ background: gradient }}
          />
        ))}

      {/* Main sleeve */}
      <div
        className={`relative h-full w-full overflow-hidden select-none ${rounded}`}
        style={{
          background: gradient,
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14)",
        }}
      >
        {optimizedUrl ? (
          <img
            src={optimizedUrl}
            alt={title}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className={`h-full w-full object-cover transition duration-500 ease-out ${
              ambientShadow ? "group-hover:scale-[1.035]" : ""
            }`}
          />
        ) : (
          <>
            {!isTiny && (
              <svg
                viewBox="0 0 200 200"
                className="pointer-events-none absolute inset-0 h-full w-full"
                preserveAspectRatio="xMidYMid slice"
              >
                <defs>
                  <radialGradient id={`orb-${hash}`} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.5)" />
                    <stop offset="55%" stopColor="rgba(255,255,255,0.12)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                  </radialGradient>
                </defs>
                {variant === 0 && (
                  <>
                    <circle cx="132" cy="72" r="56" fill={`url(#orb-${hash})`} />
                    <circle cx="132" cy="72" r="34" fill="rgba(5,8,16,0.55)" />
                  </>
                )}
                {variant === 1 && (
                  <>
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
                  <>
                    <path
                      d="M0 120 Q 55 88, 110 116 T 200 102 L 200 200 L 0 200 Z"
                      fill="rgba(4,7,14,0.38)"
                    />
                    <circle cx="62" cy="58" r="24" fill={`url(#orb-${hash})`} />
                  </>
                )}
                {variant === 3 && (
                  <>
                    <polygon points="0,200 200,40 200,200" fill="rgba(0,0,0,0.28)" />
                    <circle
                      cx="82"
                      cy="92"
                      r="42"
                      fill="none"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="0.9"
                    />
                  </>
                )}
                {variant === 4 && (
                  <>
                    <circle cx="100" cy="86" r="58" fill={`url(#orb-${hash})`} />
                    <line
                      x1="26"
                      y1="138"
                      x2="174"
                      y2="138"
                      stroke="rgba(255,255,255,0.2)"
                      strokeWidth="0.7"
                    />
                    <line
                      x1="26"
                      y1="146"
                      x2="140"
                      y2="146"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="0.7"
                    />
                  </>
                )}
              </svg>
            )}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(160deg, rgba(255,255,255,0.12) 0%, transparent 38%, rgba(0,0,0,0.42) 100%)",
              }}
            />
          </>
        )}

        {showEditorialLabel && (
          <div className="pointer-events-none absolute inset-x-4 bottom-3.5">
            <p className="truncate text-[13px] font-semibold tracking-tight text-white/95 drop-shadow">
              {title}
            </p>
            {subtitle && (
              <p className="truncate text-[11px] font-medium text-white/60">{subtitle}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

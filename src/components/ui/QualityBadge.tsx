import { resolveNotableQualityBadge } from "@/lib/uiHelpers";

interface QualityBadgeProps {
  qualityTag?: string | null;
  isTrial?: boolean;
  className?: string;
}

/**
 * Rule 07: Renders a quiet badge ONLY for high-value or abnormal track quality
 * (Hi-Res / lossless / trial). Returns null for routine HQ/local tracks.
 */
export function QualityBadge({ qualityTag, isTrial, className = "" }: QualityBadgeProps) {
  const badge = resolveNotableQualityBadge(qualityTag, isTrial);
  if (!badge) return null;

  return (
    <span
      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide ${
        badge.tone === "amber" ? "bg-amber-500/18 text-amber-300" : "theme-accent-subtle"
      } ${className}`}
    >
      {badge.label}
    </span>
  );
}

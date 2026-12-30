import { Play } from "lucide-react";

/**
 * Minimal 3-bar pure CSS audio rhythm indicator ("02 Make it visual").
 * Replaces static track numbers on the actively playing track row.
 * Automatically pauses when paused, window loses focus (`.xmas-paused`),
 * `.visual-lite`, or `prefers-reduced-motion`.
 */
export function PlayingEqualizer({
  isPlaying,
  className = "",
}: {
  isPlaying: boolean;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={isPlaying ? "正在播放" : "已暂停"}
      className={`inline-flex h-3.5 w-4 items-end justify-center gap-[2px] ${
        isPlaying ? "eq-playing" : "eq-paused"
      } ${className}`}
    >
      <span className="eq-bar eq-bar-1 theme-progress-fill w-[2px] rounded-full" />
      <span className="eq-bar eq-bar-2 theme-progress-fill w-[2px] rounded-full" />
      <span className="eq-bar eq-bar-3 theme-progress-fill w-[2px] rounded-full" />
    </span>
  );
}

/**
 * Numbered track index cell:
 * - Active row: displays live `<PlayingEqualizer>`
 * - Inactive row: quiet monospace index at rest, swaps to a crisp `<Play>` glyph on row hover
 */
export function TrackIndexCell({
  index,
  active,
  isPlaying,
  highlightTop = false,
}: {
  index: number;
  active: boolean;
  isPlaying: boolean;
  highlightTop?: boolean;
}) {
  if (active) {
    return (
      <span className="flex w-6 shrink-0 items-center justify-end">
        <PlayingEqualizer isPlaying={isPlaying} />
      </span>
    );
  }

  return (
    <span className="relative flex h-4 w-6 shrink-0 items-center justify-end font-mono text-xs tabular-nums">
      <span
        className={`transition-opacity duration-150 group-hover:opacity-0 ${
          highlightTop ? "theme-accent-text font-bold" : "text-white/35"
        }`}
      >
        {index}
      </span>
      <Play
        aria-hidden="true"
        className="absolute right-0 h-3.5 w-3.5 fill-current text-white opacity-0 transition-opacity duration-150 group-hover:opacity-90"
      />
    </span>
  );
}

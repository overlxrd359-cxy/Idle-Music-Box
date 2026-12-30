import { useMemo, useState } from "react";
import { formatTime } from "@/lib/format";
import { generateWaveformHeights } from "@/lib/uiHelpers";

interface WaveformSeekbarProps {
  seed: string;
  positionSecs: number;
  durationSecs: number;
  onSeek: (secs: number) => void;
  barCount?: number;
  className?: string;
}

/**
 * Pure CSS/SVG deterministic soundscape waveform seekbar
 * (inspired by xiaxia-motion-library #33-01 & #40-46).
 * Zero audio FFT overhead, 0% idle GPU, tactile hover scrub preview.
 */
export function WaveformSeekbar({
  seed,
  positionSecs,
  durationSecs,
  onSeek,
  barCount = 44,
  className = "",
}: WaveformSeekbarProps) {
  const [draggingPos, setDraggingPos] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState<number | null>(null);

  const bars = useMemo(
    () =>
      generateWaveformHeights(seed, barCount).map((height, idx) => ({
        id: `${seed}-b-${idx + 1}`,
        pos: (idx + 0.5) / barCount,
        heightPx: Math.round(height * 24),
      })),
    [seed, barCount],
  );
  const safeDuration = Math.max(0.1, durationSecs);
  const displayPos = draggingPos ?? positionSecs;
  const progressRatio = Math.min(1, Math.max(0, displayPos / safeDuration));

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span className="w-9 font-mono text-[11px] tabular-nums text-white/55">
        {formatTime(displayPos)}
      </span>

      <div
        className="group relative flex h-8 flex-1 cursor-pointer items-center gap-[2.5px]"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
          setHoverPct(pct);
        }}
        onMouseLeave={() => setHoverPct(null)}
      >
        {bars.map((bar) => {
          const played = bar.pos <= progressRatio;
          const hovered = hoverPct !== null && bar.pos <= hoverPct;
          return (
            <span
              key={bar.id}
              aria-hidden="true"
              className={`flex-1 rounded-full transition-colors duration-150 ${
                played ? "theme-waveform-played" : hovered ? "bg-white/45" : "bg-white/16"
              }`}
              style={{ height: `${bar.heightPx}px` }}
            />
          );
        })}

        {hoverPct !== null && (
          <div
            className="pointer-events-none absolute -top-7 z-30 -translate-x-1/2 rounded-md border border-white/12 bg-slate-950/92 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-white shadow-lg"
            style={{ left: `${hoverPct * 100}%` }}
          >
            {formatTime(hoverPct * safeDuration)}
          </div>
        )}

        <input
          type="range"
          min={0}
          max={safeDuration}
          step={0.1}
          value={Math.min(displayPos, safeDuration)}
          onChange={(e) => setDraggingPos(Number(e.target.value))}
          onMouseUp={() => {
            if (draggingPos !== null) {
              onSeek(draggingPos);
              setDraggingPos(null);
            }
          }}
          onTouchEnd={() => {
            if (draggingPos !== null) {
              onSeek(draggingPos);
              setDraggingPos(null);
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label="播放进度"
        />
      </div>

      <span className="w-9 text-right font-mono text-[11px] tabular-nums text-white/55">
        {formatTime(safeDuration)}
      </span>
    </div>
  );
}

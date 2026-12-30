import { useState } from "react";

export interface SliderTick {
  value: number;
  label: string;
}

interface PrecisionSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
  ariaLabel: string;
  ticks?: ReadonlyArray<SliderTick>;
  formatPreview?: (value: number) => string;
  className?: string;
}

/**
 * Refined tactile slider (inspired by xiaxia-motion-library #33-03 glass lens & #33-05 magnetic snap).
 * Backed by a native range input for complete keyboard/touch accessibility,
 * styled with a quiet hairline track, single theme-accent fill, and spring-damped thumb.
 */
export function PrecisionSlider({
  value,
  min,
  max,
  step = 0.01,
  onChange,
  onCommit,
  ariaLabel,
  ticks,
  formatPreview,
  className = "",
}: PrecisionSliderProps) {
  const [dragging, setDragging] = useState(false);
  const span = Math.max(1e-6, max - min);
  const pct = Math.min(100, Math.max(0, ((value - min) / span) * 100));

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="group relative flex h-6 items-center">
        {/* Background track */}
        <div className="relative h-1.5 w-full rounded-full bg-white/12 transition-[height] duration-150 group-hover:h-2">
          {/* Active fill */}
          <div
            className={`theme-progress-fill h-full rounded-full ${dragging ? "" : "transition-[width] duration-75"}`}
            style={{ width: `${pct}%` }}
          />

          {/* Discrete magnetic tick dots */}
          {ticks?.map((tick) => {
            const tPct = Math.min(100, Math.max(0, ((tick.value - min) / span) * 100));
            const active = value >= tick.value - 1e-4;
            return (
              <span
                key={tick.value}
                aria-hidden="true"
                className={`pointer-events-none absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors ${
                  active ? "bg-white/90" : "bg-white/30"
                }`}
                style={{ left: `${tPct}%` }}
              />
            );
          })}
        </div>

        {/* Floating glass preview bubble while dragging */}
        {dragging && formatPreview && (
          <div
            className="pointer-events-none absolute -top-7 z-20 -translate-x-1/2 rounded-md border border-white/12 bg-slate-950/92 px-2 py-0.5 font-mono text-[10px] font-semibold text-white shadow-lg"
            style={{ left: `${pct}%` }}
          >
            {formatPreview(value)}
          </div>
        )}

        {/* Tactile thumb */}
        <span
          aria-hidden="true"
          className={`slider-thumb pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-150 ${
            dragging ? "scale-120" : "scale-95 group-hover:scale-110"
          }`}
          style={{ left: `${pct}%` }}
        />

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={Math.min(max, Math.max(min, value))}
          aria-label={ariaLabel}
          onPointerDown={() => setDragging(true)}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerUp={() => {
            setDragging(false);
            onCommit?.(value);
          }}
          onBlur={() => setDragging(false)}
          onKeyUp={() => onCommit?.(value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>

      {/* Clickable tick labels */}
      {ticks && ticks.length > 0 && (
        <div className="flex items-center justify-between px-0.5">
          {ticks.map((tick) => {
            const selected = Math.abs(value - tick.value) < 0.05;
            return (
              <button
                key={tick.value}
                type="button"
                onClick={() => {
                  onChange(tick.value);
                  onCommit?.(tick.value);
                }}
                className={`cursor-pointer rounded px-1 py-0.5 font-mono text-[10px] transition ${
                  selected ? "theme-accent-text font-bold" : "text-white/40 hover:text-white/80"
                }`}
              >
                {tick.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

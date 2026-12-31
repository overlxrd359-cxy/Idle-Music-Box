import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";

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
  magneticSnap?: boolean;
  className?: string;
}

function quantize(raw: number, min: number, max: number, step: number): number {
  const clamped = Math.min(max, Math.max(min, raw));
  if (step <= 0) return clamped;
  const snapped = min + Math.round((clamped - min) / step) * step;
  const decimals = Math.max(0, (step.toString().split(".")[1] ?? "").length);
  return Number(Math.min(max, Math.max(min, snapped)).toFixed(decimals));
}

/**
 * Tactile horizontal slider with native Pointer Capture (zero `<input type="range">` jank),
 * cached track geometry during drag, optional magnetic tick snapping, floating glass readout,
 * and full keyboard accessibility.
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
  magneticSnap = true,
  className = "",
}: PrecisionSliderProps) {
  const [dragging, setDragging] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const trackRectRef = useRef<DOMRect | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const latestValueRef = useRef(value);
  latestValueRef.current = value;

  const span = Math.max(1e-6, max - min);
  const clampedVal = Math.min(max, Math.max(min, value));
  const pct = Math.min(100, Math.max(0, ((clampedVal - min) / span) * 100));

  const valueFromClientX = (clientX: number): number => {
    const rect = trackRectRef.current ?? trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return latestValueRef.current;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const raw = min + ratio * span;

    // Gentle magnetic snap within 3% of track width around any discrete tick
    if (magneticSnap && ticks && ticks.length > 0) {
      const snapRadius = span * 0.03;
      let nearest: SliderTick | null = null;
      let bestDist = snapRadius;
      for (const tick of ticks) {
        const d = Math.abs(raw - tick.value);
        if (d <= bestDist) {
          bestDist = d;
          nearest = tick;
        }
      }
      if (nearest) {
        return quantize(nearest.value, min, max, step);
      }
    }

    return quantize(raw, min, max, step);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    const el = trackRef.current;
    if (el) {
      trackRectRef.current = el.getBoundingClientRect();
      el.setPointerCapture(e.pointerId);
      el.focus({ preventScroll: true });
    }
    activePointerIdRef.current = e.pointerId;
    setDragging(true);
    const next = valueFromClientX(e.clientX);
    if (next !== latestValueRef.current) {
      latestValueRef.current = next;
      onChange(next);
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    const next = valueFromClientX(e.clientX);
    if (next !== latestValueRef.current) {
      latestValueRef.current = next;
      onChange(next);
    }
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    if (trackRef.current?.hasPointerCapture(e.pointerId)) {
      trackRef.current.releasePointerCapture(e.pointerId);
    }
    activePointerIdRef.current = null;
    trackRectRef.current = null;
    setDragging(false);
    onCommit?.(latestValueRef.current);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const coarse = Math.max(step, Number((span / 10).toFixed(2)));
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = clampedVal + step;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = clampedVal - step;
    else if (e.key === "PageUp") next = clampedVal + coarse;
    else if (e.key === "PageDown") next = clampedVal - coarse;
    else if (e.key === "Home") next = min;
    else if (e.key === "End") next = max;
    if (next !== null) {
      e.preventDefault();
      const q = quantize(next, min, max, step);
      latestValueRef.current = q;
      onChange(q);
      onCommit?.(q);
    }
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={clampedVal}
        aria-valuetext={formatPreview ? formatPreview(clampedVal) : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onKeyDown={handleKeyDown}
        className="group relative flex h-7 cursor-pointer touch-none select-none items-center focus:outline-none"
      >
        {/* Background track */}
        <div
          className={`relative w-full rounded-full bg-white/12 transition-[height] duration-150 ${
            dragging ? "h-2" : "h-1.5 group-hover:h-2"
          }`}
        >
          {/* Active fill */}
          <div
            className={`theme-progress-fill h-full rounded-full ${
              dragging ? "" : "transition-[width] duration-75"
            }`}
            style={{ width: `${pct}%` }}
          />

          {/* Discrete magnetic tick dots */}
          {ticks?.map((tick) => {
            const tPct = Math.min(100, Math.max(0, ((tick.value - min) / span) * 100));
            const active = clampedVal >= tick.value - 1e-4;
            const snapped = Math.abs(clampedVal - tick.value) <= Math.max(step * 0.6, span * 0.01);
            return (
              <span
                key={tick.value}
                aria-hidden="true"
                className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-150 ${
                  snapped
                    ? "h-2 w-2 bg-white shadow-xs"
                    : active
                      ? "h-1.5 w-1.5 bg-white/85"
                      : "h-1.5 w-1.5 bg-white/30"
                }`}
                style={{ left: `${tPct}%` }}
              />
            );
          })}
        </div>

        {/* Floating frosted glass readout while dragging */}
        {dragging && formatPreview && (
          <div
            className="pointer-events-none absolute -top-7 z-20 -translate-x-1/2 rounded-md border border-white/14 bg-slate-950/92 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-white shadow-lg"
            style={{ left: `${pct}%` }}
          >
            {formatPreview(clampedVal)}
          </div>
        )}

        {/* Tactile thumb */}
        <span
          aria-hidden="true"
          className={`slider-thumb pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-150 group-focus-visible:ring-2 group-focus-visible:ring-white/60 ${
            dragging ? "scale-125" : "scale-95 group-hover:scale-110"
          }`}
          style={{ left: `${pct}%` }}
        />
      </div>

      {/* Clickable tick labels */}
      {ticks && ticks.length > 0 && (
        <div className="flex items-center justify-between px-0.5">
          {ticks.map((tick) => {
            const selected = Math.abs(clampedVal - tick.value) <= Math.max(step * 1.2, span * 0.02);
            return (
              <button
                key={tick.value}
                type="button"
                onClick={() => {
                  const q = quantize(tick.value, min, max, step);
                  latestValueRef.current = q;
                  onChange(q);
                  onCommit?.(q);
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

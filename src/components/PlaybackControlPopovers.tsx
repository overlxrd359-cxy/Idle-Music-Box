import {
  Moon,
  Repeat,
  Repeat1,
  Shuffle,
  SlidersHorizontal,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { PrecisionSlider } from "@/components/ui/PrecisionSlider";
import { sendVolumeIpcThrottled } from "@/stores/usePlayerStore";
import type { PlayMode, SleepTimerMode } from "@/types/player";

export function formatSleepRemaining(secs: number | null): string {
  if (secs === null || !Number.isFinite(secs)) return "";
  const total = Math.max(0, Math.floor(secs));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function PlayModeButton({
  playMode,
  onCycle,
  className = "",
}: {
  playMode: PlayMode;
  onCycle: () => void;
  className?: string;
}) {
  const modeLabel =
    playMode === "shuffle"
      ? "随机播放"
      : playMode === "repeatOne"
        ? "单曲循环"
        : playMode === "repeatAll"
          ? "列表循环"
          : "顺序播放";

  const active = playMode !== "sequence";

  return (
    <button
      type="button"
      onClick={onCycle}
      title={`播放模式：${modeLabel}`}
      aria-label={`播放模式：${modeLabel}`}
      className={`cursor-pointer rounded-lg p-2 transition hover:bg-white/10 ${
        active ? "theme-accent-text" : "text-slate-400 hover:text-white"
      } ${className}`}
    >
      {playMode === "shuffle" ? (
        <Shuffle className="h-4 w-4" />
      ) : playMode === "repeatOne" ? (
        <Repeat1 className="h-4 w-4" />
      ) : (
        <Repeat className="h-4 w-4" />
      )}
    </button>
  );
}

const CROSSFADE_TICKS = [
  { value: 0, label: "无缝" },
  { value: 1, label: "1s" },
  { value: 2, label: "2s" },
  { value: 4, label: "4s" },
  { value: 6, label: "6s" },
  { value: 8, label: "8s" },
] as const;

export function CrossfadeControlPopover({
  crossfadeSecs,
  onChange,
  isOpen,
  onToggle,
  showLabel = true,
  align = "right",
}: {
  crossfadeSecs: number;
  onChange: (seconds: number) => void;
  isOpen: boolean;
  onToggle: () => void;
  showLabel?: boolean;
  align?: "right" | "center";
}) {
  const active = crossfadeSecs > 0.05;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        title="连播过渡"
        aria-label="连播过渡"
        className={`flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-xs transition ${
          isOpen
            ? "theme-accent-pill"
            : active
              ? "theme-accent-text hover:bg-white/10"
              : "text-slate-400 hover:bg-white/10 hover:text-white"
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        {showLabel && active && (
          <span className="hidden font-mono text-[11px] tabular-nums lg:inline">
            {crossfadeSecs.toFixed(1)}s
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className={`glass-panel surface-enter absolute bottom-12 z-30 w-60 rounded-2xl p-4 shadow-2xl ${
            align === "center" ? "left-1/2 -translate-x-1/2" : "right-0"
          }`}
        >
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-white">连播过渡</span>
            <span className="theme-accent-text font-mono tabular-nums">
              {crossfadeSecs <= 0.05 ? "无缝" : `${crossfadeSecs.toFixed(1)}s`}
            </span>
          </div>
          <PrecisionSlider
            value={crossfadeSecs}
            min={0}
            max={8}
            step={0.5}
            onChange={onChange}
            ticks={CROSSFADE_TICKS}
            ariaLabel="连播过渡时长"
          />
        </div>
      )}
    </div>
  );
}

export function VolumeControlPopover({
  volume,
  onChange,
  isOpen,
  onToggle,
}: {
  volume: number;
  onChange: (volume: number) => void;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const [lastNonZeroVol, setLastNonZeroVol] = useState(0.8);
  const [dragVol, setDragVol] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const trackRectRef = useRef<DOMRect | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const dragVolRef = useRef<number | null>(null);
  const latestVolumeRef = useRef(volume);
  const onChangeRef = useRef(onChange);

  const displayVolume = dragVol ?? volume;
  latestVolumeRef.current = displayVolume;
  onChangeRef.current = onChange;

  useEffect(() => {
    if (volume > 0.01) {
      setLastNonZeroVol(volume);
    }
  }, [volume]);

  useEffect(() => {
    if (!isOpen) {
      activePointerIdRef.current = null;
      trackRectRef.current = null;
      dragVolRef.current = null;
      setDragVol(null);
    }
  }, [isOpen]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      // Proportional delta: silky fine steps on macOS Trackpad, crisp 5% ticks on discrete mouse wheel
      const absY = Math.abs(e.deltaY);
      const rawStep = absY >= 40 ? 0.05 : Math.max(0.01, Math.min(0.05, absY * 0.0022));
      const delta = e.deltaY < 0 ? rawStep : -rawStep;
      const next = Math.min(
        1,
        Math.max(0, Math.round((latestVolumeRef.current + delta) * 100) / 100),
      );
      latestVolumeRef.current = next;
      onChangeRef.current(next);
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  const computeVolFromClientY = (clientY: number): number => {
    const rect = trackRectRef.current ?? trackRef.current?.getBoundingClientRect();
    if (!rect || rect.height <= 0) return latestVolumeRef.current;
    const ratio = (rect.bottom - clientY) / rect.height;
    return Math.min(1, Math.max(0, Math.round(ratio * 100) / 100));
  };

  const handleTrackPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    const el = trackRef.current;
    if (el) {
      trackRectRef.current = el.getBoundingClientRect();
      el.setPointerCapture(e.pointerId);
      el.focus({ preventScroll: true });
    }
    activePointerIdRef.current = e.pointerId;
    const next = computeVolFromClientY(e.clientY);
    dragVolRef.current = next;
    setDragVol(next);
    sendVolumeIpcThrottled(next);
  };

  const handleTrackPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    const next = computeVolFromClientY(e.clientY);
    if (next === dragVolRef.current) return;
    dragVolRef.current = next;
    setDragVol(next);
    sendVolumeIpcThrottled(next);
  };

  const finishTrackDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    if (trackRef.current?.hasPointerCapture(e.pointerId)) {
      trackRef.current.releasePointerCapture(e.pointerId);
    }
    activePointerIdRef.current = null;
    trackRectRef.current = null;
    const finalVol = dragVolRef.current;
    dragVolRef.current = null;
    setDragVol(null);
    if (finalVol !== null) {
      onChange(finalVol);
    }
  };

  const handleSliderKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (e.key === "ArrowUp" || e.key === "ArrowRight") next = displayVolume + 0.05;
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") next = displayVolume - 0.05;
    else if (e.key === "PageUp") next = displayVolume + 0.1;
    else if (e.key === "PageDown") next = displayVolume - 0.1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 1;
    if (next !== null) {
      e.preventDefault();
      onChange(Math.min(1, Math.max(0, Math.round(next * 100) / 100)));
    }
  };

  const pct = Math.round(displayVolume * 100);
  const isDragging = dragVol !== null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={onToggle}
        title={`音量 ${pct}%`}
        className={`cursor-pointer rounded-lg p-2 transition ${
          isOpen ? "theme-accent-pill" : "text-slate-400 hover:bg-white/10 hover:text-white"
        }`}
        aria-label="音量调节"
      >
        {displayVolume <= 0.001 ? (
          <VolumeX className="h-4 w-4" />
        ) : displayVolume < 0.5 ? (
          <Volume1 className="h-4 w-4" />
        ) : (
          <Volume2 className="h-4 w-4" />
        )}
      </button>

      {isOpen && (
        <div className="glass-panel surface-enter absolute bottom-12 left-1/2 z-30 flex w-12 -translate-x-1/2 flex-col items-center gap-2.5 rounded-2xl py-3 shadow-2xl">
          <span className="font-mono text-[10px] font-semibold tabular-nums text-white/75">
            {pct}
          </span>

          {/* Direct Pointer-Captured Vertical Slider (zero WebKit -rotate-90 range jank) */}
          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label="音量"
            aria-orientation="vertical"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            onPointerDown={handleTrackPointerDown}
            onPointerMove={handleTrackPointerMove}
            onPointerUp={finishTrackDrag}
            onPointerCancel={finishTrackDrag}
            onKeyDown={handleSliderKeyDown}
            className="group relative flex h-28 w-7 cursor-pointer touch-none select-none items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-white/30"
          >
            <div
              className={`relative h-full overflow-hidden rounded-full bg-white/14 transition-[width] duration-150 ${
                isDragging ? "w-2" : "w-1.5 group-hover:w-2"
              }`}
            >
              <div
                className="theme-progress-fill-vertical absolute right-0 bottom-0 left-0 rounded-full"
                style={{ height: `${pct}%` }}
              />
            </div>
            <div
              className={`slider-thumb pointer-events-none absolute left-1/2 h-3.5 w-3.5 -translate-x-1/2 translate-y-1/2 rounded-full transition-transform duration-150 ${
                isDragging ? "scale-120" : "group-hover:scale-110"
              }`}
              style={{ bottom: `${pct}%` }}
            />
          </div>

          <button
            type="button"
            onClick={() => onChange(displayVolume > 0.001 ? 0 : lastNonZeroVol || 0.8)}
            title={displayVolume > 0.001 ? "静音" : "恢复音量"}
            className="cursor-pointer rounded-lg p-1 text-white/65 transition hover:bg-white/10 hover:text-white"
          >
            {displayVolume <= 0.001 ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-300" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}

const SLEEP_PRESETS = [15, 30, 45, 60];

export function SleepTimerPopover({
  mode,
  remainingSecs,
  onSelect,
  isOpen,
  onToggle,
  align = "right",
}: {
  mode: SleepTimerMode;
  remainingSecs: number | null;
  onSelect: (mode: SleepTimerMode, minutes?: number | null) => void;
  isOpen: boolean;
  onToggle: () => void;
  align?: "right" | "center";
}) {
  const [customMins, setCustomMins] = useState("20");
  const initialTotalRef = useRef<number>(1800);

  if (mode === "countdown" && remainingSecs !== null && remainingSecs > initialTotalRef.current) {
    initialTotalRef.current = remainingSecs;
  }

  const active = mode !== "off";
  const badge =
    mode === "afterTrack"
      ? "本曲"
      : mode === "countdown" && remainingSecs !== null
        ? formatSleepRemaining(remainingSecs)
        : null;

  // Progress ring fraction (inspired by xiaxia #40-47 focus timer ring)
  const ringRadius = 11;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringProgress =
    mode === "afterTrack"
      ? 0.72
      : mode === "countdown" && remainingSecs !== null
        ? Math.min(1, Math.max(0.06, remainingSecs / Math.max(60, initialTotalRef.current)))
        : 0;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        title={
          mode === "afterTrack"
            ? "睡眠定时：播完本曲暂停"
            : mode === "countdown" && badge
              ? `睡眠定时剩余 ${badge}`
              : "睡眠定时"
        }
        aria-label="睡眠定时"
        className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition ${
          isOpen || active
            ? "theme-accent-pill"
            : "text-slate-400 hover:bg-white/10 hover:text-white"
        }`}
      >
        <span className="relative flex h-6 w-6 items-center justify-center">
          {active && (
            <svg
              viewBox="0 0 26 26"
              className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="13"
                cy="13"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="1.6"
              />
              <circle
                cx="13"
                cy="13"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringCircumference * (1 - ringProgress)}
              />
            </svg>
          )}
          <Moon className="h-3.5 w-3.5" />
        </span>
        {badge && <span className="font-mono text-[11px] tabular-nums">{badge}</span>}
      </button>

      {isOpen && (
        <div
          className={`glass-panel surface-enter absolute bottom-12 z-30 w-56 space-y-2.5 rounded-2xl p-4 shadow-2xl ${
            align === "center" ? "left-1/2 -translate-x-1/2" : "right-0"
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white">睡眠定时</span>
            {active && (
              <button
                type="button"
                onClick={() => {
                  onSelect("off", null);
                  onToggle();
                }}
                className="cursor-pointer text-[11px] font-medium text-rose-300 hover:text-rose-200"
              >
                取消
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {SLEEP_PRESETS.map((mins) => (
              <button
                type="button"
                key={mins}
                onClick={() => {
                  initialTotalRef.current = mins * 60;
                  onSelect("countdown", mins);
                  onToggle();
                }}
                className="cursor-pointer rounded-lg bg-white/8 py-1.5 font-mono text-xs font-medium text-white/85 transition hover:bg-white/16"
              >
                {mins}m
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onSelect("afterTrack", null);
              onToggle();
            }}
            className={`w-full cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              mode === "afterTrack"
                ? "theme-accent-pill"
                : "bg-white/8 text-white/85 hover:bg-white/16"
            }`}
          >
            播完本曲后暂停
          </button>

          <div className="flex items-center gap-1.5 pt-0.5">
            <input
              type="number"
              min={1}
              max={240}
              value={customMins}
              onChange={(e) => setCustomMins(e.target.value)}
              className="w-full rounded-lg bg-white/8 px-2.5 py-1 font-mono text-xs text-white focus:outline-none"
              placeholder="分钟"
            />
            <button
              type="button"
              onClick={() => {
                const n = Math.min(240, Math.max(1, Math.round(Number(customMins) || 20)));
                initialTotalRef.current = n * 60;
                onSelect("countdown", n);
                onToggle();
              }}
              className="shrink-0 cursor-pointer rounded-lg bg-white/14 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/22"
            >
              设定
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

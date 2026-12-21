import { useEffect, useRef, useState } from "react";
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

  return (
    <button
      onClick={onCycle}
      title={`播放模式：${modeLabel}`}
      className={`cursor-pointer rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white ${className}`}
    >
      {playMode === "shuffle" ? (
        <Shuffle className="h-4 w-4 text-indigo-300" />
      ) : playMode === "repeatOne" ? (
        <Repeat1 className="h-4 w-4 text-indigo-300" />
      ) : (
        <Repeat
          className={`h-4 w-4 ${playMode === "repeatAll" ? "text-indigo-300" : ""}`}
        />
      )}
    </button>
  );
}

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
  return (
    <div className="relative">
      <button
        onClick={onToggle}
        title="连播过渡 (Gapless / Crossfade)"
        className={`flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-xs transition ${
          isOpen
            ? "bg-indigo-500/25 text-indigo-200"
            : "text-slate-400 hover:bg-white/10 hover:text-white"
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        {showLabel && (
          <span className="hidden font-mono text-[11px] lg:inline">
            {crossfadeSecs <= 0.05 ? "0s" : `${crossfadeSecs.toFixed(1)}s`}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className={`glass-panel absolute bottom-12 z-30 w-60 rounded-2xl p-4 shadow-2xl ${
            align === "center" ? "left-1/2 -translate-x-1/2" : "right-0"
          }`}
        >
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-200">连播过渡</span>
            <span className="font-mono text-indigo-300">
              {crossfadeSecs <= 0.05
                ? "Gapless 无缝"
                : `${crossfadeSecs.toFixed(1)}s 淡入淡出`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={8}
            step={0.5}
            value={crossfadeSecs}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full cursor-pointer accent-indigo-400"
            aria-label="连播过渡时长"
          />
          <p className="mt-1.5 text-[11px] text-slate-400">
            切歌与自然连播时平滑淡入淡出过渡。
          </p>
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const latestVolumeRef = useRef(volume);
  const onChangeRef = useRef(onChange);

  latestVolumeRef.current = volume;
  onChangeRef.current = onChange;

  useEffect(() => {
    if (volume > 0.01) {
      setLastNonZeroVol(volume);
    }
  }, [volume]);

  // Native non-passive wheel listener so adjusting volume never scrolls underlying views
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.05 : -0.05;
      const next = Math.min(
        1,
        Math.max(0, Number((latestVolumeRef.current + delta).toFixed(2))),
      );
      onChangeRef.current(next);
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  const pct = Math.round(volume * 100);

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={onToggle}
        title={`音量 ${pct}%（点击展开 / 滚轮调节）`}
        className={`cursor-pointer rounded-lg p-2 transition ${
          isOpen
            ? "bg-indigo-500/25 text-indigo-200"
            : "text-slate-400 hover:bg-white/10 hover:text-white"
        }`}
        aria-label="音量调节"
      >
        {volume <= 0.001 ? (
          <VolumeX className="h-4 w-4" />
        ) : volume < 0.5 ? (
          <Volume1 className="h-4 w-4" />
        ) : (
          <Volume2 className="h-4 w-4" />
        )}
      </button>

      {isOpen && (
        <div className="glass-panel absolute bottom-12 left-1/2 z-30 flex w-12 -translate-x-1/2 flex-col items-center gap-2.5 rounded-2xl py-3 shadow-2xl">
          <span className="font-mono text-[10px] font-semibold text-white/75">
            {pct}%
          </span>

          {/* Vertical Slider Track */}
          <div className="relative flex h-28 w-6 items-center justify-center">
            <div className="relative h-full w-1.5 overflow-hidden rounded-full bg-white/14">
              <div
                className="absolute right-0 bottom-0 left-0 rounded-full bg-gradient-to-t from-indigo-400 via-sky-400 to-teal-300"
                style={{ height: `${pct}%` }}
              />
            </div>
            <div
              className="pointer-events-none absolute left-1/2 h-3 w-3 -translate-x-1/2 translate-y-1/2 rounded-full bg-white shadow-md ring-2 ring-teal-300/60"
              style={{ bottom: `${pct}%` }}
            />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => onChange(Number(e.target.value))}
              aria-label="音量"
              className="absolute h-6 w-28 -rotate-90 cursor-pointer opacity-0"
            />
          </div>

          <button
            onClick={() => onChange(volume > 0.001 ? 0 : lastNonZeroVol || 0.8)}
            title={volume > 0.001 ? "静音" : "恢复音量"}
            className="cursor-pointer rounded-lg p-1 text-white/65 transition hover:bg-white/10 hover:text-white"
          >
            {volume <= 0.001 ? (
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
  const active = mode !== "off";
  const badge =
    mode === "afterTrack"
      ? "本曲"
      : mode === "countdown" && remainingSecs !== null
        ? formatSleepRemaining(remainingSecs)
        : null;

  return (
    <div className="relative">
      <button
        onClick={onToggle}
        title={
          mode === "afterTrack"
            ? "睡眠定时器：播完本曲后暂停"
            : mode === "countdown" && badge
              ? `睡眠定时器剩余 ${badge}`
              : "睡眠定时器（潜行模式同样生效）"
        }
        className={`flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-xs transition ${
          isOpen || active
            ? "bg-teal-400/20 text-teal-200"
            : "text-slate-400 hover:bg-white/10 hover:text-white"
        }`}
      >
        <Moon className="h-3.5 w-3.5" />
        {badge && <span className="font-mono text-[11px]">{badge}</span>}
      </button>

      {isOpen && (
        <div
          className={`glass-panel absolute bottom-12 z-30 w-60 space-y-2.5 rounded-2xl p-4 shadow-2xl ${
            align === "center" ? "left-1/2 -translate-x-1/2" : "right-0"
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white">睡眠定时器</span>
            {active && (
              <button
                onClick={() => {
                  onSelect("off", null);
                  onToggle();
                }}
                className="cursor-pointer text-[11px] font-medium text-rose-300 hover:text-rose-200"
              >
                关闭
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {SLEEP_PRESETS.map((mins) => (
              <button
                key={mins}
                onClick={() => {
                  onSelect("countdown", mins);
                  onToggle();
                }}
                className="cursor-pointer rounded-xl bg-white/8 px-2.5 py-1.5 text-xs font-medium text-white/85 transition hover:bg-white/16"
              >
                {mins} 分钟后
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              onSelect("afterTrack", null);
              onToggle();
            }}
            className={`w-full cursor-pointer rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              mode === "afterTrack"
                ? "bg-teal-400/25 text-teal-200 ring-1 ring-teal-300/40"
                : "bg-white/8 text-white/85 hover:bg-white/16"
            }`}
          >
            播完当前曲目后暂停
          </button>

          <div className="flex items-center gap-1.5 pt-0.5">
            <input
              type="number"
              min={1}
              max={240}
              value={customMins}
              onChange={(e) => setCustomMins(e.target.value)}
              className="w-full rounded-lg bg-white/8 px-2.5 py-1 font-mono text-xs text-white focus:outline-none"
              placeholder="自定义分钟"
            />
            <button
              onClick={() => {
                const n = Math.min(240, Math.max(1, Math.round(Number(customMins) || 20)));
                onSelect("countdown", n);
                onToggle();
              }}
              className="shrink-0 cursor-pointer rounded-lg bg-white/14 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/22"
            >
              设定
            </button>
          </div>
          <p className="text-[10px] text-white/45">
            最后 3 秒自动柔和淡出音量，潜行销毁窗口后同样生效
          </p>
        </div>
      )}
    </div>
  );
}

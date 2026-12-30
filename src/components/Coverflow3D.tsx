import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CoverArt } from "@/components/CoverArt";
import { useAppStore } from "@/stores/useAppStore";
import type { AuroraPalette } from "@/types/music";

export interface CoverflowItem {
  id: string;
  title: string;
  subtitle: string;
  coverUrl?: string;
  coverGradient: string;
  palette: AuroraPalette;
  meta?: string;
}

interface Coverflow3DProps {
  items: CoverflowItem[];
  initialIndex?: number;
  /** When provided, automatically centers the matching item whenever it changes (e.g. track switch). */
  activeItemId?: string;
  onPlayItem: (item: CoverflowItem) => void;
  onOpenItem?: (item: CoverflowItem) => void;
  compact?: boolean;
}

const WHEEL_COOLDOWN_MS = 110;
const WHEEL_DELTA_THRESHOLD = 14;

export function Coverflow3D({
  items,
  initialIndex = 0,
  activeItemId,
  onPlayItem,
  onOpenItem,
  compact = false,
}: Coverflow3DProps) {
  const [activeIndex, setActiveIndex] = useState(() => {
    if (activeItemId) {
      const found = items.findIndex((it) => it.id === activeItemId);
      if (found >= 0) return found;
    }
    return Math.min(Math.max(0, initialIndex), Math.max(0, items.length - 1));
  });
  const setActiveAurora = useAppStore((s) => s.setActiveAurora);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemsRef = useRef(items);
  const itemsLenRef = useRef(items.length);
  const lastWheelAtRef = useRef(0);

  itemsRef.current = items;
  itemsLenRef.current = items.length;

  // Automatically follow external active item switches (e.g. next/prev/auto-advance/Listen Together)
  useEffect(() => {
    if (!activeItemId) return;
    const found = itemsRef.current.findIndex((it) => it.id === activeItemId);
    if (found >= 0) {
      setActiveIndex(found);
    }
  }, [activeItemId]);

  const safeIndex = items.length === 0 ? 0 : Math.min(Math.max(0, activeIndex), items.length - 1);
  const active = items[safeIndex];
  const activeId = active?.id;
  const activePalettePrimary = active?.palette.primary;
  const activePaletteSecondary = active?.palette.secondary;
  const activePaletteAccent = active?.palette.accent;

  useEffect(() => {
    if (activeId && activePalettePrimary && activePaletteSecondary && activePaletteAccent) {
      setActiveAurora({
        primary: activePalettePrimary,
        secondary: activePaletteSecondary,
        accent: activePaletteAccent,
      });
    }
  }, [
    activeId,
    activePalettePrimary,
    activePaletteSecondary,
    activePaletteAccent,
    setActiveAurora,
  ]);

  // Native non-passive wheel listener: completely traps page scrolling while hovering Coverflow
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const len = itemsLenRef.current;
      if (len <= 1) return;

      const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(primaryDelta) < WHEEL_DELTA_THRESHOLD) return;

      const now = performance.now();
      if (now - lastWheelAtRef.current < WHEEL_COOLDOWN_MS) return;
      lastWheelAtRef.current = now;

      const delta = primaryDelta > 0 ? 1 : -1;
      setActiveIndex((prev) => (prev + delta + len) % len);
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  const step = (delta: number) => {
    if (items.length === 0) return;
    setActiveIndex((prev) => (prev + delta + items.length) % items.length);
  };

  if (items.length === 0) return null;

  const cardSize = compact ? "h-48 w-48" : "h-60 w-60";
  const stageHeight = compact ? "h-64" : "h-80";

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col items-center select-none"
      style={{ overscrollBehavior: "contain" }}
    >
      {/* Safe GPU-composited 3D perspective stage (compatible with macOS WKWebView & Windows WebView2) */}
      <div
        className={`coverflow-stage relative flex w-full items-center justify-center overflow-hidden ${stageHeight}`}
      >
        {items.map((item, idx) => {
          const offset = idx - safeIndex;
          if (Math.abs(offset) > 3) return null;

          const abs = Math.abs(offset);
          const translateX = offset * (compact ? 124 : 162);
          const rotateY = offset === 0 ? 0 : offset > 0 ? -42 : 42;
          const scale = offset === 0 ? 1.04 : Math.max(0.7, 0.86 - abs * 0.08);
          const opacity = offset === 0 ? 1 : Math.max(0.24, 0.74 - abs * 0.18);

          return (
            <div
              key={item.id}
              onClick={() => {
                if (offset === 0) {
                  if (onOpenItem) onOpenItem(item);
                  else onPlayItem(item);
                } else {
                  setActiveIndex(idx);
                }
              }}
              className="group absolute cursor-pointer transition-all duration-400"
              style={{
                transform: `perspective(1100px) translateX(${translateX}px) rotateY(${rotateY}deg) scale(${scale})`,
                transitionTimingFunction: "var(--ease-spring)",
                zIndex: 20 - abs,
                opacity,
              }}
            >
              <div
                className={`relative ${cardSize} overflow-hidden rounded-2xl`}
                style={{
                  boxShadow:
                    offset === 0
                      ? "0 28px 64px -12px rgba(0, 0, 0, 0.78)"
                      : "0 18px 36px -12px rgba(0, 0, 0, 0.65)",
                }}
              >
                <CoverArt
                  gradient={item.coverGradient}
                  coverUrl={item.coverUrl}
                  title={item.title}
                  subtitle={item.subtitle}
                  size={compact ? "md" : "lg"}
                  rounded="rounded-2xl"
                  ambientShadow={false}
                  className="h-full w-full"
                />

                {offset === 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayItem(item);
                    }}
                    title="立即播放"
                    aria-label={`播放 ${item.title}`}
                    className="absolute right-3 bottom-3 flex h-11 w-11 translate-y-1 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 opacity-0 shadow-xl transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105 active:scale-95"
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* Minimalist Arrow Controls */}
        <button
          onClick={() => step(-1)}
          className="absolute left-2 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
          aria-label="上一张封面"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          onClick={() => step(1)}
          className="absolute right-2 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
          aria-label="下一张封面"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Editorial Caption */}
      {active && (
        <div className="mt-2 text-center">
          <p className="text-base font-bold tracking-tight text-white">{active.title}</p>
          <p className="mt-0.5 text-xs font-medium text-white/50">
            {active.subtitle}
            {active.meta ? ` · ${active.meta}` : ""}
          </p>
        </div>
      )}
    </div>
  );
}

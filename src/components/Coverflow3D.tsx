import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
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
  onPlayItem: (item: CoverflowItem) => void;
  onOpenItem?: (item: CoverflowItem) => void;
  compact?: boolean;
}

export function Coverflow3D({
  items,
  initialIndex = 0,
  onPlayItem,
  onOpenItem,
  compact = false,
}: Coverflow3DProps) {
  const [activeIndex, setActiveIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, items.length - 1)),
  );
  const setActiveAurora = useAppStore((s) => s.setActiveAurora);

  const safeIndex =
    items.length === 0 ? 0 : Math.min(Math.max(0, activeIndex), items.length - 1);
  const active = items[safeIndex];
  const activeId = active?.id;

  useEffect(() => {
    if (active) {
      setActiveAurora(active.palette);
    }
    // Only update when the centered item's ID actually changes (prevents re-render loops)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  const step = (delta: number) => {
    if (items.length === 0) return;
    setActiveIndex((prev) => (prev + delta + items.length) % items.length);
  };

  if (items.length === 0) return null;

  const cardSize = compact ? "h-48 w-48" : "h-60 w-60";
  const stageHeight = compact ? "h-64" : "h-80";

  return (
    <div
      className="relative flex flex-col items-center select-none"
      onWheel={(e) => {
        if (Math.abs(e.deltaY) > 15 || Math.abs(e.deltaX) > 15) {
          e.preventDefault();
          step(e.deltaY + e.deltaX > 0 ? 1 : -1);
        }
      }}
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
              className="group absolute cursor-pointer transition-all duration-500 ease-out"
              style={{
                transform: `perspective(1100px) translateX(${translateX}px) rotateY(${rotateY}deg) scale(${scale})`,
                zIndex: 20 - abs,
                opacity,
              }}
            >
              <div
                className={`relative ${cardSize} rounded-2xl`}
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
                  ambientShadow={offset === 0}
                  className="h-full w-full"
                />

                {offset === 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayItem(item);
                    }}
                    title="立即播放"
                    className="absolute inset-0 m-auto flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-white/25 text-white opacity-0 backdrop-blur-md transition-all duration-200 group-hover:opacity-100 hover:scale-110 hover:bg-white hover:text-slate-950"
                  >
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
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
          <p className="text-base font-bold tracking-tight text-white">
            {active.title}
          </p>
          <p className="mt-0.5 text-xs font-medium text-white/50">
            {active.subtitle}
            {active.meta ? ` · ${active.meta}` : ""}
          </p>
        </div>
      )}
    </div>
  );
}

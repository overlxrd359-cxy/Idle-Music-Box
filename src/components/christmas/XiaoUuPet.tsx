import {
  Ghost,
  Heart,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  X,
} from "lucide-react";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CHRISTMAS_ASSETS } from "@/components/christmas/christmasAssets";
import { useUnifiedPlayback } from "@/hooks/useUnifiedPlayback";
import { parseAppError } from "@/lib/errors";
import { isHolidayDecorActive } from "@/lib/holiday";
import {
  adjustPetVolume,
  type BubbleSize,
  clampPetPosition,
  defaultPetPosition,
  formatPetVolumeBubble,
  loadSavedPetPosition,
  type PetBubbleAlign,
  type PetBubbleSide,
  type PetPosition,
  pickBubblePlacement,
  pickNextXiaoUuLine,
  savePetPosition,
} from "@/lib/petPosition";
import { isTauriEnv, playerApi } from "@/lib/tauri";
import { useAppStore } from "@/stores/useAppStore";
import { useToastStore } from "@/stores/useToastStore";

const PET_SIZE_PX = 96;
/** Fallback bubble size before the first layout measurement. */
const DEFAULT_BUBBLE_SIZE: BubbleSize = { width: 240, height: 64 };

const BUBBLE_PLACEMENT_CLASS: Record<PetBubbleSide, Record<PetBubbleAlign, string>> = {
  top: {
    start: "bottom-full mb-2.5 left-0",
    center: "bottom-full mb-2.5 left-1/2 -translate-x-1/2",
    end: "bottom-full mb-2.5 right-0",
  },
  bottom: {
    start: "top-full mt-2.5 left-0",
    center: "top-full mt-2.5 left-1/2 -translate-x-1/2",
    end: "top-full mt-2.5 right-0",
  },
  right: {
    start: "left-full ml-2.5 top-3",
    center: "left-full ml-2.5 top-3",
    end: "left-full ml-2.5 top-3",
  },
  left: {
    start: "right-full mr-2.5 top-3",
    center: "right-full mr-2.5 top-3",
    end: "right-full mr-2.5 top-3",
  },
};

const PET_SPARKLES = [
  { tx: "-26px", ty: "-22px", color: "#fde68a" },
  { tx: "-10px", ty: "-34px", color: "#5eead4" },
  { tx: "12px", ty: "-34px", color: "#fef3c7" },
  { tx: "26px", ty: "-20px", color: "#7dd3fc" },
  { tx: "-30px", ty: "-4px", color: "#fda4af" },
  { tx: "30px", ty: "-4px", color: "#fde68a" },
  { tx: "0px", ty: "-38px", color: "#ffffff" },
  { tx: "18px", ty: "-14px", color: "#99f6e4" },
];

type PetAnimMode = "vibing" | "sleep" | "pop" | "spin";

/**
 * Interactive draggable in-window music pet "小uu" (wearing a zero-clipping anime Santa hat).
 * - Drag anywhere inside the window with gentle inertia tilt (position persists in localStorage)
 * - Single-click: pet head -> happy bounce, sparkles & playful speech bubble
 * - Double-click or right-click: quick floating playback/stealth controls (extensible pet hub)
 * - Auto-freezes to 0fps on blur/lite/reduced-motion; destroyed in Stealth Mode (0 MB / 0% GPU)
 */
export function XiaoUuPet() {
  const visualMode = useAppStore((s) => s.visualMode);
  const holidayDecorMode = useAppStore((s) => s.holidayDecorMode);
  const holidayActive = isHolidayDecorActive(holidayDecorMode);
  const showToast = useToastStore((s) => s.showToast);
  const {
    currentTrack,
    isPlaying,
    isLiked,
    volume,
    setVolume,
    togglePlay,
    toggleCurrentLike,
    next: nextTrack,
    prev: prevTrack,
  } = useUnifiedPlayback();

  const petRef = useRef<HTMLElement>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const [viewport, setViewport] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const [pos, setPos] = useState<PetPosition>(() =>
    loadSavedPetPosition({ width: window.innerWidth, height: window.innerHeight }, PET_SIZE_PX),
  );
  const [dragTilt, setDragTilt] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [actionAnim, setActionAnim] = useState<"pop" | "spin" | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const [speechText, setSpeechText] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [bubbleSize, setBubbleSize] = useState<BubbleSize>(DEFAULT_BUBBLE_SIZE);

  // Measure the real bubble size (speech vs. quick menu) so placement can avoid the Navbar/edges.
  // Width is `w-max` (speech capped at 240px), so it does not depend on placement and cannot loop.
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measure whenever bubble content changes
  useLayoutEffect(() => {
    const el = bubbleRef.current;
    if (!el) return;
    const next = { width: el.offsetWidth, height: el.offsetHeight };
    setBubbleSize((prev) =>
      prev.width === next.width && prev.height === next.height ? prev : next,
    );
  }, [speechText, menuOpen]);

  const posRef = useRef(pos);
  posRef.current = pos;

  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    lastX: 0,
  });
  const lastLineIdxRef = useRef(-1);
  const speechTimerRef = useRef<number | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const clickTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current);
    if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
    if (clickTimerRef.current !== null) window.clearTimeout(clickTimerRef.current);
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  // Keep 小uu safely inside window bounds on resize
  useEffect(() => {
    const onResize = () => {
      const nextViewport = { width: window.innerWidth, height: window.innerHeight };
      setViewport(nextViewport);
      setPos((prev) => clampPetPosition(prev, nextViewport, PET_SIZE_PX));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const showBubble = useCallback((text: string, durationMs = 3000) => {
    setMenuOpen(false);
    setSpeechText(text);
    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => {
      setSpeechText(null);
    }, durationMs);
  }, []);

  // Non-passive wheel listener so scrolling over 小uu adjusts volume cleanly without scrolling the page
  useEffect(() => {
    const el = petRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement | null)?.closest("[data-uu-bubble]")) return;
      if (e.deltaY === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const nextVolume = adjustPetVolume(volumeRef.current, e.deltaY);
      volumeRef.current = nextVolume;
      setVolume(nextVolume);
      showBubble(formatPetVolumeBubble(nextVolume), 1400);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setVolume, showBubble]);

  const triggerActionAnim = useCallback((kind: "pop" | "spin", durationMs: number) => {
    setActionAnim(kind);
    setBurstKey((k) => k + 1);
    if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
    animTimerRef.current = window.setTimeout(() => {
      setActionAnim(null);
    }, durationMs);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-uu-bubble]")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: posRef.current.x,
      origY: posRef.current.y,
      lastX: e.clientX,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 4) {
      d.moved = true;
      setMenuOpen(false);
    }
    const vx = Math.max(-16, Math.min(16, (e.clientX - d.lastX) * 1.15));
    d.lastX = e.clientX;
    setDragTilt(vx);
    const next = clampPetPosition(
      { x: d.origX + dx, y: d.origY + dy },
      { width: window.innerWidth, height: window.innerHeight },
      PET_SIZE_PX,
    );
    setPos(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    setDragTilt(0);

    if (d.moved) {
      savePetPosition(posRef.current);
      showBubble("✨ 好位置！小uu 就在这里陪你听歌～", 2200);
      return;
    }

    // Delay single-click briefly so double-click opens quick actions cleanly without flashing a toast
    if (clickTimerRef.current !== null) window.clearTimeout(clickTimerRef.current);
    clickTimerRef.current = window.setTimeout(() => {
      const picked = pickNextXiaoUuLine(lastLineIdxRef.current, isPlaying, holidayActive);
      lastLineIdxRef.current = picked.index;
      triggerActionAnim("pop", 480);
      showBubble(picked.message, 3200);
    }, 200);
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (clickTimerRef.current !== null) window.clearTimeout(clickTimerRef.current);
    setSpeechText(null);
    setMenuOpen((prev) => !prev);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSpeechText(null);
    setMenuOpen(true);
  };

  const handleStealth = async () => {
    setMenuOpen(false);
    if (!isTauriEnv()) {
      showBubble("👻 预览环境不支持隐藏窗口，桌面端会一键潜行至 12 MB！", 2600);
      return;
    }
    try {
      await playerApi.enterStealthMode();
    } catch (err) {
      showToast(parseAppError(err).message, "error", 3600);
    }
  };

  const handleResetPosition = () => {
    const next = defaultPetPosition(
      { width: window.innerWidth, height: window.innerHeight },
      PET_SIZE_PX,
    );
    setPos(next);
    savePetPosition(next);
    showBubble("↺ 小uu 已经回到默认小窝啦～", 2000);
  };

  const animMode: PetAnimMode = actionAnim ?? (isPlaying ? "vibing" : "sleep");
  const animClass = isDragging
    ? ""
    : animMode === "spin"
      ? "xmas-uu-spin"
      : animMode === "pop"
        ? "xmas-uu-pop"
        : animMode === "vibing"
          ? "xmas-uu-vibing"
          : "xmas-uu-sleep";

  // Keep the bubble fully visible: above when possible, otherwise beside (right, then left) or below.
  const placement = pickBubblePlacement(pos, viewport, PET_SIZE_PX, bubbleSize);
  const bubblePlacementClass = BUBBLE_PLACEMENT_CLASS[placement.side][placement.align];

  return (
    <section
      ref={petRef}
      aria-label="小uu 音乐桌宠"
      title="拖动移动位置 · 滚轮调音量 · 单击摸头 · 双击或右键呼出播控"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      onContextMenu={handleContextMenu}
      className={`fixed z-40 select-none touch-none ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${PET_SIZE_PX}px`,
        height: `${PET_SIZE_PX}px`,
      }}
    >
      {/* Speech Bubble or Quick Playback Action Menu */}
      {(speechText || menuOpen) && (
        <div
          ref={bubbleRef}
          data-uu-bubble
          className={`absolute ${bubblePlacementClass} z-50 w-max ${
            menuOpen ? "" : "max-w-[240px]"
          } rounded-2xl border border-amber-300/35 bg-[#070e1f]/94 px-3 py-2 text-xs text-amber-100 shadow-2xl backdrop-blur-xl`}
        >
          {menuOpen ? (
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <button
                type="button"
                onClick={() => {
                  prevTrack();
                  triggerActionAnim("spin", 780);
                  showBubble("⏮ 切回上一首啦～", 1800);
                }}
                title="上一首"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-white/90 transition hover:bg-white/20"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  togglePlay();
                  triggerActionAnim("pop", 460);
                  showBubble(isPlaying ? "💤 暂停休息一下～" : "▶ 继续为你播放～", 1800);
                }}
                title={isPlaying ? "暂停" : "播放"}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-teal-400/25 text-teal-200 transition hover:bg-teal-400/38"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="ml-0.5 h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  nextTrack();
                  triggerActionAnim("spin", 780);
                  showBubble("⏭ 切到下一首好歌！", 1800);
                }}
                title="下一首"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-white/90 transition hover:bg-white/20"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!currentTrack) {
                    showBubble("🎵 还没有正在播放的曲目哦～", 1800);
                    return;
                  }
                  const willLike = !isLiked;
                  toggleCurrentLike();
                  triggerActionAnim("pop", 460);
                  showBubble(willLike ? "❤️ 已请求为你点亮红心～" : "🤍 已请求取消红心收藏～", 1800);
                }}
                title={isLiked ? "取消喜欢当前曲目" : "喜欢当前曲目"}
                className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition ${
                  isLiked
                    ? "bg-rose-500/25 text-rose-400 hover:bg-rose-500/35"
                    : "bg-white/10 text-white/85 hover:bg-white/20 hover:text-rose-300"
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${isLiked ? "fill-rose-500 text-rose-400" : ""}`} />
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerActionAnim("spin", 780);
                  showBubble(
                    holidayActive
                      ? "🌟 Merry Christmas！撒一把极光星屑～"
                      : "🌟 撒一把极光星屑，祝你听歌好心情～",
                    2400,
                  );
                }}
                title="开心转圈圈"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-amber-400/20 text-amber-200 transition hover:bg-amber-400/32"
              >
                <Sparkles className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleStealth()}
                title="一键潜行（~12 MB · 0% GPU）"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-teal-300 transition hover:bg-white/20"
              >
                <Ghost className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleResetPosition}
                title="重置小uu位置"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/8 text-white/70 transition hover:bg-white/18 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="关闭小uu快捷菜单"
                className="ml-0.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-white/50 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="max-w-[240px] leading-snug font-medium">{speechText}</div>
          )}
        </div>
      )}

      {/* Ambient Floating Musical Note or Zzz */}
      {visualMode !== "lite" && !isDragging && (
        <span
          aria-hidden="true"
          className="xmas-uu-note pointer-events-none absolute -top-1 right-0 text-xs font-bold text-amber-200 drop-shadow-[0_0_8px_rgba(253,224,71,0.85)]"
        >
          {isPlaying ? "♪" : "Zzz"}
        </span>
      )}

      {/* Click Sparkle Burst */}
      {burstKey > 0 && (
        <span
          key={burstKey}
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2"
        >
          {PET_SPARKLES.map((sp) => {
            const style = {
              "--tx": sp.tx,
              "--ty": sp.ty,
              backgroundColor: sp.color,
              boxShadow: `0 0 7px ${sp.color}`,
            } as CSSProperties;
            return (
              <span
                key={`${sp.tx}-${sp.ty}`}
                className="xmas-sparkle-dot absolute h-1.5 w-1.5 rounded-full"
                style={style}
              />
            );
          })}
        </span>
      )}

      {/* Soft Aurora Aura */}
      <span
        aria-hidden="true"
        className="xmas-warm-breath pointer-events-none absolute inset-1.5 rounded-full bg-teal-300/20 blur-xl"
      />

      {/* Xiao UU Sprite */}
      <img
        src={CHRISTMAS_ASSETS.xiaoUuSanta}
        alt="小uu 音乐桌宠"
        draggable={false}
        className={`relative h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.62)] transition-transform duration-150 ${animClass}`}
        style={
          isDragging ? { transform: `rotate(${dragTilt.toFixed(1)}deg) scale(1.07)` } : undefined
        }
      />
    </section>
  );
}

import { useEffect, useRef } from "react";
import { CHRISTMAS_ASSETS } from "@/components/christmas/christmasAssets";
import { useAppStore } from "@/stores/useAppStore";

const GARLAND_ASPECT = 1183 / 217;
const GARLAND_HEIGHT_PX = 42;

const GARLAND_BULB_SPOTS: ReadonlyArray<readonly [number, number, string]> = [
  [0.09, 0.56, "rgba(253, 224, 71, 0.85)"],
  [0.14, 0.72, "rgba(251, 113, 133, 0.85)"],
  [0.21, 0.62, "rgba(94, 234, 212, 0.85)"],
  [0.25, 0.78, "rgba(125, 211, 252, 0.85)"],
  [0.31, 0.42, "rgba(253, 224, 71, 0.85)"],
  [0.41, 0.46, "rgba(253, 224, 71, 0.85)"],
  [0.46, 0.76, "rgba(253, 230, 138, 0.85)"],
  [0.52, 0.58, "rgba(251, 113, 133, 0.85)"],
  [0.56, 0.8, "rgba(94, 234, 212, 0.85)"],
  [0.64, 0.44, "rgba(253, 224, 71, 0.85)"],
  [0.71, 0.68, "rgba(94, 234, 212, 0.85)"],
  [0.77, 0.78, "rgba(251, 113, 133, 0.85)"],
  [0.8, 0.56, "rgba(253, 230, 138, 0.85)"],
  [0.86, 0.44, "rgba(125, 211, 252, 0.85)"],
  [0.91, 0.6, "rgba(251, 113, 133, 0.85)"],
];

/**
 * Sleek 1:1 horizontally tiled 3D frosted pine garland hanging under Navbar (`42px`),
 * paired with a lightweight volumetric twinkling bulb glow overlay that auto-freezes on blur/lite.
 */
export function TopbarFairyLights() {
  const isWindowFocused = useAppStore((s) => s.isWindowFocused);
  const visualMode = useAppStore((s) => s.visualMode);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = GARLAND_HEIGHT_PX;

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent ? parent.clientWidth : window.innerWidth;
      height = parent ? parent.clientHeight : GARLAND_HEIGHT_PX;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      if (width <= 0 || height <= 0) return;

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const tileW = Math.max(120, height * GARLAND_ASPECT);
      const offsetX = ((width - tileW) / 2) % tileW;
      const startX = offsetX > 0 ? offsetX - tileW : offsetX;
      let idx = 0;
      const glowScale = 1.1;

      for (let tx = startX; tx < width; tx += tileW) {
        for (let i = 0; i < GARLAND_BULB_SPOTS.length; i++) {
          const [ux, uy, color] = GARLAND_BULB_SPOTS[i];
          const x = tx + ux * tileW;
          if (x < -20 || x > width + 20) continue;
          const y = uy * height;
          const pulse = 0.45 + 0.55 * Math.sin(t * (1.8 + (idx % 4) * 0.45) + idx * 1.35);
          const rad = Math.max(8, height * 0.28 + pulse * height * 0.16) * glowScale;
          const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
          g.addColorStop(0, color);
          g.addColorStop(0.45, color.replace(/[\d.]+\)$/, "0.24)"));
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = 0.68 * pulse;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, Math.PI * 2);
          ctx.fill();
          idx++;
        }
      }
      ctx.restore();
    };

    resize();

    if (!isWindowFocused || document.hidden || visualMode === "lite" || reducedMotion) {
      draw(0.8);
      window.addEventListener("resize", resize);
      return () => window.removeEventListener("resize", resize);
    }

    let rafId = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      draw((now - t0) / 1000);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [isWindowFocused, visualMode]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-[50px] z-30 overflow-visible"
      style={{ height: `${GARLAND_HEIGHT_PX}px` }}
    >
      <div
        className="h-full w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.62)]"
        style={{
          backgroundImage: `url("${CHRISTMAS_ASSETS.garland}")`,
          backgroundRepeat: "repeat-x",
          backgroundPosition: "center top",
          backgroundSize: "auto 100%",
        }}
      />
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />
    </div>
  );
}

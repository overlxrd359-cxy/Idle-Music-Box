import { useEffect, useRef } from "react";
import { isHolidaySnowActive } from "@/lib/holiday";
import { useAppStore } from "@/stores/useAppStore";

interface SnowParticle {
  x: number;
  y: number;
  radius: number;
  vy: number;
  vx: number;
  phase: number;
  wobbleSpeed: number;
  wobbleAmp: number;
  alpha: number;
  layer: "far" | "near";
  crystal: boolean;
  tint: string;
}

interface ChristmasSnowCanvasProps {
  /** `"global"` overlays the main window subtly; `"lyrics"` renders slower bokeh flakes in LyricsStageModal. */
  variant?: "global" | "lyrics";
}

const SNOW_TINTS = [
  "244, 250, 255", // crisp ice white
  "224, 247, 255", // glacier tint
  "214, 252, 246", // subtle aurora mint snow
  "255, 248, 232", // warm starlight snow
];

function createParticles(
  width: number,
  height: number,
  variant: "global" | "lyrics",
): SnowParticle[] {
  const isLyrics = variant === "lyrics";
  const farCount = isLyrics ? 16 : 34;
  const nearCount = isLyrics ? 12 : 20; // total <= 54 particles (strictly <= 60 budget)
  const list: SnowParticle[] = [];

  for (let i = 0; i < farCount; i++) {
    list.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: isLyrics ? 1.1 + Math.random() * 1.3 : 0.9 + Math.random() * 1.15,
      vy: (isLyrics ? 9 : 16) + Math.random() * (isLyrics ? 8 : 14),
      vx: -3 + Math.random() * 7,
      phase: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.4 + Math.random() * 0.6,
      wobbleAmp: 6 + Math.random() * 10,
      alpha: isLyrics ? 0.16 + Math.random() * 0.22 : 0.22 + Math.random() * 0.28,
      layer: "far",
      crystal: false,
      tint: SNOW_TINTS[i % SNOW_TINTS.length],
    });
  }

  for (let i = 0; i < nearCount; i++) {
    const radius = isLyrics ? 2.2 + Math.random() * 2.2 : 1.9 + Math.random() * 1.8;
    list.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius,
      vy: (isLyrics ? 14 : 26) + Math.random() * (isLyrics ? 12 : 22),
      vx: -5 + Math.random() * 11,
      phase: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.65 + Math.random() * 0.75,
      wobbleAmp: 11 + Math.random() * 16,
      alpha: isLyrics ? 0.26 + Math.random() * 0.28 : 0.38 + Math.random() * 0.34,
      layer: "near",
      crystal: radius >= 2.8,
      tint: SNOW_TINTS[(i + 1) % SNOW_TINTS.length],
    });
  }

  return list;
}

function drawSnowCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  tint: string,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = `rgba(${tint}, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 0.85;
  ctx.lineCap = "round";
  for (let arm = 0; arm < 3; arm++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Ultra-lightweight two-layer depth snowfall overlay (<= 54 particles).
 * - Automatically freezes to 0fps when window loses focus, document is hidden, or prefers-reduced-motion.
 * - Unmounts completely in `lite` visual mode, when snow is toggled off, or in Stealth Mode (0 MB / 0% GPU).
 */
export function ChristmasSnowCanvas({ variant = "global" }: ChristmasSnowCanvasProps) {
  const holidayDecorMode = useAppStore((s) => s.holidayDecorMode);
  const holidaySnowEnabled = useAppStore((s) => s.holidaySnowEnabled);
  const visualMode = useAppStore((s) => s.visualMode);
  const isWindowFocused = useAppStore((s) => s.isWindowFocused);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const active = isHolidaySnowActive(holidayDecorMode, holidaySnowEnabled, visualMode);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const particles = createParticles(width, height, variant);

    const drawFrame = (dt: number, elapsed: number) => {
      ctx.clearRect(0, 0, width, height);
      const breeze = Math.sin(elapsed * 0.28) * (variant === "lyrics" ? 5 : 9);

      for (const p of particles) {
        if (dt > 0) {
          p.phase += p.wobbleSpeed * dt;
          p.y += p.vy * dt;
          p.x += (p.vx + breeze + Math.sin(p.phase) * p.wobbleAmp) * dt;

          if (p.y > height + 10) {
            p.y = -8 - Math.random() * 24;
            p.x = Math.random() * width;
          }
          if (p.x > width + 14) {
            p.x = -10;
          } else if (p.x < -14) {
            p.x = width + 10;
          }
        }

        if (p.crystal) {
          drawSnowCrystal(ctx, p.x, p.y, p.radius * 1.15, p.phase * 0.35, p.tint, p.alpha * 0.9);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 0.45, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.tint}, ${(p.alpha * 0.75).toFixed(3)})`;
          ctx.fill();
        } else {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 1.8);
          grad.addColorStop(0, `rgba(${p.tint}, ${p.alpha.toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(${p.tint}, ${(p.alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${p.tint}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    // Draw one calm static frame if unfocused or reduced motion, then stop RAF completely (0fps).
    if (!isWindowFocused || document.hidden || reducedMotion) {
      drawFrame(0, 0);
      window.addEventListener("resize", resize);
      return () => window.removeEventListener("resize", resize);
    }

    let rafId = 0;
    let lastTs = performance.now();
    const startTs = lastTs;

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      drawFrame(dt, (now - startTs) / 1000);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener("resize", resize);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [active, isWindowFocused, variant]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none fixed inset-0 ${variant === "lyrics" ? "z-[41]" : "z-[15]"}`}
    />
  );
}

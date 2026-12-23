import { useEffect, useRef } from "react";
import { CHRISTMAS_ASSETS } from "@/components/christmas/christmasAssets";
import { isHolidaySnowActive } from "@/lib/holiday";
import { useAppStore } from "@/stores/useAppStore";

interface SnowParticle {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  phase: number;
  rot: number;
  rotSpd: number;
  alpha: number;
  isCrystal: boolean;
  spriteIdx: number;
}

interface LandingSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
}

interface RibbonPoint {
  x: number;
  y: number;
  age: number;
}

interface DiamondGlint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  color: string;
}

interface RigPose {
  img: HTMLImageElement;
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  dw: number;
  dh: number;
}

interface ChristmasSnowCanvasProps {
  /** `"global"` overlays the full main window + periodic articulated 3D Santa sleigh; `"lyrics"` renders slower dreamy snowflakes in LyricsStageModal. */
  variant?: "global" | "lyrics";
}

function createParticles(
  width: number,
  height: number,
  variant: "global" | "lyrics",
): SnowParticle[] {
  const isLyrics = variant === "lyrics";
  const count = isLyrics ? 46 : 120;
  const list: SnowParticle[] = [];

  for (let i = 0; i < count; i++) {
    const isCrystal = i % 3 === 0;
    const depth = isCrystal ? 0.65 + Math.random() * 0.55 : 0.3 + Math.random() * 0.7;
    const speedScale = isLyrics ? 0.52 : 1.0;
    list.push({
      x: Math.random() * width,
      y: Math.random() * height,
      size: isCrystal
        ? (isLyrics ? 10 : 9) + depth * (isLyrics ? 10 : 11)
        : 1.4 + depth * (isLyrics ? 2.6 : 2.7),
      vy: (18 + depth * 36) * speedScale,
      vx: (-6 + Math.random() * 14) * speedScale,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() - 0.5) * (isLyrics ? 0.6 : 1.05),
      alpha: isCrystal
        ? (isLyrics ? 0.42 : 0.55) + depth * (isLyrics ? 0.32 : 0.4)
        : (isLyrics ? 0.24 : 0.32) + depth * (isLyrics ? 0.34 : 0.46),
      isCrystal,
      spriteIdx: i % 4,
    });
  }

  return list;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  alpha: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(0, 0, size, 0);
  ctx.quadraticCurveTo(0, 0, 0, size);
  ctx.quadraticCurveTo(0, 0, -size, 0);
  ctx.quadraticCurveTo(0, 0, 0, -size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function worldAnchor(pose: RigPose, ux: number, uy: number): { x: number; y: number } {
  const lx = (ux - 0.5) * pose.dw * pose.sx;
  const ly = (uy - 0.5) * pose.dh * pose.sy;
  const c = Math.cos(pose.rot);
  const s = Math.sin(pose.rot);
  return {
    x: pose.x + lx * c - ly * s,
    y: pose.y + lx * s + ly * c,
  };
}

/**
 * Full-viewport 3D ice-crystal snowfall + periodic 4-piece physics-articulated Santa Sleigh.
 * - Uses 4 real macro 6-sided glacier crystal WebP sprites + gentle mouse breeze interaction.
 * - Sleigh + 3 leaping reindeer animate independently along a curved soaring flight spline
 *   strictly below the Navbar + Garland safe zone, with dynamic catenary golden reins and
 *   a whisper-thin tapered gold-aurora magic ribbon.
 * - Freezes strictly to 0fps on blur/hidden/reduced-motion and unmounts cleanly in Stealth/lite mode.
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

    const flakeImages = CHRISTMAS_ASSETS.flakes.map((src) => {
      const im = new Image();
      im.src = src;
      return im;
    });

    const rigImgs =
      variant === "global"
        ? {
            sleigh: Object.assign(new Image(), { src: CHRISTMAS_ASSETS.sleighBody }),
            deer1: Object.assign(new Image(), { src: CHRISTMAS_ASSETS.deer1 }),
            deer2: Object.assign(new Image(), { src: CHRISTMAS_ASSETS.deer2 }),
            deer3: Object.assign(new Image(), { src: CHRISTMAS_ASSETS.deer3 }),
          }
        : null;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles = createParticles(width, height, variant);
    const landingSparkles: LandingSparkle[] = [];

    // Periodic Santa sleigh state (first graceful flyby at 5s, then every ~46s)
    const sleigh = {
      active: false,
      progress: -0.26,
      nextFlybyAt: 5.0,
      ribbon: [] as RibbonPoint[],
      glints: [] as DiamondGlint[],
    };

    let mouseWind = 0;

    const resize = () => {
      const prevW = width;
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (Math.abs(width - prevW) > 60) {
        particles = createParticles(width, height, variant);
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (variant !== "global") return;
      mouseWind = (e.clientX / Math.max(1, width) - 0.5) * 58;
    };
    const onMouseLeave = () => {
      mouseWind = 0;
    };

    resize();

    const drawFrame = (dt: number, elapsed: number) => {
      ctx.clearRect(0, 0, width, height);
      const floorY = variant === "global" ? Math.max(120, height - 78) : height + 16;
      const wind = Math.sin(elapsed * 0.42) * (variant === "lyrics" ? 8 : 14) + mouseWind;

      // 1. Macro ice crystal snowflakes + depth bokeh snow
      for (const p of particles) {
        if (dt > 0) {
          p.phase += dt * 1.25;
          p.rot += p.rotSpd * dt;
          p.y += p.vy * dt;
          p.x += (p.vx + wind + Math.sin(p.phase) * (variant === "lyrics" ? 9 : 14)) * dt;

          if (p.x > width + 20) p.x = -18;
          else if (p.x < -20) p.x = width + 18;

          if (p.y > floorY) {
            if (variant === "global" && Math.random() < 0.2 && landingSparkles.length < 24) {
              landingSparkles.push({
                x: p.x,
                y: floorY - 2,
                vx: (Math.random() - 0.5) * 16,
                vy: -8 - Math.random() * 12,
                r: 1.3,
                life: 0.48,
              });
            }
            p.y = -16 - Math.random() * 34;
            p.x = Math.random() * width;
          }
        }

        const sprite = flakeImages[p.spriteIdx];
        if (p.isCrystal && sprite?.complete && sprite.naturalWidth > 0) {
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
          ctx.restore();
        } else {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 1.8);
          grad.addColorStop(0, `rgba(255, 255, 255, ${p.alpha.toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(224, 242, 254, ${(p.alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, "rgba(224, 242, 254, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Soft snow-landing sparkles along PlayerBar snow ledge
      for (let i = landingSparkles.length - 1; i >= 0; i--) {
        const sp = landingSparkles[i];
        sp.life -= dt * 1.4;
        if (sp.life <= 0) {
          landingSparkles.splice(i, 1);
          continue;
        }
        sp.vy += 45 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. Periodic 4-Piece Physics-Articulated 3D Santa Sleigh & Galloping Reindeer
      if (variant === "global" && rigImgs && dt > 0) {
        const rigReady =
          rigImgs.sleigh.complete &&
          rigImgs.deer1.complete &&
          rigImgs.deer2.complete &&
          rigImgs.deer3.complete &&
          rigImgs.sleigh.naturalWidth > 0;

        if (!sleigh.active && rigReady && elapsed >= sleigh.nextFlybyAt) {
          sleigh.active = true;
          sleigh.progress = -0.24;
          sleigh.ribbon = [];
          sleigh.glints = [];
        }

        if (sleigh.active && rigReady) {
          sleigh.progress += dt * 0.088;
          const unit = Math.min(0.42, Math.max(0.28, (width / 1180) * 0.38));
          // Guaranteed safe flight corridor strictly below Navbar (56px) + Garland (42px) + 46px breathing margin
          const safeTopY = 56 + 42 + 46;

          const flightY = (xPx: number) => {
            const u = xPx / Math.max(1, width);
            return safeTopY + 26 + Math.sin(u * Math.PI * 1.55 - 0.55) * 22;
          };
          const flightPitch = (xPx: number) =>
            Math.atan2(flightY(xPx + 14) - flightY(xPx - 14), 28);

          const leadX = sleigh.progress * (width + 360) - 90;
          const strideSpeed = 5.4;

          const defs = [
            {
              key: "sleigh" as const,
              img: rigImgs.sleigh,
              x: leadX - 246 * unit * 1.45,
              phase: elapsed * strideSpeed - 2.65,
              bobAmp: 3.2,
              pitchAmp: 0.045,
              flexAmp: 0.012,
              yOffset: 4 * unit,
            },
            {
              key: "deer1" as const,
              img: rigImgs.deer1,
              x: leadX - 134 * unit * 1.45,
              phase: elapsed * strideSpeed - 1.75,
              bobAmp: 7.0,
              pitchAmp: 0.14,
              flexAmp: 0.036,
              yOffset: 0,
            },
            {
              key: "deer2" as const,
              img: rigImgs.deer2,
              x: leadX - 66 * unit * 1.45,
              phase: elapsed * strideSpeed - 0.88,
              bobAmp: 7.4,
              pitchAmp: 0.145,
              flexAmp: 0.038,
              yOffset: -2 * unit,
            },
            {
              key: "deer3" as const,
              img: rigImgs.deer3,
              x: leadX,
              phase: elapsed * strideSpeed,
              bobAmp: 7.8,
              pitchAmp: 0.15,
              flexAmp: 0.04,
              yOffset: -4 * unit,
            },
          ];

          const poses = {} as Record<"sleigh" | "deer1" | "deer2" | "deer3", RigPose>;
          for (const d of defs) {
            const y = flightY(d.x) + d.yOffset - Math.sin(d.phase) * d.bobAmp;
            const gallopPitch = -Math.cos(d.phase) * d.pitchAmp;
            const rot = flightPitch(d.x) + gallopPitch;
            const sx = 1 + Math.sin(d.phase) * d.flexAmp;
            const sy = 1 - Math.sin(d.phase) * (d.flexAmp * 0.65);
            poses[d.key] = {
              img: d.img,
              x: d.x,
              y,
              rot,
              sx,
              sy,
              dw: d.img.naturalWidth * unit,
              dh: d.img.naturalHeight * unit,
            };
          }

          // A. Whisper-thin tapered gold-aurora magic ribbon trailing off sleigh runner
          const runnerTail = worldAnchor(poses.sleigh, 0.06, 0.86);
          sleigh.ribbon.push({ x: runnerTail.x, y: runnerTail.y, age: 0 });
          for (let i = sleigh.ribbon.length - 1; i >= 0; i--) {
            sleigh.ribbon[i].age += dt;
            sleigh.ribbon[i].x -= 14 * dt;
            sleigh.ribbon[i].y += 4 * dt;
            if (sleigh.ribbon[i].age > 0.95) sleigh.ribbon.splice(i, 1);
          }

          if (sleigh.ribbon.length > 2) {
            ctx.save();
            ctx.globalCompositeOperation = "screen";
            ctx.lineCap = "round";
            for (let i = 1; i < sleigh.ribbon.length; i++) {
              const prev = sleigh.ribbon[i - 1];
              const cur = sleigh.ribbon[i];
              const life = Math.max(0, 1 - cur.age / 0.95);
              ctx.strokeStyle = `rgba(253, 230, 138, ${(life * life * 0.4).toFixed(3)})`;
              ctx.lineWidth = Math.max(0.4, life * 2.2);
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y);
              ctx.lineTo(cur.x, cur.y);
              ctx.stroke();

              ctx.strokeStyle = `rgba(125, 211, 252, ${(life * life * 0.22).toFixed(3)})`;
              ctx.lineWidth = Math.max(0.3, life * 1.2);
              ctx.beginPath();
              ctx.moveTo(prev.x, prev.y - 3);
              ctx.lineTo(cur.x, cur.y - 3);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Sparse crisp 4-point diamond star glints
          if (Math.random() < dt * 10 && sleigh.glints.length < 14) {
            sleigh.glints.push({
              x: runnerTail.x + (Math.random() - 0.5) * 8,
              y: runnerTail.y + (Math.random() - 0.5) * 8,
              vx: -10 - Math.random() * 14,
              vy: 4 + Math.random() * 10,
              size: 2.2 + Math.random() * 2.6,
              life: 1,
              color: Math.random() > 0.35 ? "#fef3c7" : "#bae6fd",
            });
          }
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          for (let i = sleigh.glints.length - 1; i >= 0; i--) {
            const gl = sleigh.glints[i];
            gl.life -= dt * 1.15;
            if (gl.life <= 0) {
              sleigh.glints.splice(i, 1);
              continue;
            }
            gl.x += gl.vx * dt;
            gl.y += gl.vy * dt;
            drawFourPointStar(ctx, gl.x, gl.y, gl.size * gl.life, gl.life * 0.85, gl.color);
          }
          ctx.restore();

          // B. Dynamic catenary golden reins flexing between Santa & galloping reindeer
          const hand = worldAnchor(poses.sleigh, 0.7, 0.43);
          const sleighBow = worldAnchor(poses.sleigh, 0.9, 0.64);
          const d1Bridle = worldAnchor(poses.deer1, 0.84, 0.44);
          const d1Harness = worldAnchor(poses.deer1, 0.52, 0.62);
          const d2Bridle = worldAnchor(poses.deer2, 0.84, 0.44);
          const d2Harness = worldAnchor(poses.deer2, 0.52, 0.62);
          const d3Bridle = worldAnchor(poses.deer3, 0.84, 0.44);
          const d3Harness = worldAnchor(poses.deer3, 0.52, 0.62);

          const drawRein = (
            a: { x: number; y: number },
            b: { x: number; y: number },
            sag: number,
            alpha: number,
          ) => {
            ctx.strokeStyle = `rgba(253, 224, 138, ${alpha})`;
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + sag, b.x, b.y);
            ctx.stroke();
          };
          drawRein(hand, d1Bridle, 5, 0.68);
          drawRein(d1Bridle, d2Bridle, 4, 0.62);
          drawRein(d2Bridle, d3Bridle, 4, 0.62);
          drawRein(sleighBow, d1Harness, 6, 0.58);
          drawRein(d1Harness, d2Harness, 5, 0.52);
          drawRein(d2Harness, d3Harness, 5, 0.52);

          // C. Render 4 articulated 3D sprites
          for (const key of ["sleigh", "deer1", "deer2", "deer3"] as const) {
            const pose = poses[key];
            ctx.save();
            ctx.translate(pose.x, pose.y);
            ctx.rotate(pose.rot);
            ctx.scale(pose.sx, pose.sy);
            ctx.drawImage(pose.img, -pose.dw / 2, -pose.dh / 2, pose.dw, pose.dh);
            ctx.restore();
          }

          // D. Rudolph glowing ruby nose beacon
          const nose = worldAnchor(poses.deer3, 0.875, 0.415);
          const rp = 0.65 + 0.35 * Math.sin(elapsed * 7);
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          const rg = ctx.createRadialGradient(nose.x, nose.y, 0, nose.x, nose.y, 12 * rp);
          rg.addColorStop(0, "rgba(255, 70, 100, 0.85)");
          rg.addColorStop(1, "rgba(255, 70, 100, 0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(nose.x, nose.y, 12 * rp, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (sleigh.progress > 1.24) {
            sleigh.active = false;
            sleigh.nextFlybyAt = elapsed + 46;
            sleigh.ribbon = [];
            sleigh.glints = [];
          }
        }
      }
    };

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
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseleave", onMouseLeave);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseleave", onMouseLeave);
    };
  }, [active, isWindowFocused, variant]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none fixed inset-0 block h-full w-full ${
        variant === "lyrics" ? "z-[41]" : "z-[15]"
      }`}
    />
  );
}

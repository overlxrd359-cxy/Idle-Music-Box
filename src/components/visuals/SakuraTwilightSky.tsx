import { useEffect, useRef } from "react";
import { createFullscreenProgram, resizeScaledCanvas } from "@/components/visuals/webglUtils";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";

// Makoto Shinkai inspired cinematic twilight sunset:
// Indigo zenith -> royal plum -> crimson-rose -> molten coral-gold horizon,
// volumetric rim-lit sunset cloud sea, crepuscular rays, and twin-layered misty mountain ridges.
const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_res;
uniform float u_time;
uniform float u_bass;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.82, 0.57, -0.57, 0.82);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float farMountain(float x) {
  float h = 0.145;
  h += sin(x * 1.45 + 0.3) * 0.045;
  h += sin(x * 3.1 - 1.2) * 0.024;
  h += sin(x * 6.8 + 0.7) * 0.011;
  h += sin(x * 14.5 - 0.5) * 0.004;
  return h;
}

float nearMountain(float x) {
  float h = 0.078;
  h += sin(x * 2.1 - 0.9) * 0.030;
  h += sin(x * 4.8 + 1.6) * 0.016;
  h += sin(x * 10.4 - 0.3) * 0.006;
  return h;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / max(u_res.y, 1.0);

  // 1) Multi-stop Shinkai twilight sky gradient
  vec3 zenith = vec3(0.075, 0.055, 0.185);
  vec3 upperPlum = vec3(0.245, 0.108, 0.315);
  vec3 crimsonRose = vec3(0.690, 0.220, 0.375);
  vec3 sunsetCoral = vec3(0.955, 0.505, 0.385);
  vec3 horizonGold = vec3(1.000, 0.815, 0.585);

  vec3 sky = mix(horizonGold, sunsetCoral, smoothstep(0.06, 0.28, uv.y));
  sky = mix(sky, crimsonRose, smoothstep(0.22, 0.52, uv.y));
  sky = mix(sky, upperPlum, smoothstep(0.45, 0.78, uv.y));
  sky = mix(sky, zenith, smoothstep(0.70, 1.02, uv.y));

  // 2) Setting sun glow & soft crepuscular twilight rays near lower-left horizon
  vec2 sunUv = vec2(0.26, 0.21);
  vec2 toSun = vec2((uv.x - sunUv.x) * aspect, uv.y - sunUv.y);
  float sunDist = length(toSun);
  float sunHalo = exp(-sunDist * 2.15) * (0.72 + u_bass * 0.18);
  float sunCore = exp(-sunDist * 9.5) * 0.75;
  sky += vec3(1.0, 0.68, 0.44) * sunHalo * 0.55;
  sky += vec3(1.0, 0.90, 0.72) * sunCore * 0.55;

  float rayAngle = atan(toSun.y, toSun.x);
  float rays = pow(max(0.0, sin(rayAngle * 7.0 + u_time * 0.08) * 0.5 + 0.5), 3.0);
  rays *= exp(-sunDist * 1.4) * smoothstep(-0.02, 0.35, uv.y - sunUv.y);
  sky += vec3(1.0, 0.72, 0.52) * rays * (0.14 + u_bass * 0.06);

  // 3) Billowing layered twilight cloud sea lit from below by the setting sun
  float t = u_time * (0.022 + u_bass * 0.008);
  vec2 cloudUv = vec2(uv.x * aspect * 1.15 + t * 0.55, uv.y * 2.45 - 0.15);
  float q = fbm(cloudUv * 0.85 + vec2(t * 0.3, -t * 0.12));
  float cloudDensity = fbm(cloudUv + vec2(q * 0.9, -q * 0.35));

  // Concentrate dramatic cumulus banks in the mid/lower sky band
  float bandMask = smoothstep(0.08, 0.34, uv.y) * smoothstep(0.96, 0.42, uv.y);
  float cMask = smoothstep(0.41, 0.76, cloudDensity) * bandMask;

  // Rim lighting: bright peach-gold undersides facing the sun, deep plum-violet shaded tops
  float rimSample = fbm(cloudUv + vec2(-0.08, -0.14) + vec2(q * 0.9, -q * 0.35));
  float rimLight = clamp((cloudDensity - rimSample) * 3.8 + 0.45, 0.0, 1.0);
  float sunProximity = exp(-sunDist * 1.35);

  vec3 cloudDark = mix(vec3(0.21, 0.10, 0.25), vec3(0.46, 0.17, 0.31), sunProximity);
  vec3 cloudLit = mix(vec3(0.95, 0.49, 0.47), vec3(1.0, 0.82, 0.58), sunProximity * 0.85);
  vec3 cloudCol = mix(cloudDark, cloudLit, smoothstep(0.22, 0.88, rimLight) * (0.65 + sunProximity * 0.45));
  sky = mix(sky, cloudCol, cMask * 0.86);

  // High wispy pink cirrus streaks in upper twilight
  vec2 cirrusUv = vec2(uv.x * aspect * 1.8 - t * 0.35, uv.y * 5.2);
  float cirrus = smoothstep(0.56, 0.82, fbm(cirrusUv)) * smoothstep(0.48, 0.85, uv.y) * smoothstep(1.0, 0.80, uv.y);
  sky += vec3(0.98, 0.55, 0.62) * cirrus * 0.26;

  // 4) Twin-layered misty mountain silhouettes with warm sunset valley haze
  float farH = farMountain(uv.x * 3.1);
  float farRidge = smoothstep(farH + 0.005, farH - 0.003, uv.y);
  vec3 farCol = mix(vec3(0.21, 0.09, 0.21), vec3(0.45, 0.18, 0.28), exp(-sunDist * 1.5));
  sky = mix(sky, farCol, farRidge * 0.88);

  // Atmospheric rose-gold mist hovering between far and near ridges
  float valleyMist = exp(-abs(uv.y - farH * 0.72) * 18.0) * (0.28 + sunProximity * 0.24);
  sky += vec3(1.0, 0.66, 0.54) * valleyMist;

  float nearH = nearMountain(uv.x * 3.4);
  float nearRidge = smoothstep(nearH + 0.004, nearH - 0.002, uv.y);
  vec3 nearCol = vec3(0.082, 0.038, 0.095);
  sky = mix(sky, nearCol, nearRidge * 0.94);

  // Subtle optical framing & anti-banding dither
  float vig = 1.0 - dot(p * vec2(0.48, 0.55), p * vec2(0.48, 0.55));
  sky *= clamp(vig + 0.32, 0.62, 1.0);
  sky += (hash21(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.008;

  fragColor = vec4(clamp(sky, 0.0, 1.0), 1.0);
}
`;

interface SakuraPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  tumblePhase: number;
  tumbleSpeed: number;
  swayPhase: number;
  alpha: number;
  tint: string;
  edgeTint: string;
}

interface TwilightMote {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  alpha: number;
  color: string;
}

interface DuskStar {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  alpha: number;
}

const PETAL_COLORS: ReadonlyArray<[string, string]> = [
  ["rgba(255, 214, 226, 0.88)", "rgba(251, 146, 174, 0.55)"],
  ["rgba(255, 232, 238, 0.85)", "rgba(244, 114, 152, 0.45)"],
  ["rgba(255, 218, 200, 0.82)", "rgba(251, 146, 120, 0.48)"],
];

function drawSakuraPetal(ctx: CanvasRenderingContext2D, p: SakuraPetal) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  const scaleY = 0.42 + 0.58 * Math.abs(Math.cos(p.tumblePhase));
  ctx.scale(1, scaleY);
  ctx.globalAlpha = p.alpha;

  const s = p.size;
  const grad = ctx.createLinearGradient(-s, -s, s, s);
  grad.addColorStop(0, p.tint);
  grad.addColorStop(1, p.edgeTint);
  ctx.fillStyle = grad;

  // Authentic notched sakura petal silhouette
  ctx.beginPath();
  ctx.moveTo(0, s * 0.9);
  ctx.bezierCurveTo(-s * 0.95, s * 0.35, -s * 0.9, -s * 0.65, -s * 0.18, -s * 0.92);
  ctx.lineTo(0, -s * 0.56);
  ctx.lineTo(s * 0.18, -s * 0.92);
  ctx.bezierCurveTo(s * 0.9, -s * 0.65, s * 0.95, s * 0.35, 0, s * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function SakuraTwilightSky() {
  const visualMode = useAppStore((s) => s.visualMode);
  const isWindowFocused = useAppStore((s) => s.isWindowFocused);
  const audioReactive = useAppStore((s) => s.auroraAudioReactive);

  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // WebGL2 Twilight Cloud Sea + Sun + Mountain Horizon
  useEffect(() => {
    if (visualMode === "lite") return;
    const canvas = glCanvasRef.current;
    if (!canvas) return;

    const ctx = createFullscreenProgram(canvas, FRAG_SRC);
    if (!ctx) return;

    const { gl, program, cleanup } = ctx;
    const uRes = gl.getUniformLocation(program, "u_res");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uBass = gl.getUniformLocation(program, "u_bass");

    const onResize = () => {
      const { width, height } = resizeScaledCanvas(canvas, 0.65);
      gl.viewport(0, 0, width, height);
    };
    onResize();
    window.addEventListener("resize", onResize);

    let rafId = 0;
    let lastRender = 0;
    let simTime = 14.0;
    let smoothBass = 0;

    const renderFrame = (now: number) => {
      if (visualMode === "full" && isWindowFocused) {
        rafId = window.requestAnimationFrame(renderFrame);
        if (now - lastRender < 32) return; // ~30fps cap for silky motion at low GPU
        const dt = lastRender === 0 ? 0.032 : Math.min(0.08, (now - lastRender) / 1000);
        lastRender = now;
        simTime += dt;
      }

      const playerState = usePlayerStore.getState();
      const targetBass =
        audioReactive && visualMode === "full" && isWindowFocused && playerState.snapshot.isPlaying
          ? playerState.energy.bass
          : 0;
      smoothBass += (targetBass - smoothBass) * 0.08;

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, simTime);
      gl.uniform1f(uBass, smoothBass);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      cleanup();
    };
  }, [visualMode, isWindowFocused, audioReactive]);

  // Canvas2D Overlay: Zenith Twilight Stars + Sparse 3D-Tumbling Sakura Petals + Golden Motes
  useEffect(() => {
    if (visualMode === "lite") return;
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const stars: DuskStar[] = Array.from({ length: 48 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h * 0.44,
      r: 0.65 + Math.random() * 1.15,
      phase: Math.random() * Math.PI * 2,
      speed: 0.012 + Math.random() * 0.025,
      alpha: 0.25 + Math.random() * 0.55,
    }));

    const petals: SakuraPetal[] = Array.from({ length: 28 }, () => {
      const [tint, edgeTint] = PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)];
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: -0.35 - Math.random() * 0.55,
        vy: 0.35 + Math.random() * 0.55,
        size: 4.5 + Math.random() * 5.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.018,
        tumblePhase: Math.random() * Math.PI * 2,
        tumbleSpeed: 0.018 + Math.random() * 0.024,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: 0.32 + Math.random() * 0.46,
        tint,
        edgeTint,
      };
    });

    const motes: TwilightMote[] = Array.from({ length: 18 }, () => ({
      x: Math.random() * w,
      y: h * (0.45 + Math.random() * 0.55),
      r: 1.5 + Math.random() * 3.4,
      vy: -0.14 - Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.28,
      color: Math.random() > 0.45 ? "#fde68a" : "#fda4af",
    }));

    let rafId = 0;
    let tick = 0;
    let lastTs = 0;

    const draw = (ts: number) => {
      if (visualMode === "full" && isWindowFocused) {
        rafId = window.requestAnimationFrame(draw);
        if (ts - lastTs < 32) return;
        lastTs = ts;
      }

      tick += 1;
      ctx.clearRect(0, 0, w, h);

      // Upper indigo dusk stars
      for (const s of stars) {
        const twinkle =
          visualMode === "full" ? 0.55 + 0.45 * Math.sin(tick * s.speed + s.phase) : 0.85;
        ctx.globalAlpha = s.alpha * twinkle;
        ctx.fillStyle = "#fff5f7";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm golden bokeh motes near horizon
      for (const m of motes) {
        if (visualMode === "full") {
          m.y += m.vy;
          m.x += Math.sin(tick * 0.015 + m.phase) * 0.22;
          if (m.y < h * 0.22) {
            m.y = h + 12;
            m.x = Math.random() * w;
          }
        }
        const pulse = 0.55 + 0.45 * Math.sin(tick * 0.025 + m.phase);
        const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 3.2);
        grad.addColorStop(0, m.color);
        grad.addColorStop(1, "rgba(255, 200, 160, 0)");
        ctx.globalAlpha = m.alpha * pulse;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sparse tumbling sakura petals
      for (const p of petals) {
        if (visualMode === "full") {
          p.x += p.vx + Math.sin(tick * 0.018 + p.swayPhase) * 0.45;
          p.y += p.vy;
          p.rot += p.vRot;
          p.tumblePhase += p.tumbleSpeed;

          if (p.y > h + 20 || p.x < -24) {
            p.x = Math.random() * (w * 1.25);
            p.y = -18 - Math.random() * 40;
          }
        }
        drawSakuraPetal(ctx, p);
      }

      ctx.globalAlpha = 1;
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [visualMode, isWindowFocused]);

  if (visualMode === "lite") {
    return (
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage:
            "linear-gradient(180deg, #160e2c 0%, #3d1844 45%, #7e2a4a 78%, #2a1222 100%)",
        }}
      />
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#140c24]">
      <canvas ref={glCanvasRef} className="absolute inset-0 h-full w-full object-cover" />
      <canvas ref={fxCanvasRef} className="absolute inset-0 h-full w-full" />
      {/* Gentle warm-plum readability scrim (keeps sunset vivid while lower cards stay crisp) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(16, 8, 26, 0.22) 0%, rgba(22, 10, 26, 0.34) 54%, rgba(16, 7, 20, 0.62) 100%)",
        }}
      />
    </div>
  );
}

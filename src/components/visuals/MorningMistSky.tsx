import { useEffect, useRef } from "react";
import { createFullscreenProgram, resizeScaledCanvas } from "@/components/visuals/webglUtils";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";

// Luminous Makoto Shinkai / macOS Sonoma daylight cloudscape for the Light Theme ("晨雾晴空"):
// Clear cerulean-azure zenith -> airy mist blue -> sunlit porcelain horizon,
// billowing silver-gold sunlit cumulus clouds, and diagonal warm Tyndall god-rays.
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
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 m = mat2(0.82, 0.57, -0.57, 0.82);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p * 2.02 + vec2(3.1, 1.4);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(u_res.y, 1.0);

  // 1) Crisp morning azure-to-porcelain sky gradient
  vec3 zenithAzure = vec3(0.37, 0.67, 0.96);
  vec3 midSkyBlue = vec3(0.67, 0.84, 0.98);
  vec3 lowerMist = vec3(0.88, 0.94, 0.99);
  vec3 warmHorizon = vec3(0.985, 0.965, 0.935);

  vec3 sky = mix(warmHorizon, lowerMist, smoothstep(0.0, 0.34, uv.y));
  sky = mix(sky, midSkyBlue, smoothstep(0.28, 0.68, uv.y));
  sky = mix(sky, zenithAzure, smoothstep(0.62, 1.02, uv.y));

  // 2) Morning sun bloom in upper-left corner
  vec2 sunUv = vec2(0.14, 0.92);
  vec2 toSun = vec2((uv.x - sunUv.x) * aspect, uv.y - sunUv.y);
  float sunDist = length(toSun);
  float sunGlow = exp(-sunDist * 1.45) * (0.42 + u_bass * 0.10);
  sky = mix(sky, vec3(1.0, 0.985, 0.935), clamp(sunGlow, 0.0, 0.72));

  // 3) Billowing sunlit cumulus clouds (soft white tops + airy periwinkle shadows)
  float t = u_time * (0.018 + u_bass * 0.006);
  vec2 cUv = vec2(uv.x * aspect * 1.05 + t * 0.45, uv.y * 2.15 - t * 0.08);
  float warp = fbm(cUv * 0.75 + vec2(t * 0.2, 0.0));
  float density = fbm(cUv + vec2(warp * 0.8, warp * 0.35));

  float cloudMask = smoothstep(0.43, 0.79, density) * smoothstep(0.04, 0.28, uv.y);
  float lightSample = fbm(cUv + vec2(-0.10, 0.12) + vec2(warp * 0.8, warp * 0.35));
  float sunLit = clamp((density - lightSample) * 3.2 + 0.56, 0.0, 1.0);

  vec3 cloudShadow = vec3(0.75, 0.85, 0.96);
  vec3 cloudSunlit = vec3(1.0, 0.995, 0.98);
  vec3 cloudCol = mix(cloudShadow, cloudSunlit, smoothstep(0.25, 0.85, sunLit));
  sky = mix(sky, cloudCol, cloudMask * 0.82);

  // 4) Soft diagonal Tyndall daylight god-rays streaming across the mist
  float diag = uv.x * 0.85 + (1.0 - uv.y) * 0.55;
  float beam1 = pow(max(0.0, sin(diag * 11.5 - u_time * 0.12) * 0.5 + 0.5), 4.0);
  float beam2 = pow(max(0.0, sin(diag * 19.0 + u_time * 0.09 + 1.4) * 0.5 + 0.5), 5.0);
  float beamFade = exp(-sunDist * 0.85) * smoothstep(0.05, 0.55, uv.y);
  sky += vec3(1.0, 0.98, 0.91) * (beam1 * 0.10 + beam2 * 0.06) * beamFade * (1.0 + u_bass * 0.35);

  // 5) Gentle porcelain readability veil toward lower/center UI zone so dark ink stays AAA sharp
  float uiVeil = smoothstep(0.95, 0.18, uv.y) * 0.24;
  sky = mix(sky, vec3(0.965, 0.98, 0.995), uiVeil);

  // Anti-banding dither
  sky += (hash21(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.006;

  fragColor = vec4(clamp(sky, 0.0, 1.0), 1.0);
}
`;

interface SunMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
}

export function MorningMistSky() {
  const visualMode = useAppStore((s) => s.visualMode);
  const isWindowFocused = useAppStore((s) => s.isWindowFocused);
  const audioReactive = useAppStore((s) => s.auroraAudioReactive);

  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);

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
      const { width, height } = resizeScaledCanvas(canvas, 0.62);
      gl.viewport(0, 0, width, height);
    };
    onResize();
    window.addEventListener("resize", onResize);

    let rafId = 0;
    let lastRender = 0;
    let simTime = 10.0;
    let smoothBass = 0;

    const renderFrame = (now: number) => {
      if (visualMode === "full" && isWindowFocused) {
        rafId = window.requestAnimationFrame(renderFrame);
        if (now - lastRender < 32) return;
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

  // Delicate floating sunlit motes drifting gently along diagonal beams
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

    const motes: SunMote[] = Array.from({ length: 24 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h * 0.85,
      r: 2.0 + Math.random() * 5.0,
      vx: 0.16 + Math.random() * 0.25,
      vy: 0.08 + Math.random() * 0.16,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.18 + Math.random() * 0.28,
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

      for (const m of motes) {
        if (visualMode === "full") {
          m.x += m.vx;
          m.y += m.vy + Math.sin(tick * 0.015 + m.phase) * 0.12;
          if (m.x > w + 24 || m.y > h + 24) {
            m.x = Math.random() * w * 0.8 - w * 0.1;
            m.y = -16;
          }
        }
        const pulse = 0.55 + 0.45 * Math.sin(tick * 0.02 + m.phase);
        const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 2.8);
        grad.addColorStop(0, "rgba(255, 253, 245, 0.95)");
        grad.addColorStop(0.45, "rgba(224, 242, 254, 0.42)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.globalAlpha = m.alpha * pulse;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 2.8, 0, Math.PI * 2);
        ctx.fill();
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
            "linear-gradient(180deg, #8cc6fb 0%, #d2e9ff 44%, #f2f7fc 78%, #faf8f4 100%)",
        }}
      />
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#dbeeff]">
      <canvas ref={glCanvasRef} className="absolute inset-0 h-full w-full object-cover" />
      <canvas ref={fxCanvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

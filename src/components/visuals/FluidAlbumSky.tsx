import { useEffect, useRef } from "react";
import {
  createFullscreenProgram,
  hexToVec3,
  resizeScaledCanvas,
} from "@/components/visuals/webglUtils";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";

// Apple Music inspired real-time domain-warped liquid silk mesh shader.
// Smoothly morphs between every song's extracted cover colors with luminous folding silk ribbons,
// specular sheen, and fine anti-banding dithering.
const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_res;
uniform float u_time;
uniform float u_bass;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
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
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = m * p * 1.95 + vec2(2.3, -1.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 1.65;

  float t = u_time * 0.14;

  // Two-stage domain warping for flowing iridescent liquid silk folds
  vec2 q = vec2(
    fbm(p + vec2(0.0, 0.0) + vec2(t * 0.35, -t * 0.22)),
    fbm(p + vec2(4.2, 1.7) + vec2(-t * 0.28, t * 0.31))
  );

  vec2 r = vec2(
    fbm(p + 2.35 * q + vec2(1.7, 9.2) + vec2(t * 0.25, t * 0.18)),
    fbm(p + 2.35 * q + vec2(8.3, 2.8) + vec2(-t * 0.21, -t * 0.27))
  );

  float f = fbm(p + 2.15 * r);

  // Neutral obsidian troughs tinted purely by the active cover (no blue/violet color cast on white or green covers)
  vec3 deepBase = mix(vec3(0.030, 0.034, 0.042), (u_c1 + u_c2 + u_c3) * 0.09, 0.55);
  vec3 highlight = clamp(mix(u_c1, u_c2, 0.5) * 1.24 + vec3(0.09, 0.09, 0.09), 0.0, 1.0);

  vec3 col = mix(deepBase, u_c1 * 0.78, smoothstep(0.20, 0.74, f));
  col = mix(col, u_c2 * 0.82, smoothstep(0.28, 0.82, length(q)));
  col = mix(col, u_c3 * 0.84, smoothstep(0.36, 0.88, r.y));

  // Iridescent specular silk crest lines
  float ridge = pow(clamp(1.0 - abs(r.x - r.y) * 2.3, 0.0, 1.0), 2.8);
  col += highlight * ridge * (0.28 + u_bass * 0.16);

  // Soft moving studio light pool near upper center
  vec2 lightPos = vec2(sin(t * 0.6) * 0.35, 0.22 + cos(t * 0.5) * 0.18);
  float lightPool = exp(-length((uv - 0.5) * vec2(aspect, 1.0) - lightPos) * 1.65);
  col += mix(u_c1, u_c3, 0.5) * lightPool * 0.20;

  // Dramatic optical framing & jewel contrast curve so foreground white text pops effortlessly
  vec2 centered = uv - 0.5;
  float vig = 1.0 - dot(centered * vec2(1.02, 1.12), centered * vec2(1.02, 1.12));
  col *= clamp(vig + 0.28, 0.38, 0.96);

  col = pow(max(col, 0.0), vec3(1.18));
  col += (hash21(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.009;

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

// Lush jewel default when no album cover is active yet (never dull dark gray)
const IDLE_C1: [number, number, number] = [0.09, 0.78, 0.82]; // luminous cyan-teal
const IDLE_C2: [number, number, number] = [0.56, 0.33, 0.96]; // vivid iris-violet
const IDLE_C3: [number, number, number] = [0.92, 0.28, 0.58]; // electric magenta-rose

export function FluidAlbumSky() {
  const visualMode = useAppStore((s) => s.visualMode);
  const isWindowFocused = useAppStore((s) => s.isWindowFocused);
  const audioReactive = useAppStore((s) => s.auroraAudioReactive);
  const activeAurora = useAppStore((s) => s.activeAurora);

  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const repaintStaticRef = useRef<(() => void) | null>(null);
  const targetColorsRef = useRef<{
    c1: [number, number, number];
    c2: [number, number, number];
    c3: [number, number, number];
  }>({
    c1: hexToVec3(activeAurora.primary, IDLE_C1),
    c2: hexToVec3(activeAurora.secondary, IDLE_C2),
    c3: hexToVec3(activeAurora.accent, IDLE_C3),
  });

  // Update target palette ref whenever the playing track's extracted cover palette changes
  useEffect(() => {
    const hasCustom =
      activeAurora.primary &&
      (activeAurora.primary !== "#2dd4bf" ||
        activeAurora.secondary !== "#38bdf8" ||
        activeAurora.accent !== "#818cf8");

    targetColorsRef.current = hasCustom
      ? {
          c1: hexToVec3(activeAurora.primary, IDLE_C1),
          c2: hexToVec3(activeAurora.secondary, IDLE_C2),
          c3: hexToVec3(activeAurora.accent, IDLE_C3),
        }
      : { c1: IDLE_C1, c2: IDLE_C2, c3: IDLE_C3 };

    repaintStaticRef.current?.();
  }, [activeAurora.primary, activeAurora.secondary, activeAurora.accent]);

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
    const uC1 = gl.getUniformLocation(program, "u_c1");
    const uC2 = gl.getUniformLocation(program, "u_c2");
    const uC3 = gl.getUniformLocation(program, "u_c3");

    const onResize = () => {
      const { width, height } = resizeScaledCanvas(canvas, 0.58);
      gl.viewport(0, 0, width, height);
    };
    onResize();
    window.addEventListener("resize", onResize);

    const curC1: [number, number, number] = [...targetColorsRef.current.c1];
    const curC2: [number, number, number] = [...targetColorsRef.current.c2];
    const curC3: [number, number, number] = [...targetColorsRef.current.c3];

    let rafId = 0;
    let lastRender = 0;
    let simTime = 6.5;
    let smoothBass = 0;

    const lerp3 = (cur: [number, number, number], tgt: [number, number, number], f: number) => {
      cur[0] += (tgt[0] - cur[0]) * f;
      cur[1] += (tgt[1] - cur[1]) * f;
      cur[2] += (tgt[2] - cur[2]) * f;
    };

    const renderFrame = (now: number) => {
      if (visualMode === "full" && isWindowFocused) {
        rafId = window.requestAnimationFrame(renderFrame);
        if (now - lastRender < 32) return;
        const dt = lastRender === 0 ? 0.032 : Math.min(0.08, (now - lastRender) / 1000);
        lastRender = now;
        simTime += dt * (1.0 + smoothBass * 0.5);
        lerp3(curC1, targetColorsRef.current.c1, Math.min(1, dt * 3.6));
        lerp3(curC2, targetColorsRef.current.c2, Math.min(1, dt * 3.6));
        lerp3(curC3, targetColorsRef.current.c3, Math.min(1, dt * 3.6));
      } else {
        // In balanced static mode, snap directly to current cover colors
        lerp3(curC1, targetColorsRef.current.c1, 1);
        lerp3(curC2, targetColorsRef.current.c2, 1);
        lerp3(curC3, targetColorsRef.current.c3, 1);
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
      gl.uniform3f(uC1, curC1[0], curC1[1], curC1[2]);
      gl.uniform3f(uC2, curC2[0], curC2[1], curC2[2]);
      gl.uniform3f(uC3, curC3[0], curC3[1], curC3[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    repaintStaticRef.current =
      visualMode === "balanced" ? () => renderFrame(performance.now()) : null;

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      repaintStaticRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      cleanup();
    };
  }, [visualMode, isWindowFocused, audioReactive]);

  if (visualMode === "lite") {
    const p1 = activeAurora.primary || "#14b8a6";
    const p2 = activeAurora.secondary || "#8b5cf6";
    const p3 = activeAurora.accent || "#ec4899";
    return (
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-all duration-700"
        style={{
          backgroundImage: `
            radial-gradient(65% 58% at 18% 22%, ${p1}72 0%, transparent 72%),
            radial-gradient(62% 54% at 84% 26%, ${p2}66 0%, transparent 72%),
            radial-gradient(65% 55% at 50% 88%, ${p3}5c 0%, transparent 74%),
            linear-gradient(160deg, #090c18 0%, #0e1326 100%)
          `,
        }}
      />
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#080b16]">
      <canvas ref={glCanvasRef} className="absolute inset-0 h-full w-full object-cover" />
      {/* Optical readability veil so foreground white UI pops over saturated silk currents */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(5, 8, 18, 0.30) 0%, rgba(5, 8, 18, 0.34) 55%, rgba(4, 7, 16, 0.58) 100%)",
        }}
      />
    </div>
  );
}

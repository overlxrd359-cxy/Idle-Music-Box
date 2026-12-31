import { useEffect, useRef } from "react";
import fluidSilkBaseUrl from "@/assets/themes/fluid-silk-base.webp";
import {
  createFullscreenProgram,
  hexToVec3,
  resizeScaledCanvas,
} from "@/components/visuals/webglUtils";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";

// Apple Music inspired 3D sculptural liquid-glass silk shader ("流体唱片"):
// Combines our bespoke sculptural glass-silk studio texture with continuous domain-warped
// liquid flow and true luminance-preserving 3-color recoloring from the playing album cover
// (supports pure pearl silver-white silk on white covers, emerald silk on green covers, etc.).
const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_tex;
uniform vec2 u_res;
uniform vec2 u_texRes;
uniform float u_time;
uniform float u_bass;
uniform float u_texReady;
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

vec2 coverUv(vec2 uv, vec2 screenRes, vec2 texRes) {
  float screenAspect = screenRes.x / max(screenRes.y, 1.0);
  float texAspect = texRes.x / max(texRes.y, 1.0);
  vec2 centered = uv - 0.5;
  if (screenAspect > texAspect) {
    centered.y *= texAspect / screenAspect;
  } else {
    centered.x *= screenAspect / texAspect;
  }
  return centered + 0.5;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(u_res.y, 1.0);
  float t = u_time * 0.14;

  // Smooth liquid silk UV undulation
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 1.5;
  vec2 q = vec2(
    fbm(p + vec2(t * 0.36, -t * 0.22)),
    fbm(p + vec2(4.2, 1.7) + vec2(-t * 0.28, t * 0.30))
  );
  vec2 r = vec2(
    fbm(p + 1.85 * q + vec2(1.7, 9.2) + vec2(t * 0.24, t * 0.16)),
    fbm(p + 1.85 * q + vec2(8.3, 2.8) + vec2(-t * 0.19, -t * 0.24))
  );

  // Spatial pigment blend across the 3 extracted album cover colors
  vec3 pigment = mix(u_c1, u_c2, smoothstep(0.18, 0.84, uv.x * 0.68 + q.x * 0.45));
  pigment = mix(pigment, u_c3, smoothstep(0.28, 0.88, r.y * 0.72 + (1.0 - uv.y) * 0.35));

  vec3 deepBase = mix(vec3(0.026, 0.030, 0.040), (u_c1 + u_c2 + u_c3) * 0.075, 0.52);

  vec3 col;
  if (u_texReady > 0.5) {
    // Sample sculptural 3D liquid-glass silk texture with slow organic wave displacement
    vec2 baseUv = coverUv(uv, u_res, u_texRes);
    vec2 flowWarp = (q - 0.5) * 0.055 + (r - 0.5) * 0.032;
    vec2 sampleUv = clamp((baseUv - 0.5) * 0.92 + 0.5 + flowWarp, vec2(0.002), vec2(0.998));

    vec3 texRgb = texture(u_tex, sampleUv).rgb;
    float lum = dot(texRgb, vec3(0.299, 0.587, 0.114));
    float midRibbon = smoothstep(0.08, 0.72, lum);
    float specCrest = smoothstep(0.60, 0.96, lum);

    // Recolor the 3D sculptural folds strictly with the active album's extracted triad
    // (preserves pure silver-pearl mercury on white covers and rich jewel sheen on chromatic covers)
    vec3 highlight = clamp(mix(pigment * 1.24, vec3(0.98, 0.99, 1.0), 0.38), 0.0, 1.0);
    col = mix(deepBase, pigment * 0.86, midRibbon);
    col = mix(col, highlight, specCrest * (0.68 + u_bass * 0.18));

    // Subtle moving optical light pool gliding over the glass silk folds
    vec2 lightPos = vec2(sin(t * 0.55) * 0.34, 0.12 + cos(t * 0.45) * 0.16);
    float lightPool = exp(-length((uv - 0.5) * vec2(aspect, 1.0) - lightPos) * 1.75);
    col += mix(u_c1, u_c3, 0.5) * lightPool * (0.16 + u_bass * 0.10) * (0.35 + lum);
  } else {
    float f = fbm(p + 2.0 * r);
    col = mix(deepBase, pigment * 0.82, smoothstep(0.20, 0.78, f));
  }

  // Optical framing vignette so foreground white UI pops cleanly
  vec2 centered = uv - 0.5;
  float vig = 1.0 - dot(centered * vec2(0.95, 1.06), centered * vec2(0.95, 1.06));
  col *= clamp(vig + 0.34, 0.44, 0.98);

  col += (hash21(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.006;

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

// Lush jewel default when no album cover is active yet
const IDLE_C1: [number, number, number] = [0.09, 0.78, 0.82];
const IDLE_C2: [number, number, number] = [0.56, 0.33, 0.96];
const IDLE_C3: [number, number, number] = [0.92, 0.28, 0.58];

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
    const uTex = gl.getUniformLocation(program, "u_tex");
    const uRes = gl.getUniformLocation(program, "u_res");
    const uTexRes = gl.getUniformLocation(program, "u_texRes");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uBass = gl.getUniformLocation(program, "u_bass");
    const uTexReady = gl.getUniformLocation(program, "u_texReady");
    const uC1 = gl.getUniformLocation(program, "u_c1");
    const uC2 = gl.getUniformLocation(program, "u_c2");
    const uC3 = gl.getUniformLocation(program, "u_c3");

    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(uTex, 0);

    let texReady = false;
    let texW = 1280;
    let texH = 720;
    let destroyed = false;

    const onResize = () => {
      const { width, height } = resizeScaledCanvas(canvas, 0.65);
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

    const drawOnce = () => {
      if (destroyed) return;
      const playerState = usePlayerStore.getState();
      const targetBass =
        audioReactive && visualMode === "full" && isWindowFocused && playerState.snapshot.isPlaying
          ? playerState.energy.bass
          : 0;
      smoothBass += (targetBass - smoothBass) * 0.08;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uTexRes, texW, texH);
      gl.uniform1f(uTime, simTime);
      gl.uniform1f(uBass, smoothBass);
      gl.uniform1f(uTexReady, texReady ? 1.0 : 0.0);
      gl.uniform3f(uC1, curC1[0], curC1[1], curC1[2]);
      gl.uniform3f(uC2, curC2[0], curC2[1], curC2[2]);
      gl.uniform3f(uC3, curC3[0], curC3[1], curC3[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const renderFrame = (now: number) => {
      if (destroyed) return;
      if (visualMode === "full" && isWindowFocused) {
        rafId = window.requestAnimationFrame(renderFrame);
        if (now - lastRender < 32) return;
        const dt = lastRender === 0 ? 0.032 : Math.min(0.08, (now - lastRender) / 1000);
        lastRender = now;
        simTime += dt * (1.0 + smoothBass * 0.45);
        lerp3(curC1, targetColorsRef.current.c1, Math.min(1, dt * 3.6));
        lerp3(curC2, targetColorsRef.current.c2, Math.min(1, dt * 3.6));
        lerp3(curC3, targetColorsRef.current.c3, Math.min(1, dt * 3.6));
      } else {
        lerp3(curC1, targetColorsRef.current.c1, 1);
        lerp3(curC2, targetColorsRef.current.c2, 1);
        lerp3(curC3, targetColorsRef.current.c3, 1);
      }
      drawOnce();
    };

    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (destroyed) return;
      texW = img.naturalWidth || 1280;
      texH = img.naturalHeight || 720;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      texReady = true;
      drawOnce();
    };
    img.src = fluidSilkBaseUrl;

    repaintStaticRef.current =
      visualMode === "balanced" ? () => renderFrame(performance.now()) : null;

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      destroyed = true;
      repaintStaticRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      if (tex) gl.deleteTexture(tex);
      cleanup();
    };
  }, [visualMode, isWindowFocused, audioReactive]);

  if (visualMode === "lite") {
    const p1 = activeAurora.primary || "#14b8a6";
    const p2 = activeAurora.secondary || "#8b5cf6";
    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#080b16]">
        <img
          src={fluidSilkBaseUrl}
          alt=""
          className="h-full w-full object-cover opacity-55 saturate-50"
        />
        <div
          className="absolute inset-0 transition-all duration-700"
          style={{
            backgroundImage: `
              radial-gradient(65% 58% at 22% 28%, ${p1}66 0%, transparent 72%),
              radial-gradient(62% 54% at 80% 72%, ${p2}5c 0%, transparent 74%)
            `,
            mixBlendMode: "color",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(5, 8, 18, 0.34) 0%, rgba(5, 8, 18, 0.42) 55%, rgba(4, 7, 16, 0.64) 100%)",
          }}
        />
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#080b16]">
      <canvas ref={glCanvasRef} className="absolute inset-0 h-full w-full object-cover" />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(5, 8, 18, 0.26) 0%, rgba(5, 8, 18, 0.30) 55%, rgba(4, 7, 16, 0.54) 100%)",
        }}
      />
    </div>
  );
}

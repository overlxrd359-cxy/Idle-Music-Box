import { useEffect, useRef } from "react";
import seaSaltSkyUrl from "@/assets/themes/sea-salt-sky.webp";
import { createFullscreenProgram, resizeScaledCanvas } from "@/components/visuals/webglUtils";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";

// Sea Salt Summer Sky ("海盐晴空" — Flagship Light Theme):
// Makoto Shinkai summer cumulus & sparkling ocean cinema painting driven by a live WebGL2 shader:
// - Aspect-preserving cover-fit texture sampling with ultra-gentle atmospheric sky drift
// - Breathing upper-left sunlit god-rays & cloud-crown warmth (audio-reactive, zero jitter)
// - Animated perspective ocean micro-ripples & twinkling golden-white sun glints across the sea band
// Strictly ascending smoothstep bounds for 100% GLSL ES 3.00 compliance across Metal & ANGLE.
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

const float SEA_HORIZON = 0.165;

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
  if (u_texReady < 0.5) {
    vec3 fallbackSky = mix(vec3(0.84, 0.94, 1.0), vec3(0.32, 0.64, 0.95), smoothstep(0.0, 1.0, uv.y));
    fragColor = vec4(fallbackSky, 1.0);
    return;
  }

  float aspect = u_res.x / max(u_res.y, 1.0);
  float t = u_time;

  // Subtle slow breathing sky drift (keeps composition anchored while feeling alive)
  vec2 baseUv = coverUv(uv, u_res, u_texRes);
  vec2 drift = vec2(sin(t * 0.08) * 0.008, cos(t * 0.06) * 0.004);
  vec2 sampleUv = clamp((baseUv - 0.5) * 0.97 + 0.5 + drift, vec2(0.002), vec2(0.998));

  // Gentle horizontal ocean ripple distortion strictly below the sea horizon
  float inSea = 1.0 - smoothstep(SEA_HORIZON - 0.015, SEA_HORIZON + 0.015, uv.y);
  if (inSea > 0.005) {
    float seaDepth = clamp((SEA_HORIZON - uv.y) / SEA_HORIZON, 0.0, 1.0);
    float z = 1.0 / (seaDepth + 0.09);
    float wave = (noise(vec2(uv.x * aspect * 18.0 + t * 0.45, z * 1.4 - t * 1.1)) - 0.5) * 0.0045;
    sampleUv.x = clamp(sampleUv.x + wave * inSea * (0.4 + seaDepth), 0.002, 0.998);
  }

  vec3 col = texture(u_tex, sampleUv).rgb;

  // 1) Breathing upper-left sunlit Shinkai god-rays & subtle cloud-crown warmth
  vec2 sunUv = vec2(0.08, 0.94);
  vec2 toSun = vec2((uv.x - sunUv.x) * aspect, uv.y - sunUv.y);
  float sunDist = length(toSun);
  float rayCoord = uv.x * 0.72 + (1.0 - uv.y) * 0.58;
  float ray1 = pow(max(0.0, sin(rayCoord * 12.0 - t * 0.14) * 0.5 + 0.5), 4.0);
  float ray2 = pow(max(0.0, sin(rayCoord * 21.0 + t * 0.11 + 1.3) * 0.5 + 0.5), 5.0);
  float rayFade = exp(-sunDist * 1.15) * smoothstep(SEA_HORIZON, 0.65, uv.y);
  col += vec3(1.0, 0.98, 0.90) * (ray1 * 0.055 + ray2 * 0.032) * rayFade * (1.0 + u_bass * 0.45);

  // Audio-reactive subtle warm sunlight lift on bright cloud crowns (zero motion jitter)
  float cloudBright = smoothstep(0.74, 0.97, max(col.r, max(col.g, col.b))) * smoothstep(SEA_HORIZON, 0.45, uv.y);
  col += vec3(1.0, 0.97, 0.88) * cloudBright * u_bass * 0.12;

  // 2) Live twinkling golden-white ocean sun glints across the bottom sea band
  if (inSea > 0.005) {
    float seaDepth = clamp((SEA_HORIZON - uv.y) / SEA_HORIZON, 0.0, 1.0);
    float z = 1.0 / (seaDepth + 0.08);
    float g1 = noise(vec2(uv.x * aspect * 62.0 + t * 0.95, z * 4.4 - t * 2.2));
    float g2 = noise(vec2(uv.x * aspect * 31.0 - t * 0.7, z * 2.7 + t * 1.5));
    float sparkle = smoothstep(0.46, 0.74, g1 * g2);
    float sunPath = exp(-pow((uv.x - 0.22) * 2.4, 2.0)) * 0.85 + 0.20;
    float mask = inSea * sparkle * sunPath * smoothstep(0.01, 0.24, seaDepth) * (1.0 - smoothstep(0.25, 1.0, seaDepth));
    col += vec3(1.0, 0.985, 0.90) * mask * (0.78 + u_bass * 0.28);
  }

  // Subtle top-left lightness cushion so dark marine-ink typography stays ultra-readable
  float topCushion = smoothstep(0.65, 1.0, uv.y) * (1.0 - smoothstep(0.15, 0.75, uv.x)) * 0.10;
  col = mix(col, vec3(0.92, 0.97, 1.0), topCushion);

  // Anti-banding dither
  col += (hash21(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.004;

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

interface BreezeMote {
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
    const uTex = gl.getUniformLocation(program, "u_tex");
    const uRes = gl.getUniformLocation(program, "u_res");
    const uTexRes = gl.getUniformLocation(program, "u_texRes");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uBass = gl.getUniformLocation(program, "u_bass");
    const uTexReady = gl.getUniformLocation(program, "u_texReady");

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
      const { width, height } = resizeScaledCanvas(canvas, 0.72);
      gl.viewport(0, 0, width, height);
    };
    onResize();
    window.addEventListener("resize", onResize);

    let rafId = 0;
    let lastRender = 0;
    let simTime = 8.0;
    let smoothBass = 0;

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
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const renderFrame = (now: number) => {
      if (destroyed) return;
      if (visualMode === "full" && isWindowFocused) {
        rafId = window.requestAnimationFrame(renderFrame);
        if (now - lastRender < 32) return;
        const dt = lastRender === 0 ? 0.032 : Math.min(0.08, (now - lastRender) / 1000);
        lastRender = now;
        simTime += dt;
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
    img.src = seaSaltSkyUrl;

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      destroyed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      if (tex) gl.deleteTexture(tex);
      cleanup();
    };
  }, [visualMode, isWindowFocused, audioReactive]);

  // Ultra-light sunlit motes drifting gently on the summer sea breeze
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

    const motes: BreezeMote[] = Array.from({ length: 16 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h * 0.85,
      r: 1.5 + Math.random() * 3.4,
      vx: 0.14 + Math.random() * 0.2,
      vy: -0.04 + Math.random() * 0.1,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.15 + Math.random() * 0.22,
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
          m.y += m.vy + Math.sin(tick * 0.014 + m.phase) * 0.09;
          if (m.x > w + 20 || m.y < -20 || m.y > h * 0.9) {
            m.x = -16;
            m.y = Math.random() * h * 0.78;
          }
        }
        const pulse = visualMode === "full" ? 0.55 + 0.45 * Math.sin(tick * 0.02 + m.phase) : 0.78;
        const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 2.5);
        grad.addColorStop(0, "rgba(255, 253, 245, 0.9)");
        grad.addColorStop(0.5, "rgba(224, 242, 254, 0.34)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.globalAlpha = m.alpha * pulse;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 2.5, 0, Math.PI * 2);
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
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#a6d7ff]">
        <img src={seaSaltSkyUrl} alt="" className="h-full w-full object-cover" />
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#a6d7ff]">
      <canvas ref={glCanvasRef} className="absolute inset-0 h-full w-full object-cover" />
      <canvas ref={fxCanvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

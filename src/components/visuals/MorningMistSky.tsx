import { useEffect, useRef } from "react";
import { createFullscreenProgram, resizeScaledCanvas } from "@/components/visuals/webglUtils";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";

// Sea Salt Summer Sky ("海盐晴空" — Flagship Light Theme):
// Makoto Shinkai-inspired vivid summer cobalt zenith -> airy cerulean sky ->
// sculpted volumetric cumulus towers with sunlit ivory rims & cool periwinkle undersides ->
// distant shimmering ocean horizon with animated golden-white sun glints.
const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_res;
uniform float u_time;
uniform float u_bass;

const float HORIZON_Y = 0.165;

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
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(2.3, 5.7);
    a *= 0.5;
  }
  return v;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdEllipse(vec2 p, vec2 c, vec2 r) {
  return (length((p - c) / r) - 1.0) * min(r.x, r.y);
}

// Sculpted main cumulus tower anchored on the lower-right horizon (Shinkai summer massif)
float mainCumulusShape(vec2 q, float halfW) {
  float bx = halfW * 0.54;
  float d = sdEllipse(q, vec2(bx - 0.12, 0.055), vec2(0.46, 0.155));
  d = smin(d, sdEllipse(q, vec2(bx + 0.24, 0.115), vec2(0.34, 0.185)), 0.085);
  d = smin(d, sdEllipse(q, vec2(bx - 0.36, 0.075), vec2(0.28, 0.135)), 0.08);
  d = smin(d, sdEllipse(q, vec2(bx + 0.02, 0.225), vec2(0.28, 0.205)), 0.09);
  d = smin(d, sdEllipse(q, vec2(bx - 0.14, 0.295), vec2(0.18, 0.155)), 0.075);
  d = smin(d, sdEllipse(q, vec2(bx + 0.14, 0.395), vec2(0.21, 0.195)), 0.08);
  d = smin(d, sdEllipse(q, vec2(bx + 0.20, 0.525), vec2(0.135, 0.125)), 0.065);
  d = smin(d, sdEllipse(q, vec2(bx + 0.36, 0.315), vec2(0.19, 0.175)), 0.075);
  return d;
}

// Secondary lower distant cloud bank framing the left-center horizon
float farCumulusShape(vec2 q, float halfW) {
  float lx = -halfW * 0.50;
  float d = sdEllipse(q, vec2(lx, 0.035), vec2(0.36, 0.105));
  d = smin(d, sdEllipse(q, vec2(lx - 0.22, 0.075), vec2(0.24, 0.115)), 0.07);
  d = smin(d, sdEllipse(q, vec2(lx + 0.20, 0.085), vec2(0.22, 0.110)), 0.07);
  d = smin(d, sdEllipse(q, vec2(lx - 0.04, 0.145), vec2(0.16, 0.105)), 0.065);
  return d;
}

// Continuous signed cloud field (negative inside, positive outside) for crisp silhouettes & internal volume
float mainCumulusField(vec2 q, float halfW, float t) {
  float d = mainCumulusShape(q, halfW);
  float coarse = fbm(q * 3.6 + vec2(-t * 0.11, -t * 0.035));
  float detail = fbm(q * 7.8 + vec2(-t * 0.19, t * 0.05));
  float billow = (coarse - 0.45) * 0.165 + (detail - 0.48) * 0.058;
  return d - billow;
}

float mainCumulusDensity(vec2 q, float halfW, float t) {
  float field = mainCumulusField(q, halfW, t);
  float baseCut = smoothstep(-0.012, 0.042, q.y);
  return (1.0 - smoothstep(-0.075, 0.055, field)) * baseCut;
}

float farCumulusDensity(vec2 q, float halfW, float t) {
  float d = farCumulusShape(q, halfW);
  float coarse = fbm(q * 4.4 + vec2(-t * 0.075 + 4.1, -t * 0.02));
  float billow = (coarse - 0.47) * 0.115;
  float baseCut = smoothstep(-0.01, 0.038, q.y);
  return (1.0 - smoothstep(-0.065, 0.045, d - billow)) * baseCut;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(u_res.y, 1.0);
  float halfW = 0.5 * aspect;
  float t = u_time * 0.28;

  // Sun anchored upper-left so right cumulus peaks catch luminous silver-ivory rims
  vec2 sunUv = vec2(0.18, 0.88);
  vec2 toSun = vec2((uv.x - sunUv.x) * aspect, uv.y - sunUv.y);
  float sunDist = length(toSun);

  // 1) Crisp Shinkai Summer Sky Gradient (vibrant cobalt zenith yet bright enough for dark ink text)
  float skyY = clamp((uv.y - HORIZON_Y) / (1.0 - HORIZON_Y), 0.0, 1.0);
  vec3 zenithCobalt = vec3(0.32, 0.64, 0.96);
  vec3 midCerulean = vec3(0.51, 0.78, 0.985);
  vec3 lowerSeaMist = vec3(0.80, 0.925, 0.995);
  vec3 horizonIvory = vec3(0.955, 0.982, 0.998);

  vec3 sky = mix(horizonIvory, lowerSeaMist, smoothstep(0.0, 0.22, skyY));
  sky = mix(sky, midCerulean, smoothstep(0.16, 0.62, skyY));
  sky = mix(sky, zenithCobalt, smoothstep(0.52, 1.02, skyY));

  // Gentle upper-left sunlight bloom (keeps top-left header crisp and luminous)
  float sunHalo = exp(-sunDist * 2.15) * (0.26 + u_bass * 0.05);
  sky = mix(sky, vec3(0.97, 0.99, 1.0), clamp(sunHalo, 0.0, 0.42));
  sky += vec3(1.0, 0.965, 0.88) * exp(-sunDist * 5.2) * (0.16 + u_bass * 0.06);

  // 2) High-altitude wispy cirrus streaks drifting quietly across upper sky
  vec2 cirrusUv = vec2(uv.x * aspect * 1.45 - t * 0.045, skyY * 5.8 + uv.x * 0.45);
  float cirrusWarp = fbm(cirrusUv * 0.7);
  float cirrus = smoothstep(0.57, 0.83, fbm(cirrusUv + vec2(cirrusWarp * 0.7, 0.0)));
  cirrus *= smoothstep(0.45, 0.78, skyY) * (1.0 - smoothstep(0.82, 1.02, skyY));
  sky = mix(sky, vec3(0.97, 0.99, 1.0), cirrus * 0.26);

  // 3) Sculpted Volumetric Cumulus Clouds (upper sky region)
  vec2 q = vec2((uv.x - 0.5) * aspect, uv.y - HORIZON_Y);
  vec2 sunDir = normalize(vec2(-0.64, 0.77));

  // 3a) Distant left-center sunlit cloud bank (softer, atmospheric perspective)
  float farDens = farCumulusDensity(q, halfW, t);
  if (farDens > 0.004) {
    float farLitSample = farCumulusDensity(q + sunDir * 0.055, halfW, t);
    float farLit = clamp((farDens - farLitSample) * 1.85 + 0.54 + q.y * 0.85, 0.0, 1.0);
    vec3 farShadow = vec3(0.60, 0.77, 0.94);
    vec3 farSunlit = vec3(0.985, 0.992, 1.0);
    vec3 farCol = mix(farShadow, farSunlit, smoothstep(0.18, 0.84, farLit));
    float farHaze = mix(0.62, 0.86, smoothstep(0.0, 0.16, q.y));
    sky = mix(sky, farCol, farDens * farHaze);
  }

  // 3b) Main right towering cumulus massif (crisp cauliflower puffs + 3-tone Shinkai lighting)
  float mainField = mainCumulusField(q, halfW, t);
  float mainDens = (1.0 - smoothstep(-0.075, 0.055, mainField)) * smoothstep(-0.012, 0.042, q.y);
  if (mainDens > 0.004) {
    float fieldNear = mainCumulusField(q + sunDir * 0.048, halfW, t);
    float fieldFar = mainCumulusField(q + sunDir * 0.135, halfW, t);
    float dNear = (1.0 - smoothstep(-0.075, 0.055, fieldNear)) * smoothstep(-0.012, 0.042, q.y + sunDir.y * 0.048);

    // Directional field gradient gives true 3D shading both at silhouette edges AND inside cloud domes
    float slopeLight = clamp((fieldNear - mainField) * 4.2 + (fieldFar - mainField) * 1.9, -0.55, 0.65);
    float internalPuff = fbm(q * 6.2 + vec2(-t * 0.14, -t * 0.04));
    float puffNormal = (fbm(q * 6.2 + sunDir * 0.24 + vec2(-t * 0.14, -t * 0.04)) - internalPuff) * 1.35;
    float directLight = clamp(
      0.46 + slopeLight + puffNormal + smoothstep(0.02, 0.50, q.y) * 0.28,
      0.0,
      1.0
    );

    // Bright sunlit silver-lining rim along upper-left crests
    float rim = pow(clamp(1.0 - dNear * 1.22, 0.0, 1.0), 2.1)
      * smoothstep(0.10, 0.48, mainDens)
      * smoothstep(0.02, 0.26, q.y);

    // Rich cool cerulean-periwinkle shadows -> airy sky bounce -> warm ivory sunlit crowns
    vec3 cloudShadow = vec3(0.47, 0.66, 0.88);
    vec3 cloudMid = vec3(0.83, 0.915, 0.985);
    vec3 cloudCrown = vec3(1.0, 0.992, 0.968);

    vec3 cCol = mix(cloudShadow, cloudMid, smoothstep(0.14, 0.54, directLight));
    cCol = mix(cCol, cloudCrown, smoothstep(0.48, 0.88, directLight));
    cCol += vec3(1.0, 0.972, 0.90) * rim * (0.18 + u_bass * 0.18);

    // Subtle atmospheric horizon blend right along the cloud base
    float baseMist = (1.0 - smoothstep(0.0, 0.11, q.y)) * 0.24;
    cCol = mix(cCol, lowerSeaMist, baseMist);

    sky = mix(sky, cCol, mainDens * 0.96);
  }

  // 4) Distant Shimmering Summer Ocean (below HORIZON_Y)
  vec3 col = sky;
  if (uv.y < HORIZON_Y + 0.012) {
    float seaDepth = clamp((HORIZON_Y - uv.y) / HORIZON_Y, 0.0, 1.0);
    float z = 1.0 / (seaDepth + 0.085);

    // Clear sea-salt marine blue gradient
    vec3 seaHorizon = vec3(0.67, 0.865, 0.985);
    vec3 seaMid = vec3(0.29, 0.64, 0.915);
    vec3 seaNear = vec3(0.18, 0.52, 0.84);
    vec3 sea = mix(seaHorizon, seaMid, smoothstep(0.0, 0.42, seaDepth));
    sea = mix(sea, seaNear, smoothstep(0.35, 1.0, seaDepth));

    // Gentle wave normal field compressed in perspective toward the horizon
    float waveA = noise(vec2(uv.x * aspect * 15.0 + t * 0.35, z * 1.15 - t * 1.15));
    float waveB = noise(vec2(uv.x * aspect * 34.0 - t * 0.45, z * 2.4 - t * 1.65));
    float waveRipple = (waveA * 0.6 + waveB * 0.4) - 0.5;

    // Soft mirrored reflection of the sunlit right cumulus towers on the water
    vec2 reflQ = vec2(q.x + waveRipple * 0.09, clamp(HORIZON_Y - uv.y, 0.0, 0.35) * 2.1);
    float reflCloud = mainCumulusDensity(reflQ, halfW, t);
    sea = mix(sea, vec3(0.84, 0.935, 0.995), reflCloud * (0.28 * (1.0 - seaDepth * 0.55)));

    // Subtle horizontal wave crest highlights
    float crest = smoothstep(0.22, 0.42, waveRipple) * (0.14 + seaDepth * 0.14);
    sea += vec3(0.74, 0.91, 1.0) * crest;

    // Sparkling golden-white sun glints (碎金波光) along sunlit path & scattered facets
    float glintNoise = noise(vec2(uv.x * aspect * 56.0 + t * 0.75, z * 4.2 - t * 2.1))
      * noise(vec2(uv.x * aspect * 29.0 - t * 0.6, z * 2.6 + t * 1.4));
    float sparkle = smoothstep(0.46, 0.72, glintNoise);
    float sunCorridor = exp(-pow((uv.x - 0.24) * 2.35, 2.0)) * 0.82 + 0.22;
    float glintMask = sparkle * sunCorridor * smoothstep(0.01, 0.22, seaDepth) * (1.0 - smoothstep(0.18, 1.0, seaDepth));
    sea += vec3(1.0, 0.982, 0.90) * glintMask * (0.85 + u_bass * 0.28);

    // Horizon mist line smoothly uniting sky and distant sea
    float seaBlend = 1.0 - smoothstep(HORIZON_Y - 0.006, HORIZON_Y + 0.008, uv.y);
    col = mix(col, sea, seaBlend);
  }

  // Soft sea-salt horizon glow right along the sea/sky boundary
  float horizonBand = exp(-abs(uv.y - HORIZON_Y) * 56.0);
  col = mix(col, vec3(0.955, 0.985, 1.0), horizonBand * 0.46);

  // Subtle anti-banding dither
  col += (hash21(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.005;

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
    let simTime = 12.0;
    let smoothBass = 0;

    const renderFrame = (now: number) => {
      if (visualMode === "full" && isWindowFocused) {
        rafId = window.requestAnimationFrame(renderFrame);
        if (now - lastRender < 32) return; // ~30fps cap for silky summer clouds at low GPU
        const dt = lastRender === 0 ? 0.032 : Math.min(0.08, (now - lastRender) / 1000);
        lastRender = now;
        simTime += dt * (1.0 + smoothBass * 0.25);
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

  // Ultra-light summer sunlight motes drifting gently on the sea breeze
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

    const motes: BreezeMote[] = Array.from({ length: 18 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h * 0.86,
      r: 1.6 + Math.random() * 3.8,
      vx: 0.14 + Math.random() * 0.22,
      vy: -0.05 + Math.random() * 0.12,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.16 + Math.random() * 0.24,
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
          m.y += m.vy + Math.sin(tick * 0.014 + m.phase) * 0.1;
          if (m.x > w + 20 || m.y < -20 || m.y > h * 0.92) {
            m.x = -16;
            m.y = Math.random() * h * 0.8;
          }
        }
        const pulse = visualMode === "full" ? 0.55 + 0.45 * Math.sin(tick * 0.02 + m.phase) : 0.78;
        const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 2.6);
        grad.addColorStop(0, "rgba(255, 253, 245, 0.92)");
        grad.addColorStop(0.5, "rgba(224, 242, 254, 0.36)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.globalAlpha = m.alpha * pulse;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 2.6, 0, Math.PI * 2);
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
          backgroundImage: [
            "radial-gradient(ellipse 38% 32% at 84% 66%, rgba(255, 254, 249, 0.92) 0%, rgba(236, 246, 255, 0.75) 48%, transparent 76%)",
            "radial-gradient(ellipse 30% 24% at 72% 76%, rgba(182, 214, 244, 0.78) 0%, rgba(128, 174, 224, 0.42) 52%, transparent 78%)",
            "radial-gradient(ellipse 34% 20% at 24% 80%, rgba(248, 252, 255, 0.82) 0%, transparent 72%)",
            "linear-gradient(180deg, #52a3f5 0%, #86c9fb 46%, #d6effe 82%, #e8f6ff 83.5%, #55a5e8 85%, #2c78c6 100%)",
          ].join(", "),
        }}
      />
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#a6d7ff]">
      <canvas ref={glCanvasRef} className="absolute inset-0 h-full w-full object-cover" />
      <canvas ref={fxCanvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

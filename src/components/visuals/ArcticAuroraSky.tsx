import { useEffect, useRef } from "react";
import arcticAuroraFjordUrl from "@/assets/themes/arctic-aurora-fjord.webp";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Volumetric layered Arctic Aurora Borealis curtain shader (inspired by real polar night curtains)
const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_res;
uniform float u_time;
uniform float u_bass;
uniform vec3 u_tint;

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

float tri(float x) {
  return clamp(abs(fract(x) - 0.5), 0.01, 0.49);
}

vec2 tri2(vec2 p) {
  return vec2(tri(p.x) + tri(p.y), tri(p.y + tri(p.x)));
}

float triNoise2d(vec2 p, float spd) {
  float z = 1.8;
  float z2 = 2.5;
  float rz = 0.0;
  p *= rot(p.x * 0.06);
  vec2 bp = p;
  for (int i = 0; i < 4; i++) {
    vec2 dg = tri2(bp * 1.85) * 0.75;
    dg *= rot(u_time * spd);
    p -= dg / z2;
    bp *= 1.3;
    z2 *= 0.45;
    z *= 0.42;
    p *= 1.21 + (rz - 1.0) * 0.02;
    rz += tri(p.x + tri(p.y)) * z;
    p *= -mat2(0.95534, 0.29552, -0.29552, 0.95534);
  }
  return clamp(1.0 / pow(rz * 29.0, 1.3), 0.0, 0.55);
}

float hash21(vec2 n) {
  return fract(sin(dot(n, vec2(12.9898, 4.1414))) * 43758.5453);
}

vec4 auroraCurtains(vec3 ro, vec3 rd) {
  vec4 col = vec4(0.0);
  vec4 avgCol = vec4(0.0);
  float spd = 0.032 + u_bass * 0.012;

  for (int i = 0; i < 24; i++) {
    float fi = float(i);
    float of = 0.006 * hash21(gl_FragCoord.xy) * smoothstep(0.0, 15.0, fi);
    float pt = ((0.82 + pow(fi, 1.38) * 0.0022) - ro.y) / (rd.y * 2.0 + 0.42);
    pt -= of;
    vec3 bpos = ro + pt * rd;
    vec2 p = bpos.zx;
    // Gentle Arctic wind drift
    p.x += u_time * 0.035;
    float rzt = triNoise2d(p, spd);
    vec4 col2 = vec4(0.0, 0.0, 0.0, rzt);

    // Authentic Arctic aurora spectrum: emerald green -> glacial cyan -> polar violet -> rose tip
    vec3 baseSpec = (sin(1.0 - vec3(2.15, -0.5, 1.2) + fi * 0.058) * 0.5 + 0.5);
    // Subtle blend with active album tint for cohesion while preserving true northern lights
    vec3 auroraRgb = mix(baseSpec, u_tint, 0.14);
    col2.rgb = auroraRgb * rzt;

    avgCol = mix(avgCol, col2, 0.5);
    col += avgCol * exp2(-fi * 0.068 - 2.35) * smoothstep(0.0, 5.0, fi);
  }

  col *= clamp(rd.y * 14.0 + 0.45, 0.0, 1.0);
  return col * (1.85 + u_bass * 0.35);
}

// Subtle distant polar horizon mountain silhouette
float mountainHeight(float x) {
  float h = 0.0;
  h += sin(x * 1.9 + 0.4) * 0.032;
  h += sin(x * 4.3 + 1.8) * 0.016;
  h += sin(x * 9.7 - 0.9) * 0.007;
  h += sin(x * 21.0 + 2.1) * 0.0025;
  return 0.065 + abs(h);
}

void main() {
  vec2 uv = v_uv;
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;

  // Deep polar night sky zenith-to-horizon gradient
  vec3 zenith = vec3(0.016, 0.024, 0.055);
  vec3 midSky = vec3(0.025, 0.048, 0.095);
  vec3 horizon = vec3(0.045, 0.088, 0.145);
  vec3 sky = mix(horizon, midSky, smoothstep(0.0, 0.42, uv.y));
  sky = mix(sky, zenith, smoothstep(0.35, 1.0, uv.y));

  // Camera ray looking gently upward into the Arctic sky
  vec3 ro = vec3(0.0, 0.0, -6.5);
  vec3 rd = normalize(vec3(p.x, p.y + 0.16, 1.35));

  if (rd.y > -0.02) {
    vec4 aur = smoothstep(0.0, 1.45, auroraCurtains(ro, rd));
    // Softly fade aurora near horizon and top edges
    float fade = smoothstep(-0.02, 0.16, rd.y);
    sky = sky * (1.0 - aur.a * 0.35) + aur.rgb * fade * 0.92;
  }

  // Subtle distant polar mountain silhouette at the very bottom for depth & atmosphere
  float mh = mountainHeight(uv.x * 3.2);
  float ridge = smoothstep(mh + 0.004, mh - 0.002, uv.y);
  vec3 ridgeCol = vec3(0.014, 0.020, 0.036);
  sky = mix(sky, ridgeCol, ridge * 0.85);

  // Subtle radial vignette so UI text stays effortlessly readable
  float vig = 1.0 - dot(p * vec2(0.55, 0.65), p * vec2(0.55, 0.65));
  sky *= clamp(vig + 0.25, 0.55, 1.0);

  // Gentle tone curve
  sky = pow(max(sky, 0.0), vec3(0.95));
  fragColor = vec4(sky, 1.0);
}
`;

function hexToVec3(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [0.2, 0.85, 0.75];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  twinkleSpeed: number;
  phase: number;
  color: string;
}

type MeteorArchetype =
  "glacier_starburst" | "solar_ember" | "aurora_ribbon" | "prism_comet" | "silver_lance";

interface MeteorSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  twinkle: boolean;
}

interface ShootingStar {
  archetype: MeteorArchetype;
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  scale: number;
  coreColor: string;
  midColor: string;
  tailColor: string;
  glowColor: string;
  sparkColors: string[];
  width: number;
  seed: number;
}

const STAR_COLORS = ["#f8fafc", "#e0f2fe", "#fef3c7", "#ddd6fe", "#ccfbf1"];

const ARCHETYPE_SPECS: Record<
  MeteorArchetype,
  {
    core: string;
    mid: string;
    tail: string;
    glow: string;
    sparks: string[];
    speedRange: [number, number];
    lenRange: [number, number];
    scaleRange: [number, number];
  }
> = {
  glacier_starburst: {
    core: "#ffffff",
    mid: "#a5f3fc",
    tail: "rgba(56, 189, 248, 0.35)",
    glow: "rgba(56, 189, 248, 0.85)",
    sparks: ["#e0f2fe", "#67e8f9", "#38bdf8"],
    speedRange: [11, 15],
    lenRange: [155, 240],
    scaleRange: [1.0, 1.85],
  },
  solar_ember: {
    core: "#fffbeb",
    mid: "#fde047",
    tail: "rgba(251, 146, 60, 0.42)",
    glow: "rgba(251, 191, 36, 0.9)",
    sparks: ["#fef08a", "#fdba74", "#fb923c", "#f97316"],
    speedRange: [8.5, 13],
    lenRange: [175, 270],
    scaleRange: [1.25, 2.25],
  },
  aurora_ribbon: {
    core: "#ecfdf5",
    mid: "#5eead4",
    tail: "rgba(16, 185, 129, 0.38)",
    glow: "rgba(45, 212, 191, 0.85)",
    sparks: ["#ccfbf1", "#5eead4", "#34d399"],
    speedRange: [9.5, 14],
    lenRange: [190, 290],
    scaleRange: [1.05, 1.9],
  },
  prism_comet: {
    core: "#ffffff",
    mid: "#f9a8d4",
    tail: "rgba(167, 139, 250, 0.42)",
    glow: "rgba(192, 132, 252, 0.88)",
    sparks: ["#f9a8d4", "#c4b5fd", "#7dd3fc", "#fef08a"],
    speedRange: [10, 14.5],
    lenRange: [180, 275],
    scaleRange: [1.1, 2.05],
  },
  silver_lance: {
    core: "#ffffff",
    mid: "#dbeafe",
    tail: "rgba(147, 197, 253, 0.36)",
    glow: "rgba(191, 219, 254, 0.92)",
    sparks: ["#ffffff", "#dbeafe", "#93c5fd"],
    speedRange: [15.5, 21],
    lenRange: [240, 355],
    scaleRange: [0.9, 1.65],
  },
};

const ARCHETYPE_LIST: MeteorArchetype[] = [
  "glacier_starburst",
  "solar_ember",
  "aurora_ribbon",
  "prism_comet",
  "silver_lance",
];

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn("Aurora shader compile error:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function ArcticAuroraSky() {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const starCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const visualMode = useAppStore((s) => s.visualMode);
  const isWindowFocused = useAppStore((s) => s.isWindowFocused);

  // Layer 1: WebGL2 Volumetric Arctic Aurora Curtains
  useEffect(() => {
    if (visualMode === "lite") return;
    const canvas = glCanvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn("Aurora program link error:", gl.getProgramInfoLog(prog));
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(prog, "a_pos");
    const resLoc = gl.getUniformLocation(prog, "u_res");
    const timeLoc = gl.getUniformLocation(prog, "u_time");
    const bassLoc = gl.getUniformLocation(prog, "u_bass");
    const tintLoc = gl.getUniformLocation(prog, "u_tint");

    // biome-ignore lint/correctness/useHookAtTopLevel: WebGL2RenderingContext.useProgram is not a React hook
    gl.useProgram(prog);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Render at 0.55x resolution & let GPU bilinear filter upscale: silky smooth + half GPU cost
    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.55;
      canvas.width = Math.max(320, Math.floor(window.innerWidth * scale));
      canvas.height = Math.max(180, Math.floor(window.innerHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    let rafId = 0;
    const startTime = performance.now();
    const smoothTint = hexToVec3(useAppStore.getState().activeAurora.primary);
    let smoothBass = 0;

    const drawFrame = (now: number) => {
      const elapsed = (now - startTime) * 0.001 + 12.0;
      const targetTint = hexToVec3(useAppStore.getState().activeAurora.primary);
      smoothTint[0] += (targetTint[0] - smoothTint[0]) * 0.025;
      smoothTint[1] += (targetTint[1] - smoothTint[1]) * 0.025;
      smoothTint[2] += (targetTint[2] - smoothTint[2]) * 0.025;

      const rustPlaying = usePlayerStore.getState().snapshot.isPlaying;
      const audioReactive = useAppStore.getState().auroraAudioReactive;
      const targetBass =
        audioReactive && rustPlaying ? usePlayerStore.getState().energy.bass : 0.05;
      smoothBass += (targetBass - smoothBass) * 0.08;

      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform1f(timeLoc, elapsed);
      gl.uniform1f(bassLoc, smoothBass);
      gl.uniform3f(tintLoc, smoothTint[0], smoothTint[1], smoothTint[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (visualMode === "full" && isWindowFocused) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    // Always draw at least one crisp frame (also covers "balanced" static aurora mode)
    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [visualMode, isWindowFocused]);

  // Layer 2: Crisp Arctic Starfield + Multi-Colored Shooting Stars (Canvas2D)
  useEffect(() => {
    if (visualMode === "lite") return;
    const canvas = starCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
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

    const stars: Star[] = Array.from({ length: 115 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h * 0.82,
      r: 0.45 + Math.random() * 1.15,
      baseAlpha: 0.25 + Math.random() * 0.65,
      twinkleSpeed: 0.008 + Math.random() * 0.022,
      phase: Math.random() * Math.PI * 2,
      color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
    }));

    const meteors: ShootingStar[] = [];
    const sparks: MeteorSpark[] = [];
    const pendingSpawns: { at: number; archetype: MeteorArchetype; dirRight: boolean }[] = [];

    // Schedule a 4-8 meteor shower wave with staggered entries and varied archetypes
    const scheduleWave = (baseTime: number) => {
      const count = 4 + Math.floor(Math.random() * 5); // 4 to 8 meteors per wave
      // Mostly coherent shower direction with occasional cross-sky wanderer
      const primaryFromRight = Math.random() > 0.32;
      for (let k = 0; k < count; k++) {
        const archetype =
          ARCHETYPE_LIST[
            (k + Math.floor(Math.random() * ARCHETYPE_LIST.length)) % ARCHETYPE_LIST.length
          ];
        const dirRight = Math.random() > 0.18 ? primaryFromRight : !primaryFromRight;
        pendingSpawns.push({
          at: baseTime + k * (140 + Math.random() * 240) + Math.random() * 180,
          archetype,
          dirRight,
        });
      }
    };

    // Launch first meteor shower shortly after open (~0.9s), then every 4.5-7.2s
    let nextWaveAt = performance.now() + 900;

    const spawnMeteor = (archetype: MeteorArchetype, fromRight: boolean) => {
      const spec = ARCHETYPE_SPECS[archetype];
      const scale = spec.scaleRange[0] + Math.random() * (spec.scaleRange[1] - spec.scaleRange[0]);
      const speed = spec.speedRange[0] + Math.random() * (spec.speedRange[1] - spec.speedRange[0]);
      const length =
        (spec.lenRange[0] + Math.random() * (spec.lenRange[1] - spec.lenRange[0])) *
        (0.75 + scale * 0.25);

      const startX = fromRight
        ? w * (0.28 + Math.random() * 0.78)
        : w * (-0.05 + Math.random() * 0.65);
      const startY = h * (-0.04 + Math.random() * 0.38);
      const angle = fromRight
        ? Math.PI * (0.71 + Math.random() * 0.14)
        : Math.PI * (0.14 + Math.random() * 0.14);

      meteors.push({
        archetype,
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length,
        life: 0,
        maxLife: 38 + Math.random() * 28,
        scale,
        coreColor: spec.core,
        midColor: spec.mid,
        tailColor: spec.tail,
        glowColor: spec.glow,
        sparkColors: spec.sparks,
        width: (1.5 + Math.random() * 1.1) * scale,
        seed: Math.random() * 100,
      });
    };

    let rafId = 0;

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);

      // Draw twinkling polar stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.phase += s.twinkleSpeed;
        const alpha = s.baseAlpha * (0.62 + 0.38 * Math.sin(s.phase));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.globalAlpha = alpha;
        ctx.fill();
      }

      // Spawn & render varied 4-8 meteor shower waves with unique glows, tails & particles
      if (visualMode === "full" && isWindowFocused) {
        if (now >= nextWaveAt) {
          scheduleWave(now);
          nextWaveAt = now + 4600 + Math.random() * 2800;
        }

        for (let i = pendingSpawns.length - 1; i >= 0; i--) {
          if (now >= pendingSpawns[i].at) {
            const p = pendingSpawns[i];
            pendingSpawns.splice(i, 1);
            if (meteors.length < 12) {
              spawnMeteor(p.archetype, p.dirRight);
            }
          }
        }

        // Additive blending makes halos, trails & sparks truly luminous against the dark sky
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.x += m.vx;
          m.y += m.vy;
          m.life += 1;

          const progress = m.life / m.maxLife;
          if (progress >= 1 || m.x < -300 || m.x > w + 300 || m.y > h + 200) {
            meteors.splice(i, 1);
            continue;
          }

          const alpha = progress < 0.14 ? progress / 0.14 : (1 - (progress - 0.14) / 0.86) ** 1.35;

          const speedNorm = Math.hypot(m.vx, m.vy) || 1;
          const dirX = m.vx / speedNorm;
          const dirY = m.vy / speedNorm;
          const perpX = -dirY;
          const perpY = dirX;
          const curLen = m.length * (1 - progress * 0.28);
          const tailX = m.x - dirX * curLen;
          const tailY = m.y - dirY * curLen;

          // 1) Outer luminous bloom aura around meteor head
          const haloRadius = (13 + m.scale * 10) * (0.85 + 0.15 * Math.sin(m.life * 0.4 + m.seed));
          const haloGrad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, haloRadius);
          haloGrad.addColorStop(0, m.coreColor);
          haloGrad.addColorStop(0.28, m.glowColor);
          haloGrad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = alpha * 0.72;
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(m.x, m.y, haloRadius, 0, Math.PI * 2);
          ctx.fill();

          // 2) Archetype-specific tail rendering
          if (m.archetype === "aurora_ribbon") {
            // Dual-layer undulating aurora ion ribbon tail
            const waveOffset = Math.sin(m.life * 0.35 + m.seed) * 9 * m.scale;
            const ctrlX = (m.x + tailX) * 0.5 + perpX * waveOffset;
            const ctrlY = (m.y + tailY) * 0.5 + perpY * waveOffset;

            const wideGrad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
            wideGrad.addColorStop(0, m.midColor);
            wideGrad.addColorStop(0.5, m.tailColor);
            wideGrad.addColorStop(1, "rgba(0,0,0,0)");
            ctx.globalAlpha = alpha * 0.42;
            ctx.strokeStyle = wideGrad;
            ctx.lineWidth = m.width * 3.2;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.quadraticCurveTo(ctrlX, ctrlY, tailX, tailY);
            ctx.stroke();

            const coreGrad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
            coreGrad.addColorStop(0, "#ffffff");
            coreGrad.addColorStop(0.3, m.midColor);
            coreGrad.addColorStop(1, "rgba(0,0,0,0)");
            ctx.globalAlpha = alpha * 0.95;
            ctx.strokeStyle = coreGrad;
            ctx.lineWidth = m.width * 0.95;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.quadraticCurveTo(
              ctrlX * 0.5 + (m.x + tailX) * 0.25,
              ctrlY * 0.5 + (m.y + tailY) * 0.25,
              tailX,
              tailY,
            );
            ctx.stroke();
          } else if (m.archetype === "prism_comet") {
            // Iridescent 4-stop rainbow prism comet tail + soft side aura
            const prismGrad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
            prismGrad.addColorStop(0, "#ffffff");
            prismGrad.addColorStop(0.18, "#f9a8d4");
            prismGrad.addColorStop(0.48, "#a78bfa");
            prismGrad.addColorStop(0.78, "rgba(56, 189, 248, 0.35)");
            prismGrad.addColorStop(1, "rgba(0,0,0,0)");

            ctx.globalAlpha = alpha * 0.38;
            ctx.strokeStyle = prismGrad;
            ctx.lineWidth = m.width * 2.8;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();

            ctx.globalAlpha = alpha * 0.96;
            ctx.lineWidth = m.width;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();
          } else if (m.archetype === "solar_ember") {
            // Thick molten golden fireball tail with warm orange outer sheath
            const emberGrad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
            emberGrad.addColorStop(0, "#ffffff");
            emberGrad.addColorStop(0.16, "#fde047");
            emberGrad.addColorStop(0.55, "rgba(251, 146, 60, 0.5)");
            emberGrad.addColorStop(1, "rgba(239, 68, 68, 0)");

            ctx.globalAlpha = alpha * 0.45;
            ctx.strokeStyle = emberGrad;
            ctx.lineWidth = m.width * 3.0;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();

            ctx.globalAlpha = alpha * 0.98;
            ctx.lineWidth = m.width * 1.15;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();
          } else {
            // Glacier starburst & Silver lance: razor-sharp bright core + translucent ion wake
            const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
            grad.addColorStop(0, m.coreColor);
            grad.addColorStop(0.22, m.midColor);
            grad.addColorStop(0.65, m.tailColor);
            grad.addColorStop(1, "rgba(0,0,0,0)");

            ctx.globalAlpha = alpha * 0.34;
            ctx.strokeStyle = grad;
            ctx.lineWidth = m.width * (m.archetype === "silver_lance" ? 2.1 : 2.6);
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();

            ctx.globalAlpha = alpha * 0.98;
            ctx.lineWidth = m.width * 0.9;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();
          }

          // 3) Archetype-specific head flare (4-point starburst or bright core)
          ctx.globalAlpha = alpha;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(m.x, m.y, Math.max(1.6, m.width * 0.85), 0, Math.PI * 2);
          ctx.fill();

          if (m.archetype === "glacier_starburst" || m.archetype === "prism_comet") {
            const flareLen = (7 + m.scale * 7) * alpha;
            const rot = m.life * 0.04 + m.seed;
            ctx.strokeStyle = m.coreColor;
            ctx.lineWidth = 1.05;
            ctx.globalAlpha = alpha * 0.85;
            for (let f = 0; f < 2; f++) {
              const a = rot + f * (Math.PI / 2);
              ctx.beginPath();
              ctx.moveTo(m.x - Math.cos(a) * flareLen, m.y - Math.sin(a) * flareLen);
              ctx.lineTo(m.x + Math.cos(a) * flareLen, m.y + Math.sin(a) * flareLen);
              ctx.stroke();
            }
          }

          // 4) Shed unique trailing spark particles along each meteor's wake
          const sparkChance =
            m.archetype === "solar_ember"
              ? 0.95
              : m.archetype === "prism_comet"
                ? 0.78
                : m.archetype === "aurora_ribbon"
                  ? 0.65
                  : 0.55;

          if (sparks.length < 240 && Math.random() < sparkChance) {
            const spawnCount = m.archetype === "solar_ember" ? 2 : 1;
            for (let s = 0; s < spawnCount; s++) {
              const spread = (Math.random() - 0.5) * (1.8 + m.scale);
              sparks.push({
                x: m.x - dirX * (4 + Math.random() * 14) + perpX * spread,
                y: m.y - dirY * (4 + Math.random() * 14) + perpY * spread,
                vx: -dirX * (0.6 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.9,
                vy:
                  -dirY * (0.6 + Math.random() * 1.4) +
                  (m.archetype === "solar_ember" ? 0.35 : 0.05) +
                  (Math.random() - 0.5) * 0.8,
                size: (0.7 + Math.random() * 1.4) * Math.min(1.5, m.scale),
                life: 0,
                maxLife: 16 + Math.random() * 22,
                color: m.sparkColors[Math.floor(Math.random() * m.sparkColors.length)],
                twinkle: m.archetype === "prism_comet" || m.archetype === "glacier_starburst",
              });
            }
          }
        }

        // Update & draw shed meteor spark particles
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vx *= 0.96;
          sp.vy *= 0.96;
          sp.life += 1;

          if (sp.life >= sp.maxLife) {
            sparks.splice(i, 1);
            continue;
          }

          const t = 1 - sp.life / sp.maxLife;
          const flicker = sp.twinkle ? 0.55 + 0.45 * Math.sin(sp.life * 0.9) : 1;
          ctx.globalAlpha = t * t * flicker * 0.9;
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      ctx.globalAlpha = 1;

      if (visualMode === "full" && isWindowFocused) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [visualMode, isWindowFocused]);

  if (visualMode === "lite") {
    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#06080f]">
        <img
          src={arcticAuroraFjordUrl}
          alt=""
          className="h-full w-full object-cover brightness-[0.84]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(4,7,17,0.22) 0%, rgba(4,7,17,0.34) 55%, rgba(4,7,17,0.62) 100%)",
          }}
        />
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#040711]">
      {/* Cinema polar fjord & snow-peak reflection foundation */}
      <img
        src={arcticAuroraFjordUrl}
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-80 brightness-[0.78]"
      />
      {/* Live 24-layer animated WebGL2 aurora ribbons blended over the starry polar sky */}
      <canvas
        ref={glCanvasRef}
        className="absolute inset-0 h-full w-full object-cover opacity-78 mix-blend-screen"
      />
      <canvas ref={starCanvasRef} className="absolute inset-0 h-full w-full" />
      {/* Ultra-soft dark atmospheric scrim so foreground typography pops effortlessly */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(4,7,17,0.18) 0%, rgba(4,7,17,0.28) 55%, rgba(4,7,17,0.56) 100%)",
        }}
      />
    </div>
  );
}

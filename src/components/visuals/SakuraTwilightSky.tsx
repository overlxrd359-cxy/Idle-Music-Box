import { useEffect, useRef } from "react";
import tokyoRainNightUrl from "@/assets/themes/tokyo-rain-night.webp";
import { createFullscreenProgram, resizeScaledCanvas } from "@/components/visuals/webglUtils";
import { useAppStore } from "@/stores/useAppStore";
import { usePlayerStore } from "@/stores/usePlayerStore";

// Neon Rain Window ("霓虹雨窗" — Real Mipmapped Tokyo Midnight Rain-on-Glass Refraction):
// - Restrained static micro-condensation (~35-40% density) so the Tokyo Tower & wet skyline breathe clearly.
// - Physically faithful large raindrops with a complete, uninterrupted lifecycle:
//   nucleate & swell -> break surface tension -> strictly monotonic downward glide along a fixed
//   curved glass path trackX(y) with organic friction pauses & velocity-coupled teardrop stretch ->
//   carve a pinned condensation-clearing wake & micro-beads -> exit smoothly off the pane as mist heals.
// - Audio reactivity (`u_bass`) strictly drives warm city light bloom & droplet specular shimmer,
//   NEVER warping `u_time` (zero physically impossible up/down jitter on bass decay).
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

vec3 hash31(float p) {
  vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.11369, 0.13787));
  p3 += dot(p3, p3.yzx + 19.19);
  return fract(vec3((p3.x + p3.y) * p3.z, (p3.x + p3.z) * p3.y, (p3.y + p3.z) * p3.x));
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}

float smoothFalloff(float edge0, float edge1, float x) {
  return 1.0 - smoothstep(edge0, edge1, x);
}

// Aspect-preserving object-fit: cover UV mapping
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

// Restrained fine condensation droplets (~35-40% of previous density for clean readability)
float staticDrops(vec2 uv, float t) {
  vec2 st = uv * 34.0;
  vec2 id = floor(st);
  vec2 gv = fract(st) - 0.5;
  vec3 n = hash31(id.x * 107.45 + id.y * 3543.654);

  // Sparse airy mist (~21% cells populated)
  if (n.z > 0.21) return 0.0;

  vec2 p = (n.xy - 0.5) * 0.68;
  float r = mix(0.06, 0.16, n.x);
  float d = length(gv - p) / max(r, 0.001);
  if (d >= 1.0) return 0.0;

  // Slow calm condensation shimmer (strictly time-driven, zero beat jitter)
  float breath = 0.65 + 0.35 * sin(t * 0.22 + n.z * 24.0);
  float dome = sqrt(max(0.0, 1.0 - d * d));
  return dome * breath * 0.44;
}

// Fixed curved path carved into the glass for a given vertical lane (depends ONLY on y and lane seed,
// so the cleared moisture trail and pinned micro-beads NEVER slide sideways as the drop falls!)
float laneTrackX(float y, float laneSeed, float baseOffset) {
  float wobble = sin(y * 7.5 + laneSeed * 19.3) * 0.095
    + sin(y * 16.2 + laneSeed * 37.1) * 0.035;
  return baseOffset + wobble;
}

// Complete, physically authentic falling raindrop lane layer.
// Each vertical lane hosts a single continuous drop traveling almost the full height of the pane:
// 1) Swells in place at upper start position (nucleation)
// 2) Breaks surface tension and glides strictly monotonically downward with natural friction pauses
// 3) Stretches slightly when moving fast, rounds back slightly when hesitating
// 4) Leaves a fixed curved mist-clearing trail + pinned shrinking micro-beads along its exact wake
// 5) Exits cleanly past the bottom edge while the trail gradually mists back over
vec2 physicalRainLanes(vec2 uv, float t, float laneCount, float speedScale, float sizeScale, float seedOffset) {
  // uv is aspect-corrected: y in [-0.5, 0.5] (0.5 top, -0.5 bottom)
  float laneX = uv.x * laneCount + seedOffset;
  float colId = floor(laneX);
  float localX = fract(laneX) - 0.5;

  // Cycle index per column so each raindrop runs a fresh random trajectory after finishing its fall
  float colBaseSeed = hash21(vec2(colId, seedOffset * 13.7 + 1.9));
  float cyclePeriod = mix(5.8, 10.2, colBaseSeed) / speedScale;
  float colTime = t + colBaseSeed * 37.0;
  float cycleIdx = floor(colTime / cyclePeriod);
  float phase = fract(colTime / cyclePeriod); // [0..1] complete lifecycle of one drop

  vec3 rnd = hash31(colId * 41.7 + cycleIdx * 113.3 + seedOffset * 17.1);

  // Keep lanes tastefully sparse so the skyline stays clear (~52% active cycles)
  if (rnd.z > 0.52) return vec2(0.0);

  // Randomize horizontal lane center (kept well inside cell borders so drop & trail never clip)
  float baseOffset = (rnd.x - 0.5) * 0.26;
  float pathX = laneTrackX(uv.y, rnd.y, baseOffset);
  float dx = (localX - pathX) / laneCount; // in screen-height units

  // Drop starts near top (or upper-mid glass) and travels cleanly off the bottom edge (-0.58)
  float startY = mix(0.24, 0.54, rnd.y);
  float endY = -0.58;

  // Lifecycle timing:
  // [0.00..0.14] Swell at startY under surface tension
  // [0.14..0.90] Strictly monotonic downward fall with organic friction pauses
  // [0.90..1.00] Drop has exited; remaining trail gently fades back into mist
  float swell = smoothstep(0.0, 0.14, phase);
  float fallLinear = clamp((phase - 0.14) / 0.76, 0.0, 1.0);

  // Gravity acceleration (ease-in) + strictly monotonic stop-go friction ripple starting cleanly at 0
  // Derivative of u + 0.035 * sin(u * 16) is 1 + 0.56 * cos(...) >= 0.44 > 0 ALWAYS!
  float gravityU = mix(fallLinear * fallLinear, fallLinear, 0.42);
  float rippleFreq = mix(10.0, 16.0, rnd.x);
  float travelProgress = clamp(
    gravityU + 0.035 * sin(gravityU * rippleFreq),
    0.0,
    1.0
  );
  // Instantaneous relative speed [0.44..1.56] for realistic teardrop elongation
  float instSpeed = 1.0 + 0.035 * rippleFreq * cos(gravityU * rippleFreq);
  float dropY = mix(startY, endY, travelProgress);

  // Smooth fade-in during nucleation & smooth exit below bottom edge
  float dropRadius = mix(0.012, 0.0195, rnd.x) * sizeScale * mix(0.45, 1.0, swell);
  float stretchY = mix(1.08, 1.38, clamp((instSpeed - 0.4) * 0.7, 0.0, 1.0) * smoothstep(0.12, 0.24, phase));
  float dy = uv.y - dropY;

  // Authentic liquid teardrop silhouette: slightly fuller bottom belly, gracefully tapered upper tail
  float rx = dropRadius * (1.0 - clamp(dy / (dropRadius * 2.4), -0.14, 0.22));
  float ry = dropRadius * stretchY;
  vec2 normD = vec2(dx / max(rx, 0.0005), dy / max(ry, 0.0005));
  float dLen = length(normD);
  float mainDrop = dLen < 1.0 ? sqrt(max(0.0, 1.0 - dLen * dLen)) : 0.0;
  mainDrop *= smoothstep(0.0, 0.06, phase) * (1.0 - smoothstep(0.88, 0.96, phase));

  // Cleared moisture wake locked strictly between dropY and startY along the carved pathX
  float inWakeY = smoothstep(dropY, dropY + 0.018, uv.y) * (1.0 - smoothstep(startY - 0.015, startY + 0.01, uv.y));
  // Mist gradually heals behind the drop (strongest clear just above dropY, fading higher up & after exit)
  float distBehind = clamp((uv.y - dropY) / max(0.08, startY - dropY), 0.0, 1.0);
  float wakeFreshness = (1.0 - smoothstep(0.15, 1.0, distBehind)) * (1.0 - smoothstep(0.76, 1.0, phase));
  float wakeHalfWidth = dropRadius * mix(0.88, 0.52, distBehind);
  float clearedTrail = smoothFalloff(wakeHalfWidth * 0.35, wakeHalfWidth * 1.15, abs(dx)) * inWakeY * wakeFreshness;

  // Pinned micro-beads left behind along the exact curved path (sparse & shrinking as trail ages)
  float beadSlot = floor(uv.y * 22.0 + rnd.y * 10.0);
  float beadRnd = hash21(vec2(colId * 19.0 + beadSlot, cycleIdx * 7.3 + seedOffset));
  float beadDrop = 0.0;
  if (beadRnd < 0.42 && inWakeY > 0.01 && wakeFreshness > 0.05) {
    float beadCenterY = (beadSlot + 0.25 + beadRnd * 0.5 - rnd.y * 10.0) / 22.0;
    float beadX = laneTrackX(beadCenterY, rnd.y, baseOffset);
    float bDx = (localX - beadX) / laneCount;
    float bDy = uv.y - beadCenterY;
    float bR = dropRadius * mix(0.24, 0.40, beadRnd) * (0.45 + 0.55 * wakeFreshness);
    float bLen = length(vec2(bDx, bDy * 0.88)) / max(bR, 0.0005);
    if (bLen < 1.0) {
      beadDrop = sqrt(max(0.0, 1.0 - bLen * bLen)) * inWakeY * wakeFreshness * 0.62;
    }
  }

  float height = max(mainDrop, beadDrop);
  float trailMask = clamp(max(clearedTrail * 0.88, mainDrop), 0.0, 1.0);
  return vec2(height, trailMask);
}

vec2 evaluateRainField(vec2 uv, float t) {
  float s = staticDrops(uv, t);
  // Hero large slow-gliding raindrops + sparse medium secondary drops
  vec2 hero = physicalRainLanes(uv, t, 7.5, 1.0, 1.05, 0.0);
  vec2 secondary = physicalRainLanes(uv, t + 4.7, 11.5, 1.28, 0.72, 4.37);

  float height = max(s, max(hero.x, secondary.x * 0.82));
  float trail = max(hero.y, secondary.y * 0.78);
  return vec2(height, trail);
}

// Creamy 8-tap circular optical bokeh blur over the mipmapped Tokyo cityscape
vec3 sampleCityBokeh(vec2 texUv, float blurAmount) {
  float lod = blurAmount * 2.85;
  if (blurAmount < 0.06) {
    return textureLod(u_tex, texUv, 0.0).rgb;
  }

  float radius = blurAmount * 0.0072;
  vec3 acc = textureLod(u_tex, texUv, lod).rgb * 0.24;
  float angleOffset = hash21(gl_FragCoord.xy) * 6.28318;

  for (int i = 0; i < 8; i++) {
    float a = angleOffset + float(i) * 0.785398;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 off = dir * radius * vec2(0.62, 1.0);
    acc += textureLod(u_tex, clamp(texUv + off, vec2(0.002), vec2(0.998)), lod * 0.84).rgb * 0.095;
  }
  return acc;
}

void main() {
  vec2 uv = v_uv;
  if (u_texReady < 0.5) {
    fragColor = vec4(0.03, 0.045, 0.09, 1.0);
    return;
  }

  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 rainUv = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  vec2 baseTexUv = coverUv(uv, u_res, u_texRes);

  // Pure strictly-monotonic physical time for raindrop gravity (NEVER warped by u_bass!)
  float t = u_time;

  // Evaluate smooth spherical dome heightfield & exact finite-difference 3D normals
  vec2 eps = vec2(0.0013, 0.0);
  vec2 center = evaluateRainField(rainUv, t);
  float hC = center.x;
  float trailClear = center.y;
  float hX = evaluateRainField(rainUv + eps.xy, t).x;
  float hY = evaluateRainField(rainUv + eps.yx, t).x;

  vec2 grad = vec2(hX - hC, hY - hC);
  float dropMask = smoothstep(0.02, 0.20, hC);

  // Optical glass blur:
  // - Condensation fogged glass: lush Tokyo bokeh where Tokyo Tower & skyline clearly breathe (0.56)
  // - Wiped curved rain tracks: crisp wet Tokyo lights emerging (0.12)
  // - Inside curved water drops: sharp inverted miniature Tokyo reflection (0.0)
  float fogBlur = mix(0.56, 0.12, trailClear * 0.88);
  float finalBlur = mix(fogBlur, 0.0, dropMask);

  // Smooth convex-lens refraction across the entire droplet interior
  vec2 refractOff = grad * 0.58;
  vec2 refractedUv = clamp(baseTexUv - refractOff, vec2(0.002), vec2(0.998));

  vec3 col;
  if (dropMask > 0.04) {
    vec2 chromaOff = grad * 0.036;
    float rCh = sampleCityBokeh(clamp(refractedUv - chromaOff, vec2(0.002), vec2(0.998)), finalBlur).r;
    float gCh = sampleCityBokeh(refractedUv, finalBlur).g;
    float bCh = sampleCityBokeh(clamp(refractedUv + chromaOff, vec2(0.002), vec2(0.998)), finalBlur).b;
    col = vec3(rCh, gCh, bCh);
  } else {
    col = sampleCityBokeh(refractedUv, finalBlur);
  }

  // Subtle humid glass condensation veil on un-wiped pane areas
  float mistLayer = (1.0 - trailClear * 0.88) * (1.0 - dropMask) * 0.10;
  col = mix(col, vec3(0.08, 0.11, 0.18), mistLayer);

  // Realistic clear-water optical highlights: delicate amber catchlight, faint Fresnel, soft meniscus
  if (dropMask > 0.02) {
    vec3 normal = normalize(vec3(-grad * 20.0, 1.0));
    float fresnel = pow(1.0 - clamp(normal.z, 0.0, 1.0), 3.0);

    vec3 lightDir1 = normalize(vec3(-0.32, 0.74, 0.59));
    float spec1 = pow(max(0.0, dot(normal, lightDir1)), 28.0);

    float bottomShade = clamp(-normal.y, 0.0, 1.0) * dropMask * 0.22;
    col *= 1.0 - bottomShade;

    // Audio-reactive rhythm gently shimmers the streetlight specular glints inside droplets
    col *= 1.0 + dropMask * 0.10;
    col += vec3(1.0, 0.89, 0.70) * spec1 * (0.58 + u_bass * 0.34) * dropMask;
    col += vec3(0.84, 0.90, 1.0) * fresnel * (0.10 + u_bass * 0.06) * dropMask;
  }

  // Subtle diagonal windowpane glass reflection sheen
  float paneSheen = exp(-pow((uv.x * 0.75 + uv.y * 0.55 - 0.68) * 5.2, 2.0)) * 0.042;
  paneSheen += exp(-pow((uv.x * 0.75 + uv.y * 0.55 - 0.92) * 8.5, 2.0)) * 0.025;
  col += vec3(0.68, 0.78, 0.95) * paneSheen;

  // Audio-reactive warm city-light breathing (pure optical luminance bloom — zero motion jitter!)
  float warmLuma = smoothstep(0.32, 0.88, max(col.r, col.g * 0.92));
  col += col * warmLuma * u_bass * 0.24;

  // Cinematic framing vignette so foreground UI typography stays razor-sharp
  vec2 centered = uv - 0.5;
  float vig = 1.0 - dot(centered * vec2(0.86, 1.0), centered * vec2(0.86, 1.0));
  col *= clamp(vig + 0.38, 0.48, 0.98);

  // Subtle anti-banding dither
  col += (hash21(gl_FragCoord.xy + fract(u_time)) - 0.5) * 0.005;

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export function SakuraTwilightSky() {
  const visualMode = useAppStore((s) => s.visualMode);
  const isWindowFocused = useAppStore((s) => s.isWindowFocused);
  const audioReactive = useAppStore((s) => s.auroraAudioReactive);

  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);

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
    let simTime = 14.2;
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
        if (now - lastRender < 32) return; // ~30fps cap for smooth sliding raindrops at low GPU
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
    img.src = tokyoRainNightUrl;

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      destroyed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      if (tex) gl.deleteTexture(tex);
      cleanup();
    };
  }, [visualMode, isWindowFocused, audioReactive]);

  if (visualMode === "lite") {
    return (
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#080b16]">
        <img
          src={tokyoRainNightUrl}
          alt=""
          className="h-full w-full scale-105 object-cover blur-[6px] brightness-[0.68] saturate-[1.08]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(6, 9, 20, 0.34) 0%, rgba(8, 11, 22, 0.28) 54%, rgba(6, 8, 18, 0.56) 100%)",
          }}
        />
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#080b16]">
      <canvas ref={glCanvasRef} className="absolute inset-0 h-full w-full object-cover" />
      {/* Subtle dark contrast veil so foreground UI cards & text remain effortlessly legible */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(6, 9, 20, 0.20) 0%, rgba(6, 9, 20, 0.18) 55%, rgba(5, 7, 16, 0.42) 100%)",
        }}
      />
    </div>
  );
}

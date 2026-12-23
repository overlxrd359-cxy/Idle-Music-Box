(() => {
  const STORAGE_KEY = "imb-xmas-mode";
  const GARLAND_ASPECT = 1200 / 164;

  const GARLAND_BULBS = [
    [0.05, 0.25, "rgba(253, 224, 71, 0.82)"],
    [0.1, 0.38, "rgba(94, 234, 212, 0.85)"],
    [0.165, 0.78, "rgba(186, 230, 253, 0.82)"],
    [0.215, 0.45, "rgba(253, 230, 138, 0.82)"],
    [0.295, 0.22, "rgba(94, 234, 212, 0.85)"],
    [0.375, 0.28, "rgba(125, 211, 252, 0.85)"],
    [0.44, 0.44, "rgba(253, 224, 71, 0.82)"],
    [0.5, 0.78, "rgba(186, 230, 253, 0.85)"],
    [0.56, 0.44, "rgba(94, 234, 212, 0.85)"],
    [0.625, 0.28, "rgba(253, 224, 71, 0.85)"],
    [0.705, 0.22, "rgba(94, 234, 212, 0.82)"],
    [0.785, 0.45, "rgba(253, 230, 138, 0.82)"],
    [0.835, 0.78, "rgba(186, 230, 253, 0.82)"],
    [0.9, 0.38, "rgba(94, 234, 212, 0.85)"],
    [0.95, 0.25, "rgba(253, 224, 71, 0.82)"],
  ];

  const GREETINGS = {
    tree: {
      zh: [
        "🎄 Merry Christmas！愿极光与无损音乐温暖你的每一个冬夜。",
        "✨ 圣诞树已点亮！潜行 12 MB + 0% GPU，圣诞夜开黑照样满帧听 FLAC！",
        "🌟 冬日限定彩蛋：点亮树顶星辰，祝你新的一年歌单永远好听！",
      ],
      en: [
        "🎄 Merry Christmas! May Arctic Aurora & lossless music warm your winter nights.",
        "✨ Tree illuminated! 12 MB RAM & 0% GPU in Stealth Mode for smooth holiday gaming.",
        "🌟 Starlight wish granted—may your playlists always hit the right mood!",
      ],
    },
    snowman: {
      zh: [
        "⛄ 提灯小雪人：提一盏暖黄油灯，陪你听完这首冬日单曲～",
        "⛄ 小雪人挥手祝你排位连胜、圣诞快乐！",
      ],
      en: [
        "⛄ Lantern Snowman lights up your cozy lossless listening session!",
        "⛄ Snowman wishes you GGWP and a magical Christmas!",
      ],
    },
    ginger: {
      zh: [
        "🍪 姜饼人跳出来啦！刚出炉的肉桂香气配无损音乐刚刚好～",
        "🍪 姜饼人祝你圣诞夜甜蜜满分、Bug 退散！",
      ],
      en: [
        "🍪 Freshly baked Gingerbread Man wishes you a sweet, cozy holiday!",
        "🍪 Gingerbread Man says: zero bloat, pure Rust cheer!",
      ],
    },
    candy: {
      zh: [
        "🍬 薄荷拐杖糖：送你一份清甜的圣诞节惊喜！",
        "🍬 拐杖糖摇一摇～愿你的圣诞夜像极光一样闪耀！",
      ],
      en: [
        "🍬 Peppermint Candy Cane: a sweet holiday surprise just for you!",
        "🍬 Wishing you a bright, minty-fresh Merry Christmas!",
      ],
    },
  };

  function isSeasonNow() {
    const d = new Date();
    const m = d.getMonth() + 1;
    const day = d.getDate();
    return (m === 12 && day >= 18) || (m === 1 && day <= 5);
  }

  function readInitialEnabled() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "on") return true;
      if (saved === "off") return false;
    } catch {
      // ignore storage restrictions
    }
    return isSeasonNow();
  }

  let enabled = readInitialEnabled();
  const toggleBtn = document.getElementById("xmas-toggle");
  const toastEl = document.getElementById("xmas-toast");

  const tiltHeroEl = document.querySelector("[data-xmas-tilt='hero']");
  const scroll3dCards = Array.from(document.querySelectorAll("[data-xmas-3d]"));
  const floatProps = Array.from(document.querySelectorAll("[data-xmas-prop]"));
  const clickableProps = Array.from(document.querySelectorAll("[data-xmas-click]"));

  function currentLang() {
    return document.documentElement.lang === "en" ? "en" : "zh";
  }

  function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add("show");
    window.clearTimeout(toastEl._timer);
    toastEl._timer = window.setTimeout(() => {
      toastEl.classList.remove("show");
    }, 3400);
  }

  function clear3dInlineStyles() {
    if (tiltHeroEl) tiltHeroEl.style.transform = "";
    for (const el of scroll3dCards) {
      el.style.transform = "";
    }
    for (const el of floatProps) {
      el.style.transform = "";
      el.style.opacity = "";
    }
  }

  function syncBodyClass() {
    document.body.classList.toggle("xmas-active", enabled);
    if (!enabled) {
      clear3dInlineStyles();
    }
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", String(enabled));
      toggleBtn.classList.toggle("active", enabled);
      const isEn = currentLang() === "en";
      toggleBtn.title = enabled
        ? isEn
          ? "Christmas Edition: On (Click to disable)"
          : "圣诞极光特别版：已开启（点击切换纯净模式）"
        : isEn
          ? "Enable Christmas Edition"
          : "开启圣诞极光特别版";
    }
  }

  syncBodyClass();

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      enabled = !enabled;
      try {
        localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
      } catch {
        // ignore
      }
      syncBodyClass();
      const isEn = currentLang() === "en";
      showToast(
        enabled
          ? isEn
            ? "🎄 Nordic Aurora Christmas Edition enabled!"
            : "🎄 已开启官网 3D 圣诞极光特别版！"
          : isEn
            ? "Switched to Classic Aurora mode"
            : "已切换回经典极光纯净模式",
      );
    });
  }

  // Click bursts stored in viewport coordinates for #xmas-sky rendering
  const clickBursts = [];
  const greetCounters = { tree: 0, snowman: 0, ginger: 0, candy: 0 };

  function spawnClickBurst(clientX, clientY) {
    const colors = ["#fef3c7", "#fde047", "#99f6e4", "#fda4af", "#ffffff"];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 46 + Math.random() * 88;
      clickBursts.push({
        x: clientX,
        y: clientY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 24,
        size: 3 + Math.random() * 3.8,
        life: 1,
        color: colors[i % colors.length],
      });
    }
  }

  for (const el of clickableProps) {
    el.addEventListener("click", (e) => {
      if (!enabled) return;
      const kind = el.getAttribute("data-xmas-click") || "tree";
      el.classList.remove("xmas-tree-pop");
      void el.offsetWidth;
      el.classList.add("xmas-tree-pop");
      const rect = el.getBoundingClientRect();
      const cx = e.clientX || rect.left + rect.width * 0.5;
      const cy = e.clientY || rect.top + rect.height * 0.4;
      spawnClickBurst(cx, cy);
      const bank = GREETINGS[kind] || GREETINGS.tree;
      const list = bank[currentLang()] || bank.zh;
      const idx = greetCounters[kind] || 0;
      showToast(list[idx % list.length]);
      greetCounters[kind] = idx + 1;
    });
  }

  // Respect prefers-reduced-motion cleanly (static 3D decor still looks gorgeous without RAF!)
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  const skyCanvas = document.getElementById("xmas-sky");
  const glowCanvas = document.getElementById("web-garland-glow");
  if (!skyCanvas) return;

  const skyCtx = skyCanvas.getContext("2d");
  const glowCtx = glowCanvas ? glowCanvas.getContext("2d") : null;
  if (!skyCtx) return;

  const loadImg = (src) => {
    const im = new Image();
    im.src = src;
    return im;
  };

  const flakeImgs = [1, 2, 3, 4].map((n) => loadImg(`./assets/christmas/flake_${n}.webp`));
  const rigImgs = {
    sleigh: loadImg("./assets/christmas/sleigh_body.webp"),
    deer1: loadImg("./assets/christmas/deer_1.webp"),
    deer2: loadImg("./assets/christmas/deer_2.webp"),
    deer3: loadImg("./assets/christmas/deer_3.webp"),
  };

  let w = window.innerWidth;
  let h = window.innerHeight;
  let flakes = [];
  let mouseNX = 0; // normalized -1..1
  let mouseNY = 0;
  let smoothMouseX = 0;
  let smoothMouseY = 0;
  let paused = document.hidden;

  // Smooth scroll state for 3D depth parallax & scroll-reactive snow
  let targetScrollY = window.scrollY || 0;
  let smoothScrollY = targetScrollY;
  let lastSmoothScrollY = targetScrollY;

  window.addEventListener(
    "scroll",
    () => {
      targetScrollY = window.scrollY || 0;
    },
    { passive: true },
  );

  function buildFlakes(count) {
    flakes = [];
    for (let i = 0; i < count; i++) {
      const isCrystal = i % 3 === 0;
      const depth = isCrystal ? 0.65 + Math.random() * 0.55 : 0.28 + Math.random() * 0.68;
      flakes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        depth,
        size: isCrystal ? 9 + depth * 11 : 1.4 + depth * 2.5,
        vy: 16 + depth * 32,
        vx: -5 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpd: (Math.random() - 0.5) * 0.95,
        alpha: isCrystal ? 0.45 + depth * 0.36 : 0.25 + depth * 0.4,
        isCrystal,
        spriteIdx: i % 4,
      });
    }
  }

  function resizeAll() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const prevW = w;
    w = window.innerWidth;
    h = window.innerHeight;
    skyCanvas.width = Math.max(1, Math.round(w * dpr));
    skyCanvas.height = Math.max(1, Math.round(h * dpr));
    skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (glowCanvas && glowCtx) {
      const parent = glowCanvas.parentElement;
      const gw = parent ? parent.clientWidth : 0;
      const gh = parent ? parent.clientHeight : 0;
      if (gw > 0 && gh > 0) {
        glowCanvas.width = Math.round(gw * dpr);
        glowCanvas.height = Math.round(gh * dpr);
        glowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    if (flakes.length === 0 || Math.abs(w - prevW) > 80) {
      buildFlakes(w < 700 ? 48 : 96);
    }
  }

  resizeAll();
  window.addEventListener("resize", resizeAll);
  document.addEventListener("visibilitychange", () => {
    paused = document.hidden;
  });
  window.addEventListener("mousemove", (e) => {
    mouseNX = (e.clientX / Math.max(1, w) - 0.5) * 2;
    mouseNY = (e.clientY / Math.max(1, h) - 0.5) * 2;
  });
  window.addEventListener("mouseleave", () => {
    mouseNX = 0;
    mouseNY = 0;
  });

  function drawFourPointStar(ctx, x, y, size, alpha, color) {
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

  function worldAnchor(pose, ux, uy) {
    const lx = (ux - 0.5) * pose.dw * pose.sx;
    const ly = (uy - 0.5) * pose.dh * pose.sy;
    const c = Math.cos(pose.rot);
    const s = Math.sin(pose.rot);
    return {
      x: pose.x + lx * c - ly * s,
      y: pose.y + lx * s + ly * c,
    };
  }

  // Update scroll-driven 3D perspective stage & parallax Christmas props
  function updateScroll3d(t) {
    if (w < 640) {
      clear3dInlineStyles();
      return;
    }

    // 1. Hero "Merry Christmas" subtle 3D mouse + scroll perspective tilt
    if (tiltHeroEl) {
      const scrollRatio = Math.min(1, Math.max(0, smoothScrollY / 380));
      const rx = -smoothMouseY * 5.5 + scrollRatio * 10;
      const ry = smoothMouseX * 7.5;
      const ty = -scrollRatio * 22;
      const scale = 1 - scrollRatio * 0.04;
      tiltHeroEl.style.transform = `perspective(1100px) translate3d(0, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    }

    // 2. Scroll-linked 3D perspective entrance on showcase/benchmark/changelog/CTA cards
    const vh = Math.max(1, h);
    for (const card of scroll3dCards) {
      if (card.classList.contains("reveal") && !card.classList.contains("visible")) {
        continue;
      }
      const rect = card.getBoundingClientRect();
      // Skip far offscreen cards for zero wasted layout/paint work
      if (rect.bottom < -220 || rect.top > vh + 220) {
        if (card.style.transform) card.style.transform = "";
        continue;
      }
      // Signed offset from viewport center (-1 at top, 0 centered, +1 at bottom)
      const centerNorm = (rect.top + rect.height * 0.5 - vh * 0.52) / (vh * 0.65);
      const clamped = Math.max(-1.15, Math.min(1.15, centerNorm));
      // Gentle deadzone around center so reading text stays razor sharp!
      const curved = Math.sign(clamped) * Math.max(0, Math.abs(clamped) - 0.14);
      const isStage = card.getAttribute("data-xmas-3d") === "stage";
      const rx = curved * (isStage ? 8.5 : 6.2);
      const ry = isStage ? smoothMouseX * 2.4 : 0;
      const ty = curved * (isStage ? 18 : 12);
      const scale = 1 - Math.abs(curved) * (isStage ? 0.036 : 0.026);
      card.style.transform = `perspective(1200px) translate3d(0, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    }

    // 3. Multi-depth 3D floating Christmas props gliding & bobbing with scroll
    for (let i = 0; i < floatProps.length; i++) {
      const prop = floatProps[i];
      if (prop.offsetParent === null) continue;
      const rect = prop.getBoundingClientRect();
      if (rect.bottom < -260 || rect.top > vh + 260) continue;

      const depth = parseFloat(prop.getAttribute("data-depth") || "0.32");
      const baseRot = parseFloat(prop.getAttribute("data-base-rot") || "0");
      const flip = prop.getAttribute("data-flip") === "1" ? -1 : 1;

      const centerNorm = (rect.top + rect.height * 0.5 - vh * 0.5) / (vh * 0.55);
      const clamped = Math.max(-1.25, Math.min(1.25, centerNorm));

      // Parallax travel + subtle 3D swing + gentle floating breathe
      const parallaxY = clamped * depth * 92;
      const floatY = Math.sin(t * 1.6 + i * 1.45) * 5.5;
      const rotZ = baseRot + clamped * depth * 18 * flip + Math.sin(t * 1.15 + i * 1.1) * 2.4;
      const rotY = smoothMouseX * 14 * depth + clamped * 16 * flip;
      const rotX = -clamped * 10 * depth;
      const popScale = 1 - Math.min(0.18, Math.abs(clamped) * 0.14);
      const vis = Math.max(0.2, Math.min(1, 1.28 - Math.abs(clamped) * 0.72));

      prop.style.opacity = vis.toFixed(3);
      prop.style.transform = `perspective(900px) translate3d(0, ${(parallaxY + floatY).toFixed(1)}px, 0) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg) scaleX(${(flip * popScale).toFixed(3)}) scaleY(${popScale.toFixed(3)})`;
    }
  }

  const sleigh = {
    active: false,
    p: -0.25,
    nextAt: 3.0,
    ribbon: [],
    glints: [],
  };

  let lastTs = performance.now();
  const startTs = lastTs;

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    const t = (now - startTs) / 1000;

    // Smoothly interpolate scroll & pointer for buttery 60fps 3D feel
    const lerp = Math.min(1, dt * 8.5);
    smoothScrollY += (targetScrollY - smoothScrollY) * lerp;
    const scrollDelta = smoothScrollY - lastSmoothScrollY;
    lastSmoothScrollY = smoothScrollY;

    smoothMouseX += (mouseNX - smoothMouseX) * Math.min(1, dt * 6);
    smoothMouseY += (mouseNY - smoothMouseY) * Math.min(1, dt * 6);

    if (!paused && enabled) {
      updateScroll3d(t);

      skyCtx.clearRect(0, 0, w, h);
      const wind = Math.sin(t * 0.38) * 12 + smoothMouseX * 22;

      // 1. Real 6-sided macro ice crystals + scroll-velocity 3D depth parallax snow
      for (const f of flakes) {
        f.phase += dt * 1.2;
        f.rot += f.rotSpd * dt;
        f.y += f.vy * dt - scrollDelta * (0.14 + f.depth * 0.32);
        f.x += (f.vx + wind + Math.sin(f.phase) * 12) * dt;
        if (f.x > w + 20) f.x = -18;
        else if (f.x < -20) f.x = w + 18;
        if (f.y > h + 24) {
          f.y = -18 - Math.random() * 24;
          f.x = Math.random() * w;
        } else if (f.y < -32) {
          f.y = h + 16;
          f.x = Math.random() * w;
        }

        const sp = flakeImgs[f.spriteIdx];
        if (f.isCrystal && sp.complete && sp.naturalWidth > 0) {
          skyCtx.save();
          skyCtx.globalAlpha = f.alpha;
          skyCtx.translate(f.x, f.y);
          skyCtx.rotate(f.rot);
          skyCtx.drawImage(sp, -f.size / 2, -f.size / 2, f.size, f.size);
          skyCtx.restore();
        } else {
          const g = skyCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size * 1.8);
          g.addColorStop(0, `rgba(255,255,255,${f.alpha.toFixed(3)})`);
          g.addColorStop(0.55, `rgba(224,242,254,${(f.alpha * 0.42).toFixed(3)})`);
          g.addColorStop(1, "rgba(224,242,254,0)");
          skyCtx.fillStyle = g;
          skyCtx.beginPath();
          skyCtx.arc(f.x, f.y, f.size * 1.8, 0, Math.PI * 2);
          skyCtx.fill();
        }
      }

      // 1b. Click starlight diamond bursts
      if (clickBursts.length > 0) {
        skyCtx.save();
        skyCtx.globalCompositeOperation = "screen";
        for (let i = clickBursts.length - 1; i >= 0; i--) {
          const b = clickBursts[i];
          b.life -= dt * 1.35;
          if (b.life <= 0) {
            clickBursts.splice(i, 1);
            continue;
          }
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vy += 95 * dt;
          drawFourPointStar(skyCtx, b.x, b.y, b.size * b.life, b.life * 0.95, b.color);
        }
        skyCtx.restore();
      }

      // 2. Articulated 4-piece 3D Santa sleigh across upper Hero sky (desktop/tablet)
      const rigReady =
        w >= 640 &&
        rigImgs.sleigh.complete &&
        rigImgs.deer1.complete &&
        rigImgs.deer2.complete &&
        rigImgs.deer3.complete &&
        rigImgs.sleigh.naturalWidth > 0;

      if (!sleigh.active && rigReady && t >= sleigh.nextAt) {
        sleigh.active = true;
        sleigh.p = -0.24;
        sleigh.ribbon = [];
        sleigh.glints = [];
      }

      if (sleigh.active && rigReady) {
        sleigh.p += dt * 0.085;
        const unit = Math.min(0.42, Math.max(0.28, (w / 1280) * 0.39));
        // Strictly below sticky floating navbar + 38px garland!
        const safeTopY = 128;
        const flightY = (xPx) => safeTopY + 26 + Math.sin((xPx / Math.max(1, w)) * Math.PI * 1.5 - 0.5) * 22;
        const flightPitch = (xPx) => Math.atan2(flightY(xPx + 14) - flightY(xPx - 14), 28);

        const leadX = sleigh.p * (w + 380) - 90;
        const stride = 5.3;
        const defs = [
          { key: "sleigh", img: rigImgs.sleigh, x: leadX - 246 * unit * 1.45, phase: t * stride - 2.65, bob: 3.2, pitch: 0.045, flex: 0.012, yOff: 4 * unit },
          { key: "deer1", img: rigImgs.deer1, x: leadX - 134 * unit * 1.45, phase: t * stride - 1.75, bob: 7.0, pitch: 0.14, flex: 0.036, yOff: 0 },
          { key: "deer2", img: rigImgs.deer2, x: leadX - 66 * unit * 1.45, phase: t * stride - 0.88, bob: 7.4, pitch: 0.145, flex: 0.038, yOff: -2 * unit },
          { key: "deer3", img: rigImgs.deer3, x: leadX, phase: t * stride, bob: 7.8, pitch: 0.15, flex: 0.04, yOff: -4 * unit },
        ];

        const poses = {};
        for (const d of defs) {
          const y = flightY(d.x) + d.yOff - Math.sin(d.phase) * d.bob;
          const rot = flightPitch(d.x) - Math.cos(d.phase) * d.pitch;
          const sx = 1 + Math.sin(d.phase) * d.flex;
          const sy = 1 - Math.sin(d.phase) * (d.flex * 0.65);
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

        const runnerTail = worldAnchor(poses.sleigh, 0.06, 0.86);
        sleigh.ribbon.push({ x: runnerTail.x, y: runnerTail.y, age: 0 });
        for (let i = sleigh.ribbon.length - 1; i >= 0; i--) {
          sleigh.ribbon[i].age += dt;
          sleigh.ribbon[i].x -= 14 * dt;
          sleigh.ribbon[i].y += 4 * dt;
          if (sleigh.ribbon[i].age > 0.95) sleigh.ribbon.splice(i, 1);
        }

        if (sleigh.ribbon.length > 2) {
          skyCtx.save();
          skyCtx.globalCompositeOperation = "screen";
          skyCtx.lineCap = "round";
          for (let i = 1; i < sleigh.ribbon.length; i++) {
            const prev = sleigh.ribbon[i - 1];
            const cur = sleigh.ribbon[i];
            const life = Math.max(0, 1 - cur.age / 0.95);
            skyCtx.strokeStyle = `rgba(253, 230, 138, ${(life * life * 0.4).toFixed(3)})`;
            skyCtx.lineWidth = Math.max(0.4, life * 2.2);
            skyCtx.beginPath();
            skyCtx.moveTo(prev.x, prev.y);
            skyCtx.lineTo(cur.x, cur.y);
            skyCtx.stroke();

            skyCtx.strokeStyle = `rgba(125, 211, 252, ${(life * life * 0.22).toFixed(3)})`;
            skyCtx.lineWidth = Math.max(0.3, life * 1.2);
            skyCtx.beginPath();
            skyCtx.moveTo(prev.x, prev.y - 3);
            skyCtx.lineTo(cur.x, cur.y - 3);
            skyCtx.stroke();
          }
          skyCtx.restore();
        }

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
        skyCtx.save();
        skyCtx.globalCompositeOperation = "screen";
        for (let i = sleigh.glints.length - 1; i >= 0; i--) {
          const gl = sleigh.glints[i];
          gl.life -= dt * 1.15;
          if (gl.life <= 0) {
            sleigh.glints.splice(i, 1);
            continue;
          }
          gl.x += gl.vx * dt;
          gl.y += gl.vy * dt;
          drawFourPointStar(skyCtx, gl.x, gl.y, gl.size * gl.life, gl.life * 0.85, gl.color);
        }
        skyCtx.restore();

        const hand = worldAnchor(poses.sleigh, 0.7, 0.43);
        const bow = worldAnchor(poses.sleigh, 0.9, 0.64);
        const d1b = worldAnchor(poses.deer1, 0.84, 0.44);
        const d1h = worldAnchor(poses.deer1, 0.52, 0.62);
        const d2b = worldAnchor(poses.deer2, 0.84, 0.44);
        const d2h = worldAnchor(poses.deer2, 0.52, 0.62);
        const d3b = worldAnchor(poses.deer3, 0.84, 0.44);
        const d3h = worldAnchor(poses.deer3, 0.52, 0.62);
        const rein = (a, b, sag, alpha) => {
          skyCtx.strokeStyle = `rgba(253, 224, 138, ${alpha})`;
          skyCtx.lineWidth = 1.05;
          skyCtx.beginPath();
          skyCtx.moveTo(a.x, a.y);
          skyCtx.quadraticCurveTo((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 + sag, b.x, b.y);
          skyCtx.stroke();
        };
        rein(hand, d1b, 5, 0.68);
        rein(d1b, d2b, 4, 0.62);
        rein(d2b, d3b, 4, 0.62);
        rein(bow, d1h, 6, 0.58);
        rein(d1h, d2h, 5, 0.52);
        rein(d2h, d3h, 5, 0.52);

        for (const key of ["sleigh", "deer1", "deer2", "deer3"]) {
          const p = poses[key];
          skyCtx.save();
          skyCtx.translate(p.x, p.y);
          skyCtx.rotate(p.rot);
          skyCtx.scale(p.sx, p.sy);
          skyCtx.drawImage(p.img, -p.dw / 2, -p.dh / 2, p.dw, p.dh);
          skyCtx.restore();
        }

        const nose = worldAnchor(poses.deer3, 0.875, 0.415);
        const rp = 0.65 + 0.35 * Math.sin(t * 7);
        skyCtx.save();
        skyCtx.globalCompositeOperation = "screen";
        const rg = skyCtx.createRadialGradient(nose.x, nose.y, 0, nose.x, nose.y, 12 * rp);
        rg.addColorStop(0, "rgba(255, 70, 100, 0.85)");
        rg.addColorStop(1, "rgba(255, 70, 100, 0)");
        skyCtx.fillStyle = rg;
        skyCtx.beginPath();
        skyCtx.arc(nose.x, nose.y, 12 * rp, 0, Math.PI * 2);
        skyCtx.fill();
        skyCtx.restore();

        if (sleigh.p > 1.24) {
          sleigh.active = false;
          sleigh.nextAt = t + 38;
          sleigh.ribbon = [];
          sleigh.glints = [];
        }
      }

      // 3. Volumetric twinkling bulb glow over floating navbar garland
      if (glowCanvas && glowCtx) {
        const gw = glowCanvas.parentElement ? glowCanvas.parentElement.clientWidth : 0;
        const gh = glowCanvas.parentElement ? glowCanvas.parentElement.clientHeight : 0;
        if (gw > 0 && gh > 0) {
          glowCtx.clearRect(0, 0, gw, gh);
          glowCtx.save();
          glowCtx.globalCompositeOperation = "screen";
          const tileW = Math.max(120, gh * GARLAND_ASPECT);
          const off = ((gw - tileW) / 2) % tileW;
          const startX = off > 0 ? off - tileW : off;
          let idx = 0;
          for (let tx = startX; tx < gw; tx += tileW) {
            for (let i = 0; i < GARLAND_BULBS.length; i++) {
              const [ux, uy, col] = GARLAND_BULBS[i];
              const x = tx + ux * tileW;
              if (x < -18 || x > gw + 18) continue;
              const y = uy * gh;
              const pulse = 0.45 + 0.55 * Math.sin(t * (1.8 + (idx % 4) * 0.45) + idx * 1.35);
              const rad = (gh * 0.28 + pulse * gh * 0.16) * 1.1;
              const g = glowCtx.createRadialGradient(x, y, 0, x, y, rad);
              g.addColorStop(0, col);
              g.addColorStop(0.45, col.replace(/[\d.]+\)$/, "0.24)"));
              g.addColorStop(1, "rgba(0,0,0,0)");
              glowCtx.globalAlpha = 0.66 * pulse;
              glowCtx.fillStyle = g;
              glowCtx.beginPath();
              glowCtx.arc(x, y, rad, 0, Math.PI * 2);
              glowCtx.fill();
              idx += 1;
            }
          }
          glowCtx.restore();
        }
      }
    } else if (!enabled) {
      skyCtx.clearRect(0, 0, w, h);
    }

    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
})();

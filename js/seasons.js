/* Seasonal & Holiday Flair for Steve's Link Arcade
 * Auto-detects the calendar season (with ?season=... override for QA/preview).
 * Swaps in authentic matching-style seasonal Steve illustrations (zero tacked-on overlay hats!)
 * and renders subtle ambient falling particles (single-layer inside canvas games & DOM elsewhere).
 */
(function () {
  const VALID = new Set(["christmas", "valentine", "stpatricks", "july4", "halloween", "autumn", "none"]);

  const META = {
    christmas: {
      id: "christmas",
      label: "❄️ Holiday Edition",
      pillBg: "linear-gradient(135deg, #dc2626, #15803d)",
      pillBorder: "#fef08a",
      pillInk: "#ffffff",
      particleCountDom: 34,
      particleCountCanvas: 22,
    },
    valentine: {
      id: "valentine",
      label: "💕 Valentine Edition",
      pillBg: "linear-gradient(135deg, #ec4899, #be123c)",
      pillBorder: "#fbcfe8",
      pillInk: "#ffffff",
      particleCountDom: 24,
      particleCountCanvas: 16,
    },
    stpatricks: {
      id: "stpatricks",
      label: "☘️ Lucky Edition",
      pillBg: "linear-gradient(135deg, #15803d, #065f46)",
      pillBorder: "#fde047",
      pillInk: "#ffffff",
      particleCountDom: 26,
      particleCountCanvas: 18,
    },
    july4: {
      id: "july4",
      label: "🎆 4th of July Edition",
      pillBg: "linear-gradient(135deg, #1d4ed8, #dc2626)",
      pillBorder: "#ffffff",
      pillInk: "#ffffff",
      particleCountDom: 28,
      particleCountCanvas: 18,
    },
    halloween: {
      id: "halloween",
      label: "🎃 Spooky Edition",
      pillBg: "linear-gradient(135deg, #f97316, #6b21a8)",
      pillBorder: "#fde047",
      pillInk: "#ffffff",
      particleCountDom: 20,
      particleCountCanvas: 14,
    },
    autumn: {
      id: "autumn",
      label: "🍂 Autumn Edition",
      pillBg: "linear-gradient(135deg, #c2410c, #a16207)",
      pillBorder: "#fed7aa",
      pillInk: "#ffffff",
      particleCountDom: 26,
      particleCountCanvas: 18,
    },
  };

  // Authentic illustrated seasonal alternates (matching linework, pose, outfits & shading!)
  const SEASON_ASSETS = {
    christmas: {
      "assets/scenes/steve-hero.webp": "assets/scenes/steve-hero-christmas.webp",
      "assets/sprites-full/bike.webp": "assets/sprites-full/bike-christmas.webp",
      "assets/sprites-full/shoes.webp": "assets/sprites-full/shoes-christmas.webp",
      "assets/sprites-full/coach.webp": "assets/sprites-full/coach-christmas.webp",
      "assets/sprites-full/rug.webp": "assets/sprites-full/rug-christmas.webp",
    },
    halloween: {
      "assets/scenes/steve-hero.webp": "assets/scenes/steve-hero-halloween.webp",
      "assets/sprites-full/bike.webp": "assets/sprites-full/bike-halloween.webp",
      "assets/sprites-full/shoes.webp": "assets/sprites-full/shoes-halloween.webp",
      "assets/sprites-full/coach.webp": "assets/sprites-full/coach-halloween.webp",
      "assets/sprites-full/rug.webp": "assets/sprites-full/rug-halloween.webp",
    },
    stpatricks: {
      "assets/scenes/steve-hero.webp": "assets/scenes/steve-hero-stpatricks.webp",
      "assets/sprites-full/bike.webp": "assets/sprites-full/bike-stpatricks.webp",
      "assets/sprites-full/shoes.webp": "assets/sprites-full/shoes-stpatricks.webp",
    },
  };

  function detectSeason() {
    try {
      const q = new URLSearchParams(window.location.search).get("season");
      if (q && VALID.has(q.toLowerCase())) return q.toLowerCase();
    } catch (_) {}

    const d = new Date();
    const m = d.getMonth() + 1;
    const day = d.getDate();

    if ((m === 12 && day >= 1) || (m === 1 && day <= 5)) return "christmas";
    if (m === 2 && day >= 8 && day <= 16) return "valentine";
    if (m === 3 && day >= 10 && day <= 20) return "stpatricks";
    if ((m === 6 && day >= 28) || (m === 7 && day <= 7)) return "july4";
    if ((m === 10 && day >= 15) || (m === 11 && day <= 1)) return "halloween";
    if (m === 11 && day >= 15 && day <= 30) return "autumn";
    return "none";
  }

  const ACTIVE = detectSeason();
  const INFO = ACTIVE !== "none" ? META[ACTIVE] : null;
  const reducedMotion = (() => {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; }
  })();

  if (INFO) {
    document.documentElement.dataset.season = ACTIVE;
  }

  function resolveAsset(src) {
    const map = SEASON_ASSETS[ACTIVE];
    if (!map || !src) return src;
    return map[src] || src;
  }

  function swapSeasonalImages() {
    const map = SEASON_ASSETS[ACTIVE];
    if (!map) return;
    document.querySelectorAll("img").forEach((img) => {
      const raw = img.getAttribute("src");
      if (raw && map[raw]) {
        img.setAttribute("src", map[raw]);
      }
    });
  }

  // Shared canvas particle drawer (works for DOM overlay AND game canvases!)
  function drawParticleShape(ctx, season, kind, r) {
    if (season === "christmas") {
      if (kind === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = "rgba(255,255,255,0.94)";
        ctx.lineWidth = Math.max(1.2, r * 0.18);
        ctx.lineCap = "round";
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3);
          ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
          ctx.restore();
        }
      }
      return;
    }
    if (season === "halloween") {
      if (kind === 0) {
        ctx.fillStyle = "rgba(248,250,252,0.92)";
        ctx.strokeStyle = "#1e1b2e";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, -r * 0.25, r * 0.72, Math.PI, 0);
        ctx.lineTo(r * 0.72, r * 0.65);
        ctx.quadraticCurveTo(r * 0.36, r * 0.35, 0, r * 0.68);
        ctx.quadraticCurveTo(-r * 0.36, r * 0.35, -r * 0.72, r * 0.65);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#1e1b2e";
        ctx.beginPath();
        ctx.arc(-r * 0.24, -r * 0.2, r * 0.12, 0, Math.PI * 2);
        ctx.arc(r * 0.24, -r * 0.2, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "#1e1b2e";
        ctx.beginPath();
        ctx.moveTo(0, r * 0.15);
        ctx.quadraticCurveTo(-r * 0.55, -r * 0.55, -r * 1.15, -r * 0.1);
        ctx.quadraticCurveTo(-r * 0.65, r * 0.15, -r * 0.32, r * 0.42);
        ctx.lineTo(0, r * 0.22);
        ctx.lineTo(r * 0.32, r * 0.42);
        ctx.quadraticCurveTo(r * 0.65, r * 0.15, r * 1.15, -r * 0.1);
        ctx.quadraticCurveTo(r * 0.55, -r * 0.55, 0, r * 0.15);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }
    if (season === "stpatricks") {
      ctx.fillStyle = kind === 0 ? "#22c55e" : "#16a34a";
      ctx.strokeStyle = "#052e16";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
        ctx.beginPath();
        ctx.arc(r * 0.46, 0, r * 0.42, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = "#14532d";
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(0, r * 0.3); ctx.quadraticCurveTo(r * 0.2, r * 0.85, r * 0.45, r * 1.0); ctx.stroke();
      return;
    }
    if (season === "valentine") {
      ctx.fillStyle = kind === 0 ? "#fb7185" : "#ec4899";
      ctx.beginPath();
      ctx.moveTo(0, r * 0.3);
      ctx.bezierCurveTo(-r * 0.55, -r * 0.65, -r * 1.2, r * 0.15, 0, r * 0.95);
      ctx.bezierCurveTo(r * 1.2, r * 0.15, r * 0.55, -r * 0.65, 0, r * 0.3);
      ctx.closePath();
      ctx.fill();
      return;
    }
    if (season === "july4") {
      const col = kind === 0 ? "#ef4444" : kind === 1 ? "#ffffff" : "#3b82f6";
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.45;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      return;
    }
    if (season === "autumn") {
      ctx.fillStyle = kind === 0 ? "#f97316" : kind === 1 ? "#dc2626" : "#eab308";
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.9, r * 0.52, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#7c2d12";
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-r * 0.9, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke();
    }
  }

  function drawCanvasFX(ctx, W, H, timeSec, key) {
    if (!INFO) return;
    const count = W < 520 ? Math.round(INFO.particleCountCanvas * 0.65) : INFO.particleCountCanvas;
    const seedBase = key === "ski" ? 131 : 47;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const h1 = Math.sin((i + seedBase) * 127.1) * 43758.5453;
      const h2 = Math.sin((i + seedBase) * 269.5) * 43758.5453;
      const h3 = Math.sin((i + seedBase) * 419.2) * 43758.5453;
      const r1 = h1 - Math.floor(h1);
      const r2 = h2 - Math.floor(h2);
      const r3 = h3 - Math.floor(h3);

      const speed = reducedMotion ? 0 : (ACTIVE === "christmas" ? 26 + r3 * 22 : ACTIVE === "halloween" ? 18 + r3 * 16 : 22 + r3 * 20);
      const xBase = r1 * (W + 40) - 20;
      const sway = reducedMotion ? 0 : Math.sin(timeSec * (0.9 + r3 * 0.8) + i) * (ACTIVE === "halloween" ? 22 : 14);
      const x = ((xBase + sway) % (W + 40) + (W + 40)) % (W + 40) - 20;
      const y = ((r2 * (H + 40) + timeSec * speed) % (H + 40)) - 20;
      const size = ACTIVE === "halloween" ? 7 + r3 * 5 : ACTIVE === "christmas" ? 3.2 + r3 * 4.2 : 5 + r3 * 4.5;
      const kind = i % 3;

      ctx.save();
      ctx.globalAlpha = ACTIVE === "christmas" ? 0.52 + r3 * 0.34 : 0.65;
      ctx.translate(x, y);
      if (!reducedMotion && ACTIVE !== "halloween" && ACTIVE !== "valentine") {
        ctx.rotate(timeSec * (0.35 + r3 * 0.5) * (i % 2 === 0 ? 1 : -1));
      }
      drawParticleShape(ctx, ACTIVE, kind, size);
      ctx.restore();
    }
    ctx.restore();
  }

  function injectBadge() {
    if (!INFO || document.getElementById("season-pill")) return;
    const pill = document.createElement("span");
    pill.id = "season-pill";
    pill.className = "season-pill";
    pill.textContent = INFO.label;
    pill.style.background = INFO.pillBg;
    pill.style.borderColor = INFO.pillBorder;
    pill.style.color = INFO.pillInk;
    const tag = document.querySelector(".chat-bubble-tag");
    if (tag) {
      tag.insertAdjacentElement("afterend", pill);
    } else {
      const heroCopy = document.querySelector(".hero-copy");
      if (heroCopy) heroCopy.prepend(pill);
    }
  }

  function startDomOverlay() {
    if (!INFO || document.getElementById("season-fx-canvas")) return;
    const c = document.createElement("canvas");
    c.id = "season-fx-canvas";
    c.className = "season-fx-canvas";
    c.setAttribute("aria-hidden", "true");
    document.body.appendChild(c);

    const ctx = c.getContext("2d");
    let W = 0, H = 0, dpr = 1;
    let items = [];

    function initItems() {
      const count = W < 560 ? Math.round(INFO.particleCountDom * 0.48) : INFO.particleCountDom;
      items = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: ACTIVE === "christmas" ? 3.5 + Math.random() * 5.2 : ACTIVE === "halloween" ? 8 + Math.random() * 7 : 6 + Math.random() * 5,
        vy: ACTIVE === "christmas" ? 24 + Math.random() * 34 : ACTIVE === "halloween" ? 16 + Math.random() * 20 : 22 + Math.random() * 26,
        swayAmp: 12 + Math.random() * 24,
        swayFreq: 0.7 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpd: (Math.random() - 0.5) * 1.1,
        kind: i % 3,
        alpha: ACTIVE === "christmas" ? 0.58 + Math.random() * 0.34 : 0.62 + Math.random() * 0.25,
      }));
    }

    function resize() {
      const isMobile = window.innerWidth < 768;
      dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!items.length) initItems();
    }

    let scrolling = false;
    let scrollTimer = null;
    window.addEventListener("scroll", () => {
      scrolling = true;
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => { scrolling = false; }, 110);
    }, { passive: true });

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      if (scrolling && window.innerWidth < 768) {
        if (!reducedMotion) requestAnimationFrame(frame);
        return;
      }
      ctx.clearRect(0, 0, W, H);
      const hop = document.getElementById("view-hop");
      const ski = document.getElementById("view-ski");
      if ((hop && !hop.hidden) || (ski && !ski.hidden)) {
        if (!reducedMotion) requestAnimationFrame(frame);
        return;
      }
      const t = now * 0.001;
      for (const p of items) {
        if (!reducedMotion) {
          p.y += p.vy * dt;
          p.rot += p.rotSpd * dt;
          if (p.y > H + 24) {
            p.y = -20;
            p.x = Math.random() * W;
          }
        }
        const drawX = p.x + (reducedMotion ? 0 : Math.sin(t * p.swayFreq + p.phase) * p.swayAmp);
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(drawX, p.y);
        if (ACTIVE !== "halloween" && ACTIVE !== "valentine") ctx.rotate(p.rot);
        drawParticleShape(ctx, ACTIVE, p.kind, p.r);
        ctx.restore();
      }
      if (!reducedMotion) requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    requestAnimationFrame(frame);
  }

  function init() {
    injectBadge();
    swapSeasonalImages();
    startDomOverlay();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.Seasons = {
    get: () => ACTIVE,
    info: () => INFO,
    asset: resolveAsset,
    drawCanvasFX,
  };
})();

/* Seasonal & Holiday Flair for Steve's Link Arcade
 * Auto-detects the calendar season (with ?season=... override for QA/preview).
 * Renders ambient falling particles (DOM + game canvas) and festive hats on every Steve!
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

  function detectSeason() {
    try {
      const q = new URLSearchParams(window.location.search).get("season");
      if (q && VALID.has(q.toLowerCase())) return q.toLowerCase();
    } catch (_) {}

    const d = new Date();
    const m = d.getMonth() + 1; // 1..12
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

  // Inline SVG hats positioned over HTML Steve portraits/avatars
  function hatSvg(season) {
    if (season === "christmas") {
      return `<svg viewBox="0 0 120 78" aria-hidden="true" class="season-hat-svg">
        <path d="M16 58 Q36 8 92 16 Q104 20 108 42 Q94 34 84 34 Q82 50 96 58 Z" fill="#dc2626" stroke="#14121d" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M36 28 Q56 16 80 21" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="4" stroke-linecap="round"/>
        <rect x="8" y="50" width="90" height="18" rx="9" fill="#fffdf7" stroke="#14121d" stroke-width="4.5"/>
        <circle cx="107" cy="46" r="10" fill="#fffdf7" stroke="#14121d" stroke-width="4"/>
      </svg>`;
    }
    if (season === "halloween") {
      return `<svg viewBox="0 0 120 82" aria-hidden="true" class="season-hat-svg">
        <ellipse cx="60" cy="64" rx="54" ry="11" fill="#1e1b2e" stroke="#09080f" stroke-width="4"/>
        <path d="M30 62 L58 8 Q68 18 76 16 Q72 28 84 62 Z" fill="#2e1065" stroke="#09080f" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M35 53 Q60 58 81 53 L83 61 Q60 66 33 61 Z" fill="#f97316" stroke="#09080f" stroke-width="3"/>
        <rect x="52" y="52" width="14" height="11" rx="2" fill="#facc15" stroke="#09080f" stroke-width="2.5"/>
      </svg>`;
    }
    if (season === "stpatricks") {
      return `<svg viewBox="0 0 120 80" aria-hidden="true" class="season-hat-svg">
        <ellipse cx="60" cy="64" rx="48" ry="10" fill="#15803d" stroke="#052e16" stroke-width="4"/>
        <path d="M26 62 L30 16 Q60 8 90 16 L94 62 Z" fill="#16a34a" stroke="#052e16" stroke-width="4.5" stroke-linejoin="round"/>
        <rect x="27" y="48" width="66" height="12" fill="#0f172a" stroke="#052e16" stroke-width="3"/>
        <rect x="50" y="46" width="20" height="16" rx="3" fill="#facc15" stroke="#052e16" stroke-width="3"/>
        <rect x="55" y="50" width="10" height="8" rx="1.5" fill="#0f172a"/>
      </svg>`;
    }
    if (season === "july4") {
      return `<svg viewBox="0 0 120 80" aria-hidden="true" class="season-hat-svg">
        <ellipse cx="60" cy="64" rx="48" ry="10" fill="#1e3a8a" stroke="#0f172a" stroke-width="4"/>
        <path d="M28 62 L32 14 Q60 8 88 14 L92 62 Z" fill="#ffffff" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
        <rect x="33" y="16" width="12" height="44" fill="#dc2626"/>
        <rect x="54" y="13" width="12" height="47" fill="#dc2626"/>
        <rect x="75" y="16" width="12" height="44" fill="#dc2626"/>
        <rect x="28" y="46" width="64" height="14" fill="#1d4ed8" stroke="#0f172a" stroke-width="3"/>
        <text x="60" y="57" text-anchor="middle" font-size="11" fill="#ffffff" font-weight="900">★ ★ ★</text>
      </svg>`;
    }
    if (season === "valentine") {
      return `<svg viewBox="0 0 120 76" aria-hidden="true" class="season-hat-svg">
        <path d="M20 56 Q28 24 60 24 Q92 24 100 56 Z" fill="#ec4899" stroke="#500724" stroke-width="4.5" stroke-linejoin="round"/>
        <rect x="14" y="48" width="92" height="14" rx="7" fill="#fda4af" stroke="#500724" stroke-width="4"/>
        <path d="M60 36 C56 26 42 26 42 38 C42 46 60 54 60 54 C60 54 78 46 78 38 C78 26 64 26 60 36 Z" fill="#e11d48" stroke="#500724" stroke-width="3"/>
      </svg>`;
    }
    if (season === "autumn") {
      return `<svg viewBox="0 0 120 76" aria-hidden="true" class="season-hat-svg">
        <path d="M22 54 Q26 16 60 16 Q94 16 98 54 Z" fill="#ea580c" stroke="#431407" stroke-width="4.5" stroke-linejoin="round"/>
        <rect x="16" y="46" width="88" height="18" rx="9" fill="#f59e0b" stroke="#431407" stroke-width="4.5"/>
        <circle cx="60" cy="14" r="9" fill="#fef3c7" stroke="#431407" stroke-width="3.5"/>
      </svg>`;
    }
    return "";
  }

  // Shared canvas particle drawer (works for DOM overlay AND game canvases!)
  function drawParticleShape(ctx, season, kind, r) {
    if (season === "christmas") {
      // Crisp 6-pointed snowflake (or soft dot for distant flakes)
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
        // Cute friendly cartoon ghost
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
        // Tiny dark bat silhouette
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
      // Four-leaf clover!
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

  // Deterministic pseudo-random particles per game canvas so zero state mutation needed!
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

  // Canvas hat drawn directly on Steve inside Link Hop & Coach Steve's XC Run
  function drawHat(ctx, x, y, width, rot = 0) {
    if (!INFO) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const w = width;
    const h = w * 0.62;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    if (ACTIVE === "christmas") {
      // Classic red Santa hat tilted slightly back with crisp white trim & pom-pom!
      ctx.fillStyle = "#dc2626";
      ctx.strokeStyle = "#14121d";
      ctx.lineWidth = Math.max(1.5, w * 0.08);
      ctx.beginPath();
      ctx.moveTo(-w * 0.44, 0);
      ctx.quadraticCurveTo(-w * 0.14, -h * 1.12, w * 0.36, -h * 0.85);
      ctx.quadraticCurveTo(w * 0.54, -h * 0.72, w * 0.56, -h * 0.34);
      ctx.quadraticCurveTo(w * 0.34, -h * 0.52, w * 0.24, -h * 0.46);
      ctx.quadraticCurveTo(w * 0.32, -h * 0.16, w * 0.42, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = "#fffdf7";
      ctx.beginPath();
      ctx.roundRect(-w * 0.50, -h * 0.18, w * 1.0, h * 0.30, h * 0.15);
      ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.arc(w * 0.56, -h * 0.28, w * 0.14, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else if (ACTIVE === "halloween") {
      ctx.fillStyle = "#2e1065";
      ctx.strokeStyle = "#09080f";
      ctx.lineWidth = Math.max(1.4, w * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.64, h * 0.18, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-w * 0.34, 0);
      ctx.lineTo(w * 0.02, -h * 1.12);
      ctx.lineTo(w * 0.36, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f97316";
      ctx.fillRect(-w * 0.31, -h * 0.24, w * 0.62, h * 0.18);
    } else if (ACTIVE === "stpatricks") {
      ctx.fillStyle = "#16a34a";
      ctx.strokeStyle = "#052e16";
      ctx.lineWidth = Math.max(1.4, w * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.58, h * 0.16, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillRect(-w * 0.34, -h * 0.88, w * 0.68, h * 0.88);
      ctx.strokeRect(-w * 0.34, -h * 0.88, w * 0.68, h * 0.88);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-w * 0.34, -h * 0.26, w * 0.68, h * 0.18);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(-w * 0.12, -h * 0.30, w * 0.24, h * 0.24);
    } else if (ACTIVE === "july4") {
      ctx.fillStyle = "#1e3a8a";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = Math.max(1.4, w * 0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.56, h * 0.15, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-w * 0.32, -h * 0.84, w * 0.64, h * 0.84);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-w * 0.22, -h * 0.84, w * 0.13, h * 0.62);
      ctx.fillRect(w * 0.08, -h * 0.84, w * 0.13, h * 0.62);
      ctx.strokeRect(-w * 0.32, -h * 0.84, w * 0.64, h * 0.84);
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(-w * 0.32, -h * 0.26, w * 0.64, h * 0.20);
    } else if (ACTIVE === "valentine") {
      ctx.fillStyle = "#ec4899";
      ctx.strokeStyle = "#500724";
      ctx.lineWidth = Math.max(1.4, w * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.42, Math.PI, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e11d48";
      ctx.beginPath(); ctx.arc(0, -h * 0.42, w * 0.14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (ACTIVE === "autumn") {
      ctx.fillStyle = "#ea580c";
      ctx.strokeStyle = "#431407";
      ctx.lineWidth = Math.max(1.4, w * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.42, Math.PI, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath(); ctx.roundRect(-w * 0.48, -h * 0.18, w * 0.96, h * 0.24, h * 0.1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath(); ctx.arc(0, -h * 0.72, w * 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function injectBadgeAndHats() {
    if (!INFO) return;

    // 1. Festive badge next to the hero wrapped pill
    const tag = document.querySelector(".chat-bubble-tag");
    if (tag && !document.getElementById("season-pill")) {
      const pill = document.createElement("span");
      pill.id = "season-pill";
      pill.className = "season-pill";
      pill.textContent = INFO.label;
      pill.style.background = INFO.pillBg;
      pill.style.borderColor = INFO.pillBorder;
      pill.style.color = INFO.pillInk;
      tag.insertAdjacentElement("afterend", pill);
    }

    // 2. Hero Steve portrait hat
    const heroFrame = document.querySelector(".hero-portrait-frame");
    if (heroFrame && !heroFrame.querySelector(".season-hat")) {
      const hat = document.createElement("span");
      hat.className = "season-hat season-hat-hero";
      hat.setAttribute("aria-hidden", "true");
      hat.innerHTML = hatSvg(ACTIVE);
      heroFrame.appendChild(hat);
    }

    // 3. Shoe Store Steve avatar hat (wrap image safely so layout stays exact)
    const matchImg = document.getElementById("match-steve-avatar");
    if (matchImg && !matchImg.parentElement.classList.contains("season-avatar-wrap")) {
      const wrap = document.createElement("span");
      wrap.className = "season-avatar-wrap season-avatar-match";
      matchImg.parentNode.insertBefore(wrap, matchImg);
      wrap.appendChild(matchImg);
      const hat = document.createElement("span");
      hat.className = "season-hat season-hat-match";
      hat.setAttribute("aria-hidden", "true");
      hat.innerHTML = hatSvg(ACTIVE);
      wrap.appendChild(hat);
    }

    // 4. Cozy Rug Steve avatar hat
    const rugImg = document.getElementById("sol-rug-steve");
    if (rugImg && !rugImg.parentElement.classList.contains("season-avatar-wrap")) {
      const wrap = document.createElement("span");
      wrap.className = "season-avatar-wrap season-avatar-rug";
      rugImg.parentNode.insertBefore(wrap, rugImg);
      wrap.appendChild(rugImg);
      const hat = document.createElement("span");
      hat.className = "season-hat season-hat-rug";
      hat.setAttribute("aria-hidden", "true");
      hat.innerHTML = hatSvg(ACTIVE);
      wrap.appendChild(hat);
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
      const count = W < 560 ? Math.round(INFO.particleCountDom * 0.6) : INFO.particleCountDom;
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
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!items.length) initItems();
    }

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      ctx.clearRect(0, 0, W, H);
      const hop = document.getElementById("view-hop");
      const ski = document.getElementById("view-ski");
      const inCanvasGame = (hop && !hop.hidden) || (ski && !ski.hidden);
      if (inCanvasGame) {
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
    injectBadgeAndHats();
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
    drawHat,
    drawCanvasFX,
  };
})();

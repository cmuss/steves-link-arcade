/* Game 01: Link Hop — Gradual crossfading Mid-Atlantic landmarks, rich iconic scenery, 1 clear jump obstacle per scene, zero powerups! */
(function () {
  const canvas = document.getElementById("hop-canvas");
  const stage = document.getElementById("hop-stage");
  const ctx = canvas.getContext("2d");

  const startOverlay = document.getElementById("hop-start-overlay");
  const overOverlay = document.getElementById("hop-over-overlay");
  const scoreEl = document.getElementById("hop-score");
  const bestEl = document.getElementById("hop-best");
  const zoneEl = document.getElementById("hop-zone");
  const progressBarEl = document.getElementById("hop-progress-bar");
  const finalScoreEl = document.getElementById("hop-final-score");
  const finalBestEl = document.getElementById("hop-final-best");
  const overQuoteEl = document.getElementById("hop-over-quote");
  const overKickerEl = document.getElementById("hop-over-kicker");
  const btnJump = document.getElementById("btn-hop-jump");

  let W = 640, H = 360, dpr = 1;
  let rafId = null, lastTime = 0;
  let activeView = false, running = false;

  let score = 0, distance = 0, speed = 220;
  let groundY = 300, scrollX = 0;
  let spawnTimer = 1.8;
  let shakeTime = 0;
  let lastHitReason = "BIKE TRAIL BONK!";
  let landmarkIdx = 0;
  let prevLandmarkIdx = 0;
  let transitionAlpha = 1; // smoothly crossfades 0 -> 1 over ~2.6s!
  let bannerText = "", bannerTimer = 0;
  let wheelSpin = 0;
  let pedalAngle = 0;

  // Responsive jump mechanics: jump buffer + coyote time
  let jumpBuffer = 0;
  let coyoteTimer = 0;

  // Much more gradual scene pacing (~30s+ per landmark at relaxed cruising speed!)
  const STAGE_SPAN = 185;
  const LANDMARKS = [
    { id: "baker",      short: "Baker",     name: "Baker Park",             region: "Frederick, MD",  skyTop: "#64b5f6", skyBot: "#eaf6ff", ground: "#626959", stripe: "#f1f5f9", obstacle: "bench" },
    { id: "downtown",   short: "Downtown",  name: "Downtown Frederick",     region: "Market St, MD",  skyTop: "#7cc4f5", skyBot: "#ffedd5", ground: "#524c5c", stripe: "#ffc629", obstacle: "hydrant" },
    { id: "carroll",    short: "Carroll",   name: "Carroll Creek",          region: "Frederick, MD",  skyTop: "#f9975d", skyBot: "#ffebd2", ground: "#475569", stripe: "#7dd3fc", obstacle: "boat" },
    { id: "wilmington", short: "Wilm. DE",  name: "Wilmington Riverwalk",   region: "Delaware",       skyTop: "#172554", skyBot: "#4c3b73", ground: "#614d42", stripe: "#facc15", obstacle: "piling" },
    { id: "rehoboth",   short: "Rehoboth",  name: "Rehoboth Boardwalk",     region: "Delaware",       skyTop: "#0ea5e9", skyBot: "#fef3c7", ground: "#c79a66", stripe: "#8c5c32", obstacle: "umbrella" },
    { id: "gettysburg", short: "Gettysbg",  name: "Gettysburg Battlefield", region: "Pennsylvania",   skyTop: "#7ab3ef", skyBot: "#fef7d4", ground: "#6c7857", stripe: "#e2e8f0", obstacle: "cannon" },
    { id: "hershey",    short: "Hershey",   name: "Hersheypark",            region: "Pennsylvania",   skyTop: "#a78bfa", skyBot: "#fce7f3", ground: "#5a3a2b", stripe: "#f472b6", obstacle: "kiss" },
  ];

  // One unmistakable, bold comic jump object per scene!
  const OBSTACLE_DIMS = {
    bench:    { w: 72, h: 42, label: "Park Bench" },
    hydrant:  { w: 38, h: 52, label: "Fire Hydrant" },
    boat:     { w: 72, h: 54, label: "Solstice Boat" },
    piling:   { w: 38, h: 52, label: "Pier Piling" },
    umbrella: { w: 62, h: 54, label: "Beach Umbrella" },
    cannon:   { w: 72, h: 46, label: "Cannon" },
    kiss:     { w: 48, h: 54, label: "Hershey's Kiss" },
  };

  const player = { x: 76, y: 0, w: 94, h: 99, vy: 0, onGround: true, squash: 0 };
  let obstacles = [], particles = [], floaters = [], clouds = [];

  const bikeImg = new Image();
  bikeImg.src = "assets/sprites-full/bike.webp";

  function buildProgressUI() {
    if (!progressBarEl) return;
    progressBarEl.innerHTML = LANDMARKS.map((lm, i) => `
      <div class="hop-stop${i === 0 ? " active" : ""}" data-hop-stop="${i}">
        <span class="hop-stop-dot"></span>
        <span class="hop-stop-label">${lm.short}</span>
      </div>
    `).join("");
  }

  function updateProgressUI() {
    if (!progressBarEl) return;
    const rawStage = Math.min(LANDMARKS.length - 1, Math.floor(score / STAGE_SPAN));
    const fillEl = document.getElementById("hop-progress-fill");
    if (fillEl) {
      const pct = Math.min(100, (score / (STAGE_SPAN * (LANDMARKS.length - 1))) * 100);
      fillEl.style.width = `${pct}%`;
    }
    progressBarEl.querySelectorAll("[data-hop-stop]").forEach((el) => {
      const i = Number(el.getAttribute("data-hop-stop"));
      el.classList.toggle("reached", i <= rawStage);
      el.classList.toggle("active", i === landmarkIdx);
    });
  }

  function curLandmark() {
    return LANDMARKS[Math.floor(score / STAGE_SPAN) % LANDMARKS.length];
  }

  function initBg() {
    clouds = [];
    for (let i = 0; i < 6; i++) {
      clouds.push({ x: Math.random() * W, y: 32 + Math.random() * 82, s: 0.72 + Math.random() * 0.55 });
    }
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.round(rect.width);
    H = Math.round(rect.height);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    groundY = H - 56;
    player.x = W < 520 ? 34 : 92;
    player.w = W < 520 ? 84 : 104;
    player.h = W < 520 ? 89 : 110;
    if (player.onGround || player.y > groundY) player.y = groundY;
    if (!clouds.length) initBg();
  }

  function updateHUD() {
    const lm = curLandmark();
    scoreEl.textContent = String(Math.floor(score));
    bestEl.textContent = String(window.ArcadeApp.getBest("hop"));
    if (zoneEl) zoneEl.textContent = lm.name;
    updateProgressUI();
  }

  function resetState() {
    score = 0; distance = 0;
    speed = W < 520 ? 210 : 240;
    spawnTimer = 1.9;
    shakeTime = 0;
    jumpBuffer = 0; coyoteTimer = 0;
    landmarkIdx = 0; prevLandmarkIdx = 0; transitionAlpha = 1;
    bannerText = `NOW RIDING: ${LANDMARKS[0].name.toUpperCase()} (${LANDMARKS[0].region})`;
    bannerTimer = 2.6;
    player.y = groundY; player.vy = 0; player.onGround = true; player.squash = 0;
    obstacles = []; particles = []; floaters = [];
    lastHitReason = "BIKE TRAIL BONK!";
    updateHUD();
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 170;
      particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 50, r: 3 + Math.random() * 4, color, life: 0.4 + Math.random() * 0.2, age: 0 });
    }
  }

  function addFloater(x, y, text, color = "#fff") {
    floaters.push({ x, y, text, color, age: 0, life: 0.9 });
  }

  function requestJump() {
    if (!running || !activeView) return;
    window.SFX.unlock();
    jumpBuffer = 0.16;
    executeJumpIfAllowed();
  }

  function executeJumpIfAllowed() {
    if (jumpBuffer > 0 && (player.onGround || coyoteTimer > 0)) {
      player.vy = -(W < 520 ? 600 : 635);
      player.onGround = false;
      coyoteTimer = 0;
      jumpBuffer = 0;
      player.squash = -0.15;
      window.SFX.jump();
      burst(player.x + player.w * 0.35, groundY, "#ffffff", 6);
    }
  }

  function spawnObstacle() {
    const lm = curLandmark();
    const kind = lm.obstacle;
    const d = OBSTACLE_DIMS[kind];
    obstacles.push({
      kind, w: d.w, h: d.h, label: d.label,
      x: W + 34, y: groundY - d.h,
      reason: `HIT A ${d.label.toUpperCase()} AT ${lm.name.toUpperCase()}!`,
    });
  }

  function getPlayerBox() {
    return {
      x: player.x + 22,
      y: player.y - player.h + 18,
      w: player.w - 44,
      h: player.h - 24,
    };
  }

  function hits(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function endGame() {
    running = false;
    shakeTime = 0.28;
    window.SFX.over();
    const finalScore = Math.floor(score);
    const isBest = window.ArcadeApp.recordBest("hop", finalScore);
    const lm = curLandmark();
    overKickerEl.textContent = isBest ? "NEW PERSONAL BEST!" : lastHitReason;
    finalScoreEl.textContent = String(finalScore);
    finalBestEl.textContent = String(window.ArcadeApp.getBest("hop"));
    overQuoteEl.textContent = `Pedaled all the way to ${lm.name} (${lm.region}) in his ASICS & bicyclist gloves!`;
    overOverlay.hidden = false;
    updateHUD();
  }

  function step(dt) {
    if (!running) { scrollX += 34 * dt; wheelSpin += dt * 3.5; pedalAngle += dt * 3.5; return; }
    // Gentle progressive speed ramp
    const maxSpeed = W < 520 ? 430 : 495;
    speed = Math.min(maxSpeed, speed + dt * 4.2);
    scrollX += speed * dt;
    wheelSpin += (speed / 26) * dt;
    pedalAngle += (speed / 34) * dt;
    // Steady, readable landmark progression (~32–36s early stages!)
    distance += speed * dt * 0.025;
    score = distance;

    if (shakeTime > 0) shakeTime -= dt;
    if (bannerTimer > 0) bannerTimer -= dt;
    if (jumpBuffer > 0) jumpBuffer = Math.max(0, jumpBuffer - dt);
    if (player.onGround) coyoteTimer = 0.09;
    else if (coyoteTimer > 0) coyoteTimer = Math.max(0, coyoteTimer - dt);

    if (transitionAlpha < 1) {
      transitionAlpha = Math.min(1, transitionAlpha + dt * 0.42); // smooth ~2.4s crossfade!
    }

    const newIdx = Math.floor(score / STAGE_SPAN) % LANDMARKS.length;
    if (newIdx !== landmarkIdx) {
      prevLandmarkIdx = landmarkIdx;
      landmarkIdx = newIdx;
      transitionAlpha = 0;
      const lm = LANDMARKS[newIdx];
      bannerText = `NOW APPROACHING: ${lm.name.toUpperCase()} (${lm.region})`;
      bannerTimer = 3.2;
      window.SFX.coin();
      addFloater(W / 2, 102, lm.name.toUpperCase() + "!", "#ffc629");
    }

    executeJumpIfAllowed();

    const gravity = 1580;
    player.vy += gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= groundY) {
      if (!player.onGround) {
        player.squash = 0.14;
        burst(player.x + player.w * 0.45, groundY, "#ffe08a", 4);
      }
      player.y = groundY; player.vy = 0; player.onGround = true;
      executeJumpIfAllowed();
    }
    player.squash *= Math.pow(0.04, dt);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      const baseGap = Math.max(1.18, 2.35 - (speed - 210) * 0.0038);
      spawnTimer = baseGap + Math.random() * 0.65;
    }

    for (const c of clouds) {
      c.x -= speed * 0.07 * dt;
      if (c.x < -120) { c.x = W + 40 + Math.random() * 80; c.y = 28 + Math.random() * 78; }
    }

    const pBox = getPlayerBox();
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= speed * dt;
      if (o.x + o.w < -40) { obstacles.splice(i, 1); continue; }
      const oBox = { x: o.x + 8, y: o.y + 8, w: o.w - 16, h: o.h - 10 };
      if (hits(pBox, oBox)) {
        lastHitReason = o.reason;
        burst(pBox.x + pBox.w / 2, pBox.y + pBox.h / 2, "#ff5c35", 18);
        endGame();
        return;
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i]; pt.age += dt;
      if (pt.age >= pt.life) { particles.splice(i, 1); continue; }
      pt.vy += 460 * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i]; f.age += dt;
      if (f.age >= f.life) { floaters.splice(i, 1); continue; }
      f.y -= 48 * dt;
    }
    updateHUD();
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // Rich, detailed parallax scenery for each of the 7 real Mid-Atlantic landmarks!
  function drawLandmarkLayer(lm, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;

    // Sky gradient
    const g = ctx.createLinearGradient(0, 0, 0, groundY);
    g.addColorStop(0, lm.skyTop); g.addColorStop(1, lm.skyBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, groundY);

    // Sun / moon strictly behind clouds
    const night = lm.id === "wilmington";
    ctx.save();
    ctx.fillStyle = night ? "#fef08a" : "#ffc629";
    ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(W - 76, 56, night ? 19 : 25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    if (night) {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (let i = 0; i < 22; i++) {
        const sx = ((i * 83 - scrollX * 0.03) % W + W) % W;
        ctx.beginPath(); ctx.arc(sx, 14 + (i * 41) % 88, (i % 3 === 0 ? 1.8 : 1.1), 0, Math.PI * 2); ctx.fill();
      }
      // Sparkling Dec 2 Drone Light Show holiday tree!
      const dx = ((W * 0.42 - scrollX * 0.045) % W + W) % W;
      const pts = [
        [0,-6,"#ffc629"],
        [-10,10,"#22c55e"],[10,10,"#22c55e"],
        [-20,24,"#4ade80"],[0,24,"#ef4444"],[20,24,"#4ade80"],
        [-30,38,"#22c55e"],[-10,38,"#38bdf8"],[10,38,"#f472b6"],[30,38,"#22c55e"],
        [-38,52,"#4ade80"],[-14,52,"#ffc629"],[14,52,"#ffc629"],[38,52,"#4ade80"],
        [-5,64,"#b45309"],[5,64,"#b45309"],
      ];
      for (const [ox, oy, c] of pts) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(dx + ox, 36 + oy, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (const c of clouds) {
        ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s);
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.arc(16, -7, 20, 0, Math.PI * 2); ctx.arc(36, -1, 15, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // Subtle distant horizon ridge for depth
    const ridgeOff = -(scrollX * 0.08) % 420;
    ctx.fillStyle = night ? "rgba(30,41,59,0.5)" : lm.id === "hershey" ? "rgba(196,181,253,0.45)" : lm.id === "rehoboth" ? "rgba(14,165,233,0.22)" : "rgba(71,85,105,0.16)";
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = ridgeOff - 420; x < W + 420; x += 210) {
      ctx.quadraticCurveTo(x + 105, groundY - 120, x + 210, groundY - 46);
    }
    ctx.lineTo(W, groundY); ctx.closePath(); ctx.fill();

    // Main iconic landmark parallax layer!
    const tileW = 460;
    const off = -(scrollX * 0.22) % tileW;
    for (let x = off - tileW; x < W + tileW; x += tileW) {
      if (lm.id === "baker") {
        // Culler Lake shimmering water
        ctx.fillStyle = "#38bdf8"; ctx.fillRect(x, groundY - 22, tileW, 22);
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.fillRect(x + 30, groundY - 14, 48, 3); ctx.fillRect(x + 180, groundY - 9, 64, 3); ctx.fillRect(x + 340, groundY - 15, 42, 3);

        // Joseph Dill Baker Memorial Carillon Stone Bell Tower
        ctx.fillStyle = "#d6d3d1"; ctx.strokeStyle = "#44403c"; ctx.lineWidth = 2;
        ctx.fillRect(x + 48, groundY - 148, 42, 148); ctx.strokeRect(x + 48, groundY - 148, 42, 148);
        // Stone blocks texture lines
        ctx.strokeStyle = "rgba(68,64,60,0.35)"; ctx.lineWidth = 1;
        for (let by = groundY - 134; by < groundY - 10; by += 14) { ctx.beginPath(); ctx.moveTo(x + 48, by); ctx.lineTo(x + 90, by); ctx.stroke(); }
        // Stepped stone cornice & copper spire cap
        ctx.fillStyle = "#a8a29e"; ctx.strokeStyle = "#44403c"; ctx.lineWidth = 2;
        ctx.fillRect(x + 42, groundY - 156, 54, 10); ctx.strokeRect(x + 42, groundY - 156, 54, 10);
        ctx.fillStyle = "#0f766e"; ctx.beginPath(); ctx.moveTo(x + 46, groundY - 156); ctx.lineTo(x + 69, groundY - 178); ctx.lineTo(x + 92, groundY - 156); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Arched belfry windows + hanging bronze bell!
        ctx.fillStyle = "#1c1917";
        for (const wx of [61, 77]) { ctx.beginPath(); ctx.arc(x + wx, groundY - 122, 5, Math.PI, 0); ctx.fillRect(x + wx - 5, groundY - 122, 10, 22); ctx.fill(); }
        ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.arc(x + 69, groundY - 114, 4, 0, Math.PI * 2); ctx.fill();

        // Iconic Red Wooden Covered Bridge with white cross-bracing & gable roof!
        ctx.fillStyle = "#78716c"; ctx.fillRect(x + 150, groundY - 26, 20, 26); ctx.fillRect(x + 280, groundY - 26, 20, 26);
        ctx.fillStyle = "#b91c1c"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.2;
        ctx.fillRect(x + 158, groundY - 76, 134, 52); ctx.strokeRect(x + 158, groundY - 76, 134, 52);
        // White board framing & dark arched entry portal
        ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2;
        ctx.strokeRect(x + 166, groundY - 70, 118, 40);
        ctx.fillStyle = "#1e293b"; ctx.fillRect(x + 196, groundY - 54, 58, 30);
        // Gable roof
        ctx.fillStyle = "#57534e"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 144, groundY - 74); ctx.lineTo(x + 225, groundY - 104); ctx.lineTo(x + 306, groundY - 74); ctx.closePath(); ctx.fill(); ctx.stroke();

        // Suspension Swinging Bridge cables + weeping willow tree
        ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
        ctx.fillStyle = "#475569"; ctx.fillRect(x + 332, groundY - 62, 6, 62); ctx.fillRect(x + 412, groundY - 62, 6, 62);
        ctx.beginPath(); ctx.moveTo(x + 335, groundY - 58); ctx.quadraticCurveTo(x + 375, groundY - 26, x + 415, groundY - 58); ctx.stroke();
        ctx.fillStyle = "#16a34a";
        ctx.beginPath(); ctx.arc(x + 432, groundY - 52, 30, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#15803d"; ctx.beginPath(); ctx.arc(x + 416, groundY - 40, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#78350f"; ctx.fillRect(x + 428, groundY - 26, 8, 26);

      } else if (lm.id === "downtown") {
        // Iconic Downtown Frederick "Clustered Spires" rising behind Market Street brick rowhouses!
        const spires = [
          [78,  168, "#1e293b", "#0f766e"],
          [148, 186, "#475569", "#115e59"],
          [224, 152, "#334155", "#334155"],
          [322, 174, "#1f2937", "#065f46"],
          [392, 146, "#475569", "#475569"],
        ];
        for (const [sx, sh, bodyCol, roofCol] of spires) {
          ctx.fillStyle = bodyCol; ctx.fillRect(x + sx - 13, groundY - sh * 0.58, 26, sh * 0.58);
          ctx.fillStyle = roofCol;
          ctx.beginPath(); ctx.moveTo(x + sx - 16, groundY - sh * 0.58); ctx.lineTo(x + sx, groundY - sh); ctx.lineTo(x + sx + 16, groundY - sh * 0.58); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = "#fde047"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x + sx, groundY - sh); ctx.lineTo(x + sx, groundY - sh - 10); ctx.moveTo(x + sx - 4, groundY - sh - 6); ctx.lineTo(x + sx + 4, groundY - sh - 6); ctx.stroke();
        }
        // Detailed brick Market St storefronts with awnings & glowing windows!
        const shops = [
          [10,  76, 86, "#9a3412", "#dc2626"],
          [88,  92, 92, "#b45309", "#16a34a"],
          [182, 82, 84, "#7c2d12", "#2563eb"],
          [268, 96, 88, "#9f1239", "#d97706"],
          [358, 86, 88, "#92400e", "#0d9488"],
        ];
        for (const [bx, bw, bh, brick, awning] of shops) {
          ctx.fillStyle = brick; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
          ctx.fillRect(x + bx, groundY - bh, bw, bh); ctx.strokeRect(x + bx, groundY - bh, bw, bh);
          // Roof cornice
          ctx.fillStyle = "#1c1917"; ctx.fillRect(x + bx - 3, groundY - bh - 5, bw + 6, 7);
          // Lit windows
          ctx.fillStyle = "#fef08a";
          for (let wy = groundY - bh + 14; wy < groundY - 36; wy += 24) {
            for (let wx = bx + 12; wx < bx + bw - 14; wx += 26) {
              ctx.fillRect(x + wx, wy, 13, 15);
            }
          }
          // Striped shop awning
          ctx.fillStyle = awning; ctx.fillRect(x + bx + 4, groundY - 32, bw - 8, 12);
          ctx.fillStyle = "rgba(255,255,255,0.65)";
          for (let ax = bx + 12; ax < bx + bw - 12; ax += 16) ctx.fillRect(x + ax, groundY - 32, 6, 12);
        }
        // Overhead Market St Edison string lights!
        ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x + 12, groundY - 82); ctx.quadraticCurveTo(x + 230, groundY - 62, x + 448, groundY - 80); ctx.stroke();
        ctx.fillStyle = "#fef08a";
        for (let i = 0; i < 11; i++) {
          const lx = x + 36 + i * 38;
          ctx.beginPath(); ctx.arc(lx, groundY - 72 + Math.sin(i * 0.6) * 4, 3, 0, Math.PI * 2); ctx.fill();
        }

      } else if (lm.id === "carroll") {
        // Distant brick creekside buildings
        ctx.fillStyle = "#9a3412"; ctx.fillRect(x + 10, groundY - 110, 88, 78);
        ctx.fillStyle = "#7c2d12"; ctx.fillRect(x + 360, groundY - 100, 90, 68);
        ctx.fillStyle = "#fde68a";
        for (const wx of [24, 48, 72, 376, 404, 428]) ctx.fillRect(x + wx, groundY - 94, 10, 14);
        // Shimmering Carroll Creek canal water
        const cg = ctx.createLinearGradient(0, groundY - 34, 0, groundY);
        cg.addColorStop(0, "#0284c7"); cg.addColorStop(1, "#0369a1");
        ctx.fillStyle = cg; ctx.fillRect(x, groundY - 34, tileW, 34);
        // Stone promenade parapet wall behind water
        ctx.fillStyle = "#94a3b8"; ctx.fillRect(x, groundY - 40, tileW, 7);
        // Arched stone Carroll Creek pedestrian bridge with wrought-iron railings
        ctx.fillStyle = "#b45309"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
        ctx.fillRect(x + 90, groundY - 74, 168, 42); ctx.strokeRect(x + 90, groundY - 74, 168, 42);
        ctx.fillStyle = "#ffd8a8";
        ctx.beginPath(); ctx.arc(x + 174, groundY - 32, 42, Math.PI, 0); ctx.fill(); ctx.stroke();
        // Railing posts
        ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 90, groundY - 84); ctx.lineTo(x + 258, groundY - 84); ctx.stroke();
        for (let px = 98; px <= 250; px += 19) { ctx.beginPath(); ctx.moveTo(x + px, groundY - 84); ctx.lineTo(x + px, groundY - 74); ctx.stroke(); }
        // Lit Sailing Through the Winter Solstice boats + water reflections!
        for (const [bx, s1, s2] of [[304, "#ef4444", "#22c55e"], [388, "#38bdf8", "#facc15"]]) {
          ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
          ctx.fillRect(x + bx, groundY - 38, 56, 12); ctx.strokeRect(x + bx, groundY - 38, 56, 12);
          ctx.fillStyle = s1; ctx.beginPath(); ctx.moveTo(x + bx + 28, groundY - 92); ctx.lineTo(x + bx + 54, groundY - 38); ctx.lineTo(x + bx + 28, groundY - 38); ctx.closePath(); ctx.fill();
          ctx.fillStyle = s2; ctx.beginPath(); ctx.moveTo(x + bx + 24, groundY - 78); ctx.lineTo(x + bx + 2, groundY - 38); ctx.lineTo(x + bx + 24, groundY - 38); ctx.closePath(); ctx.fill();
          // Vertical glowing reflection in water
          ctx.globalAlpha = alpha * 0.42;
          ctx.fillStyle = s1; ctx.fillRect(x + bx + 28, groundY - 26, 20, 22);
          ctx.fillStyle = s2; ctx.fillRect(x + bx + 6, groundY - 26, 18, 22);
          ctx.globalAlpha = alpha;
          // Fairy lights along hull
          ctx.fillStyle = "#fef08a";
          for (const lx of [8, 22, 36, 48]) { ctx.beginPath(); ctx.arc(x + bx + lx, groundY - 33, 2.5, 0, Math.PI * 2); ctx.fill(); }
        }

      } else if (lm.id === "wilmington") {
        // Christina River water
        ctx.fillStyle = "#0e7490"; ctx.fillRect(x, groundY - 32, tileW, 32);
        // Modern Wilmington Riverfront glass skyline
        const towers = [
          [20,  46, 108, "#0f172a"],
          [72,  58, 152, "#1e293b"],
          [138, 44, 124, "#0f172a"],
          [190, 52, 86,  "#1e293b"],
        ];
        for (const [tx, tw, th, col] of towers) {
          ctx.fillStyle = col; ctx.fillRect(x + tx, groundY - th, tw, th - 32);
          ctx.fillStyle = "#38bdf8";
          for (let wy = groundY - th + 12; wy < groundY - 40; wy += 13) {
            ctx.fillRect(x + tx + 6, wy, tw - 12, 4);
          }
          // Subtle red aviation beacon
          ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(x + tx + tw / 2, groundY - th - 3, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        // Iconic Kalmar Nyckel tall ship moored along the Riverwalk!
        ctx.fillStyle = "#78350f"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 266, groundY - 46); ctx.lineTo(x + 412, groundY - 46); ctx.lineTo(x + 392, groundY - 22); ctx.lineTo(x + 286, groundY - 22); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Bowsprit & golden masts + square sails
        ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(x + 412, groundY - 42); ctx.lineTo(x + 448, groundY - 62); ctx.stroke();
        for (const [mx, mh] of [[304, 118], [342, 138], [378, 110]]) {
          ctx.beginPath(); ctx.moveTo(x + mx, groundY - 46); ctx.lineTo(x + mx, groundY - mh); ctx.stroke();
          ctx.fillStyle = "rgba(255,250,235,0.88)";
          ctx.fillRect(x + mx - 14, groundY - mh + 16, 28, 22);
          ctx.fillRect(x + mx - 16, groundY - mh + 44, 32, 20);
        }

      } else if (lm.id === "rehoboth") {
        // Atlantic Ocean with rolling white-capped waves & golden sand!
        ctx.fillStyle = "#0284c7"; ctx.fillRect(x, groundY - 42, tileW, 42);
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        for (const wx of [20, 120, 260, 380]) { ctx.fillRect(x + wx, groundY - 34, 42, 3); }
        ctx.fillStyle = "#fde68a"; ctx.fillRect(x, groundY - 18, tileW, 18);

        // Classic White Rehoboth Bandstand Pavilion!
        ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
        ctx.fillRect(x + 48, groundY - 70, 96, 52); ctx.strokeRect(x + 48, groundY - 70, 96, 52);
        ctx.fillStyle = "#0369a1"; ctx.beginPath(); ctx.moveTo(x + 32, groundY - 68); ctx.lineTo(x + 96, groundY - 108); ctx.lineTo(x + 160, groundY - 68); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Bandstand sign & pillars
        ctx.fillStyle = "#fbbf24"; ctx.fillRect(x + 62, groundY - 62, 68, 15);
        ctx.fillStyle = "#1e293b"; ctx.font = "800 8px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("BANDSTAND", x + 96, groundY - 51);
        ctx.fillStyle = "#e2e8f0";
        for (const px of [58, 82, 110, 134]) ctx.fillRect(x + px, groundY - 44, 5, 26);

        // Striped umbrellas along the sand
        for (const [ux, col] of [[218, "#ef4444"], [286, "#06b6d4"]]) {
          ctx.strokeStyle = "#78350f"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + ux, groundY - 50); ctx.lineTo(x + ux, groundY - 14); ctx.stroke();
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + ux, groundY - 50, 26, Math.PI, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(x + ux, groundY - 76); ctx.lineTo(x + ux - 10, groundY - 50); ctx.lineTo(x + ux + 10, groundY - 50); ctx.closePath(); ctx.fill();
        }
        // Distant Funland-style Ferris Wheel!
        ctx.strokeStyle = "#f43f5e"; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(x + 382, groundY - 78, 52, 0, Math.PI * 2); ctx.stroke();
        for (let a = 0; a < 10; a++) {
          const ang = a * (Math.PI / 5) + scrollX * 0.006;
          ctx.beginPath(); ctx.moveTo(x + 382, groundY - 78); ctx.lineTo(x + 382 + Math.cos(ang)*52, groundY - 78 + Math.sin(ang)*52); ctx.stroke();
        }

      } else if (lm.id === "gettysburg") {
        // Golden-hour rolling meadows
        ctx.fillStyle = "#94a978"; ctx.beginPath(); ctx.ellipse(x + 120, groundY, 210, 56, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#a3b18a"; ctx.beginPath(); ctx.ellipse(x + 350, groundY, 180, 46, 0, Math.PI, 0); ctx.fill();

        // Iconic State of Pennsylvania Monument (rotunda + classical arches + dome + golden Victory statue!)
        ctx.fillStyle = "#e2e8f0"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
        ctx.fillRect(x + 148, groundY - 88, 96, 88); ctx.strokeRect(x + 148, groundY - 88, 96, 88);
        // Upper colonnade drum
        ctx.fillRect(x + 162, groundY - 108, 68, 20); ctx.strokeRect(x + 162, groundY - 108, 68, 20);
        // Dome + golden statue
        ctx.fillStyle = "#94a3b8"; ctx.beginPath(); ctx.arc(x + 196, groundY - 108, 34, Math.PI, 0); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#eab308"; ctx.fillRect(x + 192, groundY - 162, 8, 20);
        ctx.beginPath(); ctx.arc(x + 196, groundY - 165, 5, 0, Math.PI * 2); ctx.fill();
        // Classical arches
        ctx.fillStyle = "#334155";
        for (const ax of [166, 196, 226]) { ctx.beginPath(); ctx.arc(x + ax, groundY - 46, 10, Math.PI, 0); ctx.fillRect(x + ax - 10, groundY - 46, 20, 46); ctx.fill(); }

        // Iconic wooden split-rail battlefield fence + distant observation tower
        ctx.strokeStyle = "#78350f"; ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let fx = 282; fx < 432; fx += 44) {
          ctx.moveTo(x + fx, groundY - 26); ctx.lineTo(x + fx + 44, groundY - 26);
          ctx.moveTo(x + fx, groundY - 13); ctx.lineTo(x + fx + 44, groundY - 13);
          ctx.moveTo(x + fx, groundY - 30); ctx.lineTo(x + fx, groundY);
        }
        ctx.stroke();
        ctx.fillStyle = "#334155"; ctx.fillRect(x + 48, groundY - 118, 12, 118);
        ctx.fillStyle = "#64748b"; ctx.fillRect(x + 42, groundY - 126, 24, 10);

      } else {
        // Hersheypark: White sooperdooperLooper loop + Chocolate Candymonium hills + 250-ft Kissing Tower + Giant Wheel!
        // White vertical coaster loop with truss supports
        ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 44, groundY); ctx.lineTo(x + 88, groundY - 112); ctx.lineTo(x + 132, groundY); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(x + 88, groundY - 68, 48, 0, Math.PI * 2); ctx.stroke();

        // Chocolate-brown Candymonium camelback coaster hill!
        ctx.strokeStyle = "#5c2f14"; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(x + 128, groundY); ctx.quadraticCurveTo(x + 210, groundY - 140, x + 292, groundY); ctx.stroke();
        ctx.strokeStyle = "#a16207"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x + 128, groundY - 3); ctx.quadraticCurveTo(x + 210, groundY - 143, x + 292, groundY - 3); ctx.stroke();

        // Iconic 250-ft Kissing Tower with observation cabin ring!
        ctx.fillStyle = "#e2e8f0"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
        ctx.fillRect(x + 256, groundY - 154, 20, 154); ctx.strokeRect(x + 256, groundY - 154, 20, 154);
        ctx.fillStyle = "#ec4899"; rr(x + 236, groundY - 126, 60, 22, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fef08a";
        for (let wx = 244; wx <= 284; wx += 12) ctx.fillRect(x + wx, groundY - 120, 7, 9);
        ctx.fillStyle = "#7c3aed"; ctx.beginPath(); ctx.moveTo(x + 242, groundY - 154); ctx.lineTo(x + 266, groundY - 172); ctx.lineTo(x + 290, groundY - 154); ctx.closePath(); ctx.fill();

        // Giant Ferris Wheel with glowing pink/gold gondolas
        ctx.strokeStyle = "#db2777"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x + 382, groundY - 76, 54, 0, Math.PI * 2); ctx.stroke();
        for (let a = 0; a < 10; a++) {
          const ang = a * (Math.PI / 5) + scrollX * 0.008;
          const gx = x + 382 + Math.cos(ang) * 54, gy = groundY - 76 + Math.sin(ang) * 54;
          ctx.beginPath(); ctx.moveTo(x + 382, groundY - 76); ctx.lineTo(gx, gy); ctx.stroke();
          ctx.fillStyle = a % 2 === 0 ? "#fde047" : "#38bdf8"; ctx.beginPath(); ctx.arc(gx, gy, 4.5, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawGround(lm) {
    ctx.fillStyle = lm.ground; ctx.fillRect(0, groundY, W, H - groundY);
    ctx.fillStyle = lm.stripe; ctx.fillRect(0, groundY, W, 6);
    ctx.fillStyle = "#14121d"; ctx.fillRect(0, groundY - 2, W, 3);
    const off = -(scrollX % 76);
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    for (let x = off; x < W; x += 76) { rr(x, groundY + 25, 38, 5, 3); ctx.fill(); }
  }

  // 1 unmistakable, oversized bold comic obstacle per landmark!
  function drawObstacle(o) {
    ctx.save(); ctx.translate(o.x, o.y); ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.8;
    // Crisp contact shadow on ground
    ctx.fillStyle = "rgba(20,18,29,0.22)";
    ctx.beginPath(); ctx.ellipse(o.w / 2, o.h + 2, o.w * 0.48, 5, 0, 0, Math.PI * 2); ctx.fill();

    if (o.kind === "bench") {
      // Classic wooden park bench with dark iron frame
      ctx.fillStyle = "#1e293b"; ctx.fillRect(8, 22, 7, 20); ctx.fillRect(57, 22, 7, 20);
      ctx.fillStyle = "#b45309";
      rr(2, 20, 68, 9, 3); ctx.fill(); ctx.stroke();
      rr(4, 2, 64, 12, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d97706"; ctx.fillRect(8, 5, 56, 3);
    } else if (o.kind === "hydrant") {
      // Bold red Downtown Fire Hydrant
      ctx.fillStyle = "#dc2626";
      rr(8, 12, 22, 36, 4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(19, 12, 11, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(2, 22, 8, 9); ctx.strokeRect(2, 22, 8, 9);
      ctx.fillRect(28, 22, 8, 9); ctx.strokeRect(28, 22, 8, 9);
      ctx.fillRect(15, 0, 8, 6); ctx.strokeRect(15, 0, 8, 6);
      ctx.fillStyle = "#991b1b"; ctx.fillRect(4, 44, 30, 8); ctx.strokeRect(4, 44, 30, 8);
    } else if (o.kind === "boat") {
      // Glowing Solstice Sailboat
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(2, 36); ctx.lineTo(70, 36); ctx.lineTo(58, 52); ctx.lineTo(14, 52); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ef4444";
      ctx.beginPath(); ctx.moveTo(36, 2); ctx.lineTo(62, 34); ctx.lineTo(36, 34); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#22c55e";
      ctx.beginPath(); ctx.moveTo(32, 12); ctx.lineTo(10, 34); ctx.lineTo(32, 34); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fde047";
      for (const lx of [20, 36, 52]) { ctx.beginPath(); ctx.arc(lx, 44, 3.2, 0, Math.PI * 2); ctx.fill(); }
    } else if (o.kind === "piling") {
      // Weathered wooden pier piling wrapped in nautical rope
      ctx.fillStyle = "#78350f"; rr(4, 4, 30, 48, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d97706"; ctx.fillRect(4, 4, 30, 8); ctx.strokeRect(4, 4, 30, 8);
      ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(3, 20); ctx.lineTo(35, 24); ctx.moveTo(3, 28); ctx.lineTo(35, 32); ctx.stroke();
    } else if (o.kind === "umbrella") {
      // Classic red-and-white striped Beach Umbrella
      ctx.strokeStyle = "#78350f"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(31, 24); ctx.lineTo(31, 54); ctx.stroke();
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.6;
      ctx.fillStyle = "#ef4444";
      ctx.beginPath(); ctx.arc(31, 26, 28, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(31, -2); ctx.lineTo(19, 26); ctx.lineTo(43, 26); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (o.kind === "cannon") {
      // Gettysburg Civil War Cannon
      ctx.fillStyle = "#334155";
      ctx.beginPath(); ctx.moveTo(6, 12); ctx.lineTo(66, 8); ctx.lineTo(66, 26); ctx.lineTo(6, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#78350f";
      ctx.beginPath(); ctx.arc(30, 29, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#451a03"; ctx.lineWidth = 2.5;
      for (let a = 0; a < 4; a++) {
        const ang = a * (Math.PI / 4);
        ctx.beginPath(); ctx.moveTo(30 + Math.cos(ang)*16, 29 + Math.sin(ang)*16); ctx.lineTo(30 - Math.cos(ang)*16, 29 - Math.sin(ang)*16); ctx.stroke();
      }
      ctx.fillStyle = "#cbd5e1"; ctx.beginPath(); ctx.arc(30, 29, 4.5, 0, Math.PI * 2); ctx.fill();
    } else {
      // Giant sparkling silver Hershey's Kiss with white plume!
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(24, 12); ctx.quadraticCurveTo(42, 0, 46, 8); ctx.lineTo(28, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
      const fg = ctx.createLinearGradient(0, 12, 48, 52);
      fg.addColorStop(0, "#f1f5f9"); fg.addColorStop(0.5, "#cbd5e1"); fg.addColorStop(1, "#64748b");
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(24, 10); ctx.lineTo(46, 52); ctx.lineTo(2, 52); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.beginPath(); ctx.moveTo(22, 16); ctx.lineTo(14, 48); ctx.lineTo(22, 48); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayer(nowSec) {
    const pedalBob = running && player.onGround ? Math.sin(pedalAngle * 2) * 3.5 : 0;
    const tilt = !player.onGround ? Math.max(-0.24, Math.min(0.20, player.vy * 0.00038)) : Math.sin(pedalAngle) * 0.03;

    const hr = Math.max(0.25, 1 - (groundY - player.y) / 180);
    ctx.save();
    ctx.fillStyle = "rgba(20,18,29,0.24)";
    ctx.beginPath();
    ctx.ellipse(player.x + player.w * 0.48, groundY + 3, player.w * 0.42 * hr, 6.5 * hr, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.restore();

    ctx.save();
    ctx.translate(player.x + player.w / 2, player.y - player.h / 2 + pedalBob);
    ctx.rotate(tilt);
    ctx.scale(1 + player.squash, 1 - player.squash);

    // Spinning wheel spoke arcs
    if (running) {
      ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 2.8;
      for (const wx of [-player.w * 0.30, player.w * 0.28]) {
        const wy = player.h * 0.27;
        for (let k = 0; k < 2; k++) {
          ctx.beginPath(); ctx.arc(wx, wy, player.w * 0.145, wheelSpin + k * Math.PI, wheelSpin + k * Math.PI + 1.0); ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (bikeImg.complete && bikeImg.naturalWidth > 0) {
      ctx.drawImage(bikeImg, -player.w / 2, -player.h / 2, player.w, player.h);
    }

    // Active rotating crankset & pedals
    const crankX = -player.w * 0.04, crankY = player.h * 0.27, rad = player.w * 0.095;
    const px1 = crankX + Math.cos(pedalAngle) * rad, py1 = crankY + Math.sin(pedalAngle) * rad;
    const px2 = crankX - Math.cos(pedalAngle) * rad, py2 = crankY - Math.sin(pedalAngle) * rad;
    ctx.save();
    ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(px2, py2); ctx.lineTo(px1, py1); ctx.stroke();
    ctx.fillStyle = "#14121d"; ctx.fillRect(px1 - 5, py1 - 2, 10, 4);
    ctx.fillStyle = "#64748b"; ctx.fillRect(px2 - 4, py2 - 2, 8, 4);
    ctx.restore();

    ctx.restore();
  }

  function render(nowMs) {
    const lm = curLandmark();
    ctx.save();
    if (shakeTime > 0) {
      const m = shakeTime * 16;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    // Smooth crossfade between previous & current landmark!
    if (transitionAlpha < 1 && prevLandmarkIdx !== landmarkIdx) {
      drawLandmarkLayer(LANDMARKS[prevLandmarkIdx], 1);
      drawLandmarkLayer(lm, transitionAlpha);
    } else {
      drawLandmarkLayer(lm, 1);
    }
    drawGround(lm);
    for (const o of obstacles) drawObstacle(o);
    drawPlayer(nowMs * 0.001);

    for (const pt of particles) {
      ctx.save(); ctx.globalAlpha = 1 - pt.age / pt.life;
      ctx.fillStyle = pt.color; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    for (const f of floaters) {
      ctx.save(); ctx.globalAlpha = 1 - f.age / f.life;
      ctx.font = "800 13px 'Bungee', sans-serif"; ctx.textAlign = "center";
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 4; ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); ctx.restore();
    }
    if (bannerTimer > 0 && running) {
      ctx.save(); ctx.globalAlpha = Math.min(1, bannerTimer * 1.4);
      ctx.fillStyle = "#14121d"; rr(W / 2 - 165, 12, 330, 26, 13); ctx.fill();
      ctx.fillStyle = "#ffc629"; ctx.font = "800 10.5px 'DM Sans', sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(bannerText, W / 2, 25); ctx.restore();
    }
    ctx.restore();
  }

  function loop(nowMs) {
    if (!activeView) return;
    if (!lastTime) lastTime = nowMs;
    const dt = Math.min(0.05, (nowMs - lastTime) * 0.001);
    lastTime = nowMs;
    step(dt); render(nowMs);
    rafId = requestAnimationFrame(loop);
  }

  function startRun() {
    window.SFX.unlock(); window.SFX.tap();
    resetState();
    startOverlay.hidden = true; overOverlay.hidden = true;
    running = true;
  }

  document.getElementById("btn-hop-start").addEventListener("click", startRun);
  document.getElementById("btn-hop-retry").addEventListener("click", startRun);
  document.getElementById("btn-hop-share").addEventListener("click", () => {
    window.ArcadeApp.shareText(`Bike Trail Link Hop: ${Math.floor(score)} pts (reached ${curLandmark().name}!) 🚲🧤`);
  });

  btnJump.addEventListener("pointerdown", (e) => { e.preventDefault(); requestJump(); });
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".stage-overlay")) return;
    e.preventDefault(); requestJump();
  });

  window.addEventListener("keydown", (e) => {
    if (!activeView || e.repeat) return;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      if (!running && (!startOverlay.hidden || !overOverlay.hidden)) startRun();
      else requestJump();
    }
  });
  window.addEventListener("resize", () => { if (activeView) resize(); });

  buildProgressUI();

  window.HopGame = {
    enter() {
      activeView = true; running = false;
      startOverlay.hidden = false; overOverlay.hidden = true;
      resize(); resetState();
      lastTime = 0; if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave() {
      activeView = false; running = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    },
    previewLandmark(idx) {
      const i = Math.max(0, Math.min(LANDMARKS.length - 1, idx));
      score = i * STAGE_SPAN + 10;
      distance = score;
      landmarkIdx = i; prevLandmarkIdx = i; transitionAlpha = 1;
      obstacles = [];
      spawnObstacle();
      if (obstacles[0]) obstacles[0].x = Math.round(W * 0.62);
      updateHUD();
    },
  };
})();

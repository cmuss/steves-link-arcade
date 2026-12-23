/* Game 01: Link Hop v9 — Clickable landmark progress bar (no score impact), authentic surfaces (brick, boardwalk, dirt trail, sidewalk), full Rehoboth icons (Thrasher's, Kohr Bros, Grotto Pizza, Dolle's) & Gettysburg split-rail fence! */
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
  let stageProgress = 0; // Decoupled from score so tapping a landmark to jump there NEVER changes score!
  let groundY = 300, scrollX = 0;
  let spawnTimer = 1.8;
  let shakeTime = 0;
  let lastHitReason = "BIKE TRAIL BONK!";
  let landmarkIdx = 0;
  let prevLandmarkIdx = 0;
  let transitionAlpha = 1;
  let bannerText = "", bannerTimer = 0;
  let wheelSpin = 0;
  let pedalAngle = 0;
  let jumpBuffer = 0;
  let coyoteTimer = 0;

  const STAGE_SPAN = 185;
  const LANDMARKS = [
    { id: "baker",      short: "Baker Park", name: "Baker Park",             region: "Frederick, MD",  skyTop: "#7cc2f5", skyBot: "#eaf4fb", ground: "#6d7463", stripe: "#e2e8f0", surface: "path",      obstacle: "bench" },
    { id: "downtown",   short: "Downtown",   name: "Downtown Frederick",     region: "Market St, MD",  skyTop: "#64b5f6", skyBot: "#e0f2fe", ground: "#52525b", stripe: "#fde047", surface: "road",      obstacle: "hydrant" },
    { id: "carroll",    short: "Carroll",    name: "Carroll Creek",          region: "Frederick, MD",  skyTop: "#7b8eb8", skyBot: "#f6c9b8", ground: "#9a3b2c", stripe: "#d6b8a8", surface: "brick",     obstacle: "boat" },
    { id: "wilmington", short: "Wilm. DE",   name: "Wilmington Riverwalk",   region: "Delaware",       skyTop: "#4f9ad6", skyBot: "#d9eefc", ground: "#a38c73", stripe: "#e7e5e4", surface: "boardwalk", obstacle: "piling" },
    { id: "rehoboth",   short: "Rehoboth",   name: "Rehoboth Boardwalk",     region: "Delaware",       skyTop: "#38bdf8", skyBot: "#bae6fd", ground: "#bfa07d", stripe: "#e5d3b3", surface: "boardwalk", obstacle: "umbrella" },
    { id: "gettysburg", short: "Gettysburg", name: "Gettysburg Battlefield", region: "Pennsylvania",   skyTop: "#2563eb", skyBot: "#cfe7fb", ground: "#8c6239", stripe: "#65a30d", surface: "dirt",      obstacle: "cannon" },
    { id: "hershey",    short: "Hershey",    name: "Hersheypark",            region: "Pennsylvania",   skyTop: "#60a5fa", skyBot: "#e0f2fe", ground: "#cbd5e1", stripe: "#94a3b8", surface: "sidewalk",  obstacle: "kiss" },
  ];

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

  function jumpToLandmark(idx) {
    const i = Math.max(0, Math.min(LANDMARKS.length - 1, idx));
    if (i === landmarkIdx && transitionAlpha >= 1) return;
    prevLandmarkIdx = landmarkIdx;
    landmarkIdx = i;
    stageProgress = i * STAGE_SPAN + 1; // Moves progress bar & scenery ONLY — score untouched!
    transitionAlpha = 0;
    const lm = LANDMARKS[i];
    bannerText = `JUMPED TO: ${lm.name.toUpperCase()} (${lm.region})`;
    bannerTimer = 2.6;
    window.SFX.unlock();
    window.SFX.tap();
    // Clear far incoming obstacles cleanly so landing in a new scene feels fair
    obstacles = obstacles.filter((o) => o.x < W * 0.45);
    spawnTimer = Math.max(spawnTimer, 1.0);
    updateHUD();
  }

  function buildProgressUI() {
    if (!progressBarEl) return;
    progressBarEl.innerHTML = LANDMARKS.map((lm, i) => `
      <button type="button" class="hop-stop${i === 0 ? " active" : ""}" data-hop-stop="${i}" title="Jump to ${lm.name}">
        <span class="hop-stop-dot"></span>
        <span class="hop-stop-label">${lm.short}</span>
      </button>
    `).join("");
    progressBarEl.querySelectorAll("[data-hop-stop]").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
      });
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        jumpToLandmark(Number(btn.getAttribute("data-hop-stop")));
      });
    });
  }

  function updateProgressUI() {
    if (!progressBarEl) return;
    const rawStage = Math.min(LANDMARKS.length - 1, Math.floor(stageProgress / STAGE_SPAN));
    const fillEl = document.getElementById("hop-progress-fill");
    if (fillEl) {
      const pct = Math.min(100, (stageProgress / (STAGE_SPAN * (LANDMARKS.length - 1))) * 100);
      fillEl.style.width = `${pct}%`;
    }
    progressBarEl.querySelectorAll("[data-hop-stop]").forEach((el) => {
      const i = Number(el.getAttribute("data-hop-stop"));
      el.classList.toggle("reached", i <= rawStage);
      el.classList.toggle("active", i === landmarkIdx);
    });
  }

  function curLandmark() {
    return LANDMARKS[landmarkIdx] || LANDMARKS[0];
  }

  function initBg() {
    clouds = [];
    for (let i = 0; i < 6; i++) {
      clouds.push({ x: Math.random() * W, y: 30 + Math.random() * 76, s: 0.72 + Math.random() * 0.55 });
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
    score = 0; distance = 0; stageProgress = 0;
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
    return { x: player.x + 22, y: player.y - player.h + 18, w: player.w - 44, h: player.h - 24 };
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
    const maxSpeed = W < 520 ? 430 : 495;
    speed = Math.min(maxSpeed, speed + dt * 4.2);
    scrollX += speed * dt;
    wheelSpin += (speed / 26) * dt;
    pedalAngle += (speed / 34) * dt;

    const deltaDist = speed * dt * 0.025;
    distance += deltaDist;
    score = distance;
    stageProgress += deltaDist;

    if (shakeTime > 0) shakeTime -= dt;
    if (bannerTimer > 0) bannerTimer -= dt;
    if (jumpBuffer > 0) jumpBuffer = Math.max(0, jumpBuffer - dt);
    if (player.onGround) coyoteTimer = 0.09;
    else if (coyoteTimer > 0) coyoteTimer = Math.max(0, coyoteTimer - dt);

    if (transitionAlpha < 1) transitionAlpha = Math.min(1, transitionAlpha + dt * 0.42);

    const newIdx = Math.floor(stageProgress / STAGE_SPAN) % LANDMARKS.length;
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
    player.vy += 1580 * dt;
    player.y += player.vy * dt;
    if (player.y >= groundY) {
      if (!player.onGround) { player.squash = 0.14; burst(player.x + player.w * 0.45, groundY, "#ffe08a", 4); }
      player.y = groundY; player.vy = 0; player.onGround = true;
      executeJumpIfAllowed();
    }
    player.squash *= Math.pow(0.04, dt);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      spawnTimer = Math.max(1.18, 2.35 - (speed - 210) * 0.0038) + Math.random() * 0.65;
    }

    for (const c of clouds) {
      c.x -= speed * 0.07 * dt;
      if (c.x < -120) { c.x = W + 40 + Math.random() * 80; c.y = 26 + Math.random() * 72; }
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

  function drawFallTree(tx, ty, size, cols) {
    ctx.fillStyle = "#5c3d28"; ctx.fillRect(tx - 4, ty - size * 0.65, 8, size * 0.65);
    cols.forEach(([ox, oy, r, col]) => {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(tx + ox, ty - size * 0.6 + oy, r, 0, Math.PI * 2); ctx.fill();
    });
  }

  function drawLandmarkLayer(lm, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;

    const g = ctx.createLinearGradient(0, 0, 0, groundY);
    g.addColorStop(0, lm.skyTop); g.addColorStop(1, lm.skyBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, groundY);

    ctx.save();
    ctx.fillStyle = lm.id === "carroll" ? "#fed7aa" : "#fde047";
    ctx.strokeStyle = "rgba(20,18,29,0.5)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W - 76, 54, lm.id === "carroll" ? 20 : 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    for (const c of clouds) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s);
      ctx.fillStyle = lm.id === "carroll" ? "rgba(255,220,210,0.55)" : "rgba(255,255,255,0.88)";
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.arc(16, -7, 20, 0, Math.PI * 2); ctx.arc(36, -1, 15, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Rehoboth uses a wider 680px boardwalk strip featuring ALL 4 icons: Thrasher's, Kohr Bros, Grotto Pizza & Dolle's!
    const tileW = lm.id === "rehoboth" ? 680 : 480;
    const off = -(scrollX * 0.22) % tileW;
    for (let x = off - tileW; x < W + tileW; x += tileW) {
      if (lm.id === "baker") {
        ctx.fillStyle = "#65a30d"; ctx.fillRect(x, groundY - 38, tileW, 14);
        const wg = ctx.createLinearGradient(0, groundY - 26, 0, groundY);
        wg.addColorStop(0, "#7ab3d4"); wg.addColorStop(1, "#3f6212");
        ctx.fillStyle = wg; ctx.fillRect(x, groundY - 26, tileW, 26);
        ctx.fillStyle = "#475569";
        ctx.fillRect(x + 286, groundY - 82, 16, 44);
        ctx.beginPath(); ctx.moveTo(x + 284, groundY - 82); ctx.lineTo(x + 294, groundY - 146); ctx.lineTo(x + 304, groundY - 82); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(51,65,85,0.45)";
        ctx.beginPath(); ctx.moveTo(x + 289, groundY - 24); ctx.lineTo(x + 294, groundY - 2); ctx.lineTo(x + 299, groundY - 24); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#d6d3d1"; ctx.strokeStyle = "#57534e"; ctx.lineWidth = 1.6;
        ctx.fillRect(x + 230, groundY - 40, 88, 14); ctx.strokeRect(x + 230, groundY - 40, 88, 14);
        ctx.fillStyle = "#bae6fd"; ctx.beginPath(); ctx.arc(x + 274, groundY - 26, 16, Math.PI, 0); ctx.fill();
        drawFallTree(x + 56, groundY - 30, 82, [[0,-20,28,"#4d7c0f"],[-22,-6,24,"#65a30d"],[22,-10,22,"#15803d"],[-6,-38,20,"#84cc16"]]);
        drawFallTree(x + 158, groundY - 28, 86, [[0,-16,28,"#ea580c"],[-20,0,22,"#d97706"],[20,-4,24,"#f59e0b"],[0,-38,20,"#c2410c"]]);
        drawFallTree(x + 392, groundY - 28, 80, [[0,-16,28,"#eab308"],[-22,-2,22,"#facc15"],[22,-6,24,"#65a30d"],[4,-36,20,"#dc2626"]]);
        ctx.globalAlpha = alpha * 0.32;
        ctx.fillStyle = "#f59e0b"; ctx.fillRect(x + 132, groundY - 22, 52, 18);
        ctx.fillStyle = "#eab308"; ctx.fillRect(x + 368, groundY - 22, 48, 18);
        ctx.globalAlpha = alpha;

      } else if (lm.id === "downtown") {
        ctx.fillStyle = "#d6d0c4"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 28, groundY - 148, 82, 148); ctx.strokeRect(x + 28, groundY - 148, 82, 148);
        ctx.fillStyle = "#e7e5e4"; ctx.fillRect(x + 22, groundY - 156, 94, 10); ctx.strokeRect(x + 22, groundY - 156, 94, 10);
        ctx.fillStyle = "#334155";
        for (const wy of [groundY - 128, groundY - 82]) for (const wx of [42, 74]) ctx.fillRect(x + wx, wy, 16, 28);
        ctx.fillStyle = "#9f2a2b"; ctx.fillRect(x + 110, groundY - 166, 96, 166); ctx.strokeRect(x + 110, groundY - 166, 96, 166);
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + 122, groundY - 48, 72, 48); ctx.strokeRect(x + 122, groundY - 48, 72, 48);
        ctx.fillStyle = "#cbd5e1"; ctx.fillRect(x + 130, groundY - 40, 24, 34); ctx.fillRect(x + 162, groundY - 40, 24, 34);
        for (const wy of [groundY - 142, groundY - 98]) {
          for (const wx of [122, 154, 180]) {
            ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + wx - 2, wy - 5, 20, 6);
            ctx.fillStyle = "#475569"; ctx.fillRect(x + wx, wy, 16, 26);
          }
        }
        ctx.fillStyle = "#0ea5e9"; ctx.fillRect(x + 206, groundY - 166, 164, 166); ctx.strokeRect(x + 206, groundY - 166, 164, 166);
        ctx.fillStyle = "#e7d3a3"; ctx.fillRect(x + 104, groundY - 178, 272, 13); ctx.strokeRect(x + 104, groundY - 178, 272, 13);
        ctx.strokeStyle = "#fef3c7"; ctx.lineWidth = 2;
        for (const wy of [groundY - 142, groundY - 98, groundY - 48]) {
          for (const wx of [224, 294, 336]) {
            ctx.fillStyle = "#64748b"; ctx.fillRect(x + wx, wy, 16, 28); ctx.strokeRect(x + wx, wy, 16, 28);
          }
        }
        ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 264, groundY - 20); ctx.lineTo(x + 256, groundY - 96); ctx.moveTo(x + 264, groundY - 20); ctx.lineTo(x + 282, groundY - 90); ctx.stroke();
        ctx.fillStyle = "#facc15";
        for (const [fx, fy, r] of [[248, -110, 9], [282, -104, 8], [238, -62, 7], [312, -82, 8]]) {
          ctx.beginPath(); ctx.arc(x + fx, groundY + fy, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = "#ec4899"; ctx.beginPath(); ctx.arc(x + 264, groundY - 118, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        for (const [bx, by] of [[216, -124], [322, -138], [352, -70], [268, -60]]) {
          ctx.beginPath(); ctx.ellipse(x + bx, groundY + by, 8, 4.5, -0.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = "#c2410c"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 370, groundY - 82, 90, 82); ctx.strokeRect(x + 370, groundY - 82, 90, 82);
        ctx.fillStyle = "#475569"; ctx.fillRect(x + 366, groundY - 96, 98, 15);
        ctx.strokeStyle = "#44403c"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 48, groundY); ctx.lineTo(x + 48, groundY - 68); ctx.moveTo(x + 48, groundY - 46); ctx.lineTo(x + 32, groundY - 68); ctx.moveTo(x + 48, groundY - 52); ctx.lineTo(x + 66, groundY - 72); ctx.stroke();

      } else if (lm.id === "carroll") {
        ctx.fillStyle = "#9a3412"; ctx.fillRect(x + 18, groundY - 102, 74, 62);
        ctx.fillStyle = "#166534"; ctx.fillRect(x + 18, groundY - 114, 74, 14);
        ctx.fillStyle = "#b45309"; ctx.fillRect(x + 356, groundY - 134, 82, 94);
        ctx.fillStyle = "#fde68a";
        for (const wx of [370, 394, 416]) for (const wy of [groundY - 118, groundY - 92]) ctx.fillRect(x + wx, wy, 10, 14);
        ctx.fillStyle = "#15803d"; ctx.beginPath(); ctx.arc(x + 130, groundY - 78, 34, 0, Math.PI * 2); ctx.fill();
        const cg = ctx.createLinearGradient(0, groundY - 42, 0, groundY);
        cg.addColorStop(0, "#64748b"); cg.addColorStop(1, "#334155");
        ctx.fillStyle = cg; ctx.fillRect(x, groundY - 42, tileW, 42);
        ctx.fillStyle = "#a8a29e"; ctx.strokeStyle = "#44403c"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 150, groundY - 42); ctx.quadraticCurveTo(x + 236, groundY - 104, x + 322, groundY - 42); ctx.lineTo(x + 322, groundY - 38); ctx.lineTo(x + 150, groundY - 38); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#7b8eb8";
        ctx.beginPath(); ctx.arc(x + 200, groundY - 40, 26, Math.PI, 0); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 272, groundY - 40, 26, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.arc(x + 236, groundY - 68, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(x + 236, groundY - 68, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#e2e8f0"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x + 408, groundY - 32, 46, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath(); ctx.ellipse(x + 408, groundY - 18, 60, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 2.5;
        for (let wx = 368; wx <= 448; wx += 10) { ctx.beginPath(); ctx.moveTo(x + wx, groundY - 26); ctx.lineTo(x + wx - 4, groundY - 8); ctx.stroke(); }
        for (const lx of [84, 344]) {
          ctx.fillStyle = "#1e293b"; ctx.fillRect(x + lx - 3, groundY - 122, 6, 84);
          ctx.fillStyle = "#a855f7"; ctx.fillRect(x + lx - 14, groundY - 98, 10, 22);
          ctx.fillStyle = "#facc15"; ctx.fillRect(x + lx + 4, groundY - 98, 10, 22);
          ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(x + lx, groundY - 126, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(253,224,71,0.32)"; ctx.fillRect(x + lx - 5, groundY - 38, 10, 32);
        }

      } else if (lm.id === "wilmington") {
        ctx.fillStyle = "#7ea6c4"; ctx.fillRect(x, groundY - 52, tileW, 30);
        ctx.fillStyle = "rgba(255,255,255,0.38)";
        for (const wx of [40, 180, 330]) ctx.fillRect(x + wx, groundY - 40, 62, 2.5);
        ctx.fillStyle = "#64748b"; ctx.fillRect(x + 216, groundY - 94, 48, 42);
        ctx.fillStyle = "#475569"; ctx.fillRect(x + 276, groundY - 112, 64, 60);
        ctx.fillStyle = "#94a3b8"; ctx.fillRect(x + 280, groundY - 106, 56, 46);
        ctx.fillStyle = "#64748b";
        ctx.beginPath(); ctx.moveTo(x + 356, groundY - 52); ctx.lineTo(x + 356, groundY - 122); ctx.lineTo(x + 382, groundY - 134); ctx.lineTo(x + 408, groundY - 122); ctx.lineTo(x + 408, groundY - 52); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#bae6fd";
        for (let wy = groundY - 114; wy < groundY - 62; wy += 12) ctx.fillRect(x + 362, wy, 40, 4);
        ctx.fillStyle = "#4d7c0f"; ctx.beginPath(); ctx.arc(x + 56, groundY - 78, 48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#65a30d"; ctx.beginPath(); ctx.arc(x + 98, groundY - 62, 38, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(14,165,233,0.18)"; ctx.fillRect(x, groundY - 26, tileW, 26);
        ctx.strokeStyle = "#0891b2"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, groundY - 26); ctx.lineTo(x + tileW, groundY - 26); ctx.stroke();
        ctx.lineWidth = 2;
        for (let rx = 0; rx < tileW; rx += 38) { ctx.beginPath(); ctx.moveTo(x + rx, groundY - 26); ctx.lineTo(x + rx, groundY); ctx.stroke(); }
        ctx.fillStyle = "#18181b"; ctx.fillRect(x + 158, groundY - 148, 6, 128);
        ctx.fillStyle = "#1e3a8a"; ctx.fillRect(x + 140, groundY - 116, 16, 38);
        ctx.fillStyle = "#fff"; ctx.font = "800 6px 'DM Sans', sans-serif";
        ctx.save(); ctx.translate(x + 149, groundY - 96); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.fillText("RIVERFRONT", 0, 2); ctx.restore();
        ctx.fillStyle = "#fef9c3"; ctx.strokeStyle = "#18181b"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x + 152, groundY - 148, 7, 0, Math.PI * 2); ctx.arc(x + 170, groundY - 148, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      } else if (lm.id === "rehoboth") {
        // FULL Rehoboth Boardwalk lineup inspired by ALL 5 uploaded photos:
        // 1. Thrasher's French Fries (royal blue awning + orange script + rustic striped wood siding)
        // 2. Kohr Bros Frozen Custard (royal blue sign + orange/white swirl cone + sky-blue tile counter)
        // 3. Grotto Pizza (cream stucco + red barrel-tile roofs + raised center tower + US flag)
        // 4. Dolle's Salt Water Taffy (white building + teal trim + towering orange neon script)

        // --- 1. THRASHER'S ---
        ctx.fillStyle = "#c9b399"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 12, groundY - 110, 148, 110); ctx.strokeRect(x + 12, groundY - 110, 148, 110);
        // Rustic multicolored wood plank siding
        const plankCols = ["#a47e5c","#6f8d9c","#d4bfa5","#876a52","#527385"];
        for (let py = groundY - 70; py < groundY - 4; py += 10) {
          ctx.fillStyle = plankCols[Math.floor(py / 10) % plankCols.length];
          ctx.fillRect(x + 14, py, 144, 8);
        }
        // Order window
        ctx.fillStyle = "#1c1917"; ctx.fillRect(x + 32, groundY - 72, 108, 42);
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + 32, groundY - 34, 108, 8);
        // Iconic bright royal-blue awning with orange-outlined white "Thrasher's"
        ctx.fillStyle = "#1d4ed8"; ctx.strokeStyle = "#1e3a8a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 8, groundY - 72); ctx.lineTo(x + 20, groundY - 114); ctx.lineTo(x + 152, groundY - 114); ctx.lineTo(x + 164, groundY - 72); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.save();
        ctx.font = "900 20px Georgia, serif"; ctx.textAlign = "center";
        ctx.strokeStyle = "#ea580c"; ctx.lineWidth = 4; ctx.strokeText("Thrasher's", x + 86, groundY - 87);
        ctx.fillStyle = "#ffffff"; ctx.fillText("Thrasher's", x + 86, groundY - 87);
        ctx.restore();

        // --- 2. KOHR BROS ---
        ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
        ctx.fillRect(x + 172, groundY - 114, 152, 114); ctx.strokeRect(x + 172, groundY - 114, 152, 114);
        // Light blue tiled lower wall
        ctx.fillStyle = "#38bdf8"; ctx.fillRect(x + 174, groundY - 36, 148, 34);
        ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1;
        for (let tx = 188; tx < 320; tx += 16) { ctx.beginPath(); ctx.moveTo(x + tx, groundY - 36); ctx.lineTo(x + tx, groundY - 2); ctx.stroke(); }
        // Service window
        ctx.fillStyle = "#fef9c3"; ctx.fillRect(x + 190, groundY - 76, 116, 40);
        // Classic blue "KOHR BROS" sign with swirled orange/white cone!
        ctx.fillStyle = "#0284c7"; ctx.strokeStyle = "#0369a1"; ctx.lineWidth = 2;
        ctx.fillRect(x + 174, groundY - 112, 148, 36); ctx.strokeRect(x + 174, groundY - 112, 148, 36);
        ctx.save();
        ctx.fillStyle = "#ffffff"; ctx.font = "900 17px Georgia, serif"; ctx.textAlign = "left";
        ctx.fillText("KOHR", x + 180, groundY - 89);
        ctx.textAlign = "right"; ctx.fillText("BROS", x + 316, groundY - 89);
        // Center swirl cone
        ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.moveTo(x + 241, groundY - 90); ctx.lineTo(x + 253, groundY - 90); ctx.lineTo(x + 247, groundY - 77); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.arc(x + 244, groundY - 95, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x + 250, groundY - 97, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // --- 3. GROTTO PIZZA ---
        ctx.fillStyle = "#fef3c7"; ctx.strokeStyle = "#44403c"; ctx.lineWidth = 2;
        ctx.fillRect(x + 336, groundY - 86, 166, 86); ctx.strokeRect(x + 336, groundY - 86, 166, 86);
        // Sloped red barrel-tile side roofs
        ctx.fillStyle = "#991b1b";
        ctx.beginPath(); ctx.moveTo(x + 330, groundY - 62); ctx.lineTo(x + 344, groundY - 92); ctx.lineTo(x + 388, groundY - 92); ctx.lineTo(x + 388, groundY - 62); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 450, groundY - 62); ctx.lineTo(x + 450, groundY - 92); ctx.lineTo(x + 494, groundY - 92); ctx.lineTo(x + 508, groundY - 62); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Raised center tower + red tile cap
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + 386, groundY - 122, 66, 122); ctx.strokeRect(x + 386, groundY - 122, 66, 122);
        ctx.fillStyle = "#991b1b";
        ctx.beginPath(); ctx.moveTo(x + 378, groundY - 118); ctx.lineTo(x + 394, groundY - 134); ctx.lineTo(x + 444, groundY - 134); ctx.lineTo(x + 460, groundY - 118); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#dc2626"; ctx.font = "900 13px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("Grotto", x + 419, groundY - 101);
        ctx.fillText("Pizza", x + 419, groundY - 87);
        // Dark doorway & fluttering US flag
        ctx.fillStyle = "#292524"; ctx.fillRect(x + 402, groundY - 56, 34, 56);
        ctx.fillStyle = "#1d4ed8"; ctx.fillRect(x + 440, groundY - 64, 10, 10);
        ctx.fillStyle = "#dc2626"; ctx.fillRect(x + 450, groundY - 64, 14, 10);

        // --- 4. DOLLE'S SALT WATER TAFFY ---
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(x + 536, groundY - 150, 128, 150);
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
        ctx.fillRect(x + 514, groundY - 114, 152, 114); ctx.strokeRect(x + 514, groundY - 114, 152, 114);
        ctx.fillStyle = "#06b6d4"; ctx.fillRect(x + 510, groundY - 118, 160, 14);
        ctx.fillStyle = "#0284c7"; ctx.fillRect(x + 530, groundY - 64, 120, 10);
        ctx.save();
        ctx.strokeStyle = "#14121d"; ctx.lineWidth = 4;
        ctx.font = "italic 900 32px Georgia, serif"; ctx.textAlign = "center";
        ctx.strokeText("Dolle's", x + 590, groundY - 142);
        ctx.fillStyle = "#f97316"; ctx.fillText("Dolle's", x + 590, groundY - 142);
        ctx.font = "800 8px 'DM Sans', sans-serif";
        ctx.fillStyle = "#ea580c"; ctx.fillText("SALT WATER TAFFY", x + 590, groundY - 127);
        ctx.restore();

      } else if (lm.id === "gettysburg") {
        // Inspired by BOTH Gettysburg photos: tall limestone Obelisk + balustrade wall + distant red barn + classic zigzag Virginia worm split-rail wooden fence!
        ctx.fillStyle = "#65a30d"; ctx.fillRect(x, groundY - 26, tileW, 26);
        // Distant red Pennsylvania barn
        ctx.fillStyle = "#991b1b"; ctx.strokeStyle = "#450a0a"; ctx.lineWidth = 1.6;
        ctx.fillRect(x + 392, groundY - 58, 52, 34); ctx.strokeRect(x + 392, groundY - 58, 52, 34);
        ctx.fillStyle = "#44403c";
        ctx.beginPath(); ctx.moveTo(x + 386, groundY - 56); ctx.lineTo(x + 418, groundY - 78); ctx.lineTo(x + 450, groundY - 56); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 412, groundY - 40, 12, 16);

        // Mature oak tree cluster
        ctx.fillStyle = "#166534"; ctx.beginPath(); ctx.arc(x + 308, groundY - 62, 38, 0, Math.PI * 2); ctx.arc(x + 354, groundY - 50, 28, 0, Math.PI * 2); ctx.arc(x + 272, groundY - 44, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#14532d"; ctx.beginPath(); ctx.arc(x + 324, groundY - 42, 24, 0, Math.PI * 2); ctx.fill();

        // Low pale granite balustrade terrace + Obelisk monument
        ctx.fillStyle = "#f1f5f9"; ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.8;
        ctx.fillRect(x + 56, groundY - 34, 174, 18); ctx.strokeRect(x + 56, groundY - 34, 174, 18);
        ctx.fillStyle = "#cbd5e1";
        for (let px = 66; px <= 216; px += 18) ctx.fillRect(x + px, groundY - 30, 6, 10);
        ctx.fillStyle = "#e2e8f0"; ctx.strokeStyle = "#64748b"; ctx.lineWidth = 2;
        ctx.fillRect(x + 116, groundY - 68, 54, 52); ctx.strokeRect(x + 116, groundY - 68, 54, 52);
        ctx.fillStyle = "#44403c"; ctx.fillRect(x + 126, groundY - 56, 34, 22);
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath(); ctx.moveTo(x + 128, groundY - 68); ctx.lineTo(x + 136, groundY - 198); ctx.lineTo(x + 143, groundY - 210); ctx.lineTo(x + 150, groundY - 198); ctx.lineTo(x + 158, groundY - 68); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(148,163,184,0.32)";
        ctx.beginPath(); ctx.moveTo(x + 143, groundY - 210); ctx.lineTo(x + 150, groundY - 198); ctx.lineTo(x + 158, groundY - 68); ctx.lineTo(x + 143, groundY - 68); ctx.closePath(); ctx.fill();

        // Iconic Gettysburg zigzag split-rail wooden fence lining the dirt trail!
        ctx.strokeStyle = "#78583c"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
        for (let fx = 0; fx < tileW; fx += 54) {
          ctx.beginPath();
          ctx.moveTo(x + fx, groundY - 18); ctx.lineTo(x + fx + 54, groundY - 24);
          ctx.moveTo(x + fx, groundY - 10); ctx.lineTo(x + fx + 54, groundY - 15);
          ctx.moveTo(x + fx + 24, groundY - 28); ctx.lineTo(x + fx + 34, groundY - 2);
          ctx.stroke();
        }

      } else {
        ctx.strokeStyle = "#eab308"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x + 56, groundY - 110, 26, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
        ctx.fillStyle = "#52525b"; ctx.strokeStyle = "#18181b"; ctx.lineWidth = 2.5;
        ctx.fillRect(x + 76, groundY - 98, 336, 18); ctx.strokeRect(x + 76, groundY - 98, 336, 18);
        ctx.fillStyle = "#3f3f46";
        for (const px of [96, 186, 296, 386]) ctx.fillRect(x + px, groundY - 80, 12, 80);
        ctx.fillStyle = "#d4d4d8"; ctx.fillRect(x + 96, groundY - 40, 302, 40);
        const pColors = ["#ec4899","#f97316","#facc15","#22c55e","#06b6d4","#3b82f6","#a855f7"];
        pColors.forEach((col, i) => {
          const ang = (i / 7) * Math.PI * 2;
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(x + 114 + Math.cos(ang)*10, groundY - 122 + Math.sin(ang)*10, 6.5, 4, ang, 0, Math.PI * 2); ctx.fill();
        });
        ctx.save();
        ctx.fillStyle = "#312e81"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4;
        ctx.font = "900 32px 'DM Sans', sans-serif"; ctx.textAlign = "left";
        ctx.strokeText("HERSHEYPARK", x + 136, groundY - 110);
        ctx.fillText("HERSHEYPARK", x + 136, groundY - 110);
        ctx.restore();
        const drawMascot = (mx, bodyCol, headCol, w, h, shades) => {
          ctx.fillStyle = "#18181b"; ctx.fillRect(mx - 6, groundY - 16, 4, 16); ctx.fillRect(mx + 2, groundY - 16, 4, 16);
          ctx.fillStyle = bodyCol; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
          rr(mx - w / 2, groundY - h - 14, w, h, 5); ctx.fill(); ctx.stroke();
          if (headCol) { ctx.fillStyle = headCol; ctx.beginPath(); ctx.arc(mx, groundY - h - 14, w * 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
          ctx.fillStyle = shades ? "#0f172a" : "#ffffff";
          if (shades) ctx.fillRect(mx - 9, groundY - h - 12, 18, 6);
          else { ctx.beginPath(); ctx.arc(mx - 5, groundY - h - 4, 2.5, 0, Math.PI * 2); ctx.arc(mx + 5, groundY - h - 4, 2.5, 0, Math.PI * 2); ctx.fill(); }
        };
        drawMascot(x + 150, "#dc2626", null, 20, 38, false);
        drawMascot(x + 206, "#5c2f14", null, 28, 42, false);
        drawMascot(x + 266, "#f97316", "#78350f", 26, 36, false);
        drawMascot(x + 324, "#9333ea", null, 26, 30, true);
      }
    }
    ctx.restore();
  }

  // Authentic riding surface per setting (NO generic asphalt road everywhere!)
  function drawGround(lm) {
    const gh = H - groundY;
    ctx.fillStyle = lm.ground;
    ctx.fillRect(0, groundY, W, gh);

    if (lm.surface === "brick") {
      // Carroll Creek terracotta brick promenade!
      const bw = 36, bh = 16;
      const off = -(scrollX % bw);
      ctx.strokeStyle = "rgba(245, 222, 205, 0.55)"; ctx.lineWidth = 2;
      for (let row = 0; row < 4; row++) {
        const y = groundY + 4 + row * bh;
        const shift = (row % 2) * (bw / 2);
        ctx.fillStyle = row % 2 === 0 ? "#a04030" : "#8e3528";
        ctx.fillRect(0, y, W, bh - 2);
        for (let bx = off - bw + shift; bx < W + bw; bx += bw) {
          ctx.strokeRect(bx, y, bw, bh);
        }
      }
      ctx.fillStyle = "#cbd5e1"; ctx.fillRect(0, groundY, W, 5);
    } else if (lm.surface === "boardwalk") {
      // Wilmington & Rehoboth wooden plank boardwalk!
      const pw = 24;
      const off = -(scrollX % pw);
      for (let px = off - pw; px < W + pw; px += pw) {
        const tone = Math.round(px + scrollX) % 48 < 24;
        ctx.fillStyle = lm.id === "rehoboth" ? (tone ? "#c4a482" : "#b89672") : (tone ? "#a6927c" : "#96816b");
        ctx.fillRect(px, groundY + 2, pw - 2, gh - 2);
        ctx.fillStyle = "rgba(60,40,20,0.28)";
        ctx.fillRect(px + pw - 2, groundY + 2, 2, gh - 2);
        // Subtle nail dots
        ctx.fillStyle = "rgba(40,30,20,0.35)";
        ctx.fillRect(px + 5, groundY + 12, 2, 2); ctx.fillRect(px + 15, groundY + 40, 2, 2);
      }
      // Side trim plank
      ctx.fillStyle = "#e7e5e4"; ctx.fillRect(0, groundY, W, 4);
    } else if (lm.surface === "dirt") {
      // Gettysburg packed brown dirt trail with grassy rim & scattered pebbles!
      ctx.fillStyle = "#65a30d"; ctx.fillRect(0, groundY, W, 7);
      ctx.fillStyle = "#9c7046"; ctx.fillRect(0, groundY + 7, W, gh - 7);
      ctx.fillStyle = "#855c37"; ctx.fillRect(0, groundY + 24, W, 14);
      const off = -(scrollX % 90);
      ctx.fillStyle = "rgba(214, 188, 152, 0.65)";
      for (let rx = off - 90; rx < W + 90; rx += 90) {
        ctx.beginPath(); ctx.ellipse(rx + 18, groundY + 18, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(rx + 62, groundY + 34, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(rx + 42, groundY + 46, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (lm.surface === "sidewalk") {
      // Hersheypark clean concrete sidewalk with expansion joints!
      ctx.fillStyle = "#cbd5e1"; ctx.fillRect(0, groundY, W, gh);
      ctx.fillStyle = "#e2e8f0"; ctx.fillRect(0, groundY + 2, W, 10);
      const sw = 88;
      const off = -(scrollX % sw);
      ctx.strokeStyle = "#64748b"; ctx.lineWidth = 2;
      for (let sx = off - sw; sx < W + sw; sx += sw) {
        ctx.beginPath(); ctx.moveTo(sx, groundY + 2); ctx.lineTo(sx - 10, H); ctx.stroke();
      }
      ctx.fillStyle = "#f1f5f9"; ctx.fillRect(0, groundY + 34, W, 4);
    } else {
      // Baker Park paved path / Downtown road
      ctx.fillStyle = lm.stripe; ctx.fillRect(0, groundY, W, 6);
      const off = -(scrollX % 76);
      ctx.fillStyle = "rgba(255,255,255,0.58)";
      for (let x = off; x < W; x += 76) { rr(x, groundY + 25, 38, 5, 3); ctx.fill(); }
    }

    ctx.fillStyle = "#14121d"; ctx.fillRect(0, groundY - 2, W, 3);
  }

  function drawObstacle(o) {
    ctx.save(); ctx.translate(o.x, o.y); ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.8;
    ctx.fillStyle = "rgba(20,18,29,0.22)";
    ctx.beginPath(); ctx.ellipse(o.w / 2, o.h + 2, o.w * 0.48, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (o.kind === "bench") {
      ctx.fillStyle = "#1e293b"; ctx.fillRect(8, 22, 7, 20); ctx.fillRect(57, 22, 7, 20);
      ctx.fillStyle = "#b45309"; rr(2, 20, 68, 9, 3); ctx.fill(); ctx.stroke(); rr(4, 2, 64, 12, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d97706"; ctx.fillRect(8, 5, 56, 3);
    } else if (o.kind === "hydrant") {
      ctx.fillStyle = "#dc2626"; rr(8, 12, 22, 36, 4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(19, 12, 11, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(2, 22, 8, 9); ctx.strokeRect(2, 22, 8, 9);
      ctx.fillRect(28, 22, 8, 9); ctx.strokeRect(28, 22, 8, 9);
      ctx.fillRect(15, 0, 8, 6); ctx.strokeRect(15, 0, 8, 6);
      ctx.fillStyle = "#991b1b"; ctx.fillRect(4, 44, 30, 8); ctx.strokeRect(4, 44, 30, 8);
    } else if (o.kind === "boat") {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(2, 36); ctx.lineTo(70, 36); ctx.lineTo(58, 52); ctx.lineTo(14, 52); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.moveTo(36, 2); ctx.lineTo(62, 34); ctx.lineTo(36, 34); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.moveTo(32, 12); ctx.lineTo(10, 34); ctx.lineTo(32, 34); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fde047"; for (const lx of [20, 36, 52]) { ctx.beginPath(); ctx.arc(lx, 44, 3.2, 0, Math.PI * 2); ctx.fill(); }
    } else if (o.kind === "piling") {
      ctx.fillStyle = "#78350f"; rr(4, 4, 30, 48, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d97706"; ctx.fillRect(4, 4, 30, 8); ctx.strokeRect(4, 4, 30, 8);
      ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(3, 20); ctx.lineTo(35, 24); ctx.moveTo(3, 28); ctx.lineTo(35, 32); ctx.stroke();
    } else if (o.kind === "umbrella") {
      ctx.strokeStyle = "#78350f"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(31, 24); ctx.lineTo(31, 54); ctx.stroke();
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.6; ctx.fillStyle = "#ef4444";
      ctx.beginPath(); ctx.arc(31, 26, 28, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(31, -2); ctx.lineTo(19, 26); ctx.lineTo(43, 26); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (o.kind === "cannon") {
      ctx.fillStyle = "#334155";
      ctx.beginPath(); ctx.moveTo(6, 12); ctx.lineTo(66, 8); ctx.lineTo(66, 26); ctx.lineTo(6, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#78350f"; ctx.beginPath(); ctx.arc(30, 29, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#451a03"; ctx.lineWidth = 2.5;
      for (let a = 0; a < 4; a++) {
        const ang = a * (Math.PI / 4);
        ctx.beginPath(); ctx.moveTo(30 + Math.cos(ang)*16, 29 + Math.sin(ang)*16); ctx.lineTo(30 - Math.cos(ang)*16, 29 - Math.sin(ang)*16); ctx.stroke();
      }
      ctx.fillStyle = "#cbd5e1"; ctx.beginPath(); ctx.arc(30, 29, 4.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(24, 12); ctx.quadraticCurveTo(42, 0, 46, 8); ctx.lineTo(28, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
      const fg = ctx.createLinearGradient(0, 12, 48, 52);
      fg.addColorStop(0, "#f1f5f9"); fg.addColorStop(0.5, "#cbd5e1"); fg.addColorStop(1, "#64748b");
      ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(24, 10); ctx.lineTo(46, 52); ctx.lineTo(2, 52); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.65)"; ctx.beginPath(); ctx.moveTo(22, 16); ctx.lineTo(14, 48); ctx.lineTo(22, 48); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayer() {
    const pedalBob = running && player.onGround ? Math.sin(pedalAngle * 2) * 3.5 : 0;
    const tilt = !player.onGround ? Math.max(-0.24, Math.min(0.20, player.vy * 0.00038)) : Math.sin(pedalAngle) * 0.03;
    const hr = Math.max(0.25, 1 - (groundY - player.y) / 180);
    ctx.save(); ctx.fillStyle = "rgba(20,18,29,0.24)";
    ctx.beginPath(); ctx.ellipse(player.x + player.w * 0.48, groundY + 3, player.w * 0.42 * hr, 6.5 * hr, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save();
    ctx.translate(player.x + player.w / 2, player.y - player.h / 2 + pedalBob);
    ctx.rotate(tilt); ctx.scale(1 + player.squash, 1 - player.squash);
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
    if (bikeImg.complete && bikeImg.naturalWidth > 0) ctx.drawImage(bikeImg, -player.w / 2, -player.h / 2, player.w, player.h);
    const crankX = -player.w * 0.04, crankY = player.h * 0.27, rad = player.w * 0.095;
    const px1 = crankX + Math.cos(pedalAngle) * rad, py1 = crankY + Math.sin(pedalAngle) * rad;
    const px2 = crankX - Math.cos(pedalAngle) * rad, py2 = crankY - Math.sin(pedalAngle) * rad;
    ctx.save(); ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(px2, py2); ctx.lineTo(px1, py1); ctx.stroke();
    ctx.fillStyle = "#14121d"; ctx.fillRect(px1 - 5, py1 - 2, 10, 4);
    ctx.fillStyle = "#64748b"; ctx.fillRect(px2 - 4, py2 - 2, 8, 4);
    ctx.restore();
    ctx.restore();
  }

  function render() {
    const lm = curLandmark();
    ctx.save();
    if (shakeTime > 0) { const m = shakeTime * 16; ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m); }
    if (transitionAlpha < 1 && prevLandmarkIdx !== landmarkIdx) {
      drawLandmarkLayer(LANDMARKS[prevLandmarkIdx], 1);
      drawLandmarkLayer(lm, transitionAlpha);
    } else {
      drawLandmarkLayer(lm, 1);
    }
    drawGround(lm);
    for (const o of obstacles) drawObstacle(o);
    drawPlayer();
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
    step(dt); render();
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
    window.ArcadeApp.shareText(`Bike Trail Link Hop: ${Math.floor(score)} pts (riding ${curLandmark().name}!) 🚲🧤`);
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
      jumpToLandmark(idx);
      transitionAlpha = 1;
      obstacles = []; spawnObstacle();
      if (obstacles[0]) obstacles[0].x = Math.round(W * 0.62);
      bannerTimer = 0;
      updateHUD();
    },
  };
})();

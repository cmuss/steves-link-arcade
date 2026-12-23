/* Game 01: Link Hop — Jump-only Mid-Atlantic Bike Trail with instant buffered jump, pedaling motion, progress bar & detailed landmark art! */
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

  let score = 0, distance = 0, bonus = 0, speed = 235;
  let groundY = 300, scrollX = 0;
  let spawnTimer = 1.4, pickupTimer = 2.6;
  let shakeTime = 0, shield = false, invulnTimer = 0;
  let lastHitReason = "BIKE TRAIL BONK!";
  let landmarkIdx = 0;
  let bannerText = "", bannerTimer = 0;
  let wheelSpin = 0;
  let pedalAngle = 0;

  // Responsive jump mechanics: jump buffer + coyote time!
  let jumpBuffer = 0;
  let coyoteTimer = 0;

  const STAGE_SPAN = 90; // friendlier pace so players reach multiple landmarks quickly!
  const LANDMARKS = [
    { id: "baker",      short: "Baker",     name: "Baker Park",             region: "Frederick, MD",  skyTop: "#7bd3ff", skyBot: "#eefaff", ground: "#6b705c", stripe: "#e9ecef", jumps: ["goose", "bench", "post"] },
    { id: "downtown",   short: "Downtown",  name: "Downtown Frederick",     region: "Market St, MD",  skyTop: "#90d5ff", skyBot: "#fff4de", ground: "#575366", stripe: "#ffc629", jumps: ["bearsign", "bag", "lamp"] },
    { id: "carroll",    short: "Carroll",   name: "Carroll Creek",          region: "Frederick, MD",  skyTop: "#ffb478", skyBot: "#fff0d4", ground: "#4f5d75", stripe: "#7bdff2", jumps: ["boat", "fountain"] },
    { id: "wilmington", short: "Wilm. DE",  name: "Wilmington Riverwalk",   region: "Delaware",       skyTop: "#1e3a6d", skyBot: "#5c4d7d", ground: "#6c584c", stripe: "#f4d35e", jumps: ["piling", "crabpot"] },
    { id: "rehoboth",   short: "Rehoboth",  name: "Rehoboth Boardwalk",     region: "Delaware",       skyTop: "#38bdf8", skyBot: "#fef3c7", ground: "#c69c6d", stripe: "#8c6239", jumps: ["umbrella", "cooler", "seagull"] },
    { id: "gettysburg", short: "Gettysbg",  name: "Gettysburg Battlefield", region: "Pennsylvania",   skyTop: "#93c5fd", skyBot: "#fef9c3", ground: "#6f7d5c", stripe: "#d1d5db", jumps: ["stonewall", "cannon"] },
    { id: "hershey",    short: "Hershey",   name: "Hersheypark",            region: "Pennsylvania",   skyTop: "#c4b5fd", skyBot: "#fce7f3", ground: "#5b3b2c", stripe: "#f9a8d4", jumps: ["kiss", "candybar"] },
  ];

  const player = { x: 76, y: 0, w: 94, h: 99, vy: 0, onGround: true, squash: 0 };
  let obstacles = [], pickups = [], particles = [], floaters = [], clouds = [];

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
    for (let i = 0; i < 5; i++) {
      clouds.push({ x: Math.random() * W, y: 38 + Math.random() * 76, s: 0.7 + Math.random() * 0.55 });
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
    player.x = W < 520 ? 34 : 88;
    player.w = W < 520 ? 84 : 102;
    player.h = W < 520 ? 89 : 108;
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
    score = 0; distance = 0; bonus = 0;
    // Slower, super welcoming starting pace!
    speed = W < 520 ? 215 : 248;
    spawnTimer = 1.65;
    pickupTimer = 2.4;
    shakeTime = 0; shield = false; invulnTimer = 0;
    jumpBuffer = 0; coyoteTimer = 0;
    landmarkIdx = 0;
    bannerText = `NOW RIDING: ${LANDMARKS[0].name.toUpperCase()}`;
    bannerTimer = 2.4;
    player.y = groundY; player.vy = 0; player.onGround = true; player.squash = 0;
    obstacles = []; pickups = []; particles = []; floaters = [];
    lastHitReason = "BIKE TRAIL BONK!";
    updateHUD();
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 175;
      particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 50, r: 3 + Math.random() * 4, color, life: 0.42 + Math.random() * 0.2, age: 0 });
    }
  }

  function addFloater(x, y, text, color = "#fff") {
    floaters.push({ x, y, text, color, age: 0, life: 0.85 });
  }

  function requestJump() {
    if (!running || !activeView) return;
    window.SFX.unlock();
    jumpBuffer = 0.16; // Remember tap for 160ms if pressed right before landing!
    executeJumpIfAllowed();
  }

  function executeJumpIfAllowed() {
    if (jumpBuffer > 0 && (player.onGround || coyoteTimer > 0)) {
      player.vy = -(W < 520 ? 590 : 625);
      player.onGround = false;
      coyoteTimer = 0;
      jumpBuffer = 0;
      player.squash = -0.15;
      window.SFX.jump();
      burst(player.x + player.w * 0.35, groundY, "#ffffff", 6);
    }
  }

  const OBSTACLE_DIMS = {
    goose:     { w: 50, h: 42, label: "goose" },
    bench:     { w: 68, h: 38, label: "park bench" },
    post:      { w: 30, h: 48, label: "bridge post" },
    bearsign:  { w: 46, h: 52, label: "bear sign" },
    bag:       { w: 42, h: 46, label: "takeout bag" },
    lamp:      { w: 28, h: 58, label: "lamppost" },
    boat:      { w: 66, h: 52, label: "Solstice boat" },
    fountain:  { w: 60, h: 38, label: "fountain" },
    piling:    { w: 34, h: 50, label: "pier piling" },
    crabpot:   { w: 48, h: 42, label: "crab trap" },
    umbrella:  { w: 56, h: 50, label: "beach umbrella" },
    cooler:    { w: 52, h: 38, label: "cooler" },
    seagull:   { w: 48, h: 36, label: "seagull" },
    stonewall: { w: 62, h: 38, label: "stone wall" },
    cannon:    { w: 66, h: 44, label: "cannon" },
    kiss:      { w: 44, h: 48, label: "Hershey's Kiss" },
    candybar:  { w: 64, h: 36, label: "candy bar" },
  };

  function spawnObstacle() {
    const lm = curLandmark();
    const kind = lm.jumps[Math.floor(Math.random() * lm.jumps.length)];
    const d = OBSTACLE_DIMS[kind];
    obstacles.push({
      kind, w: d.w, h: d.h,
      x: W + 28, y: groundY - d.h,
      reason: `HIT A ${d.label.toUpperCase()} AT ${lm.name.toUpperCase()}!`,
    });
  }

  function spawnPickup() {
    const roll = Math.random();
    const y = Math.random() > 0.45 ? groundY - 122 : groundY - 76;
    if (roll < 0.24 && !shield) pickups.push({ kind: "shield", x: W + 24, y, r: 19, icon: "🏖️", pts: 40, label: "PERMIT SHIELD!" });
    else if (roll < 0.56) pickups.push({ kind: "star", x: W + 24, y, r: 19, icon: "⭐", pts: 50, label: "+50" });
    else pickups.push({ kind: "wine", x: W + 24, y, r: 19, icon: "🥫", pts: 35, label: "NO CORK!" });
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
    if (!running) { scrollX += 36 * dt; wheelSpin += dt * 3.5; pedalAngle += dt * 3.5; return; }
    // Gentle progressive speed ramp
    const maxSpeed = W < 520 ? 450 : 520;
    speed = Math.min(maxSpeed, speed + dt * 5.8);
    scrollX += speed * dt;
    wheelSpin += (speed / 26) * dt;
    pedalAngle += (speed / 34) * dt;
    distance += speed * dt * 0.052;
    score = distance + bonus;
    if (invulnTimer > 0) invulnTimer -= dt;
    if (shakeTime > 0) shakeTime -= dt;
    if (bannerTimer > 0) bannerTimer -= dt;
    if (jumpBuffer > 0) jumpBuffer = Math.max(0, jumpBuffer - dt);
    if (player.onGround) coyoteTimer = 0.09;
    else if (coyoteTimer > 0) coyoteTimer = Math.max(0, coyoteTimer - dt);

    const newIdx = Math.floor(score / STAGE_SPAN) % LANDMARKS.length;
    if (newIdx !== landmarkIdx) {
      landmarkIdx = newIdx;
      const lm = LANDMARKS[newIdx];
      bannerText = `ENTERING: ${lm.name.toUpperCase()} (${lm.region})`;
      bannerTimer = 2.8;
      window.SFX.coin();
      addFloater(W / 2, 102, lm.name.toUpperCase() + "!", "#ffc629");
    }

    executeJumpIfAllowed();

    // Crisp gravity for snappy non-floaty feel
    const gravity = 1580;
    player.vy += gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= groundY) {
      if (!player.onGround) {
        player.squash = 0.14;
        burst(player.x + player.w * 0.45, groundY, "#ffe08a", 4);
      }
      player.y = groundY; player.vy = 0; player.onGround = true;
      executeJumpIfAllowed(); // Execute buffered tap immediately upon touchdown!
    }
    player.squash *= Math.pow(0.04, dt);

    // Much more forgiving spacing early on!
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      const baseGap = Math.max(1.05, 2.2 - (speed - 220) * 0.0038);
      spawnTimer = baseGap + Math.random() * 0.65;
    }
    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      spawnPickup();
      pickupTimer = 2.2 + Math.random() * 1.9;
    }

    for (const c of clouds) {
      c.x -= speed * 0.08 * dt;
      if (c.x < -100) { c.x = W + 40 + Math.random() * 80; c.y = 32 + Math.random() * 76; }
    }

    const pBox = getPlayerBox();
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= speed * dt;
      if (o.x + o.w < -40) { obstacles.splice(i, 1); continue; }
      const oBox = { x: o.x + 7, y: o.y + 8, w: o.w - 14, h: o.h - 10 };
      if (invulnTimer <= 0 && hits(pBox, oBox)) {
        if (shield) {
          shield = false; invulnTimer = 0.9; shakeTime = 0.16;
          window.SFX.pop();
          burst(o.x + o.w / 2, o.y + o.h / 2, "#00b8d9", 14);
          addFloater(player.x + player.w / 2, player.y - player.h - 8, "PERMIT SAVED!", "#00b8d9");
          obstacles.splice(i, 1);
        } else {
          lastHitReason = o.reason;
          burst(pBox.x + pBox.w / 2, pBox.y + pBox.h / 2, "#ff5c35", 18);
          endGame();
          return;
        }
      }
    }

    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.x -= speed * dt;
      if (p.x + p.r < -20) { pickups.splice(i, 1); continue; }
      if (hits(pBox, { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 })) {
        bonus += p.pts;
        if (p.kind === "shield") { shield = true; window.SFX.shield(); burst(p.x, p.y, "#00b8d9", 12); addFloater(p.x, p.y - 12, p.label, "#00b8d9"); }
        else { window.SFX.gold(); burst(p.x, p.y, "#ffc629", 10); addFloater(p.x, p.y - 12, p.label, "#ffc629"); }
        pickups.splice(i, 1);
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

  function drawLandmarkBg(lm) {
    const g = ctx.createLinearGradient(0, 0, 0, groundY);
    g.addColorStop(0, lm.skyTop); g.addColorStop(1, lm.skyBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, groundY);

    // Sun / moon FIRST (always cleanly behind clouds!)
    const night = lm.id === "wilmington";
    ctx.save();
    ctx.fillStyle = night ? "#fff6c2" : "#ffc629";
    ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(W - 72, 56, night ? 18 : 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    if (night) {
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 83 - scrollX * 0.04) % W + W) % W;
        ctx.beginPath(); ctx.arc(sx, 16 + (i * 37) % 86, (i % 2) + 1.3, 0, Math.PI * 2); ctx.fill();
      }
      // Sparkling Dec 2 Drone Light Show formation!
      const dx = ((W * 0.45 - scrollX * 0.06) % W + W) % W;
      for (const [ox, oy, c] of [[0,0,"#ffc629"],[-16,16,"#22c55e"],[16,16,"#22c55e"],[-28,34,"#f472b6"],[0,34,"#38bdf8"],[28,34,"#f472b6"],[-38,52,"#ffc629"],[-12,52,"#22c55e"],[12,52,"#22c55e"],[38,52,"#ffc629"]]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(dx + ox, 36 + oy, 3.3, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (const c of clouds) {
        ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s);
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.arc(16, -6, 19, 0, Math.PI * 2); ctx.arc(34, 0, 14, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // Authentic landmark parallax scenes!
    const tileW = 360;
    const off = -(scrollX * 0.24) % tileW;
    ctx.save();
    for (let x = off - tileW; x < W + tileW; x += tileW) {
      if (lm.id === "baker") {
        // Soft Culler Lake lawn + Joseph Dill Baker Carillon Stone Tower + RED Covered Bridge!
        ctx.fillStyle = "#86efac"; ctx.beginPath(); ctx.ellipse(x + 90, groundY, 130, 34, 0, Math.PI, 0); ctx.fill();
        // Baker Carillon Tower
        ctx.fillStyle = "#cbd5e1"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
        ctx.fillRect(x + 62, groundY - 122, 34, 122); ctx.strokeRect(x + 62, groundY - 122, 34, 122);
        ctx.fillStyle = "#94a3b8"; ctx.fillRect(x + 56, groundY - 126, 46, 10);
        // Arched belfry windows
        ctx.fillStyle = "#1e293b";
        for (const wx of [69, 82]) { ctx.beginPath(); ctx.arc(x + wx, groundY - 102, 4, Math.PI, 0); ctx.fillRect(x + wx - 4, groundY - 102, 8, 12); ctx.fill(); }
        // Red Wooden Covered Bridge!
        ctx.fillStyle = "#b91c1c"; ctx.fillRect(x + 170, groundY - 58, 92, 42); ctx.strokeRect(x + 170, groundY - 58, 92, 42);
        ctx.fillStyle = "#7f1d1d"; ctx.beginPath(); ctx.moveTo(x + 160, groundY - 56); ctx.lineTo(x + 216, groundY - 82); ctx.lineTo(x + 272, groundY - 56); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#1f2937"; ctx.fillRect(x + 196, groundY - 40, 40, 24);
        // Lush green weeping willow
        ctx.fillStyle = "#16a34a"; ctx.beginPath(); ctx.arc(x + 312, groundY - 42, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#78350f"; ctx.fillRect(x + 308, groundY - 24, 8, 24);
      } else if (lm.id === "downtown") {
        // Historic red-brick Market St facades + iconic Clustered Spires!
        ctx.fillStyle = "#9a3412"; ctx.fillRect(x + 16, groundY - 72, 62, 72);
        ctx.fillStyle = "#b45309"; ctx.fillRect(x + 78, groundY - 84, 54, 84);
        ctx.fillStyle = "#7c2d12"; ctx.fillRect(x + 210, groundY - 68, 68, 68);
        ctx.fillStyle = "#fef08a";
        for (const wy of [groundY - 58, groundY - 36]) {
          for (const wx of [26, 48, 88, 108, 222, 244]) ctx.fillRect(x + wx, wy, 10, 12);
        }
        // Clustered Church Spires rising behind!
        for (const [sx, sh, sc] of [[156, 148, "#334155"], [186, 128, "#065f46"], [298, 138, "#475569"]]) {
          ctx.fillStyle = sc; ctx.fillRect(x + sx - 12, groundY - sh * 0.56, 24, sh * 0.56);
          ctx.beginPath(); ctx.moveTo(x + sx - 14, groundY - sh * 0.56); ctx.lineTo(x + sx, groundY - sh); ctx.lineTo(x + sx + 14, groundY - sh * 0.56); ctx.closePath(); ctx.fill();
        }
        // String lights overhead
        ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x + 16, groundY - 74); ctx.quadraticCurveTo(x + 140, groundY - 56, x + 278, groundY - 70); ctx.stroke();
        ctx.fillStyle = "#fde047";
        for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + 48 + i * 38, groundY - 64 + (i % 2) * 3, 2.8, 0, Math.PI * 2); ctx.fill(); }
      } else if (lm.id === "carroll") {
        // Canal water + arched stone pedestrian bridge + lit Winter Solstice boats!
        ctx.fillStyle = "#0284c7"; ctx.fillRect(x, groundY - 26, tileW, 26);
        ctx.fillStyle = "#7c2d12"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
        ctx.fillRect(x + 28, groundY - 62, 138, 36);
        ctx.fillStyle = "#ffd9b3"; ctx.beginPath(); ctx.arc(x + 97, groundY - 26, 36, Math.PI, 0); ctx.fill();
        // Lit Solstice sailboat
        ctx.fillStyle = "#fff"; ctx.fillRect(x + 228, groundY - 30, 56, 10);
        ctx.fillStyle = "#ff5c35"; ctx.beginPath(); ctx.moveTo(x + 256, groundY - 78); ctx.lineTo(x + 282, groundY - 30); ctx.lineTo(x + 256, groundY - 30); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.moveTo(x + 252, groundY - 66); ctx.lineTo(x + 230, groundY - 30); ctx.lineTo(x + 252, groundY - 30); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fde047";
        for (const lx of [238, 256, 274]) { ctx.beginPath(); ctx.arc(x + lx, groundY - 25, 2.8, 0, Math.PI * 2); ctx.fill(); }
      } else if (lm.id === "wilmington") {
        // Christina River + modern River Tower glass skyline + Kalmar Nyckel tall ship!
        ctx.fillStyle = "#0e7490"; ctx.fillRect(x, groundY - 28, tileW, 28);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(x + 24, groundY - 96, 40, 68);
        ctx.fillRect(x + 72, groundY - 126, 52, 98);
        ctx.fillRect(x + 132, groundY - 78, 38, 50);
        ctx.fillStyle = "#38bdf8";
        for (let wy = groundY - 116; wy < groundY - 38; wy += 14) {
          ctx.fillRect(x + 80, wy, 36, 4);
        }
        // Kalmar Nyckel tall ship masts!
        ctx.fillStyle = "#78350f"; ctx.fillRect(x + 220, groundY - 40, 86, 18);
        ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 3;
        for (const mx of [244, 268, 288]) {
          ctx.beginPath(); ctx.moveTo(x + mx, groundY - 40); ctx.lineTo(x + mx, groundY - 102); ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,0.78)";
          ctx.fillRect(x + mx - 10, groundY - 88, 20, 14);
        }
      } else if (lm.id === "rehoboth") {
        // Turquoise ocean + classic white Rehoboth Bandstand gazebo + colorful umbrellas!
        ctx.fillStyle = "#0ea5e9"; ctx.fillRect(x, groundY - 34, tileW, 34);
        ctx.fillStyle = "#fde68a"; ctx.fillRect(x, groundY - 16, tileW, 16);
        // White Bandstand pavilion
        ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
        ctx.fillRect(x + 56, groundY - 62, 74, 46);
        ctx.fillStyle = "#0369a1"; ctx.beginPath(); ctx.moveTo(x + 42, groundY - 60); ctx.lineTo(x + 93, groundY - 94); ctx.lineTo(x + 144, groundY - 60); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fbbf24"; ctx.fillRect(x + 68, groundY - 52, 50, 20);
        // Striped beach umbrellas
        for (const [ux, col] of [[214, "#ef4444"], [292, "#00b8d9"]]) {
          ctx.strokeStyle = "#78350f"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + ux, groundY - 44); ctx.lineTo(x + ux, groundY - 12); ctx.stroke();
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + ux, groundY - 44, 24, Math.PI, 0); ctx.closePath(); ctx.fill();
        }
      } else if (lm.id === "gettysburg") {
        // Rolling golden-hour hills + iconic domed State of Pennsylvania Monument!
        ctx.fillStyle = "#a3b18a"; ctx.beginPath(); ctx.ellipse(x + 110, groundY, 170, 48, 0, Math.PI, 0); ctx.fill();
        // PA Monument rotunda + dome + golden statue
        ctx.fillStyle = "#e2e8f0"; ctx.strokeStyle = "#64748b"; ctx.lineWidth = 2;
        ctx.fillRect(x + 130, groundY - 78, 72, 78);
        ctx.fillStyle = "#94a3b8";
        ctx.beginPath(); ctx.arc(x + 166, groundY - 78, 30, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#eab308"; ctx.fillRect(x + 163, groundY - 122, 6, 16);
        // Arches
        ctx.fillStyle = "#475569";
        for (const ax of [142, 166, 190]) { ctx.beginPath(); ctx.arc(x + ax, groundY - 38, 8, Math.PI, 0); ctx.fillRect(x + ax - 8, groundY - 38, 16, 38); ctx.fill(); }
        // Split-rail fence
        ctx.strokeStyle = "#78350f"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 240, groundY - 22); ctx.lineTo(x + 335, groundY - 22); ctx.moveTo(x + 240, groundY - 10); ctx.lineTo(x + 335, groundY - 10); ctx.stroke();
      } else {
        // Hersheypark: 250-ft Kissing Tower + vertical steel loop + chocolate hills + Ferris wheel!
        // White sooperdooperLooper vertical loop
        ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(x + 86, groundY - 58, 44, 0, Math.PI * 2); ctx.stroke();
        // Chocolate-brown Candymonium coaster hill
        ctx.strokeStyle = "#78350f"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(x + 130, groundY); ctx.quadraticCurveTo(x + 205, groundY - 120, x + 280, groundY); ctx.stroke();
        // Kissing Tower with cabin ring!
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(x + 204, groundY - 134, 18, 134);
        ctx.fillStyle = "#f472b6"; ctx.fillRect(x + 190, groundY - 110, 46, 18);
        ctx.fillStyle = "#7c3aed"; ctx.beginPath(); ctx.moveTo(x + 194, groundY - 134); ctx.lineTo(x + 213, groundY - 150); ctx.lineTo(x + 232, groundY - 134); ctx.closePath(); ctx.fill();
        // Ferris Wheel
        ctx.strokeStyle = "#db2777"; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(x + 314, groundY - 64, 42, 0, Math.PI * 2); ctx.stroke();
        for (let a = 0; a < 8; a++) {
          const ang = a * (Math.PI / 4) + scrollX * 0.008;
          ctx.beginPath(); ctx.moveTo(x + 314, groundY - 64); ctx.lineTo(x + 314 + Math.cos(ang)*42, groundY - 64 + Math.sin(ang)*42); ctx.stroke();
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

  function drawObstacle(o) {
    ctx.save(); ctx.translate(o.x, o.y); ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.6;
    if (o.kind === "goose") {
      // Canada goose!
      ctx.fillStyle = "#e2e8f0"; ctx.beginPath(); ctx.ellipse(24, 28, 18, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#14121d"; ctx.beginPath(); ctx.moveTo(32, 22); ctx.lineTo(42, 6); ctx.lineTo(36, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(43, 8, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillRect(39, 9, 4, 4);
      ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.moveTo(16, 36); ctx.lineTo(16, 42); ctx.moveTo(28, 36); ctx.lineTo(28, 42); ctx.stroke();
    } else if (o.kind === "bench") {
      // Slatted wooden park bench
      ctx.fillStyle = "#334155"; ctx.fillRect(8, 22, 6, 16); ctx.fillRect(54, 22, 6, 16);
      ctx.fillStyle = "#92400e"; rr(2, 18, 64, 8, 3); ctx.fill(); ctx.stroke();
      rr(4, 2, 60, 12, 3); ctx.fill(); ctx.stroke();
    } else if (o.kind === "post") {
      ctx.fillStyle = "#78350f"; rr(5, 4, 20, 44, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fbbf24"; ctx.fillRect(5, 14, 20, 6);
    } else if (o.kind === "bearsign") {
      ctx.fillStyle = "#64748b"; ctx.fillRect(20, 26, 6, 26); ctx.strokeRect(20, 26, 6, 26);
      ctx.fillStyle = "#ffc629";
      ctx.beginPath(); ctx.moveTo(23, 0); ctx.lineTo(44, 20); ctx.lineTo(23, 40); ctx.lineTo(2, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#14121d"; ctx.beginPath(); ctx.ellipse(23, 21, 9, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(15, 18, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (o.kind === "bag") {
      ctx.fillStyle = "#d97706"; rr(4, 14, 34, 32, 4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(21, 14, 9, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = "#fef3c7"; ctx.fillRect(10, 24, 22, 10);
    } else if (o.kind === "lamp") {
      ctx.fillStyle = "#1e293b"; ctx.fillRect(11, 16, 6, 42); ctx.fillRect(6, 52, 16, 6);
      ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(14, 10, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (o.kind === "boat") {
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(4, 34); ctx.lineTo(62, 34); ctx.lineTo(52, 50); ctx.lineTo(14, 50); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ff5c35"; ctx.beginPath(); ctx.moveTo(32, 2); ctx.lineTo(56, 32); ctx.lineTo(32, 32); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.moveTo(28, 12); ctx.lineTo(10, 32); ctx.lineTo(28, 32); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fde047"; for (const lx of [20, 33, 46]) { ctx.beginPath(); ctx.arc(lx, 41, 3, 0, Math.PI * 2); ctx.fill(); }
    } else if (o.kind === "fountain") {
      ctx.fillStyle = "#94a3b8"; rr(4, 22, 52, 16, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.ellipse(30, 20, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#0ea5e9"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(30, 20); ctx.quadraticCurveTo(18, 2, 10, 16); ctx.moveTo(30, 20); ctx.quadraticCurveTo(42, 2, 50, 16); ctx.stroke();
    } else if (o.kind === "piling") {
      ctx.fillStyle = "#6c4829"; rr(4, 4, 26, 46, 5); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(4, 18); ctx.lineTo(30, 22); ctx.moveTo(4, 26); ctx.lineTo(30, 30); ctx.stroke();
    } else if (o.kind === "crabpot") {
      ctx.fillStyle = "#64748b"; rr(4, 14, 40, 28, 4); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#e2e8f0"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(14, 14); ctx.lineTo(14, 42); ctx.moveTo(34, 14); ctx.lineTo(34, 42); ctx.moveTo(4, 28); ctx.lineTo(44, 28); ctx.stroke();
      ctx.fillStyle = "#ef4444"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(24, 6, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (o.kind === "umbrella") {
      ctx.strokeStyle = "#78350f"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(28, 20); ctx.lineTo(28, 50); ctx.stroke();
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.6; ctx.fillStyle = "#ff5c35";
      ctx.beginPath(); ctx.arc(28, 24, 24, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(28, 0); ctx.lineTo(20, 24); ctx.lineTo(36, 24); ctx.closePath(); ctx.fill();
    } else if (o.kind === "cooler") {
      ctx.fillStyle = "#ef4444"; rr(4, 10, 44, 28, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; rr(2, 6, 48, 9, 4); ctx.fill(); ctx.stroke();
    } else if (o.kind === "seagull") {
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(24, 20, 14, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, 18); ctx.quadraticCurveTo(2, 2, 18, 12); ctx.moveTo(38, 18); ctx.quadraticCurveTo(46, 2, 30, 12); ctx.stroke();
      ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.moveTo(36, 18); ctx.lineTo(46, 21); ctx.lineTo(36, 24); ctx.closePath(); ctx.fill();
    } else if (o.kind === "stonewall") {
      for (const [bx, by, bw, bh] of [[2,22,28,16],[30,22,28,16],[12,6,34,16]]) {
        ctx.fillStyle = "#94a3b8"; rr(bx, by, bw, bh, 5); ctx.fill(); ctx.stroke();
      }
    } else if (o.kind === "cannon") {
      ctx.fillStyle = "#334155"; rr(8, 10, 48, 16, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#78350f"; ctx.beginPath(); ctx.arc(28, 28, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#cbd5e1"; ctx.beginPath(); ctx.arc(28, 28, 4, 0, Math.PI * 2); ctx.fill();
    } else if (o.kind === "kiss") {
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath(); ctx.moveTo(22, 10); ctx.lineTo(42, 46); ctx.lineTo(2, 46); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillRect(21, 0, 14, 7); ctx.strokeRect(21, 0, 14, 7);
    } else {
      // Unwrapped chocolate candy bar!
      ctx.fillStyle = "#5b3b2c"; rr(4, 10, 56, 24, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#db2777"; rr(2, 10, 26, 24, 4); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawPickup(p, nowSec) {
    const bob = Math.sin(nowSec * 6 + p.x * 0.03) * 4;
    ctx.save(); ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = p.kind === "shield" ? "#dcf7fc" : "#fff4c7";
    ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = "18px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(p.icon, 0, 1); ctx.restore();
  }

  function drawPlayer(nowSec) {
    const pedalBob = running && player.onGround ? Math.sin(pedalAngle * 2) * 3.5 : 0;
    const tilt = !player.onGround ? Math.max(-0.24, Math.min(0.20, player.vy * 0.00038)) : Math.sin(pedalAngle) * 0.028;

    // Ground shadow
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
    if (invulnTimer > 0 && Math.floor(nowSec * 14) % 2 === 0) ctx.globalAlpha = 0.55;

    if (shield) {
      ctx.save(); ctx.strokeStyle = "#00b8d9"; ctx.lineWidth = 4; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.arc(0, 0, player.w * 0.56, nowSec * 2.5, nowSec * 2.5 + Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Draw spinning wheel spoke arcs!
    if (running) {
      ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 2.6;
      for (const wx of [-player.w * 0.30, player.w * 0.28]) {
        const wy = player.h * 0.27;
        for (let k = 0; k < 2; k++) {
          ctx.beginPath(); ctx.arc(wx, wy, player.w * 0.145, wheelSpin + k * Math.PI, wheelSpin + k * Math.PI + 1.0); ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Full-body transparent Bike Trail Steve (with bicyclist gloves & ASICS shoes!)
    if (bikeImg.complete && bikeImg.naturalWidth > 0) {
      ctx.drawImage(bikeImg, -player.w / 2, -player.h / 2, player.w, player.h);
    }

    // Active animated crankset / pedaling circle overlay so he visibly pedals instead of gliding!
    const crankX = -player.w * 0.04;
    const crankY = player.h * 0.27;
    const rad = player.w * 0.095;
    const px1 = crankX + Math.cos(pedalAngle) * rad;
    const py1 = crankY + Math.sin(pedalAngle) * rad;
    const px2 = crankX - Math.cos(pedalAngle) * rad;
    const py2 = crankY - Math.sin(pedalAngle) * rad;
    ctx.save();
    ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(px2, py2); ctx.lineTo(px1, py1); ctx.stroke();
    // Moving pedal dot + bright ASICS-blue accent shoe tap!
    ctx.fillStyle = "#14121d"; ctx.fillRect(px1 - 5, py1 - 2, 10, 4);
    ctx.fillStyle = "#64748b"; ctx.fillRect(px2 - 4, py2 - 2, 8, 4);
    ctx.restore();

    ctx.restore();
  }

  function render(nowMs) {
    const nowSec = nowMs * 0.001;
    const lm = curLandmark();
    ctx.save();
    if (shakeTime > 0) {
      const m = shakeTime * 16;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    drawLandmarkBg(lm);
    drawGround(lm);
    for (const p of pickups) drawPickup(p, nowSec);
    for (const o of obstacles) drawObstacle(o);
    drawPlayer(nowSec);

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
      ctx.save(); ctx.globalAlpha = Math.min(1, bannerTimer * 1.6);
      ctx.fillStyle = "#14121d"; rr(W / 2 - 148, 12, 296, 26, 13); ctx.fill();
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

  // Ultra-responsive immediate jump on pointerdown / touchstart!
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
  };
})();

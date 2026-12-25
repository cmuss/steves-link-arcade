/* Game 01: Link Hop v13 — 9 ordered Baker Park landmarks, pause button, paved black sidewalk, hold-to-jump & mid-air backflip! */
(function () {
  const canvas = document.getElementById("hop-canvas");
  const stage = document.getElementById("hop-stage");
  let ctx = canvas.getContext("2d");
  const mainCtx = ctx;

  const startOverlay = document.getElementById("hop-start-overlay");
  const pauseOverlay = document.getElementById("hop-pause-overlay");
  const overOverlay = document.getElementById("hop-over-overlay");
  const btnPause = document.getElementById("btn-hop-pause");
  const scoreEl = document.getElementById("hop-score");
  const bestEl = document.getElementById("hop-best");
  const zoneEl = document.getElementById("hop-zone");
  const progressBarEl = document.getElementById("hop-progress-bar");
  const finalScoreEl = document.getElementById("hop-final-score");
  const finalBestEl = document.getElementById("hop-final-best");
  const overQuoteEl = document.getElementById("hop-over-quote");
  const overKickerEl = document.getElementById("hop-over-kicker");
  const btnJump = document.getElementById("btn-hop-jump");
  const meterFillEl = document.getElementById("hop-meter-fill");
  const meterLabelEl = document.getElementById("hop-meter-label");
  const flipBadgeEl = document.getElementById("hop-flip-badge");
  const meterWrapEl = document.getElementById("hop-jump-meter");

  let W = 640, H = 360, dpr = 1;
  let rafId = null, lastTime = 0;
  let activeView = false, running = false, paused = false;

  let score = 0, distance = 0, speed = 220;
  let stageProgress = 0; // Decoupled from score so tapping a landmark to jump there NEVER changes score!
  let groundY = 300, scrollX = 0;
  let spawnTimer = 1.8;
  let shakeTime = 0;
  let lastHitReason = "BIKE TRAIL BONK!";
  let landmarkIdx = 0;
  let prevLandmarkIdx = 0;
  let transitionAlpha = 1;
  let bannerText = "", bannerTimer = 0, bannerKey = "baker";
  const BANNER_DURATION = 3.6;
  let wheelSpin = 0;
  let pedalAngle = 0;
  let jumpBuffer = 0;
  let coyoteTimer = 0;

  // Variable-height jump hold & mid-air backflip state (generous airtime on hold!)
  const MAX_JUMP_HOLD = 0.36;
  const FLIP_DURATION = 0.50;
  let jumpHeld = false;
  let jumpHoldTimer = 0;
  let jumpPowerDisplay = 0;
  let backflipCount = 0;
  let lapCount = 0;
  let nightForced = null; // null = auto by lapCount >= 1; true/false for QA preview
  function isNightMode() { return nightForced !== null ? nightForced : lapCount >= 1; }

  const STAGE_SPAN = 185;
  const LANDMARKS = [
    { id: "baker",      short: "Baker Park", name: "Baker Park",             region: "Frederick, MD",  skyTop: "#7cc2f5", skyBot: "#eaf4fb", ground: "#1f242c", stripe: "#cbd5e1", surface: "blacksidewalk", obstacle: "bench" },
    { id: "downtown",   short: "Downtown",   name: "Downtown Frederick",     region: "Market St, MD",  skyTop: "#64b5f6", skyBot: "#e0f2fe", ground: "#1f242c", stripe: "#cbd5e1", surface: "blacksidewalk", obstacle: "hydrant" },
    { id: "carroll",    short: "Carroll Creek", name: "Carroll Creek",       region: "Frederick, MD",  skyTop: "#7b8eb8", skyBot: "#f6c9b8", ground: "#9a3b2c", stripe: "#d6b8a8", surface: "brick",         obstacle: "boat" },
    { id: "ud",         short: "UD Campus",  name: "University of Delaware", region: "Newark, DE",     skyTop: "#3b82f6", skyBot: "#dbeafe", ground: "#9a3b2c", stripe: "#facc15", surface: "brick",         obstacle: "youdee" },
    { id: "riverwalk",  short: "Riverwalk",  name: "Wilmington Riverwalk",   region: "Wilmington, DE", skyTop: "#4f9ad6", skyBot: "#d9eefc", ground: "#a38c73", stripe: "#e7e5e4", surface: "boardwalk",     obstacle: "piling" },
    { id: "rehoboth",   short: "Rehoboth",   name: "Rehoboth Boardwalk",     region: "Delaware",       skyTop: "#38bdf8", skyBot: "#bae6fd", ground: "#bfa07d", stripe: "#e5d3b3", surface: "boardwalk",     obstacle: "umbrella" },
    { id: "gettysburg", short: "Gettysburg", name: "Gettysburg Battlefield", region: "Pennsylvania",   skyTop: "#2563eb", skyBot: "#cfe7fb", ground: "#8c6239", stripe: "#65a30d", surface: "dirt",          obstacle: "cannon" },
    { id: "hershey",    short: "Hershey",    name: "Hersheypark",            region: "Pennsylvania",   skyTop: "#60a5fa", skyBot: "#e0f2fe", ground: "#cbd5e1", stripe: "#94a3b8", surface: "sidewalk",      obstacle: "kiss" },
  ];

  const OBSTACLE_DIMS = {
    bench:      { w: 72, h: 42, label: "Park Bench" },
    hydrant:    { w: 38, h: 52, label: "Fire Hydrant" },
    car:        { w: 108, h: 48, label: "Parked Car" },
    boat:       { w: 72, h: 54, label: "Solstice Boat" },
    youdee:     { w: 50, h: 72, label: "YoUDee Mascot" },
    piling:     { w: 38, h: 52, label: "Pier Piling" },
    umbrella:   { w: 62, h: 54, label: "Beach Umbrella" },
    cannon:     { w: 72, h: 46, label: "Cannon" },
    kiss:       { w: 54, h: 66, label: "Hershey's Kiss Mascot" },
    // Scenery-matched flying obstacles!
    tennisball: { w: 26, h: 26, label: "Stray Tennis Ball", flyer: true, lane: "low",  extraVx: 55 },
    goose:      { w: 54, h: 30, label: "Canada Goose",      flyer: true, lane: "low",  extraVx: 38 },
    heron:      { w: 58, h: 32, label: "Creek Heron",       flyer: true, lane: "high", extraVx: 24 },
    mallard:    { w: 46, h: 26, label: "Mallard Duck",      flyer: true, lane: "low",  extraVx: 34 },
    bluehen:    { w: 50, h: 30, label: "Blue Hen",          flyer: true, lane: "high", extraVx: 30 },
    frisbee:    { w: 42, h: 18, label: "Quad Frisbee",      flyer: true, lane: "high", extraVx: 50 },
    gull:       { w: 48, h: 26, label: "River Gull",        flyer: true, lane: "high", extraVx: 28 },
    golfball:   { w: 24, h: 24, label: "Mini-Golf Ball",    flyer: true, lane: "low",  extraVx: 60 },
    friesgull:  { w: 54, h: 30, label: "Fry-Thief Seagull", flyer: true, lane: "low",  extraVx: 36 },
    beachball:  { w: 38, h: 38, label: "Beach Ball",        flyer: true, lane: "low",  extraVx: 28 },
    kite:       { w: 44, h: 38, label: "Boardwalk Kite",    flyer: true, lane: "high", extraVx: 20 },
    hawk:       { w: 56, h: 28, label: "Battlefield Hawk",  flyer: true, lane: "high", extraVx: 34 },
    cannonball: { w: 28, h: 28, label: "Cannonball",        flyer: true, lane: "low",  extraVx: 72 },
    reeses:     { w: 40, h: 36, label: "Reese's Cup",       flyer: true, lane: "high", extraVx: 28 },
    minikiss:   { w: 34, h: 34, label: "Flying Mini-Kiss",  flyer: true, lane: "low",  extraVx: 36 },
    twizzler:   { w: 52, h: 18, label: "Twizzler Whip",     flyer: true, lane: "high", extraVx: 42 },
    balloon:    { w: 34, h: 46, label: "Chocolate Balloon", flyer: true, lane: "high", extraVx: 14 },
    pretzel:    { w: 38, h: 32, label: "Flying Pretzel",    flyer: true, lane: "low",  extraVx: 42 },
  };

  const player = { x: 76, y: 0, w: 94, h: 99, vy: 0, onGround: true, squash: 0, flipped: false, flipTime: 0, flipAngle: 0, airFlips: 0, spinVel: 0, flipActive: false };
  let obstacles = [], particles = [], floaters = [], clouds = [];
  let bgCanvas = null, bgCtx = null;
  let spawnCounter = 0;
  let flyerCycle = 0;

  const bikeImg = new Image();
  bikeImg.src = window.Seasons ? window.Seasons.asset("assets/sprites-full/bike.webp") : "assets/sprites-full/bike.webp";

  function displayLandmarkName(lm) {
    return lm.name;
  }

  function jumpToLandmark(idx) {
    const i = Math.max(0, Math.min(LANDMARKS.length - 1, idx));
    if (i === landmarkIdx && transitionAlpha >= 1) return;
    prevLandmarkIdx = landmarkIdx;
    landmarkIdx = i;
    stageProgress = lapCount * STAGE_SPAN * LANDMARKS.length + i * STAGE_SPAN + 1;
    transitionAlpha = 0;
    const lm = LANDMARKS[i];
    bannerKey = lm.id;
    bannerText = displayLandmarkName(lm).toUpperCase();
    bannerTimer = BANNER_DURATION;
    if (window.Music && window.Music.setHopRegion) window.Music.setHopRegion(bannerKey);
    window.SFX.unlock();
    window.SFX.tap();
    obstacles = obstacles.filter((o) => o.x < W * 0.45);
    spawnTimer = Math.max(spawnTimer, 1.15);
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
    mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!bgCanvas) {
      bgCanvas = document.createElement("canvas");
      bgCtx = bgCanvas.getContext("2d");
    }
    bgCanvas.width = canvas.width;
    bgCanvas.height = canvas.height;
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    groundY = H - 56;
    player.x = W < 520 ? 34 : 92;
    player.w = W < 520 ? 84 : 104;
    player.h = W < 520 ? 89 : 110;
    if (player.onGround || player.y > groundY) player.y = groundY;
    if (!clouds.length) initBg();
  }

  function updateJumpMeter() {
    if (!meterFillEl || !meterLabelEl || !flipBadgeEl || !meterWrapEl) return;
    if (!running) {
      meterFillEl.style.width = "0%";
      meterLabelEl.textContent = "HOLD TO JUMP HIGHER · TAP MID-AIR TO MULTI-FLIP";
      flipBadgeEl.textContent = "↻ READY";
      meterWrapEl.dataset.state = "idle";
      return;
    }
    if (player.onGround) {
      meterFillEl.style.width = "0%";
      meterLabelEl.textContent = "JUMP POWER · HOLD FOR HEIGHT";
      flipBadgeEl.textContent = "↻ READY";
      meterWrapEl.dataset.state = "ground";
    } else if (jumpHeld && jumpHoldTimer > 0 && player.vy < 0 && !player.flipActive) {
      const pct = Math.round(jumpPowerDisplay * 100);
      meterFillEl.style.width = `${pct}%`;
      meterLabelEl.textContent = `BOOSTING JUMP · ${pct}%`;
      flipBadgeEl.textContent = "↻ READY";
      meterWrapEl.dataset.state = "charging";
    } else if (!player.flipActive) {
      meterFillEl.style.width = `${Math.round(jumpPowerDisplay * 100)}%`;
      meterLabelEl.textContent = "TAP MID-AIR TO BACKFLIP!";
      flipBadgeEl.textContent = "↻ FLIP!";
      meterWrapEl.dataset.state = "flip-ready";
    } else if (player.spinVel > 0) {
      const target = -player.airFlips * Math.PI * 2;
      const rem = Math.max(0, Math.abs(target - player.flipAngle));
      const pct = Math.min(100, Math.round((rem / (Math.PI * 2)) * 100));
      meterFillEl.style.width = `${pct}%`;
      meterLabelEl.textContent = `${player.airFlips}× FLIPPING · LAND UPRIGHT!`;
      flipBadgeEl.textContent = `↻ ${player.airFlips}× FLIP`;
      meterWrapEl.dataset.state = "flipping";
    } else {
      meterFillEl.style.width = "100%";
      meterLabelEl.textContent = `UPRIGHT! TAP FOR ${player.airFlips + 1}× OR LAND`;
      flipBadgeEl.textContent = `↻ ${player.airFlips}× OK!`;
      meterWrapEl.dataset.state = "flip-ready";
    }
  }

  function updatePauseUI() {
    if (btnPause) {
      btnPause.textContent = paused ? "▶ Resume" : "⏸ Pause";
      btnPause.setAttribute("aria-pressed", paused ? "true" : "false");
      btnPause.classList.toggle("is-paused", paused);
      btnPause.disabled = !running;
    }
    if (pauseOverlay) pauseOverlay.hidden = !paused;
  }

  function setPaused(next) {
    if (!running || !activeView) return;
    paused = Boolean(next);
    if (paused) {
      jumpHeld = false;
      jumpHoldTimer = 0;
    } else {
      lastTime = 0; // Prevent dt spike on resume
    }
    window.SFX.unlock();
    window.SFX.tap();
    if (window.Music && window.Music.setDuck) window.Music.setDuck(paused);
    updatePauseUI();
  }

  function togglePause() {
    setPaused(!paused);
  }

  function updateHUD() {
    const lm = curLandmark();
    scoreEl.textContent = String(Math.floor(score));
    bestEl.textContent = String(window.ArcadeApp.getBest("hop"));
    if (zoneEl) zoneEl.textContent = displayLandmarkName(lm);
    updateProgressUI();
    updateJumpMeter();
    updatePauseUI();
  }

  function resetState() {
    paused = false;
    score = 0; distance = 0; stageProgress = 0; lapCount = 0; nightForced = null;
    speed = W < 520 ? 186 : 212;
    spawnTimer = 2.05;
    spawnCounter = 0;
    shakeTime = 0;
    jumpBuffer = 0; coyoteTimer = 0;
    jumpHeld = false; jumpHoldTimer = 0; jumpPowerDisplay = 0; backflipCount = 0;
    landmarkIdx = 0; prevLandmarkIdx = 0; transitionAlpha = 1;
    bannerKey = "baker";
    bannerText = LANDMARKS[0].name.toUpperCase();
    bannerTimer = BANNER_DURATION;
    player.y = groundY; player.vy = 0; player.onGround = true; player.squash = 0;
    player.flipped = false; player.flipActive = false; player.flipTime = 0; player.flipAngle = 0;
    player.airFlips = 0; player.spinVel = 0;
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

  function triggerBackflip() {
    if (player.onGround) return false;
    // Allow chaining another flip once at least 42% through the previous flip (prevents accidental instant double-tap)
    if (player.flipActive && player.spinVel > 0 && player.flipTime < FLIP_DURATION * 0.42) {
      return false;
    }
    player.flipped = true;
    player.flipActive = true;
    player.airFlips += 1;
    player.flipTime = 0;
    player.spinVel = (Math.PI * 2) / (player.airFlips === 1 ? FLIP_DURATION : FLIP_DURATION * 0.94);
    jumpHoldTimer = 0;
    backflipCount += 1;
    // Diminishing hangtime boost per stacked flip creates thrilling risk/reward!
    const boost = player.airFlips === 1
      ? (W < 520 ? 375 : 395)
      : player.airFlips === 2
        ? (W < 520 ? 225 : 245)
        : (W < 520 ? 120 : 135);
    player.vy = Math.min(player.vy * 0.22, 0) - boost;
    player.squash = -0.14;
    window.SFX.coin();
    burst(player.x + player.w * 0.5, player.y - player.h * 0.45, "#00b8d9", 8);
    burst(player.x + player.w * 0.5, player.y - player.h * 0.45, "#ffc629", 6);
    const label = player.airFlips === 1 ? "BACKFLIP!" : `${player.airFlips}× BACKFLIP!`;
    const color = player.airFlips >= 3 ? "#fb7185" : player.airFlips === 2 ? "#ffc629" : "#00e5ff";
    addFloater(player.x + player.w * 0.55, Math.max(52, player.y - player.h - 14), label, color);
    updateJumpMeter();
    return true;
  }

  function pressJump() {
    if (!running || paused || !activeView) return;
    window.SFX.unlock();
    jumpHeld = true;
    // Every subsequent mid-air tap attempts to start or stack a backflip!
    if (!player.onGround && coyoteTimer <= 0) {
      triggerBackflip();
      return;
    }
    jumpBuffer = 0.16;
    executeJumpIfAllowed();
  }

  function releaseJump() {
    jumpHeld = false;
    jumpHoldTimer = 0;
  }

  function executeJumpIfAllowed() {
    if (jumpBuffer > 0 && (player.onGround || coyoteTimer > 0)) {
      // Base crisp hop — holding the press boosts upward for up to MAX_JUMP_HOLD (0.28s)
      player.vy = -(W < 520 ? 485 : 515);
      player.onGround = false;
      coyoteTimer = 0;
      jumpBuffer = 0;
      jumpHoldTimer = MAX_JUMP_HOLD;
      jumpPowerDisplay = 0.22;
      player.flipped = false;
      player.flipActive = false;
      player.flipTime = 0;
      player.flipAngle = 0;
      player.airFlips = 0;
      player.spinVel = 0;
      player.squash = -0.15;
      window.SFX.jump();
      burst(player.x + player.w * 0.35, groundY, "#ffffff", 6);
      updateJumpMeter();
    }
  }

  function getLandmarkFlyers(lm) {
    if (lm.id === "baker") return ["tennisball", "goose"];
    if (lm.id === "downtown") return ["pretzel"]; // Only spawns directly in front of Pretzel & Pizza Creations!
    if (lm.id === "carroll") return ["heron", "mallard"];
    if (lm.id === "ud") return ["bluehen", "frisbee"];
    if (lm.id === "riverwalk") return ["gull", "golfball"];
    if (lm.id === "rehoboth") return ["friesgull", "beachball", "kite"];
    if (lm.id === "gettysburg") return ["hawk"]; // Cannonballs are fired directly by cannons!
    if (lm.id === "hershey") return ["reeses", "twizzler", "balloon"];
    return [];
  }

  function getPretzelStoreScreenX() {
    // Pretzel & Pizza Creations center sits at x + 583 inside Downtown Frederick tileW = 2800!
    const tileW = 2800;
    const off = -(scrollX * 0.22) % tileW;
    for (let tx = off - tileW; tx < W + tileW; tx += tileW) {
      const sx = tx + 583;
      if (sx >= W * 0.44 && sx <= W * 0.96) return sx;
    }
    return null;
  }

  function makeFlyerObj(kind, lm, xOverride) {
    const d = OBSTACLE_DIMS[kind];
    const isHigh = d.lane === "high";
    const baseY = isHigh
      ? Math.max(36, groundY - player.h - d.h - 18) // Clearly above Steve's grounded helmet!
      : Math.max(groundY - d.h - 18, groundY - 62); // Easy, readable short-hop height!
    return {
      kind, w: d.w, h: d.h, label: d.label,
      flyer: true, lane: d.lane, extraVx: d.extraVx || 28,
      baseY, phase: Math.random() * Math.PI * 2,
      x: typeof xOverride === "number" ? xOverride : W + 40,
      y: baseY,
      reason: `CLIPPED BY A ${d.label.toUpperCase()} AT ${lm.name.toUpperCase()}!`,
    };
  }

  function spawnObstacle() {
    spawnCounter += 1;
    const lm = curLandmark();
    if (lm.id === "downtown") {
      // ONLY spawn a pretzel right in front of Pretzel & Pizza Creations (one per pass!)
      const storeX = getPretzelStoreScreenX();
      const hasPretzel = obstacles.some((o) => o.kind === "pretzel");
      if (storeX !== null && !hasPretzel) {
        obstacles.push(makeFlyerObj("pretzel", lm, storeX - OBSTACLE_DIMS.pretzel.w * 0.5));
        return;
      }
    } else {
      const flyers = getLandmarkFlyers(lm);
      const flyerChance = lapCount >= 1 ? 0.42 : 0.30; // Gentler on Lap 1!
      if (flyers.length > 0 && Math.random() < flyerChance) {
        const fKind = flyers[flyerCycle % flyers.length];
        flyerCycle += 1;
        obstacles.push(makeFlyerObj(fKind, lm));
        return;
      }
    }
    // Downtown Frederick mixes classic fire hydrants with parked sedans!
    let kind = lm.obstacle;
    if (lm.id === "downtown" && spawnCounter % 2 === 0) {
      kind = "car";
    }
    const d = OBSTACLE_DIMS[kind];
    const obs = {
      kind, w: d.w, h: d.h, label: d.label,
      x: W + 38, y: groundY - d.h,
      reason: `HIT A ${d.label.toUpperCase()} AT ${lm.name.toUpperCase()}!`,
    };
    if (kind === "kiss") {
      obs.phase = Math.random() * Math.PI * 2;
      obs.walkMode = Math.random() < 0.5 ? "charge" : "pace";
      obs.walkSpeed = (lapCount >= 1 ? 1.25 : 0.92) * (obs.walkMode === "charge" ? (36 + Math.random() * 24) : (44 + Math.random() * 22));
    } else if (kind === "youdee") {
      obs.phase = Math.random() * Math.PI * 2;
      obs.walkSpeed = (lapCount >= 1 ? 48 : 30) + Math.random() * 18;
    } else if (kind === "car") {
      const carPalette = ["#dc2626", "#2563eb", "#0f766e", "#f59e0b", "#64748b"];
      obs.carColor = carPalette[spawnCounter % carPalette.length];
    } else if (kind === "cannon") {
      obs.fired = false;
      obs.flashTimer = 0;
      obs.shotMode = Math.random() < 0.45 ? "high" : "low";
      obs.elevAngle = obs.shotMode === "high" ? 0.34 : 0.05;
    }
    obstacles.push(obs);
  }

  function getPlayerBox() {
    return { x: player.x + 22, y: player.y - player.h + 18, w: player.w - 44, h: player.h - 24 };
  }

  function hits(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function endGame() {
    running = false;
    paused = false;
    jumpHeld = false;
    jumpHoldTimer = 0;
    shakeTime = 0.28;
    window.SFX.over();
    const finalScore = Math.floor(score);
    const isBest = window.ArcadeApp.recordBest("hop", finalScore);
    const lm = curLandmark();
    overKickerEl.textContent = isBest ? "NEW PERSONAL BEST!" : lastHitReason;
    finalScoreEl.textContent = String(finalScore);
    finalBestEl.textContent = String(window.ArcadeApp.getBest("hop"));
    const flipBit = backflipCount > 0 ? ` · Pulled off ${backflipCount} backflip${backflipCount === 1 ? "" : "s"}!` : "";
    const lapBit = lapCount >= 1 ? ` · Reached Night Lap ${lapCount + 1}!` : "";
    overQuoteEl.textContent = `Pedaled all the way to ${lm.name} (${lm.region}) in his ASICS & bicyclist gloves!${flipBit}${lapBit}`;
    overOverlay.hidden = false;
    updateHUD();
  }

  function step(dt) {
    if (paused) return;
    if (!running) { scrollX += 34 * dt; wheelSpin += dt * 3.5; pedalAngle += dt * 3.5; return; }
    // Easier first lap through all 8 stages; faster, punchier Night Lap after completing one cycle!
    const lapBoost = Math.min(2, lapCount) * 85;
    const maxSpeed = (W < 520 ? 340 : 385) + lapBoost;
    const accel = lapCount >= 1 ? 6.4 : 2.3;
    speed = Math.min(maxSpeed, speed + dt * accel);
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
    if (player.onGround) coyoteTimer = 0.10;
    else if (coyoteTimer > 0) coyoteTimer = Math.max(0, coyoteTimer - dt);

    if (transitionAlpha < 1) transitionAlpha = Math.min(1, transitionAlpha + dt * 0.42);

    const newLap = Math.floor(stageProgress / (STAGE_SPAN * LANDMARKS.length));
    if (newLap > lapCount) {
      lapCount = newLap;
      addFloater(W * 0.5, Math.max(76, groundY - 128), `🌙 NIGHT LAP ${lapCount + 1}! FASTER!`, "#fde047");
      window.SFX.gold();
      speed = Math.min(maxSpeed, speed + 55);
    }

    const newIdx = Math.floor(stageProgress / STAGE_SPAN) % LANDMARKS.length;
    if (newIdx !== landmarkIdx) {
      prevLandmarkIdx = landmarkIdx;
      landmarkIdx = newIdx;
      transitionAlpha = 0;
      const lm = LANDMARKS[newIdx];
      bannerKey = lm.id;
      bannerText = displayLandmarkName(lm).toUpperCase();
      bannerTimer = BANNER_DURATION;
      if (window.Music && window.Music.setHopRegion) window.Music.setHopRegion(bannerKey);
      window.SFX.coin();
    }

    executeJumpIfAllowed();

    // Balanced variable-height jump hold boost — big soaring airtime without hitting the ceiling!
    if (!player.onGround && jumpHeld && jumpHoldTimer > 0 && player.vy < 0 && !player.flipActive) {
      const holdSlice = Math.min(dt, jumpHoldTimer);
      jumpHoldTimer -= holdSlice;
      const liftRatio = 1 - jumpHoldTimer / MAX_JUMP_HOLD;
      jumpPowerDisplay = Math.min(1, 0.20 + liftRatio * 0.80);
      player.vy -= 940 * holdSlice;
    }

    // Continuous stacked backflip rotation — snaps cleanly upright on each completed flip
    if (player.flipActive && player.spinVel > 0) {
      player.flipTime += dt;
      const targetAngle = -player.airFlips * Math.PI * 2;
      player.flipAngle -= player.spinVel * dt;
      if (player.flipAngle <= targetAngle) {
        player.flipAngle = targetAngle;
        player.spinVel = 0;
      }
    }

    const gravity = player.flipActive ? 1200 : (jumpHeld && player.vy < 140 ? 1350 : 1580);
    player.vy += gravity * dt;
    player.y += player.vy * dt;

    // Soft ceiling so Steve's head never leaves the viewport on max hold + multi-flips
    const minY = Math.min(groundY - 40, Math.max(player.h * 0.72, 48));
    if (player.y < minY) {
      player.y = minY;
      if (player.vy < 0) player.vy = 0;
    }

    if (player.y >= groundY) {
      if (!player.onGround) {
        if (player.flipActive) {
          const TWO_PI = Math.PI * 2;
          const mod = ((player.flipAngle % TWO_PI) + TWO_PI) % TWO_PI;
          const offUpright = Math.min(mod, TWO_PI - mod);
          if (offUpright > 1.05) {
            player.y = groundY;
            player.onGround = true;
            player.spinVel = 0;
            lastHitReason = player.airFlips >= 2
              ? `CRASHED ON ${player.airFlips}× FLIP!`
              : "LANDED UPSIDE-DOWN MID-FLIP!";
            burst(player.x + player.w * 0.5, groundY - 12, "#ff5c35", 20);
            burst(player.x + player.w * 0.5, groundY - 12, "#ffc629", 10);
            endGame();
            return;
          }
          if (player.airFlips >= 2) {
            addFloater(player.x + player.w * 0.55, Math.max(58, groundY - player.h - 14), `STOMPED ${player.airFlips}×!`, "#4ade80");
            burst(player.x + player.w * 0.5, groundY, "#4ade80", 12);
          }
        }
        player.squash = 0.14;
        burst(player.x + player.w * 0.45, groundY, "#ffe08a", player.flipActive ? 8 : 4);
      }
      player.y = groundY; player.vy = 0; player.onGround = true;
      player.flipped = false; player.flipActive = false; player.flipTime = 0; player.flipAngle = 0;
      player.airFlips = 0; player.spinVel = 0;
      jumpHoldTimer = 0; jumpPowerDisplay = 0;
      executeJumpIfAllowed();
    }
    player.squash *= Math.pow(0.04, dt);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      const baseGap = Math.max(0.95, 2.38 - (speed - 190) * 0.0036);
      const easeMult = lapCount === 0 ? 1.24 : 0.88; // Generous Lap 1, spicier Night Lap 2+!
      if (landmarkIdx <= 1) {
        spawnTimer = baseGap * easeMult + Math.random() * 0.52;
      } else if (landmarkIdx <= 5) {
        const r = Math.random();
        if (r < 0.25) spawnTimer = Math.max(0.84, baseGap * easeMult * 0.78);
        else if (r < 0.72) spawnTimer = baseGap * easeMult + Math.random() * 0.52;
        else spawnTimer = baseGap * easeMult * 1.28 + Math.random() * 0.45;
      } else {
        const r = Math.random();
        if (r < 0.34) spawnTimer = Math.max(0.76, baseGap * easeMult * 0.66);
        else if (r < 0.70) spawnTimer = baseGap * easeMult * 0.92 + Math.random() * 0.42;
        else spawnTimer = baseGap * easeMult * 1.32 + Math.random() * 0.58;
      }
    }

    for (const c of clouds) {
      c.x -= speed * 0.07 * dt;
      if (c.x < -120) { c.x = W + 40 + Math.random() * 80; c.y = 26 + Math.random() * 72; }
    }

    const pBox = getPlayerBox();
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      let moveX = speed;
      if (o.kind === "kiss") {
        o.phase = (o.phase || 0) + dt * 8.5;
        const extraVx = o.walkMode === "charge"
          ? o.walkSpeed * (0.65 + 0.35 * Math.sin(o.phase * 0.5))
          : Math.sin(o.phase * 0.38) * o.walkSpeed;
        moveX += extraVx;
      } else if (o.kind === "youdee") {
        o.phase = (o.phase || 0) + dt * 7.8;
        moveX += (o.walkSpeed || 34);
      } else if (o.kind === "cannon") {
        if (o.flashTimer > 0) o.flashTimer = Math.max(0, o.flashTimer - dt);
        // Fire a whistling cannonball LEFT toward Steve once cannon is nicely visible on screen!
        if (!o.fired && o.x < W * 0.88 && o.x > player.x + 210) {
          o.fired = true;
          o.flashTimer = 0.28;
          const isHigh = o.shotMode === "high";
          const elev = typeof o.elevAngle === "number" ? o.elevAngle : (isHigh ? 0.34 : 0.05);
          const muzX = o.x + 30 - Math.cos(elev) * 34;
          const muzY = o.y + 24 - Math.sin(elev) * 34;
          const d = OBSTACLE_DIMS.cannonball;
          const ball = {
            kind: "cannonball", w: d.w, h: d.h, label: "Cannonball",
            flyer: true, lane: isHigh ? "high" : "low",
            shotMode: isHigh ? "high" : "low",
            extraVx: (lapCount >= 1 ? 112 : 84) + (isHigh ? 14 : 0),
            baseY: muzY - d.h * 0.5, phase: 0,
            x: muzX - d.w * 0.5, y: muzY - d.h * 0.5,
            reason: isHigh ? "CLIPPED BY A HIGH-ARC CANNONBALL!" : "HIT BY A CANNONBALL AT GETTYSBURG!",
          };
          obstacles.push(ball);
          burst(muzX, muzY, "#f8fafc", 10);
          burst(muzX, muzY, "#fbbf24", 6);
          addFloater(muzX + 10, muzY - 18, isHigh ? "HIGH SHOT!" : "BOOM!", isHigh ? "#fb923c" : "#fde047");
          window.SFX.hit();
        }
      } else if (o.deflected) {
        o.x += (o.vx || 420) * dt;
        o.y += (o.vy || -180) * dt;
        o.vy = (o.vy || -180) + 460 * dt;
        if (Math.random() < 0.65) {
          particles.push({ x: o.x + o.w * 0.5, y: o.y + o.h * 0.5, vx: -60 - Math.random() * 60, vy: (Math.random() - 0.5) * 60, r: 3.5, color: "#fde047", life: 0.25, age: 0 });
        }
        if (o.x > W + 90 || o.y > H + 60) { obstacles.splice(i, 1); }
        continue;
      } else if (o.flyer) {
        o.phase = (o.phase || 0) + dt * (o.kind === "tennisball" || o.kind === "golfball" || o.kind === "beachball" ? 7.2 : 6.0);
        moveX += (o.extraVx || 28);
        if (o.kind === "tennisball" || o.kind === "golfball" || o.kind === "beachball") {
          const bounceH = o.kind === "beachball" ? 42 : 34;
          o.y = groundY - o.h - Math.abs(Math.sin(o.phase * 0.8)) * bounceH;
        } else if (o.kind === "cannonball") {
          const arcH = o.shotMode === "high" ? 96 : 22;
          o.y = Math.max(24, o.baseY - Math.sin(Math.min(Math.PI, o.phase * 0.28)) * arcH);
        } else if (o.lane === "high") {
          o.y = Math.min(groundY - player.h - o.h - 10, o.baseY + Math.sin(o.phase * 0.7) * 9);
        } else {
          o.y = o.baseY + Math.sin(o.phase * 0.85) * 8;
        }
      }
      if (o.bounceAnim && o.bounceAnim > 0) o.bounceAnim = Math.max(0, o.bounceAnim - dt);
      o.x -= moveX * dt;
      if (o.x + o.w < -60) { obstacles.splice(i, 1); continue; }
      const oBox = (o.kind === "kiss" || o.kind === "youdee")
        ? { x: o.x + 10, y: o.y + 16, w: o.w - 20, h: o.h - 18 }
        : o.kind === "car"
          ? { x: o.x + 8, y: o.y + 10, w: o.w - 16, h: o.h - 12 }
          : o.flyer
            ? { x: o.x + 5, y: o.y + 4, w: o.w - 10, h: o.h - 8 }
            : { x: o.x + 8, y: o.y + 8, w: o.w - 16, h: o.h - 10 };
      if (hits(pBox, oBox)) {
        // Rehoboth Boardwalk: landing on top of a beach umbrella gives a fun extra bounce!
        if (o.kind === "umbrella" && !o.bounced && player.vy >= -40 && (player.y - player.h * 0.22) <= o.y + o.h * 0.62) {
          o.bounced = true;
          o.bounceAnim = 0.45;
          player.y = Math.min(player.y, o.y + 6);
          player.vy = -(W < 520 ? 550 : 595);
          player.onGround = false;
          player.flipped = false;
          player.flipActive = false;
          player.airFlips = 0;
          player.spinVel = 0;
          player.squash = -0.22;
          jumpHoldTimer = MAX_JUMP_HOLD * 0.35;
          score += 25;
          window.SFX.jump();
          window.SFX.coin();
          burst(o.x + o.w * 0.5, o.y + 8, "#fde047", 12);
          burst(o.x + o.w * 0.5, o.y + 8, "#ef4444", 8);
          addFloater(o.x + o.w * 0.5, o.y - 16, "BOING! +25", "#38bdf8");
          continue;
        }
        // Gettysburg Battlefield: flipping into a cannonball ricochets it back right!
        if (o.kind === "cannonball" && !o.deflected && player.flipActive) {
          o.deflected = true;
          o.vx = Math.max(410, speed * 1.55);
          o.vy = -210;
          score += 50;
          shakeTime = 0.12;
          window.SFX.coin();
          burst(o.x + o.w * 0.5, o.y + o.h * 0.5, "#fde047", 16);
          burst(o.x + o.w * 0.5, o.y + o.h * 0.5, "#ffffff", 10);
          addFloater(o.x + o.w * 0.5, o.y - 18, "RICOCHET! +50", "#fde047");
          continue;
        }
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
    const night = isNightMode();
    ctx.save();
    ctx.globalAlpha = alpha;

    const g = ctx.createLinearGradient(0, 0, 0, groundY);
    if (night) {
      g.addColorStop(0, "#090f26");
      g.addColorStop(0.6, "#172554");
      g.addColorStop(1, "#312e81");
    } else {
      g.addColorStop(0, lm.skyTop); g.addColorStop(1, lm.skyBot);
    }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, groundY);

    if (night) {
      // Twinkling night sky stars!
      const tw = performance.now() * 0.002;
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 137.5) % Math.max(200, W));
        const sy = 14 + ((i * 61.3) % Math.max(60, groundY * 0.58));
        const br = 0.45 + 0.55 * Math.sin(tw + i * 1.7);
        ctx.fillStyle = `rgba(254, 249, 195, ${br.toFixed(2)})`;
        ctx.beginPath(); ctx.arc(sx, sy, (i % 5 === 0 ? 1.8 : 1.1), 0, Math.PI * 2); ctx.fill();
      }
      // Glowing full moon
      ctx.save();
      ctx.shadowColor = "#fef08a"; ctx.shadowBlur = 24;
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath(); ctx.arc(W - 76, 52, 20, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = lm.id === "carroll" ? "#fed7aa" : "#fde047";
      ctx.strokeStyle = "rgba(20,18,29,0.5)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(W - 76, 54, lm.id === "carroll" ? 20 : 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    for (const c of clouds) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s);
      ctx.fillStyle = night
        ? "rgba(71,85,105,0.36)"
        : lm.id === "carroll" ? "rgba(255,220,210,0.55)" : "rgba(255,255,255,0.88)";
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.arc(16, -7, 20, 0, Math.PI * 2); ctx.arc(36, -1, 15, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Wide uncrowded parallax strips across all 8 standalone landmarks!
    const tileW = lm.id === "baker" ? 2580
      : lm.id === "downtown" ? 2800
      : lm.id === "hershey" ? 2180
      : lm.id === "rehoboth" ? 2600
      : lm.id === "gettysburg" ? 1280
      : lm.id === "ud" ? 2080
      : lm.id === "riverwalk" ? 1220
      : 480;
    const off = -(scrollX * 0.22) % tileW;
    for (let x = off - tileW; x < W + tileW; x += tileW) {
      if (lm.id === "baker") {
        // Ordered Baker Park tour:
        // 1. Armory · 2. Bandshell · 3. Clock Tower (Carillon) · 4. Picnic Tables
        // 5. Community Pool · 6. Tennis Courts · 7. Culler Lake · 8. Covered Bridge · 9. Schifferstadt Museum

        // Lush mowed Baker Park lawn base strip
        ctx.fillStyle = "#4d7c0f"; ctx.fillRect(x, groundY - 22, tileW, 22);
        ctx.fillStyle = "#65a30d";
        for (let gx = 0; gx < tileW; gx += 64) ctx.fillRect(x + gx, groundY - 22, 32, 22);

        // --- 1. FREDERICK ARMORY (16..270: buff stone castle, twin octagonal crenellated turrets, twin white stairs, arched entry) ---
        ctx.fillStyle = "#b8a37f"; ctx.strokeStyle = "#3f3629"; ctx.lineWidth = 1.8;
        ctx.fillRect(x + 28, groundY - 122, 224, 122); ctx.strokeRect(x + 28, groundY - 122, 224, 122);
        // Subtle sandstone ashlar courses
        ctx.fillStyle = "rgba(92,74,50,0.18)";
        for (let sy = groundY - 114; sy < groundY - 4; sy += 12) ctx.fillRect(x + 30, sy, 220, 1.5);
        // Crenellated wing parapets
        ctx.fillStyle = "#a8916b";
        for (let mx = 28; mx <= 232; mx += 22) { ctx.fillRect(x + mx, groundY - 134, 13, 12); ctx.strokeRect(x + mx, groundY - 134, 13, 12); }
        // Side wing tall dark windows (3 rows × 2 wings)
        ctx.fillStyle = "#1e293b";
        for (const wx of [44, 68, 200, 224]) {
          for (const wy of [groundY - 108, groundY - 78, groundY - 48]) {
            ctx.fillRect(x + wx, wy, 12, 20);
            ctx.fillStyle = "#e7e5e4"; ctx.fillRect(x + wx - 1, wy - 2, 14, 2.5);
            ctx.fillStyle = "#1e293b";
          }
        }
        // Center recessed bay + upper arched entry
        ctx.fillStyle = "#9d8763"; ctx.fillRect(x + 114, groundY - 114, 52, 114);
        ctx.fillStyle = "#4b3828"; ctx.fillRect(x + 122, groundY - 82, 36, 26);
        ctx.fillStyle = "#d6cbb6"; ctx.fillRect(x + 116, groundY - 94, 48, 8);
        ctx.fillStyle = "#5c4a36"; ctx.font = "800 5.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("ARMORY", x + 140, groundY - 88);
        // Twin octagonal crenellated turrets flanking entrance!
        for (const tx of [88, 162]) {
          ctx.fillStyle = "#c2ae89"; ctx.strokeStyle = "#3f3629"; ctx.lineWidth = 1.8;
          ctx.fillRect(x + tx, groundY - 150, 30, 150); ctx.strokeRect(x + tx, groundY - 150, 30, 150);
          ctx.fillStyle = "#a38d68"; ctx.fillRect(x + tx + 21, groundY - 150, 9, 150);
          ctx.fillStyle = "#b8a37f";
          for (let bm = 0; bm <= 20; bm += 10) { ctx.fillRect(x + tx + bm - 1, groundY - 160, 8, 10); ctx.strokeRect(x + tx + bm - 1, groundY - 160, 8, 10); }
          ctx.fillStyle = "#1e293b";
          for (const wy of [groundY - 134, groundY - 102, groundY - 70]) ctx.fillRect(x + tx + 9, wy, 10, 19);
        }
        // Curved canopy + warm wooden double doors + flanking white stone staircases
        ctx.fillStyle = "#78716c"; ctx.beginPath(); ctx.moveTo(x + 114, groundY - 38); ctx.quadraticCurveTo(x + 140, groundY - 52, x + 166, groundY - 38); ctx.lineTo(x + 166, groundY - 34); ctx.lineTo(x + 114, groundY - 34); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#9a6b3d"; ctx.strokeStyle = "#3f2e1f"; ctx.fillRect(x + 125, groundY - 34, 30, 34); ctx.strokeRect(x + 125, groundY - 34, 30, 34);
        ctx.fillStyle = "#3f2e1f"; ctx.fillRect(x + 139.5, groundY - 34, 1.5, 34);
        // White stepped exterior staircases
        ctx.fillStyle = "#e7e5e4"; ctx.strokeStyle = "#78716c"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x + 118, groundY - 32); ctx.lineTo(x + 96, groundY); ctx.lineTo(x + 118, groundY); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 162, groundY - 32); ctx.lineTo(x + 184, groundY); ctx.lineTo(x + 162, groundY); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Tiny maroon welcome boards flanking door
        ctx.fillStyle = "#881337"; ctx.fillRect(x + 118, groundY - 22, 6, 12); ctx.fillRect(x + 156, groundY - 22, 6, 12);
        // Flanking evergreens on left
        ctx.fillStyle = "#166534"; ctx.beginPath(); ctx.moveTo(x + 18, groundY - 46); ctx.lineTo(x + 6, groundY); ctx.lineTo(x + 30, groundY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#15803d"; ctx.beginPath(); ctx.moveTo(x + 34, groundY - 34); ctx.lineTo(x + 24, groundY); ctx.lineTo(x + 44, groundY); ctx.closePath(); ctx.fill();

        // Transition tree
        drawFallTree(x + 294, groundY - 12, 72, [[0,-16,22,"#15803d"],[-16,-2,18,"#4d7c0f"],[16,-4,18,"#166534"],[0,-32,16,"#65a30d"]]);

        // --- 2. BAKER PARK BANDSHELL (314..594: stone side wings, tall pale frame, blue acoustic shell, purple concert banner, seating) ---
        // Framing park trees
        drawFallTree(x + 324, groundY - 12, 76, [[0,-16,24,"#166534"],[-18,-2,20,"#4d7c0f"],[18,-4,18,"#15803d"]]);
        drawFallTree(x + 584, groundY - 12, 78, [[0,-16,24,"#15803d"],[-18,-2,20,"#4d7c0f"],[18,-4,18,"#166534"]]);
        // Low stone side wing walls
        ctx.fillStyle = "#9ca3af"; ctx.strokeStyle = "#4b5563"; ctx.lineWidth = 1.6;
        ctx.fillRect(x + 332, groundY - 96, 56, 86); ctx.strokeRect(x + 332, groundY - 96, 56, 86);
        ctx.fillRect(x + 520, groundY - 96, 56, 86); ctx.strokeRect(x + 520, groundY - 96, 56, 86);
        ctx.fillStyle = "rgba(55,65,81,0.22)";
        for (let sy = groundY - 88; sy < groundY - 12; sy += 10) { ctx.fillRect(x + 334, sy, 52, 1.5); ctx.fillRect(x + 522, sy, 52, 1.5); }
        // Outer pale concrete bandshell frame
        ctx.fillStyle = "#e5e7eb"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
        ctx.fillRect(x + 388, groundY - 150, 132, 140); ctx.strokeRect(x + 388, groundY - 150, 132, 140);
        // Deep royal-blue interior acoustic shell dome
        const bsGrad = ctx.createLinearGradient(0, groundY - 144, 0, groundY - 46);
        bsGrad.addColorStop(0, "#1d4ed8"); bsGrad.addColorStop(0.55, "#2563eb"); bsGrad.addColorStop(1, "#1e3a8a");
        ctx.fillStyle = bsGrad;
        ctx.beginPath(); ctx.arc(x + 454, groundY - 62, 60, Math.PI, 0); ctx.lineTo(x + 514, groundY - 46); ctx.lineTo(x + 394, groundY - 46); ctx.closePath(); ctx.fill();
        // Signature white/silver arched acoustic proscenium rib
        ctx.strokeStyle = "#f1f5f9"; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(x + 454, groundY - 62, 60, Math.PI, 0); ctx.stroke();
        // Purple summer concert banner strung across upper shell
        ctx.fillStyle = "#6d28d9"; ctx.strokeStyle = "#ede9fe"; ctx.lineWidth = 1;
        ctx.fillRect(x + 412, groundY - 124, 84, 18); ctx.strokeRect(x + 412, groundY - 124, 84, 18);
        ctx.fillStyle = "#f5f3ff"; ctx.font = "800 6px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("SUMMER CONCERT", x + 454, groundY - 113);
        // Stacked stone stage base wall + PA speaker stacks
        ctx.fillStyle = "#a8a29e"; ctx.strokeStyle = "#57534e"; ctx.lineWidth = 1.5;
        ctx.fillRect(x + 394, groundY - 52, 120, 42); ctx.strokeRect(x + 394, groundY - 52, 120, 42);
        // Tiny band silhouettes on stage
        ctx.fillStyle = "#1f2937";
        for (const bx of [424, 438, 454, 468, 482]) {
          ctx.beginPath(); ctx.arc(x + bx, groundY - 62, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(x + bx - 2.5, groundY - 59, 5, 7);
        }
        // Dark speaker stacks left & right of stage
        ctx.fillStyle = "#18181b"; ctx.fillRect(x + 370, groundY - 70, 12, 26); ctx.fillRect(x + 526, groundY - 70, 12, 26);
        // Rows of tan wooden audience benches facing the shell!
        ctx.fillStyle = "#b45309";
        for (const by of [groundY - 22, groundY - 12]) {
          ctx.fillRect(x + 338, by, 102, 5);
          ctx.fillRect(x + 468, by, 102, 5);
        }
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + 448, groundY - 24, 12, 24); // center concrete aisle

        // --- 3. CLOCK TOWER / JOSEPH DILL BAKER MEMORIAL CARILLON (642..766: tall tapering fieldstone bell tower!) ---
        ctx.fillStyle = "#a39c88"; ctx.strokeStyle = "#3f3b32"; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 670, groundY - 14); ctx.lineTo(x + 678, groundY - 200);
        ctx.lineTo(x + 730, groundY - 200); ctx.lineTo(x + 738, groundY - 14);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Right shaded side for crisp depth
        ctx.fillStyle = "rgba(63,59,50,0.22)";
        ctx.beginPath(); ctx.moveTo(x + 716, groundY - 14); ctx.lineTo(x + 714, groundY - 200); ctx.lineTo(x + 730, groundY - 200); ctx.lineTo(x + 738, groundY - 14); ctx.closePath(); ctx.fill();
        // Vertical fieldstone corner buttresses
        ctx.fillStyle = "#8f8874";
        ctx.fillRect(x + 678, groundY - 196, 7, 182); ctx.fillRect(x + 722, groundY - 196, 7, 182);
        // Subtle horizontal stone texture bands
        ctx.fillStyle = "rgba(63,59,50,0.2)";
        for (let sy = groundY - 188; sy < groundY - 18; sy += 12) ctx.fillRect(x + 676, sy, 56, 1.5);
        // Iconic pointed-arch belfry louver openings + tiny bells silhouette
        ctx.fillStyle = "#1e293b";
        ctx.beginPath(); ctx.arc(x + 704, groundY - 166, 12, Math.PI, 0); ctx.lineTo(x + 716, groundY - 134); ctx.lineTo(x + 692, groundY - 134); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#64748b"; ctx.lineWidth = 1.2;
        for (let ly = groundY - 158; ly <= groundY - 138; ly += 5) { ctx.beginPath(); ctx.moveTo(x + 694, ly); ctx.lineTo(x + 714, ly); ctx.stroke(); }
        // Narrow slit windows + base arched doorway
        ctx.fillStyle = "#1f2937";
        ctx.fillRect(x + 701, groundY - 116, 6, 16);
        ctx.fillRect(x + 701, groundY - 82, 6, 16);
        ctx.beginPath(); ctx.arc(x + 704, groundY - 38, 7, Math.PI, 0); ctx.lineTo(x + 711, groundY - 14); ctx.lineTo(x + 697, groundY - 14); ctx.closePath(); ctx.fill();
        // Flat parapet cap & delicate wrought-iron weathervane spire
        ctx.fillStyle = "#78716c"; ctx.fillRect(x + 674, groundY - 204, 60, 6);
        ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x + 704, groundY - 204); ctx.lineTo(x + 704, groundY - 224); ctx.moveTo(x + 694, groundY - 216); ctx.lineTo(x + 714, groundY - 216); ctx.stroke();
        // Boxwood base shrubs + lawn plaque
        ctx.fillStyle = "#166534";
        ctx.beginPath(); ctx.ellipse(x + 668, groundY - 14, 18, 9, 0, 0, Math.PI * 2); ctx.ellipse(x + 742, groundY - 14, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#3f3b32"; ctx.fillRect(x + 686, groundY - 10, 36, 9);
        ctx.fillStyle = "#fef3c7"; ctx.font = "800 5.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("CARILLON", x + 704, groundY - 3.5);

        // --- 4. PICNIC TABLES & PAVILIONS (816..1094: row of sunny wood-post gable pavilions over picnic tables!) ---
        drawFallTree(x + 818, groundY - 14, 82, [[0,-18,26,"#15803d"],[-20,-4,22,"#4d7c0f"],[20,-4,20,"#166534"],[0,-36,18,"#65a30d"]]);
        drawFallTree(x + 1084, groundY - 14, 80, [[0,-18,24,"#4d7c0f"],[-18,-4,20,"#15803d"],[18,-4,18,"#65a30d"]]);
        // Draw back row pavilions slightly smaller, front row larger (matching reference photo depth!)
        const drawPavilion = (px, py, sc) => {
          const pw = 68 * sc, ph = 36 * sc, roofH = 18 * sc;
          // Concrete pad
          ctx.fillStyle = "#d6d3d1"; ctx.fillRect(px - pw * 0.52, py - 3, pw * 1.04, 6);
          // Honey-wood corner posts
          ctx.fillStyle = "#a16207";
          ctx.fillRect(px - pw * 0.42, py - ph, 4 * sc, ph);
          ctx.fillRect(px + pw * 0.36, py - ph, 4 * sc, ph);
          // Classic A-frame wooden picnic table underneath!
          ctx.fillStyle = "#78350f";
          ctx.fillRect(px - 16 * sc, py - 14 * sc, 32 * sc, 4 * sc); // tabletop
          ctx.fillRect(px - 20 * sc, py - 9 * sc, 40 * sc, 3 * sc);  // benches
          ctx.fillRect(px - 12 * sc, py - 11 * sc, 2.5 * sc, 11 * sc);
          ctx.fillRect(px + 9.5 * sc, py - 11 * sc, 2.5 * sc, 11 * sc);
          // Dark espresso metal gable roof
          ctx.fillStyle = "#3f3229"; ctx.strokeStyle = "#1c1917"; ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(px - pw * 0.56, py - ph + 2); ctx.lineTo(px, py - ph - roofH); ctx.lineTo(px + pw * 0.56, py - ph + 2);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        };
        drawPavilion(x + 872, groundY - 22, 0.72);
        drawPavilion(x + 986, groundY - 22, 0.72);
        drawPavilion(x + 1044, groundY - 18, 0.68);
        drawPavilion(x + 926, groundY - 6, 1.04);
        // Dark cylindrical park trash bin beside front pavilion
        ctx.fillStyle = "#292524"; ctx.fillRect(x + 972, groundY - 24, 11, 18);
        ctx.fillStyle = "#44403c"; ctx.fillRect(x + 971, groundY - 26, 13, 3);

        // --- 5. COMMUNITY POOL — EDWARD P. THOMAS JR. MEMORIAL POOL (1130..1408: brick + cedar gable, teal trim, blue doors, A-frame sign) ---
        // Soft concrete sidewalk apron
        ctx.fillStyle = "#d6d3d1"; ctx.fillRect(x + 1126, groundY - 10, 286, 10);
        // Main red-brick bathhouse walls
        ctx.fillStyle = "#9f4230"; ctx.strokeStyle = "#3f2e1f"; ctx.lineWidth = 1.8;
        ctx.fillRect(x + 1134, groundY - 96, 270, 86); ctx.strokeRect(x + 1134, groundY - 96, 270, 86);
        // Dark shingle pitched roof
        ctx.fillStyle = "#44403c";
        ctx.beginPath(); ctx.moveTo(x + 1124, groundY - 94); ctx.lineTo(x + 1152, groundY - 134); ctx.lineTo(x + 1386, groundY - 134); ctx.lineTo(x + 1414, groundY - 94); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Iconic cedar-shingle center pediment gable + round attic vent
        ctx.fillStyle = "#b45309";
        ctx.beginPath(); ctx.moveTo(x + 1188, groundY - 88); ctx.lineTo(x + 1269, groundY - 136); ctx.lineTo(x + 1350, groundY - 88); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#451a03"; ctx.beginPath(); ctx.arc(x + 1269, groundY - 114, 7.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#92400e"; ctx.lineWidth = 1;
        for (let vy = groundY - 119; vy <= groundY - 109; vy += 3) { ctx.beginPath(); ctx.moveTo(x + 1262, vy); ctx.lineTo(x + 1276, vy); ctx.stroke(); }
        // Fascia band with exact pool name!
        ctx.fillStyle = "#c27d4a"; ctx.fillRect(x + 1166, groundY - 88, 206, 16);
        ctx.fillStyle = "#1c1917"; ctx.font = "900 7.2px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("EDWARD P. THOMAS JR. MEMORIAL POOL", x + 1269, groundY - 77);
        // Signature sage-teal entry framing
        ctx.fillStyle = "#4b7f78"; ctx.fillRect(x + 1170, groundY - 72, 198, 62);
        // Wide white-mullioned triple window bays (left & right)
        for (const bx of [1178, 1308]) {
          ctx.fillStyle = "#bae6fd"; ctx.fillRect(x + bx, groundY - 64, 52, 42);
          ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2.5; ctx.strokeRect(x + bx, groundY - 64, 52, 42);
          ctx.beginPath(); ctx.moveTo(x + bx + 17, groundY - 64); ctx.lineTo(x + bx + 17, groundY - 22); ctx.moveTo(x + bx + 35, groundY - 64); ctx.lineTo(x + bx + 35, groundY - 22); ctx.stroke();
        }
        // Twin blue double entry doors
        ctx.fillStyle = "#2c5282"; ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 1.6;
        ctx.fillRect(x + 1244, groundY - 64, 22, 54); ctx.strokeRect(x + 1244, groundY - 64, 22, 54);
        ctx.fillRect(x + 1272, groundY - 64, 22, 54); ctx.strokeRect(x + 1272, groundY - 64, 22, 54);
        ctx.fillStyle = "#e0f2fe"; ctx.fillRect(x + 1248, groundY - 58, 14, 24); ctx.fillRect(x + 1276, groundY - 58, 14, 24);
        // White A-frame sidewalk sign parked outside entrance
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#64748b"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x + 1296, groundY - 4); ctx.lineTo(x + 1304, groundY - 30); ctx.lineTo(x + 1316, groundY - 30); ctx.lineTo(x + 1312, groundY - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#dc2626"; ctx.fillRect(x + 1303, groundY - 22, 6, 4);

        // --- 6. TENNIS COURTS (1450..1716: green/blue hard courts, perspective white lines, net, chain-link fence & tall light poles) ---
        // Stadium light poles behind court
        ctx.fillStyle = "#334155";
        for (const lpx of [1468, 1584, 1700]) {
          ctx.fillRect(x + lpx - 2, groundY - 142, 4, 122);
          ctx.fillStyle = "#fef9c3"; ctx.fillRect(x + lpx - 8, groundY - 146, 16, 6);
          ctx.fillStyle = "#334155";
        }
        // Perspective forest-green apron + bright blue playing surface
        ctx.fillStyle = "#15803d"; ctx.strokeStyle = "#14532d"; ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x + 1450, groundY - 8); ctx.lineTo(x + 1478, groundY - 76); ctx.lineTo(x + 1688, groundY - 76); ctx.lineTo(x + 1716, groundY - 8);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Blue inner hard court
        ctx.fillStyle = "#2563eb";
        ctx.beginPath();
        ctx.moveTo(x + 1478, groundY - 14); ctx.lineTo(x + 1498, groundY - 68); ctx.lineTo(x + 1668, groundY - 68); ctx.lineTo(x + 1688, groundY - 14);
        ctx.closePath(); ctx.fill();
        // Crisp white court lines
        ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + 1488, groundY - 41); ctx.lineTo(x + 1678, groundY - 41); // center line
        ctx.moveTo(x + 1536, groundY - 14); ctx.lineTo(x + 1546, groundY - 68); // left service
        ctx.moveTo(x + 1630, groundY - 14); ctx.lineTo(x + 1620, groundY - 68); // right service
        ctx.stroke();
        // Tennis net stretching across center
        ctx.fillStyle = "rgba(255,255,255,0.34)"; ctx.fillRect(x + 1581, groundY - 86, 4, 72);
        ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x + 1583, groundY - 86); ctx.lineTo(x + 1583, groundY - 14); ctx.stroke();
        ctx.fillStyle = "#166534"; ctx.fillRect(x + 1580, groundY - 90, 6, 6);
        // Back chain-link fence top rail + subtle mesh vertical posts
        ctx.strokeStyle = "#166534"; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(x + 1468, groundY - 110); ctx.lineTo(x + 1698, groundY - 110); ctx.stroke();
        ctx.lineWidth = 1.6;
        for (let fx = 1468; fx <= 1698; fx += 38) { ctx.beginPath(); ctx.moveTo(x + fx, groundY - 110); ctx.lineTo(x + fx, groundY - 76); ctx.stroke(); }
        // Tiny green fence plaque + neon yellow tennis ball!
        ctx.fillStyle = "#14532d"; ctx.fillRect(x + 1550, groundY - 106, 66, 14);
        ctx.fillStyle = "#ffffff"; ctx.font = "800 6.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("TENNIS COURTS", x + 1583, groundY - 97);
        ctx.fillStyle = "#d9f99d"; ctx.beginPath(); ctx.arc(x + 1524, groundY - 26, 4, 0, Math.PI * 2); ctx.fill();

        // --- 7. CULLER LAKE (1756..2038: calm pond, far tree line, 3 white spraying fountains incl. tiered center, black lamppost!) ---
        // Distant lush green far-shore treeline
        for (const [tx, tr, tc] of [[1778, 28, "#166534"], [1814, 34, "#15803d"], [1856, 30, "#4d7c0f"], [1898, 26, "#166534"], [1940, 32, "#15803d"], [1984, 30, "#4d7c0f"], [2020, 26, "#166534"]]) {
          ctx.fillStyle = tc; ctx.beginPath(); ctx.arc(x + tx, groundY - 62, tr, 0, Math.PI * 2); ctx.fill();
        }
        // Calm olive-teal reflective lake water
        const lkGrad = ctx.createLinearGradient(0, groundY - 58, 0, groundY - 12);
        lkGrad.addColorStop(0, "#7ba4c4"); lkGrad.addColorStop(0.35, "#6b8e78"); lkGrad.addColorStop(1, "#4b6b59");
        ctx.fillStyle = lkGrad; ctx.fillRect(x + 1756, groundY - 58, 282, 46);
        // Subtle water ripples
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        for (const [rx, ry, rw] of [[1776, -42, 34], [1846, -28, 42], [1934, -46, 38], [1988, -24, 30]]) {
          ctx.fillRect(x + rx, groundY + ry, rw, 2);
        }
        // Iconic 3 fountains: left spray, tiered stone center fountain, right spray!
        const drawSpray = (fx, fy, h, w) => {
          ctx.fillStyle = "rgba(240,249,255,0.82)";
          ctx.beginPath(); ctx.moveTo(fx - w * 0.6, fy); ctx.quadraticCurveTo(fx - w * 0.25, fy - h * 0.65, fx, fy - h); ctx.quadraticCurveTo(fx + w * 0.25, fy - h * 0.65, fx + w * 0.6, fy); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.beginPath(); ctx.ellipse(fx, fy, w * 0.72, 3.5, 0, 0, Math.PI * 2); ctx.fill();
        };
        drawSpray(x + 1806, groundY - 36, 34, 24);
        // Tiered circular stone pedestal center fountain
        ctx.fillStyle = "#57534e"; ctx.fillRect(x + 1876, groundY - 36, 42, 7);
        ctx.fillStyle = "#78716c"; ctx.fillRect(x + 1882, groundY - 43, 30, 7);
        ctx.fillStyle = "#a8a29e"; ctx.fillRect(x + 1888, groundY - 49, 18, 6);
        drawSpray(x + 1897, groundY - 48, 52, 20);
        drawSpray(x + 1974, groundY - 36, 28, 20);
        // Lush low shoreline garden bed in left foreground
        ctx.fillStyle = "#4d7c0f";
        for (const [bx, br] of [[1768, 12], [1786, 15], [1806, 13], [1826, 14], [1846, 11]]) {
          ctx.beginPath(); ctx.arc(x + bx, groundY - 12, br, Math.PI, 0); ctx.fill();
        }
        // Classic black fluted park lamppost on right bank
        ctx.fillStyle = "#18181b";
        ctx.fillRect(x + 2012, groundY - 118, 6, 108);
        ctx.beginPath(); ctx.moveTo(x + 2005, groundY - 10); ctx.lineTo(x + 2025, groundY - 10); ctx.lineTo(x + 2020, groundY - 22); ctx.lineTo(x + 2010, groundY - 22); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fef9c3"; ctx.strokeStyle = "#18181b"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x + 2015, groundY - 122, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // --- 8. COVERED BRIDGE (2076..2266: iconic red board-and-batten portal, dark shingle roof, low stone wing walls, leafy trees) ---
        // Framing lush park trees
        drawFallTree(x + 2088, groundY - 10, 94, [[0,-20,28,"#166534"],[-22,-4,24,"#4d7c0f"],[22,-8,22,"#15803d"],[0,-42,20,"#65a30d"]]);
        drawFallTree(x + 2254, groundY - 10, 96, [[0,-20,30,"#15803d"],[-22,-6,24,"#166534"],[22,-4,24,"#4d7c0f"],[0,-42,20,"#15803d"]]);
        // Subtle blue creek glimpse beneath bridge
        ctx.fillStyle = "#60a5fa"; ctx.fillRect(x + 2096, groundY - 22, 150, 12);
        // Barn-red wooden covered bridge body
        ctx.fillStyle = "#b91c1c"; ctx.strokeStyle = "#450a0a"; ctx.lineWidth = 1.8;
        ctx.fillRect(x + 2124, groundY - 78, 94, 62); ctx.strokeRect(x + 2124, groundY - 78, 94, 62);
        // Vertical board-and-batten timber siding lines
        ctx.strokeStyle = "rgba(69,10,10,0.28)"; ctx.lineWidth = 1;
        for (let bx = 2132; bx < 2216; bx += 7) { ctx.beginPath(); ctx.moveTo(x + bx, groundY - 76); ctx.lineTo(x + bx, groundY - 18); ctx.stroke(); }
        // Red gable pediment & dark pitched roof
        ctx.fillStyle = "#991b1b"; ctx.strokeStyle = "#450a0a"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x + 2116, groundY - 76); ctx.lineTo(x + 2171, groundY - 114); ctx.lineTo(x + 2226, groundY - 76); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#292524"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x + 2115, groundY - 76); ctx.lineTo(x + 2171, groundY - 115); ctx.lineTo(x + 2227, groundY - 76); ctx.stroke();
        // Trapezoidal dark tunnel opening + glimpse of sunlit path inside
        ctx.fillStyle = "#1c1917";
        ctx.beginPath(); ctx.moveTo(x + 2142, groundY - 16); ctx.lineTo(x + 2142, groundY - 56); ctx.lineTo(x + 2158, groundY - 68); ctx.lineTo(x + 2184, groundY - 68); ctx.lineTo(x + 2200, groundY - 56); ctx.lineTo(x + 2200, groundY - 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#bae6fd"; ctx.fillRect(x + 2158, groundY - 54, 26, 26);
        ctx.fillStyle = "#a8a29e"; ctx.fillRect(x + 2158, groundY - 28, 26, 12);
        // Paved footbridge approach & flaring dry-stacked limestone wing walls!
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath(); ctx.moveTo(x + 2116, groundY); ctx.lineTo(x + 2142, groundY - 16); ctx.lineTo(x + 2200, groundY - 16); ctx.lineTo(x + 2226, groundY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#a8a29e"; ctx.strokeStyle = "#57534e"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x + 2098, groundY); ctx.lineTo(x + 2124, groundY - 28); ctx.lineTo(x + 2142, groundY - 28); ctx.lineTo(x + 2122, groundY); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 2244, groundY); ctx.lineTo(x + 2218, groundY - 28); ctx.lineTo(x + 2200, groundY - 28); ctx.lineTo(x + 2220, groundY); ctx.closePath(); ctx.fill(); ctx.stroke();

        // --- 9. SCHIFFERSTADT ARCHITECTURAL MUSEUM (2300..2552: warm ochre wing + 1758 fieldstone house + shake roof + flagstone path!) ---
        // Wooden split-picket fence to right
        ctx.strokeStyle = "#a8a29e"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x + 2504, groundY - 20); ctx.lineTo(x + 2554, groundY - 20); ctx.moveTo(x + 2504, groundY - 12); ctx.lineTo(x + 2554, groundY - 12); ctx.stroke();
        for (let px = 2508; px <= 2552; px += 8) { ctx.beginPath(); ctx.moveTo(x + px, groundY - 26); ctx.lineTo(x + px, groundY - 6); ctx.stroke(); }
        // Left warm terracotta/ochre stucco side wing
        ctx.fillStyle = "#b86f42"; ctx.strokeStyle = "#3f2e1f"; ctx.lineWidth = 1.6;
        ctx.fillRect(x + 2314, groundY - 82, 58, 72); ctx.strokeRect(x + 2314, groundY - 82, 58, 72);
        // Side wing dark roof
        ctx.fillStyle = "#57534e";
        ctx.beginPath(); ctx.moveTo(x + 2308, groundY - 82); ctx.lineTo(x + 2324, groundY - 110); ctx.lineTo(x + 2374, groundY - 110); ctx.lineTo(x + 2374, groundY - 82); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Side wing white sash window & white paneled door with short steps
        ctx.fillStyle = "#1e293b"; ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 1.5;
        ctx.fillRect(x + 2324, groundY - 46, 16, 22); ctx.strokeRect(x + 2324, groundY - 46, 16, 22);
        ctx.fillRect(x + 2324, groundY - 74, 14, 16); ctx.strokeRect(x + 2324, groundY - 74, 14, 16);
        ctx.fillStyle = "#f8fafc"; ctx.fillRect(x + 2350, groundY - 48, 16, 36);
        ctx.fillStyle = "#78350f"; ctx.fillRect(x + 2348, groundY - 14, 20, 4); ctx.fillRect(x + 2346, groundY - 10, 24, 4);
        // Main iconic 1758 gray-brown fieldstone block facade!
        ctx.fillStyle = "#8b8779"; ctx.strokeStyle = "#292524"; ctx.lineWidth = 2;
        ctx.fillRect(x + 2372, groundY - 98, 134, 88); ctx.strokeRect(x + 2372, groundY - 98, 134, 88);
        // Mottled stone rubble texture courses
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        for (let sy = groundY - 92; sy < groundY - 12; sy += 8) {
          for (let sx = 2376 + ((sy % 16 === 0) ? 0 : 6); sx < 2500; sx += 14) ctx.fillRect(x + sx, sy, 9, 4);
        }
        // Brick chimney rising off ridge + steep weathered wood-shake gable roof!
        ctx.fillStyle = "#9a3412"; ctx.strokeStyle = "#451a03"; ctx.lineWidth = 1.4;
        ctx.fillRect(x + 2436, groundY - 166, 13, 24); ctx.strokeRect(x + 2436, groundY - 166, 13, 24);
        ctx.fillStyle = "#6b665d"; ctx.strokeStyle = "#292524"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x + 2366, groundY - 98); ctx.lineTo(x + 2380, groundY - 146); ctx.lineTo(x + 2498, groundY - 146); ctx.lineTo(x + 2512, groundY - 98); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "rgba(41,37,36,0.28)"; ctx.lineWidth = 1;
        for (let ry = groundY - 138; ry < groundY - 102; ry += 7) { ctx.beginPath(); ctx.moveTo(x + 2372, ry); ctx.lineTo(x + 2506, ry); ctx.stroke(); }
        // Symmetric dark-maroon framed colonial windows & centered front door
        ctx.fillStyle = "#292524"; ctx.strokeStyle = "#4a1d1f"; ctx.lineWidth = 2.4;
        for (const wx of [2390, 2432, 2472]) { ctx.fillRect(x + wx, groundY - 84, 15, 20); ctx.strokeRect(x + wx, groundY - 84, 15, 20); }
        for (const wx of [2390, 2472]) { ctx.fillRect(x + wx, groundY - 46, 15, 22); ctx.strokeRect(x + wx, groundY - 46, 15, 22); }
        ctx.fillStyle = "#4a1d1f"; ctx.fillRect(x + 2430, groundY - 48, 19, 38);
        // Flagstone garden walkway leading across front lawn + plaque
        ctx.fillStyle = "#cbd5e1";
        for (const [fx, fy, fw] of [[2428, -9, 22], [2422, -5, 20], [2412, -1, 24], [2396, -3, 18]]) {
          ctx.fillRect(x + fx, groundY + fy, fw, 4);
        }
        ctx.fillStyle = "#292524"; ctx.fillRect(x + 2404, groundY - 12, 68, 9);
        ctx.fillStyle = "#fef3c7"; ctx.font = "800 5.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("SCHIFFERSTADT", x + 2438, groundY - 5.5);
        // Framing big leafy shade trees around Schifferstadt
        drawFallTree(x + 2544, groundY - 10, 108, [[0,-20,30,"#15803d"],[-24,-4,24,"#4d7c0f"],[18,-8,22,"#166534"],[-4,-44,20,"#65a30d"]]);

      } else if (lm.id === "downtown") {
        // --- 1. HISTORIC BRICK + BLUE FLORAL/BIRD MURAL (0..268) ---
        ctx.fillStyle = "#9f2a2b"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 12, groundY - 166, 94, 166); ctx.strokeRect(x + 12, groundY - 166, 94, 166);
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + 24, groundY - 48, 70, 48); ctx.strokeRect(x + 24, groundY - 48, 70, 48);
        ctx.fillStyle = "#cbd5e1"; ctx.fillRect(x + 32, groundY - 40, 22, 34); ctx.fillRect(x + 64, groundY - 40, 22, 34);
        for (const wy of [groundY - 142, groundY - 98]) {
          for (const wx of [24, 56, 82]) {
            ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + wx - 2, wy - 5, 20, 6);
            ctx.fillStyle = "#475569"; ctx.fillRect(x + wx, wy, 16, 26);
          }
        }
        ctx.fillStyle = "#0ea5e9"; ctx.fillRect(x + 106, groundY - 166, 158, 166); ctx.strokeRect(x + 106, groundY - 166, 158, 166);
        ctx.fillStyle = "#e7d3a3"; ctx.fillRect(x + 6, groundY - 178, 264, 13); ctx.strokeRect(x + 6, groundY - 178, 264, 13);
        ctx.strokeStyle = "#fef3c7"; ctx.lineWidth = 2;
        for (const wy of [groundY - 142, groundY - 98, groundY - 48]) {
          for (const wx of [124, 192, 232]) {
            ctx.fillStyle = "#64748b"; ctx.fillRect(x + wx, wy, 16, 28); ctx.strokeRect(x + wx, wy, 16, 28);
          }
        }
        ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 162, groundY - 20); ctx.lineTo(x + 154, groundY - 96); ctx.moveTo(x + 162, groundY - 20); ctx.lineTo(x + 180, groundY - 90); ctx.stroke();
        ctx.fillStyle = "#facc15";
        for (const [fx, fy, r] of [[146, -110, 9], [180, -104, 8], [136, -62, 7], [210, -82, 8]]) {
          ctx.beginPath(); ctx.arc(x + fx, groundY + fy, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = "#ec4899"; ctx.beginPath(); ctx.arc(x + 162, groundY - 118, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        for (const [bx, by] of [[116, -124], [220, -138], [248, -70], [168, -60]]) {
          ctx.beginPath(); ctx.ellipse(x + bx, groundY + by, 8, 4.5, -0.4, 0, Math.PI * 2); ctx.fill();
        }

        // --- 2. CAFE NOLA (olive-brown trim, lime transom, "KITCHEN · COFFEEHOUSE · BAR", "nola" windows) ---
        ctx.fillStyle = "#a84632"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 280, groundY - 166, 194, 166); ctx.strokeRect(x + 280, groundY - 166, 194, 166);
        // Upper windows
        ctx.fillStyle = "#334155";
        for (const wx of [300, 344, 388, 432]) { ctx.fillRect(x + wx, groundY - 148, 22, 34); ctx.strokeStyle = "#57534e"; ctx.strokeRect(x + wx, groundY - 148, 22, 34); }
        // Olive-brown wood storefront frame
        ctx.fillStyle = "#5b5340"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 282, groundY - 102, 190, 102); ctx.strokeRect(x + 282, groundY - 102, 190, 102);
        // White-bordered fascia sign
        ctx.strokeStyle = "#f5f5f4"; ctx.lineWidth = 1.5; ctx.strokeRect(x + 287, groundY - 96, 180, 19);
        ctx.fillStyle = "#fffdf7"; ctx.font = "800 8.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("CAFE NOLA · COFFEEHOUSE · BAR", x + 377, groundY - 83);
        // Soft lime-sage transom strip
        ctx.fillStyle = "#cdd88b"; ctx.fillRect(x + 288, groundY - 72, 178, 12);
        // 3 storefront windows + white "nola" script
        for (let i = 0; i < 3; i++) {
          const wx = x + 292 + i * 58;
          ctx.fillStyle = "#3b4248"; ctx.fillRect(wx, groundY - 56, 48, 38);
          ctx.fillStyle = "#f8fafc"; ctx.font = "italic 800 13px Georgia, serif"; ctx.textAlign = "center";
          ctx.fillText("nola", wx + 24, groundY - 34);
        }
        // Black iron patio rail & green umbrella
        ctx.strokeStyle = "#18181b"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 284, groundY - 14); ctx.lineTo(x + 394, groundY - 14); ctx.stroke();
        for (let rx = 290; rx <= 390; rx += 14) { ctx.beginPath(); ctx.moveTo(x + rx, groundY - 14); ctx.lineTo(x + rx, groundY); ctx.stroke(); }
        ctx.fillStyle = "#14532d"; ctx.beginPath(); ctx.moveTo(x + 414, groundY - 24); ctx.lineTo(x + 440, groundY - 38); ctx.lineTo(x + 466, groundY - 24); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#1e293b"; ctx.fillRect(x + 439, groundY - 24, 3, 24);

        // --- 3. PRETZEL & PIZZA CREATIONS (cream fluted facade, red gear logos w/ yellow pretzel & pizza slice, red door) ---
        ctx.fillStyle = "#d4d4c4"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 490, groundY - 154, 186, 154); ctx.strokeRect(x + 490, groundY - 154, 186, 154);
        // Blue-teal cornice & warm cream fluted trim
        ctx.fillStyle = "#60a5c8"; ctx.fillRect(x + 486, groundY - 110, 194, 12); ctx.strokeRect(x + 486, groundY - 110, 194, 12);
        ctx.fillStyle = "#fef9c3"; ctx.fillRect(x + 490, groundY - 98, 186, 98); ctx.strokeRect(x + 490, groundY - 98, 186, 98);
        // Big storefront glass window
        ctx.fillStyle = "#2d3748"; ctx.fillRect(x + 502, groundY - 88, 126, 74);
        // Red entry door
        ctx.fillStyle = "#dc2626"; ctx.fillRect(x + 636, groundY - 78, 30, 78); ctx.strokeRect(x + 636, groundY - 78, 30, 78);
        ctx.fillStyle = "#e0f2fe"; ctx.fillRect(x + 642, groundY - 68, 18, 28);
        // Upper windows
        ctx.fillStyle = "#475569";
        for (const wx of [512, 568, 624]) ctx.fillRect(x + wx, groundY - 144, 24, 24);
        // Iconic twin red circular gear emblems with yellow pretzel & pizza slice!
        const drawGear = (gx, gy, r) => {
          ctx.fillStyle = "#dc2626"; ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        };
        drawGear(x + 540, groundY - 64, 16);
        drawGear(x + 572, groundY - 54, 15);
        // Yellow pretzel loop
        ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(x + 535, groundY - 66, 5.5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 545, groundY - 66, 5.5, 0, Math.PI * 2); ctx.stroke();
        // Yellow pizza slice
        ctx.fillStyle = "#facc15";
        ctx.beginPath(); ctx.moveTo(x + 563, groundY - 58); ctx.lineTo(x + 581, groundY - 62); ctx.lineTo(x + 571, groundY - 45); ctx.closePath(); ctx.fill();
        // Lettering
        ctx.fillStyle = "#fb923c"; ctx.font = "800 9.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("pretzel & pizza", x + 565, groundY - 28);
        ctx.fillStyle = "#f97316"; ctx.font = "900 11px 'DM Sans', sans-serif";
        ctx.fillText("creations", x + 565, groundY - 17);

        // --- 4. THE CANDY KITCHEN (red brick, black Art-Deco sign, red/orange scalloped awning) ---
        ctx.fillStyle = "#b5523b"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 692, groundY - 160, 178, 160); ctx.strokeRect(x + 692, groundY - 160, 178, 160);
        // Upper white sash windows
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(x + 716, groundY - 146, 36, 40); ctx.fillRect(x + 802, groundY - 146, 36, 40);
        ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 716, groundY - 146, 36, 40); ctx.strokeRect(x + 802, groundY - 146, 36, 40);
        // Black Art-Deco fascia sign
        ctx.fillStyle = "#18181b"; ctx.fillRect(x + 692, groundY - 100, 178, 22);
        ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 1.2; ctx.strokeRect(x + 695, groundY - 97, 172, 16);
        ctx.fillStyle = "#ffffff"; ctx.font = "800 10.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("THE CANDY KITCHEN", x + 781, groundY - 85);
        // Scalloped red-and-orange striped awning
        for (let i = 0; i < 9; i++) {
          const ax = x + 694 + i * 19.3;
          ctx.fillStyle = i % 2 === 0 ? "#dc2626" : "#ea580c";
          ctx.beginPath(); ctx.moveTo(ax, groundY - 78); ctx.lineTo(ax + 19.5, groundY - 78); ctx.lineTo(ax + 19.5, groundY - 56);
          ctx.arc(ax + 9.75, groundY - 56, 9.75, 0, Math.PI); ctx.closePath(); ctx.fill();
        }
        // Dark doorway + pink/white candy windows
        ctx.fillStyle = "#fef2f2"; ctx.fillRect(x + 704, groundY - 48, 48, 48); ctx.fillRect(x + 810, groundY - 48, 48, 48);
        ctx.fillStyle = "#1f2937"; ctx.fillRect(x + 762, groundY - 52, 38, 52);
        ctx.fillStyle = "#f472b6"; ctx.beginPath(); ctx.arc(x + 722, groundY - 22, 8, 0, Math.PI * 2); ctx.arc(x + 834, groundY - 24, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(x + 740, groundY - 26, 6, 0, Math.PI * 2); ctx.arc(x + 820, groundY - 16, 6, 0, Math.PI * 2); ctx.fill();

        // --- 5. FREDERICK FUDGE & ICE CREAM (red brick, bright yellow trim, turquoise door, rainbow striped awning, mint cone sign!) ---
        ctx.fillStyle = "#a83c32"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 886, groundY - 164, 184, 164); ctx.strokeRect(x + 886, groundY - 164, 184, 164);
        // Upper windows
        ctx.fillStyle = "#1e293b";
        for (const wx of [908, 996]) { ctx.fillRect(x + wx, groundY - 144, 34, 42); ctx.strokeStyle = "#475569"; ctx.strokeRect(x + wx, groundY - 144, 34, 42); }
        // Bright yellow storefront cornice & frame
        ctx.fillStyle = "#facc15"; ctx.fillRect(x + 890, groundY - 94, 176, 10); ctx.fillRect(x + 894, groundY - 84, 168, 84);
        // Brick pillar divider
        ctx.fillStyle = "#a83c32"; ctx.fillRect(x + 986, groundY - 84, 18, 84);
        // Left service window w/ pink neon cone
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(x + 902, groundY - 68, 76, 52);
        ctx.strokeStyle = "#ec4899"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x + 924, groundY - 46, 8, Math.PI, 0); ctx.lineTo(x + 924, groundY - 28); ctx.closePath(); ctx.stroke();
        // Colorful striped awning (blue/yellow/coral/green)
        const stripeCols = ["#0284c7","#facc15","#f97316","#22c55e","#ec4899"];
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = stripeCols[i % stripeCols.length];
          ctx.fillRect(x + 898 + i * 8.4, groundY - 84, 8.6, 20);
        }
        // Turquoise/aqua door
        ctx.fillStyle = "#22d3ee"; ctx.fillRect(x + 1012, groundY - 72, 34, 72);
        ctx.strokeStyle = "#0e7490"; ctx.lineWidth = 1.8; ctx.strokeRect(x + 1012, groundY - 72, 34, 72);
        ctx.fillStyle = "#1e293b"; ctx.fillRect(x + 1018, groundY - 62, 22, 26);
        // Cream hanging plaque "FUDGE & ICE CREAM"
        ctx.fillStyle = "#fef9c3"; ctx.strokeStyle = "#a16207"; ctx.lineWidth = 1.5;
        rr(x + 992, groundY - 96, 74, 24, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#dc2626"; ctx.font = "800 6.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("Frederick", x + 1029, groundY - 87);
        ctx.fillStyle = "#0284c7"; ctx.font = "900 5.8px 'DM Sans', sans-serif";
        ctx.fillText("FUDGE & ICE CREAM", x + 1029, groundY - 78);
        // Projecting mint-chocolate-chip cone sign on upper corner!
        ctx.fillStyle = "#d9b081";
        ctx.beginPath(); ctx.moveTo(x + 1062, groundY - 122); ctx.lineTo(x + 1080, groundY - 122); ctx.lineTo(x + 1071, groundY - 96); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#86efac"; ctx.beginPath(); ctx.arc(x + 1071, groundY - 127, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#14121d";
        for (const [cx, cy] of [[1067, -129], [1074, -124], [1071, -133]]) { ctx.beginPath(); ctx.arc(x + cx, groundY + cy, 1.4, 0, Math.PI * 2); ctx.fill(); }
        // Classic concrete corner steps + waving fuzzy brown bear mascot wearing patriotic necktie (from photo)!
        ctx.fillStyle = "#d6d3d1"; ctx.strokeStyle = "#78716c"; ctx.lineWidth = 1.2;
        ctx.fillRect(x + 1004, groundY - 5, 62, 5); ctx.strokeRect(x + 1004, groundY - 5, 62, 5);
        // Two planted feet on the concrete step
        ctx.fillStyle = "#3b2a1c"; ctx.strokeStyle = "#1c1917"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(x + 1051, groundY - 7, 5.5, 3, 0, 0, Math.PI * 2); ctx.ellipse(x + 1062, groundY - 7, 5.5, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Left relaxed arm hanging down
        ctx.fillStyle = "#473322";
        ctx.beginPath(); ctx.ellipse(x + 1046, groundY - 26, 4, 10, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Upright fuzzy dark-brown bear torso & belly
        ctx.fillStyle = "#4f3926";
        ctx.beginPath(); ctx.ellipse(x + 1056, groundY - 25, 10.5, 18.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Raised right waving arm showing cute tan paw pad + 3 toe beans!
        ctx.fillStyle = "#473322";
        ctx.beginPath(); ctx.ellipse(x + 1066, groundY - 31, 4.5, 9, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 1070, groundY - 38, 5.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#9c8f7f";
        ctx.beginPath(); ctx.ellipse(x + 1070, groundY - 37.2, 3.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#b5a898";
        for (const [bx, by] of [[1067.6, -40.5], [1070, -41.4], [1072.4, -40.5]]) {
          ctx.beginPath(); ctx.arc(x + bx, groundY + by, 1.0, 0, Math.PI * 2); ctx.fill();
        }
        // Long patriotic stars-and-stripes necktie draped down the bear's chest!
        ctx.fillStyle = "#1d4ed8"; ctx.fillRect(x + 1050, groundY - 40, 12, 2.5); // collar band
        ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 0.8;
        ctx.fillRect(x + 1052.5, groundY - 38.5, 4.5, 25); ctx.strokeRect(x + 1052.5, groundY - 38.5, 4.5, 25);
        ctx.fillStyle = "#1d4ed8";
        for (const ty of [-37, -30, -22]) ctx.fillRect(x + 1053, groundY + ty, 3.5, 2.5);
        ctx.fillStyle = "#dc2626";
        for (const ty of [-33.5, -26.5, -18.5, -15.5]) ctx.fillRect(x + 1053, groundY + ty, 3.5, 1.8);
        // Bear head, cream inner ear, tan muzzle & round black nose facing left!
        ctx.fillStyle = "#4f3926"; ctx.strokeStyle = "#1c1917"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x + 1055, groundY - 46, 8.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 1051, groundY - 52.5, 2.8, 0, Math.PI * 2); ctx.arc(x + 1060.5, groundY - 52, 3.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#efe5d5";
        ctx.beginPath(); ctx.arc(x + 1060.5, groundY - 52, 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#7c6b4d";
        ctx.beginPath(); ctx.ellipse(x + 1048.5, groundY - 44.5, 4.2, 3.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#1c1917";
        ctx.beginPath(); ctx.arc(x + 1045.8, groundY - 45.2, 1.6, 0, Math.PI * 2); ctx.arc(x + 1052.5, groundY - 47.6, 1.0, 0, Math.PI * 2); ctx.fill();

        // --- 6. TWIN BEARS BAKERY (warm cream painted brick, gold wheat stalks, black-mullioned windows, red bagel sign!) ---
        ctx.fillStyle = "#f4ecc4"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1086, groundY - 156, 180, 156); ctx.strokeRect(x + 1086, groundY - 156, 180, 156);
        // Painted brick texture bands
        ctx.strokeStyle = "rgba(180,155,95,0.22)"; ctx.lineWidth = 1;
        for (let by = groundY - 144; by < groundY; by += 12) { ctx.beginPath(); ctx.moveTo(x + 1086, by); ctx.lineTo(x + 1266, by); ctx.stroke(); }
        // Gold wheat stalk emblem above & below text
        ctx.fillStyle = "#ca8a04";
        for (const wy of [groundY - 118, groundY - 58]) {
          ctx.fillRect(x + 1138, wy - 12, 2.5, 22);
          for (let k = 0; k < 3; k++) {
            ctx.beginPath(); ctx.ellipse(x + 1134, wy - 8 + k * 6, 4, 2, -0.5, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(x + 1144, wy - 8 + k * 6, 4, 2, 0.5, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.fillStyle = "#423e2c"; ctx.font = "900 11.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("TWIN BEARS", x + 1140, groundY - 90);
        ctx.fillText("BAKERY", x + 1140, groundY - 76);
        // Tall black-mullioned industrial window & doorway
        ctx.fillStyle = "#334155"; ctx.strokeStyle = "#18181b"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1200, groundY - 116, 28, 72); ctx.strokeRect(x + 1200, groundY - 116, 28, 72);
        ctx.fillRect(x + 1236, groundY - 98, 22, 98); ctx.strokeRect(x + 1236, groundY - 98, 22, 98);
        // Red A-frame sidewalk sign ("fresh bagels")
        ctx.fillStyle = "#991b1b"; ctx.strokeStyle = "#18181b"; ctx.lineWidth = 1.6;
        rr(x + 1096, groundY - 34, 24, 34, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fef9c3"; ctx.font = "800 5.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("fresh", x + 1108, groundY - 22); ctx.fillText("bagels", x + 1108, groundY - 14);
        // Dark metal steps railing
        ctx.strokeStyle = "#18181b"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 1218, groundY - 26); ctx.lineTo(x + 1264, groundY - 26); ctx.moveTo(x + 1222, groundY - 26); ctx.lineTo(x + 1222, groundY); ctx.moveTo(x + 1260, groundY - 26); ctx.lineTo(x + 1260, groundY); ctx.stroke();

        // --- 7. BREWER'S ALLEY (warm brick courtyard, iconic arched black iron mesh sign w/ golden "Brewer's Alley", globe lamps, red umbrellas) ---
        ctx.fillStyle = "#9e3b2e"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1282, groundY - 142, 192, 142); ctx.strokeRect(x + 1282, groundY - 142, 192, 142);
        // Alley courtyard recess + greenery
        ctx.fillStyle = "#3b4238"; ctx.fillRect(x + 1318, groundY - 96, 120, 96);
        ctx.fillStyle = "#86efac"; ctx.fillRect(x + 1326, groundY - 72, 104, 48); // distant mural glow
        ctx.fillStyle = "#166534"; ctx.fillRect(x + 1300, groundY - 26, 28, 26); ctx.fillRect(x + 1428, groundY - 26, 28, 26);
        // Red patio umbrellas
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.moveTo(x + 1322, groundY - 40); ctx.lineTo(x + 1344, groundY - 52); ctx.lineTo(x + 1366, groundY - 40); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x + 1396, groundY - 40); ctx.lineTo(x + 1418, groundY - 52); ctx.lineTo(x + 1440, groundY - 40); ctx.closePath(); ctx.fill();
        // Iconic arched black wrought-iron sign reading golden "BREWER'S ALLEY"!
        ctx.strokeStyle = "#18181b"; ctx.lineWidth = 18;
        ctx.beginPath(); ctx.arc(x + 1378, groundY - 2, 106, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
        ctx.strokeStyle = "#52525b"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x + 1378, groundY - 2, 114, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 1378, groundY - 2, 98, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
        ctx.fillStyle = "#eab308"; ctx.font = "900 10.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("BREWER'S ALLEY", x + 1378, groundY - 104);
        // White globe lampposts flanking archway
        for (const lx of [1298, 1458]) {
          ctx.fillStyle = "#18181b"; ctx.fillRect(x + lx - 2.5, groundY - 118, 5, 118);
          ctx.fillStyle = "#fef9c3"; ctx.strokeStyle = "#18181b"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(x + lx, groundY - 122, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }

        // --- 8. FREDERICK SOCIAL (sleek white facade, red brick piers, bright teal awnings, garage door & teal Adirondack chairs!) ---
        ctx.fillStyle = "#f5f5f4"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1490, groundY - 134, 194, 134); ctx.strokeRect(x + 1490, groundY - 134, 194, 134);
        // Warm brick piers
        ctx.fillStyle = "#c25e42";
        for (const px of [1490, 1574, 1668]) ctx.fillRect(x + px, groundY - 102, 16, 102);
        // Big storefront glass + rolled-up open garage door bay
        ctx.fillStyle = "#334155"; ctx.fillRect(x + 1506, groundY - 76, 68, 76);
        ctx.fillStyle = "#1e293b"; ctx.fillRect(x + 1590, groundY - 76, 78, 76);
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(x + 1590, groundY - 76, 78, 14);
        ctx.fillStyle = "#ccfbf1"; ctx.font = "800 8px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("FREDERICK", x + 1540, groundY - 51); ctx.fillText("SOCIAL", x + 1540, groundY - 40);
        // Iconic bright teal/aqua awnings!
        ctx.fillStyle = "#14b8a6"; ctx.strokeStyle = "#0f766e"; ctx.lineWidth = 1.6;
        ctx.fillRect(x + 1494, groundY - 102, 82, 26); ctx.strokeRect(x + 1494, groundY - 102, 82, 26);
        ctx.fillRect(x + 1588, groundY - 102, 82, 26); ctx.strokeRect(x + 1588, groundY - 102, 82, 26);
        // Black iron patio rail + teal Adirondack chairs!
        ctx.strokeStyle = "#18181b"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x + 1586, groundY - 22); ctx.lineTo(x + 1672, groundY - 22); ctx.stroke();
        for (let rx = 1590; rx <= 1668; rx += 13) { ctx.beginPath(); ctx.moveTo(x + rx, groundY - 22); ctx.lineTo(x + rx, groundY); ctx.stroke(); }
        ctx.fillStyle = "#2dd4bf";
        for (const cx of [1602, 1626, 1650]) {
          ctx.fillRect(x + cx, groundY - 16, 13, 12); ctx.fillRect(x + cx - 2, groundY - 8, 17, 4);
        }

        // --- 9. THE RECORD EXCHANGE (brick base, teal/green retro rock banner w/ orange-yellow lettering, vinyl sleeves in glass!) ---
        ctx.fillStyle = "#e7e5e4"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1700, groundY - 122, 208, 122); ctx.strokeRect(x + 1700, groundY - 122, 208, 122);
        // Low red brick base + dark glass windows
        ctx.fillStyle = "#9e3b2e"; ctx.fillRect(x + 1702, groundY - 24, 204, 24);
        ctx.fillStyle = "#1e293b"; ctx.fillRect(x + 1706, groundY - 78, 196, 54);
        ctx.fillStyle = "#09090b"; ctx.fillRect(x + 1790, groundY - 78, 28, 78);
        // Tilted vinyl album sleeves in display windows!
        const albCols = ["#f472b6","#38bdf8","#facc15","#22c55e","#f97316","#a855f7"];
        albCols.forEach((ac, i) => {
          const ax = x + 1716 + (i < 3 ? i * 24 : (i - 3) * 24 + 114);
          ctx.save(); ctx.translate(ax, groundY - 54); ctx.rotate(i % 2 === 0 ? -0.35 : 0.35);
          ctx.fillStyle = ac; ctx.fillRect(-7, -7, 14, 14);
          ctx.fillStyle = "#18181b"; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        });
        // Iconic teal/green illustrated marquee banner!
        const rxGrad = ctx.createLinearGradient(x + 1700, 0, x + 1908, 0);
        rxGrad.addColorStop(0, "#10b981"); rxGrad.addColorStop(0.25, "#0d9488"); rxGrad.addColorStop(0.75, "#0f766e"); rxGrad.addColorStop(1, "#22c55e");
        ctx.fillStyle = rxGrad; ctx.fillRect(x + 1702, groundY - 106, 204, 28);
        ctx.strokeStyle = "#18181b"; ctx.lineWidth = 2; ctx.strokeRect(x + 1702, groundY - 106, 204, 28);
        // Yellow spinning vinyl icons flanking lettering
        ctx.fillStyle = "#facc15";
        ctx.beginPath(); ctx.arc(x + 1720, groundY - 92, 8, 0, Math.PI * 2); ctx.arc(x + 1888, groundY - 92, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2.6;
        ctx.font = "900 10.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.strokeText("THE RECORD EXCHANGE", x + 1804, groundY - 88);
        ctx.fillText("THE RECORD EXCHANGE", x + 1804, groundY - 88);

        // --- 10. NORTH MARKET POP SHOP (iconic cobalt-blue painted brick, white sash windows, red door, bottle-cap sign!) ---
        ctx.fillStyle = "#1d4ed8"; ctx.strokeStyle = "#1e3a8a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1924, groundY - 166, 170, 166); ctx.strokeRect(x + 1924, groundY - 166, 170, 166);
        // White sash windows
        ctx.fillStyle = "#e0f2fe"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
        ctx.fillRect(x + 1978, groundY - 148, 28, 42); ctx.strokeRect(x + 1978, groundY - 148, 28, 42);
        ctx.fillRect(x + 2036, groundY - 148, 28, 42); ctx.strokeRect(x + 2036, groundY - 148, 28, 42);
        ctx.fillRect(x + 1978, groundY - 68, 28, 46); ctx.strokeRect(x + 1978, groundY - 68, 28, 46);
        ctx.fillRect(x + 2036, groundY - 68, 28, 46); ctx.strokeRect(x + 2036, groundY - 68, 28, 46);
        // Red entry door w/ white trim
        ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 1936, groundY - 68, 30, 68);
        ctx.fillStyle = "#dc2626"; ctx.fillRect(x + 1940, groundY - 60, 22, 60);
        // Horizontal retro "NORTH Market POP SHOP" fascia sign
        ctx.fillStyle = "#93c5fd"; ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1974, groundY - 98, 108, 22); ctx.strokeRect(x + 1974, groundY - 98, 108, 22);
        ctx.fillStyle = "#dc2626"; ctx.font = "italic 900 8.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("NORTH Market", x + 2012, groundY - 84);
        // Red/white bottle-cap icon on sign & hanging blade sign!
        for (const [bx, by, r] of [[2064, -87, 10], [1951, -80, 12]]) {
          ctx.fillStyle = "#dc2626"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(x + bx, groundY + by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#ffffff"; ctx.font = "900 4.6px 'DM Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText("POP", x + bx, groundY + by - 1); ctx.fillText("SHOP", x + bx, groundY + by + 5);
        }
        // Bistro sidewalk table
        ctx.fillStyle = "#18181b"; ctx.fillRect(x + 2012, groundY - 18, 22, 3); ctx.fillRect(x + 2022, groundY - 15, 2, 15);

        // --- 11. COLONIAL JEWELERS (pale-gray neoclassical granite, fluted columns, sleek black "COLONIAL JEWELERS" awning!) ---
        ctx.fillStyle = "#d6d3d1"; ctx.strokeStyle = "#57534e"; ctx.lineWidth = 2;
        ctx.fillRect(x + 2110, groundY - 166, 174, 166); ctx.strokeRect(x + 2110, groundY - 166, 174, 166);
        // Fluted stone pilasters
        ctx.fillStyle = "#e7e5e4";
        for (const px of [2116, 2152, 2228, 2264]) { ctx.fillRect(x + px, groundY - 150, 14, 150); ctx.strokeRect(x + px, groundY - 150, 14, 150); }
        // Upper dark windows
        ctx.fillStyle = "#44403c";
        ctx.fillRect(x + 2178, groundY - 144, 38, 42);
        // Sleek black awning with crisp white serif "COLONIAL JEWELERS"
        ctx.fillStyle = "#18181b"; ctx.fillRect(x + 2144, groundY - 94, 106, 28);
        ctx.fillStyle = "#f8fafc"; ctx.font = "800 10.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("COLONIAL", x + 2197, groundY - 81);
        ctx.font = "700 6.5px 'DM Sans', sans-serif";
        ctx.fillText("JEWELERS", x + 2197, groundY - 72);
        // Bronze/glass entry doors + steps
        ctx.fillStyle = "#78716c"; ctx.fillRect(x + 2168, groundY - 64, 58, 64);
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + 2178, groundY - 58, 38, 48);
        ctx.fillStyle = "#a8a29e"; ctx.fillRect(x + 2156, groundY - 8, 82, 8);
        // White globe sconce lamp
        ctx.fillStyle = "#18181b"; ctx.fillRect(x + 2138, groundY - 82, 5, 16);
        ctx.fillStyle = "#fef9c3"; ctx.beginPath(); ctx.arc(x + 2140.5, groundY - 86, 6, 0, Math.PI * 2); ctx.fill();

        // --- 12. EKIBEN (bright-white painted brick corner rowhouse, jet-black storefront cornice & glass, round black "EKIBEN" blade sign!) ---
        ctx.fillStyle = "#fafaf9"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 2300, groundY - 160, 168, 160); ctx.strokeRect(x + 2300, groundY - 160, 168, 160);
        // Upper black-framed windows
        ctx.fillStyle = "#18181b";
        for (const wx of [2318, 2368, 2418]) ctx.fillRect(x + wx, groundY - 142, 24, 38);
        // Glossy jet-black corner storefront trim + glass windows
        ctx.fillStyle = "#09090b"; ctx.fillRect(x + 2304, groundY - 84, 160, 84);
        ctx.fillStyle = "#1e293b"; ctx.fillRect(x + 2314, groundY - 70, 56, 56); ctx.fillRect(x + 2382, groundY - 70, 72, 56);
        ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(x + 2320, groundY - 64, 14, 42); ctx.fillRect(x + 2390, groundY - 64, 18, 42);
        // Tiny white interior counter hint
        ctx.fillStyle = "#f1f5f9"; ctx.fillRect(x + 2386, groundY - 30, 54, 12);
        // Iconic round black hanging "EKIBEN" blade sign!
        ctx.fillStyle = "#18181b"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x + 2348, groundY - 98, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.font = "900 7.2px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("EKIBEN", x + 2348, groundY - 95.5);
        // Little street sign "E. 5th"
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#18181b"; ctx.lineWidth = 1.4;
        ctx.fillRect(x + 2302, groundY - 114, 28, 11); ctx.strokeRect(x + 2302, groundY - 114, 28, 11);
        ctx.fillStyle = "#18181b"; ctx.font = "800 5.5px 'DM Sans', sans-serif";
        ctx.fillText("E. 5th", x + 2316, groundY - 106);

        // --- 13. BAKEHOUSE (red brick corner building, iconic Lester Bowie trumpet mural, cream/red storefront, A-frame & white patio chairs!) ---
        // Left terracotta-brick storefront wing (2484..2582)
        ctx.fillStyle = "#a3472c"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 2484, groundY - 168, 98, 168); ctx.strokeRect(x + 2484, groundY - 168, 98, 168);
        // Subtle cream upper windows + AC unit
        ctx.fillStyle = "#e7e5e4"; ctx.strokeStyle = "#57534e"; ctx.lineWidth = 1.2;
        for (const wx of [2498, 2538]) {
          ctx.fillRect(x + wx, groundY - 148, 26, 36); ctx.strokeRect(x + wx, groundY - 148, 26, 36);
          ctx.fillStyle = "#94a3b8"; ctx.fillRect(x + wx + 3, groundY - 144, 20, 28);
          ctx.fillStyle = "#e7e5e4";
        }
        ctx.fillStyle = "#d6d3d1"; ctx.fillRect(x + 2540, groundY - 122, 22, 12); // window AC
        // Classic cream cornice & deep-red Bakehouse transom panel
        ctx.fillStyle = "#f5f5f4"; ctx.fillRect(x + 2486, groundY - 82, 94, 18);
        ctx.fillStyle = "#991b1b"; ctx.fillRect(x + 2492, groundY - 78, 82, 11);
        ctx.fillStyle = "#fef3c7"; ctx.font = "800 6.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("BAKEHOUSE", x + 2533, groundY - 70);
        // Bright white-framed storefront glass + red entry door + A-frame sign
        ctx.fillStyle = "#f8fafc"; ctx.fillRect(x + 2490, groundY - 64, 86, 64);
        ctx.fillStyle = "#b91c1c"; ctx.fillRect(x + 2496, groundY - 58, 22, 58); // red door
        ctx.fillStyle = "#334155"; ctx.fillRect(x + 2500, groundY - 52, 14, 30);
        ctx.fillStyle = "#cbd5e1"; ctx.fillRect(x + 2524, groundY - 58, 46, 46); // big front display window
        ctx.fillStyle = "#1e293b"; ctx.fillRect(x + 2528, groundY - 54, 38, 38);
        // White A-frame sidewalk sign
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x + 2488, groundY - 2); ctx.lineTo(x + 2493, groundY - 24); ctx.lineTo(x + 2503, groundY - 24); ctx.lineTo(x + 2501, groundY - 2); ctx.closePath(); ctx.fill(); ctx.stroke();

        // Main deep-red painted brick corner wall (2582..2782) with famous Lester Bowie mural!
        ctx.fillStyle = "#992a24"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 2582, groundY - 174, 200, 174); ctx.strokeRect(x + 2582, groundY - 174, 200, 174);
        // Painterly colorful mural splashes (orange, gold, sky-blue, teal) behind the trumpeter!
        const splashColors = [
          [2650, -124, 28, "rgba(249,115,22,0.72)"],
          [2670, -110, 22, "rgba(56,189,248,0.62)"],
          [2640, -96,  24, "rgba(250,204,21,0.66)"],
          [2662, -138, 20, "rgba(239,68,68,0.62)"],
          [2680, -128, 16, "rgba(20,184,166,0.58)"],
          [2630, -132, 18, "rgba(251,146,60,0.64)"],
        ];
        for (const [sx, sy, sr, col] of splashColors) {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(x + sx, groundY + sy, sr, 0, Math.PI * 2); ctx.fill();
        }
        // Monochrome charcoal/sepia portrait silhouette of Lester Bowie playing trumpet!
        ctx.save();
        // Shoulders & torso
        ctx.fillStyle = "#292524";
        ctx.beginPath();
        ctx.moveTo(x + 2592, groundY - 66);
        ctx.quadraticCurveTo(x + 2592, groundY - 110, x + 2616, groundY - 114);
        ctx.lineTo(x + 2630, groundY - 114);
        ctx.lineTo(x + 2634, groundY - 66);
        ctx.closePath(); ctx.fill();
        // Subtle coat highlights
        ctx.fillStyle = "#78716c";
        ctx.fillRect(x + 2600, groundY - 102, 12, 34);
        // Head + signature crown/cap silhouette
        ctx.fillStyle = "#44403c";
        ctx.beginPath(); ctx.ellipse(x + 2618, groundY - 134, 14, 17, 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#1c1917";
        ctx.beginPath(); ctx.arc(x + 2615, groundY - 144, 13, Math.PI, 0); ctx.fill();
        // Hands + gleaming diagonal brass trumpet pointing toward the colorful burst!
        ctx.strokeStyle = "#d6d3d1"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x + 2628, groundY - 126); ctx.lineTo(x + 2678, groundY - 106); ctx.stroke();
        ctx.fillStyle = "#e7e5e4";
        ctx.beginPath(); ctx.moveTo(x + 2674, groundY - 109); ctx.lineTo(x + 2689, groundY - 114); ctx.lineTo(x + 2684, groundY - 96); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#a8a29e"; ctx.fillRect(x + 2644, groundY - 122, 10, 8);
        ctx.restore();
        // Right side white-framed windows on the 3-story brick wall
        for (const wx of [2702, 2746]) {
          for (const wy of [groundY - 146, groundY - 102]) {
            ctx.fillStyle = "#f5f5f4"; ctx.fillRect(x + wx - 2, wy - 2, 20, 30);
            ctx.fillStyle = "#57534e"; ctx.fillRect(x + wx, wy, 16, 26);
            ctx.fillStyle = "#e7e5e4"; ctx.fillRect(x + wx, wy + 12, 16, 2);
          }
        }
        // Ground-floor dark café windows
        ctx.fillStyle = "#1c1917";
        ctx.fillRect(x + 2636, groundY - 56, 30, 56);
        ctx.fillRect(x + 2700, groundY - 56, 52, 42);
        ctx.fillStyle = "#334155";
        ctx.fillRect(x + 2640, groundY - 52, 22, 48);
        ctx.fillRect(x + 2704, groundY - 52, 44, 34);
        // White wire café bistro chairs & tiny patio table out front!
        ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 1.6;
        for (const cx of [2688, 2722, 2756]) {
          ctx.beginPath();
          ctx.moveTo(x + cx - 6, groundY - 16); ctx.lineTo(x + cx + 6, groundY - 16);
          ctx.moveTo(x + cx - 5, groundY - 16); ctx.lineTo(x + cx - 5, groundY - 2);
          ctx.moveTo(x + cx + 5, groundY - 16); ctx.lineTo(x + cx + 5, groundY - 2);
          ctx.moveTo(x + cx - 6, groundY - 26); ctx.lineTo(x + cx - 6, groundY - 16);
          ctx.stroke();
        }
        ctx.fillStyle = "#e7e5e4"; ctx.fillRect(x + 2698, groundY - 20, 18, 3);
        ctx.fillRect(x + 2706, groundY - 17, 2.5, 15);
        // Classic blue-post glowing globe lamppost right beside the mural!
        ctx.fillStyle = "#1e3a8a"; ctx.fillRect(x + 2658, groundY - 102, 5, 102);
        ctx.fillStyle = "#fef9c3"; ctx.strokeStyle = "#18181b"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x + 2660.5, groundY - 106, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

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

      } else if (lm.id === "ud") {
        // Standalone Stage 4: University of Delaware campus & Newark Main Street!
        ctx.save();
        ctx.globalAlpha = alpha;

        // Lush campus green lawn + brick promenade strip
        ctx.fillStyle = "#4d7c0f"; ctx.fillRect(x, groundY - 26, tileW, 26);
        ctx.fillStyle = "#65a30d";
        for (let gx = 0; gx < tileW; gx += 48) ctx.fillRect(x + gx, groundY - 26, 24, 26);
        ctx.fillStyle = "#b4533c";
        ctx.fillRect(x, groundY - 10, tileW, 10);

        // --- UD 1: MEMORIAL HALL & THE GREEN (24..418) ---
        ctx.fillStyle = "#166534";
        ctx.beginPath(); ctx.arc(x + 56, groundY - 68, 38, 0, Math.PI * 2); ctx.arc(x + 92, groundY - 56, 26, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 358, groundY - 70, 36, 0, Math.PI * 2); ctx.arc(x + 394, groundY - 54, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#992f2b"; ctx.strokeStyle = "#450a0a"; ctx.lineWidth = 1.8;
        ctx.fillRect(x + 86, groundY - 82, 272, 62); ctx.strokeRect(x + 86, groundY - 82, 272, 62);
        ctx.fillStyle = "#e7e5e4";
        for (const wx of [102, 134, 294, 326]) ctx.fillRect(x + wx, groundY - 66, 16, 28);
        ctx.fillStyle = "#a83632"; ctx.fillRect(x + 166, groundY - 114, 112, 94); ctx.strokeRect(x + 166, groundY - 114, 112, 94);
        ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 1.6;
        ctx.fillRect(x + 204, groundY - 156, 36, 32); ctx.strokeRect(x + 204, groundY - 156, 36, 32);
        ctx.fillStyle = "#64748b";
        ctx.beginPath(); ctx.arc(x + 222, groundY - 156, 18, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath(); ctx.moveTo(x + 160, groundY - 114); ctx.lineTo(x + 222, groundY - 134); ctx.lineTo(x + 284, groundY - 114); ctx.closePath(); ctx.fill(); ctx.stroke();
        for (const cx of [174, 200, 232, 258]) ctx.fillRect(x + cx, groundY - 114, 10, 94);

        // Classic campus lamp posts on The Green
        for (const lx of [34, 424, 1072, 1432]) {
          ctx.fillStyle = "#1e293b"; ctx.fillRect(x + lx, groundY - 64, 4, 44);
          ctx.fillStyle = night ? "#fef08a" : "#fde68a";
          ctx.beginPath(); ctx.arc(x + lx + 2, groundY - 66, 5.5, 0, Math.PI * 2); ctx.fill();
        }

        // --- UD 2: DELAWARE BLUE HENS FIELD HOUSE (448..804) ---
        ctx.fillStyle = "#f5f0e1"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 458, groundY - 26);
        ctx.lineTo(x + 458, groundY - 118);
        ctx.quadraticCurveTo(x + 631, groundY - 184, x + 804, groundY - 118);
        ctx.lineTo(x + 804, groundY - 26);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#924034"; ctx.fillRect(x + 458, groundY - 56, 346, 30);
        ctx.fillStyle = "#f8fafc"; ctx.font = "800 9px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("FIELD HOUSE", x + 631, groundY - 38);
        ctx.fillStyle = "#1d4ed8"; ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(x + 631, groundY - 124, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#facc15";
        ctx.beginPath(); ctx.moveTo(x + 644, groundY - 126); ctx.lineTo(x + 659, groundY - 120); ctx.lineTo(x + 644, groundY - 116); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#1d4ed8"; ctx.lineWidth = 3.5;
        ctx.font = "italic 900 18px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.strokeText("DELAWARE", x + 631, groundY - 88);
        ctx.fillStyle = "#facc15"; ctx.fillText("DELAWARE", x + 631, groundY - 88);
        ctx.font = "italic 900 13px 'DM Sans', sans-serif";
        ctx.strokeText("BLUE HENS", x + 631, groundY - 72);
        ctx.fillText("BLUE HENS", x + 631, groundY - 72);

        // --- UD 3: OLD COLLEGE HALL (832..1056) ---
        ctx.fillStyle = "#881f1b"; ctx.strokeStyle = "#450a0a"; ctx.lineWidth = 1.8;
        ctx.fillRect(x + 834, groundY - 96, 218, 70); ctx.strokeRect(x + 834, groundY - 96, 218, 70);
        // Steep slate roof & slender white spire cupola
        ctx.fillStyle = "#334155";
        ctx.beginPath(); ctx.moveTo(x + 826, groundY - 96); ctx.lineTo(x + 943, groundY - 134); ctx.lineTo(x + 1060, groundY - 96); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#f8fafc"; ctx.fillRect(x + 927, groundY - 166, 32, 34); ctx.strokeRect(x + 927, groundY - 166, 32, 34);
        ctx.fillStyle = "#1e293b";
        ctx.beginPath(); ctx.moveTo(x + 923, groundY - 166); ctx.lineTo(x + 943, groundY - 188); ctx.lineTo(x + 963, groundY - 166); ctx.closePath(); ctx.fill();
        // Arched glowing window bays & white front portico
        for (let wx = 852; wx <= 1020; wx += 28) {
          ctx.fillStyle = night ? "#fef08a" : "#e2e8f0";
          ctx.fillRect(x + wx, groundY - 82, 13, 24);
          ctx.fillRect(x + wx, groundY - 50, 13, 20);
        }
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(x + 914, groundY - 88, 58, 62);
        ctx.fillStyle = "#1e3a8a"; ctx.fillRect(x + 934, groundY - 54, 18, 28);

        // --- UD 4: DELAWARE STADIUM (1096..1396) ---
        // Stadium light towers on left & right
        for (const stx of [1112, 1380]) {
          ctx.fillStyle = "#475569"; ctx.fillRect(x + stx - 3, groundY - 168, 6, 142);
          ctx.fillStyle = "#1e293b"; ctx.fillRect(x + stx - 20, groundY - 178, 40, 14);
          ctx.fillStyle = night ? "#fef9c3" : "#f8fafc";
          for (let lx = -14; lx <= 14; lx += 7) ctx.fillRect(x + stx + lx - 2, groundY - 175, 4, 8);
        }
        // Tiered concrete bleachers & blue/gold facade band
        ctx.fillStyle = "#64748b"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1126, groundY - 96, 240, 70); ctx.strokeRect(x + 1126, groundY - 96, 240, 70);
        ctx.fillStyle = "#1d4ed8"; ctx.fillRect(x + 1126, groundY - 96, 240, 24);
        ctx.fillStyle = "#facc15"; ctx.fillRect(x + 1126, groundY - 72, 240, 6);
        for (let ry = 42; ry <= 62; ry += 8) {
          ctx.fillStyle = "#cbd5e1"; ctx.fillRect(x + 1134, groundY - ry, 224, 4);
        }
        // Center stadium scoreboard
        ctx.fillStyle = "#0f172a"; ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1196, groundY - 144, 100, 44); ctx.strokeRect(x + 1196, groundY - 144, 100, 44);
        ctx.fillStyle = "#fde047"; ctx.font = "900 12px 'Bungee', Impact, sans-serif"; ctx.textAlign = "center";
        ctx.fillText("HENS", x + 1246, groundY - 122);
        ctx.fillStyle = "#38bdf8"; ctx.font = "800 8px 'DM Sans', sans-serif";
        ctx.fillText("24  ·  07", x + 1246, groundY - 108);

        // --- UD 5: MORRIS LIBRARY (1448..1628) ---
        ctx.fillStyle = "#9a342a"; ctx.strokeStyle = "#450a0a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1448, groundY - 124, 180, 98); ctx.strokeRect(x + 1448, groundY - 124, 180, 98);
        ctx.fillStyle = "#f1f5f9"; ctx.fillRect(x + 1444, groundY - 134, 188, 12); ctx.strokeRect(x + 1444, groundY - 134, 188, 12);
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath(); ctx.moveTo(x + 1486, groundY - 134); ctx.lineTo(x + 1538, groundY - 156); ctx.lineTo(x + 1590, groundY - 134); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Tall vertical library windows
        for (let wx = 1464; wx <= 1598; wx += 26) {
          ctx.fillStyle = night ? "#fef08a" : "#dbeafe";
          ctx.fillRect(x + wx, groundY - 112, 16, 62);
          ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 1.4; ctx.strokeRect(x + wx, groundY - 112, 16, 62);
        }
        ctx.fillStyle = "#1e3a8a"; ctx.fillRect(x + 1518, groundY - 46, 40, 20);

        // --- UD 6: NEWARK MAIN STREET (Klondike Kate's · Deer Park Tavern · UDairy Creamery) ---
        // Klondike Kate's (1648..1782)
        ctx.fillStyle = "#7c2d12"; ctx.strokeStyle = "#292524"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1648, groundY - 112, 134, 86); ctx.strokeRect(x + 1648, groundY - 112, 134, 86);
        ctx.fillStyle = "#14532d"; ctx.fillRect(x + 1644, groundY - 118, 142, 22);
        ctx.fillStyle = "#fde68a"; ctx.font = "900 9.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("KLONDIKE KATE'S", x + 1715, groundY - 103);
        for (const wx of [1662, 1700, 1738]) {
          ctx.fillStyle = night ? "#fef08a" : "#cbd5e1"; ctx.fillRect(x + wx, groundY - 82, 24, 34);
        }

        // Deer Park Tavern (1792..1928)
        ctx.fillStyle = "#3f2c22"; ctx.strokeStyle = "#1c1917"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1792, groundY - 116, 136, 90); ctx.strokeRect(x + 1792, groundY - 116, 136, 90);
        ctx.fillStyle = "#78350f";
        ctx.beginPath(); ctx.moveTo(x + 1786, groundY - 116); ctx.lineTo(x + 1860, groundY - 144); ctx.lineTo(x + 1934, groundY - 116); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#18181b"; ctx.fillRect(x + 1804, groundY - 94, 112, 22);
        ctx.fillStyle = "#fef08a"; ctx.font = "900 9.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("DEER PARK TAVERN", x + 1860, groundY - 79);
        ctx.fillStyle = night ? "#fde68a" : "#fed7aa";
        ctx.fillRect(x + 1812, groundY - 62, 30, 30); ctx.fillRect(x + 1878, groundY - 62, 30, 30);

        // UDairy Creamery (1938..2068)
        ctx.fillStyle = "#e0f2fe"; ctx.strokeStyle = "#1d4ed8"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1938, groundY - 96, 130, 70); ctx.strokeRect(x + 1938, groundY - 96, 130, 70);
        ctx.fillStyle = "#1d4ed8"; ctx.fillRect(x + 1934, groundY - 108, 138, 24);
        ctx.fillStyle = "#facc15"; ctx.font = "900 10.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("UDairy", x + 2003, groundY - 92);
        // Cute roof ice cream scoop cone icon
        ctx.fillStyle = "#d97706";
        ctx.beginPath(); ctx.moveTo(x + 1995, groundY - 108); ctx.lineTo(x + 2011, groundY - 108); ctx.lineTo(x + 2003, groundY - 122); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(x + 2003, groundY - 126, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = night ? "#fef08a" : "#bae6fd"; ctx.fillRect(x + 1954, groundY - 72, 98, 34);

        ctx.restore();

      } else if (lm.id === "riverwalk") {
        // Standalone Stage 5: Wilmington Riverwalk (Hyatt Place + Iron Hill Brewery + Children's Museum + Mini Golf)
        if (true) {
          ctx.save();
          ctx.globalAlpha = alpha;

          // Christina River strip behind the Riverwalk attractions
          ctx.fillStyle = "#7ea6c4"; ctx.fillRect(x, groundY - 40, tileW, 20);
          ctx.fillStyle = "rgba(255,255,255,0.42)";
          for (const wx of [40, 260, 520, 820, 1080]) ctx.fillRect(x + wx, groundY - 32, 62, 2.5);

          // --- RW 1: HYATT PLACE WILMINGTON RIVERFRONT (16..312) ---
          // Dark charcoal brick Riverfront Events wing on left
          ctx.fillStyle = "#52525b"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
          ctx.fillRect(x + 16, groundY - 86, 86, 86); ctx.strokeRect(x + 16, groundY - 86, 86, 86);
          ctx.fillStyle = "#e2e8f0"; ctx.font = "italic 800 6.5px Georgia, serif"; ctx.textAlign = "center";
          ctx.fillText("RIVERFRONT Events", x + 59, groundY - 72);
          // Main white/light-gray hotel tower
          ctx.fillStyle = "#e5e7eb"; ctx.fillRect(x + 92, groundY - 168, 214, 168); ctx.strokeRect(x + 92, groundY - 168, 214, 168);
          // Soaring blue-green glass atrium rising above roofline!
          ctx.fillStyle = "#38bdf8"; ctx.strokeStyle = "#0e7490"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x + 178, groundY - 188); ctx.lineTo(x + 236, groundY - 178); ctx.lineTo(x + 236, groundY - 26); ctx.lineTo(x + 178, groundY - 26); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1.2;
          for (let wy = groundY - 168; wy < groundY - 32; wy += 20) { ctx.beginPath(); ctx.moveTo(x + 178, wy); ctx.lineTo(x + 236, wy); ctx.stroke(); }
          // Room windows left & right
          ctx.fillStyle = "#475569";
          for (const wy of [groundY - 150, groundY - 122, groundY - 94]) {
            for (const wx of [104, 130, 154, 250, 276]) ctx.fillRect(x + wx, wy, 16, 18);
          }
          // Angled white steel porte-cochere canopy
          ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x + 130, groundY - 62); ctx.lineTo(x + 266, groundY - 72); ctx.lineTo(x + 266, groundY - 62); ctx.lineTo(x + 130, groundY - 52); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#3f3f46"; ctx.fillRect(x + 138, groundY - 52, 8, 52); ctx.fillRect(x + 252, groundY - 62, 8, 62);
          ctx.fillStyle = "#1e293b"; ctx.font = "900 9px 'DM Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText("HYATT PLACE", x + 136, groundY - 155);

          // --- RW 2: IRON HILL BREWERY & RESTAURANT (330..610) ---
          ctx.fillStyle = "#c2b29b"; ctx.strokeStyle = "#44403c"; ctx.lineWidth = 2;
          ctx.fillRect(x + 332, groundY - 118, 276, 118); ctx.strokeRect(x + 332, groundY - 118, 276, 118);
          // Tall arched warehouse bays
          ctx.strokeStyle = "#78716c"; ctx.lineWidth = 1.6;
          for (let i = 0; i < 5; i++) {
            const bx = x + 344 + i * 52;
            ctx.beginPath(); ctx.moveTo(bx, groundY); ctx.lineTo(bx, groundY - 94); ctx.arc(bx + 20, groundY - 94, 20, Math.PI, 0); ctx.lineTo(bx + 40, groundY); ctx.stroke();
            ctx.fillStyle = "#334155"; ctx.fillRect(bx + 4, groundY - 96, 32, 22);
          }
          // Subtle pale-blue projected "IRON HILL" letters across the brick!
          ctx.fillStyle = "rgba(186, 230, 253, 0.52)";
          ctx.font = "900 30px 'DM Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText("IRON HILL", x + 470, groundY - 38);
          // Bold glowing red rooftop sign: "IRON HILL BREWERY"
          ctx.fillStyle = "#18181b"; ctx.fillRect(x + 348, groundY - 142, 244, 24);
          ctx.fillStyle = "#ef4444"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.2;
          ctx.font = "900 16px 'DM Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText("IRON HILL BREWERY", x + 470, groundY - 124);

          // --- RW 3: DELAWARE CHILDREN'S MUSEUM — DCM (630..920) ---
          // Iconic dark clock/weathervane tower w/ red roof & golden rooster!
          ctx.fillStyle = "#1e293b"; ctx.strokeStyle = "#09090b"; ctx.lineWidth = 2;
          ctx.fillRect(x + 644, groundY - 156, 36, 156); ctx.strokeRect(x + 644, groundY - 156, 36, 156);
          ctx.fillStyle = "#dc2626";
          ctx.beginPath(); ctx.moveTo(x + 638, groundY - 156); ctx.lineTo(x + 662, groundY - 180); ctx.lineTo(x + 686, groundY - 156); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(x + 662, groundY - 186, 5, 0, Math.PI * 2); ctx.fill(); // golden weathervane rooster
          // Bright corrugated yellow building!
          ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#854d0e"; ctx.lineWidth = 2;
          ctx.fillRect(x + 680, groundY - 118, 238, 118); ctx.strokeRect(x + 680, groundY - 118, 238, 118);
          ctx.strokeStyle = "rgba(180,130,10,0.28)"; ctx.lineWidth = 1;
          for (let lx = 690; lx < 914; lx += 8) { ctx.beginPath(); ctx.moveTo(x + lx, groundY - 116); ctx.lineTo(x + lx, groundY); ctx.stroke(); }
          // Rainbow "D C M" lettering!
          ctx.font = "900 38px 'DM Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillStyle = "#22c55e"; ctx.fillText("D", x + 762, groundY - 64);
          ctx.fillStyle = "#ec4899"; ctx.fillText("C", x + 802, groundY - 64);
          ctx.fillStyle = "#0ea5e9"; ctx.fillText("M", x + 848, groundY - 64);
          ctx.fillStyle = "#0f172a"; ctx.font = "800 8px 'DM Sans', sans-serif";
          ctx.fillText("Delaware Children's Museum", x + 804, groundY - 50);
          // Red entrance canopy
          ctx.fillStyle = "#ef4444"; ctx.fillRect(x + 632, groundY - 66, 60, 10);
          ctx.fillStyle = "#1e293b";
          for (const wx of [734, 772, 818, 864]) ctx.fillRect(x + wx, groundY - 38, 18, 24);

          // --- RW 4: RIVERWALK MINI GOLF (940..1202) ---
          // Blue & white riverfront backdrop building
          ctx.fillStyle = "#f8fafc"; ctx.fillRect(x + 1044, groundY - 112, 134, 112);
          ctx.fillStyle = "#1d4ed8"; ctx.fillRect(x + 948, groundY - 82, 116, 82);
          ctx.fillStyle = "#a3e635"; ctx.fillRect(x + 942, groundY - 94, 48, 94);
          // Emerald green putting turf + terracotta brick edging!
          ctx.fillStyle = "#15803d"; ctx.strokeStyle = "#9a3412"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.ellipse(x + 1070, groundY - 22, 122, 22, 0, Math.PI, 0); ctx.lineTo(x + 1192, groundY); ctx.lineTo(x + 948, groundY); ctx.closePath(); ctx.fill(); ctx.stroke();
          // Big rock & wooden rope-rail pond posts
          ctx.fillStyle = "#94a3b8"; ctx.beginPath(); ctx.ellipse(x + 1054, groundY - 38, 24, 18, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#78583c";
          for (const px of [968, 996, 1024]) ctx.fillRect(x + px, groundY - 46, 5, 22);
          ctx.strokeStyle = "#fef3c7"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x + 968, groundY - 38); ctx.lineTo(x + 1028, groundY - 38); ctx.stroke();
          // Little white putting-green hole flagstick!
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x + 1128, groundY - 16); ctx.lineTo(x + 1128, groundY - 58); ctx.stroke();
          ctx.fillStyle = "#ef4444";
          ctx.beginPath(); ctx.moveTo(x + 1128, groundY - 58); ctx.lineTo(x + 1152, groundY - 50); ctx.lineTo(x + 1128, groundY - 42); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#ffffff"; ctx.font = "900 8px 'DM Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText("MINI GOLF", x + 1070, groundY - 10);

          // Iconic turquoise post-lit Riverwalk railing & RIVERFRONT lampposts!
          ctx.fillStyle = "rgba(14,165,233,0.16)"; ctx.fillRect(x, groundY - 22, tileW, 22);
          ctx.strokeStyle = "#0891b2"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x, groundY - 22); ctx.lineTo(x + tileW, groundY - 22); ctx.stroke();
          ctx.lineWidth = 2;
          for (let rx = 0; rx < tileW; rx += 42) {
            ctx.beginPath(); ctx.moveTo(x + rx, groundY - 22); ctx.lineTo(x + rx, groundY); ctx.stroke();
            ctx.fillStyle = "#fef08a"; ctx.fillRect(x + rx - 2, groundY - 26, 4, 4);
          }
          for (const lx of [318, 620, 932]) {
            ctx.fillStyle = "#18181b"; ctx.fillRect(x + lx - 2.5, groundY - 142, 5, 122);
            ctx.fillStyle = "#1e3a8a"; ctx.fillRect(x + lx - 14, groundY - 110, 12, 32);
            ctx.fillStyle = "#fef9c3"; ctx.beginPath(); ctx.arc(x + lx, groundY - 144, 6.5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }

      } else if (lm.id === "rehoboth") {
        // FULL Rehoboth Boardwalk lineup: all 9 branded favorites + Mini Golf + 6 generic boardwalk shops in between!
        const drawGenericShop = (sx, w, h, wall, awningA, awningB, title, signCol, accent) => {
          ctx.fillStyle = wall; ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
          ctx.fillRect(x + sx, groundY - h, w, h); ctx.strokeRect(x + sx, groundY - h, w, h);
          // Sign fascia
          ctx.fillStyle = signCol;
          ctx.fillRect(x + sx + 6, groundY - h + 8, w - 12, 22);
          ctx.fillStyle = "#ffffff"; ctx.font = "900 9.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
          ctx.fillText(title, x + sx + w / 2, groundY - h + 22);
          // Striped boardwalk awning
          const awY = groundY - Math.min(68, h - 34);
          const stripes = Math.max(4, Math.floor((w - 8) / 14));
          const sw = (w - 8) / stripes;
          for (let i = 0; i < stripes; i++) {
            ctx.fillStyle = i % 2 === 0 ? awningA : awningB;
            ctx.fillRect(x + sx + 4 + i * sw, awY, sw + 0.5, 14);
          }
          ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 1.4;
          ctx.strokeRect(x + sx + 4, awY, w - 8, 14);
          // Storefront window & door
          ctx.fillStyle = night ? "#fef08a" : "#1e293b";
          ctx.fillRect(x + sx + 12, awY + 20, w - 24, Math.max(24, groundY - (awY + 26)));
          ctx.fillStyle = accent;
          ctx.fillRect(x + sx + 16, awY + 24, Math.max(12, (w - 40) * 0.45), 14);
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          ctx.fillRect(x + sx + w - 26, awY + 22, 8, Math.max(18, groundY - (awY + 32)));
        };

        // --- 1. THRASHER'S (12..160) ---
        ctx.fillStyle = "#c9b399"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 12, groundY - 110, 148, 110); ctx.strokeRect(x + 12, groundY - 110, 148, 110);
        const plankCols = ["#a47e5c","#6f8d9c","#d4bfa5","#876a52","#527385"];
        for (let py = groundY - 70; py < groundY - 4; py += 10) {
          ctx.fillStyle = plankCols[Math.floor(py / 10) % plankCols.length];
          ctx.fillRect(x + 14, py, 144, 8);
        }
        ctx.fillStyle = "#1c1917"; ctx.fillRect(x + 32, groundY - 72, 108, 42);
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + 32, groundY - 34, 108, 8);
        ctx.fillStyle = "#1d4ed8"; ctx.strokeStyle = "#1e3a8a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 8, groundY - 72); ctx.lineTo(x + 20, groundY - 114); ctx.lineTo(x + 152, groundY - 114); ctx.lineTo(x + 164, groundY - 72); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.save();
        ctx.font = "900 20px Georgia, serif"; ctx.textAlign = "center";
        ctx.strokeStyle = "#ea580c"; ctx.lineWidth = 4; ctx.strokeText("Thrasher's", x + 86, groundY - 87);
        ctx.fillStyle = "#ffffff"; ctx.fillText("Thrasher's", x + 86, groundY - 87);
        ctx.restore();

        // Generic shop A: SURF SHOP (172..296)
        drawGenericShop(172, 124, 104, "#e0f2fe", "#0284c7", "#ffffff", "SURF SHOP", "#0369a1", "#fb7185");
        // Cute standing surfboards outside Surf Shop
        ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.ellipse(x + 186, groundY - 22, 4, 16, -0.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.ellipse(x + 196, groundY - 20, 4, 14, 0.08, 0, Math.PI * 2); ctx.fill();

        // --- 2. KOHR BROS (+136) ---
        ctx.save(); ctx.translate(136, 0);
        ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
        ctx.fillRect(x + 172, groundY - 114, 152, 114); ctx.strokeRect(x + 172, groundY - 114, 152, 114);
        ctx.fillStyle = "#38bdf8"; ctx.fillRect(x + 174, groundY - 36, 148, 34);
        ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1;
        for (let tx = 188; tx < 320; tx += 16) { ctx.beginPath(); ctx.moveTo(x + tx, groundY - 36); ctx.lineTo(x + tx, groundY - 2); ctx.stroke(); }
        ctx.fillStyle = "#fef9c3"; ctx.fillRect(x + 190, groundY - 76, 116, 40);
        ctx.fillStyle = "#0284c7"; ctx.strokeStyle = "#0369a1"; ctx.lineWidth = 2;
        ctx.fillRect(x + 174, groundY - 112, 148, 36); ctx.strokeRect(x + 174, groundY - 112, 148, 36);
        ctx.fillStyle = "#ffffff"; ctx.font = "900 17px Georgia, serif"; ctx.textAlign = "left";
        ctx.fillText("KOHR", x + 180, groundY - 89);
        ctx.textAlign = "right"; ctx.fillText("BROS", x + 316, groundY - 89);
        ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.moveTo(x + 241, groundY - 90); ctx.lineTo(x + 253, groundY - 90); ctx.lineTo(x + 247, groundY - 77); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.arc(x + 244, groundY - 95, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x + 250, groundY - 97, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // Generic shop B: FUNNEL CAKE (472..596)
        drawGenericShop(472, 124, 98, "#fff7ed", "#dc2626", "#fef3c7", "FUNNEL CAKE", "#991b1b", "#facc15");

        // --- 3. GROTTO PIZZA (+272) ---
        ctx.save(); ctx.translate(272, 0);
        ctx.fillStyle = "#fef3c7"; ctx.strokeStyle = "#44403c"; ctx.lineWidth = 2;
        ctx.fillRect(x + 336, groundY - 86, 166, 86); ctx.strokeRect(x + 336, groundY - 86, 166, 86);
        ctx.fillStyle = "#991b1b";
        ctx.beginPath(); ctx.moveTo(x + 330, groundY - 62); ctx.lineTo(x + 344, groundY - 92); ctx.lineTo(x + 388, groundY - 92); ctx.lineTo(x + 388, groundY - 62); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 450, groundY - 62); ctx.lineTo(x + 450, groundY - 92); ctx.lineTo(x + 494, groundY - 92); ctx.lineTo(x + 508, groundY - 62); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + 386, groundY - 122, 66, 122); ctx.strokeRect(x + 386, groundY - 122, 66, 122);
        ctx.fillStyle = "#991b1b";
        ctx.beginPath(); ctx.moveTo(x + 378, groundY - 118); ctx.lineTo(x + 394, groundY - 134); ctx.lineTo(x + 444, groundY - 134); ctx.lineTo(x + 460, groundY - 118); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#dc2626"; ctx.font = "900 13px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("Grotto", x + 419, groundY - 101);
        ctx.fillText("Pizza", x + 419, groundY - 87);
        ctx.fillStyle = "#292524"; ctx.fillRect(x + 402, groundY - 56, 34, 56);
        ctx.fillStyle = "#1d4ed8"; ctx.fillRect(x + 440, groundY - 64, 10, 10);
        ctx.fillStyle = "#dc2626"; ctx.fillRect(x + 450, groundY - 64, 14, 10);
        ctx.restore();

        // Generic shop C: ARCADE · SKEE-BALL (792..924)
        drawGenericShop(792, 132, 118, "#1e1b4b", "#ec4899", "#38bdf8", "ARCADE GAMES", "#831843", "#22d3ee");

        // --- 4. DOLLE'S SALT WATER TAFFY (+422) ---
        ctx.save(); ctx.translate(422, 0);
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(x + 536, groundY - 150, 128, 150);
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
        ctx.fillRect(x + 514, groundY - 114, 152, 114); ctx.strokeRect(x + 514, groundY - 114, 152, 114);
        ctx.fillStyle = "#06b6d4"; ctx.fillRect(x + 510, groundY - 118, 160, 14);
        ctx.fillStyle = "#0284c7"; ctx.fillRect(x + 530, groundY - 64, 120, 10);
        ctx.strokeStyle = "#14121d"; ctx.lineWidth = 4;
        ctx.font = "italic 900 32px Georgia, serif"; ctx.textAlign = "center";
        ctx.strokeText("Dolle's", x + 590, groundY - 142);
        ctx.fillStyle = "#f97316"; ctx.fillText("Dolle's", x + 590, groundY - 142);
        ctx.font = "800 8px 'DM Sans', sans-serif";
        ctx.fillStyle = "#ea580c"; ctx.fillText("SALT WATER TAFFY", x + 590, groundY - 127);
        ctx.restore();

        // Generic shop D: SHADES & TOWELS (1102..1224)
        drawGenericShop(1102, 122, 102, "#fef9c3", "#0d9488", "#fde047", "SHADES & TOWELS", "#115e59", "#f43f5e");

        // --- 5. SUNSATIONS & 6. THE BEACH SHOP (+558) ---
        ctx.save(); ctx.translate(558, 0);
        ctx.fillStyle = "#cfe8ee"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
        ctx.fillRect(x + 678, groundY - 124, 154, 124); ctx.strokeRect(x + 678, groundY - 124, 154, 124);
        ctx.fillStyle = "#0369a1";
        ctx.beginPath(); ctx.moveTo(x + 678, groundY - 82); ctx.quadraticCurveTo(x + 755, groundY - 112, x + 832, groundY - 86); ctx.lineTo(x + 832, groundY - 72); ctx.lineTo(x + 678, groundY - 72); ctx.closePath(); ctx.fill();
        ctx.save();
        const sg = ctx.createLinearGradient(0, groundY - 112, 0, groundY - 88);
        sg.addColorStop(0, "#ef4444"); sg.addColorStop(1, "#facc15");
        ctx.font = "italic 900 17px 'DM Sans', sans-serif";
        ctx.strokeStyle = "#0c4a6e"; ctx.lineWidth = 3.5;
        ctx.textAlign = "right";
        ctx.strokeText("SUNSATI", x + 763, groundY - 92);
        ctx.fillStyle = sg; ctx.fillText("SUNSATI", x + 763, groundY - 92);
        ctx.textAlign = "left";
        ctx.strokeText("NS", x + 784, groundY - 92);
        ctx.fillText("NS", x + 784, groundY - 92);
        ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#ea580c"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(x + 774, groundY - 98, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#0f172a"; ctx.fillRect(x + 768, groundY - 101, 12, 3.8);
        ctx.restore();
        ctx.fillStyle = "#0284c7"; ctx.fillRect(x + 688, groundY - 62, 134, 62);
        ctx.fillStyle = "#e0f2fe"; ctx.fillRect(x + 694, groundY - 56, 38, 44); ctx.fillRect(x + 738, groundY - 56, 34, 52); ctx.fillRect(x + 778, groundY - 56, 38, 44);
        ctx.fillStyle = "#f97316"; ctx.fillRect(x + 704, groundY - 46, 14, 16); ctx.fillStyle = "#f43f5e"; ctx.fillRect(x + 788, groundY - 46, 14, 16);
        for (const lx of [712, 755, 798]) { ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(x + lx, groundY - 66, 4, Math.PI, 0); ctx.fill(); }

        ctx.fillStyle = "#9e3b2e"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 844, groundY - 122, 148, 122); ctx.strokeRect(x + 844, groundY - 122, 148, 122);
        ctx.fillStyle = "#18181b"; ctx.fillRect(x + 850, groundY - 104, 136, 26);
        ctx.strokeStyle = "#f5f5f4"; ctx.lineWidth = 1.2; ctx.strokeRect(x + 853, groundY - 101, 130, 20);
        ctx.fillStyle = "#ffffff"; ctx.font = "800 11.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("THE BEACH SHOP", x + 918, groundY - 87);
        for (const lx of [872, 918, 964]) { ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.arc(x + lx, groundY - 108, 4.5, Math.PI, 0); ctx.fill(); }
        ctx.fillStyle = "#1e293b"; ctx.fillRect(x + 856, groundY - 68, 56, 60); ctx.fillRect(x + 924, groundY - 68, 56, 60);
        ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.fillRect(x + 862, groundY - 60, 12, 42); ctx.fillRect(x + 930, groundY - 60, 12, 42);
        ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.4;
        ctx.fillRect(x + 854, groundY - 20, 42, 6); ctx.fillRect(x + 854, groundY - 12, 42, 4);
        ctx.fillStyle = "#78350f"; ctx.fillRect(x + 952, groundY - 26, 18, 26);
        ctx.fillStyle = "#18181b"; ctx.fillRect(x + 955, groundY - 23, 12, 18);
        ctx.restore();

        // Generic shop E: LEMONADE & SNACKS (1562..1688)
        drawGenericShop(1562, 126, 94, "#fef3c7", "#eab308", "#ffffff", "LEMONADE", "#a16207", "#84cc16");

        // --- 7. SEA SHELL SHOP & 8. FISHER'S POPCORN (+696) ---
        ctx.save(); ctx.translate(696, 0);
        ctx.fillStyle = "#d8efe8"; ctx.strokeStyle = "#0f766e"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1004, groundY - 88, 152, 88); ctx.strokeRect(x + 1004, groundY - 88, 152, 88);
        ctx.fillStyle = "#06b6d4"; ctx.strokeStyle = "#0e7490"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 998, groundY - 84); ctx.lineTo(x + 1080, groundY - 142); ctx.lineTo(x + 1162, groundY - 84); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ecfeff";
        ctx.beginPath(); ctx.moveTo(x + 1018, groundY - 86); ctx.lineTo(x + 1080, groundY - 130); ctx.lineTo(x + 1142, groundY - 86); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#0284c7";
        ctx.beginPath(); ctx.arc(x + 1080, groundY - 98, 16, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#ecfeff"; ctx.lineWidth = 1.2;
        for (const a of [-2.4, -1.9, -1.57, -1.2, -0.7]) {
          ctx.beginPath(); ctx.moveTo(x + 1080, groundY - 98); ctx.lineTo(x + 1080 + Math.cos(a) * 16, groundY - 98 + Math.sin(a) * 16); ctx.stroke();
        }
        ctx.fillStyle = "#0f766e"; ctx.font = "900 10.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("SEA SHELL SHOP", x + 1080, groundY - 86);
        ctx.fillStyle = "#0d9488"; ctx.fillRect(x + 1062, groundY - 56, 36, 56);
        ctx.fillStyle = "#bae6fd"; ctx.fillRect(x + 1020, groundY - 56, 30, 38); ctx.fillRect(x + 1110, groundY - 56, 30, 38);
        ctx.fillStyle = "#ffffff";
        for (const cx of [1008, 1054, 1102, 1148]) ctx.fillRect(x + cx, groundY - 84, 5, 84);

        ctx.fillStyle = "#fef3b8"; ctx.strokeStyle = "#854d0e"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1168, groundY - 118, 148, 118); ctx.strokeRect(x + 1168, groundY - 118, 148, 118);
        ctx.strokeStyle = "rgba(180,130,30,0.22)"; ctx.lineWidth = 1;
        for (let py = groundY - 106; py < groundY; py += 9) { ctx.beginPath(); ctx.moveTo(x + 1168, py); ctx.lineTo(x + 1316, py); ctx.stroke(); }
        ctx.fillStyle = "#fffdf7"; ctx.strokeStyle = "#a16207"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1176, groundY - 112, 132, 38); ctx.strokeRect(x + 1176, groundY - 112, 132, 38);
        ctx.fillStyle = "#18181b"; ctx.font = "italic 900 13.5px Georgia, serif"; ctx.textAlign = "left";
        ctx.fillText("Fisher's", x + 1184, groundY - 96);
        ctx.font = "900 13px 'DM Sans', sans-serif";
        ctx.fillText("POPCORN", x + 1184, groundY - 80);
        ctx.fillStyle = "#fde047"; ctx.strokeStyle = "#b45309"; ctx.lineWidth = 1.4;
        for (const [px, py, r] of [[1284, -95, 7], [1292, -98, 6.5], [1288, -88, 6.5], [1296, -90, 5.5]]) {
          ctx.beginPath(); ctx.arc(x + px, groundY + py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = "#1c1917"; ctx.fillRect(x + 1188, groundY - 62, 108, 42);
        ctx.fillStyle = "#fef3c7"; ctx.fillRect(x + 1184, groundY - 22, 116, 6);
        for (const lx of [1202, 1242, 1282]) { ctx.fillStyle = "#dc2626"; ctx.beginPath(); ctx.arc(x + lx, groundY - 68, 4.5, Math.PI, 0); ctx.fill(); }
        ctx.restore();

        // Generic shop F: BEACH GIFTS & POSTCARDS (2026..2152)
        drawGenericShop(2026, 126, 112, "#ccfbf1", "#f97316", "#fff7ed", "BEACH GIFTS", "#0f766e", "#38bdf8");

        // --- 9. T-SHIRT WORLD & 10. MINI GOLF (+838) ---
        ctx.save(); ctx.translate(838, 0);
        ctx.fillStyle = "#9e3b2e"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1328, groundY - 122, 140, 122); ctx.strokeRect(x + 1328, groundY - 122, 140, 122);
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#1d4ed8"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1334, groundY - 114, 128, 36); ctx.strokeRect(x + 1334, groundY - 114, 128, 36);
        ctx.fillStyle = "#1d4ed8"; ctx.font = "900 12px 'DM Sans', sans-serif"; ctx.textAlign = "left";
        ctx.fillText("T-SHIRT", x + 1340, groundY - 99);
        ctx.fillText("WORLD", x + 1342, groundY - 85);
        ctx.fillStyle = "#06b6d4"; ctx.strokeStyle = "#1e3a8a"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x + 1442, groundY - 96, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.arc(x + 1439, groundY - 99, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 1445, groundY - 92, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#facc15"; ctx.fillRect(x + 1334, groundY - 78, 128, 10);
        ctx.fillStyle = "#1e3a8a"; ctx.font = "800 5.6px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("BEACHWEAR · GIFTS · SOUVENIRS", x + 1398, groundY - 71);
        ctx.fillStyle = "#1e293b"; ctx.fillRect(x + 1338, groundY - 62, 120, 62);
        const teeCols = ["#ec4899","#facc15","#22c55e","#38bdf8","#f97316"];
        teeCols.forEach((tc, i) => {
          const tx = x + 1344 + i * 22;
          ctx.fillStyle = tc; ctx.fillRect(tx, groundY - 46, 15, 22);
          ctx.fillRect(tx - 3, groundY - 46, 21, 7);
        });

        ctx.fillStyle = "#15803d"; ctx.strokeStyle = "#14532d"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1492, groundY - 22, 232, 22); ctx.strokeRect(x + 1492, groundY - 22, 232, 22);
        ctx.fillStyle = "#22c55e";
        ctx.fillRect(x + 1502, groundY - 16, 212, 10);
        ctx.fillStyle = "#dc2626";
        for (let bx = 1500; bx < 1712; bx += 18) ctx.fillRect(x + bx, groundY - 22, 10, 5);
        ctx.fillStyle = "#0f172a"; ctx.strokeStyle = "#f472b6"; ctx.lineWidth = 2.5;
        rr(x + 1516, groundY - 118, 134, 34, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fde047"; ctx.font = "900 13px 'Bungee', Impact, sans-serif"; ctx.textAlign = "center";
        ctx.fillText("MINI GOLF", x + 1583, groundY - 96);
        ctx.fillStyle = "#38bdf8"; ctx.font = "800 6px 'DM Sans', sans-serif";
        ctx.fillText("18 HOLES · BOARDWALK", x + 1583, groundY - 88);
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(x + 1528, groundY - 84, 6, 62); ctx.fillRect(x + 1632, groundY - 84, 6, 62);
        const wmX = x + 1682, wmY = groundY - 76;
        ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#1e3a8a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(wmX - 18, groundY - 20); ctx.lineTo(wmX - 10, wmY - 16); ctx.lineTo(wmX + 10, wmY - 16); ctx.lineTo(wmX + 18, groundY - 20); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.moveTo(wmX - 13, wmY - 16); ctx.lineTo(wmX, wmY - 32); ctx.lineTo(wmX + 13, wmY - 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(wmX, groundY - 20, 6, Math.PI, 0); ctx.fill();
        const bladeA = performance.now() * 0.0014;
        ctx.save(); ctx.translate(wmX, wmY - 6); ctx.rotate(bladeA);
        for (let b = 0; b < 4; b++) {
          ctx.rotate(Math.PI / 2);
          ctx.fillStyle = b % 2 === 0 ? "#fde047" : "#38bdf8";
          ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 1.4;
          ctx.fillRect(-3, 0, 6, 30); ctx.strokeRect(-3, 0, 6, 30);
        }
        ctx.restore();
        ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.ellipse(x + 1576, groundY - 11, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 1576, groundY - 11); ctx.lineTo(x + 1576, groundY - 46); ctx.stroke();
        ctx.fillStyle = "#f43f5e"; ctx.beginPath(); ctx.moveTo(x + 1576, groundY - 46); ctx.lineTo(x + 1596, groundY - 39); ctx.lineTo(x + 1576, groundY - 32); ctx.closePath(); ctx.fill();
        ctx.restore();

      } else if (lm.id === "gettysburg") {
        // Diversified 1280px Gettysburg Battlefield inspired by ALL 4 attached photos:
        // 1. Blue distant hills & red barn · 2. Pennsylvania Memorial (grand white arch/dome/statue/tablets/cannons!)
        // 3. Gettysburg National Cemetery (rows of white headstones + stone wall + cannon!)
        // 4. Granite Artillery Brigade Monument & spoke-wheel cannons · 5. Classic zigzag split-rail worm fence!

        // Soft distant Blue Ridge mountains
        ctx.fillStyle = night ? "#1e293b" : "#93c5fd";
        ctx.beginPath(); ctx.moveTo(x, groundY - 28); ctx.quadraticCurveTo(x + 260, groundY - 78, x + 560, groundY - 42); ctx.quadraticCurveTo(x + 920, groundY - 82, x + 1280, groundY - 32); ctx.lineTo(x + 1280, groundY); ctx.lineTo(x, groundY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = night ? "#14532d" : "#65a30d"; ctx.fillRect(x, groundY - 34, tileW, 34);

        // --- 1. PENNSYLVANIA MEMORIAL (grand white granite triumphal arch + dome + bronze tablet walls + flank cannons!) ---
        const pmX = x + 190;
        // Raised granite tablet wing walls
        ctx.fillStyle = "#e2e8f0"; ctx.strokeStyle = "#64748b"; ctx.lineWidth = 1.8;
        ctx.fillRect(pmX - 108, groundY - 44, 216, 22); ctx.strokeRect(pmX - 108, groundY - 44, 216, 22);
        // Dark bronze name tablet panels along terrace wall
        ctx.fillStyle = "#44403c";
        for (let tx = -98; tx <= 82; tx += 22) ctx.fillRect(pmX + tx, groundY - 40, 14, 14);
        // Four-pier arched triumphal pavilion
        ctx.fillStyle = "#f1f5f9"; ctx.strokeStyle = "#64748b";
        ctx.fillRect(pmX - 54, groundY - 128, 108, 84); ctx.strokeRect(pmX - 54, groundY - 128, 108, 84);
        // Sky cutout arch opening!
        ctx.fillStyle = night ? "#172554" : lm.skyBot;
        ctx.beginPath(); ctx.moveTo(pmX - 24, groundY - 44); ctx.lineTo(pmX - 24, groundY - 94); ctx.arc(pmX, groundY - 94, 24, Math.PI, 0); ctx.lineTo(pmX + 24, groundY - 44); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#64748b"; ctx.stroke();
        // Cornice & stepped attic
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(pmX - 60, groundY - 138, 120, 12); ctx.strokeRect(pmX - 60, groundY - 138, 120, 12);
        // Classical ribbed stone dome
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath(); ctx.arc(pmX, groundY - 138, 42, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Winged bronze Victory statue crowning the dome!
        ctx.fillStyle = "#365314"; ctx.strokeStyle = "#1c1917"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(pmX, groundY - 183, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(pmX - 3, groundY - 208, 6, 22);
        ctx.beginPath(); ctx.moveTo(pmX, groundY - 202); ctx.lineTo(pmX + 12, groundY - 216); ctx.moveTo(pmX, groundY - 200); ctx.lineTo(pmX - 10, groundY - 214); ctx.stroke();
        // Flank cannons in front of PA Memorial
        for (const cx of [pmX - 72, pmX + 66]) {
          ctx.fillStyle = "#1e293b"; ctx.fillRect(cx - 12, groundY - 30, 26, 7);
          ctx.strokeStyle = "#451a03"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(cx, groundY - 22, 9, 0, Math.PI * 2); ctx.stroke();
        }

        // --- 2. NATIONAL CEMETERY HILLSIDE (rows of neat curved white headstones + low gray stone wall!) ---
        const cmX = x + 430;
        ctx.fillStyle = night ? "#15803d" : "#4d7c0f";
        ctx.beginPath(); ctx.moveTo(cmX, groundY - 30); ctx.quadraticCurveTo(cmX + 170, groundY - 96, cmX + 340, groundY - 32); ctx.closePath(); ctx.fill();
        // Neat curved rows of iconic white marble headstones
        ctx.fillStyle = "#f8fafc";
        for (let row = 0; row < 4; row++) {
          const baseY = groundY - 40 - row * 12;
          for (let h = 24 + row * 14; h < 316 - row * 14; h += 16) {
            ctx.fillRect(cmX + h, baseY, 6, 9);
          }
        }
        // Low gray stone perimeter wall
        ctx.fillStyle = "#78716c"; ctx.strokeStyle = "#44403c"; ctx.lineWidth = 1.6;
        ctx.fillRect(cmX + 6, groundY - 34, 326, 16); ctx.strokeRect(cmX + 6, groundY - 34, 326, 16);
        ctx.strokeStyle = "#a8a29e"; ctx.lineWidth = 1;
        for (let sx = 16; sx < 328; sx += 18) { ctx.beginPath(); ctx.moveTo(cmX + sx, groundY - 34); ctx.lineTo(cmX + sx, groundY - 18); ctx.stroke(); }

        // --- 3. GRANITE ARTILLERY BRIGADE MONUMENT + SPOKE-WHEEL CANNON + DISTANT RED BARN ---
        const abX = x + 840;
        // Distant red Pennsylvania barn
        ctx.fillStyle = "#991b1b"; ctx.strokeStyle = "#450a0a"; ctx.lineWidth = 1.6;
        ctx.fillRect(abX + 160, groundY - 62, 58, 36); ctx.strokeRect(abX + 160, groundY - 62, 58, 36);
        ctx.fillStyle = "#44403c";
        ctx.beginPath(); ctx.moveTo(abX + 154, groundY - 60); ctx.lineTo(abX + 189, groundY - 82); ctx.lineTo(abX + 224, groundY - 60); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(abX + 183, groundY - 44, 12, 18);
        // Battery A limestone monument block
        ctx.fillStyle = "#e7e5e4"; ctx.strokeStyle = "#78716c"; ctx.lineWidth = 1.8;
        ctx.fillRect(abX, groundY - 86, 46, 62); ctx.strokeRect(abX, groundY - 86, 46, 62);
        ctx.fillStyle = "#d6d3d1"; ctx.fillRect(abX - 6, groundY - 34, 58, 12);
        ctx.fillStyle = "#57534e"; ctx.font = "800 5.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("BATTERY A", abX + 23, groundY - 66);
        // Autumn/oak tree cluster framing monument
        ctx.fillStyle = night ? "#14532d" : "#78350f";
        ctx.beginPath(); ctx.arc(abX + 94, groundY - 64, 32, 0, Math.PI * 2); ctx.arc(abX + 128, groundY - 52, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = night ? "#166534" : "#15803d";
        ctx.beginPath(); ctx.arc(abX + 340, groundY - 60, 34, 0, Math.PI * 2); ctx.arc(abX + 378, groundY - 48, 26, 0, Math.PI * 2); ctx.fill();

        // Iconic Gettysburg zigzag split-rail wooden fence lining the dirt bridle trail!
        ctx.strokeStyle = night ? "#57402a" : "#78583c"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
        for (let fx = 0; fx < tileW; fx += 54) {
          ctx.beginPath();
          ctx.moveTo(x + fx, groundY - 18); ctx.lineTo(x + fx + 54, groundY - 24);
          ctx.moveTo(x + fx, groundY - 10); ctx.lineTo(x + fx + 54, groundY - 15);
          ctx.moveTo(x + fx + 24, groundY - 28); ctx.lineTo(x + fx + 34, groundY - 2);
          ctx.stroke();
        }

      } else {
        // FULL 10-ATTRACTION HERSHEYPARK PANORAMA (1920px) from ALL uploaded reference photos:
        // 1. Front Gate & Mascots · 2. Boardwalk Water Park · 3. Triple Tower · 4. Chocolate World Tour
        // 5. Wildcat's Revenge · 6. Cocoa Cruiser · 7. Fender Bender Bumper Cars · 8. Twin Turnpike Cars
        // 9. Tidal Force · 10. 100th Anniversary Carrousel

        // Soft lush park lawn strip behind attractions
        ctx.fillStyle = "#65a30d"; ctx.fillRect(x, groundY - 12, tileW, 12);

        // --- 1. HERSHEYPARK FRONT GATE & MASCOTS (0..380) ---
        ctx.strokeStyle = "#eab308"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x + 28, groundY - 110, 24, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
        ctx.fillStyle = "#52525b"; ctx.strokeStyle = "#18181b"; ctx.lineWidth = 2.5;
        ctx.fillRect(x + 48, groundY - 98, 316, 18); ctx.strokeRect(x + 48, groundY - 98, 316, 18);
        ctx.fillStyle = "#3f3f46";
        for (const px of [68, 152, 256, 340]) ctx.fillRect(x + px, groundY - 80, 12, 80);
        ctx.fillStyle = "#d4d4d8"; ctx.fillRect(x + 68, groundY - 40, 284, 40);
        const pColors = ["#ec4899","#f97316","#facc15","#22c55e","#06b6d4","#3b82f6","#a855f7"];
        pColors.forEach((col, i) => {
          const ang = (i / 7) * Math.PI * 2;
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.ellipse(x + 86 + Math.cos(ang)*10, groundY - 122 + Math.sin(ang)*10, 6.5, 4, ang, 0, Math.PI * 2); ctx.fill();
        });
        ctx.save();
        ctx.fillStyle = "#312e81"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4;
        ctx.font = "900 30px 'DM Sans', sans-serif"; ctx.textAlign = "left";
        ctx.strokeText("HERSHEYPARK", x + 108, groundY - 110);
        ctx.fillText("HERSHEYPARK", x + 108, groundY - 110);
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
        drawMascot(x + 122, "#dc2626", null, 20, 38, false);
        drawMascot(x + 178, "#5c2f14", null, 28, 42, false);
        drawMascot(x + 236, "#f97316", "#78350f", 26, 36, false);
        drawMascot(x + 294, "#9333ea", null, 26, 30, true);

        // --- 2. THE BOARDWALK WATER PARK (390..595) ---
        // Bright aqua splash pool base
        ctx.fillStyle = "#38bdf8"; ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 1.8;
        ctx.fillRect(x + 392, groundY - 26, 198, 26); ctx.strokeRect(x + 392, groundY - 26, 198, 26);
        ctx.fillStyle = "#bae6fd";
        for (let tx = 400; tx < 580; tx += 22) ctx.fillRect(x + tx, groundY - 18, 12, 6);
        // Twisting yellow & green water slides
        ctx.strokeStyle = "#facc15"; ctx.lineWidth = 11; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x + 480, groundY - 96); ctx.quadraticCurveTo(x + 432, groundY - 82, x + 448, groundY - 56); ctx.quadraticCurveTo(x + 462, groundY - 34, x + 422, groundY - 22); ctx.stroke();
        ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(x + 506, groundY - 104); ctx.quadraticCurveTo(x + 564, groundY - 88, x + 544, groundY - 58); ctx.quadraticCurveTo(x + 528, groundY - 34, x + 572, groundY - 20); ctx.stroke();
        // Central splash tower & tipping bucket cascade
        ctx.fillStyle = "#f97316"; ctx.fillRect(x + 482, groundY - 118, 28, 92);
        ctx.fillStyle = "#dc2626"; ctx.fillRect(x + 476, groundY - 132, 40, 16);
        // Giant white splash cascade!
        ctx.fillStyle = "rgba(255,255,255,0.88)";
        ctx.beginPath(); ctx.moveTo(x + 486, groundY - 116); ctx.lineTo(x + 466, groundY - 22); ctx.lineTo(x + 526, groundY - 22); ctx.lineTo(x + 506, groundY - 116); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#0369a1"; ctx.font = "800 6.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("BOARDWALK WATER PARK", x + 491, groundY - 138);

        // --- 3. HERSHEY TRIPLE TOWER (612..786) ---
        // Left: Blue/White Kisses Tower (shortest)
        ctx.fillStyle = "#cbd5e1"; ctx.fillRect(x + 628, groundY - 122, 18, 122);
        ctx.fillStyle = "#1d4ed8"; ctx.fillRect(x + 620, groundY - 140, 34, 18);
        ctx.fillStyle = "#ffffff"; ctx.font = "800 5.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("KISSES", x + 637, groundY - 129);
        ctx.fillStyle = "#38bdf8"; ctx.fillRect(x + 618, groundY - 82, 38, 10);
        // Middle: Orange/Yellow Reese's Tower (medium)
        ctx.fillStyle = "#fed7aa"; ctx.fillRect(x + 680, groundY - 148, 22, 148);
        ctx.fillStyle = "#f97316"; ctx.fillRect(x + 668, groundY - 170, 46, 22);
        ctx.fillStyle = "#facc15"; ctx.font = "900 6.5px Georgia, serif";
        ctx.fillText("Reese's", x + 691, groundY - 157);
        ctx.fillStyle = "#ea580c"; ctx.fillRect(x + 668, groundY - 104, 46, 12);
        // Right: Red/Brown Hershey's Tower (tallest!)
        ctx.fillStyle = "#fecaca"; ctx.fillRect(x + 738, groundY - 176, 26, 176);
        ctx.fillStyle = "#dc2626"; ctx.fillRect(x + 724, groundY - 200, 54, 24);
        ctx.fillStyle = "#5c2f14"; ctx.fillRect(x + 724, groundY - 200, 54, 9);
        ctx.fillStyle = "#fef9c3"; ctx.font = "900 6.2px 'DM Sans', sans-serif";
        ctx.fillText("HERSHEY'S", x + 751, groundY - 193);
        ctx.fillStyle = "#b91c1c"; ctx.fillRect(x + 726, groundY - 134, 50, 14);
        // Cross lattice lines on towers
        ctx.strokeStyle = "rgba(15,23,42,0.28)"; ctx.lineWidth = 1.2;
        for (const [tx, tw, th] of [[628, 18, 122], [680, 22, 148], [738, 26, 176]]) {
          for (let ty = groundY - th + 12; ty < groundY; ty += 16) {
            ctx.beginPath(); ctx.moveTo(x + tx, ty); ctx.lineTo(x + tx + tw, ty + 14); ctx.stroke();
          }
        }

        // --- 4. HERSHEY'S CHOCOLATE WORLD & TOUR (804..996) ---
        ctx.fillStyle = "#9e3b2e"; ctx.strokeStyle = "#27272a"; ctx.lineWidth = 2;
        ctx.fillRect(x + 806, groundY - 128, 186, 128); ctx.strokeRect(x + 806, groundY - 128, 186, 128);
        // Tall arched factory windows
        ctx.fillStyle = "#e0f2fe";
        ctx.fillRect(x + 820, groundY - 76, 30, 56); ctx.fillRect(x + 948, groundY - 76, 30, 56);
        // Grand dark entrance doorway
        ctx.fillStyle = "#1c1917"; ctx.fillRect(x + 876, groundY - 66, 46, 66);
        // Iconic glowing red "Chocolate" script + blue "TOUR" arch!
        ctx.fillStyle = "#1e3a8a";
        ctx.beginPath(); ctx.arc(x + 899, groundY - 86, 30, Math.PI, 0); ctx.strokeStyle = "#0284c7"; ctx.lineWidth = 10; ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.font = "800 8px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("TOUR", x + 899, groundY - 94);
        ctx.save();
        ctx.font = "italic 900 22px Georgia, serif"; ctx.textAlign = "center";
        ctx.strokeStyle = "#450a0a"; ctx.lineWidth = 3.5; ctx.strokeText("Chocolate", x + 899, groundY - 108);
        ctx.fillStyle = "#ef4444"; ctx.fillText("Chocolate", x + 899, groundY - 108);
        ctx.restore();
        // Smiling Hershey Bar & Reese's Cup mascots out front!
        drawMascot(x + 846, "#5c2f14", null, 24, 38, false);
        drawMascot(x + 952, "#f97316", "#5c2f14", 24, 34, false);

        // --- 5. WILDCAT'S REVENGE HYBRID COASTER (1012..1238) ---
        // Wooden lattice support trestle!
        ctx.strokeStyle = "#78583c"; ctx.lineWidth = 2;
        const hillY = (hx) => groundY - 38 - Math.sin(((hx - 1012) / 224) * Math.PI) * 142 - Math.sin(((hx - 1012) / 112) * Math.PI) * 20;
        for (let hx = 1018; hx <= 1232; hx += 14) {
          const topY = hillY(hx);
          ctx.beginPath(); ctx.moveTo(x + hx, groundY); ctx.lineTo(x + hx, topY); ctx.stroke();
          if (hx < 1220) {
            for (let ty = groundY - 18; ty > topY; ty -= 20) {
              ctx.beginPath(); ctx.moveTo(x + hx, ty); ctx.lineTo(x + hx + 14, ty - 14); ctx.stroke();
            }
          }
        }
        // Iconic sweeping crimson-red steel hybrid track!
        ctx.strokeStyle = "#18181b"; ctx.lineWidth = 9;
        ctx.beginPath();
        for (let hx = 1012; hx <= 1236; hx += 6) {
          const py = hillY(hx);
          if (hx === 1012) ctx.moveTo(x + hx, py); else ctx.lineTo(x + hx, py);
        }
        ctx.stroke();
        ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 5;
        ctx.stroke();
        ctx.fillStyle = "#991b1b"; ctx.font = "900 7.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("WILDCAT'S REVENGE", x + 1124, groundY - 18);

        // --- 6. COCOA CRUISER KIDDIE COASTER (1254..1414) ---
        // White picket fence along base
        ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 1;
        for (let px = 1256; px < 1410; px += 8) ctx.fillRect(x + px, groundY - 24, 4, 24);
        ctx.fillRect(x + 1254, groundY - 18, 158, 3);
        // Brown steel track curve
        ctx.strokeStyle = "#78350f"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x + 1256, groundY - 46); ctx.quadraticCurveTo(x + 1334, groundY - 102, x + 1412, groundY - 42); ctx.stroke();
        for (const sx of [1274, 1314, 1354, 1394]) {
          ctx.fillStyle = "#5c2f14"; ctx.fillRect(x + sx, groundY - 72, 4, 72);
        }
        // Cute wooden chocolate-bar mine-cart train!
        for (let c = 0; c < 4; c++) {
          const cx = x + 1290 + c * 22;
          const cy = groundY - 82 + Math.abs(c - 1.5) * 4;
          ctx.fillStyle = "#92400e"; ctx.strokeStyle = "#facc15"; ctx.lineWidth = 1.4;
          rr(cx, cy, 18, 12, 3); ctx.fill(); ctx.stroke();
        }
        ctx.fillStyle = "#78350f"; ctx.font = "900 7.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("COCOA CRUISER", x + 1334, groundY - 108);

        // --- 7. FENDER BENDER BUMPER CARS (1430..1582) ---
        // Green pavilion canopy & steel poles
        ctx.fillStyle = "#166534"; ctx.strokeStyle = "#14532d"; ctx.lineWidth = 2;
        ctx.fillRect(x + 1428, groundY - 94, 154, 14); ctx.strokeRect(x + 1428, groundY - 94, 154, 14);
        ctx.fillStyle = "#d1fae5"; ctx.fillRect(x + 1434, groundY - 80, 142, 80);
        ctx.fillStyle = "#3f3f46";
        for (const px of [1434, 1502, 1570]) ctx.fillRect(x + px, groundY - 80, 5, 80);
        ctx.fillStyle = "#ffffff"; ctx.font = "800 6.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("BUMPER CARS", x + 1505, groundY - 84);
        // Colorful red/maroon/orange/blue bumper cars w/ swirl emblem!
        const bCars = [[1450, "#dc2626"], [1484, "#7f1d1d"], [1518, "#f97316"], [1548, "#1d4ed8"]];
        bCars.forEach(([bx, col]) => {
          ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(x + bx + 11, groundY - 22); ctx.lineTo(x + bx + 11, groundY - 80); ctx.stroke();
          ctx.fillStyle = col; rr(x + bx, groundY - 26, 22, 16, 6); ctx.fill();
          ctx.fillStyle = "#18181b"; ctx.fillRect(x + bx - 2, groundY - 11, 26, 5);
          ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x + bx + 11, groundY - 18, 3, 0, Math.PI * 2); ctx.fill();
        });

        // --- 8. TWIN TURNPIKE CLASSIC CARS (1596..1708) ---
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(x + 1598, groundY - 38, 108, 38);
        ctx.fillStyle = "#dc2626"; ctx.fillRect(x + 1598, groundY - 38, 108, 4);
        ctx.fillStyle = "#78716c"; ctx.fillRect(x + 1598, groundY - 19, 108, 3);
        // Yellow & Blue Model-T antique cars!
        const drawModelT = (mx, my, col) => {
          ctx.fillStyle = "#18181b"; ctx.beginPath(); ctx.arc(mx + 6, my + 12, 5, 0, Math.PI * 2); ctx.arc(mx + 26, my + 12, 5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = col; ctx.strokeStyle = "#18181b"; ctx.lineWidth = 1.5;
          rr(mx + 2, my - 4, 28, 14, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#1e293b"; ctx.fillRect(mx + 6, my - 12, 16, 8);
          ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(mx + 30, my + 1, 2.5, 0, Math.PI * 2); ctx.fill();
        };
        drawModelT(x + 1608, groundY - 22, "#facc15");
        drawModelT(x + 1656, groundY - 22, "#2563eb");
        ctx.fillStyle = "#1e3a8a"; ctx.font = "800 6px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("TWIN TURNPIKE", x + 1652, groundY - 46);

        // --- 9. TIDAL FORCE (1720..1806) ---
        // Green steel trestle plunging down sharply into white foaming splash!
        ctx.strokeStyle = "#166534"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 1726, groundY - 128); ctx.lineTo(x + 1796, groundY - 10); ctx.stroke();
        for (const tx of [1728, 1746, 1764, 1782]) {
          const topY = groundY - 128 + ((tx - 1726) / 70) * 118;
          ctx.beginPath(); ctx.moveTo(x + tx, groundY); ctx.lineTo(x + tx, topY); ctx.stroke();
        }
        // Water flume boat + white foaming splash!
        ctx.fillStyle = "#fef9c3"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x + 1758, groundY - 62); ctx.lineTo(x + 1776, groundY - 36); ctx.lineTo(x + 1768, groundY - 30); ctx.lineTo(x + 1750, groundY - 56); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        for (const [sx, sy, r] of [[1786, -14, 10], [1798, -22, 11], [1806, -10, 9]]) {
          ctx.beginPath(); ctx.arc(x + sx, groundY + sy, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = "#0f766e"; ctx.font = "800 6px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("TIDAL FORCE", x + 1756, groundY - 134);

        // --- 10. THE CARROUSEL — 100th ANNIVERSARY (1814..1914) ---
        ctx.fillStyle = "#facc15"; ctx.fillRect(x + 1816, groundY - 10, 98, 10);
        // White & mint scalloped canopy dome
        ctx.fillStyle = "#99f6e4"; ctx.strokeStyle = "#0f766e"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x + 1812, groundY - 64); ctx.lineTo(x + 1865, groundY - 106); ctx.lineTo(x + 1918, groundY - 64); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fef2f2";
        for (let i = 0; i < 6; i++) {
          ctx.beginPath(); ctx.arc(x + 1821 + i * 17.6, groundY - 64, 8.8, 0, Math.PI); ctx.fill();
        }
        // Brass poles & painted carousel horses!
        ctx.strokeStyle = "#eab308"; ctx.lineWidth = 2;
        for (const [hx, col] of [[1828, "#f8fafc"], [1852, "#78350f"], [1876, "#dc2626"], [1900, "#475569"]]) {
          ctx.beginPath(); ctx.moveTo(x + hx, groundY - 60); ctx.lineTo(x + hx, groundY - 10); ctx.stroke();
          ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x + hx, groundY - 28, 7, 4.5, -0.2, 0, Math.PI * 2); ctx.fill();
        }
        // Twinkling canopy lights
        ctx.fillStyle = "#fef08a";
        for (let lx = 1820; lx <= 1910; lx += 12) { ctx.beginPath(); ctx.arc(x + lx, groundY - 66, 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = night ? "#5eead4" : "#0f766e"; ctx.font = "800 5.5px Georgia, serif"; ctx.textAlign = "center";
        ctx.fillText("THE CARROUSEL", x + 1865, groundY - 111);

        // --- 11. GIANT GLOWING FERRIS WHEEL (1936..2166: steel A-frame, spinning spoked wheel, colorful gondolas & warm lights!) ---
        const fwX = x + 2048, fwY = groundY - 118, fwR = 82;
        const fwRot = performance.now() * 0.00055;
        // Support A-frame legs
        ctx.strokeStyle = night ? "#94a3b8" : "#475569"; ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(fwX - 54, groundY - 4); ctx.lineTo(fwX, fwY); ctx.lineTo(fwX + 54, groundY - 4);
        ctx.stroke();
        // Outer & inner glowing rims
        ctx.save();
        if (night) { ctx.shadowColor = "#f472b6"; ctx.shadowBlur = 14; }
        ctx.strokeStyle = night ? "#f9a8d4" : "#ec4899"; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(fwX, fwY, fwR, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = night ? "#7dd3fc" : "#38bdf8"; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(fwX, fwY, fwR * 0.68, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        // Rotating spokes + upright passenger gondolas + twinkling lights!
        const gCols = ["#ef4444", "#facc15", "#22c55e", "#38bdf8", "#a855f7", "#fb923c"];
        for (let i = 0; i < 12; i++) {
          const a = fwRot + (i / 12) * Math.PI * 2;
          const gx = fwX + Math.cos(a) * fwR;
          const gy = fwY + Math.sin(a) * fwR;
          ctx.strokeStyle = "rgba(241,245,249,0.72)"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(fwX, fwY); ctx.lineTo(gx, gy); ctx.stroke();
          // Upright hanging gondola cabin
          ctx.fillStyle = gCols[i % gCols.length]; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.2;
          rr(gx - 6, gy - 2, 12, 10, 3); ctx.fill(); ctx.stroke();
          if (night) {
            ctx.fillStyle = "#fef08a";
            ctx.beginPath(); ctx.arc(gx, gy - 2, 2.2, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.fillStyle = "#fde047"; ctx.strokeStyle = "#78350f"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(fwX, fwY, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        // Sweeping background steel lattice coaster silhouette + animated coaster train!
        ctx.save();
        ctx.strokeStyle = night ? "rgba(251,146,60,0.68)" : "rgba(180,83,9,0.48)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let sx = 390; sx <= 1920; sx += 24) {
          const cy = groundY - 126 - Math.sin(sx * 0.011) * 46 - Math.cos(sx * 0.0045) * 26;
          if (sx === 390) ctx.moveTo(x + sx, cy); else ctx.lineTo(x + sx, cy);
        }
        ctx.stroke();
        // Vertical coaster lattice supports
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = night ? "rgba(148,163,184,0.34)" : "rgba(120,113,108,0.28)";
        for (let sx = 414; sx <= 1900; sx += 48) {
          const cy = groundY - 126 - Math.sin(sx * 0.011) * 46 - Math.cos(sx * 0.0045) * 26;
          ctx.beginPath(); ctx.moveTo(x + sx, cy); ctx.lineTo(x + sx, groundY - 10); ctx.stroke();
        }
        // Animated coaster train gliding along the hills!
        const trainX = 390 + ((performance.now() * 0.14) % 1480);
        for (let c = 0; c < 4; c++) {
          const cx = trainX - c * 15;
          if (cx < 390 || cx > 1920) continue;
          const cy = groundY - 126 - Math.sin(cx * 0.011) * 46 - Math.cos(cx * 0.0045) * 26;
          ctx.fillStyle = c === 0 ? "#ef4444" : "#facc15";
          ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.4;
          rr(x + cx - 6, cy - 8, 12, 8, 2); ctx.fill(); ctx.stroke();
        }
        // Warm overhead midway string lights across the entire tile!
        ctx.fillStyle = night ? "#fef08a" : "rgba(254,240,138,0.85)";
        for (let lx = 20; lx < tileW; lx += 36) {
          ctx.beginPath(); ctx.arc(x + lx, groundY - 82 - Math.sin(lx * 0.04) * 6, night ? 2.4 : 1.7, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // Authentic riding surface per setting (NO generic asphalt road everywhere!)
  function drawGround(lm) {
    const night = isNightMode();
    const gh = H - groundY;
    ctx.fillStyle = lm.ground;
    ctx.fillRect(0, groundY, W, gh);

    const effSurface = lm.surface;
    if (effSurface === "brick") {
      // Carroll Creek & UD campus terracotta brick promenade!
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
      ctx.fillStyle = lm.id === "ud" ? "#65a30d" : "#cbd5e1"; ctx.fillRect(0, groundY, W, 5);
    } else if (effSurface === "boardwalk") {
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
      // Baker Park & Downtown Frederick paved black sidewalk (NO dashed road stripes!)
      ctx.fillStyle = "#1c2026";
      ctx.fillRect(0, groundY, W, gh);
      // Slight sunlit tarmac highlight band along the walking/riding lane
      const swGrad = ctx.createLinearGradient(0, groundY, 0, H);
      swGrad.addColorStop(0, "#272d36");
      swGrad.addColorStop(0.55, "#1f242c");
      swGrad.addColorStop(1, "#161a20");
      ctx.fillStyle = swGrad;
      ctx.fillRect(0, groundY + 5, W, gh - 5);
      // Clean concrete sidewalk curb edge along the top
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(0, groundY, W, 5);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(0, groundY + 5, W, 1.5);
      // Subtle scrolling sidewalk seam joints & matte asphalt aggregate flecks
      const sw = 92;
      const off = -(scrollX % sw);
      for (let sx = off - sw; sx < W + sw; sx += sw) {
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, groundY + 6);
        ctx.lineTo(sx - 10, H);
        ctx.stroke();
        // Fine mineral aggregate flecks for authentic paved texture
        ctx.fillStyle = "rgba(226,232,240,0.16)";
        ctx.fillRect(sx + 16, groundY + 14, 2.5, 2);
        ctx.fillRect(sx + 44, groundY + 26, 2, 2);
        ctx.fillRect(sx + 71, groundY + 19, 2.5, 1.5);
        ctx.fillRect(sx + 29, groundY + 38, 2, 2);
        ctx.fillRect(sx + 62, groundY + 44, 3, 2);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.fillRect(sx + 34, groundY + 16, 2.5, 2);
        ctx.fillRect(sx + 56, groundY + 32, 2, 2);
        ctx.fillRect(sx + 12, groundY + 42, 2.5, 2);
      }
      // Faint bottom edge bevel
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(0, H - 3, W, 3);
    }

    if (night) {
      ctx.fillStyle = "rgba(15, 23, 56, 0.36)";
      ctx.fillRect(0, groundY, W, gh);
    }
    ctx.fillStyle = "#14121d"; ctx.fillRect(0, groundY - 2, W, 3);
  }

  function drawBirdWings(cx, cy, flap, wingCol, outlineCol, span = 18) {
    // Always keep a readable arched wing silhouette even near mid-stroke!
    const arch = flap >= 0 ? Math.max(0.45, flap) : Math.min(-0.35, flap);
    ctx.fillStyle = wingCol; ctx.strokeStyle = outlineCol; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy);
    ctx.quadraticCurveTo(cx + span * 0.35, cy - arch * 18 - 6, cx + span * 0.65, cy - arch * 22);
    ctx.quadraticCurveTo(cx + span * 0.18, cy - arch * 4 + 4, cx + 8, cy + 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  function drawFlyer(o) {
    const ph = o.phase || 0;
    const flap = Math.sin(ph * 1.45);
    const cx = o.x + o.w * 0.5;
    // Soft shadow projected directly onto the ground so altitude reads instantly!
    const alt = Math.max(0, groundY - (o.y + o.h));
    const sScale = Math.max(0.28, 1 - alt / 220);
    ctx.save();
    ctx.fillStyle = `rgba(20,18,29,${(0.22 * sScale).toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(cx, groundY + 3, o.w * 0.42 * sScale, 5 * sScale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(cx, o.y + o.h * 0.5);
    ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;

    if (o.kind === "tennisball") {
      ctx.rotate(-ph * 0.9);
      ctx.fillStyle = "#bef264";
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(-7, 0, 9, -0.9, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(7, 0, 9, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
    } else if (o.kind === "goose") {
      // Canada Goose: gray-brown body, black neck/head, white chinstrap, flapping wings!
      drawBirdWings(2, -2, flap, "#6b5a4b", "#14121d", 24);
      ctx.fillStyle = "#786655"; ctx.beginPath(); ctx.ellipse(4, 2, 18, 8.5, 0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 6.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-22, -6); ctx.stroke();
      ctx.fillStyle = "#14121d"; ctx.beginPath(); ctx.arc(-23, -7, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(-22, -5.5, 3, 2, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.moveTo(-26, -7); ctx.lineTo(-31, -5.5); ctx.lineTo(-26, -4); ctx.closePath(); ctx.fill();
    } else if (o.kind === "heron") {
      // Graceful blue-gray Great Blue Heron gliding overhead off Carroll Creek!
      drawBirdWings(0, -2, flap * 0.85, "#64748b", "#1e293b", 28);
      ctx.fillStyle = "#94a3b8"; ctx.beginPath(); ctx.ellipse(2, 2, 19, 6.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#64748b"; ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-14, 1); ctx.quadraticCurveTo(-20, -6, -24, -4); ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.moveTo(-24, -5); ctx.lineTo(-33, -3.5); ctx.lineTo(-24, -2); ctx.closePath(); ctx.fill();
      // Trailing tucked long legs
      ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(18, 2); ctx.lineTo(32, 4); ctx.stroke();
    } else if (o.kind === "mallard") {
      // Classic Carroll Creek Mallard Duck with emerald-green head!
      drawBirdWings(2, -1, flap, "#7c5b40", "#14121d", 20);
      ctx.fillStyle = "#927154"; ctx.beginPath(); ctx.ellipse(4, 2, 14, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#15803d"; ctx.beginPath(); ctx.ellipse(-12, -3, 6.5, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(-10, 0, 4, 4);
      ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.moveTo(-18, -4); ctx.lineTo(-24, -2); ctx.lineTo(-18, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (o.kind === "bluehen") {
      // University of Delaware Blue & Gold flying Blue Hen!
      drawBirdWings(2, -1, flap, "#1d4ed8", "#1e3a8a", 22);
      ctx.fillStyle = "#2563eb"; ctx.beginPath(); ctx.ellipse(3, 2, 15, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(-13, -4, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(-13, -10, 3.2, 0, Math.PI * 2); ctx.fill(); // comb
      ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.moveTo(-18, -4); ctx.lineTo(-25, -2); ctx.lineTo(-18, 0); ctx.closePath(); ctx.fill();
    } else if (o.kind === "frisbee") {
      ctx.fillStyle = "#facc15";
      ctx.beginPath(); ctx.ellipse(0, 0, 20, 7, Math.sin(ph) * 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1d4ed8";
      ctx.beginPath(); ctx.ellipse(0, -1.5, 13, 3.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.beginPath(); ctx.ellipse(-5, -2.5, 4.5, 1.4, 0, 0, Math.PI * 2); ctx.fill();
    } else if (o.kind === "gull") {
      drawBirdWings(2, -1, flap, "#e2e8f0", "#334155", 24);
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(2, 2, 16, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-22, 2); ctx.lineTo(-14, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#14121d"; ctx.beginPath(); ctx.arc(-10, -1, 1.4, 0, Math.PI * 2); ctx.fill();
    } else if (o.kind === "golfball") {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      for (const [dx, dy] of [[-4, -3], [2, -4], [-2, 3], [4, 2], [0, -1]]) {
        ctx.beginPath(); ctx.arc(dx, dy, 1.3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (o.kind === "friesgull") {
      // Iconic Rehoboth fry-stealing seagull carrying a red Thrasher's fry cup!
      drawBirdWings(2, -3, flap, "#f1f5f9", "#334155", 24);
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(2, 0, 16, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(-21, 0); ctx.lineTo(-14, 2); ctx.closePath(); ctx.fill();
      // Little dangling red fry cup + golden fries!
      ctx.fillStyle = "#dc2626"; ctx.fillRect(-10, 6, 12, 10); ctx.strokeRect(-10, 6, 12, 10);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(-8, 2, 2.5, 5); ctx.fillRect(-4.5, 1, 2.5, 6); ctx.fillRect(-1, 3, 2.5, 4);
    } else if (o.kind === "beachball") {
      ctx.rotate(-ph * 0.65);
      const r = 17;
      const cols = ["#ef4444", "#ffffff", "#38bdf8", "#facc15", "#22c55e", "#ffffff"];
      cols.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3);
        ctx.closePath(); ctx.fill();
      });
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (o.kind === "kite") {
      // Colorful boardwalk diamond kite + wavy ribbon tail!
      ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10, 8); ctx.quadraticCurveTo(22, 14 + Math.sin(ph) * 6, 34, 8 - Math.sin(ph) * 5); ctx.stroke();
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      ctx.fillStyle = "#f43f5e"; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(14, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(-14, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(-14, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(14, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(14, 0); ctx.lineTo(0, 16); ctx.lineTo(-14, 0); ctx.closePath(); ctx.stroke();
    } else if (o.kind === "hawk") {
      // Gettysburg soaring dark-brown hawk / crow
      drawBirdWings(2, -1, flap * 0.9, "#5c3d24", "#14121d", 26);
      ctx.fillStyle = "#3f2e1f"; ctx.beginPath(); ctx.ellipse(2, 2, 18, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-24, 3); ctx.lineTo(-16, 5); ctx.closePath(); ctx.fill();
    } else if (o.kind === "cannonball") {
      // Playful cartoon iron cannonball (golden flaming trail when flip-deflected!)
      if (o.deflected) {
        ctx.fillStyle = "rgba(250,204,21,0.82)";
        ctx.beginPath(); ctx.arc(-15, 2, 7, 0, Math.PI * 2); ctx.arc(-25, 5, 4.5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "rgba(226,232,240,0.75)";
        ctx.beginPath(); ctx.arc(16, -2, 6, 0, Math.PI * 2); ctx.arc(26, -5, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      const cg = ctx.createRadialGradient(-4, -4, 2, 0, 0, 13);
      cg.addColorStop(0, o.deflected ? "#fde047" : "#64748b");
      cg.addColorStop(1, o.deflected ? "#b45309" : "#0f172a");
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (o.kind === "reeses") {
      // Iconic Hersheypark Reese's Peanut Butter Cup (orange fluted wrapper + dark brown chocolate puck!)
      ctx.rotate(Math.sin(ph * 0.9) * 0.14);
      // Soft glowing iconic Reese's orange wrapper halo backing
      ctx.fillStyle = "#f97316"; ctx.strokeStyle = "#451a03"; ctx.lineWidth = 2;
      rr(-20, -14, 40, 28, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.fillRect(-16, -10, 32, 4);
      // Fluted dark paper cup base
      ctx.fillStyle = "#3b1d0c"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, -2);
      ctx.lineTo(14, -2);
      ctx.lineTo(11, 10);
      ctx.lineTo(-11, 10);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Fluted crimp ridges
      ctx.strokeStyle = "#78350f"; ctx.lineWidth = 1.2;
      for (let rx = -9; rx <= 9; rx += 4.5) {
        ctx.beginPath(); ctx.moveTo(rx, -1); ctx.lineTo(rx * 0.8, 9); ctx.stroke();
      }
      // Glossy milk-chocolate top disc
      ctx.fillStyle = "#6d3a1f"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(0, -2, 14, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Peanut butter peek sheen dot
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath(); ctx.ellipse(-4, -3, 4.5, 1.8, -0.2, 0, Math.PI * 2); ctx.fill();
    } else if (o.kind === "pretzel") {
      // Spinning golden twisted pretzel (Pretzel & Pizza Creations!)
      ctx.rotate(-ph * 0.7);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      // Dark outer pretzel stroke
      ctx.strokeStyle = "#451a03"; ctx.lineWidth = 10.5;
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.bezierCurveTo(-20, -2, -14, -14, -4, -11);
      ctx.quadraticCurveTo(0, -10, 0, -2);
      ctx.quadraticCurveTo(0, -10, 4, -11);
      ctx.bezierCurveTo(14, -14, 20, -2, 12, 8);
      ctx.quadraticCurveTo(0, 14, -12, 8);
      ctx.stroke();
      // Warm baked golden crust
      ctx.strokeStyle = "#b45309"; ctx.lineWidth = 6.5;
      ctx.stroke();
      ctx.strokeStyle = "#d97706"; ctx.lineWidth = 3.2;
      ctx.stroke();
      // White coarse salt crystals
      ctx.fillStyle = "#ffffff";
      for (const [sx, sy] of [[-11, -5], [-4, -10], [6, -9], [12, -2], [2, 8], [-7, 7]]) {
        ctx.fillRect(sx - 1, sy - 1, 2.2, 2.2);
      }
    } else if (o.kind === "minikiss") {
      // Flying mini silver Kiss with fluttering white angel wings!
      drawBirdWings(-6, -2, flap, "#ffffff", "#64748b", -14);
      drawBirdWings(6, -2, flap, "#ffffff", "#64748b", 14);
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(13, 12); ctx.lineTo(-13, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, -16, 12, 5); ctx.strokeRect(0, -16, 12, 5);
    } else if (o.kind === "twizzler") {
      // Spinning bright crimson Twizzler twist!
      ctx.rotate(ph * 0.7);
      ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.stroke();
      ctx.strokeStyle = "#991b1b"; ctx.lineWidth = 2;
      for (let tx = -16; tx <= 14; tx += 8) {
        ctx.beginPath(); ctx.moveTo(tx, -3.5); ctx.lineTo(tx + 5, 3.5); ctx.stroke();
      }
    } else {
      // Chocolate World brown helium balloon drifting overhead!
      ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.quadraticCurveTo(4, 22, -2, 30); ctx.stroke();
      ctx.fillStyle = "#6d3a1f"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -4, 14, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.42)";
      ctx.beginPath(); ctx.ellipse(-5, -10, 3.5, 6, 0.25, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawObstacle(o) {
    if (o.flyer) {
      drawFlyer(o);
      return;
    }
    ctx.save(); ctx.translate(o.x, o.y); ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.8;
    ctx.fillStyle = "rgba(20,18,29,0.22)";
    ctx.beginPath(); ctx.ellipse(o.w / 2, o.h + 2, o.w * 0.48, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (o.kind === "car") {
      // Classic parked Downtown Frederick sedan with cabin windows, bumpers, headlights & wheels!
      const body = o.carColor || "#2563eb";
      // Lower chassis
      ctx.fillStyle = body;
      rr(4, 18, o.w - 8, 22, 6); ctx.fill(); ctx.stroke();
      // Upper cabin roof & glass windows
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(22, 20); ctx.lineTo(36, 4); ctx.lineTo(74, 4); ctx.lineTo(88, 20); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath(); ctx.moveTo(27, 19); ctx.lineTo(39, 7); ctx.lineTo(54, 7); ctx.lineTo(54, 19); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(58, 7); ctx.lineTo(71, 7); ctx.lineTo(83, 19); ctx.lineTo(58, 19); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Headlight (glowing beam at night!) & taillight
      if (isNightMode()) {
        ctx.fillStyle = "rgba(254,240,138,0.28)";
        ctx.beginPath(); ctx.moveTo(4, 24); ctx.lineTo(-42, 14); ctx.lineTo(-42, 42); ctx.lineTo(4, 34); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#fef08a"; rr(3, 22, 6, 8, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ef4444"; rr(o.w - 9, 22, 6, 8, 2); ctx.fill(); ctx.stroke();
      // Two dark tires + bright silver rims
      for (const wx of [24, o.w - 24]) {
        ctx.fillStyle = "#18181b"; ctx.beginPath(); ctx.arc(wx, 40, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#e2e8f0"; ctx.beginPath(); ctx.arc(wx, 40, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (o.kind === "youdee") {
      // Walking UD YoUDee Blue Hen Mascot (from attached photo: blue crest/gloves/shorts, yellow jersey w/ UD, yellow/blue sneakers!)
      const ph = o.phase || 0;
      const stride = Math.sin(ph);
      const bob = Math.abs(Math.cos(ph)) * 2.5;
      ctx.save();
      ctx.translate(o.w / 2, o.h);
      // Walking mascot legs & yellow/blue sneakers
      for (const [sideX, sw] of [[-7, -stride], [7, stride]]) {
        const fx = sideX + sw * 9;
        const fy = -Math.max(0, sw * sideX > 0 ? 4 : 1.5);
        ctx.strokeStyle = "#14121d"; ctx.lineWidth = 6; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(sideX * 0.7, -18 - bob); ctx.lineTo(fx, fy - 4); ctx.stroke();
        ctx.strokeStyle = "#fde047"; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(sideX * 0.7, -18 - bob); ctx.lineTo(fx, fy - 4); ctx.stroke();
        ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#1d4ed8"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(fx - 2, fy - 2.5, 8.5, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.translate(0, -16 - bob);
      // Blue mascot shorts
      ctx.fillStyle = "#1d4ed8"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      rr(-13, -10, 26, 12, 4); ctx.fill(); ctx.stroke();
      // Yellow UD varsity jersey!
      ctx.fillStyle = "#facc15";
      rr(-15, -34, 30, 26, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1e3a8a"; ctx.font = "900 10px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("UD", 0, -21);
      // Swinging royal-blue arms & gloves
      for (const [side, sw] of [[-1, stride], [1, -stride]]) {
        const hx = side * 19 + sw * 4;
        const hy = -16 + Math.abs(sw) * 3;
        ctx.strokeStyle = "#1d4ed8"; ctx.lineWidth = 5; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(side * 13, -27); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.fillStyle = "#1d4ed8"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // Blue head + tall royal-blue comb crest + bright yellow beak + big goofy mascot eyes!
      ctx.fillStyle = "#1d4ed8"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -44, 15, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Iconic Blue Hen crest fin
      ctx.fillStyle = "#2563eb";
      ctx.beginPath(); ctx.ellipse(-2, -59, 6, 9, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Bright yellow beak facing left (towards Steve!)
      ctx.fillStyle = "#fde047";
      ctx.beginPath(); ctx.moveTo(-6, -46); ctx.lineTo(-22, -40); ctx.lineTo(-6, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Cheerful mascot eyes
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(-6, -47, 4.2, 0, Math.PI * 2); ctx.arc(3, -47, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#14121d";
      ctx.beginPath(); ctx.arc(-7.5, -47, 2, 0, Math.PI * 2); ctx.arc(1.5, -47, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (o.kind === "bench") {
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
      ctx.save();
      if (o.bounceAnim && o.bounceAnim > 0) {
        const bp = o.bounceAnim / 0.45;
        const spring = Math.sin(bp * Math.PI * 3.5) * bp;
        const sx = 1 + spring * 0.22;
        const sy = 1 - spring * 0.20;
        ctx.translate(31, 54);
        ctx.scale(sx, sy);
        ctx.translate(-31, -54);
      }
      ctx.strokeStyle = "#78350f"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(31, 24); ctx.lineTo(31, 54); ctx.stroke();
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.6; ctx.fillStyle = "#ef4444";
      ctx.beginPath(); ctx.arc(31, 26, 28, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(31, -2); ctx.lineTo(19, 26); ctx.lineTo(43, 26); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (o.kind === "cannon") {
      // Authentic Civil War field cannon FACING LEFT toward Steve (thick breech/trail on RIGHT, flared muzzle on LEFT!)
      const isHigh = o.shotMode === "high";
      const elev = typeof o.elevAngle === "number" ? o.elevAngle : (isHigh ? 0.34 : 0.05);
      // Wooden trail carriage extending down & back to the RIGHT
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      ctx.fillStyle = "#7c4a1d";
      ctx.beginPath();
      ctx.moveTo(28, 22); ctx.lineTo(66, 38); ctx.lineTo(62, 44); ctx.lineTo(24, 28);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Cast-iron cannon barrel pivoted around axle (30, 24), tilting UP for high shots!
      ctx.save();
      ctx.translate(30, 22);
      ctx.rotate(elev); // Positive angle lifts LEFT tip upward & dips RIGHT breech downward!
      // Cascabel knob & thick breech on RIGHT (+x)
      ctx.fillStyle = "#1e293b"; ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(28, 0, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.moveTo(24, -10.5);  // thick breech top-right
      ctx.lineTo(-26, -6.5);  // slender chase top-left
      ctx.lineTo(-32, -8.5);  // flared muzzle ring top-left
      ctx.lineTo(-32, 8.5);   // flared muzzle ring bottom-left
      ctx.lineTo(-26, 6.5);   // slender chase bottom-left
      ctx.lineTo(24, 10.5);   // thick breech bottom-right
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Subtle iron highlight & reinforcing bands
      ctx.strokeStyle = "rgba(226,232,240,0.45)"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(20, -6.5); ctx.lineTo(-24, -3.5); ctx.stroke();
      ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(8, -9); ctx.lineTo(8, 9); ctx.moveTo(-10, -7.5); ctx.lineTo(-10, 7.5); ctx.stroke();
      // Dark bore opening at LEFT muzzle tip
      ctx.fillStyle = "#09090b";
      ctx.beginPath(); ctx.ellipse(-32, 0, 2.2, 6, 0, 0, Math.PI * 2); ctx.fill();
      // Muzzle flash burst right out the LEFT muzzle tip!
      if (o.flashTimer && o.flashTimer > 0) {
        ctx.fillStyle = "#fde047";
        ctx.beginPath(); ctx.arc(-40, 0, 14 + o.flashTimer * 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(-38, 0, 8 + o.flashTimer * 12, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // Big wooden spoked artillery wheel centered on axle (30, 29)
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      ctx.fillStyle = "#78350f"; ctx.beginPath(); ctx.arc(30, 29, 16.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.arc(30, 29, 12.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#451a03"; ctx.lineWidth = 2.4;
      for (let a = 0; a < 4; a++) {
        const ang = a * (Math.PI / 4);
        ctx.beginPath(); ctx.moveTo(30 + Math.cos(ang)*14, 29 + Math.sin(ang)*14); ctx.lineTo(30 - Math.cos(ang)*14, 29 - Math.sin(ang)*14); ctx.stroke();
      }
      ctx.fillStyle = "#cbd5e1"; ctx.beginPath(); ctx.arc(30, 29, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      // Walking Hershey's Kiss mascot (silver foil body, waving paper plume, friendly face, white gloves, animated walking legs!)
      const ph = o.phase || 0;
      const stride = Math.sin(ph);
      const bob = Math.abs(Math.cos(ph)) * 2.5;
      ctx.save();
      ctx.translate(o.w / 2, o.h);
      // Animated dark-brown mascot legs + chunky shoes (stepping cleanly along the sidewalk!)
      const legStroke = "#14121d";
      const drawMascotLeg = (sideX, swing) => {
        const footX = sideX + swing * 9;
        const footY = -Math.max(0, swing * sideX > 0 ? 4 : 1.5);
        ctx.strokeStyle = legStroke; ctx.lineWidth = 6.5; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(sideX * 0.7, -15 - bob); ctx.lineTo(footX, footY - 4); ctx.stroke();
        ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(sideX * 0.7, -15 - bob); ctx.lineTo(footX, footY - 4); ctx.stroke();
        // Cute chunky brown shoe
        ctx.fillStyle = "#5c3420"; ctx.strokeStyle = legStroke; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(footX - 3, footY - 2.5, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      };
      drawMascotLeg(-7, -stride);
      drawMascotLeg(7, stride);

      // Gentle mascot body bob & forward lean
      ctx.translate(0, -14 - bob);
      ctx.rotate(o.walkMode === "charge" ? -0.07 : stride * 0.06);

      // Swinging cartoon arms & white mascot gloves!
      const drawArm = (side, swing) => {
        const hx = side * 19 + swing * 5;
        const hy = -15 + Math.abs(swing) * 4;
        ctx.strokeStyle = "#14121d"; ctx.lineWidth = 5.5; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(side * 12, -20); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(side * 12, -20); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(hx, hy, 4.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      };
      drawArm(-1, stride);
      drawArm(1, -stride);

      // Waving white paper Kiss plume ribbon fluttering at the top!
      const plumeWag = Math.sin(ph * 1.4) * 4;
      ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.quadraticCurveTo(10, -54 + plumeWag, 21, -46 + plumeWag);
      ctx.lineTo(18, -39 + plumeWag);
      ctx.quadraticCurveTo(8, -46 + plumeWag, 2, -37);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1d4ed8"; ctx.font = "900 4px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("KISS", 12, -43.5 + plumeWag * 0.9);

      // Classic shiny metallic silver foil teardrop body!
      const fg = ctx.createLinearGradient(-22, -42, 22, 0);
      fg.addColorStop(0, "#f8fafc"); fg.addColorStop(0.42, "#cbd5e1"); fg.addColorStop(0.75, "#94a3b8"); fg.addColorStop(1, "#64748b");
      ctx.fillStyle = fg; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -43);
      ctx.bezierCurveTo(6, -24, 24, -18, 22, -2);
      ctx.quadraticCurveTo(0, 5, -22, -2);
      ctx.bezierCurveTo(-24, -18, -6, -24, 0, -43);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Glossy foil highlight streak
      ctx.fillStyle = "rgba(255,255,255,0.68)";
      ctx.beginPath(); ctx.moveTo(-4, -33); ctx.quadraticCurveTo(-13, -18, -11, -5); ctx.lineTo(-5, -5); ctx.quadraticCurveTo(-7, -18, -1, -30); ctx.closePath(); ctx.fill();

      // Cheerful mascot face (eyes + rosy cheeks + big smile!)
      ctx.fillStyle = "#14121d";
      ctx.beginPath(); ctx.arc(-6, -15, 2.3, 0, Math.PI * 2); ctx.arc(4, -15, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(-6.8, -15.8, 0.8, 0, Math.PI * 2); ctx.arc(3.2, -15.8, 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(244,63,94,0.45)";
      ctx.beginPath(); ctx.ellipse(-10.5, -11.5, 2.6, 1.4, 0, 0, Math.PI * 2); ctx.ellipse(8.5, -11.5, 2.6, 1.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.9; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(-1, -11.5, 5.2, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPlayer() {
    const pedalBob = running && player.onGround ? Math.sin(pedalAngle * 2) * 3.5 : 0;
    const baseTilt = !player.onGround ? Math.max(-0.24, Math.min(0.20, player.vy * 0.00038)) : Math.sin(pedalAngle) * 0.03;
    const tilt = player.flipActive ? player.flipAngle : baseTilt;
    const hr = Math.max(0.25, 1 - (groundY - player.y) / 180);
    ctx.save(); ctx.fillStyle = "rgba(20,18,29,0.24)";
    ctx.beginPath(); ctx.ellipse(player.x + player.w * 0.48, groundY + 3, player.w * 0.42 * hr, 6.5 * hr, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.save();
    ctx.translate(player.x + player.w / 2, player.y - player.h / 2 + pedalBob);
    // Faint glowing spin trail while performing single or stacked mid-air backflips!
    if (player.flipActive && player.spinVel > 0) {
      ctx.save();
      ctx.strokeStyle = player.airFlips >= 3 ? "rgba(251,113,133,0.72)" : player.airFlips === 2 ? "rgba(250,204,21,0.72)" : "rgba(0, 229, 255, 0.58)";
      ctx.lineWidth = player.airFlips >= 2 ? 5 : 4;
      ctx.beginPath();
      ctx.arc(0, 0, player.w * 0.52, tilt, tilt + Math.PI * 0.85);
      ctx.stroke();
      ctx.restore();
    }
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
    // Warm glowing bike headlight beam during Night Mode (Lap 2+)
    if (isNightMode()) {
      ctx.save();
      const bx = player.w * 0.28, by = -player.h * 0.08;
      const beam = ctx.createLinearGradient(bx, by, bx + 215, by + 32);
      beam.addColorStop(0, "rgba(254, 249, 195, 0.56)");
      beam.addColorStop(0.55, "rgba(254, 240, 138, 0.16)");
      beam.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx, by - 5);
      ctx.lineTo(bx + 215, by - 26);
      ctx.lineTo(bx + 215, by + 76);
      ctx.lineTo(bx, by + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fef9c3";
      ctx.shadowColor = "#fde047"; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(bx, by + 1.5, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (bikeImg.complete && bikeImg.naturalWidth > 0) ctx.drawImage(bikeImg, -player.w / 2, -player.h / 2, player.w, player.h);
    ctx.restore();
  }

  const BANNER_STYLES = {
    baker: {
      title: "BAKER PARK",
      kicker: "NOW RIDING IN",
      sub: "FREDERICK, MD · EST. 1927",
      font: (sz) => `900 ${sz}px Georgia, serif`,
      c1: "#fef9c3", c2: "#86efac", stroke: "#14532d", glow: "rgba(34,197,94,0.45)",
      accent: "#4ade80", scrim: "rgba(10,36,20,0.62)", motif: "park",
    },
    downtown: {
      title: "DOWNTOWN FREDERICK",
      kicker: "WELCOME TO",
      sub: "MARKET STREET · HISTORIC DISTRICT",
      font: (sz) => `900 ${Math.round(sz * 0.88)}px 'Bungee', Impact, sans-serif`,
      c1: "#fde68a", c2: "#fb923c", stroke: "#451a03", glow: "rgba(251,146,60,0.55)",
      accent: "#f59e0b", scrim: "rgba(38,18,8,0.64)", motif: "marquee",
    },
    carroll: {
      title: "CARROLL CREEK",
      kicker: "NOW RIDING IN",
      sub: "WATERFRONT PROMENADE · MD",
      font: (sz) => `italic 900 ${sz}px Georgia, serif`,
      c1: "#fda4af", c2: "#c084fc", stroke: "#3b0764", glow: "rgba(244,114,182,0.72)",
      accent: "#38bdf8", scrim: "rgba(28,12,48,0.68)", motif: "neon",
    },
    ud: {
      title: "UNIVERSITY OF DELAWARE",
      kicker: "ENTERING CAMPUS",
      sub: "NEWARK, DE · FIGHTIN' BLUE HENS",
      font: (sz) => `900 ${Math.round(sz * 0.78)}px 'Bungee', 'DM Sans', sans-serif`,
      c1: "#facc15", c2: "#fde047", stroke: "#1e3a8a", glow: "rgba(59,130,246,0.62)",
      accent: "#3b82f6", scrim: "rgba(12,28,68,0.68)", motif: "varsity",
    },
    riverwalk: {
      title: "WILMINGTON RIVERWALK",
      kicker: "NOW RIDING IN",
      sub: "CHRISTINA RIVERFRONT · DELAWARE",
      font: (sz) => `italic 900 ${Math.round(sz * 0.82)}px 'DM Sans', sans-serif`,
      c1: "#e0f2fe", c2: "#22d3ee", stroke: "#0c4a6e", glow: "rgba(34,211,238,0.65)",
      accent: "#06b6d4", scrim: "rgba(8,36,52,0.65)", motif: "modern",
    },
    rehoboth: {
      title: "REHOBOTH BOARDWALK",
      kicker: "WELCOME TO",
      sub: "ATLANTIC OCEAN · DELAWARE",
      font: (sz) => `italic 900 ${Math.round(sz * 0.90)}px Georgia, serif`,
      c1: "#f472b6", c2: "#fbbf24", stroke: "#4c0519", glow: "rgba(244,114,182,0.82)",
      accent: "#fb7185", scrim: "rgba(42,10,36,0.66)", motif: "vice",
    },
    gettysburg: {
      title: "GETTYSBURG",
      kicker: "NOW RIDING THROUGH",
      sub: "BATTLEFIELD · PENNSYLVANIA · 1863",
      font: (sz) => `900 ${Math.round(sz * 1.04)}px Georgia, serif`,
      c1: "#f5f5f4", c2: "#d6a45c", stroke: "#292524", glow: "rgba(214,164,92,0.45)",
      accent: "#d6a45c", scrim: "rgba(28,25,23,0.68)", motif: "plaque",
    },
    hershey: {
      title: "HERSHEYPARK",
      kicker: "NOW ARRIVING AT",
      sub: "THE SWEETEST PLACE ON EARTH · PA",
      font: (sz) => `900 ${Math.round(sz * 1.02)}px 'Bungee', Impact, sans-serif`,
      c1: "#fef3c7", c2: "#f59e0b", stroke: "#451a03", glow: "rgba(217,119,6,0.72)",
      accent: "#f472b6", scrim: "rgba(48,20,8,0.70)", motif: "sweet",
    },
  };

  function drawLocationBanner() {
    const st = BANNER_STYLES[bannerKey] || BANNER_STYLES.baker;
    const age = Math.max(0, BANNER_DURATION - bannerTimer);
    // Cinematic entrance (0..0.42s) + steady hold + gentle exit fade (last 0.65s)
    const enterT = Math.min(1, age / 0.42);
    const easeOut = 1 - Math.pow(1 - enterT, 3);
    const exitA = bannerTimer < 0.65 ? Math.max(0, bannerTimer / 0.65) : 1;
    const alpha = Math.min(1, enterT * 1.8) * exitA;
    if (alpha <= 0.01) return;

    const compact = W < 520;
    const baseSz = compact ? Math.max(20, Math.round(W * 0.068)) : Math.min(42, Math.round(W * 0.048));
    const bandH = compact ? 96 : 114;
    const dropY = (1 - easeOut) * -28;
    const scale = 1.08 - easeOut * 0.08;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Atmospheric top-edge gradient scrim (NO clunky pill box!)
    const sg = ctx.createLinearGradient(0, 0, 0, bandH);
    sg.addColorStop(0, st.scrim);
    sg.addColorStop(0.7, st.scrim.replace(/0\.\d+\)/, "0.28)"));
    sg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, bandH);

    ctx.translate(W / 2, (compact ? 42 : 48) + dropY);
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // 2. Kicker ("NOW RIDING IN") flanked by sleek stylized accent rules
    const ruleHalf = compact ? Math.min(W * 0.36, 128) : Math.min(W * 0.34, 210);
    ctx.font = `800 ${compact ? 8.5 : 10}px 'DM Sans', sans-serif`;
    ctx.fillStyle = st.accent;
    ctx.fillText(st.kicker, 0, compact ? -21 : -26);
    const kW = ctx.measureText(st.kicker).width * 0.5 + 10;
    ctx.strokeStyle = st.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-ruleHalf, compact ? -21 : -26); ctx.lineTo(-kW, compact ? -21 : -26);
    ctx.moveTo(kW, compact ? -21 : -26); ctx.lineTo(ruleHalf, compact ? -21 : -26);
    ctx.stroke();

    // 3. Bespoke stylized main town title (clamped to never clip edges!)
    ctx.font = st.font(baseSz);
    const maxTitleW = W - 28;
    const rawW = ctx.measureText(st.title).width;
    const titleScale = rawW > maxTitleW ? maxTitleW / rawW : 1;
    ctx.save();
    ctx.scale(titleScale, titleScale);
    const grad = ctx.createLinearGradient(0, -baseSz * 0.55, 0, baseSz * 0.55);
    grad.addColorStop(0, st.c1);
    grad.addColorStop(1, st.c2);
    // Drop shadow + glow aura for crisp GTA-style pop over daylight sky
    ctx.shadowColor = st.glow;
    ctx.shadowBlur = compact ? 14 : 22;
    ctx.lineJoin = "round";
    ctx.strokeStyle = st.stroke;
    ctx.lineWidth = compact ? 6 : 8;
    ctx.strokeText(st.title, 0, 2);
    ctx.fillStyle = grad;
    ctx.fillText(st.title, 0, 2);
    // Crisp specular double-line sheen on Vice City / Neon styles
    if (st.motif === "vice" || st.motif === "neon" || st.motif === "modern") {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1.2;
      ctx.strokeText(st.title, 0, 1);
    }
    ctx.restore();

    // 4. Motif accent bar underneath + crisp region subtitle
    const barY = compact ? 21 : 27;
    if (st.motif === "vice") {
      // Sunset Vice-style twin gradient stripes
      const bg = ctx.createLinearGradient(-ruleHalf, 0, ruleHalf, 0);
      bg.addColorStop(0, "rgba(244,114,182,0)");
      bg.addColorStop(0.25, "#f472b6");
      bg.addColorStop(0.5, "#fbbf24");
      bg.addColorStop(0.75, "#38bdf8");
      bg.addColorStop(1, "rgba(56,189,248,0)");
      ctx.fillStyle = bg; ctx.fillRect(-ruleHalf, barY - 2, ruleHalf * 2, 4);
    } else if (st.motif === "marquee" || st.motif === "sweet") {
      // Vintage string-light bulbs / candy sparkle dots!
      const dots = st.motif === "sweet"
        ? ["#f472b6", "#facc15", "#38bdf8", "#a3e635", "#fb923c"]
        : ["#fde68a", "#fbbf24", "#fff7ed"];
      for (let i = -5; i <= 5; i++) {
        ctx.fillStyle = dots[Math.abs(i) % dots.length];
        ctx.beginPath(); ctx.arc(i * (compact ? 22 : 30), barY, compact ? 2.2 : 2.8, 0, Math.PI * 2); ctx.fill();
      }
    } else if (st.motif === "neon") {
      // Shimmering aqua ripple underline for Carroll Creek
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let x = -ruleHalf * 0.8; x <= ruleHalf * 0.8; x += 8) {
        const yw = barY + Math.sin(x * 0.08 + age * 6) * 2;
        if (x === -ruleHalf * 0.8) ctx.moveTo(x, yw); else ctx.lineTo(x, yw);
      }
      ctx.stroke();
    } else if (st.motif === "varsity") {
      ctx.fillStyle = "#1d4ed8"; ctx.fillRect(-ruleHalf * 0.75, barY - 2, ruleHalf * 1.5, 4);
      ctx.fillStyle = "#facc15"; ctx.fillRect(-ruleHalf * 0.75, barY + 2, ruleHalf * 1.5, 2);
    } else {
      ctx.fillStyle = st.accent;
      ctx.fillRect(-ruleHalf * 0.65, barY - 1, ruleHalf * 1.3, 2.2);
    }

    ctx.shadowBlur = 6;
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.fillStyle = "#f8fafc";
    ctx.font = `700 ${compact ? 8 : 9.5}px 'DM Sans', sans-serif`;
    ctx.fillText(st.sub, 0, barY + (compact ? 11 : 13));

    ctx.restore();
  }

  function render() {
    const lm = curLandmark();
    ctx.save();
    if (shakeTime > 0) { const m = shakeTime * 16; ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m); }
    const night = isNightMode();
    if (bgCtx && bgCanvas && bgCanvas.width > 0 && bgCanvas.height > 0) {
      bgCtx.clearRect(0, 0, W, H);
      try {
        ctx = bgCtx;
        if (transitionAlpha < 1 && prevLandmarkIdx !== landmarkIdx) {
          drawLandmarkLayer(LANDMARKS[prevLandmarkIdx], 1);
          drawLandmarkLayer(lm, transitionAlpha);
        } else {
          drawLandmarkLayer(lm, 1);
        }
      } finally {
        ctx = mainCtx;
      }
      ctx.save();
      const canFilter = typeof ctx.filter === "string";
      if (canFilter) {
        try {
          ctx.filter = night
            ? "blur(1.4px) saturate(0.84) brightness(0.92)"
            : "blur(1.5px) saturate(0.74) brightness(0.94)";
        } catch (_) {}
      }
      ctx.drawImage(bgCanvas, 0, 0, W, H);
      if (canFilter) {
        try { ctx.filter = "none"; } catch (_) {}
      }
      ctx.restore();
    } else {
      if (transitionAlpha < 1 && prevLandmarkIdx !== landmarkIdx) {
        drawLandmarkLayer(LANDMARKS[prevLandmarkIdx], 1);
        drawLandmarkLayer(lm, transitionAlpha);
      } else {
        drawLandmarkLayer(lm, 1);
      }
    }
    // Subtle readability scrim (ensures subdued contrast on iOS WebKit/Safari too!)
    ctx.fillStyle = night ? "rgba(10, 14, 34, 0.14)" : "rgba(241, 245, 249, 0.12)";
    ctx.fillRect(0, 0, W, groundY);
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
    if (window.Seasons && window.Seasons.drawCanvasFX) {
      window.Seasons.drawCanvasFX(ctx, W, H, performance.now() * 0.001, "hop");
    }
    if (bannerTimer > 0 && running) {
      drawLocationBanner();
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
    if (pauseOverlay) pauseOverlay.hidden = true;
    running = true;
    paused = false;
    lastTime = 0;
    if (window.Music && window.Music.enterHop) window.Music.enterHop("baker");
    updatePauseUI();
  }

  document.getElementById("btn-hop-start").addEventListener("click", startRun);
  document.getElementById("btn-hop-retry").addEventListener("click", startRun);
  let hopSharing = false;
  document.getElementById("btn-hop-share").addEventListener("click", async () => {
    if (hopSharing) return;
    hopSharing = true;
    try {
      const pts = Math.floor(score);
      const lmName = curLandmark().name;
      const night = isNightMode();
      const isBest = pts > 0 && pts >= window.ArcadeApp.getBest("hop");
      const prefix = isBest ? "NEW BEST! " : "";
      const headline = `${prefix}Bike Trail Link Hop: ${pts.toLocaleString()} pts (riding ${lmName}${night ? " · Night Lap" : ""}!) 🚲🧤`;
      if (window.ArcadeApp.shareScoreCard) {
        await window.ArcadeApp.shareScoreCard({
          theme: "hop",
          spriteSrc: "assets/sprites-full/bike.webp",
          night,
          isBest,
          kicker: night ? "NIGHT LAP · BIKE TRAIL" : "BIKE TRAIL",
          accent: "#67e8f9",
          scoreText: `${pts.toLocaleString()} pts`,
          detailText: lmName,
          badgeText: night ? `🌙 ${lmName}` : `📍 ${lmName}`,
          gameTitle: "Link Hop · Mid-Atlantic Bike Trail",
          filename: `steves-link-hop-${pts}pts.jpg`,
          toastLabel: "bike score card",
          headline,
        });
      } else {
        await window.ArcadeApp.shareText(headline);
      }
    } finally {
      hopSharing = false;
    }
  });
  if (btnPause) btnPause.addEventListener("click", togglePause);
  const btnResume = document.getElementById("btn-hop-resume");
  if (btnResume) btnResume.addEventListener("click", () => setPaused(false));
  const btnPauseRestart = document.getElementById("btn-hop-pause-restart");
  if (btnPauseRestart) btnPauseRestart.addEventListener("click", startRun);

  btnJump.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    btnJump.classList.add("active");
    pressJump();
  });
  const endJumpBtn = () => {
    btnJump.classList.remove("active");
    releaseJump();
  };
  btnJump.addEventListener("pointerup", endJumpBtn);
  btnJump.addEventListener("pointercancel", endJumpBtn);
  btnJump.addEventListener("pointerleave", endJumpBtn);

  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".stage-overlay")) return;
    e.preventDefault();
    pressJump();
  });
  window.addEventListener("pointerup", releaseJump);
  window.addEventListener("pointercancel", releaseJump);
  window.addEventListener("blur", releaseJump);

  window.addEventListener("keydown", (e) => {
    if (!activeView || e.repeat) return;
    if (e.code === "KeyP" || e.code === "Escape") {
      if (running) {
        e.preventDefault();
        togglePause();
      }
      return;
    }
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      if (paused) setPaused(false);
      else if (!running && (!startOverlay.hidden || !overOverlay.hidden)) startRun();
      else pressJump();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      releaseJump();
    }
  });
  window.addEventListener("resize", () => { if (activeView) resize(); });

  buildProgressUI();

  window.HopGame = {
    enter() {
      activeView = true; running = false; paused = false;
      startOverlay.hidden = false; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      resize(); resetState();
      if (window.Music && window.Music.enterHop) window.Music.enterHop("baker");
      lastTime = 0; if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave() {
      activeView = false; running = false; paused = false; jumpHeld = false;
      if (pauseOverlay) pauseOverlay.hidden = true;
      if (window.Music && window.Music.setDuck) window.Music.setDuck(false);
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    },
    togglePause,
    setPaused,
    previewLandmark(idx, scrollOffsetPx = 0) {
      running = true; paused = false; startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      jumpToLandmark(idx);
      transitionAlpha = 1;
      scrollX = scrollOffsetPx / 0.22; // exact pixel offset into parallax strip
      obstacles = []; spawnObstacle();
      if (obstacles[0]) obstacles[0].x = Math.round(W * 0.72);
      bannerTimer = 0;
      updateHUD();
      render();
    },
    previewNight(on) {
      nightForced = on === null ? null : Boolean(on);
      updateHUD();
      render();
    },
    previewCustom(idx, kind, scrollOffsetPx = 0, extra = {}) {
      running = true; paused = false; startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      jumpToLandmark(idx);
      transitionAlpha = 1;
      scrollX = scrollOffsetPx / 0.22;
      bannerTimer = 0;
      const d = OBSTACLE_DIMS[kind];
      obstacles = d ? [Object.assign({ kind, w: d.w, h: d.h, label: d.label, x: Math.round(W * 0.62), y: groundY - d.h, phase: 0.9, reason: "" }, extra)] : [];
      player.onGround = true; player.y = groundY;
      floaters = [];
      updateHUD();
      render();
    },
    previewCannon(scrollOffsetPx = 120) {
      running = true; paused = false; startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      jumpToLandmark(6);
      transitionAlpha = 1;
      scrollX = scrollOffsetPx / 0.22;
      bannerTimer = 0;
      const cd = OBSTACLE_DIMS.cannon;
      const bd = OBSTACLE_DIMS.cannonball;
      const cxLow = Math.round(W * 0.56);
      const cxHigh = Math.round(W * 0.84);
      obstacles = [
        { kind: "cannon", w: cd.w, h: cd.h, label: cd.label, x: cxLow, y: groundY - cd.h, fired: true, shotMode: "low", elevAngle: 0.05, flashTimer: 0.22, reason: "" },
        { kind: "cannonball", w: bd.w, h: bd.h, label: bd.label, x: cxLow - 84, y: groundY - 46, flyer: true, lane: "low", shotMode: "low", extraVx: 86, baseY: groundY - 46, phase: 0.8, reason: "" },
        { kind: "cannon", w: cd.w, h: cd.h, label: cd.label, x: cxHigh, y: groundY - cd.h, fired: true, shotMode: "high", elevAngle: 0.34, flashTimer: 0.24, reason: "" },
        { kind: "cannonball", w: bd.w, h: bd.h, label: bd.label, x: cxHigh - 122, y: groundY - 126, flyer: true, lane: "high", shotMode: "high", extraVx: 98, baseY: groundY - 62, phase: 2.2, reason: "" },
      ];
      floaters = [];
      addFloater(cxLow - 4, groundY - cd.h - 20, "BOOM!", "#fde047");
      addFloater(cxHigh - 4, groundY - cd.h - 32, "HIGH SHOT!", "#fb923c");
      player.onGround = true; player.y = groundY;
      updateHUD();
      render();
    },
    previewBackflip() {
      running = true; paused = false; startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      player.onGround = false;
      player.y = groundY - 120;
      player.vy = -120;
      player.flipped = true;
      player.flipActive = true;
      player.airFlips = 2;
      player.spinVel = (Math.PI * 2) / FLIP_DURATION;
      player.flipTime = FLIP_DURATION * 0.42;
      player.flipAngle = -Math.PI * 3.15;
      jumpPowerDisplay = 0.85;
      addFloater(player.x + player.w * 0.65, player.y - player.h - 12, "2× BACKFLIP!", "#ffc629");
      updateJumpMeter();
      updatePauseUI();
      render();
    },
    previewKissMascot() {
      running = true; paused = false; startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      jumpToLandmark(7);
      transitionAlpha = 1;
      bannerTimer = 0;
      const d = OBSTACLE_DIMS.kiss;
      obstacles = [
        { kind: "kiss", w: d.w, h: d.h, label: d.label, x: Math.round(W * 0.50), y: groundY - d.h, phase: 0.9, walkMode: "charge", walkSpeed: 50, reason: "" },
        { kind: "kiss", w: d.w, h: d.h, label: d.label, x: Math.round(W * 0.76), y: groundY - d.h, phase: 2.8, walkMode: "pace", walkSpeed: 56, reason: "" },
      ];
      player.onGround = true;
      player.y = groundY;
      floaters = [];
      updateJumpMeter();
      updatePauseUI();
      render();
    },
    previewFlyers(idx) {
      running = true; paused = false; startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      jumpToLandmark(idx);
      transitionAlpha = 1;
      bannerTimer = 0;
      const lm = curLandmark();
      const kinds = getLandmarkFlyers(lm);
      obstacles = kinds.map((k, i) => {
        const xPos = Math.round(W * (kinds.length <= 2 ? (0.44 + i * 0.24) : kinds.length === 3 ? (0.36 + i * 0.22) : (0.31 + i * 0.175)));
        const fo = makeFlyerObj(k, lm, xPos);
        fo.phase = 0.8 + i * 1.1;
        return fo;
      });
      player.onGround = true;
      player.y = groundY;
      floaters = [];
      updateJumpMeter();
      updatePauseUI();
      render();
    },
    previewBanner(idx) {
      running = true; paused = false; startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      jumpToLandmark(idx);
      transitionAlpha = 1;
      bannerTimer = BANNER_DURATION - 0.6; // Settled peak visibility!
      obstacles = [];
      player.onGround = true;
      player.y = groundY;
      floaters = [];
      updateJumpMeter();
      updatePauseUI();
      render();
    },
    previewUmbrellaBounce() {
      running = true; paused = false; startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      jumpToLandmark(5); // Rehoboth Boardwalk
      transitionAlpha = 1;
      scrollX = 280 / 0.22;
      bannerTimer = 0;
      const ud = OBSTACLE_DIMS.umbrella;
      const ux = Math.round(W * 0.24);
      obstacles = [
        { kind: "umbrella", w: ud.w, h: ud.h, label: ud.label, x: ux, y: groundY - ud.h, bounced: true, bounceAnim: 0.34, reason: "" },
      ];
      player.x = ux - player.w * 0.16;
      player.onGround = false;
      player.y = groundY - ud.h - 22;
      player.vy = -420;
      floaters = [];
      addFloater(ux + ud.w * 0.5, groundY - ud.h - 70, "BOING! +25", "#fde047");
      updateHUD();
      render();
    },
    previewRicochet() {
      running = true; paused = false; startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      jumpToLandmark(6); // Gettysburg Battlefield
      transitionAlpha = 1;
      scrollX = 120 / 0.22;
      bannerTimer = 0;
      const cd = OBSTACLE_DIMS.cannon;
      const bd = OBSTACLE_DIMS.cannonball;
      obstacles = [
        { kind: "cannon", w: cd.w, h: cd.h, label: cd.label, x: Math.round(W * 0.78), y: groundY - cd.h, fired: true, shotMode: "low", elevAngle: 0.05, flashTimer: 0, reason: "" },
        { kind: "cannonball", w: bd.w, h: bd.h, label: bd.label, x: Math.round(W * 0.42), y: groundY - 122, flyer: true, deflected: true, vx: 440, vy: -140, lane: "low", phase: 1.2, reason: "" },
      ];
      player.onGround = false;
      player.y = groundY - 96;
      player.vy = -120;
      player.flipped = true;
      player.flipActive = true;
      player.airFlips = 1;
      player.spinVel = (Math.PI * 2) / FLIP_DURATION;
      player.flipTime = FLIP_DURATION * 0.4;
      player.flipAngle = -Math.PI * 1.15;
      floaters = [];
      addFloater(Math.round(W * 0.36), groundY - 150, "RICOCHET! +50", "#fde047");
      updateHUD();
      render();
    },
    previewPretzelStore() {
      running = true; paused = false; startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      jumpToLandmark(1); // Downtown Frederick
      transitionAlpha = 1;
      // Put Pretzel & Pizza Creations (x + 583 in 2800 tile) centered near 68% of canvas width!
      const targetScreenX = Math.round(W * 0.68);
      const offset = 583 - targetScreenX;
      scrollX = ((2800 + offset) % 2800) / 0.22;
      bannerTimer = 0;
      const storeX = getPretzelStoreScreenX();
      const fo = makeFlyerObj("pretzel", curLandmark(), storeX !== null ? storeX : targetScreenX);
      fo.phase = 0.7;
      obstacles = [fo];
      player.onGround = true; player.y = groundY;
      floaters = [];
      updateHUD();
      render();
    },
  };
})();

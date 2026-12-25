/* Game 03: Coach Steve's XC Run v11 — 4-stage progression (HS Field → Outdoor Track → Indoor Track → Wooded XC Trail), GTA-style top stage banners, pure distance goal (farthest meters!), coaching speech bubbles, crisp static full-body sprites, surprise at 2,000m! */
(function () {
  const stage = document.getElementById("ski-stage");
  const canvas = document.getElementById("ski-canvas");
  const ctx = canvas.getContext("2d");

  const startOverlay = document.getElementById("ski-start-overlay");
  const pauseOverlay = document.getElementById("ski-pause-overlay");
  const overOverlay = document.getElementById("ski-over-overlay");
  const btnPause = document.getElementById("btn-ski-pause");
  const bestEl = document.getElementById("ski-best");
  const distEl = document.getElementById("ski-dist");
  const zoneEl = document.getElementById("ski-zone");
  const turboFillEl = document.getElementById("ski-turbo-fill");
  const surpriseBadgeEl = document.getElementById("ski-bear-badge");

  const finalDistEl = document.getElementById("ski-final-dist");
  const finalBestEl = document.getElementById("ski-final-best");
  const finalCheersEl = document.getElementById("ski-final-cheers");
  const overKickerEl = document.getElementById("ski-over-kicker");
  const overQuoteEl = document.getElementById("ski-over-quote");
  const overImgEl = document.getElementById("ski-over-img");

  const BEST_DIST_KEY = "steve_ski_best_dist_v1";

  const btnLeft = document.getElementById("btn-ski-left");
  const btnHop = document.getElementById("btn-ski-hop");
  const btnRight = document.getElementById("btn-ski-right");
  const btnTurbo = document.getElementById("btn-ski-turbo");

  const BIGFOOT_HANGOUTS = [
    {
      src: "assets/scenes/bigfoot-dew.webp",
      kicker: "POST-RUN DEW BREAK!",
      quote: (d, c) => `Caught at ${d}m — turns out Bigfoot just wanted to split a cold Mountain Dew on the log and scroll links after watching you coach ${c} runners!`,
    },
    {
      src: "assets/scenes/bigfoot-selfie.webp",
      kicker: "LEGENDARY SELFIE!",
      quote: (d, c) => `Reached ${d}m (${c} runners cheered!) before Bigfoot insisted on a quick trail selfie for the family group chat!`,
    },
    {
      src: "assets/scenes/bigfoot-snacks.webp",
      kicker: "COACHES' HIGH-FIVE!",
      quote: (d, c) => `${d}m & ${c} athletes cheered! Bigfoot respected the hustle so much he brought a PowerBar and a high-five at the finish!`,
    },
  ];

  // Authentic 1991 SkiFree monster timing boundary: 2,000m (kept secret until it happens!)
  const SURPRISE_TRIGGER_M = 2000;
  const HOP_VEL = 405;
  const HOP_GRAVITY = 1280;
  const HOP_MAX_HOLD = 0.25;
  const HOP_HOLD_BOOST = 640;

  let W = 640, H = 460, dpr = 1;
  let rafId = null, lastTime = 0;
  let activeView = false, running = false, paused = false;
  let caughtFreeze = 0, caughtDone = false;

  let distM = 0, cheers = 0, elapsed = 0;
  let speedY = 195, scrollY = 0, shakeTime = 0;
  let coachYRatio = 0.42;
  let stridePhase = 0, dustTimer = 0, quoteTimer = 2.8;
  let coachBubble = "", coachBubbleTimer = 0;
  let turboEnergy = 1.0, turboActive = 0, stumbleTimer = 0, mudTimer = 0;
  let xcCycle = 0, fieldCycle = 0, indoorCycle = 0;
  let lastZone = "";
  let bannerKey = "field", bannerTimer = 0, bannerForceShow = false;
  const BANNER_DURATION = 3.6;

  function getBestDist() {
    try {
      const v = Math.floor(Number(localStorage.getItem(BEST_DIST_KEY) || "0"));
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch (_) {
      return 0;
    }
  }
  function saveBestDist(m) {
    const val = Math.floor(m);
    const prev = getBestDist();
    if (val > prev) {
      try { localStorage.setItem(BEST_DIST_KEY, String(val)); } catch (_) {}
      if (window.ArcadeApp && window.ArcadeApp.refreshUI) window.ArcadeApp.refreshUI();
      return true;
    }
    return false;
  }

  const COACH_QUOTES = [
    "EYES UP, RELAX YOUR SHOULDERS!",
    "RUN THE MILE YOU'RE IN!",
    "TRUST YOUR TRAINING!",
    "QUICK FEET, STRONG ARMS!",
    "BREATHE EASY — FIND YOUR RHYTHM!",
    "STAY TOGETHER, PACK UP!",
    "DRIVE THOSE ARMS UP THE HILL!",
    "YOU'RE STRONGER THAN YOU THINK!",
    "LIGHT ON YOUR FEET!",
    "ONE STEP AT A TIME — KEEP PUSHING!",
    "CONFIDENT PACE, FINISH STRONG!",
    "EMPTY THE TANK AT THE LINE!",
  ];

  const coach = { x: 320, vx: 0, targetX: null, angle: 0, hopZ: 0, hopVy: 0, onGround: true };
  let hopHeld = false, hopHoldTimer = 0;
  const monster = {
    active: false, x: 320, y: -120, gap: 235, anim: 0, alertTimer: 0,
    stumbleTimer: 0, mudTimer: 0, hitFlash: 0, stumbleSide: 1,
  };

  let obstacles = [], runners = [], powerups = [], prints = [], particles = [], floaters = [];
  let spawnObsTimer = 1.25, spawnRunTimer = 1.15, spawnPowerupTimer = 6.6;
  let dewBarToggle = 0;
  const keys = { left: false, right: false };

  const coachImg = new Image(); coachImg.src = window.Seasons ? window.Seasons.asset("assets/sprites-full/coach.webp") : "assets/sprites-full/coach.webp";
  const runnerImgs = [
    "assets/sprites-full/runner.webp",
    "assets/sprites-full/runner-2.webp",
    "assets/sprites-full/runner-3.webp",
    "assets/sprites-full/runner-4.webp",
  ].map((src) => { const im = new Image(); im.src = src; return im; });
  let lastRunnerVariant = -1;
  // Preload Bigfoot hangout scenes so game-over & share cards render instantly!
  BIGFOOT_HANGOUTS.forEach((h) => { const im = new Image(); im.src = h.src; h.img = im; });
  let lastHangout = null, lastRunBest = false, lastFinalDist = 0, lastFinalCheers = 0;
  let steepleCounter = 0;
  const surpriseImg = new Image(); surpriseImg.src = "assets/sprites-full/bigfoot.webp";

  function curZone() {
    if (distM < 500) return { id: "field", name: "HS Athletic Field", hazard: "cone" };
    if (distM < 1000) return { id: "track", name: "Outdoor Track", hazard: "hurdle" };
    if (distM < 1500) return { id: "indoor", name: "Indoor Track", hazard: "indoor" };
    return { id: "xc", name: "Wooded XC Trail", hazard: "pine" };
  }

  function getCourseHalfW(z = curZone()) {
    if (z.id === "xc") return Math.min((W - 96) * 0.5, W * 0.29);
    if (z.id === "indoor") return Math.min((W - 88) * 0.5, W * 0.34);
    if (z.id === "track") return Math.min((W - 84) * 0.5, W * 0.36);
    return Math.min((W - 44) * 0.5, W * 0.43);
  }

  function getCourseCurveAt(worldY, z = curZone()) {
    // Organic winding S-bends: gentle on HS Field, sweeping oval turns on Outdoor Track,
    // tight banked bends on Indoor Track, bold unmistakable curves on Wooded XC Trail!
    const hw = getCourseHalfW(z);
    const maxSafe = Math.max(12, W * 0.5 - hw - 18);
    const amp = z.id === "xc" ? Math.min(maxSafe, Math.min(108, W * 0.165))
              : z.id === "indoor" ? Math.min(maxSafe, Math.min(88, W * 0.145))
              : z.id === "track" ? Math.min(maxSafe, Math.min(72, W * 0.12))
              : Math.min(maxSafe, Math.min(34, W * 0.06));
    const s = worldY * (z.id === "xc" ? 0.0062 : z.id === "indoor" ? 0.0056 : z.id === "track" ? 0.0046 : 0.0032);
    return (Math.sin(s) * 0.72 + Math.sin(s * 0.53 + 1.4) * 0.28) * amp;
  }

  function getCourseCenter(y, z = curZone()) {
    return W * 0.5 + getCourseCurveAt(scrollY + y, z);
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
    coach.x = Math.max(40, Math.min(W - 40, coach.x || W / 2));
  }

  function getCoachY() {
    return Math.round(H * coachYRatio);
  }

  function updateHUD() {
    distEl.textContent = `${Math.floor(distM)}m`;
    bestEl.textContent = `${getBestDist()}m`;
    if (zoneEl) zoneEl.textContent = curZone().name;
    turboFillEl.style.width = `${Math.round(turboEnergy * 100)}%`;
    btnTurbo.classList.toggle("ready", turboEnergy >= 0.35);
    if (surpriseBadgeEl) surpriseBadgeEl.hidden = !monster.active;
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 45 + Math.random() * 145;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 3 + Math.random() * 3.5, color, life: 0.4 + Math.random() * 0.2, age: 0 });
    }
  }

  function addFloater(x, y, text, color = "#fff") {
    floaters.push({ x, y, text, color, age: 0, life: 0.95 });
  }

  function shoutCoaching(custom) {
    coachBubble = custom || COACH_QUOTES[Math.floor(Math.random() * COACH_QUOTES.length)];
    coachBubbleTimer = 2.6;
  }

  function triggerSprint() {
    if (!running || !activeView || caughtFreeze > 0) return;
    window.SFX.unlock();
    if (turboEnergy < 0.35 || turboActive > 0) return;
    turboActive = 1.85;
    turboEnergy = Math.max(0, turboEnergy - 0.42);
    window.SFX.shield();
    burst(coach.x, getCoachY() + 28, "#ffc629", 10);
    shoutCoaching("KICK IT INTO HIGH GEAR!!");
    if (monster.active) monster.gap = Math.min(285, monster.gap + 56);
    updateHUD();
  }

  function spawnObstacle() {
    const z = curZone();
    const hw = getCourseHalfW(z);
    const spanPad = 32;
    const relX = (Math.random() * 2 - 1) * Math.max(24, hw - spanPad);
    if (z.hazard === "cone") {
      // HS Athletic Field: cones + rolling soccer balls, team bench/water cooler, yard-line painting cart, rare flying frisbee/football!
      fieldCycle += 1;
      const slot = fieldCycle % 9;
      if (slot === 2 || slot === 7) {
        const y = H + 48;
        const dir = Math.random() < 0.5 ? 1 : -1;
        obstacles.push({
          kind: "soccer", relX, x: getCourseCenter(y, z) + relX, y, r: 16,
          vx: dir * (62 + Math.random() * 30), spin: 0,
        });
      } else if (slot === 4) {
        const y = H + 56;
        const side = Math.random() < 0.5 ? -1 : 1;
        const bRel = side * Math.max(24, hw - 48);
        obstacles.push({ kind: "bench", relX: bRel, x: getCourseCenter(y, z) + bRel, y, side, r: 34 });
      } else if (slot === 6) {
        const y = H + 58;
        const dir = Math.random() < 0.5 ? 1 : -1;
        const cRel = -dir * Math.max(24, hw * 0.46);
        obstacles.push({
          kind: "cart", relX: cRel, x: getCourseCenter(y, z) + cRel, y, r: 22,
          dir, vx: dir * 32, trailRelStartX: cRel - dir * 18, trailStartX: getCourseCenter(y, z) + cRel - dir * 18, paintedSlowed: false,
        });
      } else if (slot === 8) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const variant = Math.random() < 0.5 ? "frisbee" : "football";
        const landX = 68 + Math.random() * Math.max(40, W - 136);
        const startX = dir === 1 ? -46 : W + 46;
        obstacles.push({
          kind: "flyer", variant, x: landX, y: Math.round(H * 0.76),
          r: 18, dir, startX, flightT: 0, flightDur: 1.15, landed: false, spin: 0,
        });
      } else {
        const y = H + 52;
        obstacles.push({ kind: "cone", relX, x: getCourseCenter(y, z) + relX, y, r: 17 });
      }
    } else if (z.hazard === "hurdle") {
      // Roughly half of track hurdles include a steeplechase water pit right after the barrier;
      // every 4th track obstacle is a less-common javelin flying in from the side!
      steepleCounter += 1;
      if (steepleCounter % 4 === 0) {
        const dir = Math.random() < 0.5 ? 1 : -1; // 1 = left->right, -1 = right->left
        const landX = 68 + Math.random() * Math.max(40, W - 136);
        const startX = dir === 1 ? -46 : W + 46;
        obstacles.push({
          kind: "javelin", x: landX, y: Math.round(H * 0.78),
          r: 20, dir, startX, flightT: 0, flightDur: 1.05, landed: false,
        });
      } else {
        const waterPit = (steepleCounter % 2 === 0);
        const y = H + (waterPit ? 82 : 52);
        obstacles.push({ kind: "hurdle", relX, x: getCourseCenter(y, z) + relX, y, r: 24, w: 56, waterPit });
      }
    } else if (z.hazard === "indoor") {
      // Banked Indoor Fieldhouse Track: starting blocks, red/white landing mats, indoor hurdles (no water pit!), team duffel bag, split tripod!
      indoorCycle += 1;
      const slot = indoorCycle % 8;
      if (slot === 2 || slot === 6) {
        const y = H + 52;
        obstacles.push({ kind: "blocks", relX, x: getCourseCenter(y, z) + relX, y, r: 22 });
      } else if (slot === 3) {
        const y = H + 60;
        const side = Math.random() < 0.5 ? -1 : 1;
        const mRel = side * Math.max(20, hw - 44);
        obstacles.push({ kind: "mat", relX: mRel, x: getCourseCenter(y, z) + mRel, y, r: 34, w: 66 });
      } else if (slot === 5) {
        const y = H + 54;
        const side = Math.random() < 0.5 ? -1 : 1;
        const dRel = side * Math.max(22, hw - 36);
        obstacles.push({ kind: "duffel", relX: dRel, x: getCourseCenter(y, z) + dRel, y, r: 24 });
      } else if (slot === 7) {
        const y = H + 52;
        const side = Math.random() < 0.5 ? -1 : 1;
        const tRel = side * Math.max(22, hw - 28);
        obstacles.push({ kind: "tripod", relX: tRel, x: getCourseCenter(y, z) + tRel, y, r: 20 });
      } else {
        const y = H + 52;
        obstacles.push({ kind: "hurdle", relX, x: getCourseCenter(y, z) + relX, y, r: 24, w: 56, waterPit: false, indoor: true });
      }
    } else {
      // Wooded XC Trail: pine trees + all 7 requested XC hazards (NO fallen log!)
      xcCycle += 1;
      const trailRel = (Math.random() * 2 - 1) * Math.max(22, hw - 42);
      const slot = xcCycle % 12;
      if (slot === 2) {
        const y = H + 56;
        obstacles.push({ kind: "mud", relX: trailRel, x: getCourseCenter(y, z) + trailRel, y, rx: 46, ry: 26, r: 34, splashed: false });
      } else if (slot === 4) {
        const y = H + 48;
        obstacles.push({ kind: "roots", relX: trailRel, x: getCourseCenter(y, z) + trailRel, y, w: 72, r: 28 });
      } else if (slot === 6) {
        const y = H + 52;
        obstacles.push({ kind: "hay", relX: trailRel, x: getCourseCenter(y, z) + trailRel, y, w: 58, r: 26 });
      } else if (slot === 7) {
        const y = H + 50;
        const side = Math.random() < 0.5 ? -1 : 1;
        const ropeW = Math.min(115, hw * 0.68);
        const fRel = side * (hw - ropeW * 0.5);
        obstacles.push({ kind: "flags", relX: fRel, x: getCourseCenter(y, z) + fRel, y, w: ropeW, side, r: ropeW * 0.45 });
      } else if (slot === 9) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const variant = Math.random() < 0.55 ? "deer" : "squirrel";
        const startX = dir === 1 ? -34 : W + 34;
        obstacles.push({
          kind: "critter", variant, x: startX, y: Math.round(H * (0.64 + Math.random() * 0.16)),
          dir, vx: (variant === "squirrel" ? 165 : 130) * dir, phase: 0, r: variant === "deer" ? 22 : 16,
        });
      } else if (slot === 10) {
        const y = H + 68;
        const bridgeW = Math.min(108, hw * 0.76);
        const bRel = (Math.random() * 2 - 1) * Math.max(12, hw - bridgeW * 0.55);
        obstacles.push({ kind: "bridge", relX: bRel, x: getCourseCenter(y, z) + bRel, y, w: bridgeW, h: 58, crossed: false, splashed: false });
      } else if (slot === 11) {
        const y = H + 54;
        const side = Math.random() < 0.5 ? -1 : 1;
        const wRel = side * Math.max(24, hw - 36);
        obstacles.push({ kind: "water", relX: wRel, x: getCourseCenter(y, z) + wRel, y, side, r: 28 });
      } else {
        const y = H + 68;
        obstacles.push({ kind: "pine", relX: trailRel, x: getCourseCenter(y, z) + trailRel, y, r: 20, scale: 0.95 + Math.random() * 0.2 });
      }
    }
  }

  function spawnPowerup() {
    const z = curZone();
    const hw = getCourseHalfW(z);
    const relX = (Math.random() * 2 - 1) * Math.max(24, hw - 40);
    const y = H + 48;
    dewBarToggle = (dewBarToggle + 1) % 2;
    const kind = dewBarToggle === 0 ? "dew" : "powerbar";
    powerups.push({ kind, relX, x: getCourseCenter(y, z) + relX, y, phase: Math.random() * 6 });
  }

  function spawnRunner() {
    const z = curZone();
    const hw = getCourseHalfW(z);
    const relX = (Math.random() * 2 - 1) * Math.max(24, hw - 34);
    const y = H + 76;
    const cues = ["STRONG STRIDE!", "KEEP PUSHING!", "GREAT FORM!", "STAY TALL!", "TRUST IT!"];
    let variant = Math.floor(Math.random() * runnerImgs.length);
    if (runnerImgs.length > 1 && variant === lastRunnerVariant) {
      variant = (variant + 1 + Math.floor(Math.random() * (runnerImgs.length - 1))) % runnerImgs.length;
    }
    lastRunnerVariant = variant;
    runners.push({
      relX, x: getCourseCenter(y, z) + relX, y, vy: 42 + Math.random() * 24,
      cheered: false, cue: cues[Math.floor(Math.random() * cues.length)],
      phase: Math.random() * 6, variant,
    });
  }

  function updatePauseUI() {
    if (!btnPause) return;
    btnPause.disabled = !running;
    btnPause.textContent = paused ? "▶ Resume" : "⏸ Pause";
    btnPause.setAttribute("aria-pressed", paused ? "true" : "false");
    if (pauseOverlay) pauseOverlay.hidden = !(running && paused);
  }

  function setPaused(next) {
    if (!running) return;
    paused = Boolean(next);
    if (paused) { keys.left = false; keys.right = false; coach.targetX = null; releaseHop(); }
    lastTime = 0;
    if (window.Music && window.Music.setDuck) window.Music.setDuck(paused);
    window.SFX.tap();
    updatePauseUI();
  }

  function togglePause() {
    if (!running) return;
    setPaused(!paused);
  }

  function triggerHop() {
    if (!running || paused || caughtFreeze > 0 || !coach.onGround) return;
    window.SFX.unlock();
    coach.onGround = false;
    coach.hopVy = HOP_VEL;
    coach.hopZ = 1;
    hopHeld = true;
    hopHoldTimer = 0;
    mudTimer = 0;
    window.SFX.jump();
    burst(coach.x, getCoachY() + 36, "#e2e8f0", 6);
    if (btnHop) btnHop.classList.add("active");
  }

  function releaseHop() {
    hopHeld = false;
    if (btnHop) btnHop.classList.remove("active");
  }

  function resetState() {
    distM = 0; cheers = 0; elapsed = 0; paused = false;
    speedY = 195; scrollY = 0; shakeTime = 0; coachYRatio = 0.42; stridePhase = 0; dustTimer = 0;
    quoteTimer = 2.8; coachBubble = ""; coachBubbleTimer = 0;
    turboEnergy = 1.0; turboActive = 0; stumbleTimer = 0; mudTimer = 0;
    caughtFreeze = 0; caughtDone = false;
    lastRunnerVariant = -1; steepleCounter = 0; xcCycle = 0; fieldCycle = 0; indoorCycle = 0; dewBarToggle = 0;
    coach.x = W / 2; coach.vx = 0; coach.targetX = null; coach.angle = 0;
    coach.hopZ = 0; coach.hopVy = 0; coach.onGround = true;
    hopHeld = false; hopHoldTimer = 0;
    if (btnHop) btnHop.classList.remove("active");
    monster.active = false; monster.x = W / 2; monster.y = -120; monster.gap = 235; monster.anim = 0; monster.alertTimer = 0;
    monster.stumbleTimer = 0; monster.mudTimer = 0; monster.hitFlash = 0; monster.stumbleSide = 1;
    obstacles = []; runners = []; powerups = []; prints = []; particles = []; floaters = [];
    spawnObsTimer = 1.25; spawnRunTimer = 1.15; spawnPowerupTimer = 6.6;
    lastZone = "field";
    bannerKey = "field";
    bannerTimer = BANNER_DURATION;
    bannerForceShow = false;
    lastHangout = null; lastRunBest = false; lastFinalDist = 0; lastFinalCheers = 0;
    if (overImgEl) overImgEl.src = window.Seasons ? window.Seasons.asset("assets/sprites-full/coach.webp") : "assets/sprites-full/coach.webp";
    if (pauseOverlay) pauseOverlay.hidden = true;
    updatePauseUI();
    updateHUD();
  }

  function showGameOver(forcedIdx = null) {
    running = false; paused = false; caughtDone = true;
    const finalDist = Math.floor(distM);
    const isBest = saveBestDist(finalDist);
    const pick = forcedIdx !== null
      ? BIGFOOT_HANGOUTS[forcedIdx % BIGFOOT_HANGOUTS.length]
      : BIGFOOT_HANGOUTS[Math.floor(Math.random() * BIGFOOT_HANGOUTS.length)];
    lastHangout = pick;
    lastRunBest = isBest;
    lastFinalDist = finalDist;
    lastFinalCheers = cheers;
    overKickerEl.textContent = isBest ? `NEW BEST! · ${pick.kicker}` : pick.kicker;
    if (overImgEl) overImgEl.src = pick.src;
    finalDistEl.textContent = `${finalDist}m`;
    finalBestEl.textContent = `${getBestDist()}m`;
    if (finalCheersEl) finalCheersEl.textContent = String(cheers);
    overQuoteEl.textContent = pick.quote(finalDist, cheers);
    overOverlay.hidden = false;
    updatePauseUI();
    updateHUD();
  }

  function checkBigfootObstacle(o) {
    if (!monster.active || o.bfHit || monster.y < -40 || caughtFreeze > 0) return;
    const my = monster.y + 18;
    // Mud puddles slow Bigfoot down with a big splash!
    if (o.kind === "mud") {
      if (Math.abs(o.x - monster.x) < o.rx + 12 && Math.abs(o.y - my) < o.ry + 10) {
        o.bfHit = true;
        monster.mudTimer = Math.max(monster.mudTimer, 0.95);
        monster.hitFlash = 0.4;
        window.SFX.hit();
        burst(monster.x, monster.y + 30, "#785a3c", 10);
        burst(monster.x, monster.y + 30, "#38bdf8", 6);
        addFloater(monster.x, monster.y - 54, "SPLOSH! SLOWED", "#38bdf8");
      }
      return;
    }
    // Creek / footbridge: Bigfoot splashes off the narrow bridge!
    if (o.kind === "bridge") {
      if (Math.abs(o.y - my) < o.h * 0.45 && Math.abs(monster.x - o.x) > o.w * 0.5) {
        o.bfHit = true;
        monster.mudTimer = Math.max(monster.mudTimer, 1.0);
        monster.hitFlash = 0.4;
        window.SFX.hit();
        burst(monster.x, monster.y + 30, "#38bdf8", 12);
        burst(monster.x, monster.y + 30, "#e0f2fe", 6);
        addFloater(monster.x, monster.y - 54, "BIG SPLASH!", "#0ea5e9");
      }
      return;
    }
    // Skip airborne projectiles until landing/low descent
    if ((o.kind === "javelin" || o.kind === "flyer") && (o.flightT || 0) < 0.72) return;
    if (monster.stumbleTimer > 0.15) return;

    const bfW = (o.kind === "hurdle" ? (o.waterPit ? 34 : 30)
      : o.kind === "flags" ? o.w * 0.48
      : o.kind === "roots" ? 32
      : o.kind === "hay" ? 30
      : o.kind === "water" ? 28
      : o.kind === "bench" ? 44
      : o.kind === "cart" ? 28
      : o.kind === "soccer" ? 22
      : o.kind === "mat" ? 36
      : o.kind === "blocks" ? 24
      : o.kind === "duffel" ? 26
      : o.kind === "tripod" ? 24
      : (o.r || 18) + 12) + 14;
    const hitPit = o.waterPit && Math.abs(o.x - monster.x) < 38 && my > o.y + 8 && my < o.y + 56;
    const hitMain = Math.abs(o.x - monster.x) < bfW && Math.abs(o.y - my) < (o.kind === "flags" ? 18 : 22);
    if (!hitMain && !hitPit) return;

    o.bfHit = true;
    monster.stumbleSide = o.x >= monster.x ? -1 : 1;
    monster.hitFlash = 0.55;
    window.SFX.hit();

    if (hitPit && !hitMain) {
      monster.mudTimer = Math.max(monster.mudTimer, 0.9);
      burst(monster.x, monster.y + 30, "#38bdf8", 12);
      addFloater(monster.x, monster.y - 54, "SPLASH!", "#0ea5e9");
      return;
    }

    const heavy = o.kind === "pine" || o.kind === "bench" || o.kind === "cart" || o.kind === "water";
    monster.stumbleTimer = heavy ? 1.18 : 0.95;
    monster.x = Math.max(42, Math.min(W - 42, monster.x + monster.stumbleSide * 14));
    if (o.kind === "pine") {
      burst(o.x, o.y, "#166534", 10);
      burst(o.x, o.y, "#92400e", 8);
      addFloater(monster.x, monster.y - 56, "BONK!", "#facc15");
    } else if (o.kind === "hay") {
      burst(o.x, o.y, "#f59e0b", 12);
      burst(o.x, o.y, "#fde68a", 6);
      addFloater(monster.x, monster.y - 56, "TRIPPED!", "#fb923c");
    } else if (o.kind === "flags") {
      burst(o.x, o.y, "#ef4444", 10);
      addFloater(monster.x, monster.y - 56, "TANGLED!", "#f87171");
    } else if (o.kind === "critter") {
      burst(o.x, o.y, "#fde68a", 10);
      addFloater(monster.x, monster.y - 56, "WHOA!", "#fde047");
    } else if (o.kind === "roots") {
      burst(o.x, o.y, "#78350f", 10);
      addFloater(monster.x, monster.y - 56, "TRIPPED!", "#fb923c");
    } else {
      burst(o.x, o.y, "#facc15", 10);
      addFloater(monster.x, monster.y - 56, "BONK!", "#facc15");
    }
  }

  function step(dt) {
    if (!running || paused) {
      if (!running) stridePhase += dt * 5;
      return;
    }
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    if (!coach.onGround) {
      if (hopHeld && hopHoldTimer < HOP_MAX_HOLD && coach.hopVy > 0) {
        const useDt = Math.min(dt, HOP_MAX_HOLD - hopHoldTimer);
        coach.hopVy += HOP_HOLD_BOOST * useDt;
        hopHoldTimer += useDt;
      }
      coach.hopVy -= HOP_GRAVITY * dt;
      coach.hopZ += coach.hopVy * dt;
      if (coach.hopZ <= 0) {
        coach.hopZ = 0;
        coach.hopVy = 0;
        coach.onGround = true;
        hopHeld = false;
        hopHoldTimer = 0;
        if (btnHop) btnHop.classList.remove("active");
        burst(coach.x, getCoachY() + 38, "rgba(226,232,240,0.8)", 5);
      }
    }

    if (caughtFreeze > 0) {
      caughtFreeze -= dt;
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i]; pt.age += dt;
        if (pt.age >= pt.life) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      }
      if (caughtFreeze <= 0 && !caughtDone) showGameOver();
      return;
    }

    elapsed += dt;
    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
    if (coachBubbleTimer > 0) coachBubbleTimer = Math.max(0, coachBubbleTimer - dt);
    if (stumbleTimer > 0) stumbleTimer = Math.max(0, stumbleTimer - dt);
    if (mudTimer > 0) mudTimer = Math.max(0, mudTimer - dt);
    if (turboActive > 0) turboActive = Math.max(0, turboActive - dt);
    else turboEnergy = Math.min(1, turboEnergy + dt * 0.18);

    // Periodic motivating coaching advice while running!
    quoteTimer -= dt;
    if (quoteTimer <= 0 && !monster.active) {
      shoutCoaching();
      quoteTimer = 5.2 + Math.random() * 2.0;
    }

    const targetCoachRatio = monster.active ? 0.56 : 0.42;
    coachYRatio += (targetCoachRatio - coachYRatio) * Math.min(1, dt * 2.6);
    const cy = getCoachY();
    const zNow = curZone();
    const hwNow = getCourseHalfW(zNow);
    const offCourse = zNow.id !== "field" && Math.abs(coach.x - getCourseCenter(cy, zNow)) > hwNow + 10;

    const baseTarget = 195 + Math.min(125, distM * 0.062);
    let curSpeed = baseTarget;
    if (stumbleTimer > 0) curSpeed *= 0.45;
    else if (mudTimer > 0) curSpeed *= 0.56;
    else if (turboActive > 0) curSpeed *= 1.55;
    else if (offCourse) curSpeed *= 0.84;
    speedY += (curSpeed - speedY) * Math.min(1, dt * 7);

    const dy = speedY * dt;
    scrollY += dy;
    distM += dy * 0.195;
    stridePhase += dt * (stumbleTimer > 0 ? 3.5 : mudTimer > 0 ? 6.5 : turboActive > 0 ? 15 : offCourse ? 8.5 : 10);

    dustTimer -= dt;
    if (dustTimer <= 0 && stumbleTimer <= 0) {
      dustTimer = turboActive > 0 ? 0.07 : 0.16;
      const side = Math.sin(stridePhase) >= 0 ? -9 : 9;
      const puffCol = offCourse
        ? (curZone().id === "indoor" ? "rgba(217,179,115,0.62)" : "rgba(74,222,128,0.55)")
        : curZone().id === "indoor" ? "rgba(191,219,254,0.65)"
        : curZone().id === "track" ? "rgba(210,120,90,0.65)"
        : curZone().id === "xc" ? "rgba(180,145,105,0.65)"
        : "rgba(235,245,230,0.65)";
      particles.push({ x: coach.x + side, y: cy + 40, vx: (Math.random() - 0.5) * 22, vy: -34 - Math.random() * 18, r: 3.5 + Math.random() * 3, color: puffCol, life: 0.36, age: 0, noStroke: true });
    }

    const z = curZone();
    if (z.id !== lastZone) {
      lastZone = z.id;
      bannerKey = z.id;
      bannerTimer = BANNER_DURATION;
      if (z.id === "track") shoutCoaching("HIT THE TRACK — HOLD YOUR FORM!");
      else if (z.id === "indoor") shoutCoaching("INDOOR FIELDHOUSE — LEAN INTO THE BANK!");
      else shoutCoaching("INTO THE WOODS — FOLLOW THE CURVES!");
      if (window.Music && window.Music.setSkiStage) window.Music.setSkiStage(z.id);
      window.SFX.coin();
    }

    const steerMax = W < 480 ? 290 : 350;
    let desiredVx = 0;
    if (keys.left && !keys.right) desiredVx = -steerMax;
    else if (keys.right && !keys.left) desiredVx = steerMax;
    else if (coach.targetX !== null) {
      const diff = coach.targetX - coach.x;
      if (Math.abs(diff) > 4) desiredVx = Math.max(-steerMax, Math.min(steerMax, diff * 7.2));
    }
    if (stumbleTimer > 0) desiredVx *= 0.25;
    coach.vx += (desiredVx - coach.vx) * Math.min(1, dt * 13);
    coach.x = Math.max(36, Math.min(W - 36, coach.x + coach.vx * dt));
    coach.angle = Math.max(-1, Math.min(1, coach.vx / steerMax));

    if (monster.active && Math.random() < 0.28) {
      const footSide = Math.sin(monster.anim) >= 0 ? -15 : 15;
      const py = monster.y + 36;
      prints.push({ relX: monster.x + footSide - getCourseCenter(py, z), x: monster.x + footSide, y: py, r: 9.5 });
    }
    for (let i = prints.length - 1; i >= 0; i--) {
      prints[i].y -= dy;
      if (typeof prints[i].relX === "number") prints[i].x = getCourseCenter(prints[i].y, z) + prints[i].relX;
      if (prints[i].y < -30) prints.splice(i, 1);
    }

    spawnObsTimer -= dt;
    if (spawnObsTimer <= 0) {
      spawnObstacle();
      spawnObsTimer = Math.max(0.62, 1.32 - distM * 0.00014) + Math.random() * 0.42;
    }
    spawnRunTimer -= dt;
    if (spawnRunTimer <= 0) {
      spawnRunner();
      spawnRunTimer = 2.0 + Math.random() * 1.45;
    }
    spawnPowerupTimer -= dt;
    if (spawnPowerupTimer <= 0) {
      spawnPowerup();
      spawnPowerupTimer = 7.8 + Math.random() * 3.0;
    }

    if (!monster.active && distM >= SURPRISE_TRIGGER_M) {
      monster.active = true;
      monster.x = coach.x;
      monster.gap = 240;
      monster.alertTimer = 4.2;
      window.SFX.oops();
      if (window.Music && window.Music.setSkiStage) window.Music.setSkiStage("surprise");
      shoutCoaching("UH… RUN FASTER!! NEW PR RIGHT NOW!!");
    }

    if (monster.active) {
      if (monster.stumbleTimer > 0) monster.stumbleTimer = Math.max(0, monster.stumbleTimer - dt);
      if (monster.mudTimer > 0) monster.mudTimer = Math.max(0, monster.mudTimer - dt);
      if (monster.hitFlash > 0) monster.hitFlash = Math.max(0, monster.hitFlash - dt);
      const animRate = monster.stumbleTimer > 0 ? 4.2 : monster.mudTimer > 0 ? 6.5 : 10.5;
      monster.anim += dt * animRate;
      if (monster.alertTimer > 0) monster.alertTimer = Math.max(0, monster.alertTimer - dt);
      let gapDelta = -(14 + Math.min(26, (distM - SURPRISE_TRIGGER_M) * 0.025));
      if (stumbleTimer > 0) gapDelta -= 92;
      if (turboActive > 0) gapDelta += 48;
      // Obstacles push Bigfoot back & mud/water clearly slows his pursuit!
      if (monster.stumbleTimer > 0) gapDelta += 86;
      else if (monster.mudTimer > 0) gapDelta += 42;
      monster.gap = Math.max(0, Math.min(315, monster.gap + gapDelta * dt));
      const trackRate = monster.stumbleTimer > 0 ? 0.55 : monster.mudTimer > 0 ? 1.15 : (stumbleTimer > 0 ? 5.0 : 2.7);
      monster.x += (coach.x - monster.x) * Math.min(1, dt * trackRate);
      monster.x = Math.max(42, Math.min(W - 42, monster.x));
      monster.y = cy - monster.gap;

      if (monster.gap <= 26 && monster.stumbleTimer <= 0) {
        caughtFreeze = 0.95;
        shakeTime = 0.45;
        window.SFX.hit(); window.SFX.over();
        burst(coach.x, cy, "#fde68a", 16);
        burst(coach.x, cy, "#92400e", 14);
        addFloater(coach.x, cy - 52, "SURPRISE!!", "#ff3b30");
        return;
      }
    }

    // Cheer XC runners ahead for a coaching boost & small Whistle Sprint refill!
    for (let i = runners.length - 1; i >= 0; i--) {
      const rn = runners[i];
      rn.y -= (dy - rn.vy * dt);
      if (typeof rn.relX === "number") rn.x = getCourseCenter(rn.y, z) + rn.relX;
      if (rn.y < -90) { runners.splice(i, 1); continue; }
      if (!rn.cheered && Math.hypot(rn.x - coach.x, rn.y - cy) < 92) {
        rn.cheered = true;
        cheers += 1;
        turboEnergy = Math.min(1, turboEnergy + 0.14);
        window.SFX.coin();
        burst(rn.x, rn.y - 20, "#22c55e", 8);
        addFloater(rn.x, rn.y - 44, rn.cue, "#22c55e");
      }
    }

    // Mountain Dew can & PowerBar energy power-up pickups!
    for (let i = powerups.length - 1; i >= 0; i--) {
      const pu = powerups[i];
      pu.y -= dy;
      if (typeof pu.relX === "number") pu.x = getCourseCenter(pu.y, z) + pu.relX;
      pu.phase += dt * 4.5;
      if (pu.y < -80) { powerups.splice(i, 1); continue; }
      if (Math.hypot(pu.x - coach.x, pu.y - (cy + 10)) < 44) {
        window.SFX.gold();
        if (pu.kind === "dew") {
          turboEnergy = Math.min(1, turboEnergy + 0.45);
          turboActive = Math.max(turboActive, 1.35);
          mudTimer = 0;
          burst(pu.x, pu.y, "#84cc16", 12);
          burst(pu.x, pu.y, "#fef08a", 6);
          addFloater(coach.x, cy - 46, "DEW BOOST!", "#84cc16");
          shoutCoaching("DO THE DEW!! SPEED BOOST!");
        } else {
          turboEnergy = 1.0;
          mudTimer = 0;
          stumbleTimer = 0;
          burst(pu.x, pu.y, "#ffc629", 12);
          burst(pu.x, pu.y, "#dc2626", 6);
          addFloater(coach.x, cy - 46, "POWERBAR! 100%", "#ffc629");
          shoutCoaching("PEANUT BUTTER POWER — FULL TANK!");
        }
        powerups.splice(i, 1);
      }
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.y -= dy;
      if (o.kind === "javelin" && !o.landed) {
        o.flightT = Math.min(1, o.flightT + dt / o.flightDur);
        if (o.flightT >= 1) {
          o.landed = true;
          burst(o.x, o.y + 4, "#d97706", 6);
          burst(o.x, o.y + 4, "#fef3c7", 4);
        }
      } else if (o.kind === "flyer" && !o.landed) {
        o.flightT = Math.min(1, o.flightT + dt / o.flightDur);
        o.spin = (o.spin || 0) + dt * 16;
        if (o.flightT >= 1) {
          o.landed = true;
          burst(o.x, o.y + 4, "#ffffff", 5);
        }
      } else if (o.kind === "soccer") {
        o.spin = (o.spin || 0) + (o.vx / 14) * dt;
        const limit = Math.max(24, getCourseHalfW(z) - 20);
        if (typeof o.relX === "number") {
          o.relX += o.vx * dt;
          if (o.relX < -limit) { o.relX = -limit; o.vx = Math.abs(o.vx); }
          else if (o.relX > limit) { o.relX = limit; o.vx = -Math.abs(o.vx); }
          o.x = getCourseCenter(o.y, z) + o.relX;
        } else {
          o.x += o.vx * dt;
          if (o.x < 40) { o.x = 40; o.vx = Math.abs(o.vx); }
          else if (o.x > W - 40) { o.x = W - 40; o.vx = -Math.abs(o.vx); }
        }
      } else if (o.kind === "cart") {
        const limit = Math.max(30, getCourseHalfW(z) - 32);
        if (typeof o.relX === "number") {
          o.relX += o.vx * dt;
          if (o.relX < -limit) { o.relX = -limit; o.vx = 0; }
          else if (o.relX > limit) { o.relX = limit; o.vx = 0; }
          const cxNow = getCourseCenter(o.y, z);
          o.x = cxNow + o.relX;
          o.trailStartX = cxNow + (o.trailRelStartX ?? (o.relX - o.dir * 18));
        } else {
          o.x += o.vx * dt;
          if (o.x < 56) { o.x = 56; o.vx = 0; }
          else if (o.x > W - 56) { o.x = W - 56; o.vx = 0; }
        }
      } else if (o.kind === "critter") {
        o.phase += dt * 11;
        o.x += o.vx * dt;
        if (o.x < -70 || o.x > W + 70) { obstacles.splice(i, 1); continue; }
      } else if (typeof o.relX === "number") {
        o.x = getCourseCenter(o.y, z) + o.relX;
      }
      if (o.y < -120) { obstacles.splice(i, 1); continue; }
      checkBigfootObstacle(o);

      const hoppingLow = coach.hopZ > 16;

      // Mud puddle slowdown (non-stumble; hop cleanly over it!)
      if (o.kind === "mud") {
        if (!hoppingLow && !o.splashed && Math.abs(o.x - coach.x) < o.rx - 4 && Math.abs(o.y - (cy + 20)) < o.ry) {
          o.splashed = true;
          mudTimer = 0.55;
          window.SFX.hit();
          burst(coach.x, cy + 28, "#785a3c", 8);
          burst(coach.x, cy + 28, "#38bdf8", 5);
          addFloater(coach.x, cy - 40, "SPLOSH!", "#38bdf8");
        } else if (hoppingLow && !o.hopCleared && Math.abs(o.x - coach.x) < o.rx && Math.abs(o.y - (cy + 20)) < o.ry) {
          o.hopCleared = true;
          addFloater(coach.x, cy - 52 - coach.hopZ * 0.5, "CLEARED!", "#4ade80");
        }
        continue;
      }

      // Stepping-stone creek w/ wooden footbridge (stay on bridge or hop across!)
      if (o.kind === "bridge") {
        if (Math.abs(o.y - (cy + 18)) < o.h * 0.42) {
          const onBridge = Math.abs(coach.x - o.x) <= o.w * 0.5 + 8;
          if ((onBridge || hoppingLow) && !o.crossed) {
            o.crossed = true;
            window.SFX.coin();
            addFloater(coach.x, cy - 40 - coach.hopZ * 0.4, hoppingLow && !onBridge ? "HOPPED IT!" : "CLEAN CROSS!", "#22c55e");
          } else if (!onBridge && !hoppingLow && !o.splashed) {
            o.splashed = true;
            mudTimer = 0.55;
            window.SFX.hit();
            burst(coach.x, cy + 28, "#38bdf8", 12);
            burst(coach.x, cy + 28, "#e0f2fe", 6);
            addFloater(coach.x, cy - 40, "SPLASH!", "#0ea5e9");
          }
        }
        continue;
      }

      // Fresh wet white stripe behind yard-line painting cart causes brief slip slowdown!
      if (o.kind === "cart" && !o.paintedSlowed && !hoppingLow) {
        const minX = Math.min(o.trailStartX, o.x - o.dir * 16);
        const maxX = Math.max(o.trailStartX, o.x - o.dir * 16);
        if (maxX - minX > 12 && coach.x > minX && coach.x < maxX && Math.abs(o.y - (cy + 20)) < 11) {
          o.paintedSlowed = true;
          mudTimer = 0.45;
          window.SFX.hit();
          burst(coach.x, cy + 28, "#ffffff", 10);
          addFloater(coach.x, cy - 40, "WET PAINT!", "#f8fafc");
        }
      }

      if (stumbleTimer <= 0) {
        if (o.kind === "javelin") {
          // Only hazardous once it is descending near the landing spot or planted in the track!
          if (o.flightT >= 0.72 && Math.abs(o.x - coach.x) < 26 && Math.abs(o.y - (cy + 16)) < 18) {
            stumbleTimer = 0.65;
            shakeTime = 0.22;
            turboActive = 0;
            window.SFX.hit();
            burst(o.x, o.y, "#ef4444", 10);
            addFloater(coach.x, cy - 42, "JAVELIN!", "#ef4444");
            obstacles.splice(i, 1);
          }
          continue;
        }
        if (o.kind === "flyer") {
          if (o.flightT >= 0.68 && Math.abs(o.x - coach.x) < 26 && Math.abs(o.y - (cy + 16)) < 18) {
            stumbleTimer = 0.58;
            shakeTime = 0.2;
            turboActive = 0;
            window.SFX.hit();
            burst(o.x, o.y, o.variant === "frisbee" ? "#facc15" : "#92400e", 10);
            addFloater(coach.x, cy - 42, o.variant === "frisbee" ? "FRISBEE!" : "HEADS UP!", "#facc15");
            obstacles.splice(i, 1);
          }
          continue;
        }
        const hoppable = o.kind === "hurdle" || o.kind === "roots" || o.kind === "hay" || o.kind === "cone"
          || o.kind === "soccer" || o.kind === "blocks" || o.kind === "duffel" || o.kind === "flags"
          || o.kind === "water" || o.kind === "critter";
        const hitW = o.kind === "hurdle" ? (o.waterPit ? 32 : 28)
          : o.kind === "flags" ? o.w * 0.48
          : o.kind === "roots" ? 32
          : o.kind === "hay" ? 30
          : o.kind === "water" ? 28
          : o.kind === "bench" ? 44
          : o.kind === "cart" ? 26
          : o.kind === "soccer" ? 20
          : o.kind === "mat" ? 36
          : o.kind === "blocks" ? 24
          : o.kind === "duffel" ? 26
          : o.kind === "tripod" ? 22
          : o.r + 12;
        const hitPit = o.waterPit && Math.abs(o.x - coach.x) < 34 && (cy + 16) > o.y + 10 && (cy + 16) < o.y + 56;
        const hitMain = Math.abs(o.x - coach.x) < hitW && Math.abs(o.y - (cy + 16)) < (o.kind === "flags" ? 14 : o.kind === "mat" ? 22 : 18);
        if ((hitMain || hitPit) && hoppable && hoppingLow) {
          if (!o.hopCleared) {
            o.hopCleared = true;
            window.SFX.coin();
            addFloater(coach.x, cy - 52 - coach.hopZ * 0.5, o.kind === "hurdle" ? "CLEAN HURDLE!" : "HOP!", "#4ade80");
          }
          continue;
        }
        if (hitMain || hitPit) {
          stumbleTimer = 0.65;
          shakeTime = 0.2;
          turboActive = 0;
          window.SFX.hit();
          if (hitPit && !hitMain) {
            burst(coach.x, cy + 20, "#38bdf8", 12);
            burst(coach.x, cy + 20, "#e0f2fe", 6);
            addFloater(coach.x, cy - 42, "SPLASH!", "#0ea5e9");
          } else if (o.kind === "soccer") {
            burst(o.x, o.y, "#ffffff", 8);
            burst(o.x, o.y, "#14121d", 5);
            addFloater(coach.x, cy - 42, "SOCCER BALL!", "#f8fafc");
          } else if (o.kind === "bench") {
            burst(o.x, o.y, "#f97316", 8);
            burst(o.x, o.y, "#cbd5e1", 6);
            addFloater(coach.x, cy - 42, "TEAM BENCH!", "#f97316");
          } else if (o.kind === "cart") {
            burst(o.x, o.y, "#ffffff", 12);
            burst(o.x, o.y, "#dc2626", 5);
            addFloater(coach.x, cy - 42, "PAINT CART!", "#f8fafc");
          } else if (o.kind === "blocks") {
            burst(o.x, o.y, "#fb923c", 8);
            burst(o.x, o.y, "#e2e8f0", 6);
            addFloater(coach.x, cy - 42, "BLOCKS!", "#fb923c");
          } else if (o.kind === "mat") {
            burst(o.x, o.y, "#ef4444", 10);
            burst(o.x, o.y, "#ffffff", 6);
            addFloater(coach.x, cy - 42, "BOING!", "#fca5a5");
          } else if (o.kind === "duffel") {
            burst(o.x, o.y, "#1e3a8a", 8);
            burst(o.x, o.y, "#facc15", 6);
            addFloater(coach.x, cy - 42, "GEAR BAG!", "#facc15");
          } else if (o.kind === "tripod") {
            burst(o.x, o.y, "#facc15", 8);
            burst(o.x, o.y, "#1e293b", 5);
            addFloater(coach.x, cy - 42, "TIMER!", "#facc15");
          } else if (o.kind === "roots") {
            burst(o.x, o.y, "#78350f", 10);
            addFloater(coach.x, cy - 42, "TRIP!", "#f59e0b");
          } else if (o.kind === "hay") {
            burst(o.x, o.y, "#eab308", 12);
            addFloater(coach.x, cy - 42, "HAY BALE!", "#eab308");
          } else if (o.kind === "flags") {
            burst(o.x, o.y, "#ef4444", 10);
            addFloater(coach.x, cy - 42, "OFF COURSE!", "#ef4444");
          } else if (o.kind === "critter") {
            burst(o.x, o.y, "#d97706", 10);
            addFloater(coach.x, cy - 42, "WHOA!", "#f97316");
          } else if (o.kind === "water") {
            burst(o.x, o.y, "#38bdf8", 12);
            burst(o.x, o.y, "#ffffff", 6);
            addFloater(coach.x, cy - 42, "SPLASH!", "#0ea5e9");
          } else {
            burst(o.x, o.y, o.kind === "pine" ? "#166534" : "#ff5c35", 10);
            addFloater(coach.x, cy - 42, "STUMBLE!", "#ef4444");
          }
          obstacles.splice(i, 1);
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i]; pt.age += dt;
      if (pt.age >= pt.life) { particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i]; f.age += dt;
      if (f.age >= f.life) { floaters.splice(i, 1); continue; }
      f.y -= 44 * dt;
    }
    updateHUD();
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // Draws an articulated running leg (hip -> swinging thigh -> bending knee -> calf -> sock -> shoe!)
  function drawLeg(hipX, hipY, phase, opts) {
    const swing = Math.sin(phase);
    const lift = Math.max(0, Math.cos(phase));
    const thighLen = opts.thighLen;
    const shinLen = opts.shinLen;

    // Knee pushes forward/up during forward swing, trails back on push-off
    const kneeX = hipX + swing * opts.strideX * 0.45;
    const kneeY = hipY + thighLen - lift * opts.liftY * 0.55;
    const footX = hipX + swing * opts.strideX;
    const footY = hipY + thighLen + shinLen - lift * opts.liftY;

    // Slightly darken the back leg for depth!
    const isBack = Math.cos(phase) < 0;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Outline stroke
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = opts.thickness + 3.5;
    ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();

    // Leg fill
    ctx.strokeStyle = isBack ? opts.legColDark : opts.legCol;
    ctx.lineWidth = opts.thickness;
    ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();

    // Sock
    if (opts.sockCol) {
      const sockStartX = kneeX + (footX - kneeX) * 0.62;
      const sockStartY = kneeY + (footY - kneeY) * 0.62;
      ctx.strokeStyle = opts.sockCol;
      ctx.lineWidth = opts.thickness - 1;
      ctx.beginPath(); ctx.moveTo(sockStartX, sockStartY); ctx.lineTo(footX, footY); ctx.stroke();
    }

    // Shoe / Foot
    ctx.translate(footX, footY);
    ctx.rotate(swing * 0.25);
    if (opts.barefoot) {
      // Bigfoot oversized muddy bare foot with 4 toes!
      ctx.fillStyle = isBack ? "#c29268" : "#d9a97c";
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 3, 11, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (const tx of [-7, -2.5, 2.5, 7]) {
        ctx.beginPath(); ctx.arc(tx, 14, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = "rgba(92,58,33,0.45)";
      ctx.beginPath(); ctx.ellipse(0, 4, 6, 7, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = isBack ? opts.shoeColDark : opts.shoeCol;
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(1, 3, opts.shoeW, opts.shoeH, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // White midsole edge
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(-opts.shoeW + 2, opts.shoeH - 2, (opts.shoeW - 2) * 2, 2.5);
      // ASICS tiger stripes hint!
      if (opts.stripeCol) {
        ctx.strokeStyle = opts.stripeCol; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 3); ctx.moveTo(-4, 3); ctx.lineTo(4, 0); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function traceRibbon(hw, stepY = 14) {
    ctx.beginPath();
    for (let y = -stepY; y <= H + stepY; y += stepY) {
      const cx = getCourseCenter(y);
      if (y === -stepY) ctx.moveTo(cx - hw, y);
      else ctx.lineTo(cx - hw, y);
    }
    for (let y = H + stepY; y >= -stepY; y -= stepY) {
      const cx = getCourseCenter(y);
      ctx.lineTo(cx + hw, y);
    }
    ctx.closePath();
  }

  function strokeCurveLine(offsetFromCenter, stepY = 14) {
    ctx.beginPath();
    for (let y = -stepY; y <= H + stepY; y += stepY) {
      const x = getCourseCenter(y) + offsetFromCenter;
      if (y === -stepY) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function drawTurnChevrons(hw, z) {
    // Draw bright yellow/black roadside chevron markers along sharp curves ahead!
    const step = 132;
    const startWorld = Math.floor(scrollY / step) * step;
    for (let wy = startWorld; wy < scrollY + H + step; wy += step) {
      const y = wy - scrollY;
      if (y < -20 || y > H + 20) continue;
      const slope = getCourseCurveAt(wy + 38, z) - getCourseCurveAt(wy - 38, z);
      const minSlope = z.id === "xc" ? 8 : 6;
      if (Math.abs(slope) < minSlope) continue;
      // Outside of the turn points in the direction the road bends!
      const side = slope > 0 ? -1 : 1;
      const cx = getCourseCenter(y, z);
      const signX = cx + side * (hw + 22);
      if (signX < 12 || signX > W - 12) continue;
      ctx.save();
      ctx.translate(signX, y);
      ctx.fillStyle = "#facc15";
      ctx.strokeStyle = "#14121d";
      ctx.lineWidth = 1.6;
      rr(-8, -9, 16, 18, 3); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#14121d";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      const dir = slope > 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(-dir * 3, -4);
      ctx.lineTo(dir * 3, 0);
      ctx.lineTo(-dir * 3, 4);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSpectators(hw, z, nowSec) {
    // Non-colliding cheering parents & fans standing on the outer grass shoulders!
    const step = z.id === "xc" ? 136 : 156;
    const startWorld = Math.floor(scrollY / step) * step;
    const jackets = ["#ef4444", "#2563eb", "#eab308", "#a855f7", "#0d9488", "#f97316", "#ec4899"];
    const skins = ["#f1c27d", "#e0ac69", "#c68642", "#ffdbac", "#8d5524"];
    const signs = ["GO!", "RUN!", "PR!", "WOOT!"];
    for (let wy = startWorld; wy < scrollY + H + step; wy += step) {
      const idx = Math.abs(Math.round(wy / step));
      const y = wy - scrollY;
      if (y < -24 || y > H + 24) continue;
      const cx = getCourseCenter(y, z);
      const side = idx % 2 === 0 ? -1 : 1;
      const space = side === -1 ? (cx - hw) : (W - (cx + hw));
      if (space < 42) continue; // Keep narrow phone shoulders crisp & uncluttered!
      const sx = side === -1
        ? cx - hw - Math.min(space * 0.56, 48 + (idx % 3) * 14)
        : cx + hw + Math.min(space * 0.56, 48 + (idx % 3) * 14);
      if (sx < 22 || sx > W - 22) continue;

      const cheer = Math.sin(nowSec * 7 + idx * 1.9);
      const hop = Math.abs(cheer) * 2.2;
      ctx.save();
      ctx.translate(sx, y - hop);
      // Soft ground shadow
      ctx.fillStyle = "rgba(20,18,29,0.22)";
      ctx.beginPath(); ctx.ellipse(0, 12 + hop, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      // Torso jacket
      ctx.fillStyle = jackets[idx % jackets.length];
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.6;
      rr(-7, -6, 14, 15, 4); ctx.fill(); ctx.stroke();
      // Waving cheering arms!
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 3; ctx.lineCap = "round";
      const armLift = cheer > 0 ? -11 : -6;
      ctx.beginPath();
      ctx.moveTo(-6, -3); ctx.lineTo(-12, armLift);
      ctx.moveTo(6, -3); ctx.lineTo(12, armLift - 2);
      ctx.stroke();
      // Head + baseball cap
      ctx.fillStyle = skins[idx % skins.length];
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, -11, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = idx % 3 === 0 ? "#1e293b" : jackets[(idx + 2) % jackets.length];
      ctx.beginPath(); ctx.arc(0, -13, 5.2, Math.PI, 0); ctx.fill();
      // Occasional mini cardboard cheering sign ("GO!", "RUN!", "PR!", "WOOT!")
      if (idx % 2 === 0 && space >= 58) {
        const signX = side === -1 ? -14 : 14;
        ctx.fillStyle = "#fffdf7"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.4;
        rr(signX - 14, -28, 28, 12, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#dc2626"; ctx.font = "900 5.8px 'DM Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(signs[(idx >> 1) % signs.length], signX, -21.8);
      }
      ctx.restore();
    }
  }

  function drawCourse(z) {
    const hw = getCourseHalfW(z);
    if (z.id === "field") {
      ctx.fillStyle = "#52b75b"; ctx.fillRect(0, 0, W, H);
      const stripeH = 74;
      const off = -(scrollY % (stripeH * 2));
      ctx.fillStyle = "#48a650";
      for (let y = off; y < H + stripeH * 2; y += stripeH * 2) ctx.fillRect(0, y, W, stripeH);
      // Curved white field sidelines & yard lines spanning sideline-to-sideline
      const yOff = -(scrollY % 148);
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      for (let y = yOff; y < H + 148; y += 148) {
        const cx = getCourseCenter(y, z);
        ctx.fillRect(cx - hw, y, hw * 2, 3);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.82)";
      ctx.lineWidth = 4;
      strokeCurveLine(-hw);
      strokeCurveLine(hw);
    } else if (z.id === "track") {
      ctx.fillStyle = "#48a650"; ctx.fillRect(0, 0, W, H);
      // Subtle mowed infield stripe sheen
      const stripeH = 78;
      const off = -(scrollY % (stripeH * 2));
      ctx.fillStyle = "#429b4a";
      for (let y = off; y < H + stripeH * 2; y += stripeH * 2) ctx.fillRect(0, y, W, stripeH);
      // Winding terracotta red-clay track ribbon
      ctx.fillStyle = "#9c3f26";
      traceRibbon(hw + 4); ctx.fill();
      ctx.fillStyle = "#c85a3b";
      traceRibbon(hw); ctx.fill();
      // 6 smooth curved white lane dividers
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6;
      for (let i = 0; i <= 5; i++) {
        const laneOff = -hw + (hw * 2 / 5) * i;
        strokeCurveLine(laneOff);
      }
      // Curved yard/lap hash ticks along inside & outside edges
      const tOff = -(scrollY % 96);
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      for (let y = tOff; y < H + 96; y += 96) {
        const cx = getCourseCenter(y, z);
        ctx.fillRect(cx - hw, y, 12, 3);
        ctx.fillRect(cx + hw - 12, y, 12, 3);
      }
      drawTurnChevrons(hw, z);
    } else if (z.id === "indoor") {
      // Polished maple gymnasium / fieldhouse hardwood infield & shoulders
      ctx.fillStyle = "#cfa068"; ctx.fillRect(0, 0, W, H);
      const plankW = 34;
      for (let x = 0; x < W; x += plankW) {
        ctx.fillStyle = ((x / plankW) % 2 === 0) ? "#d5a76e" : "#c6965d";
        ctx.fillRect(x, 0, plankW, H);
      }
      const seamOff = -(scrollY % 64);
      ctx.fillStyle = "rgba(120,76,34,0.16)";
      for (let y = seamOff; y < H + 64; y += 64) ctx.fillRect(0, y, W, 1.5);
      // Soft navy padded arena border mats hugging outside the banked oval
      ctx.fillStyle = "#0f172a";
      traceRibbon(hw + 14); ctx.fill();
      ctx.fillStyle = "#1e3a5f";
      traceRibbon(hw + 9); ctx.fill();
      // Signature banked Royal Blue Mondo indoor track surface!
      ctx.fillStyle = "#172554";
      traceRibbon(hw + 4); ctx.fill();
      ctx.fillStyle = "#2563eb";
      traceRibbon(hw); ctx.fill();
      // Gleaming sky-blue banked sheen along outer lane highlight
      ctx.strokeStyle = "rgba(125,211,252,0.34)";
      ctx.lineWidth = Math.max(18, hw * 0.24);
      strokeCurveLine(hw * 0.72);
      strokeCurveLine(-hw * 0.72);
      // 6 crisp white painted lanes + bright amber break-line dashes
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.lineWidth = 2.4;
      for (let i = 0; i <= 5; i++) {
        const laneOff = -hw + (hw * 2 / 5) * i;
        strokeCurveLine(laneOff);
      }
      // Subtle yellow-gold exchange zone/break-line ticks every 110px
      const bOff = -(scrollY % 110);
      ctx.fillStyle = "#facc15";
      for (let y = bOff; y < H + 110; y += 110) {
        const cx = getCourseCenter(y, z);
        ctx.fillRect(cx - hw + 3, y, 16, 3.2);
        ctx.fillRect(cx + hw - 19, y, 16, 3.2);
        // Subtle dashed white lane-pad dividers along the outer navy wall mat
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.fillRect(cx - hw - 9, y + 40, 4, 10);
        ctx.fillRect(cx + hw + 5, y + 40, 4, 10);
        ctx.fillStyle = "#facc15";
      }
      // Overhead arched steel fieldhouse ceiling rafters & fluorescent light pools gliding smoothly!
      const beamStep = 190;
      const beamOff = -((scrollY * 1.18) % beamStep);
      ctx.save();
      for (let y = beamOff; y < H + beamStep; y += beamStep) {
        ctx.fillStyle = "rgba(15,23,42,0.08)";
        ctx.fillRect(0, y, W, 16);
        ctx.fillStyle = "rgba(254,249,195,0.10)";
        ctx.fillRect(0, y + 24, W, 38);
      }
      ctx.restore();
      drawTurnChevrons(hw, z);
    } else {
      ctx.fillStyle = "#3f8d4e"; ctx.fillRect(0, 0, W, H);
      // Subtle decorative woodland grass/shrub tufts well OUTSIDE the winding dirt trail
      const bushStep = 104;
      const firstBush = Math.floor(scrollY / bushStep) * bushStep;
      for (let wy = firstBush; wy < scrollY + H + bushStep; wy += bushStep) {
        const y = wy - scrollY;
        const cx = getCourseCenter(y, z);
        const seed = Math.abs(Math.sin(wy * 0.0137));
        const leftSpace = cx - hw;
        if (leftSpace > 24) {
          ctx.fillStyle = seed > 0.5 ? "#2f743d" : "#286634";
          ctx.beginPath(); ctx.arc(leftSpace * (0.35 + seed * 0.2), y, 10 + seed * 7, 0, Math.PI * 2); ctx.fill();
        }
        const rightEdge = cx + hw;
        const rightSpace = W - rightEdge;
        if (rightSpace > 24) {
          ctx.fillStyle = seed > 0.45 ? "#2d703a" : "#266031";
          ctx.beginPath(); ctx.arc(rightEdge + rightSpace * (0.45 + (1 - seed) * 0.2), y + 18, 9 + (1 - seed) * 7, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Winding earthy brown border + sandy-tan dirt trail ribbon!
      ctx.fillStyle = "#9c744c";
      traceRibbon(hw + 5); ctx.fill();
      ctx.fillStyle = "#c99f72";
      traceRibbon(hw); ctx.fill();
      // Subtle worn center racing line groove
      ctx.strokeStyle = "rgba(156,116,76,0.28)";
      ctx.lineWidth = 10;
      strokeCurveLine(0);
      // Alternating red (left) & white (right) XC course pennant flags hugging the curving trail!
      const pOff = -(scrollY % 116);
      for (let y = pOff; y < H + 116; y += 116) {
        const cx = getCourseCenter(y, z);
        const lx = cx - hw - 3;
        const rx = cx + hw + 3;
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.moveTo(lx, y); ctx.lineTo(lx - 16, y + 8); ctx.lineTo(lx, y + 16); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.moveTo(rx, y); ctx.lineTo(rx + 16, y + 8); ctx.lineTo(rx, y + 16); ctx.fill();
      }
      drawTurnChevrons(hw, z);
    }

    // Sideline spectators intentionally removed for cleaner, distraction-free courses!

    const first = Math.floor(distM / 250) * 250;
    ctx.save(); ctx.font = "800 10.5px 'DM Sans', sans-serif"; ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let m = first; m <= first + 500; m += 250) {
      if (m <= 0) continue;
      const my = getCoachY() + (m - distM) / 0.195;
      if (my > 12 && my < H - 12) ctx.fillText(m === SURPRISE_TRIGGER_M ? "???" : `${m}m`, 8, my);
    }
    ctx.restore();

    ctx.fillStyle = "rgba(62, 39, 24, 0.44)";
    for (const pr of prints) {
      ctx.beginPath(); ctx.ellipse(pr.x, pr.y, pr.r * 0.78, pr.r * 1.3, 0, 0, Math.PI * 2); ctx.fill();
    }

    if (turboActive > 0) {
      ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 2.5;
      for (let i = 0; i < 7; i++) {
        const lx = ((i * 97 + scrollY * 0.2) % W);
        const ly = ((i * 131 - scrollY * 1.3) % H + H) % H;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + 38); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPowerup(pu, nowSec) {
    const bob = Math.sin(pu.phase || nowSec * 4) * 3.5;
    ctx.save();
    ctx.translate(pu.x, pu.y + bob);
    // Bright unmistakable glowing GREEN pickup halo (clearly collectible power-up!)
    const pulse = 1 + Math.sin(nowSec * 7.5 + pu.x * 0.05) * 0.09;
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.shadowColor = "#22c55e"; ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(34, 197, 94, 0.30)";
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(187, 247, 208, 0.72)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(0, 0, 37, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    if (pu.kind === "dew") {
      // Classic Mountain Dew can (green/white/yellow diagonal rays, pine base, red DEW & green MOUNTAIN!)
      ctx.save();
      ctx.fillStyle = "#16a34a"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      rr(-15, -22, 30, 44, 4); ctx.fill(); ctx.stroke();
      // Diagonal sunburst rays across top half
      ctx.save();
      rr(-14, -21, 28, 42, 3); ctx.clip();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(-14, -21); ctx.lineTo(-3, -21); ctx.lineTo(-11, 5); ctx.lineTo(-14, 5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4, -21); ctx.lineTo(15, -21); ctx.lineTo(15, 6); ctx.lineTo(-1, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#facc15";
      ctx.beginPath(); ctx.moveTo(-5, -21); ctx.lineTo(3, -21); ctx.lineTo(-2, 5); ctx.lineTo(-8, 5); ctx.closePath(); ctx.fill();
      // Tiny dark pine forest silhouette along bottom of can
      ctx.fillStyle = "#14532d";
      ctx.beginPath();
      ctx.moveTo(-15, 21);
      for (let tx = -14; tx <= 14; tx += 4) { ctx.lineTo(tx, 10 + ((tx * 7) % 4)); ctx.lineTo(tx + 2, 16); }
      ctx.lineTo(15, 21); ctx.closePath(); ctx.fill();
      // Slanted yellow-outlined logo banner
      ctx.rotate(-0.14);
      ctx.fillStyle = "#facc15"; rr(-13.5, -9, 27, 17, 2); ctx.fill();
      ctx.fillStyle = "#15803d"; ctx.font = "900 4.4px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("MOUNTAIN", 0, -2.5);
      ctx.fillStyle = "#dc2626"; ctx.font = "900 9.6px 'DM Sans', sans-serif";
      ctx.fillText("DEW", 0, 6.2);
      ctx.restore();
      // Silver aluminum rims top & bottom
      ctx.fillStyle = "#e2e8f0"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.4;
      rr(-14, -23, 28, 4.5, 2); ctx.fill(); ctx.stroke();
      rr(-14, 18.5, 28, 4.5, 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else {
      // Classic PowerBar Peanut Butter wrapper (gold foil, red bottom, slanted yellow banner w/ red PowerBar, PB swirl!)
      ctx.save();
      ctx.rotate(-0.14);
      // Crimped zig-zag metallic foil ends
      ctx.fillStyle = "#ca8a04"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.8;
      rr(-26, -12, 52, 24, 2); ctx.fill(); ctx.stroke();
      // Metallic gold top sheen
      const gg = ctx.createLinearGradient(-22, -11, 22, 6);
      gg.addColorStop(0, "#fef08a"); gg.addColorStop(0.5, "#d4af37"); gg.addColorStop(1, "#a16207");
      ctx.fillStyle = gg; ctx.fillRect(-21, -10.5, 42, 14);
      // Bold crimson red bottom stripe
      ctx.fillStyle = "#dc2626"; ctx.fillRect(-21, 3.5, 42, 7.5);
      // Creamy peanut butter swirl + peanut on right side
      ctx.fillStyle = "#d99b52"; ctx.strokeStyle = "#78350f"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.ellipse(14.5, 0.5, 6.2, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath(); ctx.ellipse(11, 4.2, 3, 1.8, -0.3, 0, Math.PI * 2); ctx.fill();
      // Slanted yellow PowerBar banner
      ctx.save();
      ctx.fillStyle = "#facc15";
      ctx.beginPath(); ctx.moveTo(-20, -2.5); ctx.lineTo(8, -8.5); ctx.lineTo(9, 2); ctx.lineTo(-19, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#dc2626"; ctx.font = "italic 900 5.9px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.translate(-5.2, 1.4); ctx.rotate(-0.2);
      ctx.fillText("PowerBar", 0, 0);
      ctx.restore();
      // Crimp lines left & right
      ctx.strokeStyle = "#713f12"; ctx.lineWidth = 1.2;
      for (let cy2 = -9; cy2 <= 9; cy2 += 4.5) {
        ctx.beginPath(); ctx.moveTo(-25, cy2); ctx.lineTo(-22, cy2); ctx.moveTo(22, cy2); ctx.lineTo(25, cy2); ctx.stroke();
      }
      ctx.restore();
    }

    // Crisp bright green floating power-up badge
    ctx.fillStyle = "#16a34a"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.8;
    rr(-30, -45, 60, 15, 7.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 7.4px 'DM Sans', sans-serif"; ctx.textAlign = "center";
    ctx.fillText(pu.kind === "dew" ? "⚡ DEW BOOST" : "⚡ POWERUP", 0, -35.2);
    ctx.restore();
  }

  function drawCartStripe(o) {
    const startX = o.trailStartX;
    const endX = o.x - (o.dir || 1) * 18;
    const left = Math.min(startX, endX);
    const width = Math.max(0, Math.abs(endX - startX));
    if (width < 4) return;
    ctx.save();
    // Subtle dark grass rim + bright wet gleaming white paint line!
    ctx.fillStyle = "rgba(20,18,29,0.22)";
    ctx.fillRect(left, o.y + 4, width, 11);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(left, o.y + 5, width, 8);
    ctx.fillStyle = "rgba(186,230,253,0.75)";
    ctx.fillRect(left, o.y + 6, width, 2.5);
    if (width >= 58) {
      ctx.fillStyle = "#0f172a";
      ctx.font = "900 5.5px 'DM Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("WET PAINT", left + width / 2, o.y + 9.2);
    }
    ctx.restore();
  }

  function drawObstacle(o, nowSec) {
    if (o.kind === "soccer") {
      // Rolling classic black-and-white soccer ball drifting across the grass!
      const dir = o.vx >= 0 ? 1 : -1;
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.fillStyle = "rgba(239,68,68,0.18)"; ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 1.8; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.ellipse(0, 12, 20, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      // Subtle motion lines trailing behind ball
      ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 2; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-dir * 18, -4); ctx.lineTo(-dir * 30, -4);
      ctx.moveTo(-dir * 20, 3); ctx.lineTo(-dir * 34, 3);
      ctx.stroke();
      // Rotating ball
      ctx.rotate(o.spin || nowSec * 5 * dir);
      ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Classic black pentagon patches
      ctx.fillStyle = "#14121d";
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = k * ((Math.PI * 2) / 5) - Math.PI / 2;
        const px = Math.cos(a) * 5.2, py = Math.sin(a) * 5.2;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      for (let k = 0; k < 5; k++) {
        const a = k * ((Math.PI * 2) / 5) - Math.PI / 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 12.2, Math.sin(a) * 12.2, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (o.kind === "bench") {
      // Classic aluminum sideline team bench + bright orange Gatorade water cooler!
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.fillStyle = "rgba(239,68,68,0.18)"; ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      rr(-44, -2, 88, 22, 10); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      const flip = o.side === 1 ? -1 : 1;
      ctx.scale(flip, 1);
      // Steel bench legs
      ctx.fillStyle = "#334155"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.6;
      ctx.fillRect(-34, -4, 5, 18); ctx.strokeRect(-34, -4, 5, 18);
      ctx.fillRect(6, -4, 5, 18); ctx.strokeRect(6, -4, 5, 18);
      // Aluminum slat seat & subtle shine
      ctx.fillStyle = "#cbd5e1"; rr(-39, -12, 56, 10, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f1f5f9"; ctx.fillRect(-36, -10.5, 50, 3);
      // Orange water cooler jug sitting beside the bench
      ctx.fillStyle = "#f97316"; rr(21, -24, 21, 28, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff"; rr(19, -28, 25, 6, 2); ctx.fill(); ctx.stroke();
      // Little spigot & stacked white paper cups
      ctx.fillStyle = "#1e293b"; ctx.fillRect(19, -4, 4, 3);
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.moveTo(28, -28); ctx.lineTo(35, -28); ctx.lineTo(34, -36); ctx.lineTo(29, -36); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Label pill
      ctx.scale(flip, 1);
      ctx.fillStyle = "#14121d"; rr(-26, -42, 52, 12, 6); ctx.fill();
      ctx.fillStyle = "#cbd5e1"; ctx.font = "900 6.5px 'DM Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("SIDELINE", 0, -35.8);
      ctx.restore();
      return;
    }

    if (o.kind === "cart") {
      // Yard-line painting cart (stripe itself is drawn flat under Coach Steve via drawCartStripe!)
      const d = o.dir || 1;
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.fillStyle = "rgba(239,68,68,0.18)"; ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.ellipse(0, 10, 26, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      ctx.scale(d, 1);
      // Black rubber cart wheels
      ctx.fillStyle = "#1f2937"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(-11, 8, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(10, 8, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath(); ctx.arc(-11, 8, 2.5, 0, Math.PI * 2); ctx.arc(10, 8, 2.5, 0, Math.PI * 2); ctx.fill();
      // Red metal frame + pressurized white paint tank!
      ctx.fillStyle = "#dc2626"; rr(-16, -6, 30, 10, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f8fafc"; rr(-10, -24, 18, 20, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#0284c7"; ctx.fillRect(-9, -17, 16, 4.5);
      // Angled push handlebar
      ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-13, -6); ctx.lineTo(-24, -26); ctx.lineTo(-18, -28); ctx.stroke();
      // Front spray nozzle puff
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath(); ctx.arc(-17, 8, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.scale(d, 1);
      ctx.fillStyle = "#14121d"; rr(-26, -42, 52, 13, 6); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.font = "900 6.5px 'DM Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("PAINT CART", 0, -35.2);
      ctx.restore();
      return;
    }

    if (o.kind === "flyer") {
      // Rare stray cross-field Frisbee or Football (lighter cousin of the Track Javelin!)
      const t = Math.max(0, Math.min(1, o.flightT || 0));
      const d = o.dir || 1;
      const isFrisbee = o.variant === "frisbee";
      const pulse = 1 + Math.sin(nowSec * 12) * 0.07;
      // Landing ring & warning badge
      ctx.save(); ctx.translate(o.x, o.y); ctx.scale(pulse, pulse);
      ctx.fillStyle = t >= 1 ? "rgba(239,68,68,0.2)" : "rgba(250,204,21,0.24)";
      ctx.strokeStyle = t >= 1 ? "#dc2626" : "#f59e0b";
      ctx.lineWidth = 2.2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.ellipse(0, 4, 21, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      if (t < 0.92) {
        ctx.fillStyle = "#14121d"; rr(-31, -24, 62, 15, 7); ctx.fill();
        ctx.fillStyle = "#facc15"; ctx.font = "900 7px 'DM Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const lbl = isFrisbee ? "FRISBEE" : "FOOTBALL";
        ctx.fillText(d === 1 ? `${lbl} →` : `← ${lbl}`, 0, -16.2);
      }
      ctx.restore();
      // Flight arc + gliding shadow
      const drawX = t < 1 ? o.startX + (o.x - o.startX) * t : o.x;
      const arcH = t < 1 ? Math.sin(t * Math.PI) * (isFrisbee ? 46 : 58) : 0;
      const drawY = o.y - arcH;
      if (t < 1) {
        ctx.save();
        ctx.strokeStyle = "rgba(250,204,21,0.52)"; ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(drawX, drawY);
        ctx.quadraticCurveTo((drawX + o.x) / 2, Math.min(drawY, o.y) - 14, o.x, o.y + 4);
        ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = "rgba(20,18,29,0.26)";
        ctx.beginPath(); ctx.ellipse(drawX, o.y + 4, 14 * (0.65 + 0.35 * t), 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.save(); ctx.translate(drawX, drawY);
      if (isFrisbee) {
        ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 0, 16, 6.5, Math.sin(o.spin || 0) * 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#f43f5e";
        ctx.beginPath(); ctx.ellipse(0, -1.5, 11, 3.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.beginPath(); ctx.ellipse(-4, -2.5, 4, 1.3, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        const ang = t < 1 ? (d === 1 ? -0.35 + t * 0.7 : 0.35 - t * 0.7) : (d === 1 ? 0.2 : -0.2);
        ctx.rotate(ang);
        ctx.fillStyle = "#854d0e"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Twin white college stripes + laces
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-8, -6.5); ctx.lineTo(-8, 6.5); ctx.moveTo(8, -6.5); ctx.lineTo(8, 6.5); ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-4, -1.5); ctx.lineTo(4, -1.5);
        for (const lx of [-2.5, 0, 2.5]) { ctx.moveTo(lx, -3.5); ctx.lineTo(lx, 0.5); }
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (o.kind === "mud") {
      // Wide shallow brownish-blue mud puddle crossing
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.fillStyle = "#6b4f3a"; ctx.strokeStyle = "#3f2e1f"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, o.rx, o.ry, 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#4b7b92";
      ctx.beginPath(); ctx.ellipse(-4, 2, o.rx * 0.72, o.ry * 0.65, -0.05, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(224,242,254,0.65)"; ctx.lineWidth = 1.6;
      const ro = Math.sin(nowSec * 4 + o.x * 0.05) * 3;
      ctx.beginPath(); ctx.moveTo(-20 + ro, -6); ctx.lineTo(-4 + ro, -6); ctx.moveTo(4 - ro, 10); ctx.lineTo(19 - ro, 10); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.font = "900 6.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("MUD", -3, 4);
      ctx.restore();
      return;
    }

    if (o.kind === "roots") {
      // Gnarled brown exposed tree roots crisscrossing the dirt path
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.fillStyle = "rgba(239,68,68,0.14)";
      ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.ellipse(0, 2, 34, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "#29180d"; ctx.lineWidth = 7.5; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-30, -6); ctx.quadraticCurveTo(-8, 10, 12, -4); ctx.quadraticCurveTo(24, -10, 32, 8);
      ctx.moveTo(-18, 12); ctx.quadraticCurveTo(-2, -8, 18, 10);
      ctx.stroke();
      ctx.strokeStyle = "#7c5030"; ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (o.kind === "bridge") {
      // Full-width sparkling blue creek with safe wooden plank footbridge!
      ctx.save();
      const cg = ctx.createLinearGradient(0, o.y - o.h / 2, 0, o.y + o.h / 2);
      cg.addColorStop(0, "#60a5fa"); cg.addColorStop(0.5, "#0ea5e9"); cg.addColorStop(1, "#0284c7");
      ctx.fillStyle = cg; ctx.fillRect(0, o.y - o.h / 2, W, o.h);
      ctx.fillStyle = "#5c4a36"; ctx.fillRect(0, o.y - o.h / 2 - 4, W, 5); ctx.fillRect(0, o.y + o.h / 2 - 1, W, 5);
      // Creek shimmer ripples
      ctx.strokeStyle = "rgba(240,249,255,0.62)"; ctx.lineWidth = 2;
      const off = (nowSec * 36) % 72;
      for (let rx = -72 + off; rx < W + 72; rx += 72) {
        ctx.beginPath(); ctx.moveTo(rx, o.y - 10); ctx.lineTo(rx + 28, o.y - 10); ctx.moveTo(rx + 20, o.y + 12); ctx.lineTo(rx + 48, o.y + 12); ctx.stroke();
      }
      // Safe wooden plank footbridge
      const bx = o.x - o.w / 2, by = o.y - o.h / 2 - 7, bh = o.h + 14;
      ctx.fillStyle = "#8c6239"; ctx.strokeStyle = "#29180d"; ctx.lineWidth = 2.4;
      ctx.fillRect(bx, by, o.w, bh); ctx.strokeRect(bx, by, o.w, bh);
      ctx.strokeStyle = "#5c3d24"; ctx.lineWidth = 1.6;
      for (let py = by + 9; py < by + bh - 4; py += 9) { ctx.beginPath(); ctx.moveTo(bx + 2, py); ctx.lineTo(bx + o.w - 2, py); ctx.stroke(); }
      // Side wooden bridge handrails
      ctx.fillStyle = "#b45309";
      ctx.fillRect(bx - 3, by, 7, bh); ctx.strokeRect(bx - 3, by, 7, bh);
      ctx.fillRect(bx + o.w - 4, by, 7, bh); ctx.strokeRect(bx + o.w - 4, by, 7, bh);
      ctx.fillStyle = "#fef9c3"; ctx.font = "900 7.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("BRIDGE", o.x, o.y + 3);
      ctx.restore();
      return;
    }

    if (o.kind === "hay") {
      // Golden twine-tied hay bale
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.fillStyle = "rgba(239,68,68,0.2)"; ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.ellipse(0, 10, 32, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#eab308"; ctx.strokeStyle = "#422006"; ctx.lineWidth = 2.2;
      rr(-26, -14, 52, 26, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ca8a04"; ctx.fillRect(-25, 2, 50, 9);
      ctx.strokeStyle = "#a16207"; ctx.lineWidth = 1.3;
      for (let sx = -18; sx <= 18; sx += 9) { ctx.beginPath(); ctx.moveTo(sx, -10); ctx.lineTo(sx - 4, 8); ctx.stroke(); }
      // Twin baling twine bands
      ctx.fillStyle = "#78350f"; ctx.fillRect(-13, -15, 4, 28); ctx.fillRect(9, -15, 4, 28);
      ctx.restore();
      return;
    }

    if (o.kind === "flags") {
      // Course flags & chute rope narrowing one side of the trail!
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.fillStyle = "rgba(239,68,68,0.16)"; ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]);
      rr(-o.w / 2, -6, o.w, 18, 8); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      // Taut white rope
      ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-o.w / 2, -16); ctx.lineTo(o.w / 2, -16); ctx.stroke();
      // Alternating red/yellow/white pennant flags
      const cols = ["#dc2626", "#facc15", "#ffffff"];
      const step = 18;
      let idx = 0;
      for (let fx = -o.w / 2 + 8; fx < o.w / 2 - 8; fx += step) {
        ctx.fillStyle = cols[idx % cols.length]; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(fx - 6, -16); ctx.lineTo(fx + 6, -16); ctx.lineTo(fx, -3); ctx.closePath(); ctx.fill(); ctx.stroke();
        idx += 1;
      }
      // Corner wooden stakes
      ctx.fillStyle = "#78350f"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.6;
      ctx.fillRect(-o.w / 2 - 2, -26, 5, 36); ctx.strokeRect(-o.w / 2 - 2, -26, 5, 36);
      ctx.fillRect(o.w / 2 - 3, -26, 5, 36); ctx.strokeRect(o.w / 2 - 3, -26, 5, 36);
      ctx.restore();
      return;
    }

    if (o.kind === "water") {
      // Folding water station table w/ blue jug + scattered white Dixie cups!
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.fillStyle = "rgba(239,68,68,0.18)"; ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.ellipse(0, 12, 30, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      // Table legs & white tabletop
      ctx.fillStyle = "#334155"; ctx.fillRect(-21, -2, 4, 16); ctx.fillRect(17, -2, 4, 16);
      ctx.fillStyle = "#f1f5f9"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      rr(-24, -12, 48, 12, 3); ctx.fill(); ctx.stroke();
      // Blue Gatorade/water jug
      ctx.fillStyle = "#0284c7"; rr(-18, -32, 18, 22, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f97316"; ctx.fillRect(-19, -35, 20, 5); ctx.strokeRect(-19, -35, 20, 5);
      // Row of white Dixie cups on table + spilled cups on trail!
      ctx.fillStyle = "#ffffff";
      for (const cx of [4, 11, 18]) {
        ctx.beginPath(); ctx.moveTo(cx - 3, -20); ctx.lineTo(cx + 3, -20); ctx.lineTo(cx + 2, -12); ctx.lineTo(cx - 2, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = "rgba(56,189,248,0.55)"; ctx.beginPath(); ctx.ellipse(-o.side * 20, 16, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(-o.side * 16, 12, 5, 4); ctx.fillRect(-o.side * 26, 15, 5, 3.5);
      ctx.restore();
      return;
    }

    if (o.kind === "critter") {
      // Animated woodland deer or fluffy-tail squirrel darting horizontally across trail!
      const hop = Math.abs(Math.sin(o.phase || nowSec * 10)) * 5;
      ctx.save(); ctx.translate(o.x, o.y);
      ctx.fillStyle = "rgba(20,18,29,0.25)";
      ctx.beginPath(); ctx.ellipse(0, 16, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
      // Crisp alert badge
      ctx.fillStyle = "#14121d"; rr(-32, -46, 64, 14, 7); ctx.fill();
      ctx.fillStyle = "#ffc629"; ctx.font = "900 7px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(o.variant === "deer" ? (o.dir > 0 ? "DEER →" : "← DEER") : (o.dir > 0 ? "SQUIRREL →" : "← SQUIRREL"), 0, -36.5);
      ctx.translate(0, -hop);
      ctx.scale(o.dir, 1);
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.8;
      if (o.variant === "deer") {
        // Woodland deer with antlers & upright ear
        ctx.strokeStyle = "#5c3d24"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(18, -24); ctx.lineTo(15, -34);
        ctx.moveTo(16.5, -29); ctx.lineTo(22, -33);
        ctx.moveTo(16.5, -29); ctx.lineTo(12, -32);
        ctx.stroke();
        ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.8;
        ctx.fillStyle = "#b45309";
        ctx.fillRect(-10, 2, 4, 14); ctx.fillRect(6, 2, 4, 14);
        ctx.beginPath(); ctx.ellipse(0, -2, 16, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(14, -14, 6, 9, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(19, -20, 7, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(14, -24, 3, 5, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fef3c7"; ctx.beginPath(); ctx.arc(-16, -2, 4, 0, Math.PI * 2); ctx.fill(); // white tail
        ctx.fillStyle = "#1c1917"; ctx.beginPath(); ctx.arc(25, -20, 2, 0, Math.PI * 2); ctx.fill(); // nose
      } else {
        // Darting gray-brown squirrel with big fluffy tail!
        ctx.fillStyle = "#92400e";
        ctx.beginPath(); ctx.ellipse(-12, -10, 10, 14, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); // fluffy tail
        ctx.fillStyle = "#a16207";
        ctx.beginPath(); ctx.ellipse(0, 0, 11, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(10, -5, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#1c1917"; ctx.beginPath(); ctx.arc(13, -6, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (o.kind === "javelin") {
      const t = Math.max(0, Math.min(1, o.flightT || 0));
      const d = o.dir || 1;
      const pulse = 1 + Math.sin(nowSec * 14) * 0.08;
      // 1. Telegraphed landing zone ring on the red-clay track
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = t >= 1 ? "rgba(239, 68, 68, 0.22)" : "rgba(255, 198, 41, 0.26)";
      ctx.strokeStyle = t >= 1 ? "#dc2626" : "#f59e0b";
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.ellipse(0, 4, 24, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      if (t < 0.92) {
        ctx.fillStyle = "#14121d"; rr(-28, -22, 56, 15, 7); ctx.fill();
        ctx.fillStyle = "#ffc629"; ctx.font = "900 7.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
        ctx.fillText(d === 1 ? "JAVELIN →" : "← JAVELIN", 0, -12);
      }
      ctx.restore();

      // 2. Gliding shadow & parabolic flight arc -> planted diagonal spear
      const drawX = t < 1 ? o.startX + (o.x - o.startX) * t : o.x;
      const arcH = t < 1 ? Math.sin(t * Math.PI) * 54 : 0;
      const drawY = o.y - arcH;
      const angle = t < 1 ? (d === 1 ? (-0.42 + t * 1.0) : (Math.PI + 0.42 - t * 1.0)) : (d === 1 ? 0.85 : Math.PI - 0.85);

      if (t < 1) {
        // Track shadow directly underneath flying javelin + subtle dashed path to landing ring
        ctx.save();
        ctx.strokeStyle = "rgba(255,198,41,0.55)"; ctx.lineWidth = 1.8; ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(drawX, drawY);
        ctx.quadraticCurveTo((drawX + o.x) / 2, Math.min(drawY, o.y) - 14, o.x, o.y + 4);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(20,18,29,0.28)";
        ctx.beginPath(); ctx.ellipse(drawX, o.y + 4, 18 * (0.65 + 0.35 * t), 4, 0, 0, Math.PI * 2); ctx.fill();
        // Crisp white speed streak trailing behind tail
        ctx.strokeStyle = "rgba(255,255,255,0.68)"; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(drawX - Math.cos(angle) * 28, drawY - Math.sin(angle) * 28);
        ctx.lineTo(drawX - Math.cos(angle) * 68, drawY - Math.sin(angle) * 68);
        ctx.stroke();
        ctx.restore();
      }

      // Draw sleek metallic javelin with tip anchored at (drawX, drawY)
      ctx.save();
      ctx.translate(drawX, drawY);
      ctx.rotate(angle);
      // Shaft extending backward from tip (-68 .. -6)
      ctx.fillStyle = "#14121d"; ctx.fillRect(-68, -3.5, 62, 7);
      ctx.fillStyle = "#e2e8f0"; ctx.fillRect(-66, -2, 58, 4);
      // Bright crimson grip cord wrap in center
      ctx.fillStyle = "#dc2626"; ctx.fillRect(-40, -3.8, 16, 7.6);
      ctx.fillStyle = "#991b1b"; ctx.fillRect(-36, -3.8, 2, 7.6); ctx.fillRect(-30, -3.8, 2, 7.6);
      // Sharp steel tip cone at (0, 0)
      ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-10, -4.5); ctx.lineTo(-10, 4.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.save(); ctx.translate(o.x, o.y);
    const pulse = 1 + Math.sin(nowSec * 7 + o.x * 0.05) * 0.04;
    if (o.kind === "hurdle" && o.waterPit) {
      // Steeplechase concrete-rimmed blue water jump pit directly behind the hurdle!
      ctx.save();
      ctx.fillStyle = "#cbd5e1"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
      rr(-33, 12, 66, 44, 5); ctx.fill(); ctx.stroke();
      const wg = ctx.createLinearGradient(0, 15, 0, 52);
      wg.addColorStop(0, "#38bdf8"); wg.addColorStop(0.55, "#0ea5e9"); wg.addColorStop(1, "#0284c7");
      ctx.fillStyle = wg;
      rr(-29, 16, 58, 36, 3); ctx.fill();
      // Animated white water ripples & splash glint
      ctx.strokeStyle = "rgba(240,249,255,0.78)"; ctx.lineWidth = 1.6;
      const rOff = Math.sin(nowSec * 5 + o.x * 0.04) * 3;
      ctx.beginPath();
      ctx.moveTo(-20 + rOff, 26); ctx.lineTo(-4 + rOff, 26);
      ctx.moveTo(4 - rOff, 34); ctx.lineTo(20 - rOff, 34);
      ctx.moveTo(-14 + rOff, 43); ctx.lineTo(10 + rOff, 43);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.font = "900 6.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("WATER PIT", 0, 50);
      ctx.restore();
    }
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
    ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 10, o.kind === "mat" ? 40 : o.kind === "hurdle" ? 32 : o.kind === "pine" ? 26 : 24, o.kind === "mat" ? 18 : o.kind === "hurdle" ? 13 : 11, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
    if (o.kind === "cone") {
      // Wide black rubber base + tall orange traffic cone + white reflective stripe
      ctx.fillStyle = "#1f2937"; rr(-16, 6, 32, 8, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(13, 8); ctx.lineTo(-13, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(6, -7); ctx.lineTo(8, 0); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
    } else if (o.kind === "blocks") {
      // Chrome center rail + twin angled orange/black starting pedals!
      ctx.fillStyle = "#cbd5e1"; rr(-4, -14, 8, 30, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1e293b"; rr(-20, -4, 15, 16, 3); ctx.fill(); ctx.stroke();
      rr(5, -1, 15, 16, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f97316"; rr(-18, -2, 11, 10, 2); ctx.fill();
      rr(7, 1, 11, 10, 2); ctx.fill();
      ctx.fillStyle = "#14121d"; rr(-16, -24, 32, 10, 4); ctx.fill();
      ctx.fillStyle = "#fde68a"; ctx.font = "900 5.5px 'DM Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("BLOCKS", 0, -18.8);
    } else if (o.kind === "mat") {
      // Chunky red & white cushioned high-jump / vault landing mat!
      ctx.fillStyle = "#b91c1c"; rr(-33, -12, 66, 30, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ef4444"; rr(-33, -18, 66, 24, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff"; rr(-27, -13, 54, 14, 3); ctx.fill();
      ctx.fillStyle = "#b91c1c"; ctx.font = "900 8px 'Bungee', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("LANDING MAT", 0, -6);
    } else if (o.kind === "duffel") {
      // Varsity navy & gold track gear bag + bright yellow foam roller!
      ctx.fillStyle = "#1e3a8a"; rr(-21, -8, 42, 22, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.fillRect(-10, -8, 20, 22); ctx.strokeRect(-10, -8, 20, 22);
      ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -10, 9, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = "#22d3ee"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2;
      rr(-24, 8, 20, 8, 4); ctx.fill(); ctx.stroke();
    } else if (o.kind === "tripod") {
      // Bright yellow FAT meet timer tripod stand!
      ctx.strokeStyle = "#334155"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(-15, 16);
      ctx.moveTo(0, -8); ctx.lineTo(15, 16);
      ctx.moveTo(0, -8); ctx.lineTo(0, 17);
      ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.2;
      rr(-13, -24, 26, 17, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(0, -15.5, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(-1.5, -17, 1.8, 0, Math.PI * 2); ctx.fill();
    } else if (o.kind === "hurdle") {
      // Classic red-and-white striped outdoor hurdle, or gold/black indoor meet hurdle, or blue steeplechase barrier!
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-25, -10, 5, 24); ctx.fillRect(20, -10, 5, 24);
      ctx.fillRect(-28, 12, 12, 4); ctx.fillRect(16, 12, 12, 4);
      ctx.fillStyle = o.indoor ? "#facc15" : "#ffffff"; rr(-28, -14, 56, 11, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = o.indoor ? "#0f172a" : o.waterPit ? "#0284c7" : "#dc2626";
      ctx.fillRect(-16, -13, 12, 9); ctx.fillRect(4, -13, 12, 9);
    } else {
      // Iconic multi-tier evergreen pine tree!
      const s = o.scale || 1; ctx.scale(s, s);
      ctx.fillStyle = "#78350f"; ctx.fillRect(-6, 0, 12, 14); ctx.strokeRect(-6, 0, 12, 14);
      ctx.fillStyle = "#14532d";
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(24, 4); ctx.lineTo(-24, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#166534";
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(19, -12); ctx.lineTo(-19, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#15803d";
      ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(12, -28); ctx.lineTo(-12, -28); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // Full static illustrated sprites with subtle motion bob (4 diverse Linganore red-kit XC athletes!)
  function drawRunner(rn) {
    const bob = Math.sin(stridePhase * 0.9 + rn.phase) * 2.5;
    const pulse = 1 + Math.sin(stridePhase * 1.15 + rn.phase) * 0.08;
    ctx.save();
    ctx.translate(rn.x, rn.y);
    if (!rn.cheered) {
      // Bold, unmistakable glowing GREEN cheer zone ring around each runner!
      ctx.save();
      ctx.shadowColor = "#22c55e"; ctx.shadowBlur = 18;
      ctx.fillStyle = "rgba(34, 197, 94, 0.24)";
      ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 24, 34 * pulse, 15 * pulse, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(187, 247, 208, 0.85)"; ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(0, 0, 42 * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = "rgba(20,18,29,0.2)";
      ctx.beginPath(); ctx.ellipse(0, 34, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.translate(0, bob);
    const img = runnerImgs[(rn.variant || 0) % runnerImgs.length] || runnerImgs[0];
    if (img && img.complete && img.naturalWidth > 0) {
      const targetH = 74;
      const targetW = Math.round(targetH * (img.naturalWidth / img.naturalHeight));
      ctx.drawImage(img, -targetW / 2, -38, targetW, targetH);
    }
    if (!rn.cheered) {
      ctx.save();
      ctx.shadowColor = "#22c55e"; ctx.shadowBlur = 10;
      ctx.fillStyle = "#16a34a"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
      rr(-28, -59, 56, 17, 8.5); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#fff"; ctx.font = "900 8.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("★ CHEER!", 0, -47.5);
    }
    ctx.restore();
  }

  function drawCoach(nowSec) {
    const cy = getCoachY();
    const bob = coach.onGround ? Math.sin(stridePhase) * 2.8 : 0;
    const hopScale = Math.max(0.45, 1 - coach.hopZ / 135);
    ctx.save();
    ctx.translate(coach.x, cy);
    // Ground shadow stays pinned to course and shrinks as Steve hops upward!
    ctx.fillStyle = "rgba(20,18,29,0.28)";
    ctx.beginPath(); ctx.ellipse(0, 41, 23 * hopScale, 6.5 * hopScale, 0, 0, Math.PI * 2); ctx.fill();

    if (turboActive > 0) {
      ctx.strokeStyle = "#ffc629"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, -2 - coach.hopZ, 46 + Math.sin(nowSec * 20) * 4, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.translate(0, bob - coach.hopZ);
    ctx.rotate(stumbleTimer > 0 ? Math.sin(nowSec * 28) * 0.25 : (!coach.onGround ? coach.angle * 0.22 - 0.08 : coach.angle * 0.14));
    if (coachImg.complete && coachImg.naturalWidth > 0) {
      ctx.drawImage(coachImg, -27, -50, 54, 96);
    }
    ctx.restore();

    // Crisp comic speech bubble showing Coach Steve's inspiring advice!
    if (coachBubbleTimer > 0 && coachBubble && running) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, coachBubbleTimer * 2);
      ctx.font = "800 10.5px 'DM Sans', sans-serif";
      const padX = 12;
      const bw = Math.min(W - 24, Math.max(150, ctx.measureText(coachBubble).width + padX * 2));
      const bx = Math.max(12, Math.min(W - bw - 12, coach.x - bw / 2));
      const by = Math.max(38, cy - 88);
      ctx.fillStyle = "#fffdf7";
      ctx.strokeStyle = "#14121d";
      ctx.lineWidth = 2.5;
      rr(bx, by, bw, 26, 13); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#14121d";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(coachBubble, bx + bw / 2, by + 13.5);
      ctx.restore();
    }
  }

  function drawMonster(nowSec) {
    if (!monster.active) return;
    const isStunned = monster.stumbleTimer > 0;
    const isMud = !isStunned && monster.mudTimer > 0;
    const closeScale = monster.gap < 115 ? 1.18 : 1.0;
    const stomp = isStunned ? Math.sin(nowSec * 24) * 2.5 : Math.sin(nowSec * (isMud ? 7 : 12)) * 3.5;
    const wobble = isStunned
      ? Math.sin(nowSec * 26) * 0.16 + monster.stumbleSide * 0.14
      : isMud ? Math.sin(nowSec * 14) * 0.06 : 0;
    ctx.save();
    ctx.translate(monster.x, monster.y + stomp);
    ctx.scale(closeScale, closeScale);
    ctx.fillStyle = "rgba(20,18,29,0.28)";
    ctx.beginPath(); ctx.ellipse(0, 44, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    if (isStunned || monster.hitFlash > 0) {
      ctx.save();
      ctx.fillStyle = isStunned ? "rgba(250,204,21,0.28)" : "rgba(56,189,248,0.26)";
      ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.save();
    if (wobble) ctx.rotate(wobble);
    if (monster.hitFlash > 0 && Math.floor(nowSec * 22) % 2 === 0) ctx.globalAlpha = 0.78;
    if (surpriseImg.complete && surpriseImg.naturalWidth > 0) {
      ctx.drawImage(surpriseImg, -46, -50, 92, 95);
    }
    ctx.restore();
    if (isStunned) {
      // Orbiting dizzy stars above Bigfoot's head
      for (let s = 0; s < 3; s++) {
        const a = nowSec * 6.5 + s * (Math.PI * 2 / 3);
        const sx = Math.cos(a) * 28;
        const sy = -54 + Math.sin(a) * 7;
        ctx.fillStyle = s % 2 === 0 ? "#fde047" : "#ffffff";
        ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.6;
        ctx.font = "900 13px 'DM Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.strokeText("★", sx, sy); ctx.fillText("★", sx, sy);
      }
    }
    if (caughtFreeze <= 0) {
      if (isStunned) {
        ctx.fillStyle = "#f59e0b"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
        rr(-42, -80, 84, 18, 9); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#14121d"; ctx.font = "900 9.5px 'DM Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
        ctx.fillText("STUNNED!", 0, -67);
      } else if (isMud) {
        ctx.fillStyle = "#0284c7"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
        rr(-40, -72, 80, 18, 9); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.font = "900 9.5px 'DM Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
        ctx.fillText("SLOWED!", 0, -59);
      } else if (monster.gap < 130 && monster.alertTimer <= 0) {
        ctx.fillStyle = "#dc2626"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
        rr(-40, -70, 80, 18, 9); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "800 9.5px 'DM Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
        ctx.fillText("BIGFOOT!", 0, -58);
      }
    }
    ctx.restore();
  }

  const STAGE_BANNER_STYLES = {
    field: {
      title: "HS ATHLETIC FIELD",
      kicker: "STAGE 1 · WARM-UP",
      sub: "0M · VARSITY TURF · WATCH THE CONES",
      font: (sz) => `900 ${Math.round(sz * 0.90)}px 'Bungee', Impact, sans-serif`,
      c1: "#fefce8", c2: "#86efac", stroke: "#14532d", glow: "rgba(34,197,94,0.62)",
      accent: "#facc15", scrim: "rgba(8,36,18,0.70)", motif: "yardlines",
    },
    track: {
      title: "OUTDOOR TRACK",
      kicker: "STAGE 2 · NOW ENTERING",
      sub: "500M · RED-CLAY OVAL · HURDLES & JAVELINS",
      font: (sz) => `900 ${Math.round(sz * 1.12)}px 'Anton', Impact, sans-serif`,
      c1: "#fff7ed", c2: "#fb923c", stroke: "#7c2d12", glow: "rgba(234,88,12,0.72)",
      accent: "#fbbf24", scrim: "rgba(48,14,10,0.72)", motif: "lanes",
    },
    indoor: {
      title: "INDOOR TRACK",
      kicker: "STAGE 3 · NOW ENTERING",
      sub: "1,000M · BANKED BLUE OVAL · FIELDHOUSE",
      font: (sz) => `italic 900 ${Math.round(sz * 1.00)}px 'DM Sans', sans-serif`,
      c1: "#e0f2fe", c2: "#38bdf8", stroke: "#172554", glow: "rgba(56,189,248,0.78)",
      accent: "#facc15", scrim: "rgba(10,24,58,0.74)", motif: "banked",
    },
    xc: {
      title: "WOODED XC TRAIL",
      kicker: "FINAL STAGE · NOW ENTERING",
      sub: "1,500M · PINE HOLLOW · FOLLOW THE CURVES",
      font: (sz) => `italic 900 ${Math.round(sz * 0.96)}px Georgia, serif`,
      c1: "#fef9c3", c2: "#f59e0b", stroke: "#1c1917", glow: "rgba(217,119,6,0.68)",
      accent: "#fbbf24", scrim: "rgba(18,30,18,0.74)", motif: "chevrons",
    },
    surprise: {
      title: "BIGFOOT ON COURSE!",
      kicker: "SURPRISE AT 2,000M",
      sub: "SPRINT (↓ / F) TO ESCAPE!",
      font: (sz) => `900 ${Math.round(sz * 0.92)}px 'Bungee', Impact, sans-serif`,
      c1: "#fef2f2", c2: "#f87171", stroke: "#450a0a", glow: "rgba(239,68,68,0.88)",
      accent: "#fde047", scrim: "rgba(69,10,10,0.82)", motif: "danger",
    },
  };

  function drawStageBanner(overrideKey, overrideTimer, overrideDur) {
    const key = overrideKey || bannerKey;
    const st = STAGE_BANNER_STYLES[key] || STAGE_BANNER_STYLES.field;
    const dur = overrideDur || BANNER_DURATION;
    const rem = typeof overrideTimer === "number" ? overrideTimer : bannerTimer;
    const age = Math.max(0, dur - rem);
    const enterT = Math.min(1, age / 0.42);
    const easeOut = 1 - Math.pow(1 - enterT, 3);
    const exitA = rem < 0.65 ? Math.max(0, rem / 0.65) : 1;
    const alpha = Math.min(1, enterT * 1.8) * exitA;
    if (alpha <= 0.01) return;

    const compact = W < 520;
    const baseSz = compact ? Math.max(20, Math.round(W * 0.068)) : Math.min(42, Math.round(W * 0.048));
    const bandH = compact ? 96 : 114;
    const dropY = (1 - easeOut) * -28;
    const scale = 1.08 - easeOut * 0.08;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Atmospheric top-edge gradient scrim (matching Link Hop!)
    const sg = ctx.createLinearGradient(0, 0, 0, bandH);
    const topScrim = key === "surprise" && Math.sin(elapsed * 14) > 0
      ? "rgba(153,27,27,0.88)" : st.scrim;
    sg.addColorStop(0, topScrim);
    sg.addColorStop(0.7, topScrim.replace(/0\.\d+\)/, "0.28)"));
    sg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, bandH);

    ctx.translate(W / 2, (compact ? 42 : 48) + dropY);
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // 2. Kicker flanked by crisp stylized accent rules
    const ruleHalf = compact ? Math.min(W * 0.38, 136) : Math.min(W * 0.34, 215);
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

    // 3. Bespoke stylized main stage title (clamped so it never clips narrow phones!)
    ctx.font = st.font(baseSz);
    const maxTitleW = W - 28;
    const rawW = ctx.measureText(st.title).width;
    const titleScale = rawW > maxTitleW ? maxTitleW / rawW : 1;
    ctx.save();
    ctx.scale(titleScale, titleScale);
    const grad = ctx.createLinearGradient(0, -baseSz * 0.55, 0, baseSz * 0.55);
    grad.addColorStop(0, st.c1);
    grad.addColorStop(1, st.c2);
    ctx.shadowColor = st.glow;
    ctx.shadowBlur = compact ? 0 : 14;
    ctx.lineJoin = "round";
    ctx.strokeStyle = st.stroke;
    ctx.lineWidth = compact ? 6 : 8;
    ctx.strokeText(st.title, 0, 2);
    ctx.fillStyle = grad;
    ctx.fillText(st.title, 0, 2);
    if (st.motif === "banked" || st.motif === "lanes") {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255,255,255,0.48)";
      ctx.lineWidth = 1.2;
      ctx.strokeText(st.title, 0, 1);
    }
    ctx.restore();

    // 4. Motif accent bar underneath + crisp subtitle
    const barY = compact ? 21 : 27;
    if (st.motif === "yardlines") {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillRect(-ruleHalf * 0.85, barY - 1, ruleHalf * 1.7, 2);
      for (let i = -6; i <= 6; i++) {
        const tx = i * (ruleHalf * 0.8 / 6);
        const tall = i % 2 === 0 ? 6 : 3.5;
        ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#facc15";
        ctx.fillRect(tx - 1, barY - tall * 0.5, 2, tall);
      }
    } else if (st.motif === "lanes") {
      ctx.fillStyle = "#dc2626"; ctx.fillRect(-ruleHalf * 0.82, barY - 3, ruleHalf * 1.64, 2.2);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(-ruleHalf * 0.82, barY - 0.5, ruleHalf * 1.64, 1.5);
      ctx.fillStyle = "#fbbf24"; ctx.fillRect(-ruleHalf * 0.82, barY + 1.5, ruleHalf * 1.64, 2.2);
    } else if (st.motif === "banked") {
      const bg = ctx.createLinearGradient(-ruleHalf, 0, ruleHalf, 0);
      bg.addColorStop(0, "rgba(56,189,248,0)");
      bg.addColorStop(0.25, "#38bdf8");
      bg.addColorStop(0.5, "#ffffff");
      bg.addColorStop(0.75, "#facc15");
      bg.addColorStop(1, "rgba(250,204,21,0)");
      ctx.fillStyle = bg;
      ctx.fillRect(-ruleHalf, barY - 2, ruleHalf * 2, 3.6);
      ctx.fillStyle = "#1d4ed8";
      ctx.fillRect(-ruleHalf * 0.72, barY + 2, ruleHalf * 1.44, 1.6);
    } else if (st.motif === "chevrons") {
      ctx.fillStyle = "rgba(250,204,21,0.35)";
      ctx.fillRect(-ruleHalf * 0.78, barY - 1, ruleHalf * 1.56, 2);
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (let i = -3; i <= 3; i++) {
        const cx = i * (compact ? 28 : 38);
        ctx.beginPath();
        ctx.moveTo(cx - 3.5, barY - 3.5); ctx.lineTo(cx + 2.5, barY); ctx.lineTo(cx - 3.5, barY + 3.5);
        ctx.stroke();
      }
    } else if (st.motif === "danger") {
      for (let i = -7; i <= 7; i++) {
        ctx.fillStyle = Math.abs(i) % 2 === 0 ? "#fde047" : "#ef4444";
        ctx.fillRect(i * (compact ? 17 : 24) - 6, barY - 2, 12, 4);
      }
    }

    ctx.shadowBlur = 6;
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.fillStyle = "#f8fafc";
    ctx.font = `700 ${compact ? 8 : 9.5}px 'DM Sans', sans-serif`;
    ctx.fillText(st.sub, 0, barY + (compact ? 11 : 13));

    ctx.restore();
  }

  function drawBigfootPanicFX(nowSec, cy) {
    if (!monster.active) return;
    const panic = Math.max(0, Math.min(1, (240 - monster.gap) / 170));
    if (panic <= 0.02) return;

    ctx.save();
    // Hue-cycling psychedelic wash that grows increasingly hectic & ominous!
    const hueA = (nowSec * (60 + panic * 210)) % 360;
    const hueB = (hueA + 135) % 360;
    const pulse = 0.5 + 0.5 * Math.sin(nowSec * (5 + panic * 12));

    // Radial ominous vignette pulsing around the player
    const rad = ctx.createRadialGradient(
      coach.x, cy, Math.max(36, 175 - panic * 115),
      W * 0.5, H * 0.5, Math.max(W, H) * 0.72
    );
    rad.addColorStop(0, "rgba(0,0,0,0)");
    rad.addColorStop(0.55, `hsla(${hueA}, 95%, 52%, ${(0.12 + panic * 0.24).toFixed(3)})`);
    rad.addColorStop(1, `hsla(${hueB}, 95%, 18%, ${(0.34 + panic * 0.42).toFixed(3)})`);
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, H);

    // Swirling hypnotic concentric tunnel arcs converging toward Bigfoot & Steve
    ctx.translate(W * 0.5, cy - 28);
    const rings = Math.max(2, Math.floor(2 + panic * 4));
    for (let i = 0; i < rings; i++) {
      const rrRadius = 90 + i * 68 + Math.sin(nowSec * (4 + panic * 7) + i) * 14;
      const startA = nowSec * (1.2 + panic * 3.5) * (i % 2 === 0 ? 1 : -1) + i;
      ctx.strokeStyle = `hsla(${(hueA + i * 48) % 360}, 100%, 62%, ${(0.14 + panic * 0.28).toFixed(3)})`;
      ctx.lineWidth = 2 + panic * 3.5;
      ctx.beginPath(); ctx.arc(0, 0, rrRadius, startA, startA + Math.PI * 0.72); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, rrRadius, startA + Math.PI, startA + Math.PI * 1.62); ctx.stroke();
    }
    ctx.restore();

    // Jagged chromatic flicker scanlines at high panic!
    if (panic > 0.35) {
      ctx.save();
      const lines = Math.floor(2 + panic * 5);
      for (let i = 0; i < lines; i++) {
        const ly = ((Math.sin(nowSec * 19 + i * 7.3) * 0.5 + 0.5) * H);
        ctx.fillStyle = i % 2 === 0
          ? `rgba(255, 0, 128, ${(panic * 0.14 * pulse).toFixed(3)})`
          : `rgba(0, 240, 255, ${(panic * 0.12).toFixed(3)})`;
        ctx.fillRect(0, ly, W, 2 + panic * 4);
      }
      ctx.restore();
    }
  }

  function render(nowMs) {
    const nowSec = nowMs * 0.001;
    const z = curZone();
    const panic = monster.active ? Math.max(0, Math.min(1, (240 - monster.gap) / 170)) : 0;
    ctx.save();
    if (shakeTime > 0 || panic > 0.35) {
      const mobileScale = W < 600 ? 0.25 : 1;
      const panicMag = panic > 0.35 ? (panic - 0.35) * (W < 600 ? 2.2 : 8.0) : 0;
      const m = Math.max(shakeTime * 12 * mobileScale, panicMag);
      if (m > 0.2) ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    drawCourse(z);
    const cy = getCoachY();
    const isFlatGround = (o) => o.kind === "bridge" || o.kind === "mud" || o.kind === "roots";
    for (const o of obstacles) if (isFlatGround(o)) drawObstacle(o, nowSec);
    for (const o of obstacles) if (o.kind === "cart") drawCartStripe(o);
    for (const o of obstacles) if (!isFlatGround(o) && o.y <= cy + 12) drawObstacle(o, nowSec);
    for (const pu of powerups) if (pu.y <= cy + 12) drawPowerup(pu, nowSec);
    for (const rn of runners) if (rn.y <= cy) drawRunner(rn);
    drawMonster(nowSec);
    drawCoach(nowSec);
    for (const rn of runners) if (rn.y > cy) drawRunner(rn);
    for (const pu of powerups) if (pu.y > cy + 12) drawPowerup(pu, nowSec);
    for (const o of obstacles) if (!isFlatGround(o) && o.y > cy + 12) drawObstacle(o, nowSec);

    for (const pt of particles) {
      ctx.save(); ctx.globalAlpha = 1 - pt.age / pt.life;
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
      if (!pt.noStroke) { ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.restore();
    }
    for (const f of floaters) {
      ctx.save(); ctx.globalAlpha = 1 - f.age / f.life;
      ctx.font = "800 13px 'Bungee', sans-serif"; ctx.textAlign = "center";
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 4; ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    if (window.Seasons && window.Seasons.drawCanvasFX) {
      window.Seasons.drawCanvasFX(ctx, W, H, nowSec, "ski");
    }

    drawBigfootPanicFX(nowSec, cy);

    if (monster.active && monster.alertTimer > 0) {
      drawStageBanner("surprise", monster.alertTimer, 4.2);
    } else if (bannerTimer > 0 && (running || bannerForceShow)) {
      drawStageBanner();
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
    if (pauseOverlay) pauseOverlay.hidden = true;
    running = true; paused = false; lastTime = 0;
    if (window.Music && window.Music.setSkiStage) window.Music.setSkiStage("field");
    updatePauseUI();
  }

  async function loadShareImage(hangout) {
    if (hangout.img && hangout.img.complete && hangout.img.naturalWidth > 0) return hangout.img;
    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = hangout.src;
    });
  }

  async function buildBigfootShareFile(hangout, finalDist, cheeredCount, isBest) {
    try {
      const im = await loadShareImage(hangout);
      if (!im) return null;
      const cw = 720, photoH = 540, barH = 132, ch = photoH + barH;
      const cv = document.createElement("canvas");
      cv.width = cw;
      cv.height = ch;
      const g = cv.getContext("2d");

      // Full uncropped Bigfoot hangout image from this specific run
      g.fillStyle = "#0b0e1e";
      g.fillRect(0, 0, cw, ch);
      g.drawImage(im, 0, 0, cw, photoH);

      // Slim neon divider
      const divGrad = g.createLinearGradient(0, 0, cw, 0);
      divGrad.addColorStop(0, "#ff2d5f");
      divGrad.addColorStop(0.5, "#00e5ff");
      divGrad.addColorStop(1, "#ff2d5f");
      g.fillStyle = divGrad;
      g.fillRect(0, photoH - 2, cw, 4);

      // Bottom score & branding strip
      const barGrad = g.createLinearGradient(0, photoH, 0, ch);
      barGrad.addColorStop(0, "#101326");
      barGrad.addColorStop(1, "#090b17");
      g.fillStyle = barGrad;
      g.fillRect(0, photoH + 2, cw, barH - 2);

      // Left column: kicker + big distance + athletes cheered
      const kicker = isBest ? `NEW BEST! · ${hangout.kicker}` : hangout.kicker;
      g.fillStyle = isBest ? "#fde047" : "#67e8f9";
      g.font = "800 16px 'DM Sans', system-ui, -apple-system, sans-serif";
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      g.fillText(kicker, 26, photoH + 38);

      g.fillStyle = "#ffffff";
      g.font = "900 48px 'DM Sans', system-ui, -apple-system, sans-serif";
      g.fillText(`${finalDist.toLocaleString()}m`, 26, photoH + 88);

      const distW = g.measureText(`${finalDist.toLocaleString()}m`).width;
      g.fillStyle = "#cbd5e1";
      g.font = "700 19px 'DM Sans', system-ui, -apple-system, sans-serif";
      g.fillText(`· ${cheeredCount} runner${cheeredCount === 1 ? "" : "s"} cheered`, 26 + distW + 12, photoH + 82);

      g.fillStyle = "#94a3b8";
      g.font = "700 14px 'DM Sans', system-ui, -apple-system, sans-serif";
      g.fillText("Coach Simulator", 26, photoH + 113);

      // Right column: subtle neon arcade badge
      g.textAlign = "right";
      g.fillStyle = "#f8fafc";
      g.font = "900 19px 'DM Sans', system-ui, -apple-system, sans-serif";
      g.fillText("STEVE'S LINK", cw - 26, photoH + 62);
      g.fillStyle = "#ff4d79";
      g.font = "italic 700 32px Georgia, serif";
      g.fillText("Arcade", cw - 26, photoH + 96);

      const blob = await new Promise((resolve) => cv.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob) return null;
      const filename = `steves-coach-simulator-${finalDist}m.jpg`;
      return new File([blob], filename, { type: "image/jpeg" });
    } catch (_) {
      return null;
    }
  }

  document.getElementById("btn-ski-start").addEventListener("click", startRun);
  document.getElementById("btn-ski-retry").addEventListener("click", startRun);
  let skiSharing = false;
  document.getElementById("btn-ski-share").addEventListener("click", async () => {
    if (skiSharing) return;
    skiSharing = true;
    try {
      const d = lastHangout ? lastFinalDist : Math.floor(distM);
      const c = lastHangout ? lastFinalCheers : cheers;
      const prefix = lastRunBest ? "NEW BEST! " : "";
      const suffix = monster.active ? "until the 2,000m trail legend showed up!" : "across field, track & trail!";
      const headline = `${prefix}Coach Simulator: ${d.toLocaleString()}m & ${c} athletes coached ${suffix} 🏃‍♀️`;
      if (lastHangout && window.ArcadeApp.shareWithImage) {
        const file = await buildBigfootShareFile(lastHangout, d, c, lastRunBest);
        await window.ArcadeApp.shareWithImage(headline, file, `steves-coach-simulator-${d}m.jpg`, "Bigfoot pic");
      } else {
        await window.ArcadeApp.shareText(headline);
      }
    } finally {
      skiSharing = false;
    }
  });
  if (btnPause) btnPause.addEventListener("click", togglePause);
  const btnResume = document.getElementById("btn-ski-resume");
  if (btnResume) btnResume.addEventListener("click", () => setPaused(false));
  const btnPauseRestart = document.getElementById("btn-ski-pause-restart");
  if (btnPauseRestart) btnPauseRestart.addEventListener("click", startRun);

  function bindHold(el, k) {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); keys[k] = true; coach.targetX = null; el.classList.add("active"); });
    const rel = () => { keys[k] = false; el.classList.remove("active"); };
    el.addEventListener("pointerup", rel); el.addEventListener("pointercancel", rel); el.addEventListener("pointerleave", rel);
  }
  bindHold(btnLeft, "left");
  bindHold(btnRight, "right");
  if (btnHop) {
    btnHop.addEventListener("pointerdown", (e) => { e.preventDefault(); triggerHop(); });
    btnHop.addEventListener("pointerup", releaseHop);
    btnHop.addEventListener("pointercancel", releaseHop);
    btnHop.addEventListener("pointerleave", releaseHop);
  }
  btnTurbo.addEventListener("pointerdown", (e) => { e.preventDefault(); triggerSprint(); });

  let dragging = false;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".stage-overlay")) return;
    e.preventDefault(); dragging = true;
    coach.targetX = e.clientX - canvas.getBoundingClientRect().left;
  });
  stage.addEventListener("pointermove", (e) => {
    if (!running || paused) return;
    if (dragging || e.pointerType === "mouse") coach.targetX = e.clientX - canvas.getBoundingClientRect().left;
  });
  window.addEventListener("pointerup", () => { dragging = false; releaseHop(); });
  window.addEventListener("pointercancel", () => { dragging = false; releaseHop(); });
  window.addEventListener("blur", releaseHop);

  window.addEventListener("keydown", (e) => {
    if (!activeView) return;
    if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
      if (running) { e.preventDefault(); togglePause(); }
      return;
    }
    if (e.code === "ArrowLeft" || e.code === "KeyA") { keys.left = true; coach.targetX = null; }
    if (e.code === "ArrowRight" || e.code === "KeyD") { keys.right = true; coach.targetX = null; }
    if ((e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") && !e.repeat) {
      e.preventDefault();
      if (paused) setPaused(false);
      else if (!running && (!startOverlay.hidden || !overOverlay.hidden)) startRun();
      else triggerHop();
    }
    if ((e.code === "ArrowDown" || e.code === "KeyS" || e.code === "KeyF" || e.code === "ShiftLeft" || e.code === "ShiftRight") && !e.repeat) {
      e.preventDefault();
      if (running && !paused) triggerSprint();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") releaseHop();
  });
  window.addEventListener("resize", () => { if (activeView) resize(); });

  window.SkiGame = {
    getBestDist,
    togglePause,
    setPaused,
    enter() {
      activeView = true; running = false; paused = false;
      startOverlay.hidden = false; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      resize(); resetState();
      if (window.Music && window.Music.enterSki) window.Music.enterSki("field");
      lastTime = 0; if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave() {
      activeView = false; running = false; paused = false;
      keys.left = false; keys.right = false;
      releaseHop();
      if (pauseOverlay) pauseOverlay.hidden = true;
      if (window.Music && window.Music.setDuck) window.Music.setDuck(false);
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    },
    previewField() {
      distM = 280;
      lastZone = "field";
      monster.active = false;
      running = false;
      startOverlay.hidden = true;
      overOverlay.hidden = true;
      const cy = getCoachY();
      coach.x = Math.round(W * 0.5);
      runners = [];
      powerups = [];
      obstacles = [
        { kind: "soccer", x: Math.round(W * 0.28), y: cy + 108, r: 16, vx: 72, spin: 0.9 },
        { kind: "bench",  x: Math.round(W * 0.14), y: cy - 38,  side: -1, r: 34 },
        { kind: "cart",   x: Math.round(W * 0.62), y: cy + 126, r: 22, dir: 1, vx: 32, trailStartX: Math.round(W * 0.38), paintedSlowed: false },
        { kind: "flyer",  variant: "frisbee",  x: Math.round(W * 0.78), y: cy + 16, r: 18, dir: -1, startX: W + 46, flightT: 0.52, flightDur: 1.15, landed: false, spin: 0.5 },
        { kind: "flyer",  variant: "football", x: Math.round(W * 0.36), y: cy - 18, r: 18, dir: 1,  startX: -46,    flightT: 0.55, flightDur: 1.15, landed: false, spin: 0.2 },
        { kind: "cone",   x: Math.round(W * 0.85), y: cy + 115, r: 17 },
      ];
      updateHUD();
      render(performance.now());
    },
    previewTrackSteeplechase() {
      distM = 680;
      lastZone = "track";
      monster.active = false;
      running = false;
      startOverlay.hidden = true;
      overOverlay.hidden = true;
      const cy = getCoachY();
      coach.x = Math.round(W * 0.5);
      obstacles = [
        { kind: "hurdle", x: Math.round(W * 0.25), y: cy + 125, r: 24, w: 56, waterPit: true },
        { kind: "hurdle", x: Math.round(W * 0.74), y: cy + 130, r: 24, w: 56, waterPit: false },
      ];
      runners = [
        { x: Math.round(W * 0.16), y: cy + 12,  vy: 0, cheered: false, cue: "PACE!", phase: 0.2, variant: 0 },
        { x: Math.round(W * 0.36), y: cy + 54,  vy: 0, cheered: false, cue: "PACE!", phase: 1.1, variant: 1 },
        { x: Math.round(W * 0.65), y: cy + 48,  vy: 0, cheered: false, cue: "PACE!", phase: 2.0, variant: 2 },
        { x: Math.round(W * 0.84), y: cy + 14,  vy: 0, cheered: false, cue: "PACE!", phase: 2.8, variant: 3 },
      ];
      updateHUD();
      render(performance.now());
    },
    previewTrackJavelin() {
      distM = 780;
      lastZone = "track";
      monster.active = false;
      running = false;
      startOverlay.hidden = true;
      overOverlay.hidden = true;
      const cy = getCoachY();
      coach.x = Math.round(W * 0.5);
      obstacles = [
        { kind: "javelin", x: Math.round(W * 0.36), y: cy + 128, r: 20, dir: 1, startX: -46, flightT: 0.56, flightDur: 1.05, landed: false },
        { kind: "javelin", x: Math.round(W * 0.72), y: cy + 55,  r: 20, dir: -1, startX: W + 46, flightT: 1, flightDur: 1.05, landed: true },
        { kind: "hurdle",  x: Math.round(W * 0.18), y: cy - 32,  r: 24, w: 56, waterPit: true },
      ];
      runners = [
        { x: Math.round(W * 0.62), y: cy + 125, vy: 0, cheered: false, cue: "DUCK!", phase: 0.4, variant: 1 },
      ];
      updateHUD();
      render(performance.now());
    },
    previewIndoor() {
      distM = 1220;
      lastZone = "indoor";
      scrollY = 230;
      monster.active = false;
      running = false;
      bannerForceShow = false;
      startOverlay.hidden = true;
      overOverlay.hidden = true;
      const z = curZone();
      const hw = getCourseHalfW(z);
      const cy = getCoachY();
      coach.x = getCourseCenter(cy, z);
      runners = [
        { relX: -54, x: getCourseCenter(cy + 34, z) - 54, y: cy + 34, vy: 0, cheered: false, cue: "PACE!", phase: 0.3, variant: 0 },
        { relX: 58,  x: getCourseCenter(cy + 148, z) + 58, y: cy + 148, vy: 0, cheered: false, cue: "PACE!", phase: 1.6, variant: 2 },
      ];
      obstacles = [
        { kind: "blocks", relX: -32, x: getCourseCenter(cy + 112, z) - 32, y: cy + 112, r: 22 },
        { kind: "mat",    relX: hw - 44, x: getCourseCenter(cy + 64, z) + hw - 44, y: cy + 64, r: 34, w: 66 },
        { kind: "hurdle", relX: 18,  x: getCourseCenter(cy + 168, z) + 18, y: cy + 168, r: 24, w: 56, waterPit: false, indoor: true },
        { kind: "duffel", relX: -hw + 36, x: getCourseCenter(cy + 166, z) - hw + 36, y: cy + 166, r: 24 },
        { kind: "tripod", relX: hw - 28, x: getCourseCenter(cy - 34, z) + hw - 28, y: cy - 34, r: 20 },
      ];
      powerups = [
        { kind: "dew", relX: -72, x: getCourseCenter(cy - 52, z) - 72, y: cy - 52, phase: 0.5 },
      ];
      updateHUD();
      render(performance.now());
    },
    previewXCTrail(part = "a") {
      distM = 1650;
      lastZone = "xc";
      monster.active = false;
      running = false;
      startOverlay.hidden = true;
      overOverlay.hidden = true;
      const cy = getCoachY();
      coach.x = Math.round(W * 0.5);
      runners = [];
      if (part === "a") {
        // Mud, Roots, Hay Bale, Course Flags + Mountain Dew & PowerBar!
        obstacles = [
          { kind: "mud",   x: Math.round(W * 0.25), y: cy + 95,  rx: 46, ry: 26, r: 34, splashed: false },
          { kind: "roots", x: Math.round(W * 0.52), y: cy + 118, w: 72, r: 28 },
          { kind: "hay",   x: Math.round(W * 0.78), y: cy + 100, w: 58, r: 26 },
          { kind: "flags", x: Math.round(W * 0.26), y: cy - 30,  w: 112, side: -1, r: 48 },
        ];
        powerups = [
          { kind: "dew",      x: Math.round(W * 0.32), y: cy + 28, phase: 0.4 },
          { kind: "powerbar", x: Math.round(W * 0.69), y: cy + 22, phase: 1.8 },
        ];
      } else {
        // Stepping-stone creek bridge, Water station table, Crossing Deer & Squirrel!
        obstacles = [
          { kind: "bridge",  x: Math.round(W * 0.50), y: cy + 128, w: 108, h: 58, crossed: false, splashed: false },
          { kind: "water",   x: Math.round(W * 0.22), y: cy + 40,  side: -1, r: 28 },
          { kind: "critter", variant: "deer",     x: Math.round(W * 0.74), y: cy + 22,  dir: 1,  vx: 0, phase: 0.5, r: 22 },
          { kind: "critter", variant: "squirrel", x: Math.round(W * 0.36), y: cy - 52,  dir: -1, vx: 0, phase: 1.2, r: 16 },
        ];
        powerups = [];
      }
      updateHUD();
      render(performance.now());
    },
    previewXCCurve() {
      distM = 1720;
      lastZone = "xc";
      scrollY = 210;
      monster.active = false;
      running = false;
      startOverlay.hidden = true;
      overOverlay.hidden = true;
      const z = curZone();
      const hw = getCourseHalfW(z);
      const cy = getCoachY();
      coach.x = getCourseCenter(cy, z);
      runners = [
        { relX: -36, x: getCourseCenter(cy + 112, z) - 36, y: cy + 112, vy: 0, cheered: false, cue: "PACE!", phase: 0.4, variant: 0 },
        { relX: 44,  x: getCourseCenter(cy + 42, z) + 44,  y: cy + 42,  vy: 0, cheered: false, cue: "PACE!", phase: 1.5, variant: 2 },
      ];
      obstacles = [
        { kind: "mud",   relX: 28,  x: getCourseCenter(cy + 150, z) + 28,  y: cy + 150, rx: 46, ry: 26, r: 34, splashed: false },
        { kind: "hay",   relX: -hw + 44, x: getCourseCenter(cy + 62, z) - hw + 44, y: cy + 62, w: 58, r: 26 },
        { kind: "pine",  relX: hw - 36, x: getCourseCenter(cy - 34, z) + hw - 36, y: cy - 34, r: 20, scale: 1.0 },
      ];
      powerups = [
        { kind: "dew", relX: -12, x: getCourseCenter(cy + 190, z) - 12, y: cy + 190, phase: 0.3 },
      ];
      updateHUD();
      render(performance.now());
    },
    previewTrackCurve() {
      distM = 740;
      lastZone = "track";
      scrollY = 260;
      monster.active = false;
      running = false;
      startOverlay.hidden = true;
      overOverlay.hidden = true;
      const z = curZone();
      const cy = getCoachY();
      coach.x = getCourseCenter(cy, z);
      runners = [
        { relX: -52, x: getCourseCenter(cy + 68, z) - 52, y: cy + 68, vy: 0, cheered: false, cue: "PACE!", phase: 0.2, variant: 1 },
        { relX: 56,  x: getCourseCenter(cy + 128, z) + 56, y: cy + 128, vy: 0, cheered: false, cue: "PACE!", phase: 1.3, variant: 3 },
      ];
      obstacles = [
        { kind: "hurdle", relX: -36, x: getCourseCenter(cy + 135, z) - 36, y: cy + 135, r: 24, w: 56, waterPit: true },
        { kind: "hurdle", relX: 62,  x: getCourseCenter(cy - 22, z) + 62,  y: cy - 22,  r: 24, w: 56, waterPit: false },
      ];
      powerups = [];
      updateHUD();
      render(performance.now());
    },
    previewMonster() {
      distM = 2050;
      lastZone = "xc";
      bannerForceShow = false;
      monster.active = true;
      coachYRatio = 0.56;
      monster.alertTimer = 3.2;
      monster.gap = 128;
      monster.x = coach.x - 16;
      monster.y = getCoachY() - 128;
      monster.anim = 1.1;
      runners = [{ x: coach.x + 90, y: getCoachY() + 120, vy: 50, cheered: false, cue: "PACE!", phase: 0.6 }];
      obstacles = [{ kind: "pine", x: coach.x - 115, y: getCoachY() + 75, r: 20, scale: 1 }];
      updateHUD();
      render(performance.now());
    },
    previewBanner(key = "field") {
      if (key === "surprise") {
        this.previewMonster();
        return;
      }
      distM = key === "track" ? 720 : key === "indoor" ? 1220 : key === "xc" ? 1680 : 120;
      lastZone = key;
      scrollY = 220;
      bannerKey = key;
      bannerTimer = BANNER_DURATION - 0.7;
      bannerForceShow = true;
      monster.active = false;
      monster.alertTimer = 0;
      running = false;
      startOverlay.hidden = true;
      overOverlay.hidden = true;
      obstacles = []; runners = []; powerups = [];
      const z = curZone();
      coach.x = getCourseCenter(getCoachY(), z);
      updateHUD();
      render(performance.now());
    },
    previewHop() {
      distM = 740; lastZone = "track"; scrollY = 260;
      bannerTimer = 0; bannerForceShow = false;
      monster.active = false; running = true; paused = false;
      startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      const z = curZone(); const cy = getCoachY();
      coach.x = getCourseCenter(cy, z);
      coach.onGround = false; coach.hopZ = 56; coach.hopVy = 80;
      runners = [
        { relX: -72, x: getCourseCenter(cy + 82, z) - 72, y: cy + 82, vy: 0, cheered: false, cue: "PACE!", phase: 0.4, variant: 1 },
        { relX: 78,  x: getCourseCenter(cy + 140, z) + 78, y: cy + 140, vy: 0, cheered: false, cue: "FORM!", phase: 1.5, variant: 2 },
      ];
      obstacles = [
        { kind: "hurdle", relX: 0, x: getCourseCenter(cy + 18, z), y: cy + 18, r: 24, w: 56, waterPit: true },
      ];
      powerups = [
        { kind: "bar", relX: 78, x: getCourseCenter(cy + 34, z) + 78, y: cy + 34, phase: 0.6 },
      ];
      floaters = [];
      addFloater(coach.x, cy - 92, "CLEAN HURDLE!", "#4ade80");
      updatePauseUI();
      updateHUD();
      render(performance.now());
    },
    previewBigfootPanic() {
      distM = 2160; lastZone = "xc"; scrollY = 300;
      bannerTimer = 0; bannerForceShow = false;
      monster.active = true; coachYRatio = 0.56; monster.alertTimer = 0; monster.gap = 86;
      monster.x = coach.x - 10; monster.y = getCoachY() - 86; monster.anim = 1.4;
      running = true; paused = false;
      startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      runners = [{ x: coach.x + 92, y: getCoachY() + 115, vy: 0, cheered: false, cue: "RUN!", phase: 0.5, variant: 0 }];
      powerups = [{ kind: "dew", x: coach.x - 95, y: getCoachY() + 88, phase: 0.3 }];
      obstacles = [{ kind: "pine", x: coach.x + 128, y: getCoachY() + 45, r: 20, scale: 1 }];
      updatePauseUI();
      updateHUD();
      render(performance.now());
    },
    previewGameOverHangout(idx = 0) {
      distM = 2248; cheers = 19;
      showGameOver(idx);
    },
    previewBigfootObstacleHit() {
      distM = 2160; lastZone = "xc"; scrollY = 300;
      bannerTimer = 0; bannerForceShow = false;
      monster.active = true; coachYRatio = 0.56; monster.alertTimer = 0; monster.gap = 120;
      monster.stumbleTimer = 0; monster.mudTimer = 0; monster.hitFlash = 0;
      monster.x = coach.x; monster.y = getCoachY() - 120;
      running = true; paused = false;
      startOverlay.hidden = true; overOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      const obs = { kind: "pine", x: monster.x + 8, y: monster.y + 18, r: 22, scale: 1 };
      obstacles = [obs]; runners = []; powerups = []; floaters = [];
      const gapBefore = monster.gap;
      checkBigfootObstacle(obs);
      step(0.05);
      step(0.05);
      step(0.05);
      render(performance.now());
      return { gapBefore, gapAfter: monster.gap, stumbleTimer: monster.stumbleTimer, hitFlash: monster.hitFlash, bfHit: Boolean(obs.bfHit) };
    },
  };
})();

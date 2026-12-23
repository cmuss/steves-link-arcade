/* Game 03: Coach Steve's XC Run v10 — Pure distance goal (farthest meters!), coaching speech bubbles, crisp static full-body sprites, surprise at 2,000m! */
(function () {
  const stage = document.getElementById("ski-stage");
  const canvas = document.getElementById("ski-canvas");
  const ctx = canvas.getContext("2d");

  const startOverlay = document.getElementById("ski-start-overlay");
  const overOverlay = document.getElementById("ski-over-overlay");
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
  const btnRight = document.getElementById("btn-ski-right");
  const btnTurbo = document.getElementById("btn-ski-turbo");

  // Authentic 1991 SkiFree monster timing boundary: 2,000m (kept secret until it happens!)
  const SURPRISE_TRIGGER_M = 2000;

  let W = 640, H = 460, dpr = 1;
  let rafId = null, lastTime = 0;
  let activeView = false, running = false;
  let caughtFreeze = 0, caughtDone = false;

  let distM = 0, cheers = 0, elapsed = 0;
  let speedY = 195, scrollY = 0, shakeTime = 0;
  let stridePhase = 0, dustTimer = 0, quoteTimer = 2.8;
  let coachBubble = "", coachBubbleTimer = 0;
  let turboEnergy = 1.0, turboActive = 0, stumbleTimer = 0;
  let lastZone = "";
  let bannerText = "", bannerTimer = 0;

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

  const coach = { x: 320, vx: 0, targetX: null, angle: 0 };
  const monster = { active: false, x: 320, y: -120, gap: 235, anim: 0, alertTimer: 0 };

  let obstacles = [], runners = [], prints = [], particles = [], floaters = [];
  let spawnObsTimer = 0.85, spawnRunTimer = 1.1;
  const keys = { left: false, right: false };

  const coachImg = new Image(); coachImg.src = "assets/sprites-full/coach.webp";
  const runnerImgs = [
    "assets/sprites-full/runner.webp",
    "assets/sprites-full/runner-2.webp",
    "assets/sprites-full/runner-3.webp",
    "assets/sprites-full/runner-4.webp",
  ].map((src) => { const im = new Image(); im.src = src; return im; });
  let lastRunnerVariant = -1;
  let steepleCounter = 0;
  const surpriseImg = new Image(); surpriseImg.src = "assets/sprites-full/bigfoot.webp";

  function curZone() {
    if (distM < 700) return { id: "field", name: "HS Athletic Field", hazard: "cone" };
    if (distM < 1400) return { id: "track", name: "Outdoor Track", hazard: "hurdle" };
    return { id: "xc", name: "Wooded XC Trail", hazard: "pine" };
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
    return Math.round(H * (monster.active ? 0.56 : 0.42));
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
    const pad = 42;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    if (z.hazard === "cone") {
      obstacles.push({ kind: "cone", x, y: H + 52, r: 17 });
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
        obstacles.push({ kind: "hurdle", x, y: H + (waterPit ? 82 : 52), r: 24, w: 56, waterPit });
      }
    } else {
      obstacles.push({ kind: "pine", x, y: H + 68, r: 20, scale: 0.95 + Math.random() * 0.2 });
    }
  }

  function spawnRunner() {
    const pad = 44;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    const cues = ["STRONG STRIDE!", "KEEP PUSHING!", "GREAT FORM!", "STAY TALL!", "TRUST IT!"];
    let variant = Math.floor(Math.random() * runnerImgs.length);
    if (runnerImgs.length > 1 && variant === lastRunnerVariant) {
      variant = (variant + 1 + Math.floor(Math.random() * (runnerImgs.length - 1))) % runnerImgs.length;
    }
    lastRunnerVariant = variant;
    runners.push({
      x, y: H + 76, vy: 42 + Math.random() * 24,
      cheered: false, cue: cues[Math.floor(Math.random() * cues.length)],
      phase: Math.random() * 6, variant,
    });
  }

  function resetState() {
    distM = 0; cheers = 0; elapsed = 0;
    speedY = 195; scrollY = 0; shakeTime = 0; stridePhase = 0; dustTimer = 0;
    quoteTimer = 2.6; coachBubble = ""; coachBubbleTimer = 0;
    turboEnergy = 1.0; turboActive = 0; stumbleTimer = 0;
    caughtFreeze = 0; caughtDone = false;
    lastRunnerVariant = -1; steepleCounter = 0;
    coach.x = W / 2; coach.vx = 0; coach.targetX = null; coach.angle = 0;
    monster.active = false; monster.x = W / 2; monster.y = -120; monster.gap = 235; monster.anim = 0; monster.alertTimer = 0;
    obstacles = []; runners = []; prints = []; particles = []; floaters = [];
    spawnObsTimer = 0.85; spawnRunTimer = 0.95;
    lastZone = "field";
    bannerText = "START: HIGH SCHOOL ATHLETIC FIELD";
    bannerTimer = 2.4;
    if (overImgEl) overImgEl.src = "assets/sprites-full/coach.webp";
    updateHUD();
  }

  function showGameOver() {
    running = false; caughtDone = true;
    const finalDist = Math.floor(distM);
    const isBest = saveBestDist(finalDist);
    overKickerEl.textContent = isBest ? "NEW FARTHEST DISTANCE!" : "SURPRISE!! BIGFOOT GOT COACH!";
    if (overImgEl) overImgEl.src = "assets/sprites-full/bigfoot.webp";
    finalDistEl.textContent = `${finalDist}m`;
    finalBestEl.textContent = `${getBestDist()}m`;
    if (finalCheersEl) finalCheersEl.textContent = String(cheers);
    overQuoteEl.textContent = `Coached ${cheers} XC athletes and reached ${finalDist}m before a VERY unexpected visitor crashed the wooded trail!`;
    overOverlay.hidden = false;
    updateHUD();
  }

  function step(dt) {
    if (!running) {
      stridePhase += dt * 5;
      return;
    }
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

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
    if (turboActive > 0) turboActive = Math.max(0, turboActive - dt);
    else turboEnergy = Math.min(1, turboEnergy + dt * 0.18);

    // Periodic motivating coaching advice while running!
    quoteTimer -= dt;
    if (quoteTimer <= 0 && !monster.active) {
      shoutCoaching();
      quoteTimer = 5.2 + Math.random() * 2.0;
    }

    const baseTarget = 195 + Math.min(125, distM * 0.062);
    let curSpeed = baseTarget;
    if (stumbleTimer > 0) curSpeed *= 0.45;
    else if (turboActive > 0) curSpeed *= 1.55;
    speedY += (curSpeed - speedY) * Math.min(1, dt * 7);

    const dy = speedY * dt;
    scrollY += dy;
    distM += dy * 0.195;
    stridePhase += dt * (stumbleTimer > 0 ? 3.5 : turboActive > 0 ? 15 : 10);

    dustTimer -= dt;
    if (dustTimer <= 0 && stumbleTimer <= 0) {
      dustTimer = turboActive > 0 ? 0.07 : 0.16;
      const side = Math.sin(stridePhase) >= 0 ? -9 : 9;
      const puffCol = curZone().id === "track" ? "rgba(210,120,90,0.65)" : curZone().id === "xc" ? "rgba(180,145,105,0.65)" : "rgba(235,245,230,0.65)";
      particles.push({ x: coach.x + side, y: getCoachY() + 40, vx: (Math.random() - 0.5) * 22, vy: -34 - Math.random() * 18, r: 3.5 + Math.random() * 3, color: puffCol, life: 0.36, age: 0, noStroke: true });
    }

    const z = curZone();
    if (z.id !== lastZone) {
      lastZone = z.id;
      bannerText = z.id === "track" ? "NEXT: OUTDOOR RED-CLAY TRACK" : "NEXT: WOODED CROSS-COUNTRY TRAIL";
      bannerTimer = 2.6;
      shoutCoaching(z.id === "track" ? "HIT THE TRACK — HOLD YOUR FORM!" : "INTO THE WOODS — SHORTEN YOUR STRIDE!");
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

    const cy = getCoachY();

    if (monster.active && Math.random() < 0.28) {
      const footSide = Math.sin(monster.anim) >= 0 ? -15 : 15;
      prints.push({ x: monster.x + footSide, y: monster.y + 36, r: 9.5 });
    }
    for (let i = prints.length - 1; i >= 0; i--) {
      prints[i].y -= dy;
      if (prints[i].y < -30) prints.splice(i, 1);
    }

    spawnObsTimer -= dt;
    if (spawnObsTimer <= 0) {
      spawnObstacle();
      spawnObsTimer = Math.max(0.45, 0.96 - distM * 0.00018) + Math.random() * 0.34;
    }
    spawnRunTimer -= dt;
    if (spawnRunTimer <= 0) {
      spawnRunner();
      spawnRunTimer = 1.9 + Math.random() * 1.4;
    }

    if (!monster.active && distM >= SURPRISE_TRIGGER_M) {
      monster.active = true;
      monster.x = coach.x;
      monster.gap = 240;
      monster.alertTimer = 4.2;
      shakeTime = 0.32;
      window.SFX.oops();
      shoutCoaching("UH… RUN FASTER!! NEW PR RIGHT NOW!!");
    }

    if (monster.active) {
      monster.anim += dt * 10.5;
      if (monster.alertTimer > 0) monster.alertTimer = Math.max(0, monster.alertTimer - dt);
      let gapDelta = -(14 + Math.min(26, (distM - SURPRISE_TRIGGER_M) * 0.025));
      if (stumbleTimer > 0) gapDelta -= 92;
      if (turboActive > 0) gapDelta += 48;
      monster.gap = Math.max(0, Math.min(285, monster.gap + gapDelta * dt));
      monster.x += (coach.x - monster.x) * Math.min(1, dt * (stumbleTimer > 0 ? 5.0 : 2.7));
      monster.y = cy - monster.gap;

      if (monster.gap <= 26) {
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
      }
      if (o.y < -120) { obstacles.splice(i, 1); continue; }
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
        const hitW = o.kind === "hurdle" ? (o.waterPit ? 32 : 28) : o.r + 12;
        const hitPit = o.waterPit && Math.abs(o.x - coach.x) < 34 && (cy + 16) > o.y + 10 && (cy + 16) < o.y + 56;
        const hitMain = Math.abs(o.x - coach.x) < hitW && Math.abs(o.y - (cy + 16)) < 18;
        if (hitMain || hitPit) {
          stumbleTimer = 0.65;
          shakeTime = 0.2;
          turboActive = 0;
          window.SFX.hit();
          if (hitPit && !hitMain) {
            burst(coach.x, cy + 20, "#38bdf8", 12);
            burst(coach.x, cy + 20, "#e0f2fe", 6);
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

  function drawCourse(z) {
    if (z.id === "field") {
      ctx.fillStyle = "#52b75b"; ctx.fillRect(0, 0, W, H);
      const stripeH = 74;
      const off = -(scrollY % (stripeH * 2));
      ctx.fillStyle = "#48a650";
      for (let y = off; y < H + stripeH * 2; y += stripeH * 2) ctx.fillRect(0, y, W, stripeH);
      const yOff = -(scrollY % 148);
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      for (let y = yOff; y < H + 148; y += 148) ctx.fillRect(24, y, W - 48, 3);
      ctx.fillRect(24, 0, 4, H); ctx.fillRect(W - 28, 0, 4, H);
    } else if (z.id === "track") {
      ctx.fillStyle = "#48a650"; ctx.fillRect(0, 0, W, H);
      const tx = 28, tw = W - 56;
      ctx.fillStyle = "#c85a3b"; ctx.fillRect(tx, 0, tw, H);
      ctx.fillStyle = "#fff";
      for (let i = 0; i <= 5; i++) ctx.fillRect(tx + (tw / 5) * i, 0, 3, H);
      const tOff = -(scrollY % 96);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      for (let y = tOff; y < H + 96; y += 96) {
        ctx.fillRect(tx, y, 12, 3); ctx.fillRect(tx + tw - 12, y, 12, 3);
      }
    } else {
      ctx.fillStyle = "#3f8d4e"; ctx.fillRect(0, 0, W, H);
      const dw = Math.min(W - 56, W * 0.74);
      const dx = (W - dw) / 2;
      ctx.fillStyle = "#c99f72"; ctx.fillRect(dx, 0, dw, H);
      ctx.fillStyle = "#9c744c"; ctx.fillRect(dx, 0, 5, H); ctx.fillRect(dx + dw - 5, 0, 5, H);
      const pOff = -(scrollY % 116);
      for (let y = pOff; y < H + 116; y += 116) {
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.moveTo(dx - 2, y); ctx.lineTo(dx - 18, y + 8); ctx.lineTo(dx - 2, y + 16); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.moveTo(dx + dw + 2, y); ctx.lineTo(dx + dw + 18, y + 8); ctx.lineTo(dx + dw + 2, y + 16); ctx.fill();
      }
    }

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

  function drawObstacle(o, nowSec) {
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
    ctx.ellipse(0, 10, o.kind === "hurdle" ? 32 : o.kind === "pine" ? 26 : 22, o.kind === "hurdle" ? 13 : 11, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
    if (o.kind === "cone") {
      // Wide black rubber base + tall orange traffic cone + white reflective stripe
      ctx.fillStyle = "#1f2937"; rr(-16, 6, 32, 8, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(13, 8); ctx.lineTo(-13, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(6, -7); ctx.lineTo(8, 0); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
    } else if (o.kind === "hurdle") {
      // Classic red-and-white striped track hurdle (or sturdy steeplechase barrier!)
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-25, -10, 5, 24); ctx.fillRect(20, -10, 5, 24);
      ctx.fillRect(-28, 12, 12, 4); ctx.fillRect(16, 12, 12, 4);
      ctx.fillStyle = "#ffffff"; rr(-28, -14, 56, 11, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = o.waterPit ? "#0284c7" : "#dc2626";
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

  // Full static illustrated sprites with subtle motion bob (4 diverse XC athletes!)
  function drawRunner(rn) {
    const bob = Math.sin(stridePhase * 0.9 + rn.phase) * 2.5;
    ctx.save();
    ctx.translate(rn.x, rn.y);
    if (!rn.cheered) {
      ctx.fillStyle = "rgba(34, 197, 94, 0.22)";
      ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 34, 24, 8.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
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
      ctx.fillStyle = "#16a34a"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.8;
      rr(-22, -56, 44, 15, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "800 8px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("CHEER!", 0, -45.5);
    }
    ctx.restore();
  }

  function drawCoach(nowSec) {
    const cy = getCoachY();
    const bob = Math.sin(stridePhase) * 2.8;
    ctx.save();
    ctx.translate(coach.x, cy);
    ctx.fillStyle = "rgba(20,18,29,0.26)";
    ctx.beginPath(); ctx.ellipse(0, 41, 23, 6.5, 0, 0, Math.PI * 2); ctx.fill();

    if (turboActive > 0) {
      ctx.strokeStyle = "#ffc629"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, -2, 46 + Math.sin(nowSec * 20) * 4, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.translate(0, bob);
    ctx.rotate(stumbleTimer > 0 ? Math.sin(nowSec * 28) * 0.25 : coach.angle * 0.14);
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
    const closeScale = monster.gap < 115 ? 1.18 : 1.0;
    const stomp = Math.sin(nowSec * 12) * 3.5;
    ctx.save();
    ctx.translate(monster.x, monster.y + stomp);
    ctx.scale(closeScale, closeScale);
    ctx.fillStyle = "rgba(20,18,29,0.28)";
    ctx.beginPath(); ctx.ellipse(0, 44, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    if (surpriseImg.complete && surpriseImg.naturalWidth > 0) {
      ctx.drawImage(surpriseImg, -46, -50, 92, 95);
    }
    if (monster.gap < 130 && caughtFreeze <= 0) {
      ctx.fillStyle = "#dc2626"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
      rr(-40, -70, 80, 18, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "800 9.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("BIGFOOT!", 0, -58);
    }
    ctx.restore();
  }

  function render(nowMs) {
    const nowSec = nowMs * 0.001;
    const z = curZone();
    ctx.save();
    if (shakeTime > 0) {
      const m = shakeTime * 15;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    drawCourse(z);
    const cy = getCoachY();
    for (const o of obstacles) if (o.y <= cy + 12) drawObstacle(o, nowSec);
    for (const rn of runners) if (rn.y <= cy) drawRunner(rn);
    drawMonster(nowSec);
    drawCoach(nowSec);
    for (const rn of runners) if (rn.y > cy) drawRunner(rn);
    for (const o of obstacles) if (o.y > cy + 12) drawObstacle(o, nowSec);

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

    if (monster.active && monster.alertTimer > 0) {
      ctx.fillStyle = Math.sin(elapsed * 14) > 0 ? "#dc2626" : "#991b1b";
      ctx.fillRect(0, 0, W, 30);
      ctx.fillStyle = "#14121d"; ctx.fillRect(0, 29, W, 3);
      ctx.fillStyle = "#fff"; ctx.font = "800 11px 'DM Sans', sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("SURPRISE AT 2,000M — BIGFOOT IS ON THE COURSE! SPRINT (F / SPACE)!", W / 2, 15);
    } else if (bannerTimer > 0 && running) {
      ctx.save(); ctx.globalAlpha = Math.min(1, bannerTimer * 1.5);
      ctx.fillStyle = "#14121d"; rr(W / 2 - 148, 12, 296, 26, 13); ctx.fill();
      ctx.fillStyle = "#ffc629"; ctx.font = "800 10.5px 'DM Sans', sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(bannerText, W / 2, 25);
      ctx.restore();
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

  document.getElementById("btn-ski-start").addEventListener("click", startRun);
  document.getElementById("btn-ski-retry").addEventListener("click", startRun);
  document.getElementById("btn-ski-share").addEventListener("click", () => {
    const suffix = monster.active ? "until the 2,000m surprise got me!" : "on the cross-country course!";
    window.ArcadeApp.shareText(`Coach Steve's XC Run: ${Math.floor(distM)}m & ${cheers} athletes coached ${suffix} 🏃‍♀️`);
  });

  function bindHold(el, k) {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); keys[k] = true; coach.targetX = null; el.classList.add("active"); });
    const rel = () => { keys[k] = false; el.classList.remove("active"); };
    el.addEventListener("pointerup", rel); el.addEventListener("pointercancel", rel); el.addEventListener("pointerleave", rel);
  }
  bindHold(btnLeft, "left");
  bindHold(btnRight, "right");
  btnTurbo.addEventListener("pointerdown", (e) => { e.preventDefault(); triggerSprint(); });

  let dragging = false;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".stage-overlay")) return;
    e.preventDefault(); dragging = true;
    coach.targetX = e.clientX - canvas.getBoundingClientRect().left;
  });
  stage.addEventListener("pointermove", (e) => {
    if (!running) return;
    if (dragging || e.pointerType === "mouse") coach.targetX = e.clientX - canvas.getBoundingClientRect().left;
  });
  window.addEventListener("pointerup", () => { dragging = false; });

  window.addEventListener("keydown", (e) => {
    if (!activeView) return;
    if (e.code === "ArrowLeft" || e.code === "KeyA") { keys.left = true; coach.targetX = null; }
    if (e.code === "ArrowRight" || e.code === "KeyD") { keys.right = true; coach.targetX = null; }
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW" || e.code === "KeyF") {
      e.preventDefault();
      if (!running && (!startOverlay.hidden || !overOverlay.hidden)) startRun();
      else triggerSprint();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
  });
  window.addEventListener("resize", () => { if (activeView) resize(); });

  window.SkiGame = {
    getBestDist,
    enter() {
      activeView = true; running = false;
      startOverlay.hidden = false; overOverlay.hidden = true;
      resize(); resetState();
      lastTime = 0; if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave() {
      activeView = false; running = false;
      keys.left = false; keys.right = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    },
    previewTrackSteeplechase() {
      distM = 950;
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
      distM = 1050;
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
    previewMonster() {
      distM = 2050;
      lastZone = "xc";
      monster.active = true;
      monster.gap = 128;
      monster.x = coach.x - 16;
      monster.y = getCoachY() - 128;
      monster.anim = 1.1;
      runners = [{ x: coach.x + 90, y: getCoachY() + 120, vy: 50, cheered: false, cue: "PACE!", phase: 0.6 }];
      obstacles = [{ kind: "pine", x: coach.x - 115, y: getCoachY() + 75, r: 20, scale: 1 }];
      updateHUD();
    },
  };
})();

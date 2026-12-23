/* Game 03: Coach Steve's Bigfoot XC Run — HS Field -> Red-Clay Track -> Wooded XC Trail + Bigfoot at 2,000m (original 1991 SkiFree timing!) */
(function () {
  const stage = document.getElementById("ski-stage");
  const canvas = document.getElementById("ski-canvas");
  const ctx = canvas.getContext("2d");

  const startOverlay = document.getElementById("ski-start-overlay");
  const overOverlay = document.getElementById("ski-over-overlay");
  const scoreEl = document.getElementById("ski-score");
  const bestEl = document.getElementById("ski-best");
  const distEl = document.getElementById("ski-dist");
  const zoneEl = document.getElementById("ski-zone");
  const turboFillEl = document.getElementById("ski-turbo-fill");
  const bearBadgeEl = document.getElementById("ski-bear-badge");

  const finalScoreEl = document.getElementById("ski-final-score");
  const finalDistEl = document.getElementById("ski-final-dist");
  const finalBestEl = document.getElementById("ski-final-best");
  const overKickerEl = document.getElementById("ski-over-kicker");
  const overQuoteEl = document.getElementById("ski-over-quote");

  const btnLeft = document.getElementById("btn-ski-left");
  const btnRight = document.getElementById("btn-ski-right");
  const btnTurbo = document.getElementById("btn-ski-turbo");

  // Authentic 1991 Windows SkiFree Abominable Snow Monster boundary: 2,000m!
  const BIGFOOT_TRIGGER_M = 2000;

  let W = 640, H = 460, dpr = 1;
  let rafId = null, lastTime = 0;
  let activeView = false, running = false;
  let caughtFreeze = 0, caughtDone = false;

  let score = 0, bonus = 0, distM = 0, cheers = 0, elapsed = 0;
  let speedY = 260, scrollY = 0, shakeTime = 0;
  let turboEnergy = 1.0, turboActive = 0, stumbleTimer = 0;
  let lastZone = "";
  let bannerText = "", bannerTimer = 0;

  const coach = { x: 320, vx: 0, targetX: null, angle: 0 };
  const bigfoot = { active: false, x: 320, y: -120, gap: 220, anim: 0, alertTimer: 0 };

  let obstacles = [], runners = [], pickups = [], prints = [], particles = [], floaters = [];
  let spawnObsTimer = 0.45, spawnRunTimer = 1.1, spawnPickTimer = 1.3;
  const keys = { left: false, right: false };

  const coachImg = new Image(); coachImg.src = "assets/sprites-full/coach.webp";
  const runnerImg = new Image(); runnerImg.src = "assets/sprites-full/runner.webp";
  const bigfootImg = new Image(); bigfootImg.src = "assets/sprites-full/bigfoot.webp";

  function curZone() {
    if (distM < 700) return { id: "field", name: "HS Athletic Field" };
    if (distM < 1400) return { id: "track", name: "Outdoor Track" };
    return { id: "xc", name: "Wooded XC Trail" };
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
    coach.x = Math.max(38, Math.min(W - 38, coach.x || W / 2));
  }

  function getCoachY() {
    return Math.round(H * (bigfoot.active ? 0.52 : 0.4));
  }

  function updateHUD() {
    scoreEl.textContent = String(Math.floor(score));
    bestEl.textContent = String(window.ArcadeApp.getBest("ski"));
    distEl.textContent = `${Math.floor(distM)}m`;
    if (zoneEl) zoneEl.textContent = curZone().name;
    turboFillEl.style.width = `${Math.round(turboEnergy * 100)}%`;
    btnTurbo.classList.toggle("ready", turboEnergy >= 0.35);
    bearBadgeEl.hidden = !bigfoot.active;
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 55 + Math.random() * 170;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 3 + Math.random() * 4, color, life: 0.42 + Math.random() * 0.2, age: 0 });
    }
  }

  function addFloater(x, y, text, color = "#fff") {
    floaters.push({ x, y, text, color, age: 0, life: 0.85 });
  }

  function triggerSprint() {
    if (!running || !activeView || caughtFreeze > 0) return;
    window.SFX.unlock();
    if (turboEnergy < 0.35 || turboActive > 0) return;
    turboActive = 1.75;
    turboEnergy = Math.max(0, turboEnergy - 0.45);
    window.SFX.shield();
    burst(coach.x, getCoachY() + 26, "#ffc629", 10);
    addFloater(coach.x, getCoachY() - 48, "WHISTLE SPRINT!", "#ffc629");
    if (bigfoot.active) bigfoot.gap = Math.min(280, bigfoot.gap + 52);
    updateHUD();
  }

  function spawnObstacle() {
    const z = curZone().id;
    const pad = 34;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    const r = Math.random();
    if (z === "field") {
      if (r < 0.5) obstacles.push({ kind: "cone", x, y: H + 46, r: 16 });
      else if (r < 0.82) obstacles.push({ kind: "cooler", x, y: H + 48, r: 18 });
      else obstacles.push({ kind: "shoebox", x, y: H + 48, r: 20 });
    } else if (z === "track") {
      if (r < 0.52) obstacles.push({ kind: "hurdle", x, y: H + 44, r: 22, w: 50 });
      else if (r < 0.82) obstacles.push({ kind: "cone", x, y: H + 42, r: 16 });
      else obstacles.push({ kind: "puddle", x, y: H + 42, r: 22 });
    } else {
      if (r < 0.42) obstacles.push({ kind: "tree", x, y: H + 60, r: 22, scale: 0.9 + Math.random() * 0.25 });
      else if (r < 0.68) obstacles.push({ kind: "hay", x, y: H + 46, r: 20 });
      else if (r < 0.86) obstacles.push({ kind: "puddle", x, y: H + 42, r: 22 });
      else obstacles.push({ kind: "cone", x, y: H + 42, r: 16 });
    }
  }

  function spawnRunner() {
    const pad = 42;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    const cues = ["PACE!", "KICK!", "GREAT FORM!", "EYES UP!", "STRONG!"];
    runners.push({ x, y: H + 70, vy: 55 + Math.random() * 35, cheered: false, cue: cues[Math.floor(Math.random() * cues.length)], phase: Math.random() * 6 });
  }

  function spawnPickup() {
    const pad = 38;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    const r = Math.random();
    if (r < 0.42) pickups.push({ kind: "stopwatch", x, y: H + 44, r: 19, icon: "⏱️", pts: 50, label: "+50 BOOST!", bg: "#dcf7fc" });
    else if (r < 0.74) pickups.push({ kind: "water", x, y: H + 44, r: 18, icon: "🥤", pts: 35, label: "+35", bg: "#dcfce7" });
    else pickups.push({ kind: "star", x, y: H + 44, r: 19, icon: "⭐", pts: 45, label: "+45", bg: "#fff4c7" });
  }

  function resetState() {
    score = 0; bonus = 0; distM = 0; cheers = 0; elapsed = 0;
    speedY = 260; scrollY = 0; shakeTime = 0;
    turboEnergy = 1.0; turboActive = 0; stumbleTimer = 0;
    caughtFreeze = 0; caughtDone = false;
    coach.x = W / 2; coach.vx = 0; coach.targetX = null; coach.angle = 0;
    bigfoot.active = false; bigfoot.x = W / 2; bigfoot.y = -120; bigfoot.gap = 225; bigfoot.anim = 0; bigfoot.alertTimer = 0;
    obstacles = []; runners = []; pickups = []; prints = []; particles = []; floaters = [];
    spawnObsTimer = 0.45; spawnRunTimer = 0.8; spawnPickTimer = 1.25;
    lastZone = "field";
    bannerText = "START: HIGH SCHOOL ATHLETIC FIELD";
    bannerTimer = 2.4;
    updateHUD();
  }

  function showGameOver() {
    running = false; caughtDone = true;
    const finalScore = Math.floor(score);
    const isBest = window.ArcadeApp.recordBest("ski", finalScore);
    overKickerEl.textContent = isBest ? "NEW PERSONAL BEST!" : "BIGFOOT GOT COACH!";
    finalScoreEl.textContent = String(finalScore);
    finalDistEl.textContent = `${Math.floor(distM)}m`;
    finalBestEl.textContent = String(window.ArcadeApp.getBest("ski"));
    overQuoteEl.textContent = `Coached ${cheers} XC athletes & hit ${Math.floor(distM)}m before Bigfoot caught him mid-text!`;
    overOverlay.hidden = false;
    updateHUD();
  }

  function step(dt) {
    if (!running) return;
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
    if (stumbleTimer > 0) stumbleTimer = Math.max(0, stumbleTimer - dt);
    if (turboActive > 0) turboActive = Math.max(0, turboActive - dt);
    else turboEnergy = Math.min(1, turboEnergy + dt * 0.14);

    // Speed calibrated so 2,000m takes ~45-55s normal cruising (just like 1991 SkiFree!) or ~28s holding Sprint!
    const baseTarget = 265 + Math.min(165, distM * 0.08);
    let curSpeed = baseTarget;
    if (stumbleTimer > 0) curSpeed *= 0.42;
    else if (turboActive > 0) curSpeed *= 1.68;
    speedY += (curSpeed - speedY) * Math.min(1, dt * 8);

    const dy = speedY * dt;
    scrollY += dy;
    distM += dy * 0.155; // ~41 m/s cruising -> 2,000m in ~49s!
    score = distM * 0.5 + bonus;

    // Zone transitions
    const z = curZone();
    if (z.id !== lastZone) {
      lastZone = z.id;
      bannerText = z.id === "track" ? "ENTERING: OUTDOOR RED-CLAY TRACK" : "ENTERING: WOODED CROSS-COUNTRY TRAIL";
      bannerTimer = 2.8;
      window.SFX.coin();
    }

    // Steering
    const steerMax = W < 480 ? 320 : 390;
    let desiredVx = 0;
    if (keys.left && !keys.right) desiredVx = -steerMax;
    else if (keys.right && !keys.left) desiredVx = steerMax;
    else if (coach.targetX !== null) {
      const diff = coach.targetX - coach.x;
      if (Math.abs(diff) > 4) desiredVx = Math.max(-steerMax, Math.min(steerMax, diff * 7.5));
    }
    if (stumbleTimer > 0) desiredVx *= 0.25;
    coach.vx += (desiredVx - coach.vx) * Math.min(1, dt * 14);
    coach.x = Math.max(34, Math.min(W - 34, coach.x + coach.vx * dt));
    coach.angle = Math.max(-1, Math.min(1, coach.vx / steerMax));

    const cy = getCoachY();

    // Footprints left by Bigfoot
    if (bigfoot.active && Math.random() < 0.25) {
      prints.push({ x: bigfoot.x + (Math.random() > 0.5 ? -16 : 16), y: bigfoot.y + 34, r: 9 });
    }
    for (let i = prints.length - 1; i >= 0; i--) {
      prints[i].y -= dy;
      if (prints[i].y < -30) prints.splice(i, 1);
    }

    // Spawners
    spawnObsTimer -= dt;
    if (spawnObsTimer <= 0) {
      spawnObstacle();
      spawnObsTimer = Math.max(0.28, 0.62 - distM * 0.00012) + Math.random() * 0.25;
    }
    spawnRunTimer -= dt;
    if (spawnRunTimer <= 0) {
      spawnRunner();
      spawnRunTimer = 1.65 + Math.random() * 1.4;
    }
    spawnPickTimer -= dt;
    if (spawnPickTimer <= 0) {
      spawnPickup();
      spawnPickTimer = 1.7 + Math.random() * 1.2;
    }

    // Bigfoot trigger at 2,000m (authentic 1991 SkiFree!)
    if (!bigfoot.active && distM >= BIGFOOT_TRIGGER_M) {
      bigfoot.active = true;
      bigfoot.x = coach.x;
      bigfoot.gap = 230;
      bigfoot.alertTimer = 4.2;
      window.SFX.oops();
      addFloater(W / 2, 118, "BIGFOOT!", "#dc2626");
    }

    if (bigfoot.active) {
      bigfoot.anim += dt * 10;
      if (bigfoot.alertTimer > 0) bigfoot.alertTimer = Math.max(0, bigfoot.alertTimer - dt);
      let gapDelta = -(15 + Math.min(28, (distM - BIGFOOT_TRIGGER_M) * 0.025));
      if (stumbleTimer > 0) gapDelta -= 95;
      if (turboActive > 0) gapDelta += 46;
      bigfoot.gap = Math.max(0, Math.min(280, bigfoot.gap + gapDelta * dt));
      bigfoot.x += (coach.x - bigfoot.x) * Math.min(1, dt * (stumbleTimer > 0 ? 5.2 : 2.8));
      bigfoot.y = cy - bigfoot.gap;

      if (bigfoot.gap <= 26) {
        caughtFreeze = 0.9;
        shakeTime = 0.45;
        window.SFX.hit(); window.SFX.over();
        burst(coach.x, cy, "#fde68a", 18);
        burst(coach.x, cy, "#92400e", 14);
        addFloater(coach.x, cy - 52, "GOTCHA!", "#ff3b30");
        return;
      }
    }

    // Female XC runners ahead — cheer near them for bonus points!
    for (let i = runners.length - 1; i >= 0; i--) {
      const rn = runners[i];
      rn.y -= (dy - rn.vy * dt);
      if (rn.y < -90) { runners.splice(i, 1); continue; }
      if (!rn.cheered && Math.hypot(rn.x - coach.x, rn.y - cy) < 88) {
        rn.cheered = true;
        cheers += 1;
        bonus += 40;
        window.SFX.coin();
        burst(rn.x, rn.y - 20, "#ffc629", 8);
        addFloater(rn.x, rn.y - 42, rn.cue + " +40", "#ffc629");
      }
    }

    // Obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.y -= dy;
      if (o.y < -80) { obstacles.splice(i, 1); continue; }
      if (stumbleTimer <= 0) {
        const hitW = o.kind === "hurdle" ? 28 : o.r + 14;
        if (Math.abs(o.x - coach.x) < hitW && Math.abs(o.y - (cy + 16)) < 20) {
          stumbleTimer = o.kind === "puddle" ? 0.52 : 0.72;
          shakeTime = 0.22;
          turboActive = 0;
          window.SFX.hit();
          burst(o.x, o.y, o.kind === "puddle" ? "#38bdf8" : "#fff", 12);
          addFloater(coach.x, cy - 42, bigfoot.active ? "WATCH OUT! BIGFOOT!" : o.kind === "puddle" ? "SPLASH!" : "WHOA!", "#ff5c35");
          obstacles.splice(i, 1);
        }
      }
    }

    // Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.y -= dy;
      if (p.y < -60) { pickups.splice(i, 1); continue; }
      if (Math.hypot(p.x - coach.x, p.y - cy) < p.r + 30) {
        bonus += p.pts;
        if (p.kind === "stopwatch") { turboEnergy = Math.min(1, turboEnergy + 0.55); window.SFX.shield(); }
        else window.SFX.gold();
        burst(p.x, p.y, "#ffc629", 9);
        addFloater(p.x, p.y - 12, p.label, "#ffc629");
        pickups.splice(i, 1);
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
      f.y -= 48 * dt;
    }
    updateHUD();
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawCourse(z) {
    if (z.id === "field") {
      // Mowed High School Athletic Field stripes + white yard lines
      ctx.fillStyle = "#52b75b"; ctx.fillRect(0, 0, W, H);
      const stripeH = 72;
      const off = -(scrollY % (stripeH * 2));
      ctx.fillStyle = "#48a650";
      for (let y = off; y < H + stripeH * 2; y += stripeH * 2) ctx.fillRect(0, y, W, stripeH);
      // White yard lines
      const yOff = -(scrollY % 144);
      ctx.fillStyle = "rgba(255,255,255,0.68)";
      for (let y = yOff; y < H + 144; y += 144) ctx.fillRect(24, y, W - 48, 3);
      // Side chalk lines
      ctx.fillRect(24, 0, 4, H); ctx.fillRect(W - 28, 0, 4, H);
    } else if (z.id === "track") {
      // Outdoor Red-Clay Running Track!
      ctx.fillStyle = "#48a650"; ctx.fillRect(0, 0, W, H);
      const tx = 28, tw = W - 56;
      ctx.fillStyle = "#c85a3b"; ctx.fillRect(tx, 0, tw, H);
      ctx.fillStyle = "#fff";
      for (let i = 0; i <= 5; i++) ctx.fillRect(tx + (tw / 5) * i, 0, 3, H);
      // Track ticks
      const tOff = -(scrollY % 96);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      for (let y = tOff; y < H + 96; y += 96) {
        ctx.fillRect(tx, y, 12, 3); ctx.fillRect(tx + tw - 12, y, 12, 3);
      }
    } else {
      // Wooded Cross-Country Dirt Trail!
      ctx.fillStyle = "#3f8d4e"; ctx.fillRect(0, 0, W, H);
      const dw = Math.min(W - 60, W * 0.72);
      const dx = (W - dw) / 2;
      ctx.fillStyle = "#c99f72"; ctx.fillRect(dx, 0, dw, H);
      ctx.fillStyle = "#9c744c"; ctx.fillRect(dx, 0, 5, H); ctx.fillRect(dx + dw - 5, 0, 5, H);
      // XC triangle pennants lining trail!
      const pOff = -(scrollY % 110);
      for (let y = pOff; y < H + 110; y += 110) {
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.moveTo(dx - 2, y); ctx.lineTo(dx - 18, y + 8); ctx.lineTo(dx - 2, y + 16); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.moveTo(dx + dw + 2, y); ctx.lineTo(dx + dw + 18, y + 8); ctx.lineTo(dx + dw + 2, y + 16); ctx.fill();
      }
    }

    // Distance markers
    const first = Math.floor(distM / 250) * 250;
    ctx.save(); ctx.font = "800 10.5px 'DM Sans', sans-serif"; ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let m = first; m <= first + 500; m += 250) {
      if (m <= 0) continue;
      const my = getCoachY() + (m - distM) / 0.155;
      if (my > 12 && my < H - 12) ctx.fillText(m === BIGFOOT_TRIGGER_M ? "👣 2000m" : `${m}m`, 8, my);
    }
    ctx.restore();

    // Bigfoot muddy footprints
    ctx.fillStyle = "rgba(62, 39, 24, 0.42)";
    for (const pr of prints) {
      ctx.beginPath(); ctx.ellipse(pr.x, pr.y, pr.r * 0.75, pr.r * 1.25, 0, 0, Math.PI * 2); ctx.fill();
    }

    // Speed lines during Whistle Sprint
    if (turboActive > 0) {
      ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 2.5;
      for (let i = 0; i < 8; i++) {
        const lx = ((i * 97 + scrollY * 0.2) % W);
        const ly = ((i * 131 - scrollY * 1.3) % H + H) % H;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + 42); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawObstacle(o) {
    ctx.save(); ctx.translate(o.x, o.y); ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
    if (o.kind === "cone") {
      ctx.fillStyle = "#ff5c35"; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(13, 12); ctx.lineTo(-13, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillRect(-5, -4, 10, 5);
    } else if (o.kind === "hurdle") {
      ctx.fillStyle = "#14121d"; ctx.fillRect(-24, -10, 5, 22); ctx.fillRect(19, -10, 5, 22);
      ctx.fillStyle = "#fff"; rr(-26, -12, 52, 10, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#dc2626"; ctx.fillRect(-10, -11, 20, 8);
    } else if (o.kind === "cooler") {
      ctx.fillStyle = "#ff7d3b"; rr(-16, -14, 32, 28, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillRect(-16, -16, 32, 8); ctx.strokeRect(-16, -16, 32, 8);
    } else if (o.kind === "hay") {
      ctx.fillStyle = "#eab308"; rr(-20, -14, 40, 28, 8); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#92400e"; ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(-10, 14); ctx.moveTo(10, -14); ctx.lineTo(10, 14); ctx.stroke();
    } else if (o.kind === "puddle") {
      ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.beginPath(); ctx.ellipse(-7, -3, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
    } else if (o.kind === "shoebox") {
      ctx.fillStyle = "#ff7d3b"; rr(-19, -15, 38, 30, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillRect(-13, -3, 26, 12);
      ctx.fillStyle = "#14121d"; ctx.font = "800 8px 'DM Sans', sans-serif"; ctx.textAlign = "center"; ctx.fillText("SZ 11", 0, 6);
    } else {
      const s = o.scale || 1; ctx.scale(s, s);
      ctx.fillStyle = "#6c4829"; ctx.fillRect(-5, 4, 10, 12); ctx.strokeRect(-5, 4, 10, 12);
      ctx.fillStyle = "#14532d"; ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(22, 6); ctx.lineTo(-22, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#166534"; ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(16, -14); ctx.lineTo(-16, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawRunner(rn, nowSec) {
    ctx.save();
    ctx.translate(rn.x, rn.y + Math.sin(nowSec * 12 + rn.phase) * 3);
    ctx.fillStyle = "rgba(20,18,29,0.2)";
    ctx.beginPath(); ctx.ellipse(0, 32, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (runnerImg.complete && runnerImg.naturalWidth > 0) {
      ctx.drawImage(runnerImg, -19, -36, 38, 72);
    }
    ctx.restore();
  }

  function drawCoach(nowSec) {
    const cy = getCoachY();
    const bob = Math.sin(nowSec * (turboActive > 0 ? 22 : 14)) * 3.5;
    ctx.save();
    ctx.translate(coach.x, cy + bob);
    ctx.rotate(stumbleTimer > 0 ? Math.sin(nowSec * 28) * 0.35 : coach.angle * 0.16);
    // Ground shadow
    ctx.fillStyle = "rgba(20,18,29,0.26)";
    ctx.beginPath(); ctx.ellipse(0, 38, 22, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    if (turboActive > 0) {
      ctx.strokeStyle = "#ffc629"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, 42 + Math.sin(nowSec * 20) * 4, 0, Math.PI * 2); ctx.stroke();
    }
    if (coachImg.complete && coachImg.naturalWidth > 0) {
      ctx.drawImage(coachImg, -27, -48, 54, 96);
    }
    ctx.restore();
  }

  function drawBigfoot(nowSec) {
    if (!bigfoot.active) return;
    const closeScale = bigfoot.gap < 110 ? 1.18 : 1.0;
    const stomp = Math.sin(nowSec * 14) * 5;
    ctx.save();
    ctx.translate(bigfoot.x, bigfoot.y + stomp);
    ctx.scale(closeScale, closeScale);
    ctx.fillStyle = "rgba(20,18,29,0.28)";
    ctx.beginPath(); ctx.ellipse(0, 42, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    if (bigfootImg.complete && bigfootImg.naturalWidth > 0) {
      ctx.drawImage(bigfootImg, -46, -50, 92, 95);
    }
    if (bigfoot.gap < 120 && caughtFreeze <= 0) {
      ctx.fillStyle = "#dc2626"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
      rr(-38, -68, 76, 18, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "800 9.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("BIGFOOT!", 0, -56);
    }
    ctx.restore();
  }

  function drawPickup(p, nowSec) {
    const bob = Math.sin(nowSec * 6 + p.x * 0.04) * 3;
    ctx.save(); ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = p.bg; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = "18px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(p.icon, 0, 1); ctx.restore();
  }

  function render(nowMs) {
    const nowSec = nowMs * 0.001;
    const z = curZone();
    ctx.save();
    if (shakeTime > 0) {
      const m = shakeTime * 16;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    drawCourse(z);
    for (const p of pickups) drawPickup(p, nowSec);
    const cy = getCoachY();
    for (const o of obstacles) if (o.y <= cy + 12) drawObstacle(o);
    for (const rn of runners) if (rn.y <= cy) drawRunner(rn, nowSec);
    drawBigfoot(nowSec);
    drawCoach(nowSec);
    for (const rn of runners) if (rn.y > cy) drawRunner(rn, nowSec);
    for (const o of obstacles) if (o.y > cy + 12) drawObstacle(o);

    for (const pt of particles) {
      ctx.save(); ctx.globalAlpha = 1 - pt.age / pt.life;
      ctx.fillStyle = pt.color; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    for (const f of floaters) {
      ctx.save(); ctx.globalAlpha = 1 - f.age / f.life;
      ctx.font = "800 13px 'Bungee', sans-serif"; ctx.textAlign = "center";
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 4; ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    if (bigfoot.active && bigfoot.alertTimer > 0) {
      ctx.fillStyle = Math.sin(elapsed * 14) > 0 ? "#dc2626" : "#991b1b";
      ctx.fillRect(0, 0, W, 30);
      ctx.fillStyle = "#14121d"; ctx.fillRect(0, 29, W, 3);
      ctx.fillStyle = "#fff"; ctx.font = "800 11px 'DM Sans', sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("👣 2,000M REACHED — BIGFOOT IS ON THE CROSS-COUNTRY COURSE!", W / 2, 15);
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
    window.ArcadeApp.shareText(`Coach Steve's Bigfoot XC Run: ${Math.floor(distM)}m & ${cheers} athletes coached! 🏃‍♀️👣`);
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
  };
})();

/* Game 03: Coach Steve's XC Run — Slower pace, animated running stride, clear Good/Bad rings & a secret surprise at 2,000m! */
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
  const surpriseBadgeEl = document.getElementById("ski-bear-badge");

  const finalScoreEl = document.getElementById("ski-final-score");
  const finalDistEl = document.getElementById("ski-final-dist");
  const finalBestEl = document.getElementById("ski-final-best");
  const overKickerEl = document.getElementById("ski-over-kicker");
  const overQuoteEl = document.getElementById("ski-over-quote");
  const overImgEl = document.getElementById("ski-over-img");

  const btnLeft = document.getElementById("btn-ski-left");
  const btnRight = document.getElementById("btn-ski-right");
  const btnTurbo = document.getElementById("btn-ski-turbo");

  // Authentic 1991 SkiFree monster timing boundary: 2,000m (kept secret until it happens!)
  const SURPRISE_TRIGGER_M = 2000;

  let W = 640, H = 460, dpr = 1;
  let rafId = null, lastTime = 0;
  let activeView = false, running = false;
  let caughtFreeze = 0, caughtDone = false;

  let score = 0, bonus = 0, distM = 0, cheers = 0, elapsed = 0;
  let speedY = 195, scrollY = 0, shakeTime = 0;
  let stridePhase = 0, dustTimer = 0;
  let turboEnergy = 1.0, turboActive = 0, stumbleTimer = 0;
  let lastZone = "";
  let bannerText = "", bannerTimer = 0;

  const coach = { x: 320, vx: 0, targetX: null, angle: 0 };
  const monster = { active: false, x: 320, y: -120, gap: 235, anim: 0, alertTimer: 0 };

  let obstacles = [], runners = [], pickups = [], prints = [], particles = [], floaters = [];
  let spawnObsTimer = 0.75, spawnRunTimer = 1.1, spawnPickTimer = 1.5;
  const keys = { left: false, right: false };

  const coachImg = new Image(); coachImg.src = "assets/sprites-full/coach.webp";
  const runnerImg = new Image(); runnerImg.src = "assets/sprites-full/runner.webp";
  // Preloaded quietly so there's zero pop-in during the 2,000m surprise!
  const surpriseImg = new Image(); surpriseImg.src = "assets/sprites-full/bigfoot.webp";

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
    coach.x = Math.max(40, Math.min(W - 40, coach.x || W / 2));
  }

  function getCoachY() {
    return Math.round(H * (monster.active ? 0.56 : 0.42));
  }

  function updateHUD() {
    scoreEl.textContent = String(Math.floor(score));
    bestEl.textContent = String(window.ArcadeApp.getBest("ski"));
    distEl.textContent = `${Math.floor(distM)}m`;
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
    floaters.push({ x, y, text, color, age: 0, life: 0.9 });
  }

  function triggerSprint() {
    if (!running || !activeView || caughtFreeze > 0) return;
    window.SFX.unlock();
    if (turboEnergy < 0.35 || turboActive > 0) return;
    turboActive = 1.85;
    turboEnergy = Math.max(0, turboEnergy - 0.42);
    window.SFX.shield();
    burst(coach.x, getCoachY() + 28, "#ffc629", 10);
    addFloater(coach.x, getCoachY() - 52, "WHISTLE SPRINT!", "#ffc629");
    if (monster.active) monster.gap = Math.min(285, monster.gap + 56);
    updateHUD();
  }

  // Simplified to 3 crystal-clear BAD hazards across the course: Cone, Hurdle, Mud Puddle!
  function spawnObstacle() {
    const z = curZone().id;
    const pad = 40;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    const r = Math.random();
    if (z === "field") {
      if (r < 0.58) obstacles.push({ kind: "cone", x, y: H + 46, r: 17 });
      else obstacles.push({ kind: "puddle", x, y: H + 46, r: 22 });
    } else if (z === "track") {
      if (r < 0.56) obstacles.push({ kind: "hurdle", x, y: H + 46, r: 24, w: 54 });
      else obstacles.push({ kind: "cone", x, y: H + 46, r: 17 });
    } else {
      if (r < 0.42) obstacles.push({ kind: "puddle", x, y: H + 46, r: 22 });
      else if (r < 0.72) obstacles.push({ kind: "cone", x, y: H + 46, r: 17 });
      else obstacles.push({ kind: "hurdle", x, y: H + 46, r: 24, w: 54 });
    }
  }

  function spawnRunner() {
    const pad = 44;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    const cues = ["PACE!", "KICK!", "STRONG!", "GREAT FORM!"];
    runners.push({ x, y: H + 76, vy: 42 + Math.random() * 26, cheered: false, cue: cues[Math.floor(Math.random() * cues.length)], phase: Math.random() * 6 });
  }

  // Crystal-clear GOOD pickups with green/gold glowing rings!
  function spawnPickup() {
    const pad = 40;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    const r = Math.random();
    if (r < 0.48) pickups.push({ kind: "stopwatch", x, y: H + 44, r: 20, icon: "⏱️", pts: 50, tag: "+SPRINT", ring: "#ffc629", bg: "#fff8d6" });
    else pickups.push({ kind: "water", x, y: H + 44, r: 20, icon: "💧", pts: 35, tag: "+35", ring: "#22c55e", bg: "#dcfce7" });
  }

  function resetState() {
    score = 0; bonus = 0; distM = 0; cheers = 0; elapsed = 0;
    speedY = 195; scrollY = 0; shakeTime = 0; stridePhase = 0; dustTimer = 0;
    turboEnergy = 1.0; turboActive = 0; stumbleTimer = 0;
    caughtFreeze = 0; caughtDone = false;
    coach.x = W / 2; coach.vx = 0; coach.targetX = null; coach.angle = 0;
    monster.active = false; monster.x = W / 2; monster.y = -120; monster.gap = 235; monster.anim = 0; monster.alertTimer = 0;
    obstacles = []; runners = []; pickups = []; prints = []; particles = []; floaters = [];
    spawnObsTimer = 0.85; spawnRunTimer = 0.9; spawnPickTimer = 1.4;
    lastZone = "field";
    bannerText = "START: HIGH SCHOOL ATHLETIC FIELD";
    bannerTimer = 2.4;
    if (overImgEl) overImgEl.src = "assets/sprites-full/coach.webp";
    updateHUD();
  }

  function showGameOver() {
    running = false; caughtDone = true;
    const finalScore = Math.floor(score);
    const isBest = window.ArcadeApp.recordBest("ski", finalScore);
    overKickerEl.textContent = isBest ? "NEW PERSONAL BEST!" : "SURPRISE!! BIGFOOT GOT COACH!";
    if (overImgEl) overImgEl.src = "assets/sprites-full/bigfoot.webp";
    finalScoreEl.textContent = String(finalScore);
    finalDistEl.textContent = `${Math.floor(distM)}m`;
    finalBestEl.textContent = String(window.ArcadeApp.getBest("ski"));
    overQuoteEl.textContent = `Coached ${cheers} XC athletes and reached ${Math.floor(distM)}m before a VERY unexpected visitor crashed the wooded trail!`;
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
    else turboEnergy = Math.min(1, turboEnergy + dt * 0.16);

    // Slower, relaxed visual scroll while keeping 2,000m around ~46-52s normal cruising!
    const baseTarget = 195 + Math.min(125, distM * 0.062);
    let curSpeed = baseTarget;
    if (stumbleTimer > 0) curSpeed *= 0.45;
    else if (turboActive > 0) curSpeed *= 1.55;
    speedY += (curSpeed - speedY) * Math.min(1, dt * 7);

    const dy = speedY * dt;
    scrollY += dy;
    distM += dy * 0.195; // ~38-45 m/s cruising -> 2,000m in ~48s!
    score = distM * 0.5 + bonus;
    stridePhase += dt * (stumbleTimer > 0 ? 4 : turboActive > 0 ? 18 : 11.5);

    // Footstep dust puffs for lively running feel
    dustTimer -= dt;
    if (dustTimer <= 0 && stumbleTimer <= 0) {
      dustTimer = turboActive > 0 ? 0.07 : 0.14;
      const side = Math.sin(stridePhase) >= 0 ? -9 : 9;
      const puffCol = curZone().id === "track" ? "rgba(210,120,90,0.65)" : curZone().id === "xc" ? "rgba(180,145,105,0.65)" : "rgba(235,245,230,0.65)";
      particles.push({ x: coach.x + side, y: getCoachY() + 36, vx: (Math.random() - 0.5) * 24, vy: -36 - Math.random() * 18, r: 3.5 + Math.random() * 3, color: puffCol, life: 0.34, age: 0, noStroke: true });
    }

    // Zone transitions
    const z = curZone();
    if (z.id !== lastZone) {
      lastZone = z.id;
      bannerText = z.id === "track" ? "NEXT: OUTDOOR RED-CLAY TRACK" : "NEXT: WOODED CROSS-COUNTRY TRAIL";
      bannerTimer = 2.6;
      window.SFX.coin();
    }

    // Steering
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

    // Footprints after surprise reveal
    if (monster.active && Math.random() < 0.24) {
      prints.push({ x: monster.x + (Math.random() > 0.5 ? -16 : 16), y: monster.y + 34, r: 9 });
    }
    for (let i = prints.length - 1; i >= 0; i--) {
      prints[i].y -= dy;
      if (prints[i].y < -30) prints.splice(i, 1);
    }

    // Spawners (generous, readable spacing)
    spawnObsTimer -= dt;
    if (spawnObsTimer <= 0) {
      spawnObstacle();
      spawnObsTimer = Math.max(0.42, 0.92 - distM * 0.00018) + Math.random() * 0.34;
    }
    spawnRunTimer -= dt;
    if (spawnRunTimer <= 0) {
      spawnRunner();
      spawnRunTimer = 1.9 + Math.random() * 1.4;
    }
    spawnPickTimer -= dt;
    if (spawnPickTimer <= 0) {
      spawnPickup();
      spawnPickTimer = 2.1 + Math.random() * 1.2;
    }

    // Surprise reveal at 2,000m!
    if (!monster.active && distM >= SURPRISE_TRIGGER_M) {
      monster.active = true;
      monster.x = coach.x;
      monster.gap = 240;
      monster.alertTimer = 4.2;
      shakeTime = 0.32;
      window.SFX.oops();
      addFloater(W / 2, 118, "WAIT… WHAT IS THAT?!", "#dc2626");
    }

    if (monster.active) {
      monster.anim += dt * 9;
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

    // XC runners ahead — pass close to cheer them on!
    for (let i = runners.length - 1; i >= 0; i--) {
      const rn = runners[i];
      rn.y -= (dy - rn.vy * dt);
      if (rn.y < -90) { runners.splice(i, 1); continue; }
      if (!rn.cheered && Math.hypot(rn.x - coach.x, rn.y - cy) < 92) {
        rn.cheered = true;
        cheers += 1;
        bonus += 40;
        window.SFX.coin();
        burst(rn.x, rn.y - 20, "#22c55e", 8);
        addFloater(rn.x, rn.y - 44, rn.cue + " +40", "#22c55e");
      }
    }

    // Clear BAD obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.y -= dy;
      if (o.y < -80) { obstacles.splice(i, 1); continue; }
      if (stumbleTimer <= 0) {
        const hitW = o.kind === "hurdle" ? 28 : o.r + 12;
        if (Math.abs(o.x - coach.x) < hitW && Math.abs(o.y - (cy + 16)) < 18) {
          stumbleTimer = o.kind === "puddle" ? 0.5 : 0.68;
          shakeTime = 0.2;
          turboActive = 0;
          window.SFX.hit();
          burst(o.x, o.y, o.kind === "puddle" ? "#38bdf8" : "#ff5c35", 10);
          addFloater(coach.x, cy - 42, o.kind === "puddle" ? "SPLASH!" : "STUMBLE!", "#ef4444");
          obstacles.splice(i, 1);
        }
      }
    }

    // Clear GOOD pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.y -= dy;
      if (p.y < -60) { pickups.splice(i, 1); continue; }
      if (Math.hypot(p.x - coach.x, p.y - cy) < p.r + 32) {
        bonus += p.pts;
        if (p.kind === "stopwatch") { turboEnergy = Math.min(1, turboEnergy + 0.58); window.SFX.shield(); }
        else window.SFX.gold();
        burst(p.x, p.y, p.ring, 9);
        addFloater(p.x, p.y - 14, p.tag, p.ring);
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
      f.y -= 44 * dt;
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
      // Trees & XC pennants lining the edge
      const pOff = -(scrollY % 116);
      for (let y = pOff; y < H + 116; y += 116) {
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.moveTo(dx - 2, y); ctx.lineTo(dx - 18, y + 8); ctx.lineTo(dx - 2, y + 16); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.moveTo(dx + dw + 2, y); ctx.lineTo(dx + dw + 18, y + 8); ctx.lineTo(dx + dw + 2, y + 16); ctx.fill();
        // Pine decor safely outside course
        if (dx > 28) {
          ctx.fillStyle = "#166534";
          ctx.beginPath(); ctx.arc(dx * 0.45, y + 48, 16, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(dx + dw + (W - (dx + dw)) * 0.55, y + 16, 16, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // Distance markers — NO Bigfoot spoiler!
    const first = Math.floor(distM / 250) * 250;
    ctx.save(); ctx.font = "800 10.5px 'DM Sans', sans-serif"; ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let m = first; m <= first + 500; m += 250) {
      if (m <= 0) continue;
      const my = getCoachY() + (m - distM) / 0.195;
      if (my > 12 && my < H - 12) ctx.fillText(m === SURPRISE_TRIGGER_M ? "???" : `${m}m`, 8, my);
    }
    ctx.restore();

    // Footprints only after reveal
    ctx.fillStyle = "rgba(62, 39, 24, 0.42)";
    for (const pr of prints) {
      ctx.beginPath(); ctx.ellipse(pr.x, pr.y, pr.r * 0.75, pr.r * 1.25, 0, 0, Math.PI * 2); ctx.fill();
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

  // Distinct RED danger ring beneath every BAD obstacle!
  function drawObstacle(o, nowSec) {
    ctx.save(); ctx.translate(o.x, o.y);
    const pulse = 1 + Math.sin(nowSec * 7 + o.x * 0.05) * 0.05;
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 8, o.kind === "hurdle" ? 31 : 23, o.kind === "hurdle" ? 13 : 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
    if (o.kind === "cone") {
      ctx.fillStyle = "#ff5c35"; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(13, 12); ctx.lineTo(-13, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillRect(-5, -4, 10, 5);
    } else if (o.kind === "hurdle") {
      ctx.fillStyle = "#14121d"; ctx.fillRect(-24, -10, 5, 22); ctx.fillRect(19, -10, 5, 22);
      ctx.fillStyle = "#fff"; rr(-26, -12, 52, 11, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#dc2626"; ctx.fillRect(-10, -11, 20, 9);
    } else {
      // Mud puddle
      ctx.fillStyle = "#6c4829"; ctx.beginPath(); ctx.ellipse(0, 2, 23, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.ellipse(-2, 0, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.beginPath(); ctx.ellipse(-6, -2, 5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Animated alternating running feet (with ASICS blue/white shoe hint!) so characters stride!
  function drawStrideFeet(phase, spreadX, footY, shoeCol, stripeCol) {
    const s = Math.sin(phase);
    const leftY = footY + s * 7;
    const rightY = footY - s * 7;
    const leftSc = 1 + Math.max(0, s) * 0.22;
    const rightSc = 1 + Math.max(0, -s) * 0.22;
    [[-spreadX, leftY, leftSc], [spreadX, rightY, rightSc]].forEach(([fx, fy, sc]) => {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(sc, sc);
      ctx.fillStyle = shoeCol;
      ctx.strokeStyle = "#14121d";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = stripeCol; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(4, 2); ctx.moveTo(-4, 2); ctx.lineTo(4, -2); ctx.stroke();
      ctx.restore();
    });
  }

  function drawRunner(rn, nowSec) {
    const p = stridePhase * 0.88 + rn.phase;
    const bounce = Math.abs(Math.sin(p)) * -6.5;
    const squash = 1 + Math.cos(p * 2) * 0.045;
    ctx.save();
    ctx.translate(rn.x, rn.y);
    // Green GOOD cheer ring under athletes!
    if (!rn.cheered) {
      ctx.fillStyle = "rgba(34, 197, 94, 0.2)";
      ctx.strokeStyle = "#16a34a";
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 32, 24, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(20,18,29,0.2)";
      ctx.beginPath(); ctx.ellipse(0, 32, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.translate(0, bounce);
    ctx.rotate(Math.sin(p) * 0.09);
    ctx.scale(1 / squash, squash);
    if (runnerImg.complete && runnerImg.naturalWidth > 0) {
      ctx.drawImage(runnerImg, -19, -36, 38, 70);
    }
    if (!rn.cheered) {
      ctx.scale(squash, 1 / squash);
      ctx.fillStyle = "#16a34a"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.8;
      rr(-18, -54, 36, 15, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "800 8.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("+40", 0, -43);
    }
    ctx.restore();
  }

  function drawCoach(nowSec) {
    const cy = getCoachY();
    const s = Math.sin(stridePhase);
    const bounce = Math.abs(s) * -7.5;
    const squash = 1 + Math.cos(stridePhase * 2) * 0.055;
    const lean = s * 0.1;
    ctx.save();
    ctx.translate(coach.x, cy);
    // Ground shadow pulses with footfalls
    const shScale = 1 - Math.abs(s) * 0.18;
    ctx.fillStyle = "rgba(20,18,29,0.26)";
    ctx.beginPath(); ctx.ellipse(0, 39, 23 * shScale, 6.5 * shScale, 0, 0, Math.PI * 2); ctx.fill();
    // Subtle running afterimage trail during sprint or fast stride
    if (stumbleTimer <= 0 && coachImg.complete && coachImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = turboActive > 0 ? 0.28 : 0.13;
      ctx.translate(-coach.vx * 0.025, 10);
      ctx.drawImage(coachImg, -27, -48, 54, 92);
      ctx.restore();
    }

    ctx.translate(0, bounce);
    ctx.rotate(stumbleTimer > 0 ? Math.sin(nowSec * 28) * 0.32 : coach.angle * 0.16 + lean);
    ctx.scale(1 / squash, squash);
    if (turboActive > 0) {
      ctx.strokeStyle = "#ffc629"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, -4, 42 + Math.sin(nowSec * 20) * 4, 0, Math.PI * 2); ctx.stroke();
    }
    if (coachImg.complete && coachImg.naturalWidth > 0) {
      ctx.drawImage(coachImg, -27, -48, 54, 92);
    }
    ctx.restore();
  }

  function drawMonster(nowSec) {
    if (!monster.active) return;
    const closeScale = monster.gap < 115 ? 1.18 : 1.0;
    const stomp = Math.abs(Math.sin(nowSec * 14)) * -7;
    ctx.save();
    ctx.translate(monster.x, monster.y + stomp);
    ctx.scale(closeScale, closeScale);
    ctx.fillStyle = "rgba(20,18,29,0.28)";
    ctx.beginPath(); ctx.ellipse(0, 42, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(nowSec * 14) * 0.08);
    if (surpriseImg.complete && surpriseImg.naturalWidth > 0) {
      ctx.drawImage(surpriseImg, -46, -50, 92, 95);
    }
    if (monster.gap < 130 && caughtFreeze <= 0) {
      ctx.fillStyle = "#dc2626"; ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
      rr(-40, -68, 80, 18, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "800 9.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("BIGFOOT!", 0, -56);
    }
    ctx.restore();
  }

  // Distinct GREEN/GOLD glowing halo beneath GOOD pickups!
  function drawPickup(p, nowSec) {
    const bob = Math.sin(nowSec * 5.5 + p.x * 0.04) * 3;
    ctx.save(); ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = p.kind === "stopwatch" ? "rgba(255,198,41,0.3)" : "rgba(34,197,94,0.26)";
    ctx.beginPath(); ctx.arc(0, 0, p.r + 7 + Math.sin(nowSec * 8) * 2, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = p.bg; ctx.strokeStyle = p.ring; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#14121d"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.font = "18px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(p.icon, 0, 1);

    ctx.fillStyle = "#14121d"; rr(-20, p.r + 3, 40, 13, 6); ctx.fill();
    ctx.fillStyle = p.ring; ctx.font = "800 7.5px 'DM Sans', sans-serif";
    ctx.fillText(p.tag, 0, p.r + 10);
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
    for (const p of pickups) drawPickup(p, nowSec);
    const cy = getCoachY();
    for (const o of obstacles) if (o.y <= cy + 12) drawObstacle(o, nowSec);
    for (const rn of runners) if (rn.y <= cy) drawRunner(rn, nowSec);
    drawMonster(nowSec);
    drawCoach(nowSec);
    for (const rn of runners) if (rn.y > cy) drawRunner(rn, nowSec);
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
    window.ArcadeApp.shareText(`Coach Steve's XC Run: ${Math.floor(distM)}m & ${cheers} athletes coached ${suffix} 🏃‍♀️⏱️`);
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

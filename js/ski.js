/* Game 4: Bear Watch SkiFree ("Downhill Steve") — classic SkiFree with the Downtown Frederick Bear! */
(function () {
  const stage = document.getElementById("ski-stage");
  const canvas = document.getElementById("ski-canvas");
  const ctx = canvas.getContext("2d");

  const startOverlay = document.getElementById("ski-start-overlay");
  const overOverlay = document.getElementById("ski-over-overlay");
  const startAvatarEl = document.getElementById("ski-start-avatar");
  const scoreEl = document.getElementById("ski-score");
  const bestEl = document.getElementById("ski-best");
  const distEl = document.getElementById("ski-dist");
  const turboFillEl = document.getElementById("ski-turbo-fill");
  const bearBadgeEl = document.getElementById("ski-bear-badge");

  const finalScoreEl = document.getElementById("ski-final-score");
  const finalDistEl = document.getElementById("ski-final-dist");
  const finalBestEl = document.getElementById("ski-final-best");
  const overKickerEl = document.getElementById("ski-over-kicker");
  const overQuoteEl = document.getElementById("ski-over-quote");
  const overSceneEl = document.getElementById("ski-over-scene");

  const btnLeft = document.getElementById("btn-ski-left");
  const btnRight = document.getElementById("btn-ski-right");
  const btnTurbo = document.getElementById("btn-ski-turbo");

  const BEAR_TRIGGER_M = 300; // meters before Downtown Frederick Bear joins the chase!

  let W = 640;
  let H = 460;
  let dpr = 1;
  let rafId = null;
  let lastTime = 0;

  let activeView = false;
  let running = false;
  let caughtFreeze = 0;
  let caughtDone = false;

  let score = 0;
  let bonus = 0;
  let distM = 0;
  let elapsed = 0;
  let speedY = 235;
  let scrollY = 0;
  let shakeTime = 0;

  let turboEnergy = 1.0; // 0..1
  let turboActive = 0; // seconds left
  let stumbleTimer = 0;
  let jumpAir = 0; // >0 means airborne!
  let jumpDur = 0.68;
  let jumpCooldown = 0;

  const skier = {
    x: 320,
    vx: 0,
    targetX: null,
    angle: 0, // -1 (left) to 1 (right)
  };

  // Downtown Frederick Bear state
  const bear = {
    active: false,
    x: 320,
    y: -90,
    gap: 195, // vertical pixels behind skier (0 = caught!)
    anim: 0,
    alertTimer: 0,
  };

  let obstacles = [];
  let pickups = [];
  let ramps = [];
  let tracks = [];
  let particles = [];
  let floaters = [];
  let snowflakes = [];
  let spawnObsTimer = 0.4;
  let spawnPickTimer = 1.1;
  let spawnRampTimer = 3.2;

  const keys = { left: false, right: false };

  const spriteCache = {};
  function getSprite(id) {
    const s = window.STEVE_DATA.getSteve(id);
    if (!spriteCache[id]) {
      const im = new Image();
      im.src = s.sprite;
      spriteCache[id] = im;
    }
    return spriteCache[id];
  }

  function preload() {
    for (const s of window.STEVE_DATA.steves) getSprite(s.id);
  }

  function initSnow() {
    snowflakes = [];
    for (let i = 0; i < 36; i++) {
      snowflakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 1.5 + Math.random() * 2.5,
        vy: 40 + Math.random() * 60,
        vx: -18 + Math.random() * 36,
      });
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
    skier.x = Math.max(36, Math.min(W - 36, skier.x || W / 2));
    if (!snowflakes.length) initSnow();
  }

  function refreshSteve() {
    const s = window.STEVE_DATA.getSteve(window.ArcadeApp.getSteveId());
    startAvatarEl.src = s.sprite;
    getSprite(s.id);
  }

  function getSkierY() {
    // Keep skier in upper-mid third so you can see oncoming slope clearly AND Bear behind!
    return Math.round(H * (bear.active ? 0.48 : 0.36));
  }

  function updateHUD() {
    scoreEl.textContent = String(Math.floor(score));
    bestEl.textContent = String(window.ArcadeApp.getBest("ski"));
    distEl.textContent = `${Math.floor(distM)}m`;
    turboFillEl.style.width = `${Math.round(turboEnergy * 100)}%`;
    btnTurbo.classList.toggle("ready", turboEnergy >= 0.35);
    bearBadgeEl.hidden = !bear.active;
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 55 + Math.random() * 170;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 3 + Math.random() * 4,
        color,
        life: 0.42 + Math.random() * 0.25,
        age: 0,
      });
    }
  }

  function addFloater(x, y, text, color = "#14121d") {
    floaters.push({ x, y, text, color, age: 0, life: 0.8 });
  }

  function triggerTurbo() {
    if (!running || !activeView || caughtFreeze > 0) return;
    window.SFX.unlock();
    if (turboEnergy < 0.35 || turboActive > 0) return;
    turboActive = 1.6;
    turboEnergy = Math.max(0, turboEnergy - 0.48);
    window.SFX.shield();
    burst(skier.x, getSkierY() + 18, "#00b8d9", 10);
    addFloater(skier.x, getSkierY() - 40, "2-MIN BOOST!", "#00b8d9");
    if (bear.active) {
      bear.gap = Math.min(265, bear.gap + 42);
    }
    updateHUD();
  }

  function spawnObstacle() {
    const pad = 28;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    const roll = Math.random();
    if (roll < 0.46) {
      obstacles.push({ kind: "tree", x, y: H + 60, r: 21, scale: 0.88 + Math.random() * 0.32 });
    } else if (roll < 0.65) {
      obstacles.push({ kind: "rock", x, y: H + 40, r: 18 });
    } else if (roll < 0.80) {
      obstacles.push({ kind: "cone", x, y: H + 40, r: 16 });
    } else if (roll < 0.91) {
      obstacles.push({ kind: "shoebox", x, y: H + 44, r: 20 });
    } else {
      obstacles.push({ kind: "boat", x, y: H + 48, r: 22 });
    }
  }

  function spawnPickup() {
    const pad = 34;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    const roll = Math.random();
    if (roll < 0.38) {
      pickups.push({ kind: "star", x, y: H + 40, r: 19, icon: "⭐", pts: 50, label: "+50", bg: "#fff4c7" });
    } else if (roll < 0.64) {
      pickups.push({ kind: "wine", x, y: H + 40, r: 19, icon: "🥫", pts: 35, label: "NO CORK!", bg: "#fde7f3" });
    } else if (roll < 0.84) {
      pickups.push({ kind: "pizza", x, y: H + 40, r: 19, icon: "🍕", pts: 40, label: "+40", bg: "#ffe8d6" });
    } else {
      pickups.push({ kind: "permit", x, y: H + 40, r: 20, icon: "🏖️", pts: 60, label: "PERMIT!", bg: "#dcf7fc" });
    }
  }

  function spawnRamp() {
    const pad = 54;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    ramps.push({ x, y: H + 46, w: 54, h: 24, used: false });
  }

  function resetState() {
    score = 0;
    bonus = 0;
    distM = 0;
    elapsed = 0;
    speedY = 235;
    scrollY = 0;
    shakeTime = 0;
    turboEnergy = 1.0;
    turboActive = 0;
    stumbleTimer = 0;
    jumpAir = 0;
    jumpCooldown = 0;
    caughtFreeze = 0;
    caughtDone = false;

    skier.x = W / 2;
    skier.vx = 0;
    skier.targetX = null;
    skier.angle = 0;

    bear.active = false;
    bear.x = W / 2;
    bear.y = -90;
    bear.gap = 205;
    bear.anim = 0;
    bear.alertTimer = 0;

    obstacles = [];
    pickups = [];
    ramps = [];
    tracks = [];
    particles = [];
    floaters = [];
    spawnObsTimer = 0.35;
    spawnPickTimer = 1.0;
    spawnRampTimer = 2.6;
    if (!snowflakes.length) initSnow();
    refreshSteve();
    updateHUD();
  }

  function showGameOver() {
    running = false;
    caughtDone = true;
    const finalScore = Math.floor(score);
    const isBest = window.ArcadeApp.recordBest("ski", finalScore);
    const steve = window.STEVE_DATA.getSteve(window.ArcadeApp.getSteveId());

    overKickerEl.textContent = isBest ? "NEW PERSONAL BEST!" : "BEAR GOT STEVE!";
    overSceneEl.src = steve.scene;
    finalScoreEl.textContent = String(finalScore);
    finalDistEl.textContent = `${Math.floor(distM)}m`;
    finalBestEl.textContent = String(window.ArcadeApp.getBest("ski"));
    overQuoteEl.textContent =
      distM >= 650
        ? `Outran the Frederick Bear for ${Math.floor(distM - BEAR_TRIGGER_M)}m while texting!`
        : "Spotted by @baltimoresun & @fox5dc—Steve never looked up from his phone.";
    overOverlay.hidden = false;
    updateHUD();
  }

  function step(dt) {
    // Animate ambient snow always
    for (const sf of snowflakes) {
      sf.x += sf.vx * dt;
      sf.y += sf.vy * dt * (running ? 1.4 : 0.6);
      if (sf.y > H + 10) {
        sf.y = -10;
        sf.x = Math.random() * W;
      }
      if (sf.x < -10) sf.x = W + 10;
      if (sf.x > W + 10) sf.x = -10;
    }

    if (!running) return;

    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    // Chomp freeze-frame before Game Over card
    if (caughtFreeze > 0) {
      caughtFreeze -= dt;
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.age += dt;
        if (pt.age >= pt.life) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }
      if (caughtFreeze <= 0 && !caughtDone) {
        showGameOver();
      }
      return;
    }

    elapsed += dt;
    if (stumbleTimer > 0) stumbleTimer = Math.max(0, stumbleTimer - dt);
    if (jumpCooldown > 0) jumpCooldown = Math.max(0, jumpCooldown - dt);
    if (jumpAir > 0) jumpAir = Math.max(0, jumpAir - dt);
    if (turboActive > 0) turboActive = Math.max(0, turboActive - dt);
    else turboEnergy = Math.min(1, turboEnergy + dt * 0.14);

    // Downhill speed calculation
    const baseTarget = 235 + Math.min(200, distM * 0.17);
    let curSpeed = baseTarget;
    if (stumbleTimer > 0) curSpeed *= 0.42;
    else if (turboActive > 0) curSpeed *= 1.52;
    else if (jumpAir > 0) curSpeed *= 1.24;
    speedY += (curSpeed - speedY) * Math.min(1, dt * 8);

    const dy = speedY * dt;
    scrollY += dy;
    distM += dy * 0.11;
    score = distM + bonus;

    // Horizontal steering
    const steerMax = W < 480 ? 310 : 380;
    let desiredVx = 0;
    if (keys.left && !keys.right) desiredVx = -steerMax;
    else if (keys.right && !keys.left) desiredVx = steerMax;
    else if (skier.targetX !== null) {
      const diff = skier.targetX - skier.x;
      if (Math.abs(diff) > 4) {
        desiredVx = Math.max(-steerMax, Math.min(steerMax, diff * 7.5));
      }
    }
    if (stumbleTimer > 0) desiredVx *= 0.25;
    skier.vx += (desiredVx - skier.vx) * Math.min(1, dt * 14);
    skier.x = Math.max(30, Math.min(W - 30, skier.x + skier.vx * dt));
    skier.angle = Math.max(-1, Math.min(1, skier.vx / steerMax));

    const sy = getSkierY();

    // Leave carved twin ski tracks on snow!
    if (jumpAir <= 0 && stumbleTimer <= 0) {
      tracks.push({ x: skier.x, y: sy + 18, angle: skier.angle });
    }
    for (let i = tracks.length - 1; i >= 0; i--) {
      tracks[i].y -= dy;
      if (tracks[i].y < -30) tracks.splice(i, 1);
    }

    // Spawners
    spawnObsTimer -= dt;
    if (spawnObsTimer <= 0) {
      spawnObstacle();
      const density = Math.max(0.24, 0.56 - distM * 0.00028);
      spawnObsTimer = density + Math.random() * 0.22;
    }
    spawnPickTimer -= dt;
    if (spawnPickTimer <= 0) {
      spawnPickup();
      spawnPickTimer = 1.45 + Math.random() * 1.1;
    }
    spawnRampTimer -= dt;
    if (spawnRampTimer <= 0) {
      spawnRamp();
      spawnRampTimer = 4.2 + Math.random() * 2.4;
    }

    // Trigger Downtown Frederick Bear Watch!
    if (!bear.active && distM >= BEAR_TRIGGER_M) {
      bear.active = true;
      bear.x = skier.x + (Math.random() > 0.5 ? 55 : -55);
      bear.gap = 195;
      bear.alertTimer = 4.2;
      window.SFX.oops();
      addFloater(W / 2, 110, "BEAR WATCH!", "#ff3b30");
    }

    if (bear.active) {
      bear.anim += dt * 11;
      if (bear.alertTimer > 0) bear.alertTimer = Math.max(0, bear.alertTimer - dt);

      // Bear closes in faster as distance grows; stumble gives bear a big surge!
      let gapDelta = -(12 + Math.min(24, (distM - BEAR_TRIGGER_M) * 0.028));
      if (stumbleTimer > 0) gapDelta -= 95;
      if (turboActive > 0) gapDelta += 44;
      if (jumpAir > 0) gapDelta += 26;
      bear.gap = Math.max(0, Math.min(265, bear.gap + gapDelta * dt));

      bear.x += (skier.x - bear.x) * Math.min(1, dt * (stumbleTimer > 0 ? 5.0 : 2.6));
      bear.y = sy - bear.gap;

      // Bear caught Steve!
      if (bear.gap <= 22 && jumpAir <= 0) {
        caughtFreeze = 0.85;
        shakeTime = 0.45;
        window.SFX.hit();
        window.SFX.over();
        burst(skier.x, sy, "#ffffff", 20);
        burst(skier.x, sy, "#ff5c35", 10);
        addFloater(skier.x, sy - 38, "CHOMP!", "#ff3b30");
        return;
      }
    }

    // Ramps
    for (let i = ramps.length - 1; i >= 0; i--) {
      const r = ramps[i];
      r.y -= dy;
      if (r.y < -60) { ramps.splice(i, 1); continue; }
      if (!r.used && jumpAir <= 0 && stumbleTimer <= 0) {
        if (Math.abs(r.x - skier.x) < r.w * 0.56 && Math.abs(r.y - (sy + 14)) < 22) {
          r.used = true;
          jumpAir = jumpDur;
          jumpCooldown = 0.25;
          bonus += 50;
          window.SFX.jump();
          burst(skier.x, sy + 18, "#ffc629", 10);
          addFloater(skier.x, sy - 36, "+50 AIR!", "#e6a800");
        }
      }
    }

    // Obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.y -= dy;
      if (o.y < -80) { obstacles.splice(i, 1); continue; }
      if (jumpAir <= 0 && stumbleTimer <= 0) {
        const d = Math.hypot(o.x - skier.x, o.y - (sy + 10));
        if (d < o.r + 16) {
          stumbleTimer = 0.72;
          shakeTime = 0.22;
          turboActive = 0;
          window.SFX.hit();
          burst(o.x, o.y, "#ffffff", 14);
          burst(o.x, o.y, "#ff5c35", 6);
          addFloater(skier.x, sy - 30, bear.active ? "WHOA! BEAR!" : "BONK!", "#ff5c35");
          obstacles.splice(i, 1);
        }
      }
    }

    // Pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.y -= dy;
      if (p.y < -60) { pickups.splice(i, 1); continue; }
      const d = Math.hypot(p.x - skier.x, p.y - sy);
      if (d < p.r + 28) {
        bonus += p.pts;
        if (p.kind === "permit") {
          turboEnergy = Math.min(1, turboEnergy + 0.55);
          window.SFX.shield();
          burst(p.x, p.y, "#00b8d9", 10);
          addFloater(p.x, p.y - 12, p.label, "#00b8d9");
        } else {
          window.SFX.gold();
          burst(p.x, p.y, "#ffc629", 9);
          addFloater(p.x, p.y - 12, p.label, "#e6a800");
        }
        pickups.splice(i, 1);
      }
    }

    // Particles & Floaters
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.age += dt;
      if (pt.age >= pt.life) { particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.age += dt;
      if (f.age >= f.life) { floaters.splice(i, 1); continue; }
      f.y -= 48 * dt;
    }

    updateHUD();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSlope() {
    ctx.fillStyle = "#f4f9ff";
    ctx.fillRect(0, 0, W, H);

    // Soft snow contour stripes scrolling upward
    const bandH = 120;
    const offset = -(scrollY % bandH);
    ctx.fillStyle = "rgba(186, 224, 255, 0.28)";
    for (let y = offset; y < H + bandH; y += bandH) {
      ctx.beginPath();
      ctx.ellipse(W * 0.25, y, W * 0.28, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(W * 0.78, y + 58, W * 0.24, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distance markers every 100m on left margin
    const pxPer100m = 100 / 0.11;
    const firstMark = Math.floor(distM / 100) * 100;
    ctx.save();
    ctx.font = "800 10px 'DM Sans', sans-serif";
    ctx.fillStyle = "rgba(20, 18, 29, 0.34)";
    for (let m = firstMark; m <= firstMark + 200; m += 100) {
      if (m <= 0) continue;
      const my = getSkierY() + (m - distM) / 0.11;
      if (my > 10 && my < H - 10) {
        ctx.fillText(m === BEAR_TRIGGER_M ? "🐻 300m" : `${m}m`, 10, my);
      }
    }
    ctx.restore();

    // Twin carved ski tracks
    if (tracks.length > 1) {
      ctx.save();
      ctx.strokeStyle = "rgba(125, 173, 214, 0.55)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (const side of [-8, 8]) {
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < tracks.length; i++) {
          const t = tracks[i];
          const prev = tracks[i - 1];
          const tx = t.x + side;
          if (!started || (prev && Math.abs(t.y - prev.y) > 40)) {
            ctx.moveTo(tx, t.y);
            started = true;
          } else {
            ctx.lineTo(tx, t.y);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Speed lines during Turbo boost
    if (turboActive > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(0, 184, 217, 0.32)";
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 8; i++) {
        const lx = ((i * 97 + scrollY * 0.2) % W);
        const ly = ((i * 131 - scrollY * 1.4) % H + H) % H;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly + 46);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawRamp(r) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 2.5;
    // Striped rainbow ski jump ramp
    const colors = ["#ff5c35", "#ffc629", "#00b8d9", "#22c55e"];
    const sw = r.w / colors.length;
    for (let i = 0; i < colors.length; i++) {
      ctx.fillStyle = colors[i];
      ctx.fillRect(-r.w / 2 + i * sw, -r.h / 2, sw + 0.5, r.h);
    }
    roundRect(-r.w / 2, -r.h / 2, r.w, r.h, 5);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "800 9px 'DM Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("JUMP", 0, 3);
    ctx.restore();
  }

  function drawObstacle(o) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 2.6;

    // Ground shadow
    ctx.fillStyle = "rgba(20, 18, 29, 0.14)";
    ctx.beginPath();
    ctx.ellipse(2, 16, o.r * 0.9, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (o.kind === "tree") {
      const s = o.scale || 1;
      ctx.scale(s, s);
      ctx.fillStyle = "#6c4829";
      ctx.fillRect(-5, 4, 10, 13);
      ctx.strokeRect(-5, 4, 10, 13);

      // Layered comic evergreen
      ctx.fillStyle = "#1f9d55";
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(22, 6);
      ctx.lineTo(-22, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#28b865";
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.lineTo(16, -14);
      ctx.lineTo(-16, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Snow cap
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.lineTo(8, -29);
      ctx.lineTo(0, -32);
      ctx.lineTo(-8, -29);
      ctx.closePath();
      ctx.fill();
    } else if (o.kind === "rock") {
      ctx.fillStyle = "#7c8594";
      ctx.beginPath();
      ctx.ellipse(0, 2, 19, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.ellipse(-2, -5, 11, 5, -0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.kind === "cone") {
      ctx.fillStyle = "#ff5c35";
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(14, 11);
      ctx.lineTo(-14, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.fillRect(-6, -4, 12, 5);
    } else if (o.kind === "shoebox") {
      ctx.fillStyle = "#ff7d3b";
      roundRect(-19, -15, 38, 30, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.fillRect(-13, -3, 26, 12);
      ctx.fillStyle = "#14121d";
      ctx.font = "800 8px 'DM Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SZ 11", 0, 6);
    } else {
      // Carroll Creek Solstice glowing holiday boat!
      ctx.fillStyle = "#fff";
      roundRect(-22, 0, 44, 14, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#00b8d9";
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(14, -2);
      ctx.lineTo(-1, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fairy lights
      ctx.fillStyle = "#ffc629";
      for (const lx of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.arc(lx, 7, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawPickup(p, nowSec) {
    const bob = Math.sin(nowSec * 6 + p.x * 0.05) * 3;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = p.bg;
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = "18px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(p.icon, 0, 1);
    ctx.restore();
  }

  function drawSkier(nowSec) {
    const sy = getSkierY();
    const airRatio = jumpAir > 0 ? Math.sin((jumpAir / jumpDur) * Math.PI) : 0;
    const lift = airRatio * 46;
    const scale = 1 + airRatio * 0.25;

    // Ground shadow
    ctx.save();
    ctx.fillStyle = "rgba(20, 18, 29, 0.22)";
    ctx.beginPath();
    ctx.ellipse(skier.x, sy + 20, 24 * (1 - airRatio * 0.25), 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(skier.x, sy - lift);
    const tilt = stumbleTimer > 0 ? Math.sin(nowSec * 28) * 0.35 : skier.angle * 0.24;
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    // Twin comic skis sticking out underneath!
    ctx.fillStyle = turboActive > 0 ? "#00b8d9" : "#14121d";
    for (const sx of [-10, 10]) {
      ctx.save();
      ctx.translate(sx, 22);
      ctx.rotate(skier.angle * 0.14);
      roundRect(-4.5, -18, 9, 32, 4);
      ctx.fill();
      ctx.restore();
    }

    // Steve sticker card
    const w = 52;
    const h = 52;
    ctx.fillStyle = "#14121d";
    roundRect(-w / 2 + 3, -h / 2 + 3, w, h, 14);
    ctx.fill();
    ctx.fillStyle = turboActive > 0 ? "#00b8d9" : stumbleTimer > 0 ? "#ff5c35" : "#ffffff";
    roundRect(-w / 2, -h / 2, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 3;
    ctx.stroke();

    const im = getSprite(window.ArcadeApp.getSteveId());
    if (im.complete && im.naturalWidth > 0) {
      ctx.save();
      roundRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 11);
      ctx.clip();
      ctx.drawImage(im, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBear() {
    if (!bear.active) return;
    const stride = Math.sin(bear.anim) * 8;
    const armWave = Math.cos(bear.anim) * 0.35;

    ctx.save();
    ctx.translate(bear.x, bear.y);
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 3;

    // Shadow
    ctx.fillStyle = "rgba(20, 18, 29, 0.2)";
    ctx.beginPath();
    ctx.ellipse(0, 32, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pumping arms
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 28, -4);
      ctx.rotate(side * (0.65 + armWave));
      ctx.fillStyle = "#5c3a21";
      roundRect(-9, -6, 18, 30, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Legs
    for (const [side, dy] of [[-1, stride], [1, -stride]]) {
      ctx.fillStyle = "#4d2f1a";
      roundRect(side * 14 - 9, 14 + dy * 0.4, 18, 20, 7);
      ctx.fill();
      ctx.stroke();
    }

    // Round body
    ctx.fillStyle = "#6e472b";
    ctx.beginPath();
    ctx.ellipse(0, 4, 30, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Red BEAR WATCH scarf!
    ctx.fillStyle = "#ff3b30";
    roundRect(-22, -16, 44, 11, 5);
    ctx.fill();
    ctx.stroke();

    // Ears
    for (const ex of [-17, 17]) {
      ctx.fillStyle = "#6e472b";
      ctx.beginPath();
      ctx.arc(ex, -36, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#a67550";
      ctx.beginPath();
      ctx.arc(ex, -36, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    ctx.fillStyle = "#7c5132";
    ctx.beginPath();
    ctx.arc(0, -24, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Snout
    ctx.fillStyle = "#c9a07a";
    ctx.beginPath();
    ctx.ellipse(0, -18, 10, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#14121d";
    ctx.beginPath();
    ctx.arc(0, -21, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Goofy determined eyes
    for (const ex of [-8, 8]) {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(ex, -28, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#14121d";
      ctx.beginPath();
      ctx.arc(ex, -27, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mini pill above Bear when close
    if (bear.gap < 110 && caughtFreeze <= 0) {
      ctx.fillStyle = "#ff3b30";
      roundRect(-34, -64, 68, 17, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = "800 9px 'DM Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("CHOMP! →", 0, -52.5);
    }

    // If Steve was caught, Bear holds a little smartphone triumphantly!
    if (caughtFreeze > 0) {
      ctx.fillStyle = "#14121d";
      roundRect(24, -18, 14, 22, 3);
      ctx.fill();
      ctx.fillStyle = "#00b8d9";
      ctx.fillRect(26, -15, 10, 15);
    }
    ctx.restore();
  }

  function drawBearBanner() {
    if (!bear.active || bear.alertTimer <= 0) return;
    const pulse = Math.sin(elapsed * 14) > 0;
    ctx.save();
    ctx.fillStyle = pulse ? "#dc2626" : "#b91c1c";
    ctx.fillRect(0, 0, W, 30);
    ctx.fillStyle = "#14121d";
    ctx.fillRect(0, 28, W, 3);
    ctx.fillStyle = "#fff";
    ctx.font = "800 11px 'DM Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🐻 BREAKING · @baltimoresun · BEAR WATCH IN DOWNTOWN FREDERICK!", W / 2, 14);
    ctx.restore();
  }

  function render(nowMs) {
    const nowSec = nowMs * 0.001;
    ctx.save();
    if (shakeTime > 0) {
      const m = shakeTime * 16;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    drawSlope();

    for (const r of ramps) drawRamp(r);
    for (const p of pickups) drawPickup(p, nowSec);
    // Draw obstacles behind skier, then skier, then obstacles below skier for crisp depth
    const sy = getSkierY();
    for (const o of obstacles) if (o.y <= sy + 12) drawObstacle(o);
    drawBear();
    drawSkier(nowSec);
    for (const o of obstacles) if (o.y > sy + 12) drawObstacle(o);

    // Snowflakes
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (const sf of snowflakes) {
      ctx.beginPath();
      ctx.arc(sf.x, sf.y, sf.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particles
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = 1 - pt.age / pt.life;
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = "#14121d";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Floaters
    for (const f of floaters) {
      ctx.save();
      ctx.globalAlpha = 1 - f.age / f.life;
      ctx.font = "800 13px 'Bungee', sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    drawBearBanner();
    ctx.restore();
  }

  function loop(nowMs) {
    if (!activeView) return;
    if (!lastTime) lastTime = nowMs;
    const dt = Math.min(0.05, (nowMs - lastTime) * 0.001);
    lastTime = nowMs;
    step(dt);
    render(nowMs);
    rafId = requestAnimationFrame(loop);
  }

  function startRun() {
    window.SFX.unlock();
    window.SFX.tap();
    resetState();
    startOverlay.hidden = true;
    overOverlay.hidden = true;
    running = true;
  }

  // Buttons & Controls
  document.getElementById("btn-ski-start").addEventListener("click", startRun);
  document.getElementById("btn-ski-retry").addEventListener("click", startRun);
  document.getElementById("btn-ski-share").addEventListener("click", () => {
    window.ArcadeApp.shareText(
      `Bear Watch SkiFree: ${Math.floor(score)} pts (${Math.floor(distM)}m down the slope!) ⛷️🐻 — can you outrun the Frederick Bear?`
    );
  });

  function bindHold(el, keyName) {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); keys[keyName] = true; skier.targetX = null; el.classList.add("active"); });
    const release = () => { keys[keyName] = false; el.classList.remove("active"); };
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("pointerleave", release);
  }
  bindHold(btnLeft, "left");
  bindHold(btnRight, "right");
  btnTurbo.addEventListener("pointerdown", (e) => { e.preventDefault(); triggerTurbo(); });

  // Direct canvas drag steering
  let dragging = false;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".stage-overlay")) return;
    e.preventDefault();
    dragging = true;
    const rect = canvas.getBoundingClientRect();
    skier.targetX = e.clientX - rect.left;
  });
  stage.addEventListener("pointermove", (e) => {
    if (!running) return;
    if (dragging || e.pointerType === "mouse") {
      const rect = canvas.getBoundingClientRect();
      skier.targetX = e.clientX - rect.left;
    }
  });
  window.addEventListener("pointerup", () => { dragging = false; });

  window.addEventListener("keydown", (e) => {
    if (!activeView) return;
    if (e.code === "ArrowLeft" || e.code === "KeyA") { keys.left = true; skier.targetX = null; }
    if (e.code === "ArrowRight" || e.code === "KeyD") { keys.right = true; skier.targetX = null; }
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      if (!running && (!startOverlay.hidden || !overOverlay.hidden)) startRun();
      else triggerTurbo();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
  });
  window.addEventListener("resize", () => { if (activeView) resize(); });

  preload();

  window.SkiGame = {
    enter() {
      activeView = true;
      running = false;
      startOverlay.hidden = false;
      overOverlay.hidden = true;
      resize();
      resetState();
      lastTime = 0;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave() {
      activeView = false;
      running = false;
      keys.left = false;
      keys.right = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    },
    onSteveChange() {
      refreshSteve();
    },
  };
})();

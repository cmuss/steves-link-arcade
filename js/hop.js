/* Game 01: Link Hop — Mid-Atlantic Bike Trail featuring full-body Bike Steve (w/ bicyclist gloves!) */
(function () {
  const canvas = document.getElementById("hop-canvas");
  const stage = document.getElementById("hop-stage");
  const ctx = canvas.getContext("2d");

  const startOverlay = document.getElementById("hop-start-overlay");
  const overOverlay = document.getElementById("hop-over-overlay");
  const scoreEl = document.getElementById("hop-score");
  const bestEl = document.getElementById("hop-best");
  const zoneEl = document.getElementById("hop-zone");
  const finalScoreEl = document.getElementById("hop-final-score");
  const finalBestEl = document.getElementById("hop-final-best");
  const overQuoteEl = document.getElementById("hop-over-quote");
  const overKickerEl = document.getElementById("hop-over-kicker");
  const btnDuck = document.getElementById("btn-hop-duck");
  const btnJump = document.getElementById("btn-hop-jump");

  let W = 640, H = 360, dpr = 1;
  let rafId = null, lastTime = 0;
  let activeView = false, running = false;

  let score = 0, distance = 0, bonus = 0, speed = 300;
  let groundY = 300, scrollX = 0;
  let spawnTimer = 1.0, pickupTimer = 2.4;
  let shakeTime = 0, shield = false, invulnTimer = 0, ducking = false;
  let lastHitReason = "UNREAD COLLISION";
  let landmarkIdx = 0;
  let bannerText = "";
  let bannerTimer = 0;
  let lastLandmarkName = "Baker Park";
  let wheelSpin = 0;

  const STAGE_SPAN = 110; // score points per landmark

  const player = { x: 76, y: 0, w: 92, h: 98, vy: 0, onGround: true, squash: 0 };
  let obstacles = [], pickups = [], particles = [], floaters = [], clouds = [];

  const bikeImg = new Image();
  bikeImg.src = "assets/sprites-full/bike.webp";

  function curLandmark() {
    const arr = window.STEVE_DATA.landmarks;
    return arr[Math.floor(score / STAGE_SPAN) % arr.length];
  }

  function initBg() {
    clouds = [];
    for (let i = 0; i < 5; i++) {
      clouds.push({ x: Math.random() * W, y: 40 + Math.random() * 82, s: 0.72 + Math.random() * 0.6 });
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

    groundY = H - 54;
    player.x = W < 500 ? 34 : 78;
    player.w = W < 500 ? 82 : 96;
    player.h = W < 500 ? 87 : 102;
    if (player.onGround || player.y > groundY) player.y = groundY;
    if (!clouds.length) initBg();
  }

  function updateHUD() {
    const lm = curLandmark();
    scoreEl.textContent = String(Math.floor(score));
    bestEl.textContent = String(window.ArcadeApp.getBest("hop"));
    if (zoneEl) zoneEl.textContent = lm.name;
  }

  function resetState() {
    score = 0; distance = 0; bonus = 0;
    speed = W < 500 ? 275 : 320;
    spawnTimer = 1.1; pickupTimer = 2.1;
    shakeTime = 0; shield = false; invulnTimer = 0; ducking = false;
    landmarkIdx = 0; lastLandmarkName = window.STEVE_DATA.landmarks[0].name;
    bannerText = `NOW RIDING: ${lastLandmarkName.toUpperCase()}`;
    bannerTimer = 2.4;
    player.y = groundY; player.vy = 0; player.onGround = true; player.squash = 0;
    obstacles = []; pickups = []; particles = []; floaters = [];
    lastHitReason = "BIKE TRAIL BONK!";
    updateHUD();
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 60, r: 3 + Math.random() * 4, color, life: 0.45 + Math.random() * 0.2, age: 0 });
    }
  }

  function addFloater(x, y, text, color = "#14121d") {
    floaters.push({ x, y, text, color, age: 0, life: 0.85 });
  }

  function jump() {
    if (!running || !activeView) return;
    window.SFX.unlock();
    if (player.onGround) {
      player.vy = -(W < 500 ? 600 : 640);
      player.onGround = false;
      player.squash = -0.16;
      window.SFX.jump();
      burst(player.x + player.w * 0.35, groundY, "#fff", 6);
    }
  }

  function setDuck(val) {
    ducking = val;
    btnDuck.classList.toggle("active", val);
    if (val && running && !player.onGround && player.vy < 340) player.vy = 560;
  }

  function spawnObstacle() {
    const lm = curLandmark();
    const allowAir = score > 80;
    if (allowAir && Math.random() > 0.72) {
      const d = lm.ducks[0];
      obstacles.push({
        isDuck: true, kind: "duck", landmark: lm.id,
        x: W + 28, y: groundY - 56 - 44, w: 124, h: 44,
        label: d.label, sub: d.sub,
        reason: `CLOTHESLINED AT ${lm.name.toUpperCase()}!`,
      });
    } else {
      const j = lm.jumps[Math.floor(Math.random() * lm.jumps.length)];
      obstacles.push({
        isDuck: false, kind: j.kind, landmark: lm.id,
        x: W + 24, y: groundY - j.h, w: j.w, h: j.h,
        label: j.label,
        reason: `BONKED ${j.label} AT ${lm.name.toUpperCase()}!`,
      });
    }
  }

  function spawnPickup() {
    const roll = Math.random();
    const y = Math.random() > 0.45 ? groundY - 128 : groundY - 82;
    if (roll < 0.24 && !shield) {
      pickups.push({ kind: "shield", x: W + 24, y, r: 19, icon: "🏖️", pts: 40, label: "PERMIT SHIELD!" });
    } else if (roll < 0.56) {
      pickups.push({ kind: "star", x: W + 24, y, r: 19, icon: "⭐", pts: 50, label: "+50" });
    } else if (roll < 0.80) {
      pickups.push({ kind: "wine", x: W + 24, y, r: 19, icon: "🥫", pts: 35, label: "NO CORK!" });
    } else {
      pickups.push({ kind: "pizza", x: W + 24, y, r: 19, icon: "🍕", pts: 25, label: "+25" });
    }
  }

  function getPlayerBox() {
    const curH = ducking && player.onGround ? Math.round(player.h * 0.62) : player.h;
    const curW = ducking && player.onGround ? Math.round(player.w * 1.06) : player.w;
    return {
      x: player.x + 18,
      y: player.y - curH + 16,
      w: curW - 36,
      h: curH - 22,
      drawX: player.x,
      drawY: player.y - curH,
      drawW: curW,
      drawH: curH,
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
    overQuoteEl.textContent = `Made it all the way to ${lm.name} (${lm.region}) without dropping his phone!`;
    overOverlay.hidden = false;
    updateHUD();
  }

  function step(dt) {
    if (!running) { scrollX += 42 * dt; wheelSpin += dt * 4; return; }
    const maxSpeed = W < 500 ? 545 : 640;
    speed = Math.min(maxSpeed, speed + dt * 9.0);
    scrollX += speed * dt;
    wheelSpin += (speed / 28) * dt;
    distance += speed * dt * 0.045;
    score = distance + bonus;
    if (invulnTimer > 0) invulnTimer -= dt;
    if (shakeTime > 0) shakeTime -= dt;
    if (bannerTimer > 0) bannerTimer -= dt;

    // Landmark transition check!
    const newIdx = Math.floor(score / STAGE_SPAN) % window.STEVE_DATA.landmarks.length;
    if (newIdx !== landmarkIdx) {
      landmarkIdx = newIdx;
      const lm = window.STEVE_DATA.landmarks[newIdx];
      lastLandmarkName = lm.name;
      bannerText = `ENTERING: ${lm.name.toUpperCase()} (${lm.region})`;
      bannerTimer = 2.8;
      window.SFX.coin();
      addFloater(W / 2, 108, lm.name.toUpperCase() + "!", "#ffc629");
    }

    const gravity = 1650;
    player.vy += gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= groundY) {
      if (!player.onGround) {
        player.squash = 0.14;
        burst(player.x + player.w * 0.45, groundY, "#ffe08a", 5);
      }
      player.y = groundY; player.vy = 0; player.onGround = true;
    }
    player.squash *= Math.pow(0.05, dt);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      const baseGap = Math.max(0.8, 1.65 - (speed - 290) * 0.0022);
      spawnTimer = baseGap + Math.random() * 0.52;
    }
    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      spawnPickup();
      pickupTimer = 2.0 + Math.random() * 1.8;
    }

    for (const c of clouds) {
      c.x -= speed * 0.1 * dt;
      if (c.x < -100) { c.x = W + 40 + Math.random() * 80; c.y = 34 + Math.random() * 80; }
    }

    const pBox = getPlayerBox();
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= speed * dt;
      if (o.x + o.w < -40) { obstacles.splice(i, 1); continue; }
      const oBox = { x: o.x + 6, y: o.y + 6, w: o.w - 12, h: o.h - 10 };
      if (invulnTimer <= 0 && hits(pBox, oBox)) {
        if (shield) {
          shield = false; invulnTimer = 0.85; shakeTime = 0.18;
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
      const kBox = { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
      if (hits(pBox, kBox)) {
        bonus += p.pts;
        if (p.kind === "shield") { shield = true; window.SFX.shield(); burst(p.x, p.y, "#00b8d9", 12); addFloater(p.x, p.y - 12, p.label, "#00b8d9"); }
        else { window.SFX.gold(); burst(p.x, p.y, "#ffc629", 10); addFloater(p.x, p.y - 12, p.label, "#d97706"); }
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
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawParallaxScenery(lm) {
    // 1. Sky gradient
    const g = ctx.createLinearGradient(0, 0, 0, groundY);
    g.addColorStop(0, lm.skyTop);
    g.addColorStop(1, lm.skyBot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, groundY);

    // 2. SUN / MOON FIRST (drawn BEHIND clouds so clouds cleanly pass in front!)
    const night = lm.id === "wilmington";
    ctx.save();
    ctx.fillStyle = night ? "#fff6c2" : "#ffc629";
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(W - 72, 54, night ? 19 : 25, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    // 3. Clouds / stars
    if (night) {
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      for (let i = 0; i < 16; i++) {
        const sx = ((i * 83 - scrollX * 0.04) % W + W) % W;
        const sy = 18 + (i * 37) % 90;
        ctx.beginPath(); ctx.arc(sx, sy, (i % 2) + 1.5, 0, Math.PI * 2); ctx.fill();
      }
      // Sparkling drone constellation!
      ctx.fillStyle = "#38bdf8";
      const dx = ((W * 0.52 - scrollX * 0.08) % W + W) % W;
      for (const [ox, oy, c] of [[0,0,"#ffc629"],[-18,16,"#22c55e"],[18,16,"#22c55e"],[-30,34,"#f472b6"],[0,34,"#38bdf8"],[30,34,"#f472b6"]]) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(dx + ox, 44 + oy, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (const c of clouds) {
        ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s);
        ctx.fillStyle = "rgba(255,255,255,0.88)";
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.arc(16, -6, 19, 0, Math.PI * 2); ctx.arc(34, 0, 14, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // 4. Landmark-specific Midground Parallax Silhouettes!
    const tileW = 240;
    const off = -(scrollX * 0.25) % tileW;
    ctx.save();
    for (let x = off - tileW; x < W + tileW; x += tileW) {
      if (lm.id === "baker") {
        // Green hills + wooden footbridge + weeping willow
        ctx.fillStyle = "rgba(74,124,89,0.28)";
        ctx.beginPath(); ctx.ellipse(x + 60, groundY, 90, 48, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "rgba(120,82,48,0.25)";
        ctx.fillRect(x + 150, groundY - 56, 56, 56);
        ctx.beginPath(); ctx.moveTo(x + 140, groundY - 56); ctx.lineTo(x + 178, groundY - 82); ctx.lineTo(x + 216, groundY - 56); ctx.fill();
      } else if (lm.id === "downtown") {
        // Clustered Frederick church spires & historic brick rowhouses
        ctx.fillStyle = "rgba(146,64,14,0.2)";
        ctx.fillRect(x + 16, groundY - 62, 46, 62);
        ctx.fillRect(x + 66, groundY - 78, 52, 78);
        ctx.fillRect(x + 160, groundY - 54, 48, 54);
        // Classic spire!
        ctx.beginPath(); ctx.moveTo(x + 130, groundY - 50); ctx.lineTo(x + 140, groundY - 122); ctx.lineTo(x + 150, groundY - 50); ctx.fill();
      } else if (lm.id === "carroll") {
        // Water ribbon + arched brick bridge + glowing masts
        ctx.fillStyle = "rgba(2,132,199,0.22)";
        ctx.fillRect(x, groundY - 22, tileW, 22);
        ctx.fillStyle = "rgba(124,45,18,0.28)";
        ctx.fillRect(x + 40, groundY - 54, 92, 32);
        ctx.fillStyle = "rgba(255,198,41,0.55)";
        for (const lx of [52, 74, 96, 118]) { ctx.beginPath(); ctx.arc(x + lx, groundY - 48, 3, 0, Math.PI * 2); ctx.fill(); }
      } else if (lm.id === "wilmington") {
        // Tall skyline buildings
        ctx.fillStyle = "rgba(15,23,42,0.55)";
        ctx.fillRect(x + 18, groundY - 94, 42, 94);
        ctx.fillRect(x + 70, groundY - 66, 38, 66);
        ctx.fillRect(x + 124, groundY - 112, 48, 112);
        ctx.fillRect(x + 182, groundY - 72, 40, 72);
      } else if (lm.id === "rehoboth") {
        // Ocean horizon wave + striped umbrellas
        ctx.fillStyle = "rgba(14,165,233,0.32)";
        ctx.fillRect(x, groundY - 30, tileW, 30);
        ctx.fillStyle = "rgba(255,92,53,0.38)";
        ctx.beginPath(); ctx.arc(x + 75, groundY - 40, 24, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "rgba(255,198,41,0.45)";
        ctx.beginPath(); ctx.arc(x + 180, groundY - 36, 20, Math.PI, 0); ctx.fill();
      } else if (lm.id === "gettysburg") {
        // Rolling meadow + iconic obelisk monument!
        ctx.fillStyle = "rgba(82,110,72,0.28)";
        ctx.beginPath(); ctx.ellipse(x + 90, groundY, 130, 42, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "rgba(100,116,139,0.36)";
        ctx.fillRect(x + 166, groundY - 88, 16, 88);
        ctx.beginPath(); ctx.moveTo(x + 166, groundY - 88); ctx.lineTo(x + 174, groundY - 108); ctx.lineTo(x + 182, groundY - 88); ctx.fill();
      } else {
        // Hersheypark roller coaster loop & ferris wheel!
        ctx.strokeStyle = "rgba(219,39,119,0.28)";
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x + 76, groundY - 52, 42, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 120, groundY); ctx.quadraticCurveTo(x + 180, groundY - 110, x + 240, groundY); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawGround(lm) {
    ctx.fillStyle = lm.ground;
    ctx.fillRect(0, groundY, W, H - groundY);
    ctx.fillStyle = lm.stripe;
    ctx.fillRect(0, groundY, W, 6);
    ctx.fillStyle = "#14121d";
    ctx.fillRect(0, groundY - 2, W, 3);
    const off = -(scrollX % 76);
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    for (let x = off; x < W; x += 76) {
      rr(x, groundY + 24, 38, 5, 3);
      ctx.fill();
    }
  }

  function drawObstacle(o) {
    ctx.save();
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 2.8;
    if (o.isDuck) {
      ctx.fillStyle = "#14121d";
      rr(o.x + 3, o.y + 3, o.w, o.h, 11); ctx.fill();
      ctx.fillStyle = o.landmark === "hershey" ? "#db2777" : o.landmark === "rehoboth" ? "#0284c7" : "#dc2626";
      rr(o.x, o.y, o.w, o.h, 11); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "800 10.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(o.label, o.x + o.w / 2, o.y + 19);
      ctx.fillStyle = "#ffe066"; ctx.font = "800 9.5px 'DM Sans', sans-serif";
      ctx.fillText(o.sub, o.x + o.w / 2, o.y + 35);
    } else if (o.kind === "boat") {
      ctx.fillStyle = "#fff"; rr(o.x, o.y + 26, o.w, 22, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ff5c35";
      ctx.beginPath(); ctx.moveTo(o.x + o.w * 0.48, o.y); ctx.lineTo(o.x + o.w - 8, o.y + 26); ctx.lineTo(o.x + o.w * 0.48, o.y + 26); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#22c55e";
      ctx.beginPath(); ctx.moveTo(o.x + o.w * 0.44, o.y + 8); ctx.lineTo(o.x + 10, o.y + 26); ctx.lineTo(o.x + o.w * 0.44, o.y + 26); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (o.kind === "kiss") {
      ctx.fillStyle = "#a855f7";
      ctx.beginPath(); ctx.moveTo(o.x + o.w / 2, o.y); ctx.lineTo(o.x + o.w - 2, o.y + o.h); ctx.lineTo(o.x + 2, o.y + o.h); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "800 8.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("KISS", o.x + o.w / 2, o.y + o.h - 10);
    } else if (o.kind === "umbrella") {
      ctx.strokeStyle = "#14121d"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(o.x + o.w / 2, o.y + 22); ctx.lineTo(o.x + o.w / 2, o.y + o.h); ctx.stroke();
      ctx.lineWidth = 2.8; ctx.fillStyle = "#ff5c35";
      ctx.beginPath(); ctx.arc(o.x + o.w / 2, o.y + 26, o.w * 0.46, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (o.kind === "cannon") {
      ctx.fillStyle = "#334155"; rr(o.x + 4, o.y + 8, o.w - 8, 22, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#78350f"; ctx.beginPath(); ctx.arc(o.x + 24, o.y + 30, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      const col = o.kind === "sign" ? "#ffc629" : o.kind === "geese" ? "#f8fafc" : o.kind === "wall" ? "#94a3b8" : o.kind === "candy" ? "#f43f5e" : o.kind === "bench" ? "#92400e" : "#00b8d9";
      ctx.fillStyle = "#14121d"; rr(o.x + 3, o.y + 3, o.w, o.h, 9); ctx.fill();
      ctx.fillStyle = col; rr(o.x, o.y, o.w, o.h, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = (col === "#ffc629" || col === "#f8fafc") ? "#14121d" : "#fff";
      ctx.font = "800 9.5px 'DM Sans', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(o.label, o.x + o.w / 2, o.y + o.h / 2 + 3);
    }
    ctx.restore();
  }

  function drawPickup(p, nowSec) {
    const bob = Math.sin(nowSec * 6 + p.x * 0.03) * 4;
    ctx.save(); ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = p.kind === "shield" ? "#dcf7fc" : p.kind === "star" ? "#fff4c7" : "#ffe4e6";
    ctx.strokeStyle = "#14121d"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = "18px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(p.icon, 0, 1);
    ctx.restore();
  }

  function drawPlayer(nowSec) {
    const box = getPlayerBox();
    const bob = player.onGround && running ? Math.sin(nowSec * 16) * 2.5 : 0;
    const tilt = !player.onGround ? Math.max(-0.26, Math.min(0.22, player.vy * 0.00038)) : ducking ? 0.16 : 0;

    // Ground shadow
    const hr = Math.max(0.25, 1 - (groundY - player.y) / 180);
    ctx.save();
    ctx.fillStyle = "rgba(20,18,29,0.24)";
    ctx.beginPath();
    ctx.ellipse(box.drawX + box.drawW * 0.48, groundY + 3, box.drawW * 0.42 * hr, 6.5 * hr, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(box.drawX + box.drawW / 2, box.drawY + box.drawH / 2 + bob);
    ctx.rotate(tilt);
    ctx.scale(1 + player.squash, 1 - player.squash);
    if (invulnTimer > 0 && Math.floor(nowSec * 14) % 2 === 0) ctx.globalAlpha = 0.55;

    if (shield) {
      ctx.save();
      ctx.strokeStyle = "#00b8d9"; ctx.lineWidth = 4; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.arc(0, 0, box.drawW * 0.58, nowSec * 2.5, nowSec * 2.5 + Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Subtle spinning wheel motion blur arcs behind sprite wheels!
    if (running && player.onGround) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 2.5;
      for (const wx of [-box.drawW * 0.28, box.drawW * 0.28]) {
        const wy = box.drawH * 0.28;
        ctx.beginPath();
        ctx.arc(wx, wy, box.drawW * 0.14, wheelSpin, wheelSpin + 1.2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Full-body transparent Bike Trail Steve WITH bicyclist gloves!
    if (bikeImg.complete && bikeImg.naturalWidth > 0) {
      ctx.drawImage(bikeImg, -box.drawW / 2, -box.drawH / 2, box.drawW, box.drawH);
    }
    ctx.restore();
  }

  function render(nowMs) {
    const nowSec = nowMs * 0.001;
    const lm = curLandmark();
    ctx.save();
    if (shakeTime > 0) {
      const m = shakeTime * 18;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    drawParallaxScenery(lm);
    drawGround(lm);
    for (const p of pickups) drawPickup(p, nowSec);
    for (const o of obstacles) drawObstacle(o);
    drawPlayer(nowSec);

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

    // Landmark announcement banner
    if (bannerTimer > 0 && running) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, bannerTimer * 1.6);
      ctx.fillStyle = "#14121d";
      rr(W / 2 - 148, 12, 296, 28, 14); ctx.fill();
      ctx.fillStyle = "#ffc629"; ctx.font = "800 10.5px 'DM Sans', sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(bannerText, W / 2, 26);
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

  document.getElementById("btn-hop-start").addEventListener("click", startRun);
  document.getElementById("btn-hop-retry").addEventListener("click", startRun);
  document.getElementById("btn-hop-share").addEventListener("click", () => {
    window.ArcadeApp.shareText(`Bike Trail Link Hop: ${Math.floor(score)} pts (reached ${lastLandmarkName}!) 🚲🧤`);
  });

  btnJump.addEventListener("pointerdown", (e) => { e.preventDefault(); jump(); });
  btnDuck.addEventListener("pointerdown", (e) => { e.preventDefault(); setDuck(true); });
  window.addEventListener("pointerup", () => { if (ducking) setDuck(false); });
  btnDuck.addEventListener("pointercancel", () => setDuck(false));
  btnDuck.addEventListener("pointerleave", () => { if (ducking) setDuck(false); });

  let touchStartY = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".stage-overlay")) return;
    e.preventDefault(); touchStartY = e.clientY; jump();
  });
  stage.addEventListener("pointermove", (e) => { if (touchStartY !== null && e.clientY - touchStartY > 28) setDuck(true); });
  stage.addEventListener("pointerup", () => { touchStartY = null; setDuck(false); });

  window.addEventListener("keydown", (e) => {
    if (!activeView) return;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      if (!running && (!startOverlay.hidden || !overOverlay.hidden)) startRun();
      else jump();
    } else if (e.code === "ArrowDown" || e.code === "KeyS") { e.preventDefault(); setDuck(true); }
  });
  window.addEventListener("keyup", (e) => { if (e.code === "ArrowDown" || e.code === "KeyS") setDuck(false); });
  window.addEventListener("resize", () => { if (activeView) resize(); });

  window.HopGame = {
    enter() {
      activeView = true; running = false;
      startOverlay.hidden = false; overOverlay.hidden = true;
      resize(); resetState();
      lastTime = 0; if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave() {
      activeView = false; running = false; setDuck(false);
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    },
  };
})();

/* Game 1: Link Hop — Chrome Dino–style comic endless runner */
(function () {
  const canvas = document.getElementById("hop-canvas");
  const stage = document.getElementById("hop-stage");
  const ctx = canvas.getContext("2d");

  const startOverlay = document.getElementById("hop-start-overlay");
  const overOverlay = document.getElementById("hop-over-overlay");
  const scoreEl = document.getElementById("hop-score");
  const bestEl = document.getElementById("hop-best");
  const finalScoreEl = document.getElementById("hop-final-score");
  const finalBestEl = document.getElementById("hop-final-best");
  const overQuoteEl = document.getElementById("hop-over-quote");
  const overSceneEl = document.getElementById("hop-over-scene");
  const overKickerEl = document.getElementById("hop-over-kicker");
  const startAvatarEl = document.getElementById("hop-start-avatar");
  const btnDuck = document.getElementById("btn-hop-duck");
  const btnJump = document.getElementById("btn-hop-jump");

  let W = 640;
  let H = 360;
  let dpr = 1;
  let rafId = null;
  let lastTime = 0;

  let running = false;
  let activeView = false;
  let score = 0;
  let distance = 0;
  let bonus = 0;
  let speed = 300;
  let groundY = 300;
  let spawnTimer = 1.0;
  let pickupTimer = 2.4;
  let shakeTime = 0;
  let shield = false;
  let invulnTimer = 0;
  let ducking = false;
  let scrollX = 0;
  let lastHitReason = "UNREAD COLLISION";

  const player = {
    x: 78,
    y: 0,
    w: 56,
    h: 72,
    vy: 0,
    onGround: true,
    squash: 0,
  };

  let obstacles = [];
  let pickups = [];
  let particles = [];
  let floaters = [];
  let clouds = [];
  let skyline = [];

  const imgCache = {};
  const spriteCache = {};
  function getRiderImg(steveId) {
    const info = window.STEVE_DATA.getSteve(steveId);
    if (!imgCache[steveId]) {
      const im = new Image();
      im.src = info.rider;
      imgCache[steveId] = im;
    }
    if (!spriteCache[steveId]) {
      const sp = new Image();
      sp.src = info.sprite;
      spriteCache[steveId] = sp;
    }
    const rider = imgCache[steveId];
    if (rider.complete && rider.naturalWidth > 0) return rider;
    return spriteCache[steveId];
  }

  function preloadRiders() {
    for (const s of window.STEVE_DATA.steves) {
      getRiderImg(s.id);
    }
  }

  function initBg() {
    clouds = [];
    for (let i = 0; i < 5; i++) {
      clouds.push({ x: Math.random() * W, y: 36 + Math.random() * 88, s: 0.7 + Math.random() * 0.65 });
    }
    skyline = [];
    for (let i = 0; i < 12; i++) {
      skyline.push({
        x: i * 95,
        w: 44 + (i % 3) * 18,
        h: 34 + ((i * 29) % 52),
        type: i % 3,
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

    groundY = H - 52;
    player.x = W < 500 ? 52 : 84;
    player.w = W < 500 ? 50 : 58;
    player.h = W < 500 ? 64 : 74;
    if (player.onGround || player.y > groundY) {
      player.y = groundY;
    }
    if (!clouds.length) initBg();
  }

  function refreshSteve() {
    const s = window.STEVE_DATA.getSteve(window.ArcadeApp.getSteveId());
    startAvatarEl.src = s.sprite;
    getRiderImg(s.id);
  }

  function updateHUD() {
    scoreEl.textContent = String(Math.floor(score));
    bestEl.textContent = String(window.ArcadeApp.getBest("hop"));
  }

  function resetState() {
    distance = 0;
    bonus = 0;
    score = 0;
    speed = W < 500 ? 275 : 320;
    spawnTimer = 1.05;
    pickupTimer = 2.0;
    shakeTime = 0;
    shield = false;
    invulnTimer = 0;
    ducking = false;
    player.y = groundY;
    player.vy = 0;
    player.onGround = true;
    player.squash = 0;
    obstacles = [];
    pickups = [];
    particles = [];
    floaters = [];
    lastHitReason = "UNREAD COLLISION";
    refreshSteve();
    updateHUD();
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        r: 3 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.25,
        age: 0,
      });
    }
  }

  function addFloater(x, y, text, color = "#14121d") {
    floaters.push({ x, y, text, color, age: 0, life: 0.78 });
  }

  function jump() {
    if (!running || !activeView) return;
    window.SFX.unlock();
    if (player.onGround) {
      player.vy = -(W < 500 ? 590 : 625);
      player.onGround = false;
      player.squash = -0.18;
      window.SFX.jump();
      burst(player.x + player.w * 0.5, groundY, "#fff", 6);
    }
  }

  function setDuck(val) {
    ducking = val;
    btnDuck.classList.toggle("active", val);
    if (val && running && !player.onGround && player.vy < 320) {
      player.vy = 540; // snappy fast-drop!
    }
  }

  function spawnObstacle() {
    const roll = Math.random();
    const allowAir = score > 140;
    if (allowAir && roll > 0.74) {
      // High-flying URL preview card (duck under or jump over!)
      const w = 108;
      const h = 42;
      obstacles.push({
        kind: "url-card",
        x: W + 24,
        y: groundY - 46 - h,
        w,
        h,
        label: Math.random() > 0.5 ? "http://youtu.be/…" : "14-MIN VIDEO",
        reason: "CLOTHESLINED BY A LINK",
      });
    } else if (roll < 0.28) {
      obstacles.push({
        kind: "cone",
        x: W + 20,
        y: groundY - 46,
        w: 38,
        h: 46,
        reason: "CLIPPED A COACH CONE",
      });
    } else if (roll < 0.56) {
      obstacles.push({
        kind: "shoebox",
        x: W + 20,
        y: groundY - 56,
        w: 50,
        h: 56,
        label: "SIZE 11",
        reason: "TRIPPED ON SIZE 11!",
      });
    } else {
      obstacles.push({
        kind: "bubble",
        x: W + 20,
        y: groundY - 48,
        w: 76,
        h: 44,
        label: Math.random() > 0.5 ? "🔗 LINK!" : "1% LOW",
        reason: "BONKED A LINK BUBBLE",
      });
    }
  }

  function spawnPickup() {
    const roll = Math.random();
    const high = Math.random() > 0.48;
    const y = high ? groundY - 122 : groundY - 76;
    if (roll < 0.22 && !shield) {
      pickups.push({ kind: "shield", x: W + 24, y, r: 19, icon: "⚡", pts: 35, label: "CHARGED!" });
    } else if (roll < 0.56) {
      pickups.push({ kind: "star", x: W + 24, y, r: 19, icon: "⭐", pts: 50, label: "+50" });
    } else {
      pickups.push({ kind: "wifi", x: W + 24, y, r: 19, icon: "📶", pts: 25, label: "+25" });
    }
  }

  function getPlayerBox() {
    const curH = ducking && player.onGround ? Math.round(player.h * 0.58) : player.h;
    const curW = ducking && player.onGround ? Math.round(player.w * 1.12) : player.w;
    return {
      x: player.x + 8,
      y: player.y - curH + 8,
      w: curW - 16,
      h: curH - 12,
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
    const steve = window.STEVE_DATA.getSteve(window.ArcadeApp.getSteveId());

    overKickerEl.textContent = isBest ? "NEW PERSONAL BEST!" : lastHitReason;
    overSceneEl.src = steve.scene;
    finalScoreEl.textContent = String(finalScore);
    finalBestEl.textContent = String(window.ArcadeApp.getBest("hop"));
    overQuoteEl.textContent = steve.quote;
    overOverlay.hidden = false;
    updateHUD();
  }

  function step(dt) {
    if (!running) {
      scrollX += 38 * dt;
      return;
    }

    // Progressive speed ramp (capped so it stays fun & fair)
    const maxSpeed = W < 500 ? 545 : 640;
    speed = Math.min(maxSpeed, speed + dt * 9.5);
    scrollX += speed * dt;
    distance += speed * dt * 0.045;
    score = distance + bonus;
    if (invulnTimer > 0) invulnTimer -= dt;
    if (shakeTime > 0) shakeTime -= dt;

    // Player physics
    const gravity = 1650;
    player.vy += gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= groundY) {
      if (!player.onGround) {
        player.squash = 0.16;
        burst(player.x + player.w * 0.45, groundY, "#f6d27a", 5);
      }
      player.y = groundY;
      player.vy = 0;
      player.onGround = true;
    }
    player.squash *= Math.pow(0.05, dt);

    // Spawners
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      const baseGap = Math.max(0.76, 1.62 - (speed - 290) * 0.0022);
      spawnTimer = baseGap + Math.random() * 0.55;
    }
    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      spawnPickup();
      pickupTimer = 2.0 + Math.random() * 1.9;
    }

    // Clouds & skyline parallax
    for (const c of clouds) {
      c.x -= speed * 0.1 * dt;
      if (c.x < -100) {
        c.x = W + 40 + Math.random() * 80;
        c.y = 32 + Math.random() * 82;
      }
    }
    for (const b of skyline) {
      b.x -= speed * 0.24 * dt;
      if (b.x + b.w < -20) {
        b.x = W + 40 + Math.random() * 80;
      }
    }

    const pBox = getPlayerBox();

    // Update obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= speed * dt;
      if (o.x + o.w < -30) {
        obstacles.splice(i, 1);
        continue;
      }
      const oBox = { x: o.x + 6, y: o.y + 6, w: o.w - 12, h: o.h - 10 };
      if (invulnTimer <= 0 && hits(pBox, oBox)) {
        if (shield) {
          shield = false;
          invulnTimer = 0.85;
          shakeTime = 0.18;
          window.SFX.pop();
          burst(o.x + o.w / 2, o.y + o.h / 2, "#00b8d9", 14);
          addFloater(player.x + player.w / 2, player.y - player.h - 8, "SHIELD SAVED!", "#00b8d9");
          obstacles.splice(i, 1);
        } else {
          lastHitReason = o.reason;
          burst(pBox.x + pBox.w / 2, pBox.y + pBox.h / 2, "#ff5c35", 18);
          endGame();
          return;
        }
      }
    }

    // Update pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.x -= speed * dt;
      if (p.x + p.r < -20) {
        pickups.splice(i, 1);
        continue;
      }
      const kBox = { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
      if (hits(pBox, kBox)) {
        bonus += p.pts;
        if (p.kind === "shield") {
          shield = true;
          window.SFX.shield();
          burst(p.x, p.y, "#00b8d9", 12);
          addFloater(p.x, p.y - 12, p.label, "#00b8d9");
        } else if (p.kind === "star") {
          window.SFX.gold();
          burst(p.x, p.y, "#ffc629", 12);
          addFloater(p.x, p.y - 12, p.label, "#e6a800");
        } else {
          window.SFX.coin();
          burst(p.x, p.y, "#22c55e", 10);
          addFloater(p.x, p.y - 12, p.label, "#16a34a");
        }
        pickups.splice(i, 1);
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.age += dt;
      if (pt.age >= pt.life) {
        particles.splice(i, 1);
        continue;
      }
      pt.vy += 480 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    // Floaters
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.age += dt;
      if (f.age >= f.life) {
        floaters.splice(i, 1);
        continue;
      }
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

  function drawSky() {
    // Shift subtly from daylight -> golden hour -> late night "11:47 PM" as score climbs
    const phase = Math.min(1, score / 900);
    const top = phase < 0.5 ? "#8be0ff" : phase < 0.85 ? "#ffd194" : "#221b4d";
    const bot = phase < 0.5 ? "#eefaff" : phase < 0.85 ? "#fff3d6" : "#442c66";
    const g = ctx.createLinearGradient(0, 0, 0, groundY);
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, groundY);

    // Sun / moon
    ctx.save();
    ctx.fillStyle = phase < 0.85 ? "#ffc629" : "#fff6c2";
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(W - 68, 56, phase < 0.85 ? 24 : 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Time label inside sky
    if (running) {
      const timeTag = phase < 0.5 ? "2:15 PM · GROUP CHAT" : phase < 0.85 ? "6:42 PM · STILL LINKING" : "11:47 PM · STEVE IS TYPING…";
      ctx.save();
      ctx.font = "800 11px 'DM Sans', sans-serif";
      ctx.fillStyle = phase < 0.85 ? "rgba(20,18,29,0.55)" : "rgba(255,255,255,0.75)";
      ctx.fillText(timeTag, 16, 26);
      ctx.restore();
    }

    // Comic clouds
    for (const c of clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.s, c.s);
      ctx.fillStyle = phase < 0.85 ? "rgba(255,255,255,0.92)" : "rgba(220,210,255,0.24)";
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.arc(16, -6, 20, 0, Math.PI * 2);
      ctx.arc(36, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Parallax buildings / trees silhouette
    for (const b of skyline) {
      ctx.save();
      ctx.fillStyle = phase < 0.85 ? "rgba(38, 128, 156, 0.14)" : "rgba(12, 10, 28, 0.45)";
      roundRect(b.x, groundY - b.h, b.w, b.h + 4, 6);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawGround() {
    // Sidewalk / bike path
    ctx.fillStyle = "#5c576e";
    ctx.fillRect(0, groundY, W, H - groundY);

    ctx.fillStyle = "#ffc629";
    ctx.fillRect(0, groundY, W, 6);

    ctx.fillStyle = "#14121d";
    ctx.fillRect(0, groundY - 2, W, 3);

    // Scrolling dashed road stripes
    const dashW = 36;
    const gap = 38;
    const offset = -(scrollX % (dashW + gap));
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    for (let x = offset; x < W; x += dashW + gap) {
      roundRect(x, groundY + 23, dashW, 5, 3);
      ctx.fill();
    }
  }

  function drawObstacle(o) {
    ctx.save();
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 3;

    if (o.kind === "cone") {
      // Traffic cone
      ctx.fillStyle = "#ff5c35";
      ctx.beginPath();
      ctx.moveTo(o.x + o.w / 2, o.y);
      ctx.lineTo(o.x + o.w - 4, o.y + o.h - 8);
      ctx.lineTo(o.x + 4, o.y + o.h - 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // White stripe
      ctx.fillStyle = "#fff";
      ctx.fillRect(o.x + 11, o.y + 20, o.w - 22, 8);
      // Base
      ctx.fillStyle = "#14121d";
      roundRect(o.x, o.y + o.h - 9, o.w, 10, 4);
      ctx.fill();
    } else if (o.kind === "shoebox") {
      ctx.fillStyle = "#ff7d3b";
      roundRect(o.x, o.y, o.w, o.h, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ff5c35";
      roundRect(o.x - 2, o.y, o.w + 4, 15, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.fillRect(o.x + 7, o.y + 24, o.w - 14, 18);
      ctx.strokeRect(o.x + 7, o.y + 24, o.w - 14, 18);
      ctx.fillStyle = "#14121d";
      ctx.font = "800 9px 'DM Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SZ 11", o.x + o.w / 2, o.y + 36);
    } else if (o.kind === "url-card") {
      // Floating dark link card to duck under!
      ctx.fillStyle = "#14121d";
      roundRect(o.x + 3, o.y + 3, o.w, o.h, 11);
      ctx.fill();
      ctx.fillStyle = "#ff3b30";
      roundRect(o.x, o.y, o.w, o.h, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = "800 11px 'DM Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(o.label, o.x + o.w / 2, o.y + 20);
      ctx.font = "700 9px 'DM Sans', sans-serif";
      ctx.fillStyle = "#ffe066";
      ctx.fillText("▼ DUCK!", o.x + o.w / 2, o.y + 34);
    } else {
      // Chat bubble obstacle
      ctx.fillStyle = "#14121d";
      roundRect(o.x + 3, o.y + 3, o.w, o.h, 14);
      ctx.fill();
      ctx.fillStyle = "#00b8d9";
      roundRect(o.x, o.y, o.w, o.h, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = "800 12px 'DM Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(o.label, o.x + o.w / 2, o.y + 26);
    }
    ctx.restore();
  }

  function drawPickup(p, nowSec) {
    const bob = Math.sin(nowSec * 6 + p.x * 0.03) * 4;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = p.kind === "shield" ? "#dcf7fc" : p.kind === "star" ? "#fff4c7" : "#dcfce7";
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

  function drawPlayer(nowSec) {
    const box = getPlayerBox();
    const bob = player.onGround && running ? Math.sin(nowSec * 18) * 3 : 0;
    const tilt = !player.onGround ? Math.max(-0.22, Math.min(0.22, player.vy * 0.00036)) : ducking ? 0.14 : Math.sin(nowSec * 10) * 0.035;

    // Ground shadow
    const heightRatio = Math.max(0.25, 1 - (groundY - player.y) / 180);
    ctx.save();
    ctx.fillStyle = "rgba(20, 18, 29, 0.25)";
    ctx.beginPath();
    ctx.ellipse(box.drawX + box.drawW / 2, groundY + 4, (box.drawW * 0.45) * heightRatio, 6 * heightRatio, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    const cx = box.drawX + box.drawW / 2;
    const cy = box.drawY + box.drawH / 2 + bob;
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(1 + player.squash, 1 - player.squash);
    if (invulnTimer > 0 && Math.floor(nowSec * 14) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // Shield glow ring
    if (shield) {
      ctx.save();
      ctx.strokeStyle = "#00b8d9";
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(box.drawW, box.drawH) * 0.64, nowSec * 2.5, nowSec * 2.5 + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Comic sticker card frame with Steve's real art!
    const w = box.drawW;
    const h = box.drawH;
    // Hard offset shadow
    ctx.fillStyle = "#14121d";
    roundRect(-w / 2 + 3, -h / 2 + 3, w, h, 13);
    ctx.fill();

    // White sticker border
    ctx.fillStyle = "#ffffff";
    roundRect(-w / 2, -h / 2, w, h, 13);
    ctx.fill();
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 3;
    ctx.stroke();

    const img = getRiderImg(window.ArcadeApp.getSteveId());
    if (img.complete && img.naturalWidth > 0) {
      ctx.save();
      roundRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 10);
      ctx.clip();
      // Cover fit inside frame
      const ir = img.naturalWidth / img.naturalHeight;
      const fr = (w - 6) / (h - 6);
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      let sx = 0;
      let sy = 0;
      if (ir > fr) {
        sw = sh * fr;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = sw / fr;
        sy = 0; // keep head visible
      }
      ctx.drawImage(img, sx, sy, sw, sh, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
      ctx.restore();
    }

    ctx.restore();
  }

  function render(nowMs) {
    const nowSec = nowMs * 0.001;
    ctx.save();
    if (shakeTime > 0) {
      const m = shakeTime * 18;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    drawSky();
    drawGround();

    for (const p of pickups) drawPickup(p, nowSec);
    for (const o of obstacles) drawObstacle(o);
    drawPlayer(nowSec);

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

  // Controls
  document.getElementById("btn-hop-start").addEventListener("click", startRun);
  document.getElementById("btn-hop-retry").addEventListener("click", startRun);
  document.getElementById("btn-hop-share").addEventListener("click", () => {
    window.ArcadeApp.shareText(
      `Steve's Link Hop: ${Math.floor(score)} pts 🚲🔗 — can anyone in the chat beat me?`
    );
  });

  btnJump.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    jump();
  });
  btnDuck.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    setDuck(true);
  });
  window.addEventListener("pointerup", () => {
    if (ducking) setDuck(false);
  });
  btnDuck.addEventListener("pointercancel", () => setDuck(false));
  btnDuck.addEventListener("pointerleave", () => {
    if (ducking) setDuck(false);
  });

  // Tap or swipe down directly on canvas
  let touchStartY = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".stage-overlay")) return;
    e.preventDefault();
    touchStartY = e.clientY;
    jump();
  });
  stage.addEventListener("pointermove", (e) => {
    if (touchStartY !== null && e.clientY - touchStartY > 28) {
      setDuck(true);
    }
  });
  stage.addEventListener("pointerup", () => {
    touchStartY = null;
    setDuck(false);
  });

  window.addEventListener("keydown", (e) => {
    if (!activeView) return;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      if (!running && startOverlay.hidden === false) startRun();
      else if (!running && overOverlay.hidden === false) startRun();
      else jump();
    } else if (e.code === "ArrowDown" || e.code === "KeyS") {
      e.preventDefault();
      setDuck(true);
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowDown" || e.code === "KeyS") setDuck(false);
  });
  window.addEventListener("resize", () => {
    if (activeView) resize();
  });

  preloadRiders();

  window.HopGame = {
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
      setDuck(false);
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    onSteveChange() {
      refreshSteve();
    },
  };
})();

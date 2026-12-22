/* Game 3: Catch the Good One — responsive falling-object arcade */
(function () {
  const stage = document.getElementById("catch-stage");
  const canvas = document.getElementById("catch-canvas");
  const ctx = canvas.getContext("2d");

  const startOverlay = document.getElementById("catch-start-overlay");
  const overOverlay = document.getElementById("catch-over-overlay");
  const startAvatarEl = document.getElementById("catch-start-avatar");
  const scoreEl = document.getElementById("catch-score");
  const bestEl = document.getElementById("catch-best");
  const livesEl = document.getElementById("catch-lives");
  const streakEl = document.getElementById("catch-streak");
  const feverEl = document.getElementById("catch-fever");

  const finalScoreEl = document.getElementById("catch-final-score");
  const finalCaughtEl = document.getElementById("catch-final-caught");
  const finalBestEl = document.getElementById("catch-final-best");
  const overKickerEl = document.getElementById("catch-over-kicker");
  const overQuoteEl = document.getElementById("catch-over-quote");
  const overSceneEl = document.getElementById("catch-over-scene");

  let W = 640;
  let H = 460;
  let dpr = 1;
  let rafId = null;
  let lastTime = 0;

  let activeView = false;
  let running = false;
  let score = 0;
  let caught = 0;
  let lives = 3;
  let streak = 0;
  let feverTimer = 0;
  let elapsed = 0;
  let spawnTimer = 0.7;
  let shakeTime = 0;

  const catcher = {
    x: 320,
    targetX: 320,
    w: 76,
    h: 76,
    tilt: 0,
  };

  let items = [];
  let particles = [];
  let floaters = [];
  const keys = { left: false, right: false };

  const imgCache = {};
  function getSprite(src) {
    if (!imgCache[src]) {
      const im = new Image();
      im.src = src;
      imgCache[src] = im;
    }
    return imgCache[src];
  }

  function preloadAll() {
    getSprite(window.STEVE_DATA.heroSprite);
    for (const s of window.STEVE_DATA.steves) {
      getSprite(s.sprite);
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

    catcher.w = W < 480 ? 64 : 76;
    catcher.h = catcher.w;
    catcher.x = Math.max(catcher.w / 2, Math.min(W - catcher.w / 2, catcher.x || W / 2));
    catcher.targetX = catcher.x;
  }

  function refreshSteve() {
    const s = window.STEVE_DATA.getSteve(window.ArcadeApp.getSteveId());
    startAvatarEl.src = s.sprite;
    getSprite(s.sprite);
  }

  function updateHUD() {
    scoreEl.textContent = String(score);
    bestEl.textContent = String(window.ArcadeApp.getBest("catch"));
    streakEl.textContent = `STREAK ${streak}`;
    feverEl.hidden = feverTimer <= 0;
    const hearts = livesEl.querySelectorAll(".heart");
    hearts.forEach((h, idx) => h.classList.toggle("lost", idx >= lives));
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 165;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        r: 3 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.2,
        age: 0,
      });
    }
  }

  function addFloater(x, y, text, color) {
    floaters.push({ x, y, text, color, age: 0, life: 0.72 });
  }

  function spawnItem() {
    const roll = Math.random();
    const pad = 34;
    const x = pad + Math.random() * Math.max(40, W - pad * 2);
    const baseSpeed = 165 + Math.min(220, elapsed * 4.2) + Math.random() * 55;

    if (roll < 0.34) {
      // Bad spam item to dodge!
      const badTypes = [
        { label: "12-MIN", sub: "VIDEO", icon: "🎬", bg: "#ff3b30", fg: "#fff" },
        { label: "1% LOW", sub: "BATTERY", icon: "🪫", bg: "#14121d", fg: "#ffd43b" },
        { label: "SIZE 11?", sub: "HELP!", icon: "📦", bg: "#ff7d3b", fg: "#fff" },
        { label: "404 URL", sub: "BROKEN", icon: "🚫", bg: "#dc2626", fg: "#fff" },
      ];
      const b = badTypes[Math.floor(Math.random() * badTypes.length)];
      items.push({
        good: false,
        kind: "bad",
        x,
        y: -44,
        r: 26,
        vy: baseSpeed,
        rot: (Math.random() - 0.5) * 0.3,
        vrot: (Math.random() - 0.5) * 1.4,
        ...b,
      });
    } else if (roll < 0.45) {
      // Battery charger (heals +1 life if hurt!)
      items.push({
        good: true,
        kind: "charger",
        x,
        y: -40,
        r: 23,
        vy: baseSpeed * 0.92,
        pts: 20,
        icon: "⚡",
        bg: "#dcf7fc",
        rot: 0,
        vrot: 0,
      });
    } else if (roll < 0.65) {
      // Golden star link
      items.push({
        good: true,
        kind: "star",
        x,
        y: -40,
        r: 23,
        vy: baseSpeed * 1.05,
        pts: 40,
        icon: "⭐",
        bg: "#fff4c7",
        rot: 0,
        vrot: 0.8,
      });
    } else if (roll < 0.82) {
      // Family meme sticker photo!
      const s = window.STEVE_DATA.steves[Math.floor(Math.random() * window.STEVE_DATA.steves.length)];
      items.push({
        good: true,
        kind: "meme",
        x,
        y: -42,
        r: 24,
        vy: baseSpeed * 0.96,
        pts: 25,
        sprite: s.sprite,
        rot: (Math.random() - 0.5) * 0.25,
        vrot: (Math.random() - 0.5) * 0.8,
      });
    } else {
      // Wi-Fi bar
      items.push({
        good: true,
        kind: "wifi",
        x,
        y: -38,
        r: 21,
        vy: baseSpeed * 0.9,
        pts: 15,
        icon: "📶",
        bg: "#dcfce7",
        rot: 0,
        vrot: 0,
      });
    }
  }

  function endGame() {
    running = false;
    window.SFX.over();
    const isBest = window.ArcadeApp.recordBest("catch", score);
    const steve = window.STEVE_DATA.getSteve(window.ArcadeApp.getSteveId());

    overKickerEl.textContent = isBest ? "NEW PERSONAL BEST!" : "BATTERY DEAD (0%)";
    overSceneEl.src = steve.scene;
    finalScoreEl.textContent = String(score);
    finalCaughtEl.textContent = String(caught);
    finalBestEl.textContent = String(window.ArcadeApp.getBest("catch"));
    overQuoteEl.textContent = "One too many 12-minute video links got through.";
    overOverlay.hidden = false;
    updateHUD();
  }

  function step(dt) {
    if (!running) return;
    elapsed += dt;
    if (shakeTime > 0) shakeTime -= dt;
    if (feverTimer > 0) feverTimer = Math.max(0, feverTimer - dt);

    // Keyboard movement
    const keySpd = 460;
    if (keys.left) catcher.targetX -= keySpd * dt;
    if (keys.right) catcher.targetX += keySpd * dt;
    catcher.targetX = Math.max(catcher.w / 2 + 6, Math.min(W - catcher.w / 2 - 6, catcher.targetX));

    const prevX = catcher.x;
    catcher.x += (catcher.targetX - catcher.x) * Math.min(1, dt * 18);
    catcher.tilt = Math.max(-0.22, Math.min(0.22, (catcher.x - prevX) * 0.015));

    // Spawner
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnItem();
      const base = Math.max(0.32, 0.78 - elapsed * 0.0085);
      spawnTimer = base + Math.random() * 0.28;
    }

    const catchY = H - catcher.h / 2 - 16;
    const hitR = catcher.w * 0.48;

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.y += it.vy * dt;
      it.rot += it.vrot * dt;

      const dx = it.x - catcher.x;
      const dy = it.y - catchY;
      const dist = Math.hypot(dx, dy);

      if (dist < hitR + it.r * 0.85) {
        if (it.good) {
          caught += 1;
          streak += 1;
          const mult = feverTimer > 0 ? 2 : 1;
          const pts = it.pts * mult;
          score += pts;

          if (it.kind === "charger" && lives < 3) {
            lives += 1;
            window.SFX.shield();
            addFloater(it.x, it.y - 14, "+1 BATTERY!", "#00b8d9");
            burst(it.x, it.y, "#00b8d9", 12);
          } else if (it.kind === "star") {
            window.SFX.gold();
            addFloater(it.x, it.y - 14, `+${pts}`, "#e6a800");
            burst(it.x, it.y, "#ffc629", 12);
          } else {
            window.SFX.coin();
            addFloater(it.x, it.y - 14, `+${pts}`, "#16a34a");
            burst(it.x, it.y, "#22c55e", 8);
          }

          if (streak > 0 && streak % 8 === 0) {
            feverTimer = 6.0;
            window.SFX.gold();
            addFloater(catcher.x, catchY - 54, "×2 FEVER!", "#ff5c35");
          }
        } else {
          lives -= 1;
          streak = 0;
          feverTimer = 0;
          shakeTime = 0.24;
          window.SFX.hit();
          burst(it.x, it.y, "#ff5c35", 16);
          addFloater(it.x, it.y - 14, "SPAM!", "#ff3b30");
          if (lives <= 0) {
            items.splice(i, 1);
            endGame();
            return;
          }
        }
        items.splice(i, 1);
        updateHUD();
        continue;
      }

      if (it.y > H + 50) {
        items.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.age += dt;
      if (f.age >= f.life) {
        floaters.splice(i, 1);
        continue;
      }
      f.y -= 50 * dt;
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

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      const m = shakeTime * 16;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    // Playful comic sky / feed backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    if (feverTimer > 0) {
      grad.addColorStop(0, "#fff2c2");
      grad.addColorStop(1, "#ffe1d4");
    } else {
      grad.addColorStop(0, "#dff4ff");
      grad.addColorStop(1, "#fcf6e8");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle horizontal chat rail lines at bottom
    ctx.fillStyle = "#ebe2cd";
    ctx.fillRect(0, H - 54, W, 54);
    ctx.fillStyle = "#14121d";
    ctx.fillRect(0, H - 54, W, 3);

    // Falling items
    for (const it of items) {
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate(it.rot);

      if (it.kind === "bad") {
        const bw = 58;
        const bh = 52;
        ctx.fillStyle = "#14121d";
        roundRect(-bw / 2 + 3, -bh / 2 + 3, bw, bh, 11);
        ctx.fill();
        ctx.fillStyle = it.bg;
        roundRect(-bw / 2, -bh / 2, bw, bh, 11);
        ctx.fill();
        ctx.strokeStyle = "#14121d";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.font = "17px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(it.icon, 0, -4);
        ctx.fillStyle = it.fg;
        ctx.font = "800 9.5px 'DM Sans', sans-serif";
        ctx.fillText(it.label, 0, 12);
        ctx.font = "700 8px 'DM Sans', sans-serif";
        ctx.fillText(it.sub, 0, 21);
      } else if (it.kind === "meme") {
        const s = 48;
        ctx.fillStyle = "#14121d";
        roundRect(-s / 2 + 3, -s / 2 + 3, s, s, 12);
        ctx.fill();
        ctx.fillStyle = "#fff";
        roundRect(-s / 2, -s / 2, s, s, 12);
        ctx.fill();
        ctx.strokeStyle = "#14121d";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        const im = getSprite(it.sprite);
        if (im.complete && im.naturalWidth > 0) {
          ctx.save();
          roundRect(-s / 2 + 3, -s / 2 + 3, s - 6, s - 6, 9);
          ctx.clip();
          ctx.drawImage(im, -s / 2 + 3, -s / 2 + 3, s - 6, s - 6);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = "#14121d";
        ctx.beginPath();
        ctx.arc(2, 2, it.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = it.bg;
        ctx.strokeStyle = "#14121d";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, it.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = "21px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(it.icon, 0, 1);
      }
      ctx.restore();
    }

    // Player catcher (selected Steve comic badge)
    const cy = H - catcher.h / 2 - 16;
    ctx.save();
    ctx.translate(catcher.x, cy);
    ctx.rotate(catcher.tilt);

    if (feverTimer > 0) {
      ctx.strokeStyle = "#ffc629";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, catcher.w * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shadow
    ctx.fillStyle = "#14121d";
    roundRect(-catcher.w / 2 + 4, -catcher.h / 2 + 4, catcher.w, catcher.h, 18);
    ctx.fill();

    // Frame
    ctx.fillStyle = feverTimer > 0 ? "#ffc629" : "#ffffff";
    roundRect(-catcher.w / 2, -catcher.h / 2, catcher.w, catcher.h, 18);
    ctx.fill();
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 3;
    ctx.stroke();

    const steve = window.STEVE_DATA.getSteve(window.ArcadeApp.getSteveId());
    const im = getSprite(steve.sprite);
    if (im.complete && im.naturalWidth > 0) {
      ctx.save();
      roundRect(-catcher.w / 2 + 4, -catcher.h / 2 + 4, catcher.w - 8, catcher.h - 8, 14);
      ctx.clip();
      ctx.drawImage(im, -catcher.w / 2 + 4, -catcher.h / 2 + 4, catcher.w - 8, catcher.h - 8);
      ctx.restore();
    }

    // Tiny drag indicator tag on bottom
    ctx.fillStyle = "#ff5c35";
    roundRect(-24, catcher.h / 2 - 10, 48, 16, 8);
    ctx.fill();
    ctx.strokeStyle = "#14121d";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "800 8px 'DM Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("◄ ►", 0, catcher.h / 2 - 2);
    ctx.restore();

    // Particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = "#14121d";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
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
    render();
    rafId = requestAnimationFrame(loop);
  }

  function startGame() {
    window.SFX.unlock();
    window.SFX.tap();
    score = 0;
    caught = 0;
    lives = 3;
    streak = 0;
    feverTimer = 0;
    elapsed = 0;
    spawnTimer = 0.55;
    shakeTime = 0;
    items = [];
    particles = [];
    floaters = [];
    catcher.x = W / 2;
    catcher.targetX = W / 2;
    startOverlay.hidden = true;
    overOverlay.hidden = true;
    running = true;
    refreshSteve();
    updateHUD();
  }

  function moveToPointer(clientX) {
    const rect = canvas.getBoundingClientRect();
    catcher.targetX = clientX - rect.left;
  }

  let dragging = false;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".stage-overlay")) return;
    e.preventDefault();
    dragging = true;
    moveToPointer(e.clientX);
  });
  stage.addEventListener("pointermove", (e) => {
    if (!running) return;
    if (dragging || e.pointerType === "mouse") {
      moveToPointer(e.clientX);
    }
  });
  window.addEventListener("pointerup", () => {
    dragging = false;
  });

  window.addEventListener("keydown", (e) => {
    if (!activeView) return;
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
  });
  window.addEventListener("resize", () => {
    if (activeView) resize();
  });

  document.getElementById("btn-catch-start").addEventListener("click", startGame);
  document.getElementById("btn-catch-retry").addEventListener("click", startGame);
  document.getElementById("btn-catch-share").addEventListener("click", () => {
    window.ArcadeApp.shareText(
      `Catch the Good One: ${score} pts (${caught} good links caught!) ⭐📱 — beat my score?`
    );
  });

  preloadAll();

  window.CatchGame = {
    enter() {
      activeView = true;
      running = false;
      startOverlay.hidden = false;
      overOverlay.hidden = true;
      resize();
      refreshSteve();
      score = 0;
      caught = 0;
      lives = 3;
      streak = 0;
      feverTimer = 0;
      items = [];
      updateHUD();
      lastTime = 0;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    leave() {
      activeView = false;
      running = false;
      keys.left = false;
      keys.right = false;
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

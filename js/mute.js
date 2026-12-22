/* Game 2: Mute the Chat — fast-paced 3x3 Whack-a-Mole notification board */
(function () {
  const grid = document.getElementById("mute-grid");
  const startOverlay = document.getElementById("mute-start-overlay");
  const overOverlay = document.getElementById("mute-over-overlay");
  const scoreEl = document.getElementById("mute-score");
  const bestEl = document.getElementById("mute-best");
  const unreadTextEl = document.getElementById("mute-unread-text");
  const unreadFillEl = document.getElementById("mute-unread-fill");
  const comboEl = document.getElementById("mute-combo");
  const livesEl = document.getElementById("mute-lives");
  const toastEl = document.getElementById("mute-toast");

  const finalScoreEl = document.getElementById("mute-final-score");
  const finalCountEl = document.getElementById("mute-final-count");
  const finalBestEl = document.getElementById("mute-final-best");
  const overKickerEl = document.getElementById("mute-over-kicker");
  const overQuoteEl = document.getElementById("mute-over-quote");
  const overSceneEl = document.getElementById("mute-over-scene");

  const MAX_UNREAD = 99;
  const slots = [];
  let activeView = false;
  let running = false;
  let score = 0;
  let mutedCount = 0;
  let unread = 0;
  let lives = 3;
  let combo = 0;
  let elapsed = 0;
  let spawnTimer = null;
  let tickTimer = null;
  let toastTimer = null;

  function buildGrid() {
    grid.innerHTML = "";
    slots.length = 0;
    for (let i = 0; i < 9; i++) {
      const slotEl = document.createElement("div");
      slotEl.className = "mute-slot";

      const keyHint = document.createElement("span");
      keyHint.className = "mute-slot-key";
      keyHint.textContent = String(i + 1);
      slotEl.appendChild(keyHint);

      const popEl = document.createElement("button");
      popEl.type = "button";
      popEl.className = "mute-pop";
      popEl.setAttribute("aria-label", `Chat slot ${i + 1}`);
      popEl.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        handleTap(i);
      });
      slotEl.appendChild(popEl);
      grid.appendChild(slotEl);

      slots.push({
        slotEl,
        popEl,
        state: null, // { type: 'steve'|'gold'|'family', line, steveId }
        hideTimeout: null,
      });
    }
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1150);
  }

  function spawnFloat(slot, text, color) {
    const f = document.createElement("span");
    f.className = "mute-float-text";
    f.textContent = text;
    f.style.color = color;
    slot.slotEl.appendChild(f);
    setTimeout(() => f.remove(), 620);
  }

  function updateHUD() {
    scoreEl.textContent = String(score);
    bestEl.textContent = String(window.ArcadeApp.getBest("mute"));
    const clamped = Math.min(MAX_UNREAD, Math.max(0, Math.round(unread)));
    unreadTextEl.textContent = `${clamped} / ${MAX_UNREAD}`;
    unreadFillEl.style.width = `${(clamped / MAX_UNREAD) * 100}%`;

    if (combo >= 3) {
      comboEl.hidden = false;
      comboEl.textContent = `×${Math.min(4, Math.floor(combo / 3) + 1)} COMBO`;
    } else {
      comboEl.hidden = true;
    }

    const hearts = livesEl.querySelectorAll(".heart");
    hearts.forEach((h, idx) => h.classList.toggle("lost", idx >= lives));
  }

  function clearSlot(idx) {
    const s = slots[idx];
    if (s.hideTimeout) {
      clearTimeout(s.hideTimeout);
      s.hideTimeout = null;
    }
    s.state = null;
    s.popEl.classList.remove("up");
  }

  function clearAllSlots() {
    for (let i = 0; i < slots.length; i++) clearSlot(i);
  }

  function endGame(reason) {
    running = false;
    if (spawnTimer) {
      clearTimeout(spawnTimer);
      spawnTimer = null;
    }
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    clearAllSlots();
    window.SFX.over();

    const isBest = window.ArcadeApp.recordBest("mute", score);
    overKickerEl.textContent = isBest ? "NEW PERSONAL BEST!" : reason;
    overSceneEl.src =
      reason === "3 FAMILY TEXTS MUTED!"
        ? "assets/scenes/steve-shoes.webp"
        : "assets/scenes/steve-hero.webp";
    finalScoreEl.textContent = String(score);
    finalCountEl.textContent = String(mutedCount);
    finalBestEl.textContent = String(window.ArcadeApp.getBest("mute"));
    overQuoteEl.textContent =
      reason === "3 FAMILY TEXTS MUTED!"
        ? "Whoops—you muted dinner plans along with Steve's links."
        : "Your phone buzzed right off the kitchen counter.";
    overOverlay.hidden = false;
    updateHUD();
  }

  function handleTap(idx) {
    if (!running || !activeView) return;
    window.SFX.unlock();
    const s = slots[idx];
    if (!s.state) return;

    const st = s.state;
    clearSlot(idx);

    if (st.type === "family") {
      lives -= 1;
      combo = 0;
      window.SFX.oops();
      s.slotEl.classList.remove("shake-bad");
      void s.slotEl.offsetWidth;
      s.slotEl.classList.add("shake-bad");
      spawnFloat(s, "OOPS!", "#ff5c35");
      showToast(`That was "${st.label}"! Skip green texts.`);
      updateHUD();
      if (lives <= 0) endGame("3 FAMILY TEXTS MUTED!");
      return;
    }

    combo += 1;
    mutedCount += 1;
    const mult = Math.min(4, Math.floor(combo / 3) + 1);
    if (st.type === "gold") {
      const pts = 30 * mult;
      score += pts;
      unread = Math.max(0, unread - 12);
      window.SFX.gold();
      spawnFloat(s, `+${pts}`, "#ffc629");
      showToast("Golden link muted! -12 unreads");
    } else {
      const pts = 10 * mult;
      score += pts;
      unread = Math.max(0, unread - 4);
      window.SFX.pop();
      spawnFloat(s, `+${pts}`, "#22c55e");
    }
    s.slotEl.classList.remove("hit-flash");
    void s.slotEl.offsetWidth;
    s.slotEl.classList.add("hit-flash");
    updateHUD();
  }

  function popOne() {
    if (!running) return;
    const openIndices = slots.map((s, i) => (s.state ? -1 : i)).filter((i) => i >= 0);
    if (!openIndices.length) return;

    const idx = openIndices[Math.floor(Math.random() * openIndices.length)];
    const s = slots[idx];
    const roll = Math.random();

    let state;
    let stayMs = Math.max(920, 1750 - elapsed * 18);

    if (roll < 0.2) {
      // Family text: DO NOT TAP!
      const fam = window.STEVE_DATA.familyTexts[Math.floor(Math.random() * window.STEVE_DATA.familyTexts.length)];
      state = { type: "family", emoji: fam.emoji, label: fam.label };
      s.popEl.className = "mute-pop type-family";
      s.popEl.innerHTML = `<div class="mute-family-emoji">${fam.emoji}</div><span class="mute-pop-label">${fam.label}</span>`;
      stayMs = Math.max(1250, 1850 - elapsed * 10);
    } else if (roll < 0.34) {
      // Golden ALL-CAPS Steve alert
      const line = window.STEVE_DATA.muteGoldLines[Math.floor(Math.random() * window.STEVE_DATA.muteGoldLines.length)];
      state = { type: "gold", label: line };
      s.popEl.className = "mute-pop type-gold";
      s.popEl.innerHTML = `<img src="${window.STEVE_DATA.heroSprite}" alt="Steve shocked alert" /><span class="mute-pop-label">${line}</span>`;
      stayMs = Math.max(820, 1300 - elapsed * 12);
    } else {
      const st = window.STEVE_DATA.steves[Math.floor(Math.random() * window.STEVE_DATA.steves.length)];
      const line = window.STEVE_DATA.muteSteveLines[Math.floor(Math.random() * window.STEVE_DATA.muteSteveLines.length)];
      state = { type: "steve", label: line, steveId: st.id };
      s.popEl.className = "mute-pop type-steve";
      s.popEl.innerHTML = `<img src="${st.sprite}" alt="${st.name}" /><span class="mute-pop-label">${line}</span>`;
    }

    s.state = state;
    requestAnimationFrame(() => s.popEl.classList.add("up"));

    s.hideTimeout = setTimeout(() => {
      if (!running || !s.state) return;
      const missedType = s.state.type;
      clearSlot(idx);
      if (missedType === "steve") {
        unread += 8;
        combo = 0;
        updateHUD();
        if (unread >= MAX_UNREAD) endGame("99+ UNREADS!");
      } else if (missedType === "gold") {
        unread += 14;
        combo = 0;
        updateHUD();
        if (unread >= MAX_UNREAD) endGame("99+ UNREADS!");
      }
    }, stayMs);
  }

  function scheduleNext() {
    if (!running) return;
    popOne();
    if (elapsed > 14 && Math.random() < Math.min(0.45, elapsed * 0.01)) {
      setTimeout(() => {
        if (running) popOne();
      }, 170);
    }
    const delay = Math.max(410, 980 - elapsed * 14) + Math.random() * 180;
    spawnTimer = setTimeout(scheduleNext, delay);
  }

  function startGame() {
    window.SFX.unlock();
    window.SFX.tap();
    clearAllSlots();
    if (spawnTimer) clearTimeout(spawnTimer);
    if (tickTimer) clearInterval(tickTimer);

    score = 0;
    mutedCount = 0;
    unread = 10;
    lives = 3;
    combo = 0;
    elapsed = 0;
    running = true;

    startOverlay.hidden = true;
    overOverlay.hidden = true;
    updateHUD();

    tickTimer = setInterval(() => {
      if (!running) return;
      elapsed += 0.25;
      // Gentle constant chat creep so momentum stays lively
      unread += 0.55 + Math.min(1.1, elapsed * 0.014);
      updateHUD();
      if (unread >= MAX_UNREAD) endGame("99+ UNREADS!");
    }, 250);

    scheduleNext();
  }

  document.getElementById("btn-mute-start").addEventListener("click", startGame);
  document.getElementById("btn-mute-retry").addEventListener("click", startGame);
  document.getElementById("btn-mute-share").addEventListener("click", () => {
    window.ArcadeApp.shareText(
      `Mute the Chat: ${score} pts (${mutedCount} links muted!) 🔕📱 — can anyone beat me?`
    );
  });

  window.addEventListener("keydown", (e) => {
    if (!activeView || !running) return;
    if (e.key >= "1" && e.key <= "9") {
      handleTap(Number(e.key) - 1);
    }
  });

  buildGrid();

  window.MuteGame = {
    enter() {
      activeView = true;
      running = false;
      clearAllSlots();
      startOverlay.hidden = false;
      overOverlay.hidden = true;
      unread = 0;
      score = 0;
      lives = 3;
      combo = 0;
      updateHUD();
    },
    leave() {
      activeView = false;
      running = false;
      if (spawnTimer) {
        clearTimeout(spawnTimer);
        spawnTimer = null;
      }
      if (tickTimer) {
        clearInterval(tickTimer);
        tickTimer = null;
      }
      clearAllSlots();
    },
  };
})();

/* Game 02: Shoe Store Match — Dick's Sporting Goods stockroom intro, realistic cardboard shoebox backs & real 2026 link recap pop-ups! */
(function () {
  const board = document.getElementById("match-board");
  const startOverlay = document.getElementById("match-start-overlay");
  const introOverlay = document.getElementById("match-intro-overlay");
  const overOverlay = document.getElementById("match-over-overlay");
  const popupOverlay = document.getElementById("match-link-popup");

  const modeButtons = document.querySelectorAll("[data-match-mode]");
  const modeDescEl = document.getElementById("match-mode-desc");
  const introTitleEl = document.getElementById("match-intro-title");
  const introCaptionEl = document.getElementById("match-intro-caption");
  const introDots = Array.from(document.querySelectorAll("[data-intro-dot]"));
  const introSceneEl = document.getElementById("match-intro-scene");
  const btnIntroSkip = document.getElementById("btn-match-intro-skip");
  const btnIntroNext = document.getElementById("btn-match-intro-next");
  const btnReplayIntro = document.getElementById("btn-match-replay-intro");

  const steveAvatarEl = document.getElementById("match-steve-avatar");
  const speechEl = document.getElementById("match-steve-speech");
  const pairsEl = document.getElementById("match-pairs");
  const movesEl = document.getElementById("match-moves");
  const timerWrap = document.getElementById("match-timer-wrap");
  const timerEl = document.getElementById("match-timer");
  const bestEl = document.getElementById("match-best");

  // Link recap popup elements
  const popImg = document.getElementById("mlp-img");
  const popBadge = document.getElementById("mlp-badge");
  const popTitle = document.getElementById("mlp-title");
  const popMeta = document.getElementById("mlp-meta");
  const popRecap = document.getElementById("mlp-recap");
  const popOpen = document.getElementById("mlp-open");
  const popClose = document.getElementById("mlp-close");

  // Game Over elements
  const overKicker = document.getElementById("match-over-kicker");
  const overScore = document.getElementById("match-final-score");
  const overMoves = document.getElementById("match-final-moves");
  const overBest = document.getElementById("match-final-best");
  const overQuote = document.getElementById("match-over-quote");

  const MODE_INFO = {
    full: {
      pairs: 12,
      timed: true,
      seconds: 120,
      streakBonus: 6,
      label: "4×6 Full 12 (12 pairs · 120s Timer)",
      desc: "Default full archive: all 24 shoeboxes (all 12 featured 2026 links) with an extended 2-minute timer before a customer interrupts! 2 matches in a row earns +6s (clock pauses during pop-ups).",
    },
    quick: {
      pairs: 8,
      timed: false,
      seconds: 0,
      streakBonus: 0,
      label: "4×4 Quick (8 pairs · Untimed)",
      desc: "Relaxed warm-up: 16 shoeboxes (8 random 2026 link pairs). No clock—great for phones & quick breaks.",
    },
    rush: {
      pairs: 8,
      timed: true,
      seconds: 60,
      streakBonus: 5,
      label: "60s Rush (8 pairs · Timed)",
      desc: "Fast sprint: 16 shoeboxes on a 60-second clock. Match 2 pairs in a row for +5 bonus seconds (clock pauses while reading pop-ups).",
    },
  };

  const INTRO_BEATS = [
    {
      step: 0,
      title: "Aisle 4 · Running Shoes",
      caption: "\"Got an ASICS Men's 11 in the back?\" — Customer asks right as Steve gets a new link.",
    },
    {
      step: 1,
      title: "Heading Through the Doors…",
      caption: "\"Let me check the stockroom!\" Steve slips past the display wall—still glancing at his phone.",
    },
    {
      step: 2,
      title: "Stockroom · Size 11 Wall",
      caption: "Wall-to-wall cardboard shoeboxes. Wait—why are all of Steve's 2026 links stored in here?!",
    },
  ];

  let mode = "full";
  let deck = [];
  let flipped = [];
  let locked = false;
  let matchedPairs = 0;
  let totalPairs = 12;
  let moves = 0;
  let streak = 0;
  let timeLeft = 120;
  let timerId = null;
  let pausedForPopup = false;
  let won = false;
  let activeView = false;

  let introTimers = [];
  let introStep = 0;
  let introAfterDone = "play"; // 'play' | 'start'

  const winLines = [
    "Ooh, nice match! Right box!",
    "Found it in the back room!",
    "Wait till you see this link!",
    "Men's 11? Maybe next shelf!",
  ];
  const missLines = [
    "Wrong SKU—check another lid!",
    "Wait… that's a size 10½!",
    "Not a pair—keep digging!",
    "Sir, excuse me, still looking!",
  ];

  function say(text, mood = "") {
    speechEl.textContent = text;
    steveAvatarEl.classList.remove("mood-win", "mood-miss");
    void steveAvatarEl.offsetWidth;
    if (mood) steveAvatarEl.classList.add(mood);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  function clearIntroTimers() {
    introTimers.forEach((id) => clearTimeout(id));
    introTimers = [];
  }

  function setIntroBeat(idx) {
    introStep = idx;
    const beat = INTRO_BEATS[idx];
    if (!beat || !introSceneEl) return;
    introSceneEl.setAttribute("data-beat", String(idx));
    introTitleEl.textContent = beat.title;
    introCaptionEl.textContent = beat.caption;
    introDots.forEach((d, i) => d.classList.toggle("active", i === idx));
    if (btnIntroNext) btnIntroNext.textContent = idx >= INTRO_BEATS.length - 1 ? "Open Boxes →" : "Next →";
  }

  function finishIntro() {
    clearIntroTimers();
    if (introOverlay) introOverlay.hidden = true;
    if (introAfterDone === "play") {
      launchBoard();
    } else {
      startOverlay.hidden = false;
    }
  }

  function playIntro(afterDone = "play") {
    introAfterDone = afterDone;
    clearIntroTimers();
    startOverlay.hidden = true;
    overOverlay.hidden = true;
    popupOverlay.hidden = true;
    if (!introOverlay) {
      if (afterDone === "play") launchBoard();
      return;
    }
    introOverlay.hidden = false;
    setIntroBeat(0);
    window.SFX.tap();
    introTimers.push(setTimeout(() => { if (activeView && !introOverlay.hidden) setIntroBeat(1); }, 1500));
    introTimers.push(setTimeout(() => { if (activeView && !introOverlay.hidden) setIntroBeat(2); }, 3050));
    introTimers.push(setTimeout(() => { if (activeView && !introOverlay.hidden) finishIntro(); }, 4650));
  }

  function updateModeInfo() {
    if (modeDescEl && MODE_INFO[mode]) {
      modeDescEl.textContent = MODE_INFO[mode].desc;
    }
  }

  function updateHUD() {
    const info = MODE_INFO[mode] || MODE_INFO.full;
    pairsEl.textContent = `${matchedPairs}/${totalPairs}`;
    movesEl.textContent = String(moves);
    timerWrap.hidden = !info.timed;
    timerEl.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
    bestEl.textContent = String(window.ArcadeApp.getBest("match"));
  }

  function computeScore() {
    const info = MODE_INFO[mode] || MODE_INFO.full;
    const base = matchedPairs * 80;
    const efficiency = Math.max(0, (totalPairs * 3 - moves) * 14);
    const timeBonus = info.timed ? Math.ceil(Math.max(0, timeLeft)) * 5 : 0;
    return Math.max(matchedPairs * 25, base + efficiency + timeBonus);
  }

  function openLinkPopup(linkObj) {
    pausedForPopup = true;
    popImg.src = linkObj.img;
    popImg.alt = linkObj.title;
    popBadge.textContent = `${linkObj.platform} · ${linkObj.handle}`;
    popTitle.textContent = linkObj.title;
    popMeta.textContent = `Shared ${linkObj.date}`;
    popRecap.textContent = linkObj.recap;
    popOpen.href = linkObj.url;
    popupOverlay.hidden = false;
  }

  function closeLinkPopup() {
    popupOverlay.hidden = true;
    pausedForPopup = false;
    if (matchedPairs >= totalPairs) {
      finishGame(true);
    }
  }

  function finishGame(isWin) {
    won = isWin;
    stopTimer();
    locked = true;
    const score = computeScore();
    const isBest = window.ArcadeApp.recordBest("match", score);
    if (isWin) window.SFX.gold(); else window.SFX.over();
    overKicker.textContent = isWin
      ? (isBest ? "NEW PERSONAL BEST!" : "ALL SHOEBOXES MATCHED!")
      : "INTERRUPTED BY A CUSTOMER!";
    overScore.textContent = String(score);
    overMoves.textContent = String(moves);
    overBest.textContent = String(window.ArcadeApp.getBest("match"));
    overQuote.textContent = isWin
      ? `Found all ${totalPairs} of Steve's 2026 link pairs in ${moves} flips!`
      : `"Excuse me, do you still have that Men's 11?" Interrupted at ${matchedPairs}/${totalPairs} pairs!`;
    overOverlay.hidden = false;
    updateHUD();
  }

  function buildBoard() {
    const info = MODE_INFO[mode] || MODE_INFO.full;
    const all = window.STEVE_DATA.matchLinks;
    totalPairs = info.pairs;
    const chosen = shuffle(all).slice(0, totalPairs);
    deck = shuffle(chosen.concat(chosen).map((item, idx) => ({ uid: idx, item, matched: false })));

    board.className = `match-board ${totalPairs === 12 ? "grid-4x6" : "grid-4x4"}`;
    board.innerHTML = "";
    flipped = [];
    locked = false;
    matchedPairs = 0;
    moves = 0;
    streak = 0;
    timeLeft = info.timed ? info.seconds : 0;
    won = false;
    pausedForPopup = false;

    const skus = ["AS-11", "GT-11", "NIM-11", "KAY-11", "GLD-11", "NOV-11"];
    deck.forEach((card, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mem-card";
      btn.setAttribute("aria-label", `Shoebox ${idx + 1}, Men's size 11`);
      const sku = skus[idx % skus.length];
      btn.innerHTML = `
        <span class="mem-card-inner">
          <span class="mem-face mem-back">
            <span class="sbox-lid-lip" aria-hidden="true"></span>
            <span class="sbox-thumb-hole" aria-hidden="true"></span>
            <span class="sbox-green-bar" aria-hidden="true">DSG · STOCK</span>
            <span class="sbox-label">
              <strong>MEN'S 11</strong>
              <small>ASICS · D · ${sku}</small>
              <span class="sbox-barcode" aria-hidden="true"></span>
            </span>
          </span>
          <span class="mem-face mem-front${card.item.img.endsWith('.svg') ? ' no-overlay-label' : ''}">
            <img src="${card.item.img}" alt="${card.item.title}" loading="eager" />
            <span class="mem-front-label">${card.item.title}</span>
          </span>
        </span>`;
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        flipCard(idx, btn);
      });
      card.el = btn;
      board.appendChild(btn);
    });

    updateHUD();
    say(
      mode === "full"
        ? "12 pairs · 120s before a customer checks in!"
        : mode === "rush"
          ? "60s Rush! Manager's walking back!"
          : "Pull two lids off the Size 11 shelf!",
      ""
    );
  }

  function flipCard(idx, el) {
    if (!activeView || locked || pausedForPopup) return;
    const card = deck[idx];
    if (card.matched || flipped.includes(idx)) return;
    window.SFX.unlock();
    window.SFX.tap();

    el.classList.add("is-flipped");
    flipped.push(idx);

    if (flipped.length === 2) {
      moves += 1;
      const [aIdx, bIdx] = flipped;
      const a = deck[aIdx];
      const b = deck[bIdx];

      if (a.item.id === b.item.id) {
        a.matched = true;
        b.matched = true;
        matchedPairs += 1;
        streak += 1;
        const info = MODE_INFO[mode] || MODE_INFO.full;
        if (info.timed && streak >= 2) {
          timeLeft = Math.min(info.seconds + 30, timeLeft + info.streakBonus);
        }
        a.el.classList.add("is-matched");
        b.el.classList.add("is-matched");
        flipped = [];
        window.SFX.gold();
        say(winLines[matchedPairs % winLines.length], "mood-win");
        updateHUD();

        locked = true;
        setTimeout(() => {
          locked = false;
          if (activeView) openLinkPopup(a.item);
        }, 420);
      } else {
        streak = 0;
        locked = true;
        window.SFX.pop();
        say(missLines[moves % missLines.length], "mood-miss");
        updateHUD();
        setTimeout(() => {
          a.el.classList.remove("is-flipped");
          b.el.classList.remove("is-flipped");
          flipped = [];
          locked = false;
        }, 720);
      }
    }
  }

  function launchBoard() {
    window.SFX.unlock();
    window.SFX.tap();
    stopTimer();
    startOverlay.hidden = true;
    if (introOverlay) introOverlay.hidden = true;
    overOverlay.hidden = true;
    popupOverlay.hidden = true;
    buildBoard();

    const info = MODE_INFO[mode] || MODE_INFO.full;
    if (info.timed) {
      timerId = setInterval(() => {
        if (!activeView || pausedForPopup || won) return;
        timeLeft -= 0.25;
        updateHUD();
        if (timeLeft <= 0) {
          finishGame(false);
        }
      }, 250);
    }
  }

  function startGameWithIntro() {
    window.SFX.unlock();
    playIntro("play");
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      mode = btn.getAttribute("data-match-mode");
      modeButtons.forEach((b) => b.classList.toggle("selected", b === btn));
      updateModeInfo();
      window.SFX.tap();
    });
  });

  document.getElementById("btn-match-start").addEventListener("click", startGameWithIntro);
  document.getElementById("btn-match-retry").addEventListener("click", launchBoard);
  if (btnIntroSkip) btnIntroSkip.addEventListener("click", finishIntro);
  if (btnIntroNext) {
    btnIntroNext.addEventListener("click", () => {
      clearIntroTimers();
      window.SFX.tap();
      if (introStep >= INTRO_BEATS.length - 1) finishIntro();
      else setIntroBeat(introStep + 1);
    });
  }
  if (btnReplayIntro) {
    btnReplayIntro.addEventListener("click", () => playIntro("start"));
  }
  document.getElementById("btn-match-share").addEventListener("click", () => {
    window.ArcadeApp.shareText(
      `Shoe Store Match: matched ${matchedPairs}/${totalPairs} of Steve's 2026 links in ${moves} flips! 👟📦`
    );
  });
  popClose.addEventListener("click", closeLinkPopup);
  popupOverlay.addEventListener("click", (e) => {
    if (e.target === popupOverlay) closeLinkPopup();
  });

  window.MatchGame = {
    enter() {
      activeView = true;
      stopTimer();
      clearIntroTimers();
      startOverlay.hidden = false;
      if (introOverlay) introOverlay.hidden = true;
      overOverlay.hidden = true;
      popupOverlay.hidden = true;
      updateModeInfo();
      updateHUD();
    },
    leave() {
      activeView = false;
      stopTimer();
      clearIntroTimers();
      if (introOverlay) introOverlay.hidden = true;
      popupOverlay.hidden = true;
    },
  };
})();

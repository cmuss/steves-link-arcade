/* Game 02: Shoe Store Match v10 — Text-free card fronts, instant clock pause on match until resumed, longer mismatch linger (1.45s), purely time-based! */
(function () {
  const board = document.getElementById("match-board");
  const startOverlay = document.getElementById("match-start-overlay");
  const introOverlay = document.getElementById("match-intro-overlay");
  const overOverlay = document.getElementById("match-over-overlay");
  const popupOverlay = document.getElementById("match-link-popup");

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
  const penaltiesEl = document.getElementById("match-penalties");
  const timerWrapEl = document.getElementById("match-timer-wrap");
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
  const overTime = document.getElementById("match-final-time");
  const overPenalties = document.getElementById("match-final-penalties");
  const overBest = document.getElementById("match-final-best");
  const overQuote = document.getElementById("match-over-quote");

  const BEST_TIME_KEY = "steve_match_best_time_v1";
  const TOTAL_PAIRS = 8;
  const PENALTY_SECS = 3;
  const MISMATCH_LINGER_MS = 1450;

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
      caption: "Match all 8 image pairs in the fastest time! Wrong guess on a box you already saw = +3s penalty.",
    },
  ];

  let deck = [];
  let flipped = [];
  let seenIndices = new Set(); // tracks every card flipped at least once!
  let locked = false;
  let matchedPairs = 0;
  let moves = 0;
  let penalties = 0;
  let elapsed = 0;
  let lastTickMs = 0;
  let timerId = null;
  let pausedForPopup = false;
  let won = false;
  let activeView = false;

  let introTimers = [];
  let introStep = 0;
  let introAfterDone = "play";

  const winLines = [
    "Nice match! Clock paused while you read!",
    "Found it in the back room! Timer paused.",
    "Wait till you see this link! Clock paused.",
    "Fast pull — hit Keep Matching when ready!",
  ];
  const missFreshLines = [
    "Take a good look — remember where these sit!",
    "New box! Lock those images in memory.",
    "Not a match yet — no penalty!",
  ];

  function frontImgFor(item) {
    return item.img;
  }

  function getBestTime() {
    try {
      const v = Number(localStorage.getItem(BEST_TIME_KEY) || "0");
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch (_) {
      return 0;
    }
  }
  function saveBestTime(t) {
    const prev = getBestTime();
    if (!prev || t < prev) {
      try { localStorage.setItem(BEST_TIME_KEY, String(t)); } catch (_) {}
      if (window.ArcadeApp && window.ArcadeApp.refreshUI) window.ArcadeApp.refreshUI();
      return true;
    }
    return false;
  }
  function fmtSec(s) {
    return `${Math.max(0, s).toFixed(1)}s`;
  }

  function say(text, mood = "") {
    speechEl.textContent = text;
    speechEl.classList.toggle("penalty-flash", mood === "mood-penalty");
    steveAvatarEl.classList.remove("mood-win", "mood-miss");
    void steveAvatarEl.offsetWidth;
    if (mood === "mood-win") steveAvatarEl.classList.add("mood-win");
    else if (mood) steveAvatarEl.classList.add("mood-miss");
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function setPaused(val) {
    pausedForPopup = val;
    if (timerWrapEl) timerWrapEl.classList.toggle("is-paused", val);
    if (window.Music && window.Music.setDuck) window.Music.setDuck(Boolean(val));
    if (!val) lastTickMs = performance.now();
  }

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  function startTimer() {
    stopTimer();
    lastTickMs = performance.now();
    timerId = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.25, (now - lastTickMs) * 0.001);
      lastTickMs = now;
      if (!activeView || pausedForPopup || won) return;
      elapsed += dt;
      timerEl.textContent = fmtSec(elapsed);
    }, 100);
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
    if (btnIntroNext) btnIntroNext.textContent = idx >= INTRO_BEATS.length - 1 ? "Start Clock →" : "Next →";
  }

  function finishIntro() {
    clearIntroTimers();
    if (introOverlay) introOverlay.hidden = true;
    if (introAfterDone === "play") launchBoard();
    else startOverlay.hidden = false;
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

  function updateHUD() {
    pairsEl.textContent = `${matchedPairs}/${TOTAL_PAIRS}`;
    if (penaltiesEl) penaltiesEl.textContent = String(penalties);
    timerEl.textContent = fmtSec(elapsed);
    const bt = getBestTime();
    bestEl.textContent = bt ? fmtSec(bt) : "—";
  }

  function openLinkPopup(linkObj) {
    setPaused(true);
    popImg.src = linkObj.img;
    popImg.alt = linkObj.title;
    popBadge.textContent = `${linkObj.platform} · ${linkObj.handle}`;
    popTitle.textContent = linkObj.title;
    popMeta.textContent = `Shared ${linkObj.date} · Clock paused until you resume`;
    popRecap.textContent = linkObj.recap;
    popOpen.href = linkObj.url;
    popupOverlay.hidden = false;
    syncPauseUI();
  }

  function closeLinkPopup() {
    popupOverlay.hidden = true;
    setPaused(false);
    if (matchedPairs >= TOTAL_PAIRS) {
      finishGame();
    } else {
      say("Clock running — match the next pair!", "");
      syncPauseUI();
    }
  }

  function finishGame() {
    won = true;
    stopTimer();
    setPaused(false);
    locked = true;
    const isBest = saveBestTime(elapsed);
    window.SFX.gold();
    overKicker.textContent = isBest ? "NEW FASTEST TIME!" : "ALL 8 PAIRS MATCHED!";
    if (overTime) overTime.textContent = fmtSec(elapsed);
    if (overPenalties) overPenalties.textContent = `${penalties} (+${penalties * PENALTY_SECS}s)`;
    const bt = getBestTime();
    overBest.textContent = bt ? fmtSec(bt) : fmtSec(elapsed);
    overQuote.textContent = penalties === 0
      ? `Perfect memory! Cleared all 8 Dick's gift box pairs in ${fmtSec(elapsed)} with ZERO penalties!`
      : `Finished in ${fmtSec(elapsed)} (${penalties} repeat-flip penalt${penalties === 1 ? "y" : "ies"} = +${penalties * PENALTY_SECS}s)!`;
    overOverlay.hidden = false;
    syncPauseUI();
    updateHUD();
  }

  function buildBoard() {
    const all = window.STEVE_DATA.matchLinks;
    const chosen = shuffle(all).slice(0, TOTAL_PAIRS);
    deck = shuffle(chosen.concat(chosen).map((item, idx) => ({ uid: idx, item, matched: false })));

    board.className = "match-board grid-4x4";
    board.innerHTML = "";
    flipped = [];
    seenIndices = new Set();
    locked = false;
    matchedPairs = 0;
    moves = 0;
    penalties = 0;
    elapsed = 0;
    won = false;
    setPaused(false);

    deck.forEach((card, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mem-card";
      btn.setAttribute("aria-label", `Dick's gift box ${idx + 1}`);
      btn.innerHTML = `
        <span class="mem-card-inner">
          <span class="mem-face mem-back">
            <span class="sbox-lid-lip" aria-hidden="true"><span class="sbox-lid-gloss"></span></span>
            <span class="sbox-dicks-mark" aria-hidden="true">DICK<svg class="sbox-ball" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="#ea580c" stroke="#14121d" stroke-width="2"/><path d="M2 12 H22 M12 2 V22 M5 5 Q12 12 5 19 M19 5 Q12 12 19 19" fill="none" stroke="#14121d" stroke-width="1.6"/></svg>S</span>
          </span>
          <span class="mem-face mem-front">
            <img src="${frontImgFor(card.item)}" alt="" loading="eager" />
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
    say("Race the clock! Repeat-flip miss = +3s!", "");
  }

  function flipCard(idx, el) {
    if (!activeView || locked || pausedForPopup || manualPaused || won) return;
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
        // Pause the clock IMMEDIATELY on a correct match until player clicks Keep Matching!
        setPaused(true);
        a.matched = true;
        b.matched = true;
        seenIndices.add(aIdx);
        seenIndices.add(bIdx);
        matchedPairs += 1;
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
        // Penalty ONLY if either mismatched card was ALREADY flipped before!
        const sawBefore = seenIndices.has(aIdx) || seenIndices.has(bIdx);
        seenIndices.add(aIdx);
        seenIndices.add(bIdx);
        locked = true;
        if (sawBefore) {
          penalties += 1;
          elapsed += PENALTY_SECS;
          a.el.classList.add("is-penalty");
          b.el.classList.add("is-penalty");
          window.SFX.oops();
          say(`+${PENALTY_SECS}s PENALTY! Already flipped one of those!`, "mood-penalty");
        } else {
          window.SFX.pop();
          say(missFreshLines[moves % missFreshLines.length], "mood-miss");
        }
        updateHUD();
        // Linger longer (1.45s) so players can clearly memorize both card positions!
        setTimeout(() => {
          a.el.classList.remove("is-flipped", "is-penalty");
          b.el.classList.remove("is-flipped", "is-penalty");
          flipped = [];
          locked = false;
        }, MISMATCH_LINGER_MS);
      }
    }
  }

  let manualPaused = false;
  const pauseOverlay = document.getElementById("match-pause-overlay");
  const btnPause = document.getElementById("btn-match-pause");
  const btnResume = document.getElementById("btn-match-resume");
  const btnPauseRestart = document.getElementById("btn-match-pause-restart");

  function syncPauseUI() {
    const canPause = activeView && !won && startOverlay.hidden && popupOverlay.hidden;
    if (btnPause) {
      btnPause.disabled = !canPause;
      btnPause.textContent = manualPaused ? "▶ Resume" : "⏸ Pause";
      btnPause.setAttribute("aria-pressed", manualPaused ? "true" : "false");
      btnPause.classList.toggle("is-paused", manualPaused);
    }
    if (pauseOverlay) pauseOverlay.hidden = !manualPaused;
  }

  function setManualPaused(next) {
    if (!activeView || won || !startOverlay.hidden || !popupOverlay.hidden) return;
    manualPaused = Boolean(next);
    setPaused(manualPaused);
    window.SFX.unlock(); window.SFX.tap();
    syncPauseUI();
  }

  function launchBoard() {
    window.SFX.unlock();
    window.SFX.tap();
    manualPaused = false;
    startOverlay.hidden = true;
    if (introOverlay) introOverlay.hidden = true;
    if (pauseOverlay) pauseOverlay.hidden = true;
    overOverlay.hidden = true;
    popupOverlay.hidden = true;
    buildBoard();
    startTimer();
    syncPauseUI();
  }

  document.getElementById("btn-match-start").addEventListener("click", launchBoard);
  document.getElementById("btn-match-retry").addEventListener("click", launchBoard);
  if (btnPause) btnPause.addEventListener("click", () => setManualPaused(!manualPaused));
  if (btnResume) btnResume.addEventListener("click", () => setManualPaused(false));
  if (btnPauseRestart) btnPauseRestart.addEventListener("click", launchBoard);
  window.addEventListener("keydown", (e) => {
    if (!activeView) return;
    if (e.code === "KeyP" || e.code === "Escape") {
      if (!won && startOverlay.hidden && popupOverlay.hidden) {
        e.preventDefault();
        setManualPaused(!manualPaused);
      }
    }
  });
  let matchSharing = false;
  document.getElementById("btn-match-share").addEventListener("click", async () => {
    if (matchSharing) return;
    matchSharing = true;
    try {
      const bt = getBestTime();
      const isBest = bt > 0 && elapsed <= bt;
      const penLabel = `${penalties} penalt${penalties === 1 ? "y" : "ies"}`;
      const prefix = isBest ? "NEW BEST! " : "";
      const headline = `${prefix}Shoe Box Memory Match (4×4): cleared in ${fmtSec(elapsed)} with ${penLabel}! 👟⏱️`;
      if (window.ArcadeApp.shareScoreCard) {
        await window.ArcadeApp.shareScoreCard({
          theme: "match",
          spriteSrc: "assets/sprites-full/shoes.webp",
          isBest,
          kicker: "SHOE BOX MEMORY MATCH · 4×4",
          accent: "#34d399",
          scoreText: fmtSec(elapsed),
          detailText: penLabel,
          badgeText: isBest ? "NEW RECORD!" : `BEST ${fmtSec(bt || elapsed)}`,
          gameTitle: "Shoe Box Memory Match · 24 Steve Links",
          filename: `steves-shoe-box-memory-match-${Math.round(elapsed)}s.jpg`,
          toastLabel: "memory match card",
          headline,
        });
      } else {
        await window.ArcadeApp.shareText(headline);
      }
    } finally {
      matchSharing = false;
    }
  });
  // Only resume clock when the player explicitly clicks "Keep Matching"!
  popClose.addEventListener("click", closeLinkPopup);

  window.MatchGame = {
    getBestTime,
    enter() {
      activeView = true;
      manualPaused = false;
      stopTimer();
      clearIntroTimers();
      setPaused(false);
      startOverlay.hidden = false;
      if (introOverlay) introOverlay.hidden = true;
      if (pauseOverlay) pauseOverlay.hidden = true;
      overOverlay.hidden = true;
      popupOverlay.hidden = true;
      syncPauseUI();
      updateHUD();
      if (window.Music && window.Music.enterMatch) window.Music.enterMatch();
    },
    leave() {
      activeView = false;
      stopTimer();
      setPaused(false);
      clearIntroTimers();
      if (introOverlay) introOverlay.hidden = true;
      popupOverlay.hidden = true;
    },
    debugFlipPair(a, b) {
      flipCard(a, deck[a].el);
      flipCard(b, deck[b].el);
    },
    getStateForTest() {
      return {
        penalties,
        elapsed,
        pausedForPopup,
        seenCount: seenIndices.size,
        firstPairIds: deck.map((c) => c.item.id),
      };
    },
  };
})();

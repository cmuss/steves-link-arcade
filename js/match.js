/* Game 02: Shoe Store Match — Memory Match with comic art from Steve's real 2026 links + recap pop-up linking out! */
(function () {
  const board = document.getElementById("match-board");
  const startOverlay = document.getElementById("match-start-overlay");
  const overOverlay = document.getElementById("match-over-overlay");
  const popupOverlay = document.getElementById("match-link-popup");

  const modeButtons = document.querySelectorAll("[data-match-mode]");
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

  let mode = "quick"; // 'quick' (4x4), 'full' (4x6), 'rush' (4x4 timed 60s)
  let deck = [];
  let flipped = [];
  let locked = false;
  let matchedPairs = 0;
  let totalPairs = 8;
  let moves = 0;
  let streak = 0;
  let timeLeft = 60;
  let timerId = null;
  let pausedForPopup = false;
  let won = false;
  let activeView = false;

  const winLines = [
    "Ooh, nice match!",
    "Found it in the archives!",
    "Wait till you see this one!",
    "Size 11? Maybe later!",
  ];
  const missLines = [
    "Sir, excuse me!",
    "Try checking the back!",
    "Not a pair — keep scrolling!",
    "Oops, wrong shoebox!",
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

  function updateHUD() {
    pairsEl.textContent = `${matchedPairs}/${totalPairs}`;
    movesEl.textContent = String(moves);
    timerWrap.hidden = mode !== "rush";
    timerEl.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
    bestEl.textContent = String(window.ArcadeApp.getBest("match"));
  }

  function computeScore() {
    const base = matchedPairs * 80;
    const efficiency = Math.max(0, (totalPairs * 3 - moves) * 14);
    const timeBonus = mode === "rush" ? Math.ceil(Math.max(0, timeLeft)) * 6 : 0;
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
    overKicker.textContent = isWin ? (isBest ? "NEW PERSONAL BEST!" : "ALL LINKS MATCHED!") : "BUSTED ON THE CLOCK!";
    overScore.textContent = String(score);
    overMoves.textContent = String(moves);
    overBest.textContent = String(window.ArcadeApp.getBest("match"));
    overQuote.textContent = isWin
      ? `Matched all ${totalPairs} of Steve's 2026 links in ${moves} flips!`
      : `The grumpy manager caught Steve at ${matchedPairs}/${totalPairs} pairs!`;
    overOverlay.hidden = false;
    updateHUD();
  }

  function buildBoard() {
    const all = window.STEVE_DATA.matchLinks;
    totalPairs = mode === "full" ? 12 : 8;
    const chosen = shuffle(all).slice(0, totalPairs);
    deck = shuffle(chosen.concat(chosen).map((item, idx) => ({ uid: idx, item, matched: false })));

    board.className = `match-board ${totalPairs === 12 ? "grid-4x6" : "grid-4x4"}`;
    board.innerHTML = "";
    flipped = [];
    locked = false;
    matchedPairs = 0;
    moves = 0;
    streak = 0;
    timeLeft = 60;
    won = false;
    pausedForPopup = false;

    deck.forEach((card, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mem-card";
      btn.setAttribute("aria-label", `Shoebox card ${idx + 1}`);
      btn.innerHTML = `
        <span class="mem-card-inner">
          <span class="mem-face mem-back">
            <span class="mem-back-brand">SZ 11</span>
            <span class="mem-back-sub">2026</span>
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
    say(mode === "rush" ? "Manager's watching—hurry!" : "Flip two matching links!", "");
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
        if (mode === "rush" && streak >= 2) {
          timeLeft = Math.min(90, timeLeft + 5);
        }
        a.el.classList.add("is-matched");
        b.el.classList.add("is-matched");
        flipped = [];
        window.SFX.gold();
        say(winLines[matchedPairs % winLines.length], "mood-win");
        updateHUD();

        // Pause briefly so user sees the matched pair, then show real link recap popup!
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

  function startGame() {
    window.SFX.unlock();
    window.SFX.tap();
    stopTimer();
    startOverlay.hidden = true;
    overOverlay.hidden = true;
    popupOverlay.hidden = true;
    buildBoard();

    if (mode === "rush") {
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

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      mode = btn.getAttribute("data-match-mode");
      modeButtons.forEach((b) => b.classList.toggle("selected", b === btn));
      window.SFX.tap();
    });
  });

  document.getElementById("btn-match-start").addEventListener("click", startGame);
  document.getElementById("btn-match-retry").addEventListener("click", startGame);
  document.getElementById("btn-match-share").addEventListener("click", () => {
    window.ArcadeApp.shareText(
      `Shoe Store Match: matched ${matchedPairs}/${totalPairs} of Steve's 2026 links in ${moves} flips! 👟🔗`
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
      startOverlay.hidden = false;
      overOverlay.hidden = true;
      popupOverlay.hidden = true;
      updateHUD();
    },
    leave() {
      activeView = false;
      stopTimer();
      popupOverlay.hidden = true;
    },
  };
})();

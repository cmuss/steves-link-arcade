/* Game 04: Cozy Rug Solitaire v7 — Clean fanned waste pile, auto playable-card hints after 2 dead clicks, Undo/Redo, Restart Same Deal, Smart-Tap toggle, Stats & 3 Win FX! */
(function () {
  const tableEl = document.getElementById("sol-table");
  const stockEl = document.getElementById("sol-stock");
  const wasteEl = document.getElementById("sol-waste");
  const foundEls = Array.from(document.querySelectorAll("[data-sol-found]"));
  const tabEls = Array.from(document.querySelectorAll("[data-sol-col]"));
  const rugSteveEl = document.getElementById("sol-rug-steve");
  const moodEl = document.getElementById("sol-mood");
  const movesEl = document.getElementById("sol-moves");
  const timeEl = document.getElementById("sol-time");
  const winsEl = document.getElementById("sol-wins");
  const drawBtn = document.getElementById("btn-sol-draw");
  const backBtn = document.getElementById("btn-sol-back");
  const undoBtn = document.getElementById("btn-sol-undo");
  const redoBtn = document.getElementById("btn-sol-redo");
  const restartBtn = document.getElementById("btn-sol-restart");
  const autoBtn = document.getElementById("btn-sol-autofinish");
  const winOverlay = document.getElementById("sol-win-overlay");
  const winStats = document.getElementById("sol-win-stats");
  const fxCanvas = document.getElementById("sol-win-fx");
  const fxBtn = document.getElementById("btn-sol-next-fx");
  const fxLabel = document.getElementById("sol-fx-name");

  const SUITS = [
    { key: "H", sym: "♥", color: "red",   label: "Hearts" },
    { key: "D", sym: "♦", color: "red",   label: "Diamonds" },
    { key: "C", sym: "♣", color: "black", label: "Clubs" },
    { key: "S", sym: "♠", color: "black", label: "Spades" },
  ];
  const RANKS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

  const PIP_LAYOUTS = {
    2:  [[50, 20, 0], [50, 80, 1]],
    3:  [[50, 18, 0], [50, 50, 0], [50, 82, 1]],
    4:  [[28, 20, 0], [72, 20, 0], [28, 80, 1], [72, 80, 1]],
    5:  [[28, 20, 0], [72, 20, 0], [50, 50, 0], [28, 80, 1], [72, 80, 1]],
    6:  [[28, 20, 0], [72, 20, 0], [28, 50, 0], [72, 50, 0], [28, 80, 1], [72, 80, 1]],
    7:  [[28, 20, 0], [72, 20, 0], [50, 35, 0], [28, 52, 0], [72, 52, 0], [28, 80, 1], [72, 80, 1]],
    8:  [[28, 19, 0], [72, 19, 0], [50, 34, 0], [28, 50, 0], [72, 50, 0], [50, 66, 1], [28, 81, 1], [72, 81, 1]],
    9:  [[28, 18, 0], [72, 18, 0], [28, 39, 0], [72, 39, 0], [50, 50, 0], [28, 61, 1], [72, 61, 1], [28, 82, 1], [72, 82, 1]],
    10: [[28, 17, 0], [72, 17, 0], [50, 30, 0], [28, 39, 0], [72, 39, 0], [28, 61, 1], [72, 61, 1], [50, 70, 1], [28, 83, 1], [72, 83, 1]],
  };

  // Queens = Sherry, Candice, Courtney, April · Kings = ALL Steve · Jacks = ALL Colin · Aces = Christmas holiday themed!
  const FACE_MAP = {
    "QC": { img: "assets/family/sherry.webp",        alt: "Queen of Clubs" },
    "QH": { img: "assets/family/candice.webp",       alt: "Queen of Hearts" },
    "QD": { img: "assets/family/courtney.webp",      alt: "Queen of Diamonds" },
    "QS": { img: "assets/family/april.webp",         alt: "Queen of Spades" },
    "KH": { img: "assets/sprites/steve-bike.webp",   alt: "King of Hearts" },
    "KD": { img: "assets/sprites/steve-car.webp",    alt: "King of Diamonds" },
    "KC": { img: "assets/sprites/steve-coach.webp",  alt: "King of Clubs" },
    "KS": { img: "assets/sprites/steve-shoes.webp",  alt: "King of Spades" },
    "JH": { img: "assets/family/colin.webp",         alt: "Jack of Hearts" },
    "JD": { img: "assets/family/colin.webp",         alt: "Jack of Diamonds" },
    "JC": { img: "assets/family/colin.webp",         alt: "Jack of Clubs" },
    "JS": { img: "assets/family/colin.webp",         alt: "Jack of Spades" },
    "AH": { img: "assets/cards/ace-h.svg",           alt: "Holiday Wreath Ace of Hearts" },
    "AD": { img: "assets/cards/ace-d.svg",           alt: "Holiday Ornament Ace of Diamonds" },
    "AC": { img: "assets/cards/ace-c.svg",           alt: "Christmas Tree Ace of Clubs" },
    "AS": { img: "assets/cards/ace-s.svg",           alt: "Santa Hat Ace of Spades" },
  };

  const HOLIDAY_SCENES = [
    { id: "fireplace", label: "Scene: Cozy Fireplace" },
    { id: "snowy",     label: "Scene: Snowy Pines" },
    { id: "candy",     label: "Scene: Candy Cane" },
    { id: "midnight",  label: "Scene: Midnight Lights" },
  ];
  const SCENE_KEY = "steve_sol_holiday_scene_v1";
  let sceneIdx = 0;
  try {
    const saved = localStorage.getItem(SCENE_KEY);
    const foundI = HOLIDAY_SCENES.findIndex((x) => x.id === saved);
    if (foundI >= 0) sceneIdx = foundI;
  } catch (_) {}
  const scenePickerBtns = Array.from(document.querySelectorAll("[data-sol-scene]"));
  function applyHolidayScene() {
    const sc = HOLIDAY_SCENES[sceneIdx];
    tableEl.setAttribute("data-holiday-scene", sc.id);
    scenePickerBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-sol-scene") === sc.id));
    try { localStorage.setItem(SCENE_KEY, sc.id); } catch (_) {}
  }

  const FX_MODES = [
    { id: "cascade",  name: "Classic Card Cascade" },
    { id: "confetti", name: "Confetti & Starbursts" },
    { id: "spiral",   name: "Pinwheel Fan Spiral" },
  ];

  let stock = [], waste = [], found = [[], [], [], []], tab = [[], [], [], [], [], [], []];
  let initialDealSnapshot = null;
  let undoStack = [];
  let redoStack = [];
  let drawCount = 3;
  let cardBack = "neon";
  let moves = 0, secs = 0, timerId = null;
  let selected = null;
  let showingOptions = false;
  let shakingSrc = null, shakeTimer = null, winPopupTimer = null;
  let hintTarget = null;
  let hintStep = 0; // 0 = show all playable, 1 = focus best single move
  let deadClicks = 0; // auto-highlights playable cards after 2 unproductive clicks!
  let showPlayableGlow = false;
  let lastFlippedIds = new Set();

  let activeView = false;
  let won = false;
  let autoCompleting = false;
  let dealAnimating = false;
  let dragState = null;

  let fxRaf = null, fxCtx = null, fxModeIdx = 0, fxItems = [], fxStart = 0, fxActive = false;

  const STATS_KEY = "steve_solitaire_stats_v2";
  function loadStats() {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      if (raw) return Object.assign({ wins: 0, streak: 0, bestMoves: 0, bestTime: 0 }, JSON.parse(raw));
      const oldWins = Number(localStorage.getItem("steve_solitaire_wins_v1") || "0");
      return { wins: oldWins, streak: 0, bestMoves: 0, bestTime: 0 };
    } catch (_) {
      return { wins: 0, streak: 0, bestMoves: 0, bestTime: 0 };
    }
  }
  function saveWinStats(mv, tm) {
    const st = loadStats();
    st.wins += 1;
    st.streak += 1;
    if (!st.bestMoves || mv < st.bestMoves) st.bestMoves = mv;
    if (!st.bestTime || tm < st.bestTime) st.bestTime = tm;
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (_) {}
    return st;
  }

  function cloneState() {
    const c = (arr) => arr.map((x) => ({ ...x }));
    return {
      stock: c(stock), waste: c(waste),
      found: found.map(c), tab: tab.map(c),
      moves,
    };
  }
  function restoreState(snap) {
    const c = (arr) => arr.map((x) => ({ ...x }));
    stock = c(snap.stock); waste = c(snap.waste);
    found = snap.found.map(c); tab = snap.tab.map(c);
    moves = snap.moves;
  }
  function pushUndo() {
    undoStack.push(cloneState());
    if (undoStack.length > 150) undoStack.shift();
    redoStack = [];
  }

  function makeDeck() {
    const d = [];
    for (const s of SUITS) {
      for (let r = 1; r <= 13; r++) {
        d.push({ suit: s.key, sym: s.sym, color: s.color, rank: r, label: RANKS[r], up: false, id: `${s.key}${r}` });
      }
    }
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }

  function cheer(text, cls = "kick-fast") {
    moodEl.textContent = text;
    rugSteveEl.classList.remove("kick-fast", "shrug");
    void rugSteveEl.offsetWidth;
    rugSteveEl.classList.add(cls);
  }

  function getCardsForSrc(src) {
    if (!src) return [];
    if (src.zone === "waste") return waste.length ? [waste[waste.length - 1]] : [];
    if (src.zone === "found") return found[src.fi].length ? [found[src.fi][found[src.fi].length - 1]] : [];
    if (src.zone === "tab") {
      const col = tab[src.col];
      if (!col || !col[src.idx] || !col[src.idx].up) return [];
      return col.slice(src.idx);
    }
    return [];
  }

  function suitIndex(k) { return SUITS.findIndex((s) => s.key === k); }

  function canCardGoFoundAt(card, fi) {
    if (!card || fi < 0 || fi >= found.length) return false;
    const pile = found[fi];
    if (!pile.length) return card.rank === 1;
    return pile[0].suit === card.suit && pile.length === card.rank - 1;
  }

  function getValidFoundTargets(card) {
    if (!card) return [];
    const out = [];
    for (let fi = 0; fi < found.length; fi++) {
      if (canCardGoFoundAt(card, fi)) out.push(fi);
    }
    return out;
  }

  function canGoFound(card) {
    const targets = getValidFoundTargets(card);
    return targets.length ? targets[0] : -1;
  }

  function canGoTab(card, colIdx) {
    if (!card) return false;
    const col = tab[colIdx];
    if (!col.length) return card.rank === 13;
    const top = col[col.length - 1];
    return top.up && top.color !== card.color && top.rank === card.rank + 1;
  }

  function computeValidDrops(src) {
    const cards = getCardsForSrc(src);
    if (!cards.length) return { found: [], cols: [] };
    const top = cards[0];
    const validFound = cards.length === 1
      ? getValidFoundTargets(top).filter((fi) => !(src.zone === "found" && src.fi === fi))
      : [];
    const validCols = [];
    for (let c = 0; c < 7; c++) {
      if (src.zone === "tab" && src.col === c) continue;
      if (canGoTab(top, c)) validCols.push(c);
    }
    return { found: validFound, cols: validCols };
  }

  // Finds every meaningful playable move (avoids pointless shuffling of a King from one empty column to another)
  function findAllPlayableMoves() {
    const list = [];
    if (waste.length) {
      const top = waste[waste.length - 1];
      const fi = canGoFound(top);
      if (fi >= 0) list.push({ src: { zone: "waste" }, dest: { zone: "found", fi }, prio: 100 });
      for (let c = 0; c < 7; c++) {
        if (canGoTab(top, c)) list.push({ src: { zone: "waste" }, dest: { zone: "tab", col: c }, prio: 70 });
      }
    }
    for (let c = 0; c < 7; c++) {
      const col = tab[c];
      for (let i = 0; i < col.length; i++) {
        const card = col[i];
        if (!card.up) continue;
        // Foundation move (only top card)
        if (i === col.length - 1) {
          const fi = canGoFound(card);
          if (fi >= 0) list.push({ src: { zone: "tab", col: c, idx: i }, dest: { zone: "found", fi }, prio: card.rank <= 2 ? 110 : 95 });
        }
        // Only highlight tableau moves that either uncover a face-down card or move onto a non-empty slot meaningfully
        const isBaseKing = card.rank === 13 && i === 0;
        const uncoversHidden = i > 0 && !col[i - 1].up;
        for (let d = 0; d < 7; d++) {
          if (d === c) continue;
          if (!canGoTab(card, d)) continue;
          if (isBaseKing && !tab[d].length) continue; // pointless King->empty
          if (!uncoversHidden && !tab[d].length && i === 0) continue;
          if (uncoversHidden) {
            list.push({ src: { zone: "tab", col: c, idx: i }, dest: { zone: "tab", col: d }, prio: 85 });
          } else if (i > 0 && col[i - 1].up && !tab[d].length) {
            // Skip splitting face-up runs unnecessarily in hints unless needed
            continue;
          } else if (i === col.length - 1 && tab[d].length) {
            list.push({ src: { zone: "tab", col: c, idx: i }, dest: { zone: "tab", col: d }, prio: 40 });
          }
        }
      }
    }
    list.sort((a, b) => b.prio - a.prio);
    return list;
  }

  function hasAnyProgressInStock() {
    if (!stock.length && !waste.length) return false;
    // Simulate walking through stock/waste cycles at drawCount
    const full = waste.concat(stock.slice().reverse());
    for (let i = 0; i < full.length; i++) {
      const c = full[i];
      if (canGoFound(c) >= 0) return true;
      for (let col = 0; col < 7; col++) if (canGoTab(c, col)) return true;
    }
    return false;
  }

  function getPlayableSrcKeySet() {
    const set = new Set();
    findAllPlayableMoves().forEach((m) => {
      if (m.src.zone === "waste") set.add("waste");
      else if (m.src.zone === "tab") set.add(`tab-${m.src.col}-${m.src.idx}`);
    });
    return set;
  }

  function revealTop(colIdx) {
    const col = tab[colIdx];
    if (col.length && !col[col.length - 1].up) {
      col[col.length - 1].up = true;
      lastFlippedIds.add(col[col.length - 1].id);
    }
  }

  function stopWinFX() {
    fxActive = false;
    if (fxRaf) { cancelAnimationFrame(fxRaf); fxRaf = null; }
    if (fxCanvas) {
      fxCanvas.hidden = true;
      if (fxCtx) fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    }
  }

  function newDeal(animate = true) {
    stopWinFX();
    const d = makeDeck();
    stock = []; waste = []; found = [[], [], [], []]; tab = [[], [], [], [], [], [], []];
    undoStack = []; redoStack = [];
    selected = null; showingOptions = false; shakingSrc = null; if (winPopupTimer) { clearTimeout(winPopupTimer); winPopupTimer = null; } hintTarget = null; hintStep = 0; deadClicks = 0; showPlayableGlow = false;
    moves = 0; secs = 0; won = false; autoCompleting = false;
    lastFlippedIds.clear();
    winOverlay.hidden = true;
    for (let c = 0; c < 7; c++) {
      for (let i = 0; i <= c; i++) {
        const card = d.pop();
        card.up = i === c;
        tab[c].push(card);
      }
    }
    stock = d;
    initialDealSnapshot = cloneState();
    dealAnimating = Boolean(animate);
    startTimer();
    cheer(`Draw-${drawCount} deal! Drag cards or tap to highlight spots.`, "kick-fast");
    render();
    if (dealAnimating) runDealFlight();
  }

  function restartSameDeal() {
    if (!initialDealSnapshot) { newDeal(true); return; }
    stopWinFX();
    restoreState(initialDealSnapshot);
    undoStack = []; redoStack = [];
    selected = null; showingOptions = false; shakingSrc = null; if (winPopupTimer) { clearTimeout(winPopupTimer); winPopupTimer = null; } hintTarget = null; hintStep = 0; deadClicks = 0; showPlayableGlow = false;
    secs = 0; won = false; autoCompleting = false; lastFlippedIds.clear();
    winOverlay.hidden = true;
    startTimer();
    cheer("Restarted the same deal — good luck!", "kick-fast");
    render();
  }

  function runDealFlight() {
    const stockRect = stockEl.getBoundingClientRect();
    let idx = 0;
    const nodes = [];
    tabEls.forEach((colEl) => {
      colEl.querySelectorAll(".sol-card").forEach((cardEl) => {
        const r = cardEl.getBoundingClientRect();
        const dx = stockRect.left - r.left;
        const dy = stockRect.top - r.top;
        cardEl.style.transition = "none";
        cardEl.style.transform = `translate(${dx}px, ${dy}px) rotate(${(idx % 2 === 0 ? -1 : 1) * 14}deg) scale(0.85)`;
        cardEl.style.opacity = "0.25";
        nodes.push({ el: cardEl, delay: idx * 22 });
        idx += 1;
      });
    });
    void tableEl.offsetHeight;
    requestAnimationFrame(() => {
      nodes.forEach(({ el, delay }) => {
        el.style.transition = `transform 0.34s cubic-bezier(0.22, 1.12, 0.36, 1) ${delay}ms, opacity 0.22s ease ${delay}ms`;
        el.style.transform = "";
        el.style.opacity = "1";
      });
      setTimeout(() => {
        nodes.forEach(({ el }) => { el.style.transition = ""; el.style.transform = ""; });
        dealAnimating = false;
      }, nodes.length * 22 + 400);
    });
  }

  function startTimer() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      if (!activeView || won) return;
      secs += 1;
      timeEl.textContent = fmtTime(secs);
    }, 1000);
  }

  function fmtTime(s) {
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, "0")}`;
  }

  function drawFromStock() {
    if (won || autoCompleting) return;
    window.SFX.unlock();
    pushUndo();
    selected = null; hintTarget = null; hintStep = 0; showPlayableGlow = false; deadClicks = 0;
    if (!stock.length) {
      if (!waste.length) return;
      stock = waste.reverse().map((c) => ({ ...c, up: false }));
      waste = [];
      window.SFX.tap();
      cheer("Recycled the deck!", "");
    } else {
      const n = Math.min(drawCount, stock.length);
      for (let i = 0; i < n; i++) {
        const c = stock.pop();
        c.up = true;
        waste.push(c);
      }
      window.SFX.tap();
    }
    moves += 1;
    render();
    checkStuckStatus();
  }

  function checkStuckStatus() {
    const pm = findAllPlayableMoves();
    if (!pm.length && !hasAnyProgressInStock()) {
      cheer("No legal moves left — try Undo or Restart!", "shrug");
    }
  }

  function moveCards(src, dest) {
    pushUndo();
    hintTarget = null;
    hintStep = 0;
    deadClicks = 0;
    showPlayableGlow = false;
    lastFlippedIds.clear();
    let moved = [];
    if (src.zone === "waste") {
      moved = [waste.pop()];
    } else if (src.zone === "tab") {
      moved = tab[src.col].splice(src.idx);
      revealTop(src.col);
    } else if (src.zone === "found") {
      moved = [found[src.fi].pop()];
    }
    if (dest.zone === "found") {
      found[dest.fi].push(moved[0]);
      window.SFX.gold();
      cheer("Sent to Foundation! Nice!", "kick-fast");
    } else {
      tab[dest.col].push(...moved);
      window.SFX.tap();
    }
    moves += 1;
    selected = null;
    showingOptions = false;
    render();
    checkWinOrAuto();
  }

  function smartAutoMove(src) {
    const cards = getCardsForSrc(src);
    if (!cards.length) return false;
    if (cards.length === 1) {
      const fi = canGoFound(cards[0]);
      if (fi >= 0 && !(src.zone === "found" && src.fi === fi)) {
        moveCards(src, { zone: "found", fi });
        return true;
      }
    }
    for (let c = 0; c < 7; c++) {
      if (src.zone === "tab" && c === src.col) continue;
      if (tab[c].length && canGoTab(cards[0], c)) {
        moveCards(src, { zone: "tab", col: c });
        return true;
      }
    }
    for (let c = 0; c < 7; c++) {
      if (src.zone === "tab" && c === src.col) continue;
      if (!tab[c].length && cards[0].rank === 13 && !(src.zone === "tab" && src.idx === 0)) {
        moveCards(src, { zone: "tab", col: c });
        return true;
      }
    }
    return false;
  }

  function isSameSrc(a, b) {
    if (!a || !b || a.zone !== b.zone) return false;
    if (a.zone === "waste") return true;
    if (a.zone === "found") return a.fi === b.fi;
    return a.col === b.col && a.idx === b.idx;
  }

  function recordDeadClick() {
    deadClicks += 1;
    if (deadClicks >= 2) {
      const playable = findAllPlayableMoves();
      if (playable.length > 0) {
        cheer("Tap Hint anytime if you'd like to see a move!", "kick-fast");
      } else {
        cheer(stock.length ? "Try flipping the Draw pile!" : "No moves left — try Undo or Restart!", "shrug");
      }
    }
  }

  function triggerCardShake(src) {
    shakingSrc = src;
    if (shakeTimer) clearTimeout(shakeTimer);
    if (window.SFX && window.SFX.oops) window.SFX.oops();
    else if (window.SFX) window.SFX.tap();
    render();
    shakeTimer = setTimeout(() => {
      shakingSrc = null;
      document.querySelectorAll(".sol-card.sol-shake").forEach((el) => el.classList.remove("sol-shake"));
    }, 440);
  }

  function handleCardTap(src) {
    if (won || autoCompleting) return;
    window.SFX.unlock();
    if (src.zone === "tab" && !tab[src.col][src.idx]?.up) return;

    // If something is already selected and tapped card is a legal target: move there immediately!
    if (selected && !isSameSrc(selected, src)) {
      if (src.zone === "tab") {
        const cards = getCardsForSrc(selected);
        if (!(selected.zone === "tab" && selected.col === src.col) && canGoTab(cards[0], src.col)) {
          moveCards(selected, { zone: "tab", col: src.col });
          return;
        }
      } else if (src.zone === "found") {
        const cards = getCardsForSrc(selected);
        if (cards.length === 1 && canCardGoFoundAt(cards[0], src.fi)) {
          moveCards(selected, { zone: "found", fi: src.fi });
          return;
        }
      }
    }

    // Second click on the same highlighted card -> show pulsing options OR shake if none!
    if (selected && isSameSrc(selected, src)) {
      const cards = getCardsForSrc(src);
      const c0 = cards[0];
      const lbl = c0 ? `${c0.label}${c0.sym}` : "card";
      if (showingOptions) {
        // 3rd tap acts as a handy quick auto-move!
        if (!smartAutoMove(src)) {
          showingOptions = false;
          triggerCardShake(src);
          recordDeadClick();
        }
        return;
      }
      const valid = computeValidDrops(src);
      const total = valid.found.length + valid.cols.length;
      const isAce = cards.length === 1 && c0 && c0.rank === 1;
      if (total > 0) {
        showingOptions = true;
        deadClicks = 0;
        window.SFX.coin();
        if (isAce && valid.found.length > 0) {
          const fi = valid.found[0];
          cheer(valid.found.length > 1
            ? "Tap any glowing Ace slot at the top!"
            : "Tap the glowing Ace slot at the top!", "kick-fast");
          const slotRect = foundEls[fi]?.getBoundingClientRect();
          if (slotRect && slotRect.top < 0) foundEls[fi].scrollIntoView({ behavior: "smooth", block: "nearest" });
        } else {
          cheer(`${total} option${total > 1 ? "s" : ""} highlighted — tap one to move!`, "kick-fast");
        }
        render();
      } else {
        showingOptions = false;
        recordDeadClick();
        if (!showPlayableGlow) cheer(`No moves for ${lbl} — try another card!`, "shrug");
        triggerCardShake(src);
      }
      return;
    }

    // First click on a card: prominently highlight & elevate it (same standout style as Aces)!
    selected = src;
    showingOptions = false;
    const cards = getCardsForSrc(src);
    const c0 = cards[0];
    const lbl = c0 ? `${c0.label}${c0.sym}` : "card";
    window.SFX.pop();
    cheer(`Selected ${lbl} — tap again to see options (or drag it)!`);
    render();
  }

  function clearDropHighlights() {
    foundEls.forEach((el) => {
      el.classList.remove("drop-valid", "drop-hover", "ace-target", "move-target");
      el.removeAttribute("data-drop-badge");
    });
    tabEls.forEach((el) => {
      el.classList.remove("drop-valid", "drop-hover", "move-target");
      el.removeAttribute("data-drop-badge");
    });
    document.querySelectorAll(".sol-card.move-target").forEach((el) => {
      el.classList.remove("move-target", "drop-valid");
      el.removeAttribute("data-drop-badge");
    });
  }

  function applyDropHighlights(src, forceShow = false) {
    clearDropHighlights();
    if (!src || (!showingOptions && !forceShow)) return;
    const cards = getCardsForSrc(src);
    const isAce = cards.length === 1 && cards[0].rank === 1;
    const valid = computeValidDrops(src);
    valid.found.forEach((fi) => {
      const fEl = foundEls[fi];
      if (!fEl) return;
      fEl.classList.add("drop-valid", "ace-target");
      fEl.setAttribute("data-drop-badge", isAce ? "↑ ACE" : "↑ UP");
    });
    valid.cols.forEach((c) => {
      const colEl = tabEls[c];
      if (!colEl) return;
      if (forceShow) {
        colEl.classList.add("drop-valid");
        return;
      }
      const target = colEl.lastElementChild || colEl;
      target.classList.add("drop-valid", "move-target");
      target.setAttribute("data-drop-badge", colEl.lastElementChild ? "HERE" : "DROP");
    });
  }

  // ---------- DRAG & DROP ----------
  function findDropTarget(clientX, clientY, src) {
    const valid = computeValidDrops(src);
    for (const fi of valid.found) {
      const r = foundEls[fi].getBoundingClientRect();
      if (clientX >= r.left - 10 && clientX <= r.right + 10 && clientY >= r.top - 10 && clientY <= r.bottom + 14) {
        return { zone: "found", fi, el: foundEls[fi] };
      }
    }
    for (const c of valid.cols) {
      const r = tabEls[c].getBoundingClientRect();
      const colBottom = Math.max(r.bottom, r.top + 140);
      if (clientX >= r.left - 8 && clientX <= r.right + 8 && clientY >= r.top - 10 && clientY <= colBottom + 24) {
        return { zone: "tab", col: c, el: tabEls[c] };
      }
    }
    return null;
  }

  function buildCardInnerHTML(card) {
    const faceKey = `${card.label}${card.suit}`;
    const face = FACE_MAP[faceKey];
    if (face) {
      return `
        <span class="sol-corner top"><strong>${card.label}</strong><span>${card.sym}</span></span>
        <span class="sol-face-art">
          <span class="sol-medallion">
            <img src="${face.img}" alt="${face.alt}" draggable="false" />
          </span>
        </span>
        <span class="sol-corner bot"><strong>${card.label}</strong><span>${card.sym}</span></span>`;
    }
    const pips = PIP_LAYOUTS[card.rank];
    if (pips) {
      const pipHtml = pips.map(([px, py, inv]) =>
        `<span class="gp${inv ? " inv" : ""}" style="left:${px}%;top:${py}%">${card.sym}</span>`
      ).join("");
      return `
        <span class="sol-corner top"><strong>${card.label}</strong><span>${card.sym}</span></span>
        <span class="sol-pip-grid">${pipHtml}</span>
        <span class="sol-corner bot"><strong>${card.label}</strong><span>${card.sym}</span></span>`;
    }
    return `
      <span class="sol-corner top"><strong>${card.label}</strong><span>${card.sym}</span></span>
      <span class="sol-pip">${card.sym}</span>
      <span class="sol-corner bot"><strong>${card.label}</strong><span>${card.sym}</span></span>`;
  }

  function buildDragGhost(cards, refRect) {
    const ghost = document.createElement("div");
    ghost.className = "sol-drag-ghost";
    ghost.style.width = `${refRect.width}px`;
    const stepY = Math.max(18, Math.min(26, refRect.height * 0.28));
    ghost.style.height = `${refRect.height + (cards.length - 1) * stepY}px`;
    cards.forEach((c, i) => {
      const isFace = Boolean(FACE_MAP[`${c.label}${c.suit}`]);
      const cardDiv = document.createElement("div");
      cardDiv.className = `sol-card up ${c.color}${isFace ? " is-face" : ""}`;
      cardDiv.style.top = `${i * stepY}px`;
      cardDiv.style.width = `${refRect.width}px`;
      cardDiv.style.height = `${refRect.height}px`;
      cardDiv.innerHTML = buildCardInnerHTML(c);
      ghost.appendChild(cardDiv);
    });
    document.body.appendChild(ghost);
    return ghost;
  }

  function onPointerMoveGlobal(e) {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    if (!dragState.active && Math.hypot(dx, dy) >= 7) {
      dragState.active = true;
      dragState.ghost = buildDragGhost(dragState.cards, dragState.rect);
      selected = dragState.src;
      applyDropHighlights(dragState.src, true);
      dragState.originEls.forEach((el) => el.classList.add("is-dragging"));
    }
    if (dragState.active && dragState.ghost) {
      dragState.ghost.style.left = `${e.clientX - dragState.offsetX}px`;
      dragState.ghost.style.top = `${e.clientY - dragState.offsetY}px`;
      const hit = findDropTarget(e.clientX, e.clientY, dragState.src);
      foundEls.forEach((el) => el.classList.toggle("drop-hover", Boolean(hit && hit.el === el)));
      tabEls.forEach((el) => el.classList.toggle("drop-hover", Boolean(hit && hit.el === el)));
    }
  }

  function onPointerUpGlobal(e) {
    if (!dragState) return;
    const ds = dragState;
    dragState = null;
    window.removeEventListener("pointermove", onPointerMoveGlobal);
    window.removeEventListener("pointerup", onPointerUpGlobal);
    window.removeEventListener("pointercancel", onPointerUpGlobal);

    if (ds.ghost) ds.ghost.remove();
    ds.originEls.forEach((el) => el.classList.remove("is-dragging"));
    foundEls.forEach((el) => el.classList.remove("drop-hover"));
    tabEls.forEach((el) => el.classList.remove("drop-hover"));

    if (ds.active) {
      const hit = findDropTarget(e.clientX, e.clientY, ds.src);
      if (hit) moveCards(ds.src, hit.zone === "found" ? { zone: "found", fi: hit.fi } : { zone: "tab", col: hit.col });
      else render();
    } else {
      handleCardTap(ds.src);
    }
  }

  function beginCardPointer(e, src, cardEl) {
    if (won || autoCompleting || dealAnimating) return;
    if (e.button && e.button !== 0) return;
    if (src.zone === "tab" && !tab[src.col][src.idx]?.up) return;
    e.preventDefault();
    e.stopPropagation();
    window.SFX.unlock();

    const cards = getCardsForSrc(src);
    const rect = cardEl.getBoundingClientRect();
    let originEls = [cardEl];
    if (src.zone === "tab") {
      originEls = Array.from(tabEls[src.col].querySelectorAll(".sol-card")).slice(src.idx);
    }
    dragState = {
      src, cards, rect, originEls,
      startX: e.clientX, startY: e.clientY,
      offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top,
      active: false, ghost: null,
    };
    window.addEventListener("pointermove", onPointerMoveGlobal, { passive: false });
    window.addEventListener("pointerup", onPointerUpGlobal);
    window.addEventListener("pointercancel", onPointerUpGlobal);
  }

  // ---------- WIN FX ----------
  function startWinFX(forcedModeId) {
    if (!fxCanvas) return;
    if (forcedModeId) {
      const foundIdx = FX_MODES.findIndex((m) => m.id === forcedModeId);
      fxModeIdx = foundIdx >= 0 ? foundIdx : 0;
    }
    const mode = FX_MODES[fxModeIdx];
    if (fxLabel) fxLabel.textContent = mode.name;

    const r = tableEl.getBoundingClientRect();
    const w = Math.max(320, Math.round(r.width));
    const h = Math.max(420, Math.round(r.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.round(w * dpr);
    fxCanvas.height = Math.round(h * dpr);
    fxCtx = fxCanvas.getContext("2d");
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCanvas.hidden = false;
    fxCtx.clearRect(0, 0, w, h);

    fxItems = [];
    fxStart = performance.now();
    fxActive = true;
    const palette = ["#ff5c35", "#ffc629", "#00b8d9", "#22c55e", "#a855f7", "#ec4899"];

    if (mode.id === "cascade") {
      let spawnIdx = 0;
      const pushCard = () => {
        const s = SUITS[spawnIdx % 4];
        const rk = RANKS[13 - (Math.floor(spawnIdx / 4) % 13)];
        fxItems.push({
          x: w * 0.25 + (spawnIdx % 4) * (w * 0.16), y: 44,
          vx: (spawnIdx % 2 === 0 ? 1 : -1) * (2.6 + Math.random() * 2.8),
          vy: -(3 + Math.random() * 4.5),
          sym: s.sym, rank: rk, color: s.color === "red" ? "#dc2626" : "#14121d",
        });
        spawnIdx += 1;
      };
      for (let i = 0; i < 6; i++) pushCard();
      fxCanvas._nextSpawn = 0.22; fxCanvas._pushCard = pushCard;
    } else if (mode.id === "confetti") {
      for (let i = 0; i < 110; i++) {
        const burstX = (i % 3 === 0 ? 0.22 : i % 3 === 1 ? 0.5 : 0.78) * w;
        const ang = Math.random() * Math.PI * 2;
        const sp = 2.2 + Math.random() * 5.8;
        fxItems.push({
          x: burstX, y: h * 0.34,
          vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 2.5,
          w: 7 + Math.random() * 7, h: 4 + Math.random() * 6,
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.25,
          col: palette[i % palette.length], star: i % 9 === 0,
        });
      }
    } else {
      for (let i = 0; i < 28; i++) {
        const s = SUITS[i % 4];
        fxItems.push({
          ang: (i / 28) * Math.PI * 2, rad: 26 + (i % 7) * 18,
          rank: RANKS[(i % 13) + 1], sym: s.sym, color: s.color === "red" ? "#dc2626" : "#14121d",
        });
      }
    }

    const tick = (now) => {
      if (!fxActive || !fxCtx) return;
      const t = (now - fxStart) * 0.001;
      if (mode.id === "cascade") {
        if (t > fxCanvas._nextSpawn && fxItems.length < 28) { fxCanvas._pushCard(); fxCanvas._nextSpawn = t + 0.26; }
        fxItems.forEach((c) => {
          c.vy += 0.34; c.x += c.vx; c.y += c.vy;
          if (c.y > h - 62) { c.y = h - 62; c.vy = -Math.abs(c.vy) * 0.82; }
          if (c.x < 10 || c.x > w - 52) c.vx = -c.vx;
          drawMiniCard(fxCtx, c.x, c.y, 44, 62, c.rank, c.sym, c.color);
        });
      } else if (mode.id === "confetti") {
        fxCtx.clearRect(0, 0, w, h);
        fxItems.forEach((p) => {
          p.vy += 0.14; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
          if (p.y > h + 20) { p.y = -12; p.x = Math.random() * w; p.vy = 1.5 + Math.random() * 2; }
          fxCtx.save(); fxCtx.translate(p.x, p.y); fxCtx.rotate(p.rot);
          fxCtx.fillStyle = p.col; fxCtx.strokeStyle = "#14121d"; fxCtx.lineWidth = 1.2;
          if (p.star) { fxCtx.font = "bold 18px sans-serif"; fxCtx.fillText("★", -7, 6); }
          else { fxCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); fxCtx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); }
          fxCtx.restore();
        });
      } else {
        fxCtx.clearRect(0, 0, w, h);
        const cx = w / 2, cy = h / 2, maxR = Math.min(w, h) * 0.44;
        fxItems.forEach((c, i) => {
          const a = c.ang + t * 1.45;
          const dist = Math.min(maxR, c.rad + (Math.sin(t * 2 + i * 0.4) * 0.5 + 0.5) * maxR * 0.72);
          fxCtx.save(); fxCtx.translate(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist); fxCtx.rotate(a + Math.PI / 2);
          drawMiniCard(fxCtx, -20, -28, 40, 56, c.rank, c.sym, c.color);
          fxCtx.restore();
        });
      }
      fxRaf = requestAnimationFrame(tick);
    };
    fxRaf = requestAnimationFrame(tick);
  }

  function drawMiniCard(c, x, y, w, h, rank, sym, col) {
    c.fillStyle = "#fffdf7"; c.strokeStyle = "#14121d"; c.lineWidth = 2;
    c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, 6) : c.rect(x, y, w, h);
    c.fill(); c.stroke();
    c.fillStyle = col; c.font = "800 11px 'DM Sans', sans-serif"; c.textAlign = "left"; c.fillText(rank, x + 4, y + 13);
    c.font = "18px sans-serif"; c.textAlign = "center"; c.fillText(sym, x + w / 2, y + h / 2 + 8);
  }

  function findSrcCardEl(src) {
    if (src.zone === "waste") {
      const cards = wasteEl.querySelectorAll(".sol-card");
      return cards.length ? cards[cards.length - 1] : null;
    }
    if (src.zone === "tab") {
      return tabEls[src.col]?.children[src.idx] || null;
    }
    return null;
  }

  function animateCardToFoundation(srcEl, card, fi, done) {
    const fEl = foundEls[fi];
    if (!srcEl || !fEl || !srcEl.animate) { done(); return; }
    const fromR = srcEl.getBoundingClientRect();
    const toR = fEl.getBoundingClientRect();
    const isFace = Boolean(FACE_MAP[`${card.label}${card.suit}`]);
    const flyer = document.createElement("div");
    flyer.className = `sol-card up ${card.color}${isFace ? " is-face" : ""} sol-flying-card`;
    flyer.style.left = `${fromR.left}px`;
    flyer.style.top = `${fromR.top}px`;
    flyer.style.width = `${fromR.width}px`;
    flyer.style.height = `${fromR.height}px`;
    flyer.innerHTML = buildCardInnerHTML(card);
    document.body.appendChild(flyer);
    const dx = toR.left - fromR.left;
    const dy = toR.top - fromR.top;
    const midX = dx * 0.5;
    const midY = Math.min(dy * 0.45, -36);
    const anim = flyer.animate([
      { transform: "translate(0px, 0px) scale(1) rotate(0deg)" },
      { transform: `translate(${midX}px, ${midY}px) scale(1.06) rotate(${dx >= 0 ? 5 : -5}deg)`, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(1) rotate(0deg)` },
    ], { duration: 240, easing: "cubic-bezier(0.22, 0.85, 0.32, 1)" });
    anim.onfinish = () => { flyer.remove(); done(); };
    anim.oncancel = () => { flyer.remove(); done(); };
  }

  function findNextFoundationMove() {
    if (waste.length) {
      const top = waste[waste.length - 1];
      const fi = canGoFound(top);
      if (fi >= 0) return { src: { zone: "waste" }, card: top, fi };
    }
    for (let c = 0; c < 7; c++) {
      const col = tab[c];
      if (!col.length) continue;
      const top = col[col.length - 1];
      const fi = canGoFound(top);
      if (fi >= 0) return { src: { zone: "tab", col: c, idx: col.length - 1 }, card: top, fi };
    }
    return null;
  }

  function runAutoComplete() {
    if (autoCompleting || won) return;
    autoCompleting = true;
    selected = null;
    showingOptions = false;
    if (autoBtn) autoBtn.hidden = true;
    cheer("Stacking all cards to the suits!!", "kick-fast");
    const stepAuto = () => {
      if (!activeView || won) { autoCompleting = false; return; }
      const next = findNextFoundationMove();
      if (!next) { autoCompleting = false; render(); return; }
      const srcEl = findSrcCardEl(next.src);
      animateCardToFoundation(srcEl, next.card, next.fi, () => {
        if (!activeView || won) { autoCompleting = false; return; }
        moveCards(next.src, { zone: "found", fi: next.fi });
        if (!won) setTimeout(stepAuto, 55);
      });
    };
    stepAuto();
  }

  function isSolvableNow() {
    // Ready when every tableau card is revealed and draw pile is empty (at most 1 card left in waste)!
    return stock.length === 0 && waste.length <= 1 && tab.every((col) => col.every((c) => c.up));
  }

  function checkWinOrAuto() {
    const totalFound = found.reduce((a, b) => a + b.length, 0);
    if (totalFound === 52) {
      won = true; autoCompleting = false;
      if (autoBtn) autoBtn.hidden = true;
      const st = saveWinStats(moves, secs);
      const score = Math.max(100, 1200 - moves * 4 - Math.floor(secs / 2));
      window.ArcadeApp.recordBest("sol", score);
      window.SFX.gold();
      cheer("SOLITAIRE WIN! Enjoy the celebration!", "kick-fast");
      winStats.textContent = `${moves} moves · ${fmtTime(secs)} · ${st.wins} wins (Streak ${st.streak})`;
      fxModeIdx = Math.floor(Math.random() * FX_MODES.length);
      winOverlay.hidden = true; // Let the full celebration play unobstructed first!
      render();
      startWinFX();
      if (winPopupTimer) clearTimeout(winPopupTimer);
      winPopupTimer = setTimeout(() => {
        if (won && activeView) winOverlay.hidden = false;
      }, 3000);
      return;
    }
    if (isSolvableNow() && !autoCompleting) {
      if (autoBtn) autoBtn.hidden = false;
      cheer("All cards revealed! Tap \"Finish & Stack!\" to celebrate!", "kick-fast");
    }
  }

  function triggerHint() {
    if (won || autoCompleting) return;
    window.SFX.unlock();
    const allMoves = findAllPlayableMoves();
    if (!allMoves.length) {
      cheer(stock.length || waste.length ? "Try flipping the Draw pile!" : "No legal moves left — try Undo or Restart!", "shrug");
      showPlayableGlow = false; hintTarget = null; selected = null; showingOptions = false; render();
      return;
    }
    // Always spotlight ONE clear best move instead of randomly glowing the whole board!
    const best = allMoves[0];
    showPlayableGlow = false;
    hintTarget = best.src;
    selected = best.src;
    showingOptions = true;
    hintStep = 0;
    window.SFX.gold();
    const card = getCardsForSrc(best.src)[0];
    cheer(best.dest.zone === "found" ? `Best move: send ${card.label}${card.sym} to Foundation!` : `Best move: move ${card.label}${card.sym} to the pulsing spot!`, "kick-fast");
    render();
  }

  function buildCardNode(card, zone, col, idx, isSelected, isHint, isPlayable, isCoveredWaste) {
    const el = document.createElement("button");
    el.type = "button";
    const isFace = card.up && Boolean(FACE_MAP[`${card.label}${card.suit}`]);
    const justFlipped = lastFlippedIds.has(card.id) ? " just-flipped" : "";
    const src = zone === "waste" ? { zone: "waste" } : zone === "found" ? { zone: "found", fi: col } : { zone: "tab", col, idx };
    const isShaking = Boolean(shakingSrc && isSameSrc(shakingSrc, src));
    el.className = `sol-card ${card.up ? `up ${card.color}${isFace ? " is-face" : ""}` : `down back-${cardBack}`}${isSelected ? " selected" : ""}${isHint ? " hint" : ""}${isPlayable ? " playable-card" : ""}${isCoveredWaste ? " covered-waste" : ""}${isShaking ? " sol-shake" : ""}${justFlipped}`;
    if (card.up) {
      el.innerHTML = buildCardInnerHTML(card);
    } else {
      el.setAttribute("aria-label", "Face down card");
    }
    if (card.up && !isCoveredWaste) {
      el.addEventListener("pointerdown", (e) => beginCardPointer(e, src, el));
    }
    return el;
  }

  function render() {
    movesEl.textContent = String(moves);
    timeEl.textContent = fmtTime(secs);
    winsEl.textContent = String(loadStats().wins);
    drawBtn.textContent = `Draw ${drawCount}`;
    if (undoBtn) undoBtn.disabled = undoStack.length === 0;
    if (redoBtn) redoBtn.disabled = redoStack.length === 0;
    if (autoBtn) autoBtn.hidden = !isSolvableNow() || won;

    const isCompact = window.innerWidth <= 480;
    const faceUpGap = isCompact ? 22 : 28;
    const faceDownGap = isCompact ? 10 : 12;
    const minCardH = isCompact ? 64 : 114;
    const fanPx = isCompact ? 19 : 30;

    const playableKeys = showPlayableGlow ? getPlayableSrcKeySet() : new Set();

    // Update dynamic CSS variable so the waste tray fits all 3 fanned cards cleanly inside!
    tableEl.style.setProperty("--fan-px", `${fanPx}px`);

    // Stock (move count badge to bottom-right so it never covers Steve's face!)
    stockEl.innerHTML = "";
    if (stock.length) {
      const back = document.createElement("div");
      back.className = `sol-card down back-${cardBack}`;
      back.innerHTML = `<span class="sol-stock-count">${stock.length}</span>`;
      stockEl.appendChild(back);
    } else {
      stockEl.innerHTML = `<span class="sol-slot-icon">↻</span>`;
    }

    // Waste (clean fanned cards with NO colliding bottom corners on covered cards!)
    wasteEl.innerHTML = "";
    const wasteSelected = Boolean(selected && selected.zone === "waste");
    wasteEl.classList.toggle("has-selection", wasteSelected);
    const showN = Math.min(drawCount === 3 ? 3 : 1, waste.length);
    const slice = waste.slice(waste.length - showN);
    slice.forEach((c, i) => {
      const realIdx = waste.length - showN + i;
      const isTop = realIdx === waste.length - 1;
      const sel = isTop && wasteSelected;
      const hnt = isTop && hintTarget && hintTarget.zone === "waste";
      const ply = isTop && playableKeys.has("waste");
      const node = buildCardNode(c, "waste", -1, realIdx, sel, hnt, ply, !isTop);
      node.style.left = `${i * fanPx}px`;
      node.style.zIndex = sel ? "30" : String(i + 1);
      wasteEl.appendChild(node);
    });

    // Foundations
    foundEls.forEach((el, fi) => {
      el.innerHTML = "";
      const pile = found[fi];
      if (pile.length) {
        el.appendChild(buildCardNode(pile[pile.length - 1], "found", fi, pile.length - 1, false, false, false, false));
      } else {
        el.innerHTML = `<span class="sol-slot-icon sol-slot-ace">A</span>`;
      }
    });

    // Tableau
    tabEls.forEach((el, colIdx) => {
      el.innerHTML = "";
      const col = tab[colIdx];
      let y = 0;
      col.forEach((c, i) => {
        const sel = selected && selected.zone === "tab" && selected.col === colIdx && i >= selected.idx;
        const hnt = hintTarget && hintTarget.zone === "tab" && hintTarget.col === colIdx && i === hintTarget.idx;
        const ply = playableKeys.has(`tab-${colIdx}-${i}`);
        const node = buildCardNode(c, "tab", colIdx, i, sel, hnt, ply, false);
        node.style.top = `${y}px`;
        node.style.zIndex = String(i + 1);
        el.appendChild(node);
        y += c.up ? faceUpGap : faceDownGap;
      });
      el.style.minHeight = `${Math.max(minCardH + 26, y + minCardH)}px`;
    });

    applyDropHighlights(selected);
    if (lastFlippedIds.size) {
      setTimeout(() => lastFlippedIds.clear(), 280);
    }
  }

  stockEl.addEventListener("pointerdown", (e) => { e.preventDefault(); drawFromStock(); });
  foundEls.forEach((el, fi) => {
    el.addEventListener("pointerdown", (e) => {
      if (e.target !== el && !e.target.classList.contains("sol-slot-icon")) return;
      if (!selected) return;
      const cards = getCardsForSrc(selected);
      if (cards.length === 1 && canCardGoFoundAt(cards[0], fi)) {
        moveCards(selected, { zone: "found", fi });
      }
    });
  });
  tabEls.forEach((el, colIdx) => {
    el.addEventListener("pointerdown", (e) => {
      if (e.target !== el || !selected) return;
      const cards = getCardsForSrc(selected);
      if (canGoTab(cards[0], colIdx)) moveCards(selected, { zone: "tab", col: colIdx });
    });
  });
  tableEl.addEventListener("pointerdown", (e) => {
    if (e.target === tableEl || e.target.classList.contains("sol-tableau") || e.target.classList.contains("sol-top-row")) {
      if (selected) { selected = null; showingOptions = false; render(); }
    }
  });

  const newBtn = document.getElementById("btn-sol-new");
  if (newBtn) newBtn.addEventListener("click", () => { window.SFX.tap(); newDeal(true); });
  if (restartBtn) restartBtn.addEventListener("click", () => { window.SFX.tap(); restartSameDeal(); });
  if (autoBtn) autoBtn.addEventListener("click", runAutoComplete);
  document.getElementById("btn-sol-win-new").addEventListener("click", () => { window.SFX.tap(); newDeal(true); });
  if (fxBtn) {
    fxBtn.addEventListener("click", () => {
      fxModeIdx = (fxModeIdx + 1) % FX_MODES.length;
      window.SFX.tap();
      startWinFX(FX_MODES[fxModeIdx].id);
    });
  }
  let solSharing = false;
  document.getElementById("btn-sol-win-share").addEventListener("click", async () => {
    if (solSharing) return;
    solSharing = true;
    try {
      const st = loadStats();
      const isBest = st.bestMoves > 0 && moves <= st.bestMoves;
      const prefix = isBest ? "NEW BEST! " : "";
      const headline = `${prefix}Cozy Rug Solitaire (Draw ${drawCount}): won in ${moves} moves (${fmtTime(secs)})! 🃏🛋️`;
      if (window.ArcadeApp.shareScoreCard) {
        await window.ArcadeApp.shareScoreCard({
          theme: "sol",
          spriteSrc: "assets/sprites-full/rug.webp",
          isBest,
          kicker: `COZY RUG SOLITAIRE · DRAW ${drawCount}`,
          accent: "#fb7185",
          scoreText: `${moves} moves`,
          detailText: fmtTime(secs),
          gameTitle: "Cozy Rug Solitaire",
          filename: `steves-solitaire-${moves}moves.jpg`,
          toastLabel: "solitaire score card",
          headline,
        });
      } else {
        await window.ArcadeApp.shareText(headline);
      }
    } finally {
      solSharing = false;
    }
  });
  if (undoBtn) {
    undoBtn.addEventListener("click", () => {
      if (!undoStack.length || won) return;
      redoStack.push(cloneState());
      restoreState(undoStack.pop());
      selected = null; showingOptions = false; hintTarget = null; showPlayableGlow = false;
      window.SFX.tap(); render();
    });
  }
  if (redoBtn) {
    redoBtn.addEventListener("click", () => {
      if (!redoStack.length || won) return;
      undoStack.push(cloneState());
      restoreState(redoStack.pop());
      selected = null; showingOptions = false; hintTarget = null; showPlayableGlow = false;
      window.SFX.tap(); render();
    });
  }
  document.getElementById("btn-sol-hint").addEventListener("click", triggerHint);
  drawBtn.addEventListener("click", () => {
    drawCount = drawCount === 3 ? 1 : 3;
    window.SFX.tap(); newDeal(true);
  });
  if (backBtn) {
    backBtn.addEventListener("click", () => {
      cardBack = cardBack === "neon" ? "cloud" : "neon";
      window.SFX.tap(); render();
    });
  }
  scenePickerBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-sol-scene");
      const i = HOLIDAY_SCENES.findIndex((x) => x.id === id);
      if (i >= 0) {
        sceneIdx = i;
        applyHolidayScene();
        window.SFX.tap();
        if (window.Music && window.Music.setSolitaireScene) window.Music.setSolitaireScene(id);
      }
    });
  });
  applyHolidayScene();

  window.addEventListener("resize", () => { if (activeView && !fxActive) render(); });

  let solPaused = false;
  const solPauseOverlay = document.getElementById("sol-pause-overlay");
  const btnSolPause = document.getElementById("btn-sol-pause");
  const btnSolResume = document.getElementById("btn-sol-resume");
  const btnSolPauseRestart = document.getElementById("btn-sol-pause-restart");

  function setSolPaused(next) {
    if (!activeView || won) return;
    solPaused = Boolean(next);
    if (solPauseOverlay) solPauseOverlay.hidden = !solPaused;
    if (btnSolPause) {
      btnSolPause.textContent = solPaused ? "▶ Resume" : "⏸ Pause";
      btnSolPause.setAttribute("aria-pressed", solPaused ? "true" : "false");
      btnSolPause.classList.toggle("is-paused", solPaused);
    }
    if (solPaused) {
      if (timerId) { clearInterval(timerId); timerId = null; }
    } else {
      startTimer();
    }
    if (window.Music && window.Music.setDuck) window.Music.setDuck(solPaused);
    window.SFX.unlock(); window.SFX.tap();
  }
  if (btnSolPause) btnSolPause.addEventListener("click", () => setSolPaused(!solPaused));
  if (btnSolResume) btnSolResume.addEventListener("click", () => setSolPaused(false));
  if (btnSolPauseRestart) btnSolPauseRestart.addEventListener("click", () => { setSolPaused(false); newDeal(true); });
  window.addEventListener("keydown", (e) => {
    if (!activeView || won) return;
    if (e.code === "KeyP" || e.code === "Escape") {
      e.preventDefault();
      setSolPaused(!solPaused);
    }
  });

  window.SolitaireGame = {
    enter() {
      activeView = true;
      solPaused = false;
      if (solPauseOverlay) solPauseOverlay.hidden = true;
      if (btnSolPause) { btnSolPause.textContent = "⏸ Pause"; btnSolPause.classList.remove("is-paused"); btnSolPause.setAttribute("aria-pressed", "false"); }
      if (!tab.some((c) => c.length) && !stock.length && !found.some((f) => f.length)) newDeal(true);
      else { startTimer(); render(); }
      const sc = HOLIDAY_SCENES[sceneIdx];
      if (window.Music && window.Music.enterSolitaire) window.Music.enterSolitaire(sc ? sc.id : "fireplace");
    },
    leave() {
      if (winPopupTimer) { clearTimeout(winPopupTimer); winPopupTimer = null; }
      activeView = false;
      solPaused = false;
      if (solPauseOverlay) solPauseOverlay.hidden = true;
      if (window.Music && window.Music.setDuck) window.Music.setDuck(false);
      stopWinFX();
      if (timerId) { clearInterval(timerId); timerId = null; }
    },
    previewWinFX(modeId) {
      won = true;
      winStats.textContent = `${moves || 94} moves · ${fmtTime(secs || 215)} · ${loadStats().wins || 1} wins`;
      winOverlay.hidden = false;
      startWinFX(modeId);
    },
    previewAceForTest() {
      // Force an Ace of Hearts onto top of column 0 (and clear Hearts foundation) then simulate tap!
      found[0] = [];
      const ace = { suit: "H", sym: "♥", color: "red", rank: 1, label: "A", up: true, id: "H1" };
      for (let c = 0; c < 7; c++) tab[c] = tab[c].filter((x) => x.id !== "H1");
      waste = waste.filter((x) => x.id !== "H1");
      stock = stock.filter((x) => x.id !== "H1");
      tab[0].push(ace);
      selected = null;
      handleCardTap({ zone: "tab", col: 0, idx: tab[0].length - 1 });
    },
    previewWasteSelectedForTest() {
      // Ensure 3 cards in waste with an Ace of Spades on top so we see elevation + dimmed behind + glowing top slot!
      found[3] = [];
      const makeCard = (s, sym, col, r, lbl) => ({ suit: s, sym, color: col, rank: r, label: lbl, up: true, id: `${s}${r}` });
      const cards = [
        makeCard("C", "♣", "black", 7, "7"),
        makeCard("D", "♦", "red", 9, "9"),
        makeCard("S", "♠", "black", 1, "A"),
      ];
      const ids = new Set(cards.map((x) => x.id));
      for (let c = 0; c < 7; c++) tab[c] = tab[c].filter((x) => !ids.has(x.id));
      stock = stock.filter((x) => !ids.has(x.id));
      waste = waste.filter((x) => !ids.has(x.id)).concat(cards);
      selected = null;
      handleCardTap({ zone: "waste" });
    },
    previewAutoFinishReady() {
      // Populate foundations to 10s, leave J/Q/K of each suit face-up on tableau, stock/waste clear -> shows Finish & Stack button!
      const mk = (s, sym, col, r, lbl) => ({ suit: s, sym, color: col, rank: r, label: lbl, up: true, id: `${s}${r}` });
      stock = []; waste = [];
      found = [
        [1,2,3,4,5,6,7,8,9,10].map((r) => mk("H", "♥", "red", r, RANKS[r])),
        [1,2,3,4,5,6,7,8,9,10].map((r) => mk("D", "♦", "red", r, RANKS[r])),
        [1,2,3,4,5,6,7,8,9,10].map((r) => mk("C", "♣", "black", r, RANKS[r])),
        [1,2,3,4,5,6,7,8,9,10].map((r) => mk("S", "♠", "black", r, RANKS[r])),
      ];
      tab = [
        [mk("H", "♥", "red", 13, "K"), mk("S", "♠", "black", 12, "Q"), mk("H", "♥", "red", 11, "J")],
        [mk("D", "♦", "red", 13, "K"), mk("C", "♣", "black", 12, "Q"), mk("D", "♦", "red", 11, "J")],
        [mk("C", "♣", "black", 13, "K"), mk("H", "♥", "red", 12, "Q"), mk("C", "♣", "black", 11, "J")],
        [mk("S", "♠", "black", 13, "K"), mk("D", "♦", "red", 12, "Q"), mk("S", "♠", "black", 11, "J")],
        [], [], [],
      ];
      won = false; autoCompleting = false; selected = null; showingOptions = false; showPlayableGlow = false;
      render();
      checkWinOrAuto();
    },
    previewTwoClickOptions() {
      found[0] = [];
      const ace = { suit: "H", sym: "♥", color: "red", rank: 1, label: "A", up: true, id: "H1" };
      for (let c = 0; c < 7; c++) tab[c] = tab[c].filter((x) => x.id !== "H1");
      waste = waste.filter((x) => x.id !== "H1");
      stock = stock.filter((x) => x.id !== "H1");
      tab[0].push(ace);
      selected = null; showingOptions = false; showPlayableGlow = false;
      const src = { zone: "tab", col: 0, idx: tab[0].length - 1 };
      handleCardTap(src); // Click 1: highlight card
      handleCardTap(src); // Click 2: show pulsing options!
    },
    triggerHintForTest() {
      triggerHint();
    },
    debugStockDraw() {
      drawFromStock();
    },
    setSceneForTest(id) {
      const i = HOLIDAY_SCENES.findIndex((x) => x.id === id);
      if (i >= 0) { sceneIdx = i; applyHolidayScene(); }
    },
  };
})();

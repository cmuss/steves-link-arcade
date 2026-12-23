/* Game 04: Cozy Rug Solitaire — Draw 3 default, drag-and-drop + highlighted click targets, geometric pips, nameless portrait cards, re-deal animation & 3 win FX! */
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

  // Classic playing-card pip coordinates (x%, y%, flipped)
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

  // Portrait image cards — NO name tags displayed on cards for clean, upscale look!
  const FACE_MAP = {
    "QH": { img: "assets/family/candice.webp",       alt: "Queen of Hearts portrait" },
    "QD": { img: "assets/family/courtney.webp",      alt: "Queen of Diamonds portrait" },
    "QC": { img: "assets/family/sherry.webp",        alt: "Queen of Clubs portrait" },
    "QS": { img: "assets/family/april.webp",         alt: "Queen of Spades portrait" },
    "KH": { img: "assets/sprites/steve-bike.webp",   alt: "King of Hearts portrait" },
    "KD": { img: "assets/sprites/steve-car.webp",    alt: "King of Diamonds portrait" },
    "KC": { img: "assets/sprites/steve-coach.webp",  alt: "King of Clubs portrait" },
    "KS": { img: "assets/sprites/steve-shoes.webp",  alt: "King of Spades portrait" },
    "JS": { img: "assets/family/colin.webp",         alt: "Jack of Spades portrait" },
    "JH": { img: "assets/sprites/steve-gym.webp",    alt: "Jack of Hearts portrait" },
    "JD": { img: "assets/sprites/steve-rug.webp",    alt: "Jack of Diamonds portrait" },
    "JC": { img: "assets/family/steve.webp",         alt: "Jack of Clubs portrait" },
    "AH": { img: "assets/links/rehoboth.webp",       alt: "Ace of Hearts illustration" },
    "AD": { img: "assets/links/catdad.svg",          alt: "Ace of Diamonds illustration" },
    "AC": { img: "assets/links/boats.svg",           alt: "Ace of Clubs illustration" },
    "AS": { img: "assets/links/bear.webp",           alt: "Ace of Spades illustration" },
  };

  const FX_MODES = [
    { id: "cascade",  name: "Classic Card Cascade" },
    { id: "confetti", name: "Confetti & Starbursts" },
    { id: "spiral",   name: "Pinwheel Fan Spiral" },
  ];

  let stock = [], waste = [], found = [[], [], [], []], tab = [[], [], [], [], [], [], []];
  let history = [];
  let drawCount = 3; // Default to classic Draw 3!
  let cardBack = "neon"; // 'neon' | 'cloud'
  let moves = 0, secs = 0, timerId = null;
  let selected = null; // { zone: 'waste'|'tab'|'found', col/fi, idx }
  let hintTarget = null;
  let activeView = false;
  let won = false;
  let autoCompleting = false;
  let dealAnimating = false;

  // Drag-and-drop state
  let dragState = null; // { src, cards, startX, startY, active, ghost, offsetX, offsetY }

  // Win FX state
  let fxRaf = null, fxCtx = null, fxModeIdx = 0, fxItems = [], fxStart = 0, fxActive = false;

  const WIN_KEY = "steve_solitaire_wins_v1";
  function getWins() { try { return Number(localStorage.getItem(WIN_KEY) || "0"); } catch (_) { return 0; } }
  function incWins() { try { localStorage.setItem(WIN_KEY, String(getWins() + 1)); } catch (_) {} }

  function cloneState() {
    const c = (arr) => arr.map((x) => ({ ...x }));
    return {
      stock: c(stock), waste: c(waste),
      found: found.map(c), tab: tab.map(c),
      moves,
    };
  }
  function pushUndo() {
    history.push(cloneState());
    if (history.length > 60) history.shift();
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

  function canGoFound(card) {
    if (!card) return -1;
    const fi = suitIndex(card.suit);
    const pile = found[fi];
    return pile.length === card.rank - 1 ? fi : -1;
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
    const validFound = [];
    if (cards.length === 1) {
      const fi = canGoFound(top);
      if (fi >= 0 && !(src.zone === "found" && src.fi === fi)) validFound.push(fi);
    }
    const validCols = [];
    for (let c = 0; c < 7; c++) {
      if (src.zone === "tab" && src.col === c) continue;
      if (canGoTab(top, c)) validCols.push(c);
    }
    return { found: validFound, cols: validCols };
  }

  function revealTop(colIdx) {
    const col = tab[colIdx];
    if (col.length && !col[col.length - 1].up) col[col.length - 1].up = true;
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
    history = []; selected = null; hintTarget = null; moves = 0; secs = 0; won = false; autoCompleting = false;
    winOverlay.hidden = true;
    for (let c = 0; c < 7; c++) {
      for (let i = 0; i <= c; i++) {
        const card = d.pop();
        card.up = i === c;
        tab[c].push(card);
      }
    }
    stock = d;
    dealAnimating = Boolean(animate);
    startTimer();
    cheer(`Fresh Draw-${drawCount} deal! Drag cards or tap to highlight spots.`, "kick-fast");
    render();
    if (dealAnimating) {
      runDealFlight();
    }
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
        nodes.push({ el: cardEl, delay: idx * 24 });
        idx += 1;
      });
    });
    // Force layout flush then fly cards into the 7 columns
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
      }, nodes.length * 24 + 420);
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
    selected = null; hintTarget = null;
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
  }

  function moveCards(src, dest) {
    pushUndo();
    hintTarget = null;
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
      cheer("Nice! Sent to Foundation!", "kick-fast");
    } else {
      tab[dest.col].push(...moved);
      window.SFX.tap();
    }
    moves += 1;
    selected = null;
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

  // Click behavior: highlights ALL legal destinations! Tapping a legal target places; tapping same selected card again auto-moves it.
  function handleCardTap(src) {
    if (won || autoCompleting) return;
    window.SFX.unlock();
    if (src.zone === "tab" && !tab[src.col][src.idx]?.up) return;

    // If a card is already selected and tapped card is a valid destination column: move there!
    if (selected && !isSameSrc(selected, src)) {
      if (src.zone === "tab") {
        const cards = getCardsForSrc(selected);
        if (!(selected.zone === "tab" && selected.col === src.col) && canGoTab(cards[0], src.col)) {
          moveCards(selected, { zone: "tab", col: src.col });
          return;
        }
      } else if (src.zone === "found") {
        const cards = getCardsForSrc(selected);
        if (cards.length === 1 && canGoFound(cards[0]) === src.fi) {
          moveCards(selected, { zone: "found", fi: src.fi });
          return;
        }
      }
    }

    // Second tap on same selected card -> convenience auto-move!
    if (selected && isSameSrc(selected, src)) {
      if (!smartAutoMove(src)) {
        selected = null;
        render();
      }
      return;
    }

    // Select & highlight all legal drop spots!
    selected = src;
    const valid = computeValidDrops(src);
    const total = valid.found.length + valid.cols.length;
    window.SFX.pop();
    if (total > 0) cheer(`Highlighted ${total} legal spot${total > 1 ? "s" : ""} — drag or tap one!`, "");
    else cheer("No legal moves for that card right now.", "shrug");
    render();
  }

  function clearDropHighlights() {
    foundEls.forEach((el) => el.classList.remove("drop-valid", "drop-hover"));
    tabEls.forEach((el) => el.classList.remove("drop-valid", "drop-hover"));
  }

  function applyDropHighlights(src) {
    clearDropHighlights();
    if (!src) return;
    const valid = computeValidDrops(src);
    valid.found.forEach((fi) => foundEls[fi]?.classList.add("drop-valid"));
    valid.cols.forEach((c) => tabEls[c]?.classList.add("drop-valid"));
  }

  // ---------- DRAG & DROP (MOUSE + TOUCH) ----------
  function findDropTarget(clientX, clientY, src) {
    const valid = computeValidDrops(src);
    // Check Foundations first
    for (const fi of valid.found) {
      const r = foundEls[fi].getBoundingClientRect();
      if (clientX >= r.left - 10 && clientX <= r.right + 10 && clientY >= r.top - 10 && clientY <= r.bottom + 14) {
        return { zone: "found", fi, el: foundEls[fi] };
      }
    }
    // Check Tableau columns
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
      applyDropHighlights(dragState.src);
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
      if (hit) {
        moveCards(ds.src, hit.zone === "found" ? { zone: "found", fi: hit.fi } : { zone: "tab", col: hit.col });
      } else {
        // Leave card selected so player can still see valid highlights or tap a spot!
        render();
      }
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
      src,
      cards,
      rect,
      originEls,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      active: false,
      ghost: null,
    };
    window.addEventListener("pointermove", onPointerMoveGlobal, { passive: false });
    window.addEventListener("pointerup", onPointerUpGlobal);
    window.addEventListener("pointercancel", onPointerUpGlobal);
  }

  // ---------- WIN ANIMATIONS (3 DISTINCT MODES!) ----------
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
      // Spawn classic bouncing card stamps
      let spawnIdx = 0;
      const pushCard = () => {
        const s = SUITS[spawnIdx % 4];
        const rk = RANKS[13 - (Math.floor(spawnIdx / 4) % 13)];
        fxItems.push({
          x: w * 0.25 + (spawnIdx % 4) * (w * 0.16),
          y: 44,
          vx: (spawnIdx % 2 === 0 ? 1 : -1) * (2.6 + Math.random() * 2.8),
          vy: -(3 + Math.random() * 4.5),
          sym: s.sym,
          rank: rk,
          color: s.color === "red" ? "#dc2626" : "#14121d",
        });
        spawnIdx += 1;
      };
      for (let i = 0; i < 6; i++) pushCard();
      fxCanvas._nextSpawn = 0.22;
      fxCanvas._pushCard = pushCard;
    } else if (mode.id === "confetti") {
      for (let i = 0; i < 110; i++) {
        const burstX = (i % 3 === 0 ? 0.22 : i % 3 === 1 ? 0.5 : 0.78) * w;
        const ang = Math.random() * Math.PI * 2;
        const sp = 2.2 + Math.random() * 5.8;
        fxItems.push({
          x: burstX,
          y: h * 0.34,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 2.5,
          w: 7 + Math.random() * 7,
          h: 4 + Math.random() * 6,
          rot: Math.random() * 6.28,
          vr: (Math.random() - 0.5) * 0.25,
          col: palette[i % palette.length],
          star: i % 9 === 0,
        });
      }
    } else {
      // Spiral pinwheel of playing cards & gold sparkles
      for (let i = 0; i < 28; i++) {
        const s = SUITS[i % 4];
        fxItems.push({
          ang: (i / 28) * Math.PI * 2,
          rad: 26 + (i % 7) * 18,
          rank: RANKS[(i % 13) + 1],
          sym: s.sym,
          color: s.color === "red" ? "#dc2626" : "#14121d",
        });
      }
    }

    const tick = (now) => {
      if (!fxActive || !fxCtx) return;
      const t = (now - fxStart) * 0.001;
      if (mode.id === "cascade") {
        // Leave classic stamped trail on canvas!
        if (t > fxCanvas._nextSpawn && fxItems.length < 28) {
          fxCanvas._pushCard();
          fxCanvas._nextSpawn = t + 0.26;
        }
        fxItems.forEach((c) => {
          c.vy += 0.34;
          c.x += c.vx;
          c.y += c.vy;
          if (c.y > h - 62) { c.y = h - 62; c.vy = -Math.abs(c.vy) * 0.82; }
          if (c.x < 10 || c.x > w - 52) c.vx = -c.vx;
          drawMiniCard(fxCtx, c.x, c.y, 44, 62, c.rank, c.sym, c.color);
        });
      } else if (mode.id === "confetti") {
        fxCtx.clearRect(0, 0, w, h);
        fxItems.forEach((p) => {
          p.vy += 0.14;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vr;
          if (p.y > h + 20) {
            p.y = -12;
            p.x = Math.random() * w;
            p.vy = 1.5 + Math.random() * 2;
          }
          fxCtx.save();
          fxCtx.translate(p.x, p.y);
          fxCtx.rotate(p.rot);
          fxCtx.fillStyle = p.col;
          fxCtx.strokeStyle = "#14121d";
          fxCtx.lineWidth = 1.2;
          if (p.star) {
            fxCtx.font = "bold 18px sans-serif";
            fxCtx.fillText("★", -7, 6);
          } else {
            fxCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            fxCtx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
          }
          fxCtx.restore();
        });
      } else {
        fxCtx.clearRect(0, 0, w, h);
        const cx = w / 2, cy = h / 2;
        const maxR = Math.min(w, h) * 0.44;
        fxItems.forEach((c, i) => {
          const a = c.ang + t * 1.45;
          const dist = Math.min(maxR, c.rad + (Math.sin(t * 2 + i * 0.4) * 0.5 + 0.5) * maxR * 0.72);
          const px = cx + Math.cos(a) * dist;
          const py = cy + Math.sin(a) * dist;
          fxCtx.save();
          fxCtx.translate(px, py);
          fxCtx.rotate(a + Math.PI / 2);
          drawMiniCard(fxCtx, -20, -28, 40, 56, c.rank, c.sym, c.color);
          fxCtx.restore();
        });
      }
      fxRaf = requestAnimationFrame(tick);
    };
    fxRaf = requestAnimationFrame(tick);
  }

  function drawMiniCard(c, x, y, w, h, rank, sym, col) {
    c.fillStyle = "#fffdf7";
    c.strokeStyle = "#14121d";
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect ? c.roundRect(x, y, w, h, 6) : c.rect(x, y, w, h);
    c.fill();
    c.stroke();
    c.fillStyle = col;
    c.font = "800 11px 'DM Sans', sans-serif";
    c.textAlign = "left";
    c.fillText(rank, x + 4, y + 13);
    c.font = "18px sans-serif";
    c.textAlign = "center";
    c.fillText(sym, x + w / 2, y + h / 2 + 8);
  }

  function checkWinOrAuto() {
    const totalFound = found.reduce((a, b) => a + b.length, 0);
    if (totalFound === 52) {
      won = true;
      autoCompleting = false;
      incWins();
      const score = Math.max(100, 1200 - moves * 4 - Math.floor(secs / 2));
      window.ArcadeApp.recordBest("sol", score);
      window.SFX.gold();
      cheer("SOLITAIRE WIN! Waving from the rug!", "kick-fast");
      winStats.textContent = `${moves} moves · ${fmtTime(secs)} · ${getWins()} total wins`;
      fxModeIdx = Math.floor(Math.random() * FX_MODES.length);
      winOverlay.hidden = false;
      render();
      startWinFX();
      return;
    }
    const allUp = tab.every((col) => col.every((c) => c.up));
    if (!autoCompleting && allUp && stock.length === 0 && waste.length === 0) {
      autoCompleting = true;
      cheer("Auto-finishing on the rug!!", "kick-fast");
      const stepAuto = () => {
        if (!activeView || won) { autoCompleting = false; return; }
        for (let c = 0; c < 7; c++) {
          const col = tab[c];
          if (!col.length) continue;
          const top = col[col.length - 1];
          const fi = canGoFound(top);
          if (fi >= 0) {
            moveCards({ zone: "tab", col: c, idx: col.length - 1 }, { zone: "found", fi });
            setTimeout(stepAuto, 95);
            return;
          }
        }
        autoCompleting = false;
      };
      setTimeout(stepAuto, 180);
    }
  }

  function findHint() {
    if (won || autoCompleting) return;
    window.SFX.unlock();
    if (waste.length) {
      const top = waste[waste.length - 1];
      if (canGoFound(top) >= 0) {
        hintTarget = { zone: "waste" };
        selected = { zone: "waste" };
        cheer("Top draw card can go right up to Foundation!", "");
        render(); return;
      }
      for (let c = 0; c < 7; c++) if (canGoTab(top, c)) {
        hintTarget = { zone: "waste" };
        selected = { zone: "waste" };
        cheer("Move the top draw card to a highlighted column!", "");
        render(); return;
      }
    }
    for (let c = 0; c < 7; c++) {
      const col = tab[c];
      for (let i = 0; i < col.length; i++) {
        if (!col[i].up) continue;
        if (i === col.length - 1 && canGoFound(col[i]) >= 0) {
          hintTarget = { zone: "tab", col: c, idx: i };
          selected = { zone: "tab", col: c, idx: i };
          cheer(`Send ${col[i].label}${col[i].sym} up top!`, "");
          render(); return;
        }
        const reveals = i > 0 && !col[i - 1].up;
        if (reveals) {
          for (let d = 0; d < 7; d++) {
            if (d !== c && canGoTab(col[i], d)) {
              hintTarget = { zone: "tab", col: c, idx: i };
              selected = { zone: "tab", col: c, idx: i };
              cheer(`Drag ${col[i].label}${col[i].sym} to a highlighted spot!`, "");
              render(); return;
            }
          }
        }
      }
    }
    cheer(stock.length ? "Try flipping the Draw pile!" : "No obvious moves — try Undo or New Deal!", "shrug");
  }

  function buildCardNode(card, zone, col, idx, isSelected, isHint) {
    const el = document.createElement("button");
    el.type = "button";
    const isFace = card.up && Boolean(FACE_MAP[`${card.label}${card.suit}`]);
    el.className = `sol-card ${card.up ? `up ${card.color}${isFace ? " is-face" : ""}` : `down back-${cardBack}`}${isSelected ? " selected" : ""}${isHint ? " hint" : ""}`;
    if (card.up) {
      el.innerHTML = buildCardInnerHTML(card);
    } else {
      el.setAttribute("aria-label", "Face down card");
    }
    const src = zone === "waste" ? { zone: "waste" } : zone === "found" ? { zone: "found", fi: col } : { zone: "tab", col, idx };
    if (card.up) {
      el.addEventListener("pointerdown", (e) => beginCardPointer(e, src, el));
    }
    return el;
  }

  function render() {
    movesEl.textContent = String(moves);
    timeEl.textContent = fmtTime(secs);
    winsEl.textContent = String(getWins());
    drawBtn.textContent = `Draw ${drawCount}`;
    backBtn.textContent = cardBack === "neon" ? "Back: Neon" : "Back: Cloud";

    // Compute active vertical offsets based on viewport width
    const isCompact = window.innerWidth <= 480;
    const faceUpGap = isCompact ? 22 : 28;
    const faceDownGap = isCompact ? 10 : 12;
    const minCardH = isCompact ? 62 : 112;

    // Stock
    stockEl.innerHTML = "";
    if (stock.length) {
      const back = document.createElement("div");
      back.className = `sol-card down back-${cardBack}`;
      back.innerHTML = `<span class="sol-stock-count">${stock.length}</span>`;
      stockEl.appendChild(back);
    } else {
      stockEl.innerHTML = `<span class="sol-slot-icon">↻</span>`;
    }

    // Waste (shows up to 3 neatly fanned cards in Draw 3!)
    wasteEl.innerHTML = "";
    const showN = Math.min(drawCount === 3 ? 3 : 1, waste.length);
    const slice = waste.slice(waste.length - showN);
    const fanPx = isCompact ? 15 : 24;
    slice.forEach((c, i) => {
      const realIdx = waste.length - showN + i;
      const isTop = realIdx === waste.length - 1;
      const sel = isTop && selected && selected.zone === "waste";
      const hnt = isTop && hintTarget && hintTarget.zone === "waste";
      const node = buildCardNode(c, "waste", -1, realIdx, sel, hnt);
      node.style.left = `${i * fanPx}px`;
      if (!isTop) node.style.pointerEvents = "none";
      wasteEl.appendChild(node);
    });

    // Foundations
    foundEls.forEach((el, fi) => {
      el.innerHTML = "";
      const pile = found[fi];
      if (pile.length) {
        el.appendChild(buildCardNode(pile[pile.length - 1], "found", fi, pile.length - 1, false, false));
      } else {
        el.innerHTML = `<span class="sol-slot-icon ${SUITS[fi].color}">${SUITS[fi].sym}</span>`;
      }
    });

    // Tableau columns
    tabEls.forEach((el, colIdx) => {
      el.innerHTML = "";
      const col = tab[colIdx];
      let y = 0;
      col.forEach((c, i) => {
        const sel = selected && selected.zone === "tab" && selected.col === colIdx && i >= selected.idx;
        const hnt = hintTarget && hintTarget.zone === "tab" && hintTarget.col === colIdx && i === hintTarget.idx;
        const node = buildCardNode(c, "tab", colIdx, i, sel, hnt);
        node.style.top = `${y}px`;
        node.style.zIndex = String(i + 1);
        el.appendChild(node);
        y += c.up ? faceUpGap : faceDownGap;
      });
      el.style.minHeight = `${Math.max(minCardH + 24, y + minCardH)}px`;
    });

    // Re-apply glowing legal target highlights if a card is selected!
    applyDropHighlights(selected);
  }

  stockEl.addEventListener("pointerdown", (e) => { e.preventDefault(); drawFromStock(); });
  foundEls.forEach((el, fi) => {
    el.addEventListener("pointerdown", (e) => {
      if (e.target !== el && !e.target.classList.contains("sol-slot-icon")) return;
      if (!selected) return;
      const cards = getCardsForSrc(selected);
      if (cards.length === 1 && canGoFound(cards[0]) === fi) {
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

  // Tap empty background on table to clear selection
  tableEl.addEventListener("pointerdown", (e) => {
    if (e.target === tableEl || e.target.classList.contains("sol-tableau") || e.target.classList.contains("sol-top-row")) {
      if (selected) { selected = null; render(); }
    }
  });

  document.getElementById("btn-sol-new").addEventListener("click", () => { window.SFX.tap(); newDeal(true); });
  document.getElementById("btn-sol-win-new").addEventListener("click", () => { window.SFX.tap(); newDeal(true); });
  if (fxBtn) {
    fxBtn.addEventListener("click", () => {
      fxModeIdx = (fxModeIdx + 1) % FX_MODES.length;
      window.SFX.tap();
      startWinFX(FX_MODES[fxModeIdx].id);
    });
  }
  document.getElementById("btn-sol-win-share").addEventListener("click", () => {
    window.ArcadeApp.shareText(`Cozy Rug Solitaire (Draw ${drawCount}): won in ${moves} moves (${fmtTime(secs)})! 🃏🛋️`);
  });
  document.getElementById("btn-sol-undo").addEventListener("click", () => {
    if (!history.length || won) return;
    const prev = history.pop();
    stock = prev.stock; waste = prev.waste; found = prev.found; tab = prev.tab; moves = prev.moves;
    selected = null; hintTarget = null;
    window.SFX.tap(); render();
  });
  document.getElementById("btn-sol-hint").addEventListener("click", findHint);
  drawBtn.addEventListener("click", () => {
    drawCount = drawCount === 3 ? 1 : 3;
    window.SFX.tap(); newDeal(true);
  });
  backBtn.addEventListener("click", () => {
    cardBack = cardBack === "neon" ? "cloud" : "neon";
    window.SFX.tap(); render();
  });

  window.addEventListener("resize", () => {
    if (activeView && !fxActive) render();
  });

  window.SolitaireGame = {
    enter() {
      activeView = true;
      if (!tab.some((c) => c.length) && !stock.length && !found.some((f) => f.length)) newDeal(true);
      else { startTimer(); render(); }
    },
    leave() {
      activeView = false;
      stopWinFX();
      if (timerId) { clearInterval(timerId); timerId = null; }
    },
    previewWinFX(modeId) {
      won = true;
      winStats.textContent = `${moves || 94} moves · ${fmtTime(secs || 215)} · ${getWins() || 1} total wins`;
      winOverlay.hidden = false;
      startWinFX(modeId);
    },
  };
})();

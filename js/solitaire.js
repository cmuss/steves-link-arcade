/* Game 04: Cozy Rug Solitaire — Klondike Solitaire on the living room shag rug with kicking-feet Steve & real family face-card portraits! */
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

  const SUITS = [
    { key: "H", sym: "♥", color: "red",   label: "Hearts" },
    { key: "D", sym: "♦", color: "red",   label: "Diamonds" },
    { key: "C", sym: "♣", color: "black", label: "Clubs" },
    { key: "S", sym: "♠", color: "black", label: "Spades" },
  ];
  const RANKS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

  // Real Musselfamily + April face-card portrait mapping!
  const FACE_MAP = {
    "QH": { img: "assets/family/candice.webp",  tag: "Candice" },
    "QD": { img: "assets/family/courtney.webp", tag: "Courtney" },
    "QC": { img: "assets/family/sherry.webp",   tag: "Sherry" },
    "QS": { img: "assets/family/april.webp",    tag: "April" },
    "KH": { img: "assets/sprites/steve-bike.webp",  tag: "Bike" },
    "KD": { img: "assets/sprites/steve-car.webp",   tag: "Hwy" },
    "KC": { img: "assets/sprites/steve-coach.webp", tag: "Coach" },
    "KS": { img: "assets/sprites/steve-shoes.webp", tag: "Shoes" },
    "JS": { img: "assets/family/colin.webp",    tag: "Colin" },
    "JH": { img: "assets/sprites/steve-gym.webp",   tag: "Gym" },
    "JD": { img: "assets/sprites/steve-rug.webp",   tag: "Rug" },
    "JC": { img: "assets/family/steve.webp",    tag: "Steve" },
    "AH": { img: "assets/links/rehoboth.webp",  tag: "Beach" },
    "AD": { img: "assets/links/catdad.svg",     tag: "Cat" },
    "AC": { img: "assets/links/boats.svg",      tag: "Creek" },
    "AS": { img: "assets/links/bear.webp",      tag: "Bear" },
  };

  let stock = [], waste = [], found = [[], [], [], []], tab = [[], [], [], [], [], [], []];
  let history = [];
  let drawCount = 1;
  let cardBack = "neon"; // 'neon' | 'cloud'
  let moves = 0, secs = 0, timerId = null;
  let selected = null; // { zone: 'waste'|'tab', col, idx }
  let hintTarget = null;
  let activeView = false;
  let won = false;
  let autoCompleting = false;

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

  function newDeal() {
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
    startTimer();
    cheer("Cozy deal! Tap any card to auto-move.", "kick-fast");
    render();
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

  function suitIndex(k) { return SUITS.findIndex((s) => s.key === k); }

  function canGoFound(card) {
    const fi = suitIndex(card.suit);
    const pile = found[fi];
    return pile.length === card.rank - 1 ? fi : -1;
  }

  function canGoTab(card, colIdx) {
    const col = tab[colIdx];
    if (!col.length) return card.rank === 13;
    const top = col[col.length - 1];
    return top.up && top.color !== card.color && top.rank === card.rank + 1;
  }

  function revealTop(colIdx) {
    const col = tab[colIdx];
    if (col.length && !col[col.length - 1].up) col[col.length - 1].up = true;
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
      cheer("Flipped the deck!", "");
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
      cheer("Nice! Feet kicking faster!", "kick-fast");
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
    let cards;
    if (src.zone === "waste") {
      if (!waste.length) return false;
      cards = [waste[waste.length - 1]];
    } else {
      const col = tab[src.col];
      if (!col[src.idx] || !col[src.idx].up) return false;
      cards = col.slice(src.idx);
    }
    // 1. Single card to foundation first
    if (cards.length === 1) {
      const fi = canGoFound(cards[0]);
      if (fi >= 0) { moveCards(src, { zone: "found", fi }); return true; }
    }
    // 2. Tableau move (prefer non-empty over moving King to empty unnecessarily)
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

  function handleCardClick(zone, col, idx) {
    if (won || autoCompleting) return;
    window.SFX.unlock();
    if (zone === "tab" && !tab[col][idx].up) return;

    // If something is already selected, try placing onto this destination
    if (selected && zone === "tab") {
      const cards = selected.zone === "waste" ? [waste[waste.length - 1]] : tab[selected.col].slice(selected.idx);
      if (!(selected.zone === "tab" && selected.col === col) && canGoTab(cards[0], col)) {
        moveCards(selected, { zone: "tab", col });
        return;
      }
    }

    // Try instant one-tap auto move!
    if (smartAutoMove({ zone, col, idx })) return;

    // Otherwise toggle selection so player can tap an empty column/foundation
    if (selected && selected.zone === zone && selected.col === col && selected.idx === idx) {
      selected = null;
    } else {
      selected = { zone, col, idx };
      window.SFX.pop();
    }
    render();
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
      winOverlay.hidden = false;
      render();
      return;
    }
    // Auto-complete cascade once stock & waste are empty and all tableau cards face-up!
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
      if (canGoFound(top) >= 0) { hintTarget = { zone: "waste" }; cheer("Try that waste card on a Foundation!", ""); render(); return; }
      for (let c = 0; c < 7; c++) if (canGoTab(top, c)) { hintTarget = { zone: "waste" }; cheer("Try moving the top draw card!", ""); render(); return; }
    }
    for (let c = 0; c < 7; c++) {
      const col = tab[c];
      for (let i = 0; i < col.length; i++) {
        if (!col[i].up) continue;
        if (i === col.length - 1 && canGoFound(col[i]) >= 0) {
          hintTarget = { zone: "tab", col: c, idx: i }; cheer(`Try ${col[i].label}${col[i].sym} up top!`, ""); render(); return;
        }
        const reveals = i > 0 && !col[i - 1].up;
        if (reveals) {
          for (let d = 0; d < 7; d++) {
            if (d !== c && canGoTab(col[i], d)) {
              hintTarget = { zone: "tab", col: c, idx: i }; cheer(`Move ${col[i].label}${col[i].sym}!`, ""); render(); return;
            }
          }
        }
      }
    }
    cheer(stock.length ? "Try flipping the deck beside the mug!" : "No obvious moves — try Undo or New Deal!", "shrug");
  }

  function buildCardNode(card, zone, col, idx, isSelected, isHint) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = `sol-card ${card.up ? `up ${card.color}` : `down back-${cardBack}`}${isSelected ? " selected" : ""}${isHint ? " hint" : ""}`;
    if (card.up) {
      const faceKey = `${card.label}${card.suit}`;
      const face = FACE_MAP[faceKey];
      if (face) {
        el.innerHTML = `
          <span class="sol-corner top"><strong>${card.label}</strong><span>${card.sym}</span></span>
          <span class="sol-face-art">
            <img src="${face.img}" alt="${face.tag}" />
            <small>${face.tag}</small>
          </span>
          <span class="sol-corner bot"><strong>${card.label}</strong><span>${card.sym}</span></span>`;
      } else {
        el.innerHTML = `
          <span class="sol-corner top"><strong>${card.label}</strong><span>${card.sym}</span></span>
          <span class="sol-pip">${card.sym}</span>
          <span class="sol-corner bot"><strong>${card.label}</strong><span>${card.sym}</span></span>`;
      }
    } else {
      el.setAttribute("aria-label", "Face down card");
    }
    if (zone !== "found") {
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleCardClick(zone, col, idx);
      });
    }
    return el;
  }

  function render() {
    movesEl.textContent = String(moves);
    timeEl.textContent = fmtTime(secs);
    winsEl.textContent = String(getWins());
    drawBtn.textContent = `Draw ${drawCount}`;
    backBtn.textContent = cardBack === "neon" ? "Back: Neon" : "Back: Cloud";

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

    // Waste (show last up to 1 or 3 slightly fanned!)
    wasteEl.innerHTML = "";
    const showN = Math.min(drawCount === 3 ? 3 : 1, waste.length);
    const slice = waste.slice(waste.length - showN);
    slice.forEach((c, i) => {
      const realIdx = waste.length - showN + i;
      const isTop = realIdx === waste.length - 1;
      const sel = isTop && selected && selected.zone === "waste";
      const hnt = isTop && hintTarget && hintTarget.zone === "waste";
      const node = buildCardNode(c, "waste", -1, realIdx, sel, hnt);
      node.style.left = `${i * 12}px`;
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
        y += c.up ? 23 : 11;
      });
      el.style.minHeight = `${Math.max(96, y + 66)}px`;
    });
  }

  stockEl.addEventListener("pointerdown", (e) => { e.preventDefault(); drawFromStock(); });
  tabEls.forEach((el, colIdx) => {
    el.addEventListener("pointerdown", (e) => {
      if (e.target !== el || !selected) return;
      const cards = selected.zone === "waste" ? [waste[waste.length - 1]] : tab[selected.col].slice(selected.idx);
      if (canGoTab(cards[0], colIdx)) moveCards(selected, { zone: "tab", col: colIdx });
    });
  });

  document.getElementById("btn-sol-new").addEventListener("click", () => { window.SFX.tap(); newDeal(); });
  document.getElementById("btn-sol-win-new").addEventListener("click", () => { window.SFX.tap(); newDeal(); });
  document.getElementById("btn-sol-win-share").addEventListener("click", () => {
    window.ArcadeApp.shareText(`Cozy Rug Solitaire: won in ${moves} moves (${fmtTime(secs)})! 🃏🛋️`);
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
    drawCount = drawCount === 1 ? 3 : 1;
    window.SFX.tap(); newDeal();
  });
  backBtn.addEventListener("click", () => {
    cardBack = cardBack === "neon" ? "cloud" : "neon";
    window.SFX.tap(); render();
  });

  window.SolitaireGame = {
    enter() {
      activeView = true;
      if (!tab.some((c) => c.length) && !stock.length && !found.some((f) => f.length)) newDeal();
      else { startTimer(); render(); }
    },
    leave() {
      activeView = false;
      if (timerId) { clearInterval(timerId); timerId = null; }
    },
  };
})();

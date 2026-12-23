/* Steve's Link Arcade v5 — 4 persona-themed games coordinator */
(function () {
  const STORE_KEY = "steve_link_arcade_v5";
  let state = {
    bests: { hop: 0, match: 0, ski: 0, sol: 0 },
  };

  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.bests) {
        state.bests = Object.assign({ hop: 0, match: 0, ski: 0, sol: 0 }, parsed.bests);
      }
    }
  } catch (_) {}

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  const views = {
    hub:   document.getElementById("view-hub"),
    hop:   document.getElementById("view-hop"),
    match: document.getElementById("view-match"),
    ski:   document.getElementById("view-ski"),
    sol:   document.getElementById("view-sol"),
  };
  let currentView = "hub";

  const toastEl = document.getElementById("global-toast");
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  function updateScoresUI() {
    const total = (state.bests.hop || 0) + (state.bests.match || 0) + (state.bests.ski || 0) + (state.bests.sol || 0);
    document.getElementById("total-best").textContent = String(total);
    document.getElementById("rank-badge").textContent = window.STEVE_DATA.getRank(total);
    document.querySelectorAll("[data-best-label]").forEach((el) => {
      el.textContent = String(state.bests[el.getAttribute("data-best-label")] || 0);
    });
  }

  function switchView(name) {
    if (currentView === "hop" && window.HopGame) window.HopGame.leave();
    if (currentView === "match" && window.MatchGame) window.MatchGame.leave();
    if (currentView === "ski" && window.SkiGame) window.SkiGame.leave();
    if (currentView === "sol" && window.SolitaireGame) window.SolitaireGame.leave();

    Object.entries(views).forEach(([k, el]) => { el.hidden = k !== name; });
    currentView = name;
    window.scrollTo(0, 0);

    if (name === "hop" && window.HopGame) window.HopGame.enter();
    if (name === "match" && window.MatchGame) window.MatchGame.enter();
    if (name === "ski" && window.SkiGame) window.SkiGame.enter();
    if (name === "sol" && window.SolitaireGame) window.SolitaireGame.enter();
    if (name === "hub") updateScoresUI();
  }

  const btnSound = document.getElementById("btn-sound");
  const iconOn = document.getElementById("icon-sound-on");
  const iconOff = document.getElementById("icon-sound-off");
  function syncSoundIcon() {
    const on = window.SFX.isEnabled();
    btnSound.setAttribute("aria-pressed", String(on));
    btnSound.title = on ? "Sound on" : "Sound muted";
    iconOn.hidden = !on;
    iconOff.hidden = on;
  }
  btnSound.addEventListener("click", () => { window.SFX.toggle(); syncSoundIcon(); });

  async function shareText(headline) {
    const url = window.location.href.split("#")[0].split("?")[0];
    const full = `${headline}\n${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Steve's Link Arcade", text: headline, url });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(full);
      showToast("Copied! Paste it right into the chat 📱");
    } catch (_) {
      showToast(headline);
    }
  }

  document.getElementById("btn-home").addEventListener("click", () => { window.SFX.tap(); switchView("hub"); });
  document.getElementById("btn-quick-play").addEventListener("click", () => { window.SFX.unlock(); window.SFX.tap(); switchView("hop"); });
  document.getElementById("btn-share-hub").addEventListener("click", () => {
    window.SFX.tap();
    shareText("Steve sent another link — play Steve's 2026 Link Arcade (Bike Hop, Shoe Store Match, XC Run & Solitaire)! 📱🔗");
  });
  document.querySelectorAll("[data-back]").forEach((btn) => {
    btn.addEventListener("click", () => { window.SFX.tap(); switchView("hub"); });
  });
  document.querySelectorAll("[data-launch]").forEach((card) => {
    const target = card.getAttribute("data-launch");
    const go = () => { window.SFX.unlock(); window.SFX.tap(); switchView(target); };
    card.addEventListener("click", go);
    card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  });

  // Rotating real 2026 ticker
  const tickerEl = document.getElementById("ticker-text");
  let tickerIdx = 0;
  setInterval(() => {
    tickerIdx = (tickerIdx + 1) % window.STEVE_DATA.tickerMessages.length;
    tickerEl.textContent = window.STEVE_DATA.tickerMessages[tickerIdx];
  }, 4200);

  window.ArcadeApp = {
    getBest(game) { return state.bests[game] || 0; },
    recordBest(game, score) {
      const prev = state.bests[game] || 0;
      if (score > prev) {
        state.bests[game] = score;
        save(); updateScoresUI();
        return true;
      }
      return false;
    },
    shareText,
    showToast,
  };

  syncSoundIcon();
  updateScoresUI();
})();

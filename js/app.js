/* Arcade hub coordinator, localStorage scores, Steve picker, and chat sharing */
(function () {
  const STORE_KEY = "steve_link_arcade_v1";
  let state = {
    steveId: "bike",
    bests: { hop: 0, mute: 0, catch: 0, ski: 0 },
  };

  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        state.steveId = parsed.steveId || "bike";
        state.bests = Object.assign({ hop: 0, mute: 0, catch: 0, ski: 0 }, parsed.bests || {});
      }
    }
  } catch (_) {}

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  const views = {
    hub: document.getElementById("view-hub"),
    hop: document.getElementById("view-hop"),
    mute: document.getElementById("view-mute"),
    catch: document.getElementById("view-catch"),
    ski: document.getElementById("view-ski"),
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
    const total =
      (state.bests.hop || 0) +
      (state.bests.mute || 0) +
      (state.bests.catch || 0) +
      (state.bests.ski || 0);
    document.getElementById("total-best").textContent = String(total);
    document.getElementById("rank-badge").textContent = window.STEVE_DATA.getRank(total);

    document.querySelectorAll("[data-best-label]").forEach((el) => {
      const game = el.getAttribute("data-best-label");
      el.textContent = String(state.bests[game] || 0);
    });
  }

  function renderPickers() {
    const mainPicker = document.getElementById("steve-picker");
    mainPicker.innerHTML = "";
    window.STEVE_DATA.steves.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `steve-option${state.steveId === s.id ? " selected" : ""}`;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(state.steveId === s.id));
      btn.innerHTML = `<img src="${s.sprite}" alt="${s.name}" /><strong>${s.short}</strong><small>${s.tagline}</small>`;
      btn.addEventListener("click", () => selectSteve(s.id));
      mainPicker.appendChild(btn);
    });

    ["hop-mini-picker", "catch-mini-picker", "ski-mini-picker"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = "";
      window.STEVE_DATA.steves.forEach((s) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `mini-pick-btn${state.steveId === s.id ? " selected" : ""}`;
        b.title = s.name;
        b.setAttribute("aria-label", `Choose ${s.name}`);
        b.innerHTML = `<img src="${s.sprite}" alt="${s.name}" />`;
        b.addEventListener("click", () => selectSteve(s.id));
        el.appendChild(b);
      });
    });
  }

  function selectSteve(id) {
    state.steveId = id;
    save();
    window.SFX.tap();
    renderPickers();
    if (window.HopGame) window.HopGame.onSteveChange();
    if (window.CatchGame) window.CatchGame.onSteveChange();
    if (window.SkiGame) window.SkiGame.onSteveChange();
  }

  function switchView(name) {
    if (currentView === "hop" && window.HopGame) window.HopGame.leave();
    if (currentView === "mute" && window.MuteGame) window.MuteGame.leave();
    if (currentView === "catch" && window.CatchGame) window.CatchGame.leave();
    if (currentView === "ski" && window.SkiGame) window.SkiGame.leave();

    Object.entries(views).forEach(([k, el]) => {
      el.hidden = k !== name;
    });
    currentView = name;
    window.scrollTo({ top: 0, behavior: "instant" });

    if (name === "hop" && window.HopGame) window.HopGame.enter();
    if (name === "mute" && window.MuteGame) window.MuteGame.enter();
    if (name === "catch" && window.CatchGame) window.CatchGame.enter();
    if (name === "ski" && window.SkiGame) window.SkiGame.enter();
    if (name === "hub") updateScoresUI();
  }

  // Sound toggle UI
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
  btnSound.addEventListener("click", () => {
    window.SFX.toggle();
    syncSoundIcon();
  });

  // Share helper (Web Share API on phones, clipboard fallback)
  async function shareText(headline) {
    const url = window.location.href.split("#")[0];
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

  // Wire navigation
  document.getElementById("btn-home").addEventListener("click", () => {
    window.SFX.tap();
    switchView("hub");
  });
  document.getElementById("btn-quick-play").addEventListener("click", () => {
    window.SFX.unlock();
    window.SFX.tap();
    switchView("hop");
  });
  document.getElementById("btn-share-hub").addEventListener("click", () => {
    window.SFX.tap();
    shareText("Steve sent another link — play Steve's Link Arcade! 📱🔗");
  });

  document.querySelectorAll("[data-back]").forEach((btn) => {
    btn.addEventListener("click", () => {
      window.SFX.tap();
      switchView("hub");
    });
  });

  document.querySelectorAll("[data-launch]").forEach((card) => {
    const target = card.getAttribute("data-launch");
    const launch = () => {
      window.SFX.unlock();
      window.SFX.tap();
      switchView(target);
    };
    card.addEventListener("click", launch);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        launch();
      }
    });
  });

  // Rotating group-chat typing ticker
  const tickerEl = document.getElementById("ticker-text");
  let tickerIdx = 0;
  setInterval(() => {
    tickerIdx = (tickerIdx + 1) % window.STEVE_DATA.tickerMessages.length;
    tickerEl.textContent = window.STEVE_DATA.tickerMessages[tickerIdx];
  }, 4200);

  // Public API for the game modules
  window.ArcadeApp = {
    getSteveId() {
      return state.steveId;
    },
    getBest(game) {
      return state.bests[game] || 0;
    },
    recordBest(game, score) {
      const prev = state.bests[game] || 0;
      if (score > prev) {
        state.bests[game] = score;
        save();
        updateScoresUI();
        return true;
      }
      return false;
    },
    shareText,
    showToast,
  };

  syncSoundIcon();
  renderPickers();
  updateScoresUI();
})();

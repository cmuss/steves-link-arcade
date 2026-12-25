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
    const hopBest = state.bests.hop || 0;
    const solBest = state.bests.sol || 0;
    const matchBest = window.MatchGame && window.MatchGame.getBestTime ? window.MatchGame.getBestTime() : 0;
    const skiBest = window.SkiGame && window.SkiGame.getBestDist ? window.SkiGame.getBestDist() : 0;

    let records = 0;
    if (hopBest > 0) records += 1;
    if (matchBest > 0) records += 1;
    if (skiBest > 0) records += 1;
    if (solBest > 0) records += 1;

    document.getElementById("total-best").textContent = `${records}/4`;

    document.querySelectorAll("[data-best-label]").forEach((el) => {
      const k = el.getAttribute("data-best-label");
      if (k === "match") el.textContent = matchBest > 0 ? `${matchBest.toFixed(1)}s` : "—";
      else if (k === "ski") el.textContent = `${skiBest}m`;
      else el.textContent = String(state.bests[k] || 0);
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
    if (name === "hub") {
      updateScoresUI();
      if (window.Music && window.Music.enterHub) window.Music.enterHub();
    }
  }

  const btnSound = document.getElementById("btn-sound");
  const iconOn = document.getElementById("icon-sound-on");
  const iconOff = document.getElementById("icon-sound-off");
  function syncSoundIcon() {
    const on = window.SFX.isEnabled();
    btnSound.setAttribute("aria-pressed", String(on));
    btnSound.setAttribute("aria-label", on ? "Mute sound and music" : "Unmute sound and music");
    btnSound.title = on ? "Sound on" : "Sound muted";
    btnSound.classList.toggle("is-muted", !on);
    iconOn.toggleAttribute("hidden", !on);
    iconOff.toggleAttribute("hidden", on);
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

  async function shareWithImage(headline, file, filename) {
    const url = window.location.href.split("#")[0].split("?")[0];
    const full = `${headline}\n${url}`;
    if (file && navigator.share && typeof navigator.canShare === "function") {
      try {
        if (navigator.canShare({ files: [file] })) {
          // Put the link inside text so iOS/Android Messages keeps BOTH the photo and URL
          await navigator.share({ title: "Steve's Link Arcade", text: full, files: [file] });
          return;
        }
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    if (!file) {
      return shareText(headline);
    }
    let copied = false;
    try {
      await navigator.clipboard.writeText(full);
      copied = true;
    } catch (_) {}
    try {
      const objUrl = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = filename || file.name || "steves-xc-run.jpg";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
      showToast(copied
        ? "Copied score & saved your Bigfoot pic — attach it in chat! 📸"
        : "Saved your Bigfoot pic — share it right in chat! 📸");
    } catch (_) {
      if (copied) showToast("Copied! Paste it right into the chat 📱");
      else showToast(headline);
    }
  }

  let deferredInstallPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  function focusShortcutGuide() {
    const card = document.getElementById("shortcut-card");
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.remove("is-spotlight");
    void card.offsetWidth;
    card.classList.add("is-spotlight");
    const ua = navigator.userAgent || "";
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);
    const iosBox = card.querySelector(".os-ios")?.closest(".shortcut-box");
    const andBox = card.querySelector(".os-android")?.closest(".shortcut-box");
    if (iosBox) iosBox.classList.toggle("is-os-match", isIOS);
    if (andBox) andBox.classList.toggle("is-os-match", isAndroid);
    showToast(isIOS ? "Tap Share ↑ then Add to Home Screen!" : "Follow the quick steps below to save it!");
    setTimeout(() => card.classList.remove("is-spotlight"), 2600);
  }

  document.getElementById("btn-home").addEventListener("click", () => { window.SFX.tap(); switchView("hub"); });
  const btnAddShortcut = document.getElementById("btn-add-shortcut");
  if (btnAddShortcut) {
    btnAddShortcut.addEventListener("click", async () => {
      window.SFX.unlock();
      window.SFX.tap();
      if (deferredInstallPrompt) {
        try {
          deferredInstallPrompt.prompt();
          const choice = await deferredInstallPrompt.userChoice;
          deferredInstallPrompt = null;
          if (choice && choice.outcome === "accepted") {
            showToast("Added to your home screen!");
            return;
          }
        } catch (_) {}
      }
      focusShortcutGuide();
    });
  }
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
    refreshUI: updateScoresUI,
    shareText,
    shareWithImage,
    showToast,
  };

  syncSoundIcon();
  updateScoresUI();
  if (window.Music && window.Music.enterHub) window.Music.enterHub();
})();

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

  async function shareWithImage(headline, file, filename, toastLabel = "score card") {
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
      a.download = filename || file.name || "steves-link-arcade.jpg";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
      showToast(copied
        ? `Copied score & saved your ${toastLabel} — attach it in chat! 📸`
        : `Saved your ${toastLabel} — share it right in chat! 📸`);
    } catch (_) {
      if (copied) showToast("Copied! Paste it right into the chat 📱");
      else showToast(headline);
    }
  }

  function loadImgAsync(src) {
    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = src;
    });
  }

  function drawRoundedRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  async function buildScoreCardFile(opts) {
    try {
      const cw = 720, photoH = 540, barH = 132, ch = photoH + barH;
      const cv = document.createElement("canvas");
      cv.width = cw;
      cv.height = ch;
      const g = cv.getContext("2d");

      const rawSrc = opts.spriteSrc;
      const resolvedSrc = window.Seasons && window.Seasons.asset ? window.Seasons.asset(rawSrc) : rawSrc;
      const sprite = await loadImgAsync(resolvedSrc) || (resolvedSrc !== rawSrc ? await loadImgAsync(rawSrc) : null);

      g.save();
      g.beginPath(); g.rect(0, 0, cw, photoH); g.clip();

      if (opts.theme === "hop") {
        const night = Boolean(opts.night);
        const sky = g.createLinearGradient(0, 0, 0, photoH);
        if (night) {
          sky.addColorStop(0, "#090f24");
          sky.addColorStop(0.6, "#162447");
          sky.addColorStop(1, "#1e3a5f");
        } else {
          sky.addColorStop(0, "#1d4ed8");
          sky.addColorStop(0.58, "#60a5fa");
          sky.addColorStop(1, "#bae6fd");
        }
        g.fillStyle = sky; g.fillRect(0, 0, cw, photoH);

        // Sun or glowing moon + stars
        if (night) {
          g.fillStyle = "rgba(255,255,255,0.82)";
          for (let i = 0; i < 42; i++) {
            const sx = (i * 173 + 37) % cw;
            const sy = (i * 97 + 21) % 270;
            const sr = (i % 5 === 0) ? 2.1 : 1.2;
            g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
          }
          g.fillStyle = "#fef08a"; g.beginPath(); g.arc(590, 96, 36, 0, Math.PI * 2); g.fill();
          g.fillStyle = "#121f3d"; g.beginPath(); g.arc(604, 88, 30, 0, Math.PI * 2); g.fill();
        } else {
          const sunGlow = g.createRadialGradient(590, 102, 16, 590, 102, 120);
          sunGlow.addColorStop(0, "rgba(254,240,138,0.95)");
          sunGlow.addColorStop(0.45, "rgba(253,224,71,0.38)");
          sunGlow.addColorStop(1, "rgba(253,224,71,0)");
          g.fillStyle = sunGlow; g.beginPath(); g.arc(590, 102, 120, 0, Math.PI * 2); g.fill();
          g.fillStyle = "#fef08a"; g.beginPath(); g.arc(590, 102, 34, 0, Math.PI * 2); g.fill();
        }

        // Distant clouds (unified silhouettes without overlap seams)
        const drawCloud = (puffs) => {
          g.save();
          g.globalAlpha = night ? 0.14 : 0.78;
          g.fillStyle = night ? "#94a3b8" : "#ffffff";
          g.beginPath();
          puffs.forEach(([cx, cy, cr]) => {
            g.moveTo(cx + cr, cy);
            g.arc(cx, cy, cr, 0, Math.PI * 2);
          });
          g.fill();
          g.restore();
        };
        drawCloud([[110, 95, 42], [148, 92, 52], [190, 98, 38]]);
        drawCloud([[390, 132, 34], [422, 128, 42], [456, 134, 30]]);

        // Distant landmark silhouette band (rolling hills, town skyline, ferris wheel)
        g.fillStyle = night ? "#0f172a" : "#3b82f6";
        g.globalAlpha = night ? 0.85 : 0.28;
        g.beginPath(); g.moveTo(0, 420);
        g.quadraticCurveTo(160, 320, 330, 392);
        g.quadraticCurveTo(510, 308, cw, 380);
        g.lineTo(cw, photoH); g.lineTo(0, photoH); g.closePath(); g.fill();
        // Distant town buildings & clock tower
        g.fillRect(68, 306, 48, 126);
        g.fillRect(126, 260, 32, 172); // tower
        g.beginPath(); g.moveTo(126, 260); g.lineTo(142, 232); g.lineTo(158, 260); g.closePath(); g.fill();
        g.fillRect(168, 326, 70, 106);
        g.fillRect(496, 312, 84, 120);
        g.fillRect(594, 294, 62, 138);
        // Ferris wheel silhouette
        g.lineWidth = 4; g.strokeStyle = night ? "#334155" : "#1e3a8a";
        g.beginPath(); g.arc(365, 298, 56, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 1;

        // Grass strip + black paved bike path
        g.fillStyle = night ? "#14532d" : "#22c55e";
        g.fillRect(0, 404, cw, 28);
        g.fillStyle = night ? "#111827" : "#1f2937";
        g.fillRect(0, 430, cw, 110);
        g.fillStyle = night ? "#38bdf8" : "#94a3b8";
        g.globalAlpha = 0.5; g.fillRect(0, 430, cw, 4); g.globalAlpha = 1;
        g.fillStyle = night ? "rgba(0,229,255,0.45)" : "rgba(253,224,71,0.72)";
        for (let lx = 24; lx < cw; lx += 92) g.fillRect(lx, 482, 50, 7);

        // Speed lines behind bike
        g.strokeStyle = night ? "rgba(0,229,255,0.45)" : "rgba(255,255,255,0.6)";
        g.lineWidth = 4; g.lineCap = "round";
        [[92, 232, 182], [68, 286, 166], [108, 344, 186]].forEach(([x1, y1, x2]) => {
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y1); g.stroke();
        });

        // Subtle landmark badge pill at top-left
        if (opts.badgeText) {
          g.font = "800 16px 'DM Sans', system-ui, sans-serif";
          const bw = g.measureText(opts.badgeText).width + 28;
          g.fillStyle = "rgba(11,14,30,0.74)";
          drawRoundedRect(g, 24, 24, bw, 36, 18); g.fill();
          g.strokeStyle = night ? "#00e5ff" : "#fde047"; g.lineWidth = 2; g.stroke();
          g.fillStyle = "#ffffff"; g.textAlign = "left"; g.textBaseline = "middle";
          g.fillText(opts.badgeText, 38, 43);
        }

        // Contact shadow + bike Steve sprite
        g.fillStyle = "rgba(0,0,0,0.34)";
        g.beginPath(); g.ellipse(366, 466, 136, 16, 0, 0, Math.PI * 2); g.fill();
        if (sprite) {
          const maxW = 350, maxH = 350;
          const sc = Math.min(maxW / sprite.naturalWidth, maxH / sprite.naturalHeight);
          const sw = sprite.naturalWidth * sc, sh = sprite.naturalHeight * sc;
          if (night) {
            // Headlight beam
            const beam = g.createLinearGradient(440, 290, 690, 440);
            beam.addColorStop(0, "rgba(254,240,138,0.42)");
            beam.addColorStop(1, "rgba(254,240,138,0)");
            g.fillStyle = beam;
            g.beginPath(); g.moveTo(432, 268); g.lineTo(720, 210); g.lineTo(720, 455); g.lineTo(432, 300); g.closePath(); g.fill();
          }
          g.drawImage(sprite, 364 - sw / 2, 472 - sh, sw, sh);
        }
      } else if (opts.theme === "match") {
        const bg = g.createLinearGradient(0, 0, 0, photoH);
        bg.addColorStop(0, "#0c4a35");
        bg.addColorStop(0.65, "#073123");
        bg.addColorStop(1, "#041c14");
        g.fillStyle = bg; g.fillRect(0, 0, cw, photoH);

        // Embossed green Dick's shoe-box wall backdrop!
        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 4; col++) {
            const bx = 18 + col * 176 + (row % 2 ? 12 : -6);
            const by = 18 + row * 124;
            g.fillStyle = row % 2 === 0 ? "rgba(17, 102, 72, 0.55)" : "rgba(12, 82, 58, 0.52)";
            drawRoundedRect(g, bx, by, 160, 108, 8); g.fill();
            g.strokeStyle = "rgba(255,255,255,0.08)"; g.lineWidth = 2; g.stroke();
            // Lid line
            g.fillStyle = "rgba(0,0,0,0.16)"; g.fillRect(bx + 2, by + 26, 156, 5);
            // Subtle DICK'S wordmark
            g.fillStyle = "rgba(255,255,255,0.18)";
            g.font = "900 18px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
            g.fillText("DICK'S", bx + 80, by + 68);
          }
        }

        // Warm overhead spotlight
        const spot = g.createRadialGradient(360, 240, 40, 360, 260, 320);
        spot.addColorStop(0, "rgba(110, 231, 183, 0.25)");
        spot.addColorStop(0.55, "rgba(16, 185, 129, 0.08)");
        spot.addColorStop(1, "rgba(4, 28, 20, 0.65)");
        g.fillStyle = spot; g.fillRect(0, 0, cw, photoH);

        // Floor shelf accent
        g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, 468, cw, 72);
        g.fillStyle = "rgba(52,211,153,0.45)"; g.fillRect(0, 468, cw, 3);

        // Floating celebratory star/badge chips flanking Steve
        const drawChip = (cx, cy, label, col) => {
          g.save(); g.translate(cx, cy);
          g.font = "800 15px 'DM Sans', system-ui, sans-serif";
          const pw = Math.max(136, g.measureText(label).width + 38);
          g.fillStyle = "rgba(11,14,30,0.82)";
          drawRoundedRect(g, -pw / 2, -22, pw, 44, 22); g.fill();
          g.strokeStyle = col; g.lineWidth = 2.5; g.stroke();
          g.fillStyle = col;
          g.textAlign = "center"; g.textBaseline = "middle";
          g.fillText(label, 0, 1);
          g.restore();
        };
        drawChip(138, 178, "8 / 8 MATCHED", "#34d399");
        drawChip(582, 224, opts.badgeText || "FASTEST TIME", "#fbbf24");

        // Shadow + Shoe Store Steve sprite
        g.fillStyle = "rgba(0,0,0,0.42)";
        g.beginPath(); g.ellipse(360, 492, 92, 16, 0, 0, Math.PI * 2); g.fill();
        if (sprite) {
          const maxW = 300, maxH = 425;
          const sc = Math.min(maxW / sprite.naturalWidth, maxH / sprite.naturalHeight);
          const sw = sprite.naturalWidth * sc, sh = sprite.naturalHeight * sc;
          g.drawImage(sprite, 360 - sw / 2, 496 - sh, sw, sh);
        }
      } else {
        // Cozy Rug Solitaire backdrop
        const bg = g.createLinearGradient(0, 0, 0, photoH);
        bg.addColorStop(0, "#143d2d");
        bg.addColorStop(0.65, "#0d291e");
        bg.addColorStop(1, "#071811");
        g.fillStyle = bg; g.fillRect(0, 0, cw, photoH);

        // Warm golden fireplace/lamp glow behind Steve
        const hearth = g.createRadialGradient(360, 260, 30, 360, 260, 340);
        hearth.addColorStop(0, "rgba(253, 224, 71, 0.28)");
        hearth.addColorStop(0.45, "rgba(249, 115, 22, 0.14)");
        hearth.addColorStop(1, "rgba(7, 24, 17, 0.55)");
        g.fillStyle = hearth; g.fillRect(0, 0, cw, photoH);

        // Sparkle bokeh dots
        for (let i = 0; i < 28; i++) {
          const sx = (i * 197 + 29) % cw;
          const sy = (i * 113 + 31) % 440;
          g.fillStyle = i % 3 === 0 ? "rgba(253,224,71,0.42)" : "rgba(255,255,255,0.22)";
          g.beginPath(); g.arc(sx, sy, (i % 4) + 2, 0, Math.PI * 2); g.fill();
        }

        // Decorative fanned playing cards on left & right of Steve
        const drawPlayCard = (cx, cy, ang, rank, suit, col) => {
          g.save(); g.translate(cx, cy); g.rotate(ang);
          g.fillStyle = "rgba(0,0,0,0.28)";
          drawRoundedRect(g, -48, -66, 102, 140, 12); g.fill();
          g.fillStyle = "#fffdf7";
          drawRoundedRect(g, -51, -70, 102, 140, 12); g.fill();
          g.strokeStyle = "#cbd5e1"; g.lineWidth = 2; g.stroke();
          g.fillStyle = col; g.font = "900 28px Georgia, serif";
          g.textAlign = "left"; g.textBaseline = "top";
          g.fillText(rank, -40, -60);
          g.font = "400 54px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
          g.fillText(suit, 0, 8);
          g.restore();
        };
        drawPlayCard(124, 248, -0.26, "A", "♥", "#dc2626");
        drawPlayCard(176, 294, -0.09, "K", "♠", "#0f172a");
        drawPlayCard(596, 248, 0.25, "Q", "♦", "#dc2626");
        drawPlayCard(544, 294, 0.08, "J", "♣", "#0f172a");

        // Cozy crimson rug under Steve
        g.fillStyle = "#7f1d1d";
        g.beginPath(); g.ellipse(360, 476, 236, 46, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#fde047"; g.lineWidth = 4; g.stroke();
        g.fillStyle = "rgba(0,0,0,0.32)";
        g.beginPath(); g.ellipse(360, 476, 118, 20, 0, 0, Math.PI * 2); g.fill();

        if (sprite) {
          const maxW = 320, maxH = 410;
          const sc = Math.min(maxW / sprite.naturalWidth, maxH / sprite.naturalHeight);
          const sw = sprite.naturalWidth * sc, sh = sprite.naturalHeight * sc;
          g.drawImage(sprite, 360 - sw / 2, 488 - sh, sw, sh);
        }
      }
      g.restore();

      // Shared slim neon divider
      const divGrad = g.createLinearGradient(0, 0, cw, 0);
      divGrad.addColorStop(0, "#ff2d5f");
      divGrad.addColorStop(0.5, "#00e5ff");
      divGrad.addColorStop(1, "#ff2d5f");
      g.fillStyle = divGrad;
      g.fillRect(0, photoH - 2, cw, 4);

      // Shared bottom score & branding strip
      const barGrad = g.createLinearGradient(0, photoH, 0, ch);
      barGrad.addColorStop(0, "#101326");
      barGrad.addColorStop(1, "#090b17");
      g.fillStyle = barGrad;
      g.fillRect(0, photoH + 2, cw, barH - 2);

      const kicker = opts.isBest ? `NEW BEST! · ${opts.kicker}` : opts.kicker;
      g.fillStyle = opts.isBest ? "#fde047" : (opts.accent || "#67e8f9");
      g.font = "800 16px 'DM Sans', system-ui, -apple-system, sans-serif";
      g.textAlign = "left"; g.textBaseline = "alphabetic";
      g.fillText(kicker, 26, photoH + 38);

      g.fillStyle = "#ffffff";
      g.font = "900 48px 'DM Sans', system-ui, -apple-system, sans-serif";
      g.fillText(opts.scoreText, 26, photoH + 88);

      if (opts.detailText) {
        const sw = g.measureText(opts.scoreText).width;
        g.fillStyle = "#cbd5e1";
        g.font = "700 19px 'DM Sans', system-ui, -apple-system, sans-serif";
        g.fillText(`· ${opts.detailText}`, 26 + sw + 12, photoH + 82);
      }

      g.fillStyle = "#94a3b8";
      g.font = "700 14px 'DM Sans', system-ui, -apple-system, sans-serif";
      g.fillText(opts.gameTitle, 26, photoH + 113);

      // Right neon arcade badge
      g.textAlign = "right";
      g.fillStyle = "#f8fafc";
      g.font = "900 19px 'DM Sans', system-ui, -apple-system, sans-serif";
      g.fillText("STEVE'S LINK", cw - 26, photoH + 62);
      g.fillStyle = "#ff4d79";
      g.font = "italic 700 32px Georgia, serif";
      g.fillText("Arcade", cw - 26, photoH + 96);

      const blob = await new Promise((resolve) => cv.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob) return null;
      return new File([blob], opts.filename || "steves-link-arcade.jpg", { type: "image/jpeg" });
    } catch (_) {
      return null;
    }
  }

  async function shareScoreCard(opts) {
    const file = await buildScoreCardFile(opts);
    return shareWithImage(opts.headline, file, opts.filename, opts.toastLabel || "score card");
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
    shareText("Steve sent another link — play Steve's Link Arcade (Bike Jump, Shoe Box Memory Match, Coach Simulator & Cozy Rug Solitaire)! 📱🔗");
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
    buildScoreCardFile,
    shareScoreCard,
    showToast,
  };

  syncSoundIcon();
  updateScoresUI();
  if (window.Music && window.Music.enterHub) window.Music.enterHub();
})();

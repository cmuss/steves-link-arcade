/* Background Music Manager — dual-deck crossfading, stage-reactive loops, playlist rotation & mute sync */
(function () {
  const TRACKS = {
    // Landing / Arcade Hub (2 rotating themes)
    hubBreeze: "assets/audio/hub-breeze.mp3",
    hubNeon: "assets/audio/hub-neon.mp3",

    // Game 01: Link Hop (8 Mid-Atlantic region loops)
    hopBaker: "assets/audio/hop-baker.mp3",
    hopDowntown: "assets/audio/hop-downtown.mp3",
    hopCarroll: "assets/audio/hop-carroll.mp3",
    hopUd: "assets/audio/hop-ud.mp3",
    hopRiverwalk: "assets/audio/hop-riverwalk.mp3",
    hopRehoboth: "assets/audio/hop-rehoboth.mp3",
    hopGettysburg: "assets/audio/hop-gettysburg.mp3",
    hopHershey: "assets/audio/hop-hershey.mp3",

    // Game 02: Shoe Store Match (2 rotating stockroom tracks)
    matchStockroom: "assets/audio/match-stockroom.mp3",
    matchCache: "assets/audio/match-cache.mp3",

    // Game 03: Coach Steve's XC Run (4 stages + 2,000m secret chase)
    skiField: "assets/audio/ski-field.mp3",
    skiTrack: "assets/audio/ski-track.mp3",
    skiIndoor: "assets/audio/ski-indoor.mp3",
    skiXc: "assets/audio/ski-xc.mp3",
    skiSurprise: "assets/audio/ski-surprise.mp3?v=2",

    // Game 04: Cozy Rug Solitaire (5 rotating festive holiday tracks)
    solFireplace: "assets/audio/sol-fireplace.mp3",
    solParlor: "assets/audio/sol-parlor.mp3",
    solSnowy: "assets/audio/sol-snowy.mp3",
    solCandy: "assets/audio/sol-candy.mp3",
    solMidnight: "assets/audio/sol-midnight.mp3",
  };

  const HUB_PLAYLIST = ["hubBreeze", "hubNeon"];
  const MATCH_PLAYLIST = ["matchStockroom", "matchCache"];
  const SOL_PLAYLIST = ["solFireplace", "solParlor", "solSnowy", "solCandy", "solMidnight"];
  const SOL_SCENE_TRACK = {
    fireplace: "solFireplace",
    snowy: "solSnowy",
    candy: "solCandy",
    midnight: "solMidnight",
  };
  const HOP_REGION_TRACK = {
    baker: "hopBaker",
    downtown: "hopDowntown",
    carroll: "hopCarroll",
    ud: "hopUd",
    riverwalk: "hopRiverwalk",
    rehoboth: "hopRehoboth",
    gettysburg: "hopGettysburg",
    hershey: "hopHershey",
  };
  const HOP_ORDER = ["baker", "downtown", "carroll", "ud", "riverwalk", "rehoboth", "gettysburg", "hershey"];
  const SKI_STAGE_TRACK = {
    field: "skiField",
    track: "skiTrack",
    indoor: "skiIndoor",
    xc: "skiXc",
    surprise: "skiSurprise",
  };
  const SKI_ORDER = ["field", "track", "indoor", "xc", "surprise"];

  let unlocked = false;
  let hiddenPaused = false;
  let duckFactor = 1.0; // 1.0 = full target, 0.35 = paused/reading duck
  let baseVolume = 0.42;

  let currentKey = null;
  let activePlaylist = null; // null or array of track keys
  let playlistIdx = 0;
  let desiredKey = "hubBreeze";
  let hubVisitCount = 0;
  let matchVisitCount = 0;

  let deckIdx = 0;
  const decks = [makeDeck(0), makeDeck(1)];
  let preloadedKey = null;
  let preloader = null;

  function makeDeck(i) {
    const a = new Audio();
    a.preload = "auto";
    a.loop = true;
    a.volume = 0;
    a.setAttribute("playsinline", "");
    const d = { el: a, key: null, fadeRaf: null, targetVol: 0 };
    a.addEventListener("ended", () => {
      if (deckIdx !== i) return;
      if (activePlaylist && activePlaylist.length > 1) {
        playlistIdx = (playlistIdx + 1) % activePlaylist.length;
        const nextKey = activePlaylist[playlistIdx];
        playKey(nextKey, { fadeMs: 900, playlist: activePlaylist, volume: baseVolume, keepIdx: true });
      }
    });
    return d;
  }

  function isMuted() {
    return window.SFX && typeof window.SFX.isEnabled === "function" ? !window.SFX.isEnabled() : false;
  }

  function cancelFade(d) {
    if (d.fadeRaf) {
      cancelAnimationFrame(d.fadeRaf);
      d.fadeRaf = null;
    }
  }

  function fadeDeck(d, toVol, ms, onDone) {
    cancelFade(d);
    const fromVol = d.el.volume;
    const clampedTo = Math.max(0, Math.min(1, toVol));
    if (ms <= 20 || Math.abs(clampedTo - fromVol) < 0.005) {
      d.el.volume = clampedTo;
      if (onDone) onDone();
      return;
    }
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / ms);
      d.el.volume = Math.max(0, Math.min(1, fromVol + (clampedTo - fromVol) * t));
      if (t < 1) {
        d.fadeRaf = requestAnimationFrame(step);
      } else {
        d.fadeRaf = null;
        if (onDone) onDone();
      }
    }
    d.fadeRaf = requestAnimationFrame(step);
  }

  function preloadNext(key) {
    if (!key || !TRACKS[key] || key === preloadedKey || key === currentKey) return;
    preloadedKey = key;
    if (!preloader) {
      preloader = new Audio();
      preloader.preload = "auto";
    }
    preloader.src = TRACKS[key];
    try { preloader.load(); } catch (_) {}
  }

  function applyEffectiveVolume(ms = 300) {
    const d = decks[deckIdx];
    if (!d.key) return;
    const want = isMuted() || hiddenPaused ? 0 : d.targetVol * duckFactor;
    fadeDeck(d, want, ms, () => {
      if ((isMuted() || hiddenPaused) && d.el.volume <= 0.001) {
        try { d.el.pause(); } catch (_) {}
      }
    });
  }

  function playKey(key, opts = {}) {
    if (!key || !TRACKS[key]) return;
    const fadeMs = typeof opts.fadeMs === "number" ? opts.fadeMs : 750;
    const vol = typeof opts.volume === "number" ? opts.volume : 0.42;
    const pl = opts.playlist || null;
    baseVolume = vol;
    desiredKey = key;
    activePlaylist = pl;
    if (pl && !opts.keepIdx) {
      const found = pl.indexOf(key);
      if (found >= 0) playlistIdx = found;
    }

    if (opts.preload) preloadNext(opts.preload);

    // If same track is already active, just update looping/volume/resume cleanly
    const curDeck = decks[deckIdx];
    if (curDeck.key === key) {
      curDeck.el.loop = !pl;
      curDeck.targetVol = vol;
      if (unlocked && !isMuted() && !hiddenPaused) {
        curDeck.el.play().catch(() => {});
        applyEffectiveVolume(Math.min(450, fadeMs));
      }
      currentKey = key;
      return;
    }

    // Fade out previous deck
    const prevDeck = decks[deckIdx];
    const nextIdx = (deckIdx + 1) % 2;
    const nextDeck = decks[nextIdx];
    deckIdx = nextIdx;
    currentKey = key;

    nextDeck.key = key;
    nextDeck.targetVol = vol;
    nextDeck.el.loop = !pl;
    nextDeck.el.src = TRACKS[key];
    nextDeck.el.currentTime = 0;
    nextDeck.el.volume = 0;

    if (prevDeck.key && !prevDeck.el.paused) {
      fadeDeck(prevDeck, 0, fadeMs, () => {
        if (deckIdx !== (nextIdx === 0 ? 1 : 0)) {
          try { prevDeck.el.pause(); prevDeck.el.currentTime = 0; } catch (_) {}
        }
      });
    } else {
      cancelFade(prevDeck);
      try { prevDeck.el.pause(); } catch (_) {}
    }

    if (!unlocked || isMuted() || hiddenPaused) return;

    const p = nextDeck.el.play();
    if (p && typeof p.then === "function") {
      p.then(() => applyEffectiveVolume(fadeMs)).catch(() => {});
    } else {
      applyEffectiveVolume(fadeMs);
    }
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    if (!isMuted() && !hiddenPaused && desiredKey) {
      const d = decks[deckIdx];
      if (d.key === desiredKey) {
        d.el.play().then(() => applyEffectiveVolume(650)).catch(() => {});
      } else {
        playKey(desiredKey, {
          fadeMs: 650,
          playlist: activePlaylist,
          volume: baseVolume,
          keepIdx: true,
        });
      }
    }
  }

  ["pointerdown", "touchstart", "keydown"].forEach((evt) => {
    window.addEventListener(evt, unlock, { passive: true });
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenPaused = true;
      decks.forEach((d) => {
        cancelFade(d);
        try { d.el.pause(); } catch (_) {}
      });
    } else {
      hiddenPaused = false;
      if (unlocked && !isMuted() && currentKey) {
        const d = decks[deckIdx];
        if (d.key) {
          d.el.play().then(() => applyEffectiveVolume(450)).catch(() => {});
        }
      }
    }
  });

  window.Music = {
    unlock,
    enterHub() {
      duckFactor = 1.0;
      const key = HUB_PLAYLIST[hubVisitCount % HUB_PLAYLIST.length];
      hubVisitCount += 1;
      const nextKey = HUB_PLAYLIST[hubVisitCount % HUB_PLAYLIST.length];
      playKey(key, { fadeMs: 850, playlist: HUB_PLAYLIST, volume: 0.36, preload: nextKey });
    },
    enterHop(regionKey = "baker") {
      duckFactor = 1.0;
      this.setHopRegion(regionKey);
    },
    setHopRegion(regionKey) {
      const key = HOP_REGION_TRACK[regionKey] || "hopBaker";
      const idx = HOP_ORDER.indexOf(regionKey);
      const nextRegion = idx >= 0 && idx + 1 < HOP_ORDER.length ? HOP_ORDER[idx + 1] : null;
      playKey(key, {
        fadeMs: 800,
        playlist: null,
        volume: 0.42,
        preload: nextRegion ? HOP_REGION_TRACK[nextRegion] : null,
      });
    },
    enterMatch() {
      duckFactor = 1.0;
      const key = MATCH_PLAYLIST[matchVisitCount % MATCH_PLAYLIST.length];
      matchVisitCount += 1;
      const nextKey = MATCH_PLAYLIST[matchVisitCount % MATCH_PLAYLIST.length];
      playKey(key, { fadeMs: 750, playlist: MATCH_PLAYLIST, volume: 0.40, preload: nextKey });
    },
    enterSki(stageKey = "field") {
      duckFactor = 1.0;
      this.setSkiStage(stageKey);
    },
    setSkiStage(stageKey) {
      const key = SKI_STAGE_TRACK[stageKey] || "skiField";
      const idx = SKI_ORDER.indexOf(stageKey);
      const nextStage = idx >= 0 && idx + 1 < SKI_ORDER.length ? SKI_ORDER[idx + 1] : null;
      const isSurprise = stageKey === "surprise";
      playKey(key, {
        fadeMs: isSurprise ? 260 : 800,
        playlist: null,
        volume: isSurprise ? 0.50 : 0.42,
        preload: nextStage ? SKI_STAGE_TRACK[nextStage] : null,
      });
    },
    enterSolitaire(sceneId = "fireplace") {
      duckFactor = 1.0;
      this.setSolitaireScene(sceneId);
    },
    setSolitaireScene(sceneId) {
      const key = SOL_SCENE_TRACK[sceneId] || "solFireplace";
      const idx = SOL_PLAYLIST.indexOf(key);
      const nextKey = SOL_PLAYLIST[(idx + 1) % SOL_PLAYLIST.length];
      playKey(key, { fadeMs: 950, playlist: SOL_PLAYLIST, volume: 0.38, preload: nextKey });
    },
    setDuck(isDucked) {
      duckFactor = isDucked ? 0.35 : 1.0;
      applyEffectiveVolume(260);
    },
    syncMute(enabled) {
      if (!enabled) {
        applyEffectiveVolume(200);
        return;
      }
      unlocked = true;
      if (desiredKey) {
        const d = decks[deckIdx];
        if (d.key === desiredKey) {
          d.el.play().then(() => applyEffectiveVolume(400)).catch(() => {});
        } else {
          playKey(desiredKey, {
            fadeMs: 400,
            playlist: activePlaylist,
            volume: baseVolume,
            keepIdx: true,
          });
        }
      }
    },
    getState() {
      const d = decks[deckIdx];
      return {
        unlocked,
        muted: isMuted(),
        currentKey,
        desiredKey,
        src: d.key ? TRACKS[d.key] : null,
        paused: d.el.paused,
        volume: Number(d.el.volume.toFixed(3)),
        duckFactor,
        playlist: activePlaylist ? activePlaylist.slice() : null,
      };
    },
    TRACKS,
  };
})();

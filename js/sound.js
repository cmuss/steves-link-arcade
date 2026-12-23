/* Tiny Web Audio synth for crisp retro-comic sound effects (zero external files) */
(function () {
  let ctx = null;
  let enabled = true;

  try {
    const saved = localStorage.getItem("steve_arcade_sound");
    if (saved === "0") enabled = false;
  } catch (_) {}

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, dur, type = "triangle", gainVal = 0.09, delay = 0) {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  window.SFX = {
    isEnabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      try {
        localStorage.setItem("steve_arcade_sound", enabled ? "1" : "0");
      } catch (_) {}
      if (enabled) this.coin();
      if (window.Music && window.Music.syncMute) window.Music.syncMute(enabled);
      return enabled;
    },
    unlock() {
      ensureCtx();
      if (window.Music && window.Music.unlock) window.Music.unlock();
    },
    jump() {
      tone(290, 620, 0.12, "triangle", 0.1);
    },
    coin() {
      tone(740, 990, 0.08, "sine", 0.08);
      tone(990, 1320, 0.12, "sine", 0.07, 0.055);
    },
    gold() {
      tone(660, 880, 0.09, "triangle", 0.09);
      tone(880, 1180, 0.09, "triangle", 0.09, 0.06);
      tone(1180, 1560, 0.15, "sine", 0.08, 0.12);
    },
    shield() {
      tone(420, 680, 0.14, "sine", 0.09);
      tone(680, 880, 0.16, "triangle", 0.07, 0.08);
    },
    pop() {
      tone(520, 260, 0.06, "triangle", 0.09);
    },
    oops() {
      tone(210, 110, 0.22, "sawtooth", 0.07);
    },
    hit() {
      tone(190, 75, 0.24, "sawtooth", 0.08);
      tone(140, 60, 0.28, "triangle", 0.08, 0.04);
    },
    over() {
      tone(340, 240, 0.14, "triangle", 0.09);
      tone(260, 175, 0.18, "triangle", 0.09, 0.12);
      tone(190, 95, 0.3, "sawtooth", 0.07, 0.26);
    },
    tap() {
      tone(440, 520, 0.045, "sine", 0.05);
    },
  };
})();

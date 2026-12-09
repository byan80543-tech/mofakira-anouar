/* Anwar UI bird-click feedback.
 * The short bird-like chirp is synthesized locally with the Web Audio API.
 * No remote audio file, third-party host, or uploaded data is used.
 */
(() => {
  "use strict";
  const STORAGE_KEY = "anwar-ui-bird-sound:v1";
  const CUE_LENGTH_MS = 520;
  const CLICK_GUARD_MS = 115;
  const defaults = { enabled: true, volume: 0.12 };

  function readPreferences() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaults };
      const parsed = JSON.parse(raw);
      return {
        enabled: parsed.enabled !== false,
        volume: Number.isFinite(parsed.volume) ? Math.min(0.35, Math.max(0, parsed.volume)) : defaults.volume
      };
    } catch {
      return { ...defaults };
    }
  }

  let preferences = readPreferences();
  let lastCueAt = 0;
  let stopTimer = 0;
  let mediaBusy = false;
  let cueToken = 0;
  let audioContext = null;
  let activeMaster = null;
  let activeToneNodes = [];

  function getAudioContext() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (typeof AudioContextConstructor !== "function") return null;
    try {
      if (!audioContext) audioContext = new AudioContextConstructor();
      return audioContext;
    } catch {
      return null;
    }
  }

  function stopCue() {
    cueToken += 1;
    window.clearTimeout(stopTimer);
    stopTimer = 0;

    const master = activeMaster;
    const nodes = activeToneNodes;
    activeMaster = null;
    activeToneNodes = [];
    if (!master || !audioContext) {
      for (const node of nodes) {
        try { node.disconnect(); } catch {}
      }
      return;
    }

    const now = audioContext.currentTime;
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, 0.008);
    } catch {}
    window.setTimeout(() => {
      for (const node of nodes) {
        try { node.stop(); } catch {}
        try { node.disconnect(); } catch {}
      }
      try { master.disconnect(); } catch {}
    }, 55);
  }

  function persistPreferences() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)); } catch {}
  }

  function isOtherMediaPlaying() {
    if (mediaBusy) return true;
    return [...document.querySelectorAll("audio, video")]
      .some(media => !media.paused && !media.ended);
  }

  function scheduleChirp(context, token) {
    if (token !== cueToken || !preferences.enabled || preferences.volume <= 0
      || isOtherMediaPlaying() || document.hidden) return;

    const startAt = context.currentTime + 0.015;
    const master = context.createGain();
    master.gain.setValueAtTime(Math.min(0.35, preferences.volume), startAt);
    master.connect(context.destination);
    activeMaster = master;

    const chirps = [
      { delay: 0, duration: 0.115, from: 2200, to: 3900, level: 0.34 },
      { delay: 0.145, duration: 0.095, from: 3050, to: 4550, level: 0.25 },
      { delay: 0.285, duration: 0.13, from: 2600, to: 4050, level: 0.31 }
    ];

    for (const chirp of chirps) {
      const start = startAt + chirp.delay;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(chirp.from, start);
      oscillator.frequency.exponentialRampToValueAtTime(chirp.to, start + chirp.duration);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(chirp.level, start + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + chirp.duration);
      oscillator.connect(envelope);
      envelope.connect(master);
      activeToneNodes.push(oscillator, envelope);
      oscillator.start(start);
      oscillator.stop(start + chirp.duration + 0.02);
    }

    stopTimer = window.setTimeout(() => {
      if (token === cueToken) stopCue();
    }, CUE_LENGTH_MS);
  }

  function playBirdCue() {
    if (!preferences.enabled || preferences.volume <= 0 || isOtherMediaPlaying()) return;
    const now = Date.now();
    if (now - lastCueAt < CLICK_GUARD_MS) return;
    lastCueAt = now;

    stopCue();
    const context = getAudioContext();
    if (!context) return;
    const token = cueToken;

    if (context.state === "suspended") {
      context.resume().then(() => scheduleChirp(context, token)).catch(() => {});
    } else {
      scheduleChirp(context, token);
    }
  }

  document.addEventListener("anwar:media-playing", event => {
    mediaBusy = event.detail?.playing === true;
    if (mediaBusy) stopCue();
  });
  document.addEventListener("play", event => {
    if (event.target !== null) stopCue();
  }, true);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopCue();
  });
  window.addEventListener("pagehide", stopCue);

  document.addEventListener("click", event => {
    if (event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const action = target?.closest('button:not(:disabled), a[href], summary, [role="button"]:not([aria-disabled="true"]), .chip, .b');
    if (!action) return;
    if (action.closest("[data-no-click-sound]")) return;
    if (action.matches("#rb, #lessonPlay, .meter-play, [data-media-action]")) return;
    if (action.getAttribute("aria-disabled") === "true" || action.hasAttribute("disabled")) return;
    if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
    playBirdCue();
  }, true);
})();

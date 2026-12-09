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

  function createControl() {
    const details = document.createElement("details");
    details.className = "anwar-sound-control";
    const summary = document.createElement("summary");
    summary.title = "إعدادات صوت النقرات";
    summary.setAttribute("aria-label", "إعدادات صوت النقرات");
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const bird = document.createElementNS("http://www.w3.org/2000/svg", "path");
    bird.setAttribute("d", "M3 15.2c2.2-3.7 5.1-5.8 8.2-5.8 1.4 0 2.4.5 3.1 1.4 1.1-.2 2.2-.9 3.1-2.1 1.2 2.5.5 4.7-1.5 5.8-1.4.8-3 .8-4.5.4-1.5 2.2-4.2 3.3-8.4 3.3 1.5-1 2.6-2 3.4-3.1-1.1-.2-2.3-.2-3.4.1Zm11.7-7.6 2.1-3.1 1.1 3.6-3.2-.5Z");
    bird.setAttribute("fill", "currentColor");
    icon.append(bird);
    summary.append(icon);

    const panel = document.createElement("div");
    panel.className = "anwar-sound-panel";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", "التحكم في صوت النقرات");

    const toggleLabel = document.createElement("label");
    toggleLabel.className = "anwar-sound-toggle";
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = preferences.enabled;
    const toggleText = document.createElement("span");
    toggleText.textContent = "صوت العصفور عند النقر";
    toggleLabel.append(toggle, toggleText);

    const volumeRow = document.createElement("label");
    volumeRow.className = "anwar-sound-volume";
    const volumeTitle = document.createElement("span");
    volumeTitle.textContent = "مستوى الصوت";
    const output = document.createElement("output");
    output.value = Math.round(preferences.volume * 100) + "%";
    output.textContent = output.value;
    const range = document.createElement("input");
    range.type = "range";
    range.min = "0";
    range.max = "0.35";
    range.step = "0.01";
    range.value = String(preferences.volume);
    range.setAttribute("aria-label", "مستوى صوت تغريد العصفور");
    volumeRow.append(volumeTitle, output, range);

    toggle.addEventListener("change", () => {
      preferences.enabled = toggle.checked;
      persistPreferences();
      if (!preferences.enabled) stopCue();
    });
    range.addEventListener("input", () => {
      preferences.volume = Math.min(0.35, Math.max(0, Number(range.value) || 0));
      output.value = Math.round(preferences.volume * 100) + "%";
      output.textContent = output.value;
      persistPreferences();
      if (preferences.volume === 0) stopCue();
    });
    panel.append(toggleLabel, volumeRow);
    details.append(summary, panel);
    return details;
  }

  function mountControl() {
    const control = createControl();
    const toolbar = document.querySelector(".tb");
    const radioButton = toolbar?.querySelector("#rb");
    const navActions = document.querySelector(".nav-actions");
    if (toolbar) {
      if (radioButton) radioButton.insertAdjacentElement("afterend", control);
      else toolbar.append(control);
    } else if (navActions) {
      navActions.append(control);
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
    if (action.closest(".anwar-sound-control, [data-no-click-sound]")) return;
    if (action.matches("#rb, #lessonPlay, .meter-play, [data-media-action]")) return;
    if (action.getAttribute("aria-disabled") === "true" || action.hasAttribute("disabled")) return;
    if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
    playBirdCue();
  }, true);

  mountControl();
})();

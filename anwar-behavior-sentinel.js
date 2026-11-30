/* ANWAR BEHAVIOR SENTINEL v0.1.0
 * Ephemeral, metadata-only correlation for repeated shield detections.
 * No note text, field values, identity, persistence, network, or blocking.
 */
(function installAnwarBehaviorSentinel(root) {
  'use strict';

  const VERSION = '0.1.0';
  if (root.AnwarBehaviorSentinel && root.AnwarBehaviorSentinel.version === VERSION) return;

  const BLOCKED_WINDOW_MS = 10_000;
  const REVIEW_WINDOW_MS = 15_000;
  const SIGNAL_COOLDOWN_MS = 60_000;
  const MAX_EVENTS = 128;
  const MAX_SIGNALS = 16;

  const history = [];
  const signals = [];
  const lastSignalAt = new Map();

  function cleanToken(value, maxLength) {
    if (typeof value !== 'string') return '';
    const token = value.trim();
    if (!token || token.length > maxLength || !/^[a-z0-9_-]+$/i.test(token)) return '';
    return token;
  }

  function prune(now) {
    const cutoff = now - REVIEW_WINDOW_MS;
    while (history.length && history[0].at < cutoff) history.shift();
    if (history.length > MAX_EVENTS) history.splice(0, history.length - MAX_EVENTS);
  }

  function emit(kind, entries, windowMs, now) {
    const last = lastSignalAt.get(kind) || 0;
    if (now - last < SIGNAL_COOLDOWN_MS) return;

    const ruleFamilies = new Set(entries.map(entry => entry.id)).size;
    const inputSources = new Set(entries.map(entry => entry.source)).size;
    const signal = Object.freeze({
      version: VERSION,
      kind,
      at: now,
      windowMs,
      attempts: entries.length,
      ruleFamilies,
      inputSources,
      mode: 'observe-only',
      capturedText: false
    });

    lastSignalAt.set(kind, now);
    signals.push(signal);
    if (signals.length > MAX_SIGNALS) signals.shift();

    if (typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
      root.dispatchEvent(new root.CustomEvent('anwar-behavior-signal', { detail: signal }));
    }
  }

  function evaluate(now) {
    const blocked = history.filter(entry => entry.status === 'blocked' && entry.at >= now - BLOCKED_WINDOW_MS);
    const blockedRules = new Set(blocked.map(entry => entry.id));
    const blockedSources = new Set(blocked.map(entry => entry.source));
    if (blocked.length >= 6 && blockedRules.size >= 4 && blockedSources.size >= 2) {
      emit('repeated-exploit-probing', blocked, BLOCKED_WINDOW_MS, now);
    }

    const review = history.filter(entry => entry.status === 'review' && entry.at >= now - REVIEW_WINDOW_MS);
    const reviewRules = new Set(review.map(entry => entry.id));
    const reviewSources = new Set(review.map(entry => entry.source));
    if (review.length >= 10 && reviewRules.size >= 5 && reviewSources.size >= 3) {
      emit('multi-surface-risk-probing', review, REVIEW_WINDOW_MS, now);
    }
  }

  function onDetection(event) {
    const detail = event && event.detail;
    if (!detail || typeof detail !== 'object') return;
    const status = detail.status;
    if (status !== 'blocked' && status !== 'review') return;

    const id = cleanToken(detail.id, 96);
    const source = cleanToken(detail.source, 32);
    if (!id || !source) return;

    const now = Date.now();
    if (!Number.isFinite(now)) return;
    prune(now);
    history.push({ at: now, status, id, source });
    if (history.length > MAX_EVENTS) history.shift();
    evaluate(now);
  }

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('anwar-shield-detection', onDetection, true);
  }

  root.AnwarBehaviorSentinel = Object.freeze({
    version: VERSION,
    getSignals: () => signals.map(signal => ({ ...signal })),
    getBufferedEventCount: () => { prune(Date.now()); return history.length; }
  });
})(globalThis);

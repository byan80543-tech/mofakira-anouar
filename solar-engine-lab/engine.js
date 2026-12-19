/*
 * ANOUAR SOLAR ENGINE — silent white-screen laboratory.
 * No geolocation, network calls, polling, intervals, or wake locks.
 * The page recalculates only on entry/resume lifecycle events.
 */
(function (root) {
  'use strict';

  if (root.__ANOUAR_SOLAR_LAB__) return;

  const FALLBACK = Object.freeze({
    country: 'Morocco',
    city: 'Meknes',
    method: '21',
    school: '0'
  });

  function readConfig() {
    const supplied = root.ANWAR_SOLAR_LAB_CONFIG;
    if (!supplied || typeof supplied !== 'object') return { ...FALLBACK };
    return {
      country: typeof supplied.country === 'string' ? supplied.country : FALLBACK.country,
      city: typeof supplied.city === 'string' ? supplied.city : FALLBACK.city,
      method: typeof supplied.method === 'string' ? supplied.method : FALLBACK.method,
      school: supplied.school === '1' ? '1' : '0'
    };
  }

  function dateInZone(date, timeZone) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const part = (type) => parts.find((item) => item.type === type)?.value || '';
    return part('day') + '-' + part('month') + '-' + part('year');
  }

  function calculateSnapshot() {
    const engine = root.AnwarLocalPrayerEngine;
    if (!engine || typeof root.PrayTime !== 'function') {
      throw new Error('Local prayer engine is unavailable');
    }
    const config = readConfig();
    const timeZone = engine.getTimezone(config.country, config.city);
    if (!timeZone) throw new Error('Unsupported local city');
    const now = new Date();
    const today = dateInZone(now, timeZone);
    const [day, month, year] = today.split('-').map(Number);
    const nextUtcDay = new Date(Date.UTC(year, month - 1, day + 1));
    const tomorrow = [
      String(nextUtcDay.getUTCDate()).padStart(2, '0'),
      String(nextUtcDay.getUTCMonth() + 1).padStart(2, '0'),
      String(nextUtcDay.getUTCFullYear())
    ].join('-');
    return Object.freeze({
      timeZone,
      city: config.city,
      today: engine.calculateDay({ ...config, dateText: today }),
      tomorrow: engine.calculateDay({ ...config, dateText: tomorrow }),
      calculatedAt: now.getTime()
    });
  }

  function refresh(reason) {
    try {
      const snapshot = calculateSnapshot();
      root.__ANOUAR_SOLAR_LAB__ = snapshot;
      if (typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        root.dispatchEvent(new CustomEvent('anouar-solar-cycle', {
          detail: { reason, calculatedAt: snapshot.calculatedAt }
        }));
      }
      return snapshot;
    } catch (error) {
      root.__ANOUAR_SOLAR_LAB_ERROR__ = String(error && error.message || error);
      return null;
    }
  }

  refresh('initial');
  root.addEventListener('pageshow', () => refresh('pageshow'));
  root.addEventListener('focus', () => refresh('focus'));
  if (root.document && typeof root.document.addEventListener === 'function') {
    root.document.addEventListener('visibilitychange', () => {
      if (root.document.visibilityState === 'visible') refresh('visible');
    });
  }

  // A read-only diagnostic surface for automated tests; no UI is rendered.
  root.AnouarSolarLab = Object.freeze({
    snapshot: () => root.__ANOUAR_SOLAR_LAB__ || null,
    refresh: () => refresh('manual-test')
  });
})(globalThis);

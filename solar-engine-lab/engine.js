/*
 * ANOUAR SOLAR ENGINE — silent white-screen laboratory.
 * No geolocation, network calls, polling, intervals, or wake locks.
 * The page recalculates only on entry/resume lifecycle events.
 */
(function (root) {
  'use strict';

  if (root.__ANOUAR_SOLAR_LAB_INITIALIZED__) return;
  root.__ANOUAR_SOLAR_LAB_INITIALIZED__ = true;

  const FALLBACK = Object.freeze({
    country: 'Morocco',
    city: 'Meknes',
    method: '21',
    school: '0'
  });
  const ALLOWED_METHODS = new Set([
    'auto', '1', '2', '3', '4', '5', '8', '9', '10',
    '12', '13', '17', '18', '19', '21', '23'
  ]);

  function takeWindowConfig() {
    const prefix = 'ANOUAR_SOLAR_LAB:';
    const raw = typeof root.name === 'string' ? root.name : '';
    root.__ANOUAR_SOLAR_LAB_HANDOFF_RECEIVED__ = raw.startsWith(prefix);
    if (!raw.startsWith(prefix)) return null;
    root.name = '';
    try {
      if (raw.length > 2048) throw new Error('oversized local configuration');
      const parsed = JSON.parse(decodeURIComponent(raw.slice(prefix.length)));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('invalid local configuration');
      }
      return parsed;
    } catch (_error) {
      throw new Error('تعذّرت قراءة إعدادات المختبر المحلية؛ أوقف الحساب حمايةً من إعداد غير موثوق');
    }
  }

  function readConfig() {
    const supplied = root.ANWAR_SOLAR_LAB_CONFIG || takeWindowConfig();
    if (!supplied) return { ...FALLBACK };
    if (typeof supplied !== 'object' || Array.isArray(supplied)) {
      throw new Error('صيغة إعدادات المختبر غير صالحة');
    }
    const country = typeof supplied.country === 'string' && supplied.country.trim()
      ? supplied.country.trim().slice(0, 80) : FALLBACK.country;
    const isMorocco = country === 'Morocco' || country === 'المغرب';
    const requestedCity = typeof supplied.city === 'string' ? supplied.city.trim() : '';
    const requestedMethod = typeof supplied.method === 'string' ? supplied.method.trim() : '';
    if (!requestedCity && !isMorocco) {
      throw new Error('اسم المدينة غير مكتمل؛ لن يخمّن المختبر مدينة أخرى');
    }
    if (!requestedMethod && !isMorocco) {
      throw new Error('طريقة الحساب غير محددة؛ لن يخمّن المختبر طريقة بلد آخر');
    }
    if (requestedMethod && !ALLOWED_METHODS.has(requestedMethod)) {
      throw new Error('طريقة الحساب غير مدعومة في المحرك المحلي؛ أوقف المختبر الحساب بدل استخدام طريقة بديلة');
    }
    return {
      country,
      city: requestedCity ? requestedCity.slice(0, 90) : FALLBACK.city,
      method: requestedMethod || FALLBACK.method,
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
    if (!timeZone) throw new Error('المدينة غير مدرجة في جدول الحساب المحلي');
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
      delete root.__ANOUAR_SOLAR_LAB_ERROR__;
      if (typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        root.dispatchEvent(new root.CustomEvent('anouar-solar-cycle', {
          detail: { reason, calculatedAt: snapshot.calculatedAt }
        }));
      }
      return snapshot;
    } catch (error) {
      root.__ANOUAR_SOLAR_LAB__ = null;
      root.__ANOUAR_SOLAR_LAB_ERROR__ = String(error && error.message || error);
      return null;
    }
  }

  const embedded = root.parent !== root;
  if (!embedded) refresh('initial');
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

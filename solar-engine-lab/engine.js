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
  const COUNTRY_METHODS = Object.freeze({
    'Morocco': '21', 'Algeria': '19', 'Tunisia': '18', 'Egypt': '5',
    'Saudi Arabia': '4', 'Oman': '8', 'United Arab Emirates': '8',
    'Qatar': '10', 'Bahrain': '8', 'Kuwait': '9', 'Jordan': '23',
    'Turkey': '13', 'France': '12', 'United States': '2', 'Canada': '2',
    'Pakistan': '1', 'Malaysia': '17'
  });
  const COUNTRY_DEFAULT_CITIES = Object.freeze({
    'Morocco': 'Meknes', 'Algeria': 'Algiers', 'Tunisia': 'Tunis',
    'Libya': 'Tripoli', 'Egypt': 'Cairo', 'Sudan': 'Khartoum',
    'Mauritania': 'Nouakchott', 'Somalia': 'Mogadishu', 'Djibouti': 'Djibouti',
    'Comoros': 'Moroni', 'Saudi Arabia': 'Riyadh', 'Yemen': 'Sanaa',
    'Oman': 'Muscat', 'United Arab Emirates': 'Abu Dhabi', 'Qatar': 'Doha',
    'Bahrain': 'Manama', 'Kuwait': 'Kuwait City', 'Iraq': 'Baghdad',
    'Syria': 'Damascus', 'Lebanon': 'Beirut', 'Jordan': 'Amman',
    'Palestine': 'Gaza', 'Turkey': 'Ankara', 'France': 'Paris',
    'Germany': 'Berlin', 'United Kingdom': 'London',
    'United States': 'Washington', 'Canada': 'Ottawa',
    'Pakistan': 'Islamabad', 'India': 'New Delhi',
    'Malaysia': 'Kuala Lumpur', 'Indonesia': 'Jakarta'
  });
  const COUNTRY_ALIASES = Object.freeze({
    'المغرب': 'Morocco', 'الجزائر': 'Algeria', 'تونس': 'Tunisia',
    'مصر': 'Egypt', 'السعودية': 'Saudi Arabia', 'عمان': 'Oman',
    'الإمارات': 'United Arab Emirates', 'قطر': 'Qatar',
    'البحرين': 'Bahrain', 'الكويت': 'Kuwait', 'الأردن': 'Jordan',
    'تركيا': 'Turkey', 'فرنسا': 'France', 'الولايات المتحدة': 'United States',
    'كندا': 'Canada', 'باكستان': 'Pakistan', 'ماليزيا': 'Malaysia'
  });
  const ALLOWED_METHODS = new Set([
    'auto', '1', '2', '3', '4', '5', '8', '9', '10',
    '12', '13', '17', '18', '19', '21', '23'
  ]);

  function readConfig() {
    const supplied = root.ANWAR_SOLAR_LAB_CONFIG;
    if (!supplied || typeof supplied !== 'object') return { ...FALLBACK };
    const country = typeof supplied.country === 'string' && supplied.country.trim()
      ? supplied.country.trim().slice(0, 80) : FALLBACK.country;
    const canonicalCountry = COUNTRY_ALIASES[country] || country;
    const requestedMethod = typeof supplied.method === 'string' ? supplied.method.trim() : '';
    return {
      country,
      city: typeof supplied.city === 'string' && supplied.city.trim()
        ? supplied.city.trim().slice(0, 90)
        : (COUNTRY_DEFAULT_CITIES[canonicalCountry] || FALLBACK.city),
      method: ALLOWED_METHODS.has(requestedMethod)
        ? requestedMethod : (COUNTRY_METHODS[canonicalCountry] || 'auto'),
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

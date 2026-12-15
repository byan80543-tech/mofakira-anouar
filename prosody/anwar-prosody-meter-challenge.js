import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js?v=20261215-basit-default-cadence-1";
import { PROSODY_METER_FOOT_TEMPLATES, getProsodyMeterFootTemplate } from "./anwar-prosody-foot-vocalization.js?v=20261215-basit-default-cadence-1";

/*
 * Blind meter-identification challenges.
 * The question shows one unsegmented scansion string; foot patterns remain
 * internal data and are never rendered in the answer bank.
 */
const BASE_METERS = Object.freeze(METER_CATALOG.filter(item => !item.key.includes("-")));
const BASE_METER_BY_KEY = new Map(BASE_METERS.map(item => [item.key, item]));
const ORIGINAL_KEYS = Object.freeze(BASE_METERS.map(item => item.key));

if (ORIGINAL_KEYS.length !== 16 || new Set(ORIGINAL_KEYS).size !== 16) {
  throw new Error("The identification game requires the sixteen original meters.");
}

const symbols = pattern => {
  if (typeof pattern !== "string" || !/^[01]+$/u.test(pattern)) {
    throw new Error("Invalid binary scansion pattern in the meter catalog.");
  }
  return Array.from(pattern, bit => bit === "1" ? "/" : "0");
};

const makeFeet = meter => {
  const template = getProsodyMeterFootTemplate(meter.key);
  if (!template) throw new Error("Missing canonical vocalized feet for " + meter.key);
  return Object.freeze(template.feet.map(foot => Object.freeze({
    key: foot.variantKey || foot.key,
    name: foot.name,
    pattern: Object.freeze(symbols(foot.pattern))
  })));
};

const challenges = METER_CATALOG.map(meter => {
  const meterKey = ORIGINAL_KEYS.find(key => meter.key === key || meter.key.startsWith(key + "-"));
  const base = BASE_METER_BY_KEY.get(meterKey);
  if (!base) throw new Error("An identification form has no original meter: " + meter.key);
  const feet = makeFeet(meter);
  return Object.freeze({
    id: meter.key,
    meterKey,
    meterName: base.name,
    form: meter.form || "الصورة الأصلية",
    feet,
    pattern: Object.freeze(feet.flatMap(foot => foot.pattern))
  });
});
export const PROSODY_METER_IDENTIFY_METERS = BASE_METERS;
export const PROSODY_METER_IDENTIFY_CHALLENGES = Object.freeze(challenges);

const footBank = Object.entries(FOOT_CATALOG).map(([key, foot]) =>
  Object.freeze({ key, name: foot.name })
);
const ruleVariants = new Map();
for (const template of PROSODY_METER_FOOT_TEMPLATES) {
  for (const foot of template.feet) {
    if (foot.variantKey) {
      ruleVariants.set(foot.variantKey, Object.freeze({
        key: foot.variantKey,
        name: foot.name
      }));
    }
  }
}
footBank.push(...ruleVariants.values());
export const PROSODY_METER_IDENTIFY_FOOT_BANK = Object.freeze(footBank);

export function createProsodyMeterChallengeDeck(random = Math.random, previousId = null) {
  const deck = PROSODY_METER_IDENTIFY_CHALLENGES.map(item => item.id);
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [deck[index], deck[target]] = [deck[target], deck[index]];
  }
  if (deck.length > 1 && previousId && deck[0] === previousId) {
    const target = 1 + Math.floor(random() * (deck.length - 1));
    [deck[0], deck[target]] = [deck[target], deck[0]];
  }
  return deck;
}

export function createProsodyMeterFootBank(random = Math.random) {
  const bank = PROSODY_METER_IDENTIFY_FOOT_BANK.slice();
  for (let index = bank.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [bank[index], bank[target]] = [bank[target], bank[index]];
  }
  return bank;
}

export function getProsodyMeterIdentifyChallenge(id) {
  return PROSODY_METER_IDENTIFY_CHALLENGES.find(item => item.id === id)
    || PROSODY_METER_IDENTIFY_CHALLENGES[0];
}

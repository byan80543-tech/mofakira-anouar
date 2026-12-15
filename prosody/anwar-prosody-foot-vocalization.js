/**
 * Canonical vocalization of the prosodic feet used by the sixteen meter families.
 *
 * This is an internal phonetic reference only. It never rewrites the poet's text.
 * Split feet preserve their traditional internal boundary explicitly.
 */
import { METER_CATALOG, METER_CADENCE_MATRIX } from "./meters/index.js";

export const PROSODY_FOOT_VOCALIZATIONS = Object.freeze({
  faulun: Object.freeze({"key":"faulun","name":"فعولن","vocalized":"فَعُولُنْ","pattern":"11010","segmentation":null,"endingUnit":"sabab_khafif"}),
  failun: Object.freeze({"key":"failun","name":"فاعلن","vocalized":"فَاعِلُنْ","pattern":"10110","segmentation":null,"endingUnit":"watad_majmu"}),
  mafailun: Object.freeze({"key":"mafailun","name":"مفاعيلن","vocalized":"مَفَاعِيلُنْ","pattern":"1101010","segmentation":null,"endingUnit":"sabab_khafif"}),
  mustafilun: Object.freeze({"key":"mustafilun","name":"مستفعلن","vocalized":"مُسْتَفْعِلُنْ","pattern":"1010110","segmentation":null,"endingUnit":"watad_majmu"}),
  mutafailun: Object.freeze({"key":"mutafailun","name":"متفاعلن","vocalized":"مُتَفَاعِلُنْ","pattern":"1110110","segmentation":null,"endingUnit":"watad_majmu"}),
  mafaalatun: Object.freeze({"key":"mafaalatun","name":"مفاعلتن","vocalized":"مُفَاعَلَتُنْ","pattern":"1101110","segmentation":null,"endingUnit":"sabab_khafif"}),
  mafoolatu: Object.freeze({"key":"mafoolatu","name":"مفعولاتُ","vocalized":"مَفْعُولَاتُ","pattern":"1010101","segmentation":null,"endingUnit":"watad_mafruq"}),
  failatun: Object.freeze({"key":"failatun","name":"فاعلاتن","vocalized":"فَاعِلَاتُنْ","pattern":"1011010","segmentation":null,"endingUnit":"sabab_khafif"}),
  mustafeilun: Object.freeze({"key":"mustafeilun","name":"مستفعِ لن","vocalized":"مُسْتَفْعِ لُنْ","pattern":"1010110","segmentation":"مُسْتَفْعِ | لُنْ","endingUnit":"sabab_khafif"}),
  failatun_mafruq: Object.freeze({"key":"failatun_mafruq","name":"فاعِ لاتن","vocalized":"فَاعِ لَاتُنْ","pattern":"1011010","segmentation":"فَاعِ | لَاتُنْ","endingUnit":"sabab_khafif"})
});

export function getProsodyFootVocalization(footKey) {
  return PROSODY_FOOT_VOCALIZATIONS[footKey] ?? null;
}

const PROSODY_FOOT_RULE_VARIANTS = Object.freeze({
  "failun|الخبن": Object.freeze({
    variantKey: "failun-khabn",
    rule: "الخبن",
    name: "فَعِلُنْ",
    vocalized: "فَعِلُنْ",
    pattern: "1110",
    segmentation: null,
    endingUnit: "sabab_khafif"
  })
});

function normalizeCadenceOutput(value) {
  return Array.from(String(value || "").normalize("NFC"))
    .filter(character => !/\p{M}/u.test(character) && !/\s/u.test(character))
    .join("");
}

/*
 * A meter may declare a source-attested default final-foot rule in its own
 * catalog entry. Apply it only when the same named cadence is present in both
 * the arud and darb rows of that meter's cadence matrix. The UI must never
 * infer a final form from a meter name or a bare foot-array index.
 */
export function splitProsodyFootLetters(vocalized) {
  const letters = [];
  for (const character of Array.from(String(vocalized || "").normalize("NFC"))) {
    if (/\\p{M}/u.test(character)) {
      if (!letters.length) throw new Error("ضبط التفعيلة يبدأ بعلامة غير متصلة بحرف.");
      letters[letters.length - 1] += character;
    } else if (!/\\s/u.test(character)) {
      letters.push(character);
    }
  }
  return Object.freeze(letters);
}

function resolveMeterFeet(meter) {
  const feet = meter.feet.map(footKey => {
    const foot = getProsodyFootVocalization(footKey);
    if (!foot) {
      throw new Error(`Missing canonical vocalization for ${footKey} in ${meter.key}`);
    }
    return Object.freeze({ ...foot, letters: splitProsodyFootLetters(foot.vocalized) });
  });

  if (!meter.defaultFinalRule) return Object.freeze(feet);

  const finalBaseFoot = feet.at(-1);
  const variant = PROSODY_FOOT_RULE_VARIANTS[finalBaseFoot.key + "|" + meter.defaultFinalRule];
  if (!variant) {
    throw new Error("Missing default final-foot variant: " + meter.key + " / " + meter.defaultFinalRule);
  }

  const formName = meter.form ?? "تام";
  const cadenceForm = METER_CADENCE_MATRIX[meter.key]?.forms?.find(item => item.form === formName);
  const expectedOutput = normalizeCadenceOutput(variant.name);
  const hasMatchingCadence = location => cadenceForm?.[location]?.some(item =>
    item.rule === meter.defaultFinalRule
    && normalizeCadenceOutput(item.output) === expectedOutput
  );

  if (!hasMatchingCadence("arud") || !hasMatchingCadence("darb")) {
    throw new Error(
      "The default final-foot rule is not paired in the cadence matrix: " + meter.key
    );
  }

  feet[feet.length - 1] = Object.freeze({
    ...finalBaseFoot,
    name: variant.name,
    vocalized: variant.vocalized,
    letters: splitProsodyFootLetters(variant.vocalized),
    pattern: variant.pattern,
    segmentation: variant.segmentation,
    endingUnit: variant.endingUnit,
    rule: variant.rule,
    variantKey: variant.variantKey
  });
  return Object.freeze(feet);
}

export const PROSODY_METER_FOOT_TEMPLATES = Object.freeze(METER_CATALOG.map(meter => {
  const feet = resolveMeterFeet(meter);
  return Object.freeze({
    key: meter.key,
    name: meter.name,
    form: meter.form ?? "تام",
    feet,
    vocalizedPattern: feet.map(foot => foot.vocalized).join("  ")
  });
}));

export function getProsodyMeterFootTemplate(meterKey) {
  return PROSODY_METER_FOOT_TEMPLATES.find(template => template.key === meterKey) ?? null;
}

import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";
import { getProsodyMeterFootTemplate } from "./anwar-prosody-foot-vocalization.js?v=20261215-basit-default-cadence-1";
import { createProsodySymbolRow } from "./anwar-prosody-symbols.js?v=20261212-official-symbol-cells-manual-scale";
import { METER_CADENCE_MATRIX } from "./meters/index.js";

export const JIGSAW_STORAGE_KEY = "anwar-prosody-jigsaw-v2";

export function formatJigsawPatternForArabic(pattern) {
  // The shared symbol row supplies RTL layout; do not reverse the sound sequence.
  return String(pattern ?? "");
}

export function stepJigsawSymbolScale(current = 1, direction = 0) {
  const scale = Number(current);
  const base = Number.isFinite(scale) ? scale : 1;
  const step = Math.sign(Number(direction) || 0) * 0.1;
  return Number(Math.max(0.6, Math.min(1, base + step)).toFixed(1));
}
export const JIGSAW_LEVEL_KEYS = Object.freeze([
  "kamil", "tawil", "basit", "rajaz", "ramal", "wafir",
  "hazaj", "madid", "saree", "munsarih", "khafif",
  "mudari", "muqtadib", "mujtath", "mutaqarib", "mutadarik"
]);
export const JIGSAW_RANKS = Object.freeze([
  Object.freeze({ name: "طالب مجتهد", minScore: 0 }),
  Object.freeze({ name: "متقن التقطيع", minScore: 300 }),
  Object.freeze({ name: "فارس البحور", minScore: 700 }),
  Object.freeze({ name: "خبير البحور", minScore: 1200 }),
  Object.freeze({ name: "ملك العروض", minScore: 1850 })
]);
const LEVEL_TIERS = Object.freeze([
  "التمييز", "التمييز", "التمييز", "التمييز", "التمرس", "التمرس",
  "الأساسيات", "الأساسيات", "التمرس", "التمرس", "التمرس",
  "الأساسيات", "التمرس", "الأساسيات", "الإتقان", "الإتقان"
]);

// تختار الأحجية صورة تدريب موثقة لكل نهاية، وتستخرج اسمها ونمطها من
// مصفوفة العروض الخاصة بالبحر. لا تُخزّن اللعبة أنماطًا عروضية مستقلة عن المحرك.
const JIGSAW_ENDING_RULES = Object.freeze({
  tawil: Object.freeze({ arud: "القبض", darb: "القبض" }),
  basit: Object.freeze({ arud: "الخبن", darb: "الخبن" }),
  ramal: Object.freeze({ arud: "الحذف", darb: "الحذف" }),
  saree: Object.freeze({ arud: "الطي والكسف", darb: "الطي والكسف" }),
  munsarih: Object.freeze({ arud: "الطي", darb: "الطي" }),
  muqtadib: Object.freeze({ arud: "الطي", darb: "الطي" })
});
const JIGSAW_SOURCE_FORM_LABELS = Object.freeze({ madid: "مجزوء" });

const JIGSAW_FORM_LABELS = Object.freeze({
  tawil: "تام", kamil: "تام", basit: "تام", rajaz: "تام",
  ramal: "تام", wafir: "تام", hazaj: "مجزوء", madid: "ثلاثي",
  saree: "تام", munsarih: "تام", khafif: "تام",
  mudari: "مجزوء", muqtadib: "مجزوء", mujtath: "مجزوء",
  mutaqarib: "تام", mutadarik: "تام"
});

function normalizeFootName(value) {
  return String(value || "").normalize("NFC")
    .replace(/[\u0640\s]/gu, "")
    .replace(/\p{M}/gu, "");
}

function removePatternBit(pattern, index) {
  if (index < 0 || index >= pattern.length) return null;
  return pattern.slice(0, index) + pattern.slice(index + 1);
}

// هذه التحويلات لا تمنح ترخيصًا جديدًا؛ إنما تحوّل قاعدة موجودة أصلًا
// في مصفوفة البحر إلى رموزها. لا تقبل الدالة أي قاعدة غير معروفة.
function deriveJigsawEndingPattern(base, rule) {
  if (rule === "القبض" && base[4] === "0") return removePatternBit(base, 4);
  if (rule === "الخبن" && base[1] === "0") return removePatternBit(base, 1);
  if (rule === "الحذف" && base.length >= 3) return base.slice(0, -2);
  if (rule === "الطي" && base[3] === "0") return removePatternBit(base, 3);
  if (rule === "الطي والكسف" && base[3] === "0") {
    const tayy = removePatternBit(base, 3);
    return tayy?.endsWith("1") ? tayy.slice(0, -1) : null;
  }
  return null;
}

function getJigsawSourceForms(meter) {
  const source = METER_CADENCE_MATRIX[meter.key];
  if (!source || !Array.isArray(source.evidenceIds) || source.evidenceIds.length === 0) {
    throw new Error("لا توجد إحالة علمية موثقة لبحر الأحجية: " + meter.key);
  }
  const formName = JIGSAW_SOURCE_FORM_LABELS[meter.key]
    || meter.form || JIGSAW_FORM_LABELS[meter.key] || "تام";
  const forms = (source.forms || []).filter(item => item.form === formName);
  if (!forms.length) {
    throw new Error("لا تطابق صورة المستوى مصفوفة العروض الموثقة: " + meter.key + " / " + formName);
  }
  return { source, forms };
}

function formatJigsawCadenceName(meterKey, output) {
  if (meterKey === "munsarih" && normalizeFootName(output) === normalizeFootName("مستعلن")) return "مُسْتَعْلُنْ";
  if (meterKey === "muqtadib" && normalizeFootName(output) === normalizeFootName("مفتعلن")) return "مُفْتَعِلُنْ";
  return output;
}

function resolveJigsawEnding(meter, baseFoot, side) {
  const { source, forms } = getJigsawSourceForms(meter);
  const cadenceEntries = forms.flatMap(item => item[side] || []);
  const preferredRule = JIGSAW_ENDING_RULES[meter.key]?.[side];
  const cadence = preferredRule
    ? cadenceEntries.find(item => item.rule === preferredRule)
    : cadenceEntries.find(item => normalizeFootName(item.output) === normalizeFootName(baseFoot.name));
  if (!cadence) {
    throw new Error("لا توجد نهاية مرخصة للشطر في مصفوفة البحر: " + meter.key + " / " + side);
  }

  const sharedFinalFoot = getProsodyMeterFootTemplate(meter.key)?.feet.at(-1);
  const useDeclaredDefault = Boolean(
    meter.defaultFinalRule
    && cadence.rule === meter.defaultFinalRule
    && sharedFinalFoot?.rule === cadence.rule
    && normalizeFootName(sharedFinalFoot.name) === normalizeFootName(cadence.output)
  );
  const pattern = useDeclaredDefault
    ? sharedFinalFoot.pattern
    : preferredRule
      ? deriveJigsawEndingPattern(baseFoot.pattern, cadence.rule)
      : baseFoot.pattern;
  const name = useDeclaredDefault
    ? sharedFinalFoot.name
    : preferredRule
      ? formatJigsawCadenceName(meter.key, cadence.output)
      : baseFoot.name;
  if (!name || !/^[01]+$/u.test(pattern || "")
      || normalizeFootName(name) !== normalizeFootName(cadence.output)) {
    throw new Error("تعذر اشتقاق نهاية عروضية صحيحة من مصدر البحر: " + meter.key + " / " + side);
  }

  return Object.freeze({
    name,
    pattern,
    variantKey: useDeclaredDefault ? sharedFinalFoot.variantKey || null : null,
    cadenceRule: cadence.rule || "سالمة",
    sourceStatus: cadence.status || source.sourceStatus || "source-attested",
    sourceEvidenceIds: Object.freeze([...source.evidenceIds])
  });
}

function assertJigsawLevelSource(level, meter) {
  const { source } = getJigsawSourceForms(meter);
  const sides = [
    ["arud", level.sadrFeet],
    ["darb", level.ajuzFeet]
  ];

  for (const [side, feet] of sides) {
    if (!Array.isArray(feet) || feet.length !== meter.feet.length) {
      throw new Error("عدد تفعيلات " + side + " لا يطابق بناء البحر " + meter.key + ".");
    }

    for (let index = 0; index < meter.feet.length; index += 1) {
      const foot = feet[index];
      const expectedKey = meter.feet[index];
      const baseFoot = FOOT_CATALOG[expectedKey];
      if (!baseFoot || foot.footKey !== expectedKey || foot.position !== index + 1) {
        throw new Error("تسلسل التفعيلات أو موضعها غير مطابق لبحر " + meter.key + " (" + side + ").");
      }

      let expectedName = baseFoot.name;
      let expectedPattern = baseFoot.pattern;
      let expectedRule = "سالمة";
      let expectedVariantKey = null;

      if (index === meter.feet.length - 1) {
        const expectedEnding = resolveJigsawEnding(meter, baseFoot, side);
        expectedRule = expectedEnding.cadenceRule;
        expectedName = expectedEnding.name;
        expectedPattern = expectedEnding.pattern;
        expectedVariantKey = expectedEnding.variantKey || null;
      }

      if (normalizeFootName(foot.name) !== normalizeFootName(expectedName)
          || foot.pattern !== expectedPattern
          || foot.cadenceRule !== expectedRule
          || (index === meter.feet.length - 1 && (foot.variantKey || null) !== expectedVariantKey)
          || !/^[01]+$/u.test(foot.pattern || "")) {
        throw new Error("فشل فحص اسم التفعيلة أو تقطيعها أو قاعدتها في بحر " + meter.key + " (" + side + "، الموضع " + (index + 1) + ").");
      }

      if (foot.sourceEvidenceIds?.join("|") !== source.evidenceIds.join("|")) {
        throw new Error("انقطعت إحالة المصدر عن تفعيلة بحر " + meter.key + ".");
      }
    }
  }

  if (!Array.isArray(level.feet) || level.feet.length !== level.sadrFeet.length
      || level.feet.some((foot, index) => {
        const expected = level.sadrFeet[index];
        return !expected || foot.footKey !== expected.footKey
          || foot.name !== expected.name || foot.pattern !== expected.pattern;
      })) {
    throw new Error("نسخة التفعيلات العامة لا تطابق قالب الصدر في بحر " + meter.key + ".");
  }

  if (level.sourceEvidenceIds?.join("|") !== source.evidenceIds.join("|")) {
    throw new Error("انقطعت إحالة المصدر عن مستوى بحر " + meter.key + ".");
  }
  return true;
}

export function auditJigsawLevels(levels = buildJigsawLevels()) {
  const byKey = new Map(METER_CATALOG.map(meter => [meter.key, meter]));
  const issues = [];
  for (const level of levels) {
    const meter = byKey.get(level.key);
    try {
      if (!meter) throw new Error("البحر غير موجود في السجل الرسمي.");
      assertJigsawLevelSource(level, meter);
    } catch (error) {
      issues.push(Object.freeze({ key: level.key, message: error.message }));
    }
  }
  return Object.freeze(issues);
}

function getFootVariantKey(foot) {
  return [foot?.footKey || "", foot?.name || "", foot?.pattern || ""].join("|");
}

export function buildJigsawLevels() {
  const byKey = new Map(METER_CATALOG.map(meter => [meter.key, meter]));
  return JIGSAW_LEVEL_KEYS.map((key, index) => {
    const meter = byKey.get(key);
    if (!meter) throw new Error("بيانات بحر المستوى غير موجودة: " + key);
    const { source } = getJigsawSourceForms(meter);
    const feet = meter.feet.map((footKey, position) => {
      const foot = FOOT_CATALOG[footKey];
      if (!foot?.name || !/^[01]+$/u.test(foot.pattern || "")) {
        throw new Error("بيانات التفعيلة غير مكتملة: " + footKey);
      }
      return Object.freeze({
        footKey, name: foot.name, pattern: foot.pattern,
        position: position + 1, cadenceRule: "سالمة",
        sourceEvidenceIds: Object.freeze([...source.evidenceIds])
      });
    });
    const sadrFeet = [...feet];
    const ajuzFeet = [...feet];
    const lastFoot = feet.at(-1);
    sadrFeet[sadrFeet.length - 1] = Object.freeze({
      ...lastFoot, ...resolveJigsawEnding(meter, lastFoot, "arud")
    });
    ajuzFeet[ajuzFeet.length - 1] = Object.freeze({
      ...lastFoot, ...resolveJigsawEnding(meter, lastFoot, "darb")
    });
    const frozenSadr = Object.freeze(sadrFeet);
    const frozenAjuz = Object.freeze(ajuzFeet);
    const level = Object.freeze({
      key, level: index + 1, name: meter.name,
      form: meter.form || JIGSAW_FORM_LABELS[key] || "الصورة الأساسية",
      tier: LEVEL_TIERS[index],
      feet: frozenSadr,
      sadrFeet: frozenSadr,
      ajuzFeet: frozenAjuz,
      pieceCount: frozenSadr.length + frozenAjuz.length,
      sourceEvidenceIds: Object.freeze([...source.evidenceIds])
    });
    assertJigsawLevelSource(level, meter);
    return level;
  });
}

export function calculateJigsawRank(score = 0) {
  const points = Number.isFinite(Number(score)) ? Math.max(0, Number(score)) : 0;
  return JIGSAW_RANKS.reduce((rank, item) => points >= item.minScore ? item : rank, JIGSAW_RANKS[0]);
}

function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const raw = Number(random());
    const value = Number.isFinite(raw) ? Math.min(.999999, Math.max(0, raw)) : .5;
    const j = Math.floor(value * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function splitJigsawLetters(value) {
  const units = [];
  for (const character of String(value ?? "").normalize("NFD")) {
    if (/\p{M}/u.test(character) && units.length) {
      units[units.length - 1] += character;
    } else {
      units.push(character);
    }
  }
  return units.map(unit => unit.normalize("NFC")).filter(Boolean);
}

export function createJigsawPuzzle(level, footCatalog = FOOT_CATALOG, random = Math.random) {
  const sadrFeet = level?.sadrFeet || level?.feet;
  const ajuzFeet = level?.ajuzFeet || level?.feet;
  if (!sadrFeet?.length || !ajuzFeet?.length) throw new Error("لا يمكن إنشاء أحجية دون تفعيلات.");
  const expected = [...sadrFeet, ...ajuzFeet];
  const declaredDefaultFinal = getProsodyMeterFootTemplate(level.key)?.feet.at(-1);
  if (declaredDefaultFinal?.variantKey && declaredDefaultFinal.rule) {
    for (const [side, feet] of [["الصدر", sadrFeet], ["العجز", ajuzFeet]]) {
      const ending = feet.at(-1);
      if (normalizeFootName(ending?.name) !== normalizeFootName(declaredDefaultFinal.name)
          || ending?.pattern !== declaredDefaultFinal.pattern
          || ending?.cadenceRule !== declaredDefaultFinal.rule
          || ending?.variantKey !== declaredDefaultFinal.variantKey) {
        throw new Error("النهاية الافتراضية في " + side + " لا تطابق قالب البحر وقاعدته الموثقة.");
      }
    }
  }

  const sequence = expected.flatMap((foot, index) => [
    ...splitJigsawLetters(foot.name).map((value, partIndex) =>
      Object.freeze({ index, kind: "letter", partIndex, value })),
    ...Array.from(foot.pattern).map((rawValue, partIndex) =>
      Object.freeze({ index, kind: "symbol", partIndex, value: rawValue === "1" ? "/" : "0", rawValue }))
  ]);

  const inventory = new Map();
  let nextId = 0;
  function addInventoryToken(kind, value, rawValue, isDistractor) {
    const key = kind + "\u0000" + value;
    const existing = inventory.get(key);
    if (existing) {
      if (!isDistractor && existing.isDistractor) {
        existing.isDistractor = false;
        existing.count = 1;
      } else if (existing.isDistractor === isDistractor) {
        existing.count += 1;
      }
      return;
    }
    inventory.set(key, {
      id: level.key + "-bank-token-" + nextId++,
      kind, value, rawValue: rawValue ?? null,
      count: 1, isDistractor
    });
  }

  for (const step of sequence) {
    addInventoryToken(step.kind, step.value, step.rawValue, false);
  }

  const used = new Set(expected.map(foot => foot.footKey));
  const expectedVariants = new Set(expected.map(getFootVariantKey));
  const options = shuffle(Object.entries(footCatalog).filter(([key, foot]) => {
    if (used.has(key) || !foot?.name || !/^[01]+$/u.test(foot.pattern || "")) return false;
    return !expectedVariants.has(getFootVariantKey({ footKey: key, name: foot.name, pattern: foot.pattern }));
  }), random);
  if (options.length < 2) throw new Error("يلزم تفعيلتان مشتتتان على الأقل لبناء الأحجية.");
  const distractors = options.slice(0, 2).map(([footKey, foot]) => ({ footKey, ...foot }));
  for (const foot of distractors) {
    for (const letter of splitJigsawLetters(foot.name)) {
      addInventoryToken("letter", letter, null, true);
    }
    for (const rawValue of Array.from(foot.pattern)) {
      addInventoryToken("symbol", rawValue === "1" ? "/" : "0", rawValue, true);
    }
  }

  const tokens = [...inventory.values()];
  const pieces = Object.fromEntries(tokens.map(token => [token.id, token]));
  return {
    pieces,
    cells: expected.map(() => ({ letters: [], symbols: [] })),
    tray: shuffle(tokens, random).map(token => token.id),
    sequence,
    nextStep: 0,
    attempts: 0,
    solved: false,
    wrongTokenId: null
  };
}

function createElement(tag, className = "", text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function readProgress() {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(JIGSAW_STORAGE_KEY) || "null");
    const valid = new Set(JIGSAW_LEVEL_KEYS);
    const completed = [...new Set((Array.isArray(raw?.completed) ? raw.completed : []).filter(key => valid.has(key)))];
    const modes = {};
    for (const key of valid) modes[key] = raw?.modes?.[key] === "binary" ? "binary" : "feet";
    const score = Number.isFinite(raw?.score) ? Math.min(2000, Math.max(0, raw.score)) : 0;
    return { completed, modes, score };
  } catch {
    return { completed: [], modes: {}, score: 0 };
  }
}

function saveProgress(progress) {
  try {
    if (!globalThis.localStorage) return false;
    globalThis.localStorage.setItem(JIGSAW_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function mountProsodyJigsaw(root = document.querySelector("#prosody-jigsaw")) {
  if (!root || root.dataset.mounted === "true") return Boolean(root);
  const ids = [
    "jigsaw-levels", "jigsaw-score", "jigsaw-rank", "jigsaw-completed",
    "jigsaw-progress-fill", "jigsaw-progress-text", "jigsaw-rank-note",
    "jigsaw-toggle-levels"
  ];
  const nodes = Object.fromEntries(ids.map(id => [id, root.querySelector("#" + id)]));
  if (Object.values(nodes).some(node => !node)) return false;

  const levels = buildJigsawLevels();
  const progress = readProgress();
  const themes = ["parchment", "desert", "sea", "oasis", "sunset", "royal"];
  const states = new Map(levels.map(level => [level.key, {
    puzzle: createJigsawPuzzle(level),
    feedback: "",
    tone: "neutral",
    symbolScale: 1
  }]));
  root.dataset.mounted = "true";

  function updateStats() {
    const count = progress.completed.length;
    nodes["jigsaw-score"].textContent = progress.score.toLocaleString("ar");
    nodes["jigsaw-rank"].textContent = calculateJigsawRank(progress.score).name;
    nodes["jigsaw-completed"].textContent = count + " / 16";
    nodes["jigsaw-progress-fill"].style.width = (count / 16 * 100) + "%";
    nodes["jigsaw-progress-text"].textContent = "أكملت " + count + " من 16 لوحة";
    const next = JIGSAW_RANKS.find(item => item.minScore > progress.score);
    nodes["jigsaw-rank-note"].textContent = next
      ? "تبقّى " + (next.minScore - progress.score) + " نقطة للرتبة التالية."
      : "بلغت رتبة ملك العروض. أعد التدريب لصقل دقتك.";
  }

  function setFeedback(key, message, tone = "neutral") {
    const state = states.get(key);
    if (state) { state.feedback = message; state.tone = tone; }
  }

  function makePiece(token, disabled, wrong = false) {
    const button = createElement("button", "jigsaw-piece jigsaw-token is-" + token.kind
      + (wrong ? " is-wrong" : ""));
    button.type = "button";
    button.dataset.pieceId = token.id;
    button.draggable = false;
    button.disabled = disabled;
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label",
      (token.kind === "letter" ? "حرف " : "رمز ") + token.value + "، المتبقي " + token.count);
    const main = createElement("strong", "jigsaw-piece-main");
    const sub = createElement("small", "jigsaw-piece-sub");
    if (token.kind === "symbol") {
      main.append(createProsodySymbolRow(token.value, "jigsaw-bank-symbol", { ariaLabel: "رمز " + token.value }));
    } else {
      main.textContent = token.value;
    }
    sub.textContent = "×" + token.count;
    button.append(main, sub);
    return button;
  }

  function makeAnswerCell(values, kind, mode, levelKey) {
    const sourceParts = Array.isArray(values) ? values : [values];
    // Keep all scansion symbols in one uninterrupted line for the hemistich.
    const parts = kind === "pattern" ? [sourceParts.join("")] : sourceParts;
    const hasValue = parts.some(Boolean);
    const cell = createElement("div", "jigsaw-answer-token jigsaw-answer-" + kind
      + (hasValue ? " is-filled" : ""));
    cell.setAttribute("aria-label", kind === "name" ? "تفعيلات الشطر" : "رموز تقطيع الشطر");
    const output = createElement("div", "jigsaw-answer-value" + (hasValue ? "" : " is-empty"));
    output.dir = "rtl";

    parts.forEach((value, index) => {
      const part = createElement(kind === "name" ? "span" : "div",
        "jigsaw-answer-part" + (value ? "" : " is-empty"));
      part.setAttribute("aria-label",
        kind === "name" ? "التفعيلة " + (index + 1) : "رموز التقطيع");
      if (!value) {
        part.textContent = kind === "name" ? "التفعيلة " + (index + 1) : "تظهر الرموز هنا";
      } else if (kind === "pattern") {
        const symbolRow = createProsodySymbolRow(formatJigsawPatternForArabic(value), "jigsaw-binary-pattern", {
          ariaLabel: "رموز التقطيع"
        });
        // The first board is the controlled pilot: fit Kamil's continuous
        // scansion row to its own frame without changing the other fifteen.
        if (levelKey === "kamil") {
          const symbolCount = Array.from(value).length;
          symbolRow.dataset.autoFit = "true";
          symbolRow.dataset.symbolCount = String(symbolCount);
          symbolRow.style.setProperty("--jigsaw-symbol-count", String(Math.max(1, symbolCount)));
        }
        part.append(symbolRow);
      } else {
        part.textContent = value;
      }

      if (kind === "name") {
        // Keep a foot name and its separator in one wrapping unit. A separator
        // can no longer fall onto the next line by itself on narrow screens.
        const group = createElement("span", "jigsaw-answer-foot-group");
        group.append(part);
        if (index < parts.length - 1) {
          group.append(createElement("span", "jigsaw-answer-divider", "|"));
        }
        output.append(group);
      } else {
        output.append(part);
      }
    });

    cell.append(output);
    if (kind === "pattern") {
      const shrink = createElement("button", "jigsaw-symbol-scale-control is-shrink", "−");
      shrink.type = "button";
      shrink.dataset.action = "scale-symbols-down";
      shrink.title = "تصغير رموز التقطيع";
      shrink.setAttribute("aria-label", "تصغير رموز التقطيع");
      const restore = createElement("button", "jigsaw-symbol-scale-control is-restore", "+");
      restore.type = "button";
      restore.dataset.action = "scale-symbols-up";
      restore.title = "تكبير رموز التقطيع إلى حجمها الأصلي";
      restore.setAttribute("aria-label", "تكبير رموز التقطيع إلى حجمها الأصلي");
      cell.append(shrink, restore);
    }
    return cell;
  }

  function renderCard(level) {
    const state = states.get(level.key);
    const puzzle = state.puzzle;
    const mode = progress.modes[level.key] || "feet";
    const card = createElement("article", "jigsaw-card theme-" + themes[(level.level - 1) % themes.length]
      + (progress.completed.includes(level.key) ? " is-complete" : ""));
    card.dataset.levelKey = level.key;
    card.style.setProperty("--jigsaw-symbol-scale", String(state.symbolScale ?? 1));

    const header = createElement("header", "jigsaw-card-header");
    const headingRow = createElement("div", "jigsaw-card-heading-row");
    const heading = createElement("div", "jigsaw-card-heading");
    heading.append(
      createElement("span", "jigsaw-level-number", "المستوى " + String(level.level).padStart(2, "0")),
      createElement("h3", "jigsaw-level-name", "بحر " + level.name),
      createElement("small", "jigsaw-level-form", level.form + " · " + level.tier)
    );
    const toggle = createElement("button", "jigsaw-card-toggle");
    toggle.type = "button";
    toggle.dataset.action = "toggle-mode";
    toggle.dataset.levelKey = level.key;
    toggle.setAttribute("aria-label", "تبديل عرض رموز بحر " + level.name);
    toggle.title = toggle.getAttribute("aria-label");
    const toggleValue = createElement("code", "jigsaw-toggle-value");
    toggleValue.append(createProsodySymbolRow(
      formatJigsawPatternForArabic(level.feet[0].pattern), "jigsaw-binary-pattern",
      { ariaLabel: "نمط التفعيلة الأولى" }
    ));
    toggle.append(createElement("span", "jigsaw-refresh", "⟳"), toggleValue);
    headingRow.append(heading, toggle);
    header.append(headingRow);
    if (puzzle.solved) header.append(createElement("span", "jigsaw-complete-mark", "✓ أُنجزت اللوحة"));
    card.append(header);

    const frame = createElement("div", "jigsaw-work-frame");
    const board = createElement("section", "jigsaw-board");
    board.setAttribute("aria-label", "منطقة بناء تفعيلات بحر " + level.name);
    const sadrFeet = level.sadrFeet || level.feet;
    const ajuzFeet = level.ajuzFeet || level.feet;
    const sides = [
      { sideKey: "sadr", sideName: "الصدر", feet: sadrFeet, start: 0 },
      { sideKey: "ajuz", sideName: "العجز", feet: ajuzFeet, start: sadrFeet.length }
    ];

    function makeSideRow(side, kind) {
      const row = createElement("div", "jigsaw-answer-row jigsaw-answer-row-" + kind
        + " jigsaw-answer-row-" + side.sideKey);
      row.dir = "rtl";
      row.setAttribute("aria-label", side.sideName + "؛ "
        + (kind === "name" ? "التفعيلات" : "رموز التقطيع"));

      const answers = side.feet.map((_, position) => puzzle.cells[side.start + position]);
      if (kind === "name") {
        row.append(makeAnswerCell(answers.map(answer => answer.letters.join("")), "name", mode, level.key));
      } else {
        row.append(makeAnswerCell(answers.map(answer => answer.symbols.join("")), "pattern", mode, level.key));
      }
      return row;
    }

    const namesGroup = createElement("section", "jigsaw-answer-group jigsaw-answer-group-names");
    namesGroup.append(createElement("strong", "jigsaw-answer-group-title", "التفعيلات"));
    for (const side of sides) namesGroup.append(makeSideRow(side, "name"));

    const patternsGroup = createElement("section", "jigsaw-answer-group jigsaw-answer-group-patterns");
    patternsGroup.append(createElement("strong", "jigsaw-answer-group-title", "رموز التقطيع"));
    for (const side of sides) patternsGroup.append(makeSideRow(side, "pattern"));

    board.append(namesGroup, patternsGroup);

    const bank = createElement("section", "jigsaw-bank");
    const trayHeading = createElement("div", "jigsaw-tray-heading");
    trayHeading.append(createElement("strong", "jigsaw-tray-title", "بنك الحروف والرموز"));
    bank.append(trayHeading);
    const tray = createElement("div", "jigsaw-piece-tray");
    tray.setAttribute("aria-label", "بنك التفعيلات ورموز التقطيع المختلطة");
    if (!puzzle.tray.length) {
      tray.append(createElement("span", "jigsaw-tray-empty", "اكتمل البناء؛ أحسنت."));
    } else {
      for (const tokenId of puzzle.tray) {
        const token = puzzle.pieces[tokenId];
        tray.append(makePiece(token, puzzle.solved, puzzle.wrongTokenId === tokenId));
      }
    }
    bank.append(tray);
    frame.append(board, bank);
    card.append(frame);

    const footer = createElement("footer", "jigsaw-card-footer");
    const note = createElement("p", "jigsaw-card-feedback", state.feedback);
    note.dataset.tone = state.tone;
    note.setAttribute("aria-live", "polite");
    note.setAttribute("role", "status");
    const actions = createElement("div", "jigsaw-card-actions");
    const step = createElement("span", "jigsaw-step-count",
      puzzle.solved ? "اكتمل البناء" : "الخطوة " + Math.min(puzzle.nextStep + 1, puzzle.sequence.length) + " من " + puzzle.sequence.length);
    const reset = createElement("button", "jigsaw-card-reset", "إعادة الخلط");
    reset.type = "button";
    reset.dataset.action = "reset-puzzle";
    reset.dataset.levelKey = level.key;
    actions.append(step, reset);
    footer.append(note, actions);
    card.append(footer);
    return card;
  }

  function renderOne(key) {
    const level = levels.find(item => item.key === key);
    if (!level) return;
    const active = document.activeElement;
    const activeCard = active?.closest?.(".jigsaw-card");
    const focusedPieceId = activeCard?.dataset.levelKey === key
      ? active?.closest?.("[data-piece-id]")?.dataset.pieceId
      : null;
    const focusedAction = activeCard?.dataset.levelKey === key ? active?.dataset?.action : null;
    const oldCard = nodes["jigsaw-levels"].querySelector('[data-level-key="' + key + '"]');
    const newCard = renderCard(level);
    if (oldCard) oldCard.replaceWith(newCard);
    else nodes["jigsaw-levels"].append(newCard);

    let focusTarget = null;
    if (focusedPieceId) {
      focusTarget = [...newCard.querySelectorAll("[data-piece-id]")]
        .find(node => node.dataset.pieceId === focusedPieceId) || null;
      if (!focusTarget) {
        focusTarget = newCard.querySelector(".jigsaw-piece-tray [data-piece-id]")
          || newCard.querySelector(".jigsaw-card-reset");
      }
    }
    if (!focusTarget && focusedAction) {
      focusTarget = [...newCard.querySelectorAll("[data-action]")]
        .find(node => node.dataset.action === focusedAction) || null;
    }
    if (focusTarget && !focusTarget.disabled) focusTarget.focus({ preventScroll: true });
    else if (activeCard?.dataset.levelKey === key) newCard.querySelector(".jigsaw-card-toggle")?.focus({ preventScroll: true });
    updateStats();
  }

  function renderAll() {
    nodes["jigsaw-levels"].replaceChildren(...levels.map(renderCard));
    updateStats();
  }

  function finishPuzzle(level) {
    const state = states.get(level.key);
    const puzzle = state.puzzle;
    if (puzzle.solved) return;
    puzzle.solved = true;
    const repeated = progress.completed.includes(level.key);
    const earned = repeated ? 0 : 100 + (puzzle.attempts === 0 ? 25 : 0);
    if (!repeated) {
      progress.completed.push(level.key);
      progress.score = Math.min(2000, progress.score + earned);
    }
    const saved = repeated || saveProgress(progress);
    setFeedback(level.key, repeated
      ? "أحسنت! اكتمل بناء البحر. أُنجز سابقًا فلا تتكرر نقاطه."
      : saved ? "أحسنت! اكتمل بناء بحر " + level.name + "؛ حصلت على " + earned + " نقطة."
      : "اكتمل البناء، لكن تعذر حفظ النقاط على هذا الجهاز.", saved ? "success" : "warning");
    renderOne(level.key);
  }

  function chooseToken(level, tokenId) {
    const state = states.get(level.key);
    const puzzle = state?.puzzle;
    const token = puzzle?.pieces[tokenId];
    if (!puzzle || !token || token.count < 1 || puzzle.solved || !puzzle.tray.includes(tokenId)) return;

    const expected = puzzle.sequence[puzzle.nextStep];
    const correct = Boolean(expected
      && token.kind === expected.kind
      && token.value === expected.value);

    if (!correct) {
      puzzle.attempts += 1;
      puzzle.wrongTokenId = tokenId;
      setFeedback(level.key,
        "هذا الحرف أو الرمز غير صحيح في هذا الموضع. تابع بناء التفعيلة بالترتيب.",
        "warning");
      renderOne(level.key);
      const wrongButton = [...nodes["jigsaw-levels"].querySelectorAll("[data-piece-id]")]
        .find(node => node.dataset.pieceId === tokenId);
      wrongButton?.classList.add("is-wrong");
      globalThis.setTimeout?.(() => {
        if (puzzle.wrongTokenId === tokenId) puzzle.wrongTokenId = null;
        wrongButton?.classList.remove("is-wrong");
      }, 620);
      return;
    }

    const cell = puzzle.cells[expected.index];
    if (!cell) return;
    if (expected.kind === "letter") cell.letters.push(token.value);
    else cell.symbols.push(expected.rawValue);
    token.count -= 1;
    if (token.count === 0) puzzle.tray = puzzle.tray.filter(id => id !== tokenId);
    puzzle.nextStep += 1;
    puzzle.wrongTokenId = null;

    const progressText = expected.kind === "letter" ? "الحرف" : "الرمز";
    setFeedback(level.key, "أحسنت! " + progressText + " صحيح.", "success");
    if (puzzle.nextStep >= puzzle.sequence.length) {
      finishPuzzle(level);
    } else {
      renderOne(level.key);
    }
  }

  nodes["jigsaw-levels"].addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const card = target.closest(".jigsaw-card");
    const key = card?.dataset.levelKey;
    const level = levels.find(item => item.key === key);
    if (!level) return;
    const action = target.closest("[data-action]");

    if (action?.dataset.action === "scale-symbols-down" || action?.dataset.action === "scale-symbols-up") {
      const state = states.get(key);
      const direction = action.dataset.action === "scale-symbols-down" ? -1 : 1;
      state.symbolScale = stepJigsawSymbolScale(state.symbolScale, direction);
      renderOne(key);
      return;
    }
    if (action?.dataset.action === "toggle-mode") {
      progress.modes[key] = (progress.modes[key] || "feet") === "feet" ? "binary" : "feet";
      saveProgress(progress);
      renderOne(key);
      return;
    }
    if (action?.dataset.action === "reset-puzzle") {
      states.set(key, {
        puzzle: createJigsawPuzzle(level),
        feedback: "",
        tone: "neutral",
        symbolScale: states.get(key)?.symbolScale ?? 1
      });
      renderOne(key);
      return;
    }

    const tokenButton = target.closest("[data-piece-id]");
    if (tokenButton && !tokenButton.disabled) {
      chooseToken(level, tokenButton.dataset.pieceId);
    }
  });

  const levelsToggle = nodes["jigsaw-toggle-levels"];
  nodes["jigsaw-levels"].hidden = true;
  levelsToggle.setAttribute("aria-expanded", "false");
  levelsToggle.textContent = "استعراض البحور الستة عشر";
  levelsToggle.addEventListener("click", () => {
    const expanded = nodes["jigsaw-levels"].hidden;
    nodes["jigsaw-levels"].hidden = !expanded;
    levelsToggle.setAttribute("aria-expanded", expanded ? "true" : "false");
    levelsToggle.textContent = expanded
      ? "إخفاء مستويات البحور"
      : "استعراض البحور الستة عشر";
    if (expanded) renderAll();
  });
  updateStats();
  return true;
}

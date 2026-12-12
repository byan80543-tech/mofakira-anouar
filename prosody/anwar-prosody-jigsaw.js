import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";
import { createProsodySymbolRow } from "./anwar-prosody-symbols.js?v=20261211-no-silent-symbol-cells";
import { METER_CADENCE_MATRIX } from "./meters/index.js";

export const JIGSAW_STORAGE_KEY = "anwar-prosody-jigsaw-v2";

export function formatJigsawPatternForArabic(pattern) {
  // The shared symbol row supplies RTL layout; do not reverse the sound sequence.
  return String(pattern ?? "");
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
  if (meterKey === "basit" && normalizeFootName(output) === normalizeFootName("فَعِلُن")) return "فَعِلُنْ";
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

  const pattern = preferredRule
    ? deriveJigsawEndingPattern(baseFoot.pattern, cadence.rule)
    : baseFoot.pattern;
  const name = preferredRule
    ? formatJigsawCadenceName(meter.key, cadence.output)
    : baseFoot.name;
  if (!name || !/^[01]+$/u.test(pattern || "")
      || normalizeFootName(name) !== normalizeFootName(cadence.output)) {
    throw new Error("تعذر اشتقاق نهاية عروضية صحيحة من مصدر البحر: " + meter.key + " / " + side);
  }

  return Object.freeze({
    name,
    pattern,
    cadenceRule: cadence.rule || "سالمة",
    sourceStatus: cadence.status || source.sourceStatus || "source-attested",
    sourceEvidenceIds: Object.freeze([...source.evidenceIds])
  });
}

function assertJigsawLevelSource(level, meter) {
  const { source, forms } = getJigsawSourceForms(meter);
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

      if (index === meter.feet.length - 1) {
        const preferredRule = JIGSAW_ENDING_RULES[meter.key]?.[side];
        const cadenceEntries = forms.flatMap(item => item[side] || []);
        const cadence = preferredRule
          ? cadenceEntries.find(item => item.rule === preferredRule)
          : cadenceEntries.find(item =>
            normalizeFootName(item.output) === normalizeFootName(baseFoot.name)
          );
        if (!cadence) {
          throw new Error("لا توجد نهاية مرخصة للشطر في مصفوفة البحر: " + meter.key + " / " + side);
        }
        expectedRule = cadence.rule || "سالمة";
        expectedName = preferredRule
          ? formatJigsawCadenceName(meter.key, cadence.output)
          : baseFoot.name;
        expectedPattern = preferredRule
          ? deriveJigsawEndingPattern(baseFoot.pattern, cadence.rule)
          : baseFoot.pattern;
      }

      if (normalizeFootName(foot.name) !== normalizeFootName(expectedName)
          || foot.pattern !== expectedPattern
          || foot.cadenceRule !== expectedRule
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

export function createJigsawPuzzle(level, footCatalog = FOOT_CATALOG, random = Math.random) {
  const sadrFeet = level?.sadrFeet || level?.feet;
  const ajuzFeet = level?.ajuzFeet || level?.feet;
  if (!sadrFeet?.length || !ajuzFeet?.length) throw new Error("لا يمكن إنشاء أحجية دون تفعيلات.");
  const expected = [...sadrFeet, ...ajuzFeet];
  if (level.key === "basit") {
    for (const [side, feet] of [["الصدر", sadrFeet], ["العجز", ajuzFeet]]) {
      const ending = feet.at(-1);
      if (normalizeFootName(ending?.name) !== normalizeFootName("فَعِلُنْ")
          || ending?.pattern !== "1110" || ending?.cadenceRule !== "الخبن") {
        throw new Error("نهاية البسيط في " + side + " يجب أن تكون فَعِلُنْ المخبونة، ولا تقبل فاعلن السالمة.");
      }
    }
  }
  const correct = expected.map((foot, index) => ({
    id: level.key + "-piece-" + index,
    footKey: foot.footKey, name: foot.name, pattern: foot.pattern,
    variantKey: getFootVariantKey(foot),
    originalIndex: index, isDistractor: false
  }));
  const used = new Set(expected.map(foot => foot.footKey));
  const expectedVariants = new Set(expected.map(getFootVariantKey));
  const options = shuffle(Object.entries(footCatalog).filter(([key, foot]) => {
    if (used.has(key) || !foot?.name || !/^[01]+$/u.test(foot.pattern || "")) return false;
    return !expectedVariants.has(getFootVariantKey({ footKey: key, name: foot.name, pattern: foot.pattern }));
  }), random);
  if (options.length < 2) throw new Error("يلزم تفعيلتان مشتتتان على الأقل لبناء الأحجية.");
  const distractors = options.slice(0, 2).map(([footKey, foot], index) => ({
    id: level.key + "-distractor-" + index,
    footKey, name: foot.name, pattern: foot.pattern,
    variantKey: getFootVariantKey({ footKey, name: foot.name, pattern: foot.pattern }),
    originalIndex: -1, isDistractor: true
  }));
  const tokens = [...correct, ...distractors].flatMap(foot => [
    {
      id: foot.id + "-name", footKey: foot.footKey, kind: "name",
      value: foot.name, originalIndex: foot.originalIndex,
      isDistractor: foot.isDistractor
    },
    {
      id: foot.id + "-pattern", footKey: foot.footKey, kind: "pattern",
      value: foot.pattern, originalIndex: foot.originalIndex,
      isDistractor: foot.isDistractor
    }
  ]);
  const sequence = expected.flatMap((foot, index) => [
    Object.freeze({ index, kind: "name", value: foot.name }),
    Object.freeze({ index, kind: "pattern", value: foot.pattern })
  ]);
  const pieces = Object.fromEntries(tokens.map(token => [token.id, Object.freeze(token)]));
  return {
    pieces,
    cells: expected.map(() => ({ nameId: null, patternId: null })),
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
    feedback: "بدّل القطع المشتتة، ثم رتّب التفعيلات في الصدر والعجز.",
    tone: "neutral"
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

  function makePiece(token, mode, disabled, wrong = false) {
    const button = createElement("button", "jigsaw-piece jigsaw-token is-" + token.kind
      + (wrong ? " is-wrong" : ""));
    button.type = "button";
    button.dataset.pieceId = token.id;
    button.draggable = false;
    button.disabled = disabled;
    button.setAttribute("aria-pressed", "false");
    const label = token.kind === "name" ? "تفعيلة " : "رمز التقطيع ";
    const readablePattern = String(token.value).replace(/1/gu, "/").replace(/0/gu, "0");
    button.setAttribute("aria-label", label + (token.kind === "pattern" ? readablePattern : token.value));

    const main = createElement("strong", "jigsaw-piece-main"
      + (token.kind === "pattern" ? " jigsaw-binary-pattern" : ""));
    const sub = createElement("small", "jigsaw-piece-sub");
    if (token.kind === "pattern") {
      if (mode === "feet") {
        main.append(createProsodySymbolRow(formatJigsawPatternForArabic(token.value), "jigsaw-binary-pattern"));
      } else {
        main.textContent = readablePattern;
      }
      sub.textContent = "رموز";
    } else {
      main.textContent = token.value;
      sub.textContent = "تفعيلة";
    }
    button.append(main, sub);
    return button;
  }

  function makeAnswerCell(token, kind, mode) {
    const cell = createElement("div", "jigsaw-answer-token jigsaw-answer-" + kind
      + (token ? " is-filled" : ""));
    const label = createElement("small", "jigsaw-answer-label",
      kind === "name" ? "التفعيلة" : "التقطيع");
    const value = createElement("strong", "jigsaw-answer-value");
    if (!token) {
      value.textContent = kind === "name" ? "اختر التفعيلة" : "اختر الرموز";
      value.classList.add("is-empty");
    } else if (kind === "pattern" && mode === "feet") {
      value.append(createProsodySymbolRow(formatJigsawPatternForArabic(token.value), "jigsaw-binary-pattern"));
    } else {
      value.textContent = kind === "pattern"
        ? String(token.value).replace(/1/gu, "/").replace(/0/gu, "0")
        : token.value;
    }
    cell.append(label, value);
    return cell;
  }

  function renderCard(level) {
    const state = states.get(level.key);
    const puzzle = state.puzzle;
    const mode = progress.modes[level.key] || "feet";
    const card = createElement("article", "jigsaw-card theme-" + themes[(level.level - 1) % themes.length]
      + (progress.completed.includes(level.key) ? " is-complete" : ""));
    card.dataset.levelKey = level.key;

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
    if (mode === "feet") {
      toggleValue.append(createProsodySymbolRow(
        formatJigsawPatternForArabic(level.feet[0].pattern), "jigsaw-binary-pattern"
      ));
    } else {
      toggleValue.textContent = String(level.feet[0].pattern).replace(/1/gu, "/").replace(/0/gu, "0");
    }
    toggle.append(createElement("span", "jigsaw-refresh", "⟳"), toggleValue);
    headingRow.append(heading, toggle);
    header.append(headingRow);
    if (puzzle.solved) header.append(createElement("span", "jigsaw-complete-mark", "✓ أُنجزت اللوحة"));
    card.append(header);

    const frame = createElement("div", "jigsaw-work-frame");
    const board = createElement("section", "jigsaw-board");
    board.setAttribute("aria-label", "منطقة بناء تفعيلات بحر " + level.name);
    const boardHeading = createElement("div", "jigsaw-board-heading");
    boardHeading.append(
      createElement("strong", "jigsaw-board-title", "منطقة البناء"),
      createElement("small", "jigsaw-board-instruction",
        "ابنِ كل تفعيلة باسمها ثم برمزها، بدءًا من الصدر وصولًا إلى العجز.")
    );
    board.append(boardHeading);

    const sadrFeet = level.sadrFeet || level.feet;
    const ajuzFeet = level.ajuzFeet || level.feet;
    const sides = [
      { sideName: "الصدر", feet: sadrFeet, start: 0 },
      { sideName: "العجز", feet: ajuzFeet, start: sadrFeet.length }
    ];
    for (const side of sides) {
      const row = createElement("div", "jigsaw-board-row");
      const track = createElement("div", "jigsaw-board-track");
      track.dir = "rtl";
      track.style.setProperty("--feet-count", String(side.feet.length));
      row.append(createElement("strong", "jigsaw-side-label", side.sideName));
      for (let position = 0; position < side.feet.length; position += 1) {
        const slotIndex = side.start + position;
        const answer = puzzle.cells[slotIndex];
        const footCard = createElement("article", "jigsaw-foot-answer");
        footCard.append(createElement("span", "jigsaw-foot-position", "التفعيلة " + (position + 1)));
        const nameToken = answer.nameId ? puzzle.pieces[answer.nameId] : null;
        const patternToken = answer.patternId ? puzzle.pieces[answer.patternId] : null;
        footCard.append(
          makeAnswerCell(nameToken, "name", mode),
          makeAnswerCell(patternToken, "pattern", mode)
        );
        track.append(footCard);
      }
      row.append(track);
      board.append(row);
    }

    const bank = createElement("section", "jigsaw-bank");
    const trayHeading = createElement("div", "jigsaw-tray-heading");
    trayHeading.append(
      createElement("strong", "jigsaw-tray-title", "بنك الحروف والرموز"),
      createElement("small", "jigsaw-tray-hint",
        "انقر الاختيار الصحيح؛ سينتقل تلقائيًا إلى موضعه.")
    );
    bank.append(trayHeading);
    const tray = createElement("div", "jigsaw-piece-tray");
    tray.setAttribute("aria-label", "بنك التفعيلات ورموز التقطيع المختلطة");
    if (!puzzle.tray.length) {
      tray.append(createElement("span", "jigsaw-tray-empty", "اكتمل البناء؛ أحسنت."));
    } else {
      for (const tokenId of puzzle.tray) {
        const token = puzzle.pieces[tokenId];
        tray.append(makePiece(token, mode, puzzle.solved, puzzle.wrongTokenId === tokenId));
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

  function renderOne(key) {  function renderOne(key) {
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

  function placeSelected(level, slotIndex) {
    const puzzle = states.get(level.key).puzzle;
    const selectedId = puzzle.selectedId;
    if (!selectedId || puzzle.solved) return false;
    const sourceSlot = puzzle.slots.indexOf(selectedId);
    const destinationId = puzzle.slots[slotIndex];
    if (sourceSlot === slotIndex) {
      puzzle.selectedId = null;
      return true;
    }
    if (sourceSlot >= 0) {
      puzzle.slots[sourceSlot] = destinationId;
      puzzle.slots[slotIndex] = selectedId;
    } else {
      const trayIndex = puzzle.tray.indexOf(selectedId);
      if (trayIndex < 0) return false;
      puzzle.tray.splice(trayIndex, 1);
      if (destinationId) puzzle.tray.push(destinationId);
      puzzle.slots[slotIndex] = selectedId;
    }
    puzzle.selectedId = null;
    setFeedback(level.key, "انتقلت القطعة. راجع ترتيب الشطرين قبل التحقق.");
    return true;
  }

  function verify(level) {
    const state = states.get(level.key);
    const puzzle = state.puzzle;
    const sadrFeet = level.sadrFeet || level.feet;
    const ajuzFeet = level.ajuzFeet || level.feet;
    const expected = [...sadrFeet, ...ajuzFeet];
    const wrongIndex = puzzle.slots.findIndex((id, index) =>
      !id || puzzle.pieces[id]?.variantKey !== getFootVariantKey(expected[index])
    );
    if (wrongIndex >= 0) {
      puzzle.attempts += 1;
      const inSadr = wrongIndex < sadrFeet.length;
      const position = inSadr ? wrongIndex + 1 : wrongIndex - sadrFeet.length + 1;
      setFeedback(level.key, "راجع التفعيلة رقم " + position
        + " في " + (inSadr ? "الصدر" : "العجز") + "؛ لا توافق موضعها.", "warning");
      renderOne(level.key);
      return;
    }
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
      ? "حل صحيح. أُنجز هذا البحر سابقًا، فلا تتكرر نقاطه."
      : saved ? "أحسنت. أُنجز بحر " + level.name + "؛ حصلت على " + earned + " نقطة."
      : "الحل صحيح، لكن تعذر حفظ النقاط على هذا الجهاز.", saved ? "success" : "warning");
    renderOne(level.key);
  }

  nodes["jigsaw-levels"].addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const card = target.closest(".jigsaw-card");
    const key = card?.dataset.levelKey;
    const level = levels.find(item => item.key === key);
    if (!level) return;
    const puzzle = states.get(key).puzzle;
    const action = target.closest("[data-action]");

    if (action?.dataset.action === "toggle-mode") {
      progress.modes[key] = (progress.modes[key] || "feet") === "feet" ? "binary" : "feet";
      saveProgress(progress);
      renderOne(key);
      return;
    }
    if (action?.dataset.action === "reset-puzzle") {
      states.set(key, { puzzle: createJigsawPuzzle(level), feedback: "أُعيد خلط القطع. أعد ترتيب الصدر والعجز.", tone: "neutral" });
      renderOne(key);
      return;
    }
    if (action?.dataset.action === "check-puzzle") {
      verify(level);
      return;
    }

    const slot = target.closest("[data-slot-index]");
    const piece = target.closest("[data-piece-id]");

    // Touch and keyboard both use the same dependable select-then-place path.
    // A selected piece can fill an empty slot or replace the piece in an occupied slot.
    if (piece && slot) {
      if (puzzle.selectedId && puzzle.selectedId !== piece.dataset.pieceId) {
        placeSelected(level, Number(slot.dataset.slotIndex));
      } else {
        puzzle.selectedId = puzzle.selectedId === piece.dataset.pieceId ? null : piece.dataset.pieceId;
        setFeedback(key, puzzle.selectedId
          ? "تم اختيار القطعة. انقر الخانة التي تريد ملأها."
          : "أُلغيت إشارة القطعة.");
      }
      renderOne(key);
      return;
    }
    if (piece) {
      puzzle.selectedId = puzzle.selectedId === piece.dataset.pieceId ? null : piece.dataset.pieceId;
      setFeedback(key, puzzle.selectedId
        ? "تم اختيار القطعة. انقر الخانة التي تريد ملأها."
        : "أُلغيت إشارة القطعة.");
      renderOne(key);
      return;
    }
    if (slot && puzzle.selectedId) {
      placeSelected(level, Number(slot.dataset.slotIndex));
      renderOne(key);
    }
  });

  let activePointerDrag = null;
  let dragGhost = null;
  let dropHover = null;

  function clearPointerDrag() {
    if (dragGhost) dragGhost.remove();
    if (dropHover) dropHover.classList.remove("is-drop-target");
    dragGhost = null;
    dropHover = null;
    activePointerDrag = null;
  }

  nodes["jigsaw-levels"].addEventListener("pointerdown", event => {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    // Touch and stylus use tap-to-place, avoiding browser scroll/drag conflicts.
    if (event.pointerType !== "mouse") return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest("[data-action]")) return;
    const piece = target.closest("[data-piece-id]");
    const slot = target.closest("[data-slot-index]");
    const card = (piece || slot)?.closest(".jigsaw-card");
    if (!card) return;
    const key = card.dataset.levelKey;
    const state = states.get(key);
    const level = levels.find(item => item.key === key);
    if (!state || !level || state.puzzle.solved) return;

    // A tap on an empty slot places the already selected piece immediately.
    if (!piece) {
      if (slot && state.puzzle.selectedId) {
        event.preventDefault();
        placeSelected(level, Number(slot.dataset.slotIndex));
        renderOne(key);
      }
      return;
    }
    if (piece.disabled) return;

    event.preventDefault();
    activePointerDrag = {
      pointerId: event.pointerId, levelKey: key, pieceId: piece.dataset.pieceId,
      startX: event.clientX, startY: event.clientY, moved: false
    };
    piece.classList.add("is-dragging");
    dragGhost = piece.cloneNode(true);
    dragGhost.classList.add("jigsaw-drag-ghost");
    dragGhost.removeAttribute("data-piece-id");
    dragGhost.removeAttribute("aria-pressed");
    dragGhost.setAttribute("aria-hidden", "true");
    dragGhost.disabled = true;
    dragGhost.draggable = false;
    dragGhost.style.width = Math.max(68, piece.getBoundingClientRect().width) + "px";
    dragGhost.style.left = event.clientX + "px";
    dragGhost.style.top = event.clientY + "px";
    document.body.append(dragGhost);
    try { nodes["jigsaw-levels"].setPointerCapture(event.pointerId); } catch {}
  });

  nodes["jigsaw-levels"].addEventListener("pointermove", event => {
    if (!activePointerDrag || event.pointerId !== activePointerDrag.pointerId) return;
    if (!activePointerDrag.moved) {
      const dx = event.clientX - activePointerDrag.startX;
      const dy = event.clientY - activePointerDrag.startY;
      if (Math.hypot(dx, dy) < 8) return;
      activePointerDrag.moved = true;
    }
    event.preventDefault();
    if (dragGhost) {
      dragGhost.style.left = event.clientX + "px";
      dragGhost.style.top = event.clientY + "px";
    }
    const underPointer = document.elementFromPoint(event.clientX, event.clientY);
    const slot = underPointer instanceof Element ? underPointer.closest("[data-slot-index]") : null;
    const card = slot?.closest(".jigsaw-card");
    const validSlot = card?.dataset.levelKey === activePointerDrag.levelKey ? slot : null;
    if (dropHover !== validSlot) {
      if (dropHover) dropHover.classList.remove("is-drop-target");
      dropHover = validSlot;
      if (dropHover) dropHover.classList.add("is-drop-target");
    }
  });

  function finishPointerDrag(event, shouldDrop) {
    if (!activePointerDrag || event.pointerId !== activePointerDrag.pointerId) return;
    const drag = activePointerDrag;
    const underPointer = shouldDrop ? document.elementFromPoint(event.clientX, event.clientY) : null;
    const slot = underPointer instanceof Element ? underPointer.closest("[data-slot-index]") : null;
    const card = slot?.closest(".jigsaw-card");
    const validSlot = card?.dataset.levelKey === drag.levelKey ? slot : null;
    const state = states.get(drag.levelKey);
    const level = levels.find(item => item.key === drag.levelKey);
    const piece = nodes["jigsaw-levels"].querySelector('[data-piece-id="' + drag.pieceId + '"]');
    piece?.classList.remove("is-dragging");
    clearPointerDrag();
    if (!state || !level || state.puzzle.solved) return;

    // A short tap selects a piece. Tapping an occupied slot with a selection swaps it.
    if (!drag.moved) {
      if (!shouldDrop) return;
      const tappedSlot = piece?.closest("[data-slot-index]");
      if (tappedSlot && state.puzzle.selectedId && state.puzzle.selectedId !== drag.pieceId) {
        placeSelected(level, Number(tappedSlot.dataset.slotIndex));
      } else {
        state.puzzle.selectedId = state.puzzle.selectedId === drag.pieceId ? null : drag.pieceId;
        setFeedback(level.key, state.puzzle.selectedId
          ? "تم اختيار القطعة. انقر الخانة التي تريد ملأها."
          : "أُلغيت إشارة القطعة.");
      }
      renderOne(level.key);
      return;
    }

    if (!shouldDrop || !validSlot) return;
    state.puzzle.selectedId = drag.pieceId;
    placeSelected(level, Number(validSlot.dataset.slotIndex));
    renderOne(level.key);
  }

  nodes["jigsaw-levels"].addEventListener("pointerup", event => finishPointerDrag(event, true));
  nodes["jigsaw-levels"].addEventListener("pointercancel", event => finishPointerDrag(event, false));
  nodes["jigsaw-levels"].addEventListener("lostpointercapture", event => {
    if (activePointerDrag && event.pointerId === activePointerDrag.pointerId) {
      const piece = nodes["jigsaw-levels"].querySelector('[data-piece-id="' + activePointerDrag.pieceId + '"]');
      piece?.classList.remove("is-dragging");
      clearPointerDrag();
    }
  });

  nodes["jigsaw-levels"].addEventListener("dragstart", event => {
    const piece = event.target instanceof Element ? event.target.closest("[data-piece-id]") : null;
    const card = piece?.closest(".jigsaw-card");
    if (!piece || !card || !event.dataTransfer) return;
    const state = states.get(card.dataset.levelKey);
    if (!state || state.puzzle.solved) return;
    state.puzzle.selectedId = piece.dataset.pieceId;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", card.dataset.levelKey + "::" + piece.dataset.pieceId);
  });
  nodes["jigsaw-levels"].addEventListener("dragover", event => {
    if (event.target instanceof Element && event.target.closest("[data-slot-index]")) event.preventDefault();
  });
  nodes["jigsaw-levels"].addEventListener("drop", event => {
    const slot = event.target instanceof Element ? event.target.closest("[data-slot-index]") : null;
    const card = slot?.closest(".jigsaw-card");
    if (!slot || !card) return;
    const level = levels.find(item => item.key === card.dataset.levelKey);
    const state = level ? states.get(level.key) : null;
    if (!level || !state || state.puzzle.solved) return;
    event.preventDefault();
    const payload = event.dataTransfer?.getData("text/plain") || "";
    const separator = payload.indexOf("::");
    if (separator < 0 || payload.slice(0, separator) !== level.key) return;
    const draggedId = payload.slice(separator + 2);
    if (draggedId && state.puzzle.pieces[draggedId]) state.puzzle.selectedId = draggedId;
    placeSelected(level, Number(slot.dataset.slotIndex));
    renderOne(level.key);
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

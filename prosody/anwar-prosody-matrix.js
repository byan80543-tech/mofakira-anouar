import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";
import {
  getProsodyFootVocalization,
  getProsodyMeterFootTemplate,
  splitProsodyFootLetters
} from "./anwar-prosody-foot-vocalization.js?v=20261215-basit-default-cadence-1";
import { createProsodySymbolRow } from "./anwar-prosody-symbols.js?v=20261217-silent-letter-steady-strip";

const part = (glyph, symbol) => Object.freeze({ glyph, symbol });

const token = (glyph, symbol, context, why, decomposition) => Object.freeze({
  glyph, symbol, context, why, decomposition: Object.freeze(decomposition)
});

/* Every tile is a vocalized letter or a letter of madd. The examples are
 * intentionally small and fully vocalized so the learner sees the reason. */
export const PROSODY_MATRIX_TOKEN_SEEDS = Object.freeze([
  token("حَ", "1", "حَرْبُ", "الحاء عليها فتحة قصيرة؛ والفتحة حركة، لذلك فالحاء متحركة ورمزها /.", [part("حَ","1"),part("رْ","0"),part("بُ","1")]),
  token("رْ", "0", "حَرْبُ", "الراء عليها علامة السكون (ْ)، فلا تتبعها حركة قصيرة مستقلة؛ لذلك هي ساكنة ورمزها 0.", [part("حَ","1"),part("رْ","0"),part("بُ","1")]),
  token("بُ", "1", "حَرْبُ", "الباء مضمومة؛ والضمة حركة قصيرة، لذلك فالباء متحركة ورمزها /.", [part("حَ","1"),part("رْ","0"),part("بُ","1")]),
  token("لْ", "0", "اَلْبَابُ", "اللام في أَلْبَابُ عليها السكون، فلا تحمل فتحة أو ضمة أو كسرة؛ لذلك ترمز بـ0.", [part("اَ","1"),part("لْ","0"),part("بَ","1"),part("ا","0"),part("بُ","1")]),
  token("بَ", "1", "بَابُ", "الباء مفتوحة؛ والفتحة حركة قصيرة منطوقة، لذلك ترمز بـ/.", [part("بَ","1"),part("ا","0"),part("بُ","1")]),
  token("ا", "0", "بَابُ", "الألف هنا حرف مد ساكن، سبقتها فتحة على الباء؛ لذلك تمثل زمن المد وتُرمز بـ0.", [part("بَ","1"),part("ا","0"),part("بُ","1")]),
  token("مُ", "1", "مُسْتَفْعِلُنْ", "الميم مضمومة؛ والضمة حركة قصيرة، لذلك ترمز بـ/.", [part("مُ","1"),part("سْ","0"),part("تَ","1"),part("فْ","0"),part("عِ","1"),part("لُ","1"),part("نْ","0")]),
  token("سْ", "0", "مُسْتَفْعِلُنْ", "السين ساكنة بعلامة السكون، ولا تحمل حركة قصيرة؛ لذلك ترمز بـ0.", [part("مُ","1"),part("سْ","0"),part("تَ","1"),part("فْ","0"),part("عِ","1"),part("لُ","1"),part("نْ","0")]),
  token("تَ", "1", "مُسْتَفْعِلُنْ", "التاء مفتوحة؛ والفتحة حركة قصيرة، لذلك ترمز بـ/.", [part("مُ","1"),part("سْ","0"),part("تَ","1"),part("فْ","0"),part("عِ","1"),part("لُ","1"),part("نْ","0")]),
  token("فْ", "0", "مُسْتَفْعِلُنْ", "الفاء عليها السكون، فتغلق المقطع ولا تحمل حركة قصيرة؛ لذلك ترمز بـ0.", [part("مُ","1"),part("سْ","0"),part("تَ","1"),part("فْ","0"),part("عِ","1"),part("لُ","1"),part("نْ","0")]),
  token("عِ", "1", "مُسْتَفْعِلُنْ", "العين مكسورة؛ والكسرة حركة قصيرة، لذلك ترمز بـ/.", [part("مُ","1"),part("سْ","0"),part("تَ","1"),part("فْ","0"),part("عِ","1"),part("لُ","1"),part("نْ","0")]),
  token("نْ", "0", "مُسْتَفْعِلُنْ", "النون الأخيرة ساكنة؛ علامة السكون تمنع عدّها متحركة، لذلك ترمز بـ0.", [part("مُ","1"),part("سْ","0"),part("تَ","1"),part("فْ","0"),part("عِ","1"),part("لُ","1"),part("نْ","0")]),
  token("قُ", "1", "يَقُولُ", "القاف مضمومة؛ والضمة حركة قصيرة، لذلك ترمز بـ/.", [part("يَ","1"),part("قُ","1"),part("وْ","0"),part("لُ","1")]),
  token("وْ", "0", "يَقُولُ", "الواو هنا حرف مد ساكن، سبقتها ضمة على القاف؛ لذلك ترمز بـ0.", [part("يَ","1"),part("قُ","1"),part("وْ","0"),part("لُ","1")]),
  token("لُ", "1", "يَقُولُ", "اللام مضمومة؛ والضمة حركة قصيرة، لذلك ترمز بـ/.", [part("يَ","1"),part("قُ","1"),part("وْ","0"),part("لُ","1")]),
  token("سَ", "1", "سَيْرُ", "السين مفتوحة؛ والفتحة حركة قصيرة، لذلك ترمز بـ/.", [part("سَ","1"),part("يْ","0"),part("رُ","1")]),
  token("يْ", "0", "سَيْرُ", "الياء هنا حرف لين ساكن بعد فتحة، وليست مكسورة؛ لذلك ترمز بـ0.", [part("سَ","1"),part("يْ","0"),part("رُ","1")]),
  token("رُ", "1", "سَيْرُ", "الراء مضمومة؛ والضمة حركة قصيرة، لذلك ترمز بـ/.", [part("سَ","1"),part("يْ","0"),part("رُ","1")]),
  token("كِ", "1", "كِتَابُ", "الكاف مكسورة؛ والكسرة حركة قصيرة، لذلك ترمز بـ/.", [part("كِ","1"),part("تَ","1"),part("ا","0"),part("بُ","1")]),
  token("دْ", "0", "قَدْرُ", "الدال ساكنة بعلامة السكون، فتُغلق المقطع ولا تحمل حركة قصيرة؛ لذلك ترمز بـ0.", [part("قَ","1"),part("دْ","0"),part("رُ","1")]),
  token("شَّ", "mixed", "الشَّمْسُ", "الشدة تعني حرفين متماثلين: الأول ساكن والثاني متحرك بحركته الظاهرة. لا يُختزلان في رمز واحد.", [part("شْ","0"),part("شَ","1")]),
  token("بّ", "mixed", "رَبِّ", "الشدة تفك إلى بْ ثم بَ أو بُ أو بِ بحسب الحركة الظاهرة. الأول ساكن والثاني متحرك.", [part("بْ","0"),part("بِ","1")])
]);

export function createMatrixTokenDeck(size = 100, random = Math.random) {
  const count = Math.max(1, Math.min(400, Math.floor(Number(size) || 100)));
  const usable = PROSODY_MATRIX_TOKEN_SEEDS.filter(item => item.symbol === "1" || item.symbol === "0");
  const deck = Array.from({ length: count }, (_, index) => {
    const source = usable[Math.floor(random() * usable.length)];
    return { ...source, id: "matrix-token-" + (index + 1) };
  });
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [deck[index], deck[swap]] = [deck[swap], deck[index]];
  }
  return deck;
}

export function getMatrixFootChallenges() {
  return Object.entries(FOOT_CATALOG).map(([key, foot]) => ({
    key, name: foot.name, pattern: String(foot.pattern || "")
  })).filter(item => /^[01]+$/.test(item.pattern));
}

export function formatMatrixPatternForArabic(pattern) {
  // Symbol rows are rendered with dir="rtl"; keep canonical bit order here.
  return String(pattern ?? "");
}

export function getMatrixMeterChallenges() {
  return METER_CATALOG
    .filter(meter => meter && meter.key && !meter.key.includes("-"))
    .map(meter => {
      const template = getProsodyMeterFootTemplate(meter.key);
      if (!template) throw new Error("قالب المصفوفة غير موجود للبحر: " + meter.key);
      const feet = template.feet.map((foot, index) => ({
        id: (foot.variantKey || foot.key) + "-" + index,
        key: foot.key,
        variantKey: foot.variantKey || null,
        name: foot.name,
        vocalized: foot.vocalized,
        letters: foot.letters,
        pattern: String(foot.pattern || ""),
        rule: foot.rule || "سالمة"
      }));
      const makeHemistich = side => feet.map((foot, index) => ({
        ...foot,
        side,
        position: index
      }));
      return {
        key: meter.key,
        name: meter.name,
        feet,
        sadrFeet: makeHemistich("sadr"),
        ajuzFeet: makeHemistich("ajuz")
      };
    })
    .filter(meter => meter.name && meter.feet.length > 0
      && meter.feet.every(foot => foot && /^[01]+$/.test(foot.pattern))
      && meter.sadrFeet.every(foot => foot && /^[01]+$/.test(foot.pattern))
      && meter.ajuzFeet.every(foot => foot && /^[01]+$/.test(foot.pattern)));
}

export function getMatrixFootLetterUnits(foot) {
  if (!foot || !/^[01]+$/.test(String(foot.pattern || ""))) return [];
  const vocalization = getProsodyFootVocalization(foot.key);
  const letters = Array.isArray(foot.letters)
    ? foot.letters
    : splitProsodyFootLetters(foot.vocalized || vocalization?.vocalized || "");
  if (!letters.length || letters.length !== String(foot.pattern).length) return [];
  return letters.map((glyph, index) => Object.freeze({
    glyph,
    symbol: foot.pattern[index] === "1" ? "1" : "0",
    index
  }));
}

export function getMatrixMeterLetterGroups(meter) {
  if (!meter) return [];
  return [
    {
      key: "sadr",
      label: "الصدر",
      feet: (meter.sadrFeet || []).map(foot => ({
        key: foot.key, variantKey: foot.variantKey || null,
        name: foot.name, vocalized: foot.vocalized, letters: foot.letters,
        pattern: foot.pattern, rule: foot.rule || "سالمة",
        units: getMatrixFootLetterUnits(foot)
      }))
    },
    {
      key: "ajuz",
      label: "العجز",
      feet: (meter.ajuzFeet || []).map(foot => ({
        key: foot.key, variantKey: foot.variantKey || null,
        name: foot.name, vocalized: foot.vocalized, letters: foot.letters,
        pattern: foot.pattern, rule: foot.rule || "سالمة",
        units: getMatrixFootLetterUnits(foot)
      }))
    }
  ];
}

export const MATRIX_ARABIC_LETTERS = Object.freeze([
  "ا","ب","ت","ث","ج","ح","خ","د","ذ","ر","ز","س","ش","ص",
  "ض","ط","ظ","ع","غ","ف","ق","ك","ل","م","ن","ه","و","ي"
]);
export const MATRIX_ARABIC_HAMZA_FORMS = Object.freeze(["ء","أ","إ","ؤ","ئ","ى","آ"]);
const MATRIX_HARAKAT = Object.freeze({ fatha: "َ", damma: "ُ", kasra: "ِ", sukun: "ْ" });
const MATRIX_TANWEEN = Object.freeze({ fathatan: "ً", dammatan: "ٌ", kasratan: "ٍ" });
const MATRIX_SHADDA_MARKS = Object.freeze({
  "shadda-fatha": "َ", "shadda-damma": "ُ", "shadda-kasra": "ِ",
  "shadda-fathatan": "ً", "shadda-dammatan": "ٌ", "shadda-kasratan": "ٍ"
});
export const MATRIX_ARABIC_MARK_OPTIONS = Object.freeze([
  { key: "fatha", label: "َ فتحة" }, { key: "damma", label: "ُ ضمة" },
  { key: "kasra", label: "ِ كسرة" }, { key: "sukun", label: "ْ سكون" },
  { key: "shadda-fatha", label: "ّ + فتحة" },
  { key: "shadda-damma", label: "ّ + ضمة" },
  { key: "shadda-kasra", label: "ّ + كسرة" },
  { key: "fathatan", label: "تنوين فتح" },
  { key: "dammatan", label: "تنوين ضم" },
  { key: "kasratan", label: "تنوين كسر" },
  { key: "shadda-fathatan", label: "ّ + تنوين فتح" },
  { key: "shadda-dammatan", label: "ّ + تنوين ضم" },
  { key: "shadda-kasratan", label: "ّ + تنوين كسر" },
  { key: "madd", label: "مد" }
]);

export function isMatrixMaddContextValid(letter, previousGlyph) {
  if (String(letter || "") === "آ") return true;
  const requiredMark = ({ "ا": "َ", "ى": "َ", "و": "ُ", "ي": "ِ" })[String(letter || "")];
  if (!requiredMark || !previousGlyph) return false;
  const previous = String(previousGlyph).normalize("NFC");
  return previous.includes(requiredMark) && !previous.includes("ْ");
}

export function composeMatrixMeterLetterEntry(letter, mark) {
  const base = String(letter || "");
  if (!MATRIX_ARABIC_LETTERS.includes(base) && !MATRIX_ARABIC_HAMZA_FORMS.includes(base)) return [];
  if (base === "آ") return [{ glyph: "أَ", symbol: "1" }, { glyph: "ا", symbol: "0" }];
  if (mark === "madd") {
    if (base === "ا" || base === "ى") return [{ glyph: base, symbol: "0" }];
    if (base === "و" || base === "ي") return [{ glyph: base + "ْ", symbol: "0" }];
    return [];
  }
  if (Object.hasOwn(MATRIX_SHADDA_MARKS, mark)) {
    const attachedMark = MATRIX_SHADDA_MARKS[mark];
    const units = [
      { glyph: base + "ْ", symbol: "0" },
      { glyph: base + "ّ" + attachedMark, symbol: "1" }
    ];
    if (mark.endsWith("tan")) units.push({ glyph: "نْ", symbol: "0" });
    return units;
  }
  const tanween = MATRIX_TANWEEN[mark];
  if (tanween) return [
    { glyph: base + tanween, symbol: "1" },
    { glyph: "نْ", symbol: "0" }
  ];
  const haraka = MATRIX_HARAKAT[mark];
  if (!haraka) return [];
  return [{ glyph: base + haraka, symbol: mark === "sukun" ? "0" : "1" }];
}

export function getMatrixMeterCampaignProgress(meters, completedKeys = []) {
  const list = Array.isArray(meters) ? meters : [];
  const completed = completedKeys instanceof Set
    ? completedKeys
    : new Set(Array.isArray(completedKeys) ? completedKeys : []);
  const completedCount = list.reduce((count, meter) => count + (completed.has(meter.key) ? 1 : 0), 0);
  const nextMeterIndex = list.findIndex(meter => !completed.has(meter.key));
  return Object.freeze({
    completedCount,
    totalCount: list.length,
    nextMeterIndex,
    isComplete: list.length > 0 && nextMeterIndex === -1
  });
}

export function getMatrixMeterScansionLines(meter) {
  if (!meter) return [];
  return [
    {
      key: "sadr",
      label: "الصدر",
      pattern: (meter.sadrFeet || []).map(foot => formatMatrixPatternForArabic(foot.pattern)).join(" · ")
    },
    {
      key: "ajuz",
      label: "العجز",
      pattern: (meter.ajuzFeet || []).map(foot => formatMatrixPatternForArabic(foot.pattern)).join(" · ")
    }
  ];
}

function shuffle(items, random = Math.random) {
  const result = items.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function node(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined && text !== null) item.textContent = String(text);
  return item;
}

function action(label, className, dataName, dataValue) {
  const button = node("button", className, label);
  button.type = "button";
  if (dataName) button.dataset[dataName] = String(dataValue);
  return button;
}

function createMatrixLettersIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 30 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  [["ب",2],["ت",11],["ث",20]].forEach(([glyph,x]) => {
    const tile = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    tile.setAttribute("x", String(x)); tile.setAttribute("y", "3");
    tile.setAttribute("width", "8"); tile.setAttribute("height", "18");
    tile.setAttribute("rx", "2.5"); tile.setAttribute("fill", "none");
    tile.setAttribute("stroke", "currentColor"); tile.setAttribute("stroke-width", "1.2");
    const letter = document.createElementNS("http://www.w3.org/2000/svg", "text");
    letter.setAttribute("x", String(x+4)); letter.setAttribute("y", "15");
    letter.setAttribute("text-anchor", "middle"); letter.setAttribute("font-size", "8");
    letter.setAttribute("font-weight", "800"); letter.setAttribute("fill", "currentColor");
    letter.textContent = glyph;
    svg.append(tile, letter);
  });
  const wrap = node("span", "matrix-tab-icon");
  wrap.append(svg);
  return wrap;
}

function symbolName(value) {
  return value === "1" ? "متحرك" : "ساكن";
}

export function mountProsodyMatrix(root) {
  if (!root || root.dataset.mounted === "true") return Boolean(root);
  root.dataset.mounted = "true";
  root.classList.add("anwar-matrix-game");

  const state = {
    stage: "symbols",
    mode: "guided",
    guideIndex: 0,
    tokens: createMatrixTokenDeck(100),
    selectedTokenId: null,
    tokenAnswers: new Map(),
    footIndex: 0,
    footBank: [],
    footDraft: [],
    footSelected: null,
    footSolved: false,
    meterIndex: 0,
    meterGuideIndex: 0,
    meterBank: [], meterGroups: [], meterDraft: [],
    meterActiveSlot: 0, meterKeyboardOpen: false, meterActiveMark: "fatha",
    meterInputMode: "direct", meterBatch: [], meterBatchHistory: [],
    meterUndoStack: [], meterPieceSequence: 0, meterSolved: false,
    meterCompletedKeys: new Set(),
    meterCampaignComplete: false,
    feedback: ""
  };
  const guides = PROSODY_MATRIX_TOKEN_SEEDS.filter(item => item.symbol !== "mixed").slice(0, 8);
  const feet = getMatrixFootChallenges();
  const meters = getMatrixMeterChallenges();

  function prepareFoot() {
    const item = feet[state.footIndex % feet.length];
    state.footBank = shuffle(item.pattern.split("").map((value, index) => ({ id: "foot-piece-" + index, value })));
    state.footDraft = Array(item.pattern.length).fill(null);
    state.footSelected = null;
    state.footSolved = false;
    state.feedback = "";
  }

  function prepareMeter() {
    const item = meters[state.meterIndex];
    if (!item) {
      state.meterBank = []; state.meterGroups = []; state.meterDraft = [];
      state.meterKeyboardOpen = false;
      state.meterActiveMark = "fatha"; 
      state.meterBatch = []; state.meterBatchHistory = []; state.meterUndoStack = [];
      state.meterActiveSlot = 0; state.meterSolved = false; return;
    }
    let slotIndex = 0;
    state.meterGroups = getMatrixMeterLetterGroups(item).map(side => ({
      ...side,
      feet: side.feet.map((foot, footIndex) => ({
        ...foot, footIndex,
        units: foot.units.map(unit => ({ ...unit, side: side.key, sideLabel: side.label,
          footIndex, footName: foot.name, slotIndex: slotIndex++ }))
      }))
    }));
    const units = state.meterGroups.flatMap(side => side.feet.flatMap(foot => foot.units));
    state.meterBank = [];
    state.meterDraft = Array(units.length).fill(null);
    state.meterActiveSlot = 0; state.meterKeyboardOpen = false;
    state.meterActiveMark = "fatha"; state.meterInputMode = "direct"; 
    state.meterBatch = []; state.meterBatchHistory = []; state.meterUndoStack = [];
    state.meterPieceSequence = 0; state.meterSolved = false; state.feedback = "";
  }

  function findNextEmptyMeterSlot(startIndex = 0) {
    for (let i = Math.max(0, startIndex); i < state.meterDraft.length; i += 1) {
      if (!state.meterDraft[i]) return i;
    }
    return state.meterDraft.length;
  }

  function invalidateSolvedMeter() {
    if (!state.meterSolved) return;
    const item = meters[state.meterIndex];
    if (item) state.meterCompletedKeys.delete(item.key);
    state.meterSolved = false;
  }

  function insertMeterUnits(units, startIndex = state.meterActiveSlot) {
    if (!Array.isArray(units) || !units.length || startIndex < 0
      || startIndex + units.length > state.meterDraft.length) return false;
    invalidateSolvedMeter();
    const previous = state.meterDraft.slice(startIndex, startIndex + units.length);
    const ids = [];
    units.forEach((unit, offset) => {
      const piece = { id: "meter-entry-" + (++state.meterPieceSequence),
        glyph: unit.glyph, symbol: unit.symbol };
      state.meterBank.push(piece);
      state.meterDraft[startIndex + offset] = piece.id;
      ids.push(piece.id);
    });
    state.meterUndoStack.push({ startIndex, ids, previous });
    state.meterActiveSlot = findNextEmptyMeterSlot(startIndex + units.length);
    state.feedback = "";
    return true;
  }

  function clearMeterSlot(index) {
    if (index < 0 || index >= state.meterDraft.length) return;
    invalidateSolvedMeter();
    state.meterUndoStack.push({ startIndex: index, ids: [], previous: [state.meterDraft[index]] });
    state.meterDraft[index] = null;
    state.meterActiveSlot = index;
    state.feedback = "";
  }

  function undoMeterEntry() {
    const previous = state.meterUndoStack.pop();
    if (!previous) return;
    invalidateSolvedMeter();
    previous.ids.forEach((id, offset) => {
      const index = previous.startIndex + offset;
      if (state.meterDraft[index] === id) state.meterDraft[index] = previous.previous?.[offset] || null;
    });
    if (!previous.ids.length) {
      previous.previous?.forEach((oldId, offset) => {
        state.meterDraft[previous.startIndex + offset] = oldId || null;
      });
    }
    state.meterActiveSlot = previous.startIndex;
    state.feedback = "";
  }

    function header() {
    const bar = node("div", "matrix-head");
    const stages = node("div", "matrix-stage-tabs");
    [
      ["symbols","الحروف"],["feet","التفعيلات"],["meters","البحور"]
    ].forEach(([key,label]) => {
      const button = action("", "matrix-tab" + (state.stage === key ? " is-active" : ""), "matrixStage", key);
      if (key === "symbols") button.append(createMatrixLettersIcon());
      button.append(node("span", "", label));
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(state.stage === key));
      stages.append(button);
    });
    const modes = node("div", "matrix-mode-tabs");
    [["guided","تلقائي"],["manual","يدوي"]].forEach(([key,label]) => {
      const button = action(label, "matrix-mode" + (state.mode === key ? " is-active" : ""), "matrixMode", key);
      button.setAttribute("aria-pressed", String(state.mode === key));
      modes.append(button);
    });
    const restart = action("↻", "matrix-restart", "matrixRestart", "1");
    restart.setAttribute("aria-label", "إعادة الجولة");
    restart.title = "إعادة الجولة";
    bar.append(stages, modes, restart);
    return bar;
  }

  function feedbackPanel(tokenItem, answer, guided = false) {
    const panel = node("section", "matrix-explain");
    const question = guided
      ? "لماذا هذا الحرف " + symbolName(tokenItem.symbol) + "؟"
      : answer.chosen === tokenItem.symbol
        ? "لماذا اخترت " + (answer.chosen === "1" ? "/؟" : "0؟")
        : "لماذا الرمز الصحيح " + (tokenItem.symbol === "1" ? "/؟" : "0؟");
    panel.append(node("strong", "matrix-why", question));
    panel.append(node("p", "matrix-why-copy", tokenItem.why));
    panel.append(node("div", "matrix-context", "المثال: " + tokenItem.context));
    const breakdown = node("div", "matrix-breakdown");
    tokenItem.decomposition.forEach(partItem => {
      const cell = node("span", "matrix-breakdown-cell" + (partItem.glyph === tokenItem.glyph ? " is-focus" : ""));
      cell.append(node("b", "", partItem.glyph), createProsodySymbolRow([partItem.symbol], "matrix-breakdown-symbol"));
      breakdown.append(cell);
    });
    panel.append(breakdown);
    return panel;
  }

  function renderGuidedSymbols() {
    const tokenItem = guides[state.guideIndex % guides.length];
    const content = node("section", "matrix-guided");
    content.append(node("div", "matrix-guided-letter", tokenItem.glyph));
    const pair = createProsodySymbolRow(["1", "0"], "matrix-guided-pair");
    content.append(pair, feedbackPanel(tokenItem, { chosen: tokenItem.symbol }, true));
    const next = action(state.guideIndex >= guides.length - 1 ? "انتقل إلى التدريب اليدوي" : "التالي", "matrix-primary",
      "matrixGuideNext", "1");
    content.append(next);
    return content;
  }

  function renderSymbols() {
    if (state.mode === "guided") return renderGuidedSymbols();
    const content = node("section", "matrix-symbol-stage");
    const done = state.tokenAnswers.size;
    const progress = node("div", "matrix-progress-line");
    const track = node("span", "matrix-progress-track");
    const fill = node("i", "");
    fill.style.width = (done / state.tokens.length * 100) + "%";
    track.append(fill);
    progress.append(track, node("small", "", done.toLocaleString("ar") + " / " + state.tokens.length.toLocaleString("ar")));
    content.append(progress);
    const board = node("div", "matrix-token-board");
    state.tokens.forEach(item => {
      const answer = state.tokenAnswers.get(item.id);
      const button = action("", "matrix-token" + (state.selectedTokenId === item.id ? " is-selected" : "")
        + (answer ? (answer.isCorrect ? " is-correct" : " is-wrong") : ""),
        "matrixToken", item.id);
      button.setAttribute("aria-label", item.glyph + (answer ? "، " + symbolName(item.symbol) : "، لم يُصنّف بعد"));
      button.append(node("span", "matrix-token-letter", item.glyph));
      if (answer) button.append(createProsodySymbolRow([item.symbol], "matrix-token-result-row"));
      board.append(button);
    });
    content.append(board);
    const selected = state.tokens.find(item => item.id === state.selectedTokenId);
    const dock = node("div", "matrix-answer-dock");
    if (selected) {
      const answer = state.tokenAnswers.get(selected.id);
      dock.append(node("strong", "matrix-selected-letter", selected.glyph));
      if (!answer) {
        const choices = node("div", "matrix-answer-choices");
        const moving = action("", "matrix-answer-key", "matrixSymbolAnswer", "1");
        moving.append(createProsodySymbolRow(["1"]));
        const still = action("", "matrix-answer-key", "matrixSymbolAnswer", "0");
        still.append(createProsodySymbolRow(["0"]));
        choices.append(moving, still);
        dock.append(choices);
      } else {
        dock.append(feedbackPanel(selected, answer));
      }
    } else {
      dock.append(node("span", "matrix-empty-dock", " "));
    }
    if (done === state.tokens.length) {
      dock.append(action("التفعيلات", "matrix-primary", "matrixStage", "feet"));
    }
    content.append(dock);
    return content;
  }

  function renderGuidedFoot() {
    const item = feet[state.footIndex % feet.length];
    const content = node("section", "matrix-guided");
    content.append(node("div", "matrix-guided-name", item.name));
    const pattern = createProsodySymbolRow(formatMatrixPatternForArabic(item.pattern), "matrix-pattern-row");
    content.append(pattern, node("p", "matrix-guided-note", item.name + " تتكون من " + item.pattern.length.toLocaleString("ar") + " وحدات صوتية؛ يرمز إلى المتحرك بـ / وإلى الساكن بـ 0."));
    content.append(action(state.footIndex >= feet.length - 1 ? "ابدأ الترتيب اليدوي" : "التالي", "matrix-primary", "matrixGuideFootNext", "1"));
    return content;
  }

  function renderFootManual() {
    const item = feet[state.footIndex % feet.length];
    const content = node("section", "matrix-build-stage");
    content.append(node("div", "matrix-build-target", item.name));
    const slots = node("div", "matrix-build-slots");
    state.footDraft.forEach((pieceId, index) => {
      const piece = state.footBank.find(partItem => partItem.id === pieceId);
      const button = action(piece ? "" : "·", "matrix-build-slot matrix-symbol-build-slot" + (piece ? " is-filled" : ""),
        "matrixFootSlot", index);
      if (piece) button.append(createProsodySymbolRow([piece.value]));
      button.setAttribute("aria-label", "موضع " + (index + 1).toLocaleString("ar"));
      slots.append(button);
    });
    content.append(slots);
    const bank = node("div", "matrix-piece-bank");
    state.footBank.filter(piece => !state.footDraft.includes(piece.id)).forEach(piece => {
      const button = action("", "matrix-piece" + (state.footSelected === piece.id ? " is-selected" : ""),
        "matrixFootPiece", piece.id);
      button.append(createProsodySymbolRow([piece.value]));
      bank.append(button);
    });
    content.append(bank);
    const actions = node("div", "matrix-actions");
    actions.append(action("تحقق", "matrix-primary", "matrixCheckFoot", "1"),
      action("إعادة الخلط", "matrix-secondary", "matrixShuffleFoot", "1"));
    content.append(actions);
    if (state.feedback) content.append(node("p", "matrix-feedback", state.feedback));
    if (state.footSolved) {
      const solved = node("div", "matrix-solved-pattern");
      solved.append(node("strong", "", item.name), createProsodySymbolRow(formatMatrixPatternForArabic(item.pattern)));
      content.append(solved);
      content.append(action("التفعيلة التالية", "matrix-primary", "matrixNextFoot", "1"));
    }
    return content;
  }

  function renderFeet() {
    return state.mode === "guided" ? renderGuidedFoot() : renderFootManual();
  }

  function renderGuidedMeter() {
    const item = meters[state.meterGuideIndex] || meters[0];
    const content = node("section", "matrix-guided");
    const progress = node("div", "matrix-progress-line");
    const track = node("span", "matrix-progress-track");
    const fill = node("i", "");
    fill.style.width = ((state.meterGuideIndex + 1) / meters.length * 100) + "%";
    track.append(fill);
    progress.append(track, node("small", "", "استعراض " + (state.meterGuideIndex + 1).toLocaleString("ar") + " / " + meters.length.toLocaleString("ar")));
    content.append(progress, node("div", "matrix-guided-name", item.name));
    const rows = [
      { label: "الصدر", feet: item.sadrFeet },
      { label: "العجز", feet: item.ajuzFeet }
    ];
    for (const side of rows) {
      const line = node("section", "matrix-guided-meter-side");
      line.append(node("strong", "matrix-meter-side-label", side.label));
      const row = node("div", "matrix-meter-row");
      row.dir = "rtl";
      side.feet.forEach(foot => {
        const card = node("div", "matrix-meter-foot");
        card.append(node("b", "", foot.name),
          createProsodySymbolRow(formatMatrixPatternForArabic(foot.pattern), "matrix-meter-foot-pattern"));
        row.append(card);
      });
      line.append(row);
      content.append(line);
    }
    const note = item.key === "basit"
      ? "نهاية الصدر ونهاية العجز: فَعِلُنْ المخبونة، لا فاعلن السالمة."
      : "هذا هو القالب الأساسي للبحر، ويُنجز التحدي بترتيب الصدر والعجز ثم تقطيعهما.";
    content.append(node("p", "matrix-guided-note", note));
    content.append(action(
      state.meterGuideIndex >= meters.length - 1 ? "ابدأ استخراج البحور الستة عشر" : "البحر التالي",
      "matrix-primary", "matrixGuideMeterNext", "1"
    ));
    return content;
  }

  function renderMeterManual() {
    const campaign = getMatrixMeterCampaignProgress(meters, state.meterCompletedKeys);
    if (state.meterCampaignComplete || campaign.isComplete) {
      state.meterCampaignComplete = true;
      const content = node("section", "matrix-build-stage");
      content.append(node("div", "matrix-build-target", "أتممت البحور الستة عشر"),
        node("p", "matrix-guided-note", "استخرجت وحدات الحروف والحركات والسواكن، وبنيت تفعيلات الصدر والعجز في جميع المراحل."));
      const completed = node("div", "matrix-meter-bank");
      meters.forEach((meter, index) => {
        const card = node("div", "matrix-meter-piece");
        card.append(node("b", "", (index + 1).toLocaleString("ar") + " · " + meter.name),
          node("small", "", "مكتمل")); completed.append(card);
      });
      content.append(completed, action("إعادة التحدي من البداية", "matrix-primary", "matrixRestartMeters", "1"));
      return content;
    }
    const item = meters[state.meterIndex] || meters[campaign.nextMeterIndex] || meters[0];
    state.meterIndex = meters.indexOf(item);
    const content = node("section", "matrix-build-stage");
    const progress = node("div", "matrix-progress-line"), track = node("span", "matrix-progress-track"), fill = node("i", "");
    fill.style.width = (campaign.completedCount / campaign.totalCount * 100) + "%";
    track.append(fill);
    progress.append(track, node("small", "", "المستوى " + (state.meterIndex + 1).toLocaleString("ar")
      + " من " + meters.length.toLocaleString("ar") + " · أُنجز " + campaign.completedCount.toLocaleString("ar")));
    content.append(progress, node("div", "matrix-build-target", item.name));

    for (const side of state.meterGroups) {
      const group = node("section", "matrix-meter-side");
      group.append(node("strong", "matrix-meter-side-label", side.label));
      const row = node("div", "matrix-meter-letter-groups");
      side.feet.forEach((foot, footIndex) => {
        const card = node("div", "matrix-meter-letter-group");
        card.append(node("small", "matrix-meter-letter-index", "التفعيلة " + (footIndex + 1).toLocaleString("ar")));
        const slots = node("div", "matrix-meter-letter-slots");
        foot.units.forEach((unit, unitIndex) => {
          const piece = state.meterBank.find(entry => entry.id === state.meterDraft[unit.slotIndex]);
          const button = action(piece ? piece.glyph : "·",
            "matrix-build-slot matrix-meter-letter-slot" + (piece ? " is-filled" : "")
              + (state.meterActiveSlot === unit.slotIndex ? " is-active" : ""),
            "matrixMeterSlot", unit.slotIndex);
          button.setAttribute("aria-label", side.label + "، التفعيلة "
            + (footIndex + 1).toLocaleString("ar") + "، الوحدة " + (unitIndex + 1).toLocaleString("ar"));
          button.setAttribute("aria-pressed", String(state.meterActiveSlot === unit.slotIndex));
          slots.append(button);
        });
        card.append(slots); row.append(card);
      });
      group.append(row); content.append(group);
    }

    if (!state.meterKeyboardOpen) {
      content.append(node("p", "matrix-guided-note",
        "اضغط على أي مربع لفتح لوحة الحروف. بعد اختيار الحرف وحركته ينتقل المؤشر تلقائيًا إلى المربع التالي."));
      content.append(action("افتح لوحة الحروف", "matrix-primary", "matrixOpenMeterKeyboard", "1"));
    } else {
      const keyboard = node("section", "matrix-meter-keyboard");
      const head = node("div", "matrix-meter-keyboard-head");
      head.append(node("strong", "", "لوحة الحروف العربية"),
        node("small", "", state.meterActiveSlot < state.meterDraft.length
          ? "موضع الإدخال " + (state.meterActiveSlot + 1).toLocaleString("ar") : "اكتملت الخانات"));
      keyboard.append(head);
      const modes = node("div", "matrix-meter-input-modes");
      modes.append(action("إدخال متتابع", "matrix-meter-mode" + (state.meterInputMode === "direct" ? " is-active" : ""),
        "matrixMeterInputMode", "direct"),
        action("تحديد دفعة", "matrix-meter-mode" + (state.meterInputMode === "batch" ? " is-active" : ""),
          "matrixMeterInputMode", "batch"));
      keyboard.append(modes);

      const activeMark = MATRIX_ARABIC_MARK_OPTIONS.find(mark => mark.key === state.meterActiveMark);
      keyboard.append(node("div", "matrix-meter-mark-label",
        state.meterActiveMark === "madd"
          ? "المد: الألف بعد الفتحة، والواو بعد الضمة، والياء بعد الكسرة."
          : "العلامة المختارة: " + (activeMark ? activeMark.label : "فتحة")));
      const marks = node("div", "matrix-meter-mark-grid");
      MATRIX_ARABIC_MARK_OPTIONS.forEach(mark => {
        const button = action(mark.label,
          "matrix-meter-mark-key" + (state.meterActiveMark === mark.key ? " is-active" : ""),
          "matrixMeterMark", mark.key);
        button.setAttribute("aria-pressed", String(state.meterActiveMark === mark.key));
        marks.append(button);
      });
      keyboard.append(marks);

      const letters = node("div", "matrix-meter-letter-grid");
      MATRIX_ARABIC_LETTERS.forEach(letter => {
        const units = composeMatrixMeterLetterEntry(letter, state.meterActiveMark);
        const preview = state.meterActiveMark.startsWith("shadda-")
          ? letter + "ّ" + (MATRIX_SHADDA_MARKS[state.meterActiveMark] || "")
          : units.map(unit => unit.glyph).join("");
        const key = action(preview || letter, "matrix-meter-letter-key", "matrixMeterLetter", letter);
        key.disabled = !units.length;
        key.setAttribute("aria-label", "إدراج الحرف " + letter);
        letters.append(key);
      });
      keyboard.append(letters);

      const hamzas = node("div", "matrix-meter-special-letters");
      MATRIX_ARABIC_HAMZA_FORMS.forEach(letter => {
        const units = composeMatrixMeterLetterEntry(letter, state.meterActiveMark);
        const preview = state.meterActiveMark.startsWith("shadda-")
          ? letter + "ّ" + (MATRIX_SHADDA_MARKS[state.meterActiveMark] || "")
          : units.map(unit => unit.glyph).join("");
        const key = action(preview || letter, "matrix-meter-special-key", "matrixMeterLetter", letter);
        key.disabled = !units.length;
        key.setAttribute("aria-label", "إدراج الحرف " + letter);
        hamzas.append(key);
      });
      keyboard.append(hamzas);

      if (state.meterInputMode === "batch") {
        const tray = node("div", "matrix-meter-batch-tray");
        tray.append(node("small", "", "الحروف المختارة للدفعة"));
        const preview = node("div", "matrix-meter-batch-preview"), pending = state.meterBatch.flat();
        pending.forEach(unit => preview.append(node("span", "", unit.glyph)));
        if (!pending.length) preview.append(node("span", "is-empty", "لم تحدد حروفًا بعد"));
        tray.append(preview);
        const actions = node("div", "matrix-actions");
        actions.append(action("إدراج الدفعة (" + pending.length.toLocaleString("ar") + ")",
          "matrix-primary", "matrixApplyMeterBatch", "1"),
          action("تراجع عن آخر اختيار", "matrix-secondary", "matrixUndoMeterBatch", "1"),
          action("مسح الدفعة", "matrix-secondary", "matrixClearMeterBatch", "1"));
        tray.append(actions); keyboard.append(tray);
      } else {
        const actions = node("div", "matrix-actions");
        actions.append(action("تراجع", "matrix-secondary", "matrixUndoMeterInput", "1"),
          action("مسح الخانة الحالية", "matrix-secondary", "matrixClearMeterSlot", "1"));
        keyboard.append(actions);
      }
      const finish = node("div", "matrix-actions");
      finish.append(action("تحقق من التقطيع", "matrix-primary", "matrixCheckMeter", "1"),
        action("إعادة المحاولة", "matrix-secondary", "matrixResetMeterInput", "1"),
        action("إخفاء لوحة الحروف", "matrix-secondary", "matrixCloseMeterKeyboard", "1"));
      keyboard.append(finish); content.append(keyboard);
    }

    if (state.feedback) content.append(node("p", "matrix-feedback", state.feedback));
    if (state.meterSolved) {
      const result = node("div", "matrix-solved-lines");
      state.meterGroups.forEach(side => {
        const line = node("div", "matrix-solved-line");
        line.append(node("strong", "matrix-solved-side", side.label),
          node("code", "matrix-solved-pattern-text", side.feet.map(foot => foot.name).join(" · ")));
        result.append(line);
      });
      getMatrixMeterScansionLines(item).forEach(side => {
        const line = node("div", "matrix-solved-line");
        const patternGroup = node("div", "matrix-solved-pattern-group");
        side.pattern.split(" · ").forEach(pattern =>
          patternGroup.append(createProsodySymbolRow(pattern, "matrix-solved-pattern")));
        line.append(node("strong", "matrix-solved-side", side.label + " · الرموز"), patternGroup);
        result.append(line);
      });
      content.append(result, action(campaign.completedCount >= campaign.totalCount ? "إتمام التحدي" : "البحر التالي",
        "matrix-primary", "matrixNextMeter", "1"));
    }
    return content;
  }

  function renderMeters() {
    return state.mode === "guided" ? renderGuidedMeter() : renderMeterManual();
  }

  function render(options = {}) {
    // Keep the active work position when a key press rebuilds the matrix DOM.
    const previousStage = root.querySelector(".matrix-build-stage");
    const previousScroll = previousStage ? {
      top: previousStage.scrollTop,
      left: previousStage.scrollLeft,
      atBottom: previousStage.scrollHeight - previousStage.clientHeight - previousStage.scrollTop <= 56
    } : null;
    const rootScroll = { top: root.scrollTop, left: root.scrollLeft };
    const pageScroll = typeof window !== "undefined"
      ? { top: window.scrollY, left: window.scrollX } : null;

    const bar = header();
    const content = node("div", "matrix-content");
    if (state.stage === "symbols") content.append(renderSymbols());
    else if (state.stage === "feet") content.append(renderFeet());
    else content.append(renderMeters());
    root.replaceChildren(bar, content);
    if (state.stage === "feet" && !state.footBank.length) prepareFoot();
    if (state.stage === "meters" && !state.meterGroups.length) prepareMeter();

    const restoreScroll = () => {
      const nextStage = root.querySelector(".matrix-build-stage");
      if (nextStage && previousScroll) {
        if (options.scrollToKeyboard && state.stage === "meters" && state.mode === "manual") {
          nextStage.scrollTop = nextStage.scrollHeight;
        } else {
          nextStage.scrollLeft = previousScroll.left;
          nextStage.scrollTop = previousScroll.atBottom
            ? nextStage.scrollHeight
            : Math.min(previousScroll.top, Math.max(0, nextStage.scrollHeight - nextStage.clientHeight));
        }
      }
      root.scrollLeft = rootScroll.left;
      root.scrollTop = rootScroll.top;
      if (pageScroll && typeof window !== "undefined" && typeof window.scrollTo === "function"
        && (window.scrollX !== pageScroll.left || window.scrollY !== pageScroll.top)) {
        window.scrollTo(pageScroll.left, pageScroll.top);
      }
    };
    restoreScroll();
    // A second restoration handles mobile browser focus/layout adjustments after the click.
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        restoreScroll();
        requestAnimationFrame(restoreScroll);
      });
    }
  }

  root.addEventListener("click", event => {
    const target = event.target.closest("button");
    if (!target || !root.contains(target)) return;

    if (target.dataset.matrixStage) {
      state.stage = target.dataset.matrixStage;
      if (state.stage === "feet" && !state.footBank.length) prepareFoot();
      if (state.stage === "meters" && !state.meterGroups.length) prepareMeter();
      render(); return;
    }
    if (target.dataset.matrixMode) {
      state.mode = target.dataset.matrixMode;
      state.selectedTokenId = null;
      state.footSelected = null;
      if (state.stage === "meters" && state.mode === "manual") {
        const progress = getMatrixMeterCampaignProgress(meters, state.meterCompletedKeys);
        if (progress.isComplete) {
          state.meterCampaignComplete = true;
        } else if (state.meterIndex !== progress.nextMeterIndex || !state.meterGroups.length) {
          state.meterIndex = progress.nextMeterIndex;
          prepareMeter();
        }
      }
      render(); return;
    }
    if (target.dataset.matrixRestart) {
      state.guideIndex = 0;
      state.meterGuideIndex = 0;
      state.tokens = createMatrixTokenDeck(100);
      state.tokenAnswers.clear(); state.selectedTokenId = null;
      state.footIndex = 0; prepareFoot();
      state.meterIndex = 0;
      state.meterCompletedKeys.clear();
      state.meterCampaignComplete = false;
      prepareMeter();
      state.feedback = "";
      render(); return;
    }
    if (target.dataset.matrixGuideNext) {
      if (state.guideIndex >= guides.length - 1) {
        state.mode = "manual"; state.guideIndex = 0;
      } else state.guideIndex += 1;
      render(); return;
    }
    if (target.dataset.matrixGuideFootNext) {
      if (state.footIndex < feet.length - 1) state.footIndex += 1;
      else state.mode = "manual";
      prepareFoot(); render(); return;
    }
    if (target.dataset.matrixGuideMeterNext) {
      if (state.meterGuideIndex < meters.length - 1) {
        state.meterGuideIndex += 1;
      } else {
        state.mode = "manual";
        const progress = getMatrixMeterCampaignProgress(meters, state.meterCompletedKeys);
        if (progress.isComplete) {
          state.meterCampaignComplete = true;
        } else {
          state.meterIndex = progress.nextMeterIndex;
          prepareMeter();
        }
      }
      render(); return;
    }
    if (target.dataset.matrixToken) {
      state.selectedTokenId = target.dataset.matrixToken;
      render(); return;
    }
    if (target.dataset.matrixSymbolAnswer) {
      const item = state.tokens.find(entry => entry.id === state.selectedTokenId);
      if (item && !state.tokenAnswers.has(item.id)) {
        const chosen = target.dataset.matrixSymbolAnswer;
        state.tokenAnswers.set(item.id, { chosen, isCorrect: chosen === item.symbol });
        render();
      }
      return;
    }
    if (target.dataset.matrixFootPiece) {
      state.footSelected = target.dataset.matrixFootPiece;
      state.feedback = "";
      render(); return;
    }
    if (target.dataset.matrixFootSlot !== undefined) {
      const index = Number(target.dataset.matrixFootSlot);
      if (state.footDraft[index]) {
        state.footDraft[index] = null;
      } else if (state.footSelected) {
        state.footDraft[index] = state.footSelected;
        state.footSelected = null;
      }
      state.feedback = "";
      render(); return;
    }
    if (target.dataset.matrixCheckFoot) {
      const item = feet[state.footIndex % feet.length];
      const values = state.footDraft.map(id => state.footBank.find(piece => piece.id === id)?.value || "");
      state.footSolved = values.join("") === item.pattern;
      state.feedback = state.footSolved ? "صحيح" : "أعد النظر في ترتيب المتحركات والسواكن.";
      render(); return;
    }
    if (target.dataset.matrixShuffleFoot) {
      prepareFoot(); render(); return;
    }
    if (target.dataset.matrixNextFoot) {
      state.footIndex = (state.footIndex + 1) % feet.length;
      prepareFoot(); render(); return;
    }
    if (target.dataset.matrixMeterSlot !== undefined) {
      state.meterActiveSlot = Number(target.dataset.matrixMeterSlot);
      invalidateSolvedMeter();
      state.meterKeyboardOpen = true;
      state.feedback = "";
      render({ scrollToKeyboard: true }); return;
    }
    if (target.dataset.matrixOpenMeterKeyboard) {
      state.meterKeyboardOpen = true;
      render({ scrollToKeyboard: true });
      return;
    }
    if (target.dataset.matrixCloseMeterKeyboard) {
      state.meterKeyboardOpen = false; render(); return;
    }
    if (target.dataset.matrixMeterInputMode) {
      state.meterInputMode = target.dataset.matrixMeterInputMode;
      state.feedback = "";
      render(); return;
    }
    if (target.dataset.matrixMeterMark) {
      state.meterActiveMark = target.dataset.matrixMeterMark;
      state.feedback = "";
      render(); return;
    }
    if (target.dataset.matrixMeterLetter) {
      const letter = target.dataset.matrixMeterLetter;
      const units = composeMatrixMeterLetterEntry(letter, state.meterActiveMark);
      if (state.meterActiveMark === "madd") {
        const previousPiece = state.meterInputMode === "batch"
          ? state.meterBatch.flat().at(-1)
          : state.meterBank.find(piece => piece.id === state.meterDraft[state.meterActiveSlot - 1]);
        if (!isMatrixMaddContextValid(letter, previousPiece?.glyph)) {
          state.feedback = "لا يصح هذا المد هنا؛ راعِ حركة الحرف السابق: فتحة مع الألف، وضمة مع الواو، وكسرة مع الياء.";
          render(); return;
        }
      }
      if (!units.length) {
        state.feedback = state.meterActiveMark === "madd"
          ? "المد يُستخدم مع الألف أو الواو أو الياء."
          : "اختر حركة صريحة للحرف، أو حركة مع الشدة إذا كان الحرف مشددًا.";
      } else if (state.meterInputMode === "batch") {
        state.meterBatch.push(units);
        state.meterBatchHistory.push(units.length);
        state.feedback = "";
      } else if (!insertMeterUnits(units, state.meterActiveSlot)) {
        state.feedback = "لا توجد خانات كافية ابتداءً من هذا الموضع.";
      }
      render(); return;
    }
    if (target.dataset.matrixApplyMeterBatch) {
      const units = state.meterBatch.flat();
      if (!units.length) state.feedback = "اختر الحروف التي تريد إدراجها أولًا.";
      else if (!insertMeterUnits(units, state.meterActiveSlot))
        state.feedback = "عدد وحدات الدفعة أكبر من الخانات المتبقية ابتداءً من هذا الموضع.";
      else { state.meterBatch = []; state.meterBatchHistory = []; }
      render(); return;
    }
    if (target.dataset.matrixUndoMeterBatch) {
      if (state.meterBatchHistory.pop()) state.meterBatch.pop();
      state.feedback = ""; render(); return;
    }
    if (target.dataset.matrixClearMeterBatch) {
      state.meterBatch = []; state.meterBatchHistory = []; state.feedback = ""; render(); return;
    }
    if (target.dataset.matrixUndoMeterInput) { undoMeterEntry(); render(); return; }
    if (target.dataset.matrixClearMeterSlot) { clearMeterSlot(state.meterActiveSlot); render(); return; }
    if (target.dataset.matrixResetMeterInput) {
      invalidateSolvedMeter(); state.meterDraft.fill(null);
      state.meterBatch = []; state.meterBatchHistory = []; state.meterUndoStack = [];
       state.meterActiveSlot = 0;  state.feedback = "";
      render(); return;
    }
    if (target.dataset.matrixCheckMeter) {
      const item = meters[state.meterIndex];
      const expected = state.meterGroups.flatMap(side =>
        side.feet.flatMap(foot => foot.units)
      );
      const placed = state.meterDraft.map(id => state.meterBank.find(piece => piece.id === id));
      state.meterSolved = expected.length === placed.length
        && placed.every(Boolean)
        && expected.every((unit, index) => {
          const piece = placed[index];
          return piece && piece.glyph === unit.glyph && piece.symbol === unit.symbol;
        });
      if (state.meterSolved) state.meterCompletedKeys.add(item.key);
      else state.meterCompletedKeys.delete(item.key);
      state.feedback = state.meterSolved
        ? "صحيح؛ اكتمل بناء الصدر والعجز حرفًا وحركةً وسكونًا."
        : "راجع الحروف والحركات والسواكن في مواضعها.";
      if (state.meterSolved) {
        state.meterKeyboardOpen = false; 
        state.meterBatch = []; state.meterBatchHistory = [];
      }
      render(); return;
    }
    if (target.dataset.matrixShuffleMeter) {
      const item = meters[state.meterIndex];
      if (state.meterSolved && item) state.meterCompletedKeys.delete(item.key);
      prepareMeter(); render(); return;
    }
    if (target.dataset.matrixNextMeter) {
      if (!state.meterSolved) return;
      const progress = getMatrixMeterCampaignProgress(meters, state.meterCompletedKeys);
      if (progress.isComplete) {
        state.meterCampaignComplete = true;
      } else {
        state.meterIndex = progress.nextMeterIndex;
        prepareMeter();
      }
      render(); return;
    }
    if (target.dataset.matrixRestartMeters) {
      state.mode = "manual";
      state.meterGuideIndex = 0;
      state.meterIndex = 0;
      state.meterCompletedKeys.clear();
      state.meterCampaignComplete = false;
      prepareMeter();
      render(); return;
    }
  });

  render();
  return true;
}

import {
  METER_CATALOG,
  FOOT_CATALOG,
  getMeterFootTrainingVariants
} from "./anwar-prosody-scanner.js";
import { PROSODY_RULE_SOURCES } from "./anwar-meter-grammar.js";

export const PROSODY_METER_CHANGE_SECONDS = 33;
export const PROSODY_METER_CHANGE_ROUND_SIZE = 6;

export const ORIGINAL_PROSODY_METER_KEYS = Object.freeze([
  "tawil", "madid", "basit", "wafir", "kamil", "hazaj", "rajaz", "ramal",
  "saree", "munsarih", "khafif", "mudari", "muqtadib", "mujtath",
  "mutaqarib", "mutadarik"
]);

const BASE_METERS = Object.freeze(
  ORIGINAL_PROSODY_METER_KEYS.map(key => METER_CATALOG.find(item => item.key === key)).filter(Boolean)
);
const BASE_METER_BY_KEY = new Map(BASE_METERS.map(item => [item.key, item]));
const getBaseMeterKey = key => ORIGINAL_PROSODY_METER_KEYS.find(base =>
  key === base || key.startsWith(base + "-")
) || null;

const EDIT_DELETE = "delete";
const SYMBOL_CHOICES = Object.freeze([
  Object.freeze({ value: "1", label: "متحرك /" }),
  Object.freeze({ value: "0", label: "ساكن 0" }),
  Object.freeze({ value: EDIT_DELETE, label: "حذف" })
]);

export function deriveMeterChangeEditScript(source, target) {
  if (!/^[01]+$/u.test(source) || !/^[01]+$/u.test(target) || source === target) return [];
  const rows = source.length + 1;
  const cols = target.length + 1;
  const dp = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let i = 0; i < rows; i += 1) dp[i][0] = i;
  for (let j = 0; j < cols; j += 1) dp[0][j] = j;

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const substitutionCost = source[i - 1] === target[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + substitutionCost
      );
    }
  }

  // If repeated symbols create multiple equally short alignments, do not
  // guess which original position changed. Meter rules need exact locations.
  const ways = Array.from({ length: rows }, () => Array(cols).fill(0));
  ways[0][0] = 1;
  for (let i = 1; i < rows; i += 1) ways[i][0] = 1;
  for (let j = 1; j < cols; j += 1) ways[0][j] = 1;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const best = dp[i][j];
      const substitutionCost = source[i - 1] === target[j - 1] ? 0 : 1;
      let count = 0;
      if (dp[i - 1][j] + 1 === best) count += ways[i - 1][j];
      if (dp[i][j - 1] + 1 === best) count += ways[i][j - 1];
      if (dp[i - 1][j - 1] + substitutionCost === best) count += ways[i - 1][j - 1];
      ways[i][j] = Math.min(2, count);
    }
  }
  if (ways[source.length][target.length] > 1) return [];

  const reversed = [];
  let i = source.length;
  let j = target.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && source[i - 1] === target[j - 1]
        && dp[i][j] === dp[i - 1][j - 1]) {
      reversed.push(Object.freeze({ type: "keep", sourceIndex: i - 1, symbol: source[i - 1] }));
      i -= 1;
      j -= 1;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      reversed.push(Object.freeze({
        type: "replace", sourceIndex: i - 1, before: source[i - 1], value: target[j - 1]
      }));
      i -= 1;
      j -= 1;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      reversed.push(Object.freeze({
        type: "delete", sourceIndex: i - 1, before: source[i - 1], value: EDIT_DELETE
      }));
      i -= 1;
    } else {
      reversed.push(Object.freeze({ type: "insert", sourceIndex: i, value: target[j - 1] }));
      j -= 1;
    }
  }
  return Object.freeze(reversed.reverse());
}

export function createMeterChangeEditScriptFromIndexedChanges(source, changes) {
  if (!/^[01]+$/u.test(source) || !Array.isArray(changes) || !changes.length) return [];
  const byIndex = new Map();
  for (const change of changes) {
    if (!change || !Number.isInteger(change.index)
        || change.index < 0 || change.index >= source.length
        || byIndex.has(change.index)) return [];
    if (change.type !== "delete" && change.type !== "replace") return [];
    if (change.type === "replace" && change.value !== "1" && change.value !== "0") return [];
    byIndex.set(change.index, change);
  }

  const operations = [];
  for (let index = 0; index < source.length; index += 1) {
    const change = byIndex.get(index);
    if (!change) {
      operations.push(Object.freeze({
        type: "keep", sourceIndex: index, symbol: source[index]
      }));
    } else if (change.type === "delete") {
      operations.push(Object.freeze({
        type: "delete", sourceIndex: index, before: source[index], value: EDIT_DELETE
      }));
    } else {
      operations.push(Object.freeze({
        type: "replace", sourceIndex: index, before: source[index], value: change.value
      }));
    }
  }
  return Object.freeze(operations);
}

export function applyMeterChangeEditScript(source, operations, answers = null) {
  let cursor = 0;
  let editIndex = 0;
  let output = "";
  for (const operation of operations) {
    if (operation.type === "keep") {
      output += source[cursor] ?? "";
      cursor += 1;
      continue;
    }
    const value = answers ? answers[editIndex] : operation.value;
    editIndex += 1;
    if (operation.type === "replace") {
      if (value !== EDIT_DELETE && (value === "1" || value === "0")) output += value;
      cursor += 1;
    } else if (operation.type === "delete") {
      cursor += 1;
    } else if (operation.type === "insert") {
      if (value === "1" || value === "0") output += value;
    }
  }
  return output + source.slice(cursor);
}

function hasRecordedEvidence(license) {
  if (!license
      || !Array.isArray(license.sourceIds) || !license.sourceIds.length
      || !Array.isArray(license.evidenceIds) || !license.evidenceIds.length) {
    return false;
  }
  const status = String(license.status || "");
  if (status.includes("provisional")
      || status.includes("disputed")
      || status.includes("not-enabled")) return false;
  return true;
}

export function getRoleEndingOptions(form, role) {
  const position = form.feet.length - 1;
  const footKey = form.feet[position];
  if (!footKey || !["arud", "darb"].includes(role)) return [];
  return getMeterFootTrainingVariants({
    meterKey: form.key,
    footKey,
    position,
    count: form.feet.length,
    role
  }).filter(item => item.location === role && item.actualName && item.pattern)
    .map(item => Object.freeze({
      name: item.actualName,
      pattern: item.pattern,
      rule: item.rule
    }));
}

function makeChallenge(form, baseMeterKey, position, variant, role) {
  const footKey = form.feet[position];
  const foot = FOOT_CATALOG[footKey];
  if (!foot) return null;
  const operations = Array.isArray(variant.editOperations)
    ? createMeterChangeEditScriptFromIndexedChanges(foot.pattern, variant.editOperations)
    : deriveMeterChangeEditScript(foot.pattern, variant.pattern);
  const edits = operations.filter(operation => operation.type !== "keep");
  if (!edits.length || applyMeterChangeEditScript(foot.pattern, operations) !== variant.pattern) return null;
  const sourceTitles = [...new Set(variant.license.sourceIds)]
    .map(sourceId => PROSODY_RULE_SOURCES[sourceId]?.title)
    .filter(Boolean);
  if (!sourceTitles.length) return null;

  const locationLabel = variant.location === "hashw"
    ? "الحشو"
    : variant.location === "arud"
      ? "العروض — آخر تفعيلة في الصدر"
      : variant.location === "darb"
        ? "الضرب — آخر تفعيلة في العجز"
        : "موضع ختامي غير محدد";
  const lastPosition = form.feet.length - 1;
  const sourceFootName = foot.vocalized || foot.name;
  const targetFootName = variant.actualName || sourceFootName;
  const endingOptions = position === lastPosition
    ? [Object.freeze({ name: targetFootName, pattern: variant.pattern, rule: variant.rule })]
    : getRoleEndingOptions(form, role);

  const meterFeet = Object.freeze(form.feet.map((key, index) => {
    const item = FOOT_CATALOG[key];
    const originalName = item?.vocalized || item?.name || key;
    const isTarget = index === position;
    const isEnding = index === lastPosition;
    if (isTarget) {
      return Object.freeze({
        footKey: key,
        footName: targetFootName,
        sourceFootName: originalName,
        pattern: variant.pattern,
        basePattern: item?.pattern || "",
        isTarget: true,
        endingOptions: isEnding ? endingOptions : Object.freeze([])
      });
    }
    if (isEnding && endingOptions.length === 1) {
      return Object.freeze({
        footKey: key,
        footName: endingOptions[0].name,
        sourceFootName: originalName,
        pattern: endingOptions[0].pattern,
        basePattern: item?.pattern || "",
        isTarget: false,
        endingOptions
      });
    }
    if (isEnding && endingOptions.length > 1) {
      return Object.freeze({
        footKey: key,
        footName: role === "arud" ? endingOptions[0].name : "صور الضرب",
        sourceFootName: originalName,
        pattern: "",
        basePattern: item?.pattern || "",
        isTarget: false,
        endingOptions
      });
    }
    return Object.freeze({
      footKey: key,
      footName: originalName,
      sourceFootName: originalName,
      pattern: item?.pattern || "",
      basePattern: item?.pattern || "",
      isTarget: false,
      endingOptions: Object.freeze([])
    });
  }));

  return {
    id: [form.key, position, role, variant.location, variant.rule, variant.pattern].join("|"),
    meterKey: baseMeterKey,
    meterName: BASE_METER_BY_KEY.get(baseMeterKey)?.name || baseMeterKey,
    formKey: form.key,
    formLabel: form.form || (form.key === baseMeterKey ? "الصورة الأصلية" : form.name || "صورة مسجلة"),
    role,
    footKey,
    footName: targetFootName,
    sourceFootName,
    footPosition: position + 1,
    footCount: form.feet.length,
    meterFeet,
    location: variant.location,
    locationLabel,
    basePattern: foot.pattern,
    targetPattern: variant.pattern,
    rule: variant.rule,
    actualName: variant.actualName,
    operations,
    edits: Object.freeze(edits),
    sourceTitles: Object.freeze(sourceTitles),
    evidenceIds: Object.freeze([...variant.license.evidenceIds]),
    sourceIds: Object.freeze([...variant.license.sourceIds]),
    reviewStatus: variant.license.status,
    licenseNote: variant.license.note || "",
    reviewNote: variant.license.reviewNote || "",
    contexts: Object.freeze([role])
  };
}

export function buildProsodyMeterChangeChallenges() {
  const challenges = [];
  for (const form of METER_CATALOG) {
    const baseMeterKey = getBaseMeterKey(form.key);
    if (!baseMeterKey || !Array.isArray(form.feet)) continue;
    for (let position = 0; position < form.feet.length; position += 1) {
      const footKey = form.feet[position];
      for (const role of ["arud", "darb"]) {
        const variants = getMeterFootTrainingVariants({
          meterKey: form.key, footKey, position, count: form.feet.length, role
        });
        for (const variant of variants) {
          if (!hasRecordedEvidence(variant.license)) continue;
          const challenge = makeChallenge(form, baseMeterKey, position, variant, role);
          if (challenge) challenges.push(Object.freeze(challenge));
        }
      }
    }
  }
  return Object.freeze(challenges);
}

export const PROSODY_METER_CHANGE_CHALLENGES = buildProsodyMeterChangeChallenges();

export function getProsodyMeterChangeForms(meterKey) {
  if (!BASE_METER_BY_KEY.has(meterKey)) return [];
  return METER_CATALOG.filter(item => getBaseMeterKey(item.key) === meterKey);
}

export function getProsodyMeterChangeChallengesForForm(meterKey, formKey) {
  return PROSODY_METER_CHANGE_CHALLENGES.filter(item =>
    item.meterKey === meterKey && item.formKey === formKey
  );
}

export function createProsodyMeterChangeRound(meterKey, formKey, random = Math.random, previousFirstId = null) {
  const deck = getProsodyMeterChangeChallengesForForm(meterKey, formKey).slice();
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const sample = Number(random());
    const target = Math.max(0, Math.min(index,
      Math.floor((Number.isFinite(sample) ? sample : 0) * (index + 1))));
    [deck[index], deck[target]] = [deck[target], deck[index]];
  }
  if (deck.length > 1 && previousFirstId && deck[0]?.id === previousFirstId) {
    const sample = Number(random());
    const target = 1 + Math.max(0, Math.min(deck.length - 2,
      Math.floor((Number.isFinite(sample) ? sample : 0) * (deck.length - 1))));
    [deck[0], deck[target]] = [deck[target], deck[0]];
  }
  return Object.freeze(deck.slice(0, PROSODY_METER_CHANGE_ROUND_SIZE));
}

const STYLE_ID = "prosody-meter-change-game-style";
const STYLE_TEXT = [
"#prosody-meter-changes-game{display:grid;gap:16px;color:#263d35}",
"#prosody-meter-changes-game *{box-sizing:border-box}",
".mchg-intro,.mchg-panel,.mchg-question,.mchg-result{background:#fff;border:1px solid #e0e9e3;border-radius:14px;padding:15px}",
".mchg-intro h3{margin:4px 0 7px;font-size:1.12rem;color:#174e3f}",
".mchg-intro p,.mchg-help,.mchg-muted{margin:5px 0;color:#718078;font-size:.84rem;line-height:1.85}",
".mchg-kicker{font-size:.76rem;color:#94753b;font-weight:800}",
".mchg-section-title{margin:0 0 10px;font-size:.94rem;color:#29483d}",
".mchg-meter-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:7px}",
".mchg-meter,.mchg-form,.mchg-action,.mchg-bank button,.mchg-slot,.mchg-next,.mchg-back{border:1px solid #dce7e0;border-radius:9px;background:#fbfdfb;color:#365448;padding:9px 10px;font:inherit;font-size:.83rem;cursor:pointer}",
".mchg-meter{font-weight:800;min-height:43px}",
".mchg-meter.is-active,.mchg-form.is-active{border-color:#398269;background:#e9f4ee;color:#155541;box-shadow:inset 0 0 0 1px #398269}",
".mchg-form-list{display:flex;flex-wrap:wrap;gap:7px}",
".mchg-form{font-weight:750}",
".mchg-form small{display:block;color:#829087;font-size:.7rem;font-weight:500;margin-top:3px}",
".mchg-preview{display:grid;gap:8px;margin-top:10px}",
".mchg-sequence{display:grid;gap:8px;margin-top:10px}",
".mchg-sequence-foot{padding:9px;border:1px solid #e1eae4;border-radius:9px;background:#fff;min-width:0}",
".mchg-sequence-foot.is-target{border-color:#c6a354;background:#fffcf4}",
".mchg-sequence-label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px;color:#64766b;font-size:.76rem}",
".mchg-sequence-label strong{color:#315545;font-size:.82rem}",
".mchg-sequence-mark{color:#987531;font-size:.69rem;font-weight:800}",
".mchg-sequence-origin{display:block;margin-top:4px;color:#87938b;font-size:.68rem}",
".mchg-ending-options{display:grid;gap:6px;margin-top:6px}",
".mchg-ending-option{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px;border:1px dashed #dce7e0;border-radius:8px;background:#fbfdfb}",
".mchg-ending-option strong{font-size:.76rem;color:#425c50}",
".mchg-ending-option .mchg-sequence-pattern{min-height:27px}",
".mchg-sequence-pattern{display:flex;flex-wrap:wrap;align-items:center;gap:5px;direction:rtl;min-height:36px}",
".mchg-sequence-foot .mchg-symbol{min-width:25px;height:29px}",
".mchg-sequence-foot .mchg-slot{min-width:34px;height:34px}",
".mchg-preview-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 10px;border:1px solid #e8eee9;border-radius:9px;background:#fcfefc}",
".mchg-preview-foot strong{font-size:.83rem;color:#425c50}",
".mchg-preview-foot small{display:block;color:#87938b;font-size:.71rem;margin-top:3px}",
".mchg-pattern{display:flex;flex-wrap:wrap;align-items:center;gap:5px;direction:rtl}",
".mchg-symbol{display:inline-grid;place-items:center;min-width:27px;height:31px;padding:0 5px;border:1px solid #e1eae4;border-radius:7px;background:#f3f8f4;color:#285744;font-weight:850;font-size:.95rem}",
".mchg-slot{display:inline-grid;place-items:center;min-width:35px;height:36px;padding:0 5px;border:1px dashed #b88a42;background:#fffaf0;color:#7b5a20;font-weight:850}",
".mchg-slot.is-active{outline:2px solid #d7b465;outline-offset:2px;background:#fff2d6}",
".mchg-slot.is-filled{border-style:solid;background:#eff6f0}",
".mchg-start,.mchg-next{border:1px solid #155a46;border-radius:9px;background:#155a46;color:#fff;padding:10px 16px;font-weight:800}",
".mchg-start:disabled{opacity:.45;cursor:not-allowed}",
".mchg-timer{display:grid;gap:6px}",
".mchg-timer-line{display:flex;justify-content:space-between;gap:10px;color:#6e7c74;font-size:.79rem}",
".mchg-timer-track{height:8px;background:#edf1ed;border-radius:20px;overflow:hidden}",
".mchg-timer-fill{height:100%;width:100%;border-radius:20px;background:#42896f;transition:width .1s linear}",
".mchg-timer-fill.is-low{background:#b97845}",
".mchg-question-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}",
".mchg-question-head h4{margin:3px 0;color:#164d3e;font-size:1rem}",
".mchg-meta{font-size:.77rem;color:#77857c;line-height:1.8}",
".mchg-task{margin:12px 0;padding:12px;border-radius:10px;background:#f6faf7;border:1px solid #e5eee7}",
".mchg-task-label{display:block;font-size:.78rem;color:#78867d;margin-bottom:8px}",
".mchg-slots{display:flex;flex-wrap:wrap;align-items:center;gap:5px;direction:rtl;min-height:40px}",
".mchg-bank{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}",
".mchg-bank button{min-width:74px;font-weight:800;background:#fff}",
".mchg-bank button:disabled{opacity:.5;cursor:not-allowed}",
".mchg-hint{font-size:.78rem;color:#77857c;line-height:1.8;margin:10px 0}",
".mchg-feedback{margin:12px 0 0;padding:10px 12px;border-radius:9px;font-size:.84rem;line-height:1.9}",
".mchg-feedback.good{background:#edf7f0;color:#266444;border:1px solid #d4ead9}",
".mchg-feedback.warn{background:#fff5e9;color:#865c26;border:1px solid #f0dfc7}",
".mchg-feedback.bad{background:#fff1ef;color:#963f37;border:1px solid #efd6d2}",
".mchg-action-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}",
".mchg-back{background:#fff}",
".mchg-source{margin:8px 0 0;padding:8px 10px;border-inline-start:3px solid #c7a451;background:#fbfaf5;color:#6d634b;font-size:.76rem;line-height:1.8}",
".mchg-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}",
".mchg-summary-card{padding:10px;border:1px solid #e4ece6;border-radius:9px;text-align:center}",
".mchg-summary-card strong{display:block;font-size:1.12rem;color:#155541}",
".mchg-summary-card small{color:#7e8a83;font-size:.72rem}",
"@media(max-width:520px){.mchg-preview-foot{align-items:flex-start;flex-direction:column}.mchg-summary{grid-template-columns:1fr 1fr 1fr}.mchg-intro,.mchg-panel,.mchg-question,.mchg-result{padding:12px}}"
].join("\n");

const ROOT_STATES = new WeakMap();
let activeState = null;

function make(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function button(label, className, dataName, dataValue) {
  const node = make("button", className, label);
  node.type = "button";
  if (dataName) node.dataset[dataName] = String(dataValue);
  return node;
}

function appendPattern(parent, pattern, className = "mchg-pattern") {
  const row = make("div", className);
  row.setAttribute("dir", "rtl");
  for (const bit of pattern) row.append(make("span", "mchg-symbol", bit === "1" ? "/" : "0"));
  parent.append(row);
  return row;
}

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = make("style");
  style.id = STYLE_ID;
  style.textContent = STYLE_TEXT;
  document.head.append(style);
}

function currentChallenge(state) {
  return state.round[state.roundIndex] || null;
}

function dispatchStats(root) {
  root.dispatchEvent(new CustomEvent("anwar:prosody-meter-change-stats", { bubbles: true }));
}

function stopTimer(state) {
  if (state.timerId !== null) window.clearInterval(state.timerId);
  state.timerId = null;
}

function paintTimer(root, state) {
  const fill = root.querySelector(".mchg-timer-fill");
  const seconds = root.querySelector(".mchg-timer-seconds");
  const remaining = Math.max(0, state.remainingMs);
  if (fill) {
    fill.style.width = (remaining / (PROSODY_METER_CHANGE_SECONDS * 1000) * 100) + "%";
    fill.classList.toggle("is-low", remaining <= 10000);
  }
  if (seconds) seconds.textContent = remaining > 0
    ? Math.ceil(remaining / 1000).toLocaleString("ar") + " ثانية"
    : "انتهى وقت التفكير";
}

function startTimer(root, state) {
  stopTimer(state);
  const startedAt = Date.now();
  state.remainingMs = PROSODY_METER_CHANGE_SECONDS * 1000;
  paintTimer(root, state);
  state.timerId = window.setInterval(() => {
    if (state.resolved || !ROOT_STATES.has(root)) {
      stopTimer(state);
      return;
    }
    state.remainingMs = Math.max(
      0,
      PROSODY_METER_CHANGE_SECONDS * 1000 - (Date.now() - startedAt)
    );
    paintTimer(root, state);
    if (state.remainingMs <= 0) finishQuestion(root, state, false, true);
  }, 100);
}

function getAvailableCount(state) {
  if (!state?.meterKey || !state?.formKey) return 0;
  return getProsodyMeterChangeChallengesForForm(state.meterKey, state.formKey).length;
}

export function getProsodyMeterChangesStats() {
  if (!activeState) return { total: 0, answered: 0, correct: 0, accuracy: 0, points: 0 };
  const total = activeState.round.length || activeState.availableCount || 0;
  const answered = activeState.answered;
  return {
    total,
    answered,
    correct: activeState.correct,
    accuracy: answered ? Math.round(activeState.correct / answered * 100) : 0,
    points: activeState.points
  };
}

function renderIntro(root) {
  const intro = make("section", "mchg-intro");
  intro.append(
    make("span", "mchg-kicker", "تطبيق القاعدة داخل البحر"),
    make("h3", "", "مختبر تغييرات البحور الستة عشر"),
    make("p", "", "اختر بحرًا وصورة من صوره، ثم أعد بناء التفعيلة بعد تغيير لا يظهر هنا إلا إذا كان مرخّصًا في سجل ذلك البحر وموضعه. غياب التغيير عن السجل لا يعني أنه ممنوع عروضياً.")
  );
  root.append(intro);
}

function renderRoleEndingPreview(parent, form, role) {
  const footKey = form.feet.at(-1);
  const sourceFoot = FOOT_CATALOG[footKey];
  if (!sourceFoot) return;

  const options = getRoleEndingOptions(form, role);
  const row = make("div", "mchg-preview-foot");
  const copy = make("div");
  const heading = role === "arud" ? "العروض — نهاية الصدر" : "الضرب — نهاية العجز";
  copy.append(make("strong", "", heading));
  copy.append(make("small", "", options.length
    ? "الصورة الختامية كما يجيزها سجل هذا البحر وموضعه"
    : "لا توجد صورة تغيير ختامي موثقة في بنك اللعبة؛ تظهر التفعيلة الأصلية دون افتراض تغيير"));
  row.append(copy);

  if (options.length) {
    const list = make("div", "mchg-ending-options");
    for (const option of options) {
      const item = make("div", "mchg-ending-option");
      const label = make("div");
      label.append(make("strong", "", option.name));
      label.append(make("small", "", option.rule));
      item.append(label);
      appendPattern(item, option.pattern);
      list.append(item);
    }
    row.append(list);
  } else {
    const original = make("div", "mchg-ending-option");
    original.append(make("strong", "", sourceFoot.vocalized || sourceFoot.name));
    appendPattern(original, sourceFoot.pattern);
    row.append(original);
  }
  parent.append(row);
}

function renderSelection(root, state) {
  renderIntro(root);
  const selector = make("section", "mchg-panel");
  selector.append(make("h4", "mchg-section-title", "١. اختر البحر"));
  const grid = make("div", "mchg-meter-grid");
  for (const meter of BASE_METERS) {
    const tile = button(meter.name,
      "mchg-meter" + (state.meterKey === meter.key ? " is-active" : ""),
      "meterKey", meter.key);
    tile.setAttribute("aria-pressed", String(state.meterKey === meter.key));
    grid.append(tile);
  }
  selector.append(grid);

  if (state.meterKey) {
    const forms = getProsodyMeterChangeForms(state.meterKey);
    selector.append(make("h4", "mchg-section-title", "٢. اختر صورة البحر"));
    const formList = make("div", "mchg-form-list");
    for (const form of forms) {
      const active = state.formKey === form.key;
      const count = getProsodyMeterChangeChallengesForForm(state.meterKey, form.key).length;
      const tile = button("", "mchg-form" + (active ? " is-active" : ""), "formKey", form.key);
      tile.append(make("strong", "", form.form || form.name || "صورة مسجلة"));
      tile.append(make("small", "", count.toLocaleString("ar") + " تدريب موثق"));
      tile.setAttribute("aria-pressed", String(active));
      formList.append(tile);
    }
    selector.append(formList);

    const chosenForm = forms.find(form => form.key === state.formKey) || forms[0];
    if (chosenForm) {
      state.formKey = chosenForm.key;
      state.availableCount = getProsodyMeterChangeChallengesForForm(state.meterKey, state.formKey).length;
      selector.append(make("h4", "mchg-section-title", "صورة التفعيلات"));
      const preview = make("div", "mchg-preview");
      chosenForm.feet.slice(0, -1).forEach((footKey, index) => {
        const foot = FOOT_CATALOG[footKey];
        if (!foot) return;
        const row = make("div", "mchg-preview-foot");
        const copy = make("div");
        copy.append(make("strong", "", foot.vocalized || foot.name));
        copy.append(make("small", "", "التفعيلة " + (index + 1).toLocaleString("ar") + " · الحشو"));
        row.append(copy);
        appendPattern(row, foot.pattern);
        preview.append(row);
      });
      renderRoleEndingPreview(preview, chosenForm, "arud");
      renderRoleEndingPreview(preview, chosenForm, "darb");
      selector.append(preview);

      const count = state.availableCount;
      const countText = count
        ? "توجد " + count.toLocaleString("ar") + " صور تغيير ذات إحالات مصدرية قابلة للتدريب في هذه الصورة."
        : "لا توجد في السجل الحالي صور تغيير مؤهلة للتدريب في هذه الصورة. هذا نقص في التغطية الموثقة، وليس حكمًا بمنع التغيير عروضياً.";
      selector.append(make("p", "mchg-help", countText));
      const actions = make("div", "mchg-action-row");
      const start = button("ابدأ التحدي", "mchg-start", "startRound", "true");
      start.disabled = count === 0;
      actions.append(start);
      selector.append(actions);
    }
  } else {
    selector.append(make("p", "mchg-help", "ستظهر صور البحر وتفعيلاته بعد اختيار واحد من البحور الستة عشر."));
  }
  root.append(selector);
}

function createQuestionSlot(parent, slotIndex, state) {
  const answer = state.slotAnswers[slotIndex];
  const active = state.activeSlot === slotIndex;
  const label = answer === EDIT_DELETE ? "حذف" : answer === "1" ? "/" : answer === "0" ? "0" : "؟";
  const slot = button(label,
    "mchg-slot" + (active ? " is-active" : "") + (answer !== null ? " is-filled" : ""),
    "slot", slotIndex);
  slot.setAttribute("aria-label", "موضع التغيير " + (slotIndex + 1).toLocaleString("ar"));
  slot.setAttribute("aria-pressed", String(active));
  parent.append(slot);
}

function renderMeterSequence(parent, challenge, state) {
  const sequence = make("div", "mchg-sequence");
  sequence.setAttribute("aria-label", "التفعيلات وصورة العروض أو الضرب");
  let slotIndex = 0;

  challenge.meterFeet.forEach((foot, index) => {
    const isTarget = index === challenge.footPosition - 1;
    const isEnding = index === challenge.footCount - 1;
    const card = make("div", "mchg-sequence-foot" + (isTarget ? " is-target" : ""));
    const label = make("div", "mchg-sequence-label");
    const title = make("strong", "", foot.footName);
    const note = make("span", isTarget ? "mchg-sequence-mark" : "",
      isTarget ? "الصورة الناتجة · " + challenge.locationLabel
        : isEnding
          ? (challenge.role === "arud" ? "العروض في الصدر" : "الضرب في العجز")
          : "التفعيلة " + (index + 1).toLocaleString("ar"));
    label.append(title, note);
    card.append(label);

    if (isTarget && foot.sourceFootName) {
      card.append(make("small", "mchg-sequence-origin", "الأصل قبل التغيير: " + foot.sourceFootName));
    }

    if (isTarget) {
      const pattern = make("div", "mchg-sequence-pattern");
      for (const operation of challenge.operations) {
        if (operation.type === "keep") {
          pattern.append(make("span", "mchg-symbol", operation.symbol === "1" ? "/" : "0"));
        } else {
          createQuestionSlot(pattern, slotIndex, state);
          slotIndex += 1;
        }
      }
      card.append(pattern);
    } else if (Array.isArray(foot.endingOptions) && foot.endingOptions.length > 1) {
      const options = make("div", "mchg-ending-options");
      for (const option of foot.endingOptions) {
        const line = make("div", "mchg-ending-option");
        line.append(make("strong", "", option.name));
        const pattern = make("div", "mchg-sequence-pattern");
        appendPattern(pattern, option.pattern, "mchg-pattern");
        line.append(pattern);
        options.append(line);
      }
      card.append(options);
    } else {
      const pattern = make("div", "mchg-sequence-pattern");
      const visiblePattern = foot.endingOptions?.[0]?.pattern || foot.pattern;
      for (const bit of visiblePattern) {
        pattern.append(make("span", "mchg-symbol", bit === "1" ? "/" : "0"));
      }
      card.append(pattern);
    }
    sequence.append(card);
  });

  parent.append(sequence);
}

function renderQuestion(root, state) {
  const challenge = currentChallenge(state);
  const shell = make("section", "mchg-question");
  const header = make("div", "mchg-question-head");
  const heading = make("div");
  heading.append(
    make("span", "mchg-kicker", "تحدي التغيير المرخّص"),
    make("h4", "", challenge.meterName + " · " + challenge.formLabel),
    make("div", "mchg-meta", challenge.locationLabel + " · التفعيلة " + challenge.footPosition.toLocaleString("ar"))
  );
  const progress = make("strong", "mchg-meta",
    "السؤال " + (state.roundIndex + 1).toLocaleString("ar") + " من " + state.round.length.toLocaleString("ar"));
  header.append(heading, progress);
  shell.append(header);

  const timer = make("div", "mchg-timer");
  const timerLine = make("div", "mchg-timer-line");
  timerLine.append(make("span", "", "وقت التفكير"));
  timerLine.append(make("strong", "mchg-timer-seconds", "٣٣ ثانية"));
  const track = make("div", "mchg-timer-track");
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", "الوقت المتبقي للإجابة");
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", String(PROSODY_METER_CHANGE_SECONDS));
  const fill = make("div", "mchg-timer-fill");
  fill.setAttribute("aria-hidden", "true");
  track.append(fill);
  timer.append(timerLine, track);
  shell.append(timer);

  const task = make("div", "mchg-task");
  task.append(make("span", "mchg-task-label",
    "أكمل التغيير في موضعه داخل شطر " + challenge.meterName + "، وحافظ على بقية التفعيلات."));
  renderMeterSequence(task, challenge, state);
  task.append(make("p", "mchg-hint",
    "المواضع ذات الإطار المتقطع هي وحدها مواضع التغيير. اختر كل خانة ثم ركّب الحركة أو السكون أو أمر الحذف وفق هذا البحر."));
  shell.append(task);

  const bank = make("div", "mchg-bank");
  for (const choice of SYMBOL_CHOICES) {
    const chosen = state.slotAnswers[state.activeSlot] === choice.value;
    const item = button(choice.label, "", "symbolValue", choice.value);
    item.setAttribute("aria-pressed", String(chosen));
    item.disabled = state.resolved;
    bank.append(item);
  }
  shell.append(bank);

  const actions = make("div", "mchg-action-row");
  const check = button("تحقق من التركيب", "mchg-start", "checkAnswer", "true");
  check.disabled = state.resolved || state.slotAnswers.some(value => value === null);
  actions.append(check);
  shell.append(actions);

  if (state.feedback) shell.append(make("p", "mchg-feedback " + state.feedbackTone, state.feedback));
  if (state.resolved) {
    const details = make("section", "mchg-result");
    const headingText = state.lastCorrect
      ? "أحسنت، اكتمل التركيب الصحيح."
      : "انتهى وقت التفكير؛ هذه هي الصورة الصحيحة.";
    details.append(make("strong", "", headingText));
    details.append(make("p", "mchg-help", "اسم التغيير: " + challenge.rule));
    appendPattern(details, challenge.targetPattern);
    const sourceStatus = "حالة الإحالة: " + (
      challenge.reviewStatus === "source-attested-pending-specialist-review"
        ? "إحالة مصدرية مسجلة، بانتظار المراجعة التخصصية النهائية."
        : "إحالة مصدرية مسجلة في سجل القواعد."
    );
    details.append(make("p", "mchg-source", sourceStatus));
    if (challenge.licenseNote) details.append(make("p", "mchg-help", challenge.licenseNote));
    if (challenge.reviewNote) details.append(make("p", "mchg-help", challenge.reviewNote));
    if (challenge.sourceTitles.length) {
      details.append(make("p", "mchg-source", "المصادر: " + challenge.sourceTitles.join("، ")));
    }
    shell.append(details);
    shell.append(button(
      state.roundIndex + 1 < state.round.length ? "السؤال التالي" : "عرض نتيجة الجولة",
      "mchg-next", "nextQuestion", "true"
    ));
  }
  root.append(shell);
  paintTimer(root, state);
}

function renderSummary(root, state) {
  renderIntro(root);
  const summary = make("section", "mchg-result");
  summary.append(make("span", "mchg-kicker", "نهاية الجولة"));
  summary.append(make("h3", "", "أتممت جولة " + state.meterName + " · " + state.formLabel));
  const cards = make("div", "mchg-summary");
  for (const [value, label] of [
    [state.correct, "إجابات صحيحة"],
    [state.answered, "أسئلة أُنجزت"],
    [state.points, "النقاط"]
  ]) {
    const item = make("div", "mchg-summary-card");
    item.append(make("strong", "", Number(value).toLocaleString("ar")));
    item.append(make("small", "", label));
    cards.append(item);
  }
  summary.append(cards);
  const accuracy = state.answered ? Math.round(state.correct / state.answered * 100) : 0;
  summary.append(make("p", "mchg-help",
    "دقة الجولة: " + accuracy.toLocaleString("ar") + "٪. تذكّر أن عدم وجود تغيير في السجل لا يساوي الحكم بمنعه."));
  const actions = make("div", "mchg-action-row");
  actions.append(button("جولة جديدة في الصورة نفسها", "mchg-start", "restartRound", "true"));
  actions.append(button("اختيار بحر آخر", "mchg-back", "chooseAnother", "true"));
  summary.append(actions);
  root.append(summary);
}

function render(root, state) {
  root.replaceChildren();
  root.dataset.screen = state.screen;
  if (state.screen === "select") renderSelection(root, state);
  else if (state.screen === "play") renderQuestion(root, state);
  else renderSummary(root, state);
}

function beginRound(root, state, previousFirstId = null) {
  stopTimer(state);
  const round = createProsodyMeterChangeRound(state.meterKey, state.formKey, Math.random, previousFirstId);
  if (!round.length) {
    state.screen = "select";
    state.feedback = "لا توجد أسئلة مؤهلة لهذه الصورة في سجل القواعد الحالي.";
    render(root, state);
    return;
  }
  state.round = round;
  state.roundIndex = 0;
  state.answered = 0;
  state.correct = 0;
  state.points = 0;
  state.feedback = "";
  state.feedbackTone = "warn";
  state.resolved = false;
  state.lastCorrect = false;
  state.slotAnswers = round[0].edits.map(() => null);
  state.activeSlot = 0;
  state.screen = "play";
  render(root, state);
  startTimer(root, state);
  dispatchStats(root);
}

function finishQuestion(root, state, correct, timedOut = false) {
  if (state.resolved) return;
  stopTimer(state);
  state.resolved = true;
  state.lastCorrect = correct;
  state.answered += 1;
  if (correct) {
    state.correct += 1;
    state.points += 10;
    state.feedback = "تركيب صحيح. لقد طبّقت التغيير المرخّص في هذا البحر وموضعه.";
    state.feedbackTone = "good";
  } else if (timedOut) {
    state.feedback = "انتهى وقت التفكير قبل اكتمال الإجابة.";
    state.feedbackTone = "warn";
  } else {
    state.feedback = "لم تطابق الإجابة الصورة المرخّصة.";
    state.feedbackTone = "bad";
  }
  render(root, state);
  dispatchStats(root);
}

function checkAnswer(root, state) {
  if (state.resolved) return;
  const challenge = currentChallenge(state);
  if (!challenge || state.slotAnswers.some(value => value === null)) {
    state.feedback = "أكمل جميع مواضع التغيير قبل التحقق.";
    state.feedbackTone = "warn";
    render(root, state);
    return;
  }
  const expected = challenge.edits.map(operation => operation.value);
  const correct = expected.length === state.slotAnswers.length
    && expected.every((value, index) => value === state.slotAnswers[index]);
  if (correct) finishQuestion(root, state, true, false);
  else {
    state.feedback = "هناك موضع غير مطابق. اختر الخانة التي تريد مراجعتها ثم جرّب رمزًا آخر قبل انتهاء الوقت.";
    state.feedbackTone = "bad";
    render(root, state);
  }
}

function advanceQuestion(root, state) {
  stopTimer(state);
  if (state.roundIndex + 1 >= state.round.length) {
    state.screen = "summary";
    render(root, state);
    dispatchStats(root);
    return;
  }
  state.roundIndex += 1;
  state.slotAnswers = currentChallenge(state).edits.map(() => null);
  state.activeSlot = 0;
  state.resolved = false;
  state.lastCorrect = false;
  state.feedback = "";
  state.feedbackTone = "warn";
  render(root, state);
  startTimer(root, state);
}

function handleClick(root, state, event) {
  const target = event.target.closest("button");
  if (!target || !root.contains(target)) return;

  if (target.dataset.meterKey) {
    stopTimer(state);
    state.meterKey = target.dataset.meterKey;
    const forms = getProsodyMeterChangeForms(state.meterKey);
    state.formKey = forms[0]?.key || null;
    state.availableCount = getAvailableCount(state);
    state.screen = "select";
    render(root, state);
    dispatchStats(root);
    return;
  }
  if (target.dataset.formKey) {
    stopTimer(state);
    state.formKey = target.dataset.formKey;
    state.availableCount = getAvailableCount(state);
    render(root, state);
    dispatchStats(root);
    return;
  }
  if (target.dataset.startRound) {
    beginRound(root, state);
    return;
  }
  if (target.dataset.slot !== undefined && !state.resolved) {
    state.activeSlot = Number(target.dataset.slot);
    render(root, state);
    return;
  }
  if (target.dataset.symbolValue && !state.resolved) {
    if (!state.slotAnswers.length) return;
    let slot = state.activeSlot;
    if (!Number.isInteger(slot) || slot < 0 || slot >= state.slotAnswers.length) slot = 0;
    state.slotAnswers[slot] = target.dataset.symbolValue;
    const nextEmpty = state.slotAnswers.findIndex(value => value === null);
    state.activeSlot = nextEmpty >= 0 ? nextEmpty : slot;
    state.feedback = "";
    render(root, state);
    return;
  }
  if (target.dataset.checkAnswer && !state.resolved) {
    checkAnswer(root, state);
    return;
  }
  if (target.dataset.nextQuestion && state.resolved) {
    advanceQuestion(root, state);
    return;
  }
  if (target.dataset.restartRound) {
    beginRound(root, state, state.round[0]?.id || null);
    return;
  }
  if (target.dataset.chooseAnother) {
    stopTimer(state);
    state.screen = "select";
    state.round = [];
    state.roundIndex = 0;
    state.answered = 0;
    state.correct = 0;
    state.points = 0;
    state.feedback = "";
    state.resolved = false;
    state.availableCount = getAvailableCount(state);
    render(root, state);
    dispatchStats(root);
  }
}

export function mountProsodyMeterChanges(root) {
  if (!root || typeof document === "undefined") return false;
  if (ROOT_STATES.has(root)) return true;
  ensureStyles();
  const state = {
    screen: "select",
    meterKey: null,
    formKey: null,
    availableCount: 0,
    round: [],
    roundIndex: 0,
    slotAnswers: [],
    activeSlot: 0,
    resolved: false,
    lastCorrect: false,
    feedback: "",
    feedbackTone: "warn",
    remainingMs: PROSODY_METER_CHANGE_SECONDS * 1000,
    timerId: null,
    answered: 0,
    correct: 0,
    points: 0
  };
  ROOT_STATES.set(root, state);
  activeState = state;
  root.addEventListener("click", event => handleClick(root, state, event));
  render(root, state);
  return true;
}

export function unmountProsodyMeterChanges(root) {
  if (!root) return;
  const state = ROOT_STATES.get(root);
  if (state) {
    stopTimer(state);
    ROOT_STATES.delete(root);
    if (activeState === state) activeState = null;
  }
  root.replaceChildren();
}

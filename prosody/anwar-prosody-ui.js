import { analyzePoemWithLearning } from "./anwar-prosody-runtime-learning.js";
import { PROSODY_WITNESSES } from "./anwar-prosody-evidence.js";
import { METER_CATALOG, FOOT_CATALOG, scanHemistich } from "./anwar-prosody-scanner.js";
import { buildLetterScansion, LETTER_SCANSION_EXAMPLES } from "./anwar-prosody-letter-learning.js";
import { parsePoemText } from "./anwar-poem-text.js";
import { prepareVersesWithTashkeel } from "./anwar-prosody-tashkeel-bridge.js";
import {
  PROSODY_VOICE_PRESETS,
  listProsodyVoiceClips,
  getProsodyVoiceClip,
  saveProsodyVoiceClip,
  deleteProsodyVoiceClip
} from "./anwar-prosody-voices.js";

const poemText = document.querySelector("#poem-text");
const results = document.querySelector("#analysis-results");
const analyzeButton = document.querySelector("#analyze-poem");
const scanButton = document.querySelector("#scan-poem");
const meterButton = document.querySelector("#meter-hint");
const autoDetection = document.querySelector("#auto-detect");
const liveMeterSelect = document.querySelector("#live-meter-select");
const liveSadrTrack = document.querySelector("#live-sadr-track");
const liveAjuzTrack = document.querySelector("#live-ajuz-track");
const liveWeightStatus = document.querySelector("#live-weight-status");
let lastLiveReport = null;
let partialTashkeelPromise = null;
let analysisTimer = 0;
let analysisSequence = 0;
const meterVoiceClips = new Map();
const meterVoiceButtons = new Map();
let activeVoiceButton = null;
let activeVoiceKey = null;
let activeVoiceObjectUrl = null;
let selectedVoicePreset = "natural";
let activeLetterPlayback = null;
const voiceAudio = document.createElement("audio");
voiceAudio.preload = "none";

function announceProsodyPlayback(playing) {
  document.dispatchEvent(new CustomEvent("anwar:media-playing", { detail: { playing } }));
}

function resetVoiceButton(button) {
  if (!button) return;
  button.textContent = "▶";
  button.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-label", "تشغيل الإنشاد المسجل");
}

function stopMeterVoice() {
  voiceAudio.pause();
  announceProsodyPlayback(false);
  try { voiceAudio.currentTime = 0; } catch {}
  if (activeVoiceObjectUrl) {
    URL.revokeObjectURL(activeVoiceObjectUrl);
    activeVoiceObjectUrl = null;
  }
  resetVoiceButton(activeVoiceButton);
  activeVoiceButton = null;
  activeVoiceKey = null;
}

voiceAudio.addEventListener("ended", () => {
  announceProsodyPlayback(false);
  resetVoiceButton(activeVoiceButton);
  activeVoiceButton = null;
  activeVoiceKey = null;
  if (activeVoiceObjectUrl) {
    URL.revokeObjectURL(activeVoiceObjectUrl);
    activeVoiceObjectUrl = null;
  }
});
voiceAudio.addEventListener("error", stopMeterVoice);

window.addEventListener("pagehide", stopMeterVoice);

function applyVoicePreset() {
  const preset = PROSODY_VOICE_PRESETS[selectedVoicePreset] || PROSODY_VOICE_PRESETS.natural;
  voiceAudio.playbackRate = preset.playbackRate;
  // Disabling pitch preservation makes playbackRate act as a simple voice
  // transposition. It uses the actual recording and does not synthesize speech.
  voiceAudio.preservesPitch = false;
  voiceAudio.webkitPreservesPitch = false;
  voiceAudio.mozPreservesPitch = false;
}

async function playMeterVoice(button, meter) {
  if (activeVoiceButton === button && !voiceAudio.paused) {
    stopMeterVoice();
    return;
  }
  const clip = meterVoiceClips.get(meter.key);
  if (!clip?.blob) {
    button.title = "لا يوجد تسجيل مأذون محفوظ لهذا البحر على هذا الجهاز.";
    return;
  }

  stopMeterVoice();
  try {
    activeVoiceObjectUrl = URL.createObjectURL(clip.blob);
    voiceAudio.src = activeVoiceObjectUrl;
    applyVoicePreset();
    await voiceAudio.play();
    announceProsodyPlayback(true);
    activeVoiceButton = button;
    activeVoiceKey = meter.key;
    button.textContent = "■";
    button.setAttribute("aria-pressed", "true");
    button.setAttribute("aria-label", "إيقاف إنشاد بحر " + meter.name);
    button.title = "إيقاف إنشاد بحر " + meter.name;
  } catch {
    stopMeterVoice();
    button.title = "تعذر تشغيل هذا التسجيل على الجهاز.";
  }
}

async function loadMeterVoiceClips() {
  try {
    const clips = await listProsodyVoiceClips();
    meterVoiceClips.clear();
    for (const clip of clips) {
      if (!clip?.meterKey || !clip.blob) continue;
      meterVoiceClips.set(clip.meterKey, clip);
      const button = meterVoiceButtons.get(clip.meterKey);
      if (button) {
        button.disabled = false;
        button.title = "تشغيل التسجيل المحفوظ لهذا البحر";
        button.setAttribute("aria-label", "تشغيل إنشاد بحر " + (button.dataset.meterName || ""));
      }
      const status = document.querySelector('[data-voice-status-for="' + clip.meterKey + '"]');
      if (status) status.textContent = "تسجيل محفوظ محليًا: " + clip.fileName;
      const remove = document.querySelector('[data-voice-remove-for="' + clip.meterKey + '"]');
      if (remove) remove.hidden = false;
    }
  } catch {
    const status = document.querySelector("#meter-voice-status");
    if (status) status.textContent = "التخزين الصوتي المحلي غير متاح في هذا المتصفح.";
  }
}

function renderMeterVoiceImport(meter, playButton) {
  const details = element("details", "voice-import");
  const summary = element("summary", "", "إضافة تسجيل لهذا البحر");
  const panel = element("div", "voice-import-panel");
  const consentLabel = element("label", "voice-import-consent");
  const consent = document.createElement("input");
  consent.type = "checkbox";
  consent.required = true;
  const consentText = document.createElement("span");
  consentText.textContent = "أملك هذا التسجيل أو لدي إذن صريح بتعديله واستخدامه.";
  consentLabel.append(consent, consentText);

  const attribution = document.createElement("input");
  attribution.type = "text";
  attribution.className = "voice-attribution";
  attribution.placeholder = "اسم المؤدي أو مصدر الإذن / الترخيص";
  attribution.autocomplete = "off";
  attribution.maxLength = 180;
  attribution.setAttribute("aria-label", "مصدر الإذن بالتسجيل");

  const file = document.createElement("input");
  file.type = "file";
  file.accept = "audio/*,.mp3,.wav,.m4a,.ogg,.webm,.aac,.flac";
  file.className = "voice-file";
  file.setAttribute("aria-label", "اختر تسجيلًا صوتيًا");

  const actions = element("div", "voice-import-actions");
  const save = element("button", "voice-save", "حفظ التسجيل على هذا الجهاز");
  save.type = "button";
  save.disabled = true;
  const remove = element("button", "voice-remove", "حذف التسجيل");
  remove.type = "button";
  remove.dataset.voiceRemoveFor = meter.key;
  remove.hidden = !meterVoiceClips.has(meter.key);
  const status = element("p", "voice-import-status", meterVoiceClips.has(meter.key)
    ? "يوجد تسجيل محفوظ محليًا لهذا البحر."
    : "لا يوجد تسجيل مضاف لهذا البحر بعد.");
  status.dataset.voiceStatusFor = meter.key;
  const updateSaveState = () => {
    save.disabled = !(consent.checked && file.files?.length && attribution.value.trim().length >= 2);
  };
  consent.addEventListener("change", updateSaveState);
  attribution.addEventListener("input", updateSaveState);
  file.addEventListener("change", updateSaveState);

  save.addEventListener("click", async () => {
    const selectedFile = file.files?.[0];
    if (!selectedFile || !consent.checked) return;
    save.disabled = true;
    status.textContent = "جارٍ حفظ التسجيل محليًا…";
    try {
      await saveProsodyVoiceClip({
        meterKey: meter.key,
        file: selectedFile,
        permissionConfirmed: consent.checked,
        attribution: attribution.value
      });
      const savedClip = await getProsodyVoiceClip(meter.key);
      meterVoiceClips.set(meter.key, savedClip);
      playButton.disabled = false;
      playButton.title = "تشغيل التسجيل المحفوظ لهذا البحر";
      playButton.setAttribute("aria-label", "تشغيل إنشاد بحر " + meter.name);
      remove.hidden = false;
      file.value = "";
      status.textContent = "حُفظ التسجيل على هذا الجهاز فقط. لم يُرفع إلى خادم.";
    } catch (error) {
      status.textContent = error?.message || "تعذر حفظ التسجيل المحلي.";
    } finally {
      updateSaveState();
    }
  });

  remove.addEventListener("click", async () => {
    remove.disabled = true;
    try {
      if (activeVoiceKey === meter.key) stopMeterVoice();
      await deleteProsodyVoiceClip(meter.key);
      meterVoiceClips.delete(meter.key);
      playButton.disabled = true;
      playButton.title = "لا يوجد تسجيل محفوظ لهذا البحر.";
      playButton.setAttribute("aria-label", "لا يوجد تسجيل لبحر " + meter.name);
      remove.hidden = true;
      status.textContent = "حُذف التسجيل المحلي.";
    } catch (error) {
      status.textContent = error?.message || "تعذر حذف التسجيل المحلي.";
    } finally {
      remove.disabled = false;
    }
  });

  panel.append(consentLabel, attribution, file, actions, status);
  actions.append(save, remove);
  details.append(summary, panel);
  return details;
}

function element(tag, className = "", text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}


function populateLiveMeterSelect() {
  if (!liveMeterSelect) return;
  const automatic = document.createElement("option");
  automatic.value = "auto";
  automatic.textContent = "كشف تلقائي";
  liveMeterSelect.replaceChildren(automatic);
  for (const meter of METER_CATALOG) {
    const option = document.createElement("option");
    option.value = meter.key;
    option.textContent = meter.name + (meter.form ? " · " + meter.form : "");
    liveMeterSelect.append(option);
  }
}

function renderLiveHalf(container, hemistichAnalysis, criticalReview = null, side = null) {
  if (!container) return;
  const letterMap = buildLetterScansion(hemistichAnalysis);
  const confirmedBreak = criticalReview?.status === "confirmed-break";
  const errorIndexes = new Set();
  if (confirmedBreak) {
    const findings = (criticalReview.findings || []).filter(finding => !finding.side || finding.side === side);
    for (const finding of findings) {
      const index = Number.isInteger(finding.actualIndex)
        ? finding.actualIndex
        : Number.isInteger(finding.position) ? finding.position - 1 : -1;
      if (index >= 0) errorIndexes.add(index);
    }
  }
  const fragment = document.createDocumentFragment();
  let symbolIndex = 0;
  let tokenCount = 0;
  const allTokens = (letterMap.words || []).flatMap(word => word.tokens || []);
  const latestTokenIndex = allTokens.length - 1;
  for (const word of letterMap.words || []) {
    const wordNode = element("span", "live-word");
    for (const token of word.tokens || []) {
      const bits = String(token.bits || "");
      const binary = bits.match(/[01]/gu) || [];
      const start = symbolIndex;
      const end = start + binary.length - 1;
      const isError = binary.length > 0
        && [...errorIndexes].some(index => index >= start && index <= end);
      const state = isError ? "error" : token.state || "unresolved";
      const node = element("span", "live-token");
      node.dataset.state = state;
      const trailingBit = /[01]$/u.exec(bits)?.[0] || "";
      if (trailingBit) node.dataset.trailingBit = trailingBit;
      if (tokenCount === latestTokenIndex) node.dataset.recent = "true";
      node.title = token.note || "حرف من النص";
      node.append(element("span", "live-token-bits", bits || "؟"));
      node.append(element("span", "live-token-glyph", token.text || token.letter || ""));
      wordNode.append(node);
      symbolIndex += binary.length;
      tokenCount += 1;
    }
    if (wordNode.childNodes.length) fragment.append(wordNode);
  }
  if (!tokenCount) {
    fragment.append(element("span", "live-placeholder", "تظهر الرموز هنا مع الكتابة"));
  }
  container.replaceChildren(fragment);
}

function liveDraftHalves() {
  const lines = poemText.value.replace(/\r\n?/gu, "\n").split("\n").map(line => line.trim()).filter(Boolean);
  if (!lines.length) return { sadr: "", ajuz: "" };
  const separator = /\s*(?:\*{3}|…|\.{3,}|\|)\s*/u;
  const currentLine = lines.at(-1);
  const parts = currentLine.split(separator).map(part => part.trim()).filter(Boolean);
  if (parts.length >= 2) return { sadr: parts[0], ajuz: parts[1] };
  if (lines.length > 1 && lines.length % 2 === 0) {
    return { sadr: lines.at(-2), ajuz: currentLine };
  }
  return { sadr: currentLine, ajuz: "" };
}

function renderLiveDraft() {
  lastLiveReport = null;
  const draft = liveDraftHalves();
  renderLiveHalf(liveSadrTrack, scanHemistich(draft.sadr, { pauseAtEnd: false }));
  renderLiveHalf(liveAjuzTrack, scanHemistich(draft.ajuz, { pauseAtEnd: false }));
  if (liveWeightStatus) {
    liveWeightStatus.textContent = poemText.value.trim()
      ? "تُعرض الحركات المعلومة؛ ويُستكمل الضبط محليًا بعد توقف الكتابة."
      : "1 متحرك · 0 ساكن · ؟ يحتاج إلى ضبط";
  }
}

async function renderPartialLiveWeight(sequence) {
  const draft = liveDraftHalves();
  if (!draft.sadr && !draft.ajuz) {
    renderLiveDraft();
    return;
  }
  if (liveWeightStatus) liveWeightStatus.textContent = "جارٍ استكمال الحركات من التشكيل المحلي…";
  let task = null;
  try {
    // Serialize partial previews with the full analyzer: mobile ONNX inference
    // must not run concurrently for successive keystrokes.
    if (partialTashkeelPromise) {
      try { await partialTashkeelPromise; } catch {}
      if (sequence !== analysisSequence) return;
    }
    task = prepareVersesWithTashkeel([[draft.sadr, draft.ajuz]]);
    partialTashkeelPromise = task;
    const prepared = await task;
    if (sequence !== analysisSequence) return;
    const suggestion = prepared.suggestions?.[0];
    const sadrText = suggestion?.suggestedSadr || draft.sadr;
    const ajuzText = suggestion?.suggestedAjuz || draft.ajuz;
    renderLiveHalf(liveSadrTrack, scanHemistich(sadrText, { pauseAtEnd: false }));
    renderLiveHalf(liveAjuzTrack, scanHemistich(ajuzText, { pauseAtEnd: false }));
    if (!liveWeightStatus) return;
    if (suggestion?.changed) {
      liveWeightStatus.textContent = "تظهر الرموز وفق تشكيل محلي أولي مقترح؛ النص الأصلي لم يتغير.";
    } else if (suggestion?.status === "unavailable" || suggestion?.status === "partial") {
      liveWeightStatus.textContent = "بعض الحروف تحتاج إلى ضبط؛ تظهر علامة ؟ حيث لم تثبت الحركة.";
    } else {
      liveWeightStatus.textContent = "تُعرض الرموز الصوتية المتاحة؛ يكتمل فحص البحر بعد إدخال الشطرين.";
    }
  } catch {
    if (sequence === analysisSequence) renderLiveDraft();
  } finally {
    if (task && partialTashkeelPromise === task) partialTashkeelPromise = null;
  }
}

function updateLiveWeightFromReport(report) {
  lastLiveReport = report;
  const item = report?.verses?.at(-1);
  const analysis = item?.analysis;
  if (!item || !analysis) {
    renderLiveDraft();
    return;
  }
  const display = prepareMeterDisplayAnalysis(analysis, report.meterKey);
  const criticalReview = display.reasoning?.criticalReview;
  renderLiveHalf(liveSadrTrack, display.sadr, criticalReview, "الصدر");
  renderLiveHalf(liveAjuzTrack, display.ajuz, criticalReview, "العجز");

  if (!liveWeightStatus) return;
  const selectedKey = liveMeterSelect?.value || "auto";
  if (selectedKey === "auto") {
    liveWeightStatus.textContent = item.vocalization?.usedForAnalysis && item.vocalization?.changed
      ? "ظهرت الرموز وفق تشكيل محلي مقترح؛ النص الأصلي لم يتغير."
      : "تُعرض الرموز وفق الضبط المتاح؛ الحكم النهائي في نتيجة التحليل.";
    return;
  }
  const selectedMeter = METER_CATALOG.find(meter => meter.key === selectedKey);
  const matched = (analysis.candidates || []).some(candidate => candidate.key === selectedKey);
  const ready = Boolean(analysis.sadr?.ready && analysis.ajuz?.ready);
  const label = selectedMeter?.name || "البحر المختار";
  if (matched) {
    liveWeightStatus.textContent = "توافق أولي مع " + label + "؛ راجع نتيجة التحليل للتثبت من الصورة.";
  } else if (ready) {
    liveWeightStatus.textContent = "لم تسجل مطابقة مع " + label + " في هذا البيت؛ لا يُحكم بالكسر من المؤشر وحده.";
  } else {
    liveWeightStatus.textContent = "يستكمل المحرك ضبط الحروف قبل مقارنة " + label + ".";
  }
}

function syncPoemInput() {
  const parsed = parsePoemText(poemText.value);
  return parsed;
}

function resizePoemInput() {
  poemText.style.height = "auto";
  poemText.style.height = Math.max(146, poemText.scrollHeight) + "px";
}

function adoptSuggestedVocalization(index, suggestion) {
  if (!suggestion?.usedForAnalysis) return;
  const parsed = parsePoemText(poemText.value);
  if (parsed.issue || !parsed.verses[index]) return;
  parsed.verses[index] = {
    sadr: suggestion.suggestedSadr,
    ajuz: suggestion.suggestedAjuz
  };
  poemText.value = parsed.verses
    .map(verse => verse.sadr + " … " + verse.ajuz)
    .join("\n");
  resizePoemInput();
  analyzePoem();
}

function selectPreferredDisplayParse(parses) {
  const available = Array.isArray(parses) ? parses : [];
  return available.find(parse => parse.endingMode === "ishba") || available[0] || null;
}

function prepareMeterDisplayAnalysis(analysis, meterKey = null) {
  if (!analysis) return analysis;
  const candidates = analysis.candidates || [];
  const candidate = candidates.find(item => item.key === meterKey)
    || (candidates.length === 1 ? candidates[0] : null);
  if (!candidate) return analysis;

  const selectSide = (side, parses) => {
    const acceptedParses = Array.isArray(parses) && parses.length
      ? parses
      : candidate.parses || [];
    const selectedParse = selectPreferredDisplayParse(acceptedParses);
    const selectedReading = analysis[side]?.readings?.find(reading =>
      reading.mode === selectedParse?.endingMode
    );
    return selectedReading?.pattern
      ? { ...analysis[side], pattern: selectedReading.pattern, trace: selectedReading.trace || analysis[side].trace }
      : analysis[side];
  };

  return {
    ...analysis,
    sadr: selectSide("sadr", candidate.arudParses),
    ajuz: selectSide("ajuz", candidate.darbParses)
  };
}

function renderScansion(container, analysis, matched, criticalReview, side) {
  if (!analysis?.pattern) return;
  const line = element("div", "scansion");
  const symbols = [...analysis.pattern];
  const confirmedBreak = criticalReview?.status === "confirmed-break";
  const errorIndexes = new Set();
  const brokenWordIndexes = new Set();

  if (confirmedBreak) {
    const traceUnits = (analysis.trace || []).filter(unit => unit.bit === "1" || unit.bit === "0");
    const findings = (criticalReview.findings || []).filter(finding => !finding.side || finding.side === side);
    for (const finding of findings) {
      const symbolIndex = Number.isInteger(finding.actualIndex)
        ? finding.actualIndex
        : Number.isInteger(finding.position) ? finding.position - 1 : -1;
      if (symbolIndex < 0 || symbolIndex >= symbols.length) continue;
      errorIndexes.add(symbolIndex);
      const wordIndex = Number.isInteger(finding.wordIndex)
        ? finding.wordIndex
        : traceUnits[symbolIndex]?.wordIndex;
      if (Number.isInteger(wordIndex)) brokenWordIndexes.add(wordIndex);
    }
  }

  symbols.forEach((symbol, index) => {
    const state = confirmedBreak && errorIndexes.has(index) ? " error" : matched ? " good" : "";
    line.append(element("span", "scan-unit" + state, symbol));
  });
  container.append(line);

  if (confirmedBreak && brokenWordIndexes.size) {
    const words = analysis.words || (analysis.normalized || "").split(/\s+/u);
    const wordLine = element("div", "scansion-words");
    words.forEach((word, index) => {
      wordLine.append(element("span", "scansion-word" + (brokenWordIndexes.has(index) ? " error" : ""), word));
    });
    container.append(wordLine);
  }
}


function stopLetterPlayback(message = "تم إيقاف التتبع.") {
  const state = activeLetterPlayback;
  if (!state) return;
  window.clearInterval(state.timer);
  state.tokens.forEach(token => token.classList.remove("is-active"));
  state.button.textContent = "ابدأ تتبع الحروف";
  state.button.setAttribute("aria-pressed", "false");
  if (message) state.status.textContent = message;
  activeLetterPlayback = null;
}
function connectLetterPlayback(button, tokens, status, exampleCount) {
  if (!tokens.length) {
    button.disabled = true;
    status.textContent = "لا توجد حروف قابلة للعرض في هذا الشطر.";
    return;
  }
  button.addEventListener("click", () => {
    if (activeLetterPlayback?.button === button) {
      stopLetterPlayback("أُوقف تتبع الحروف.");
      return;
    }
    stopLetterPlayback("أُوقف التتبع السابق.");
    const state = { button, tokens, status, timer: 0 };
    activeLetterPlayback = state;
    button.textContent = "إيقاف التتبع";
    button.setAttribute("aria-pressed", "true");
    let index = 0;
    const advance = () => {
      if (activeLetterPlayback !== state) return;
      if (index >= tokens.length) {
        stopLetterPlayback("اكتمل تتبع حروف الشطرين.");
        return;
      }
      tokens.forEach(token => token.classList.remove("is-active"));
      const token = tokens[index];
      token.classList.add("is-active");
      const example = token.dataset.kind === "example";
      status.textContent = example
        ? "مثال الحرف الواحد: " + token.dataset.glyph + " — " + token.dataset.note + "، الرمز " + token.dataset.bits
        : "الحرف " + (index + 1 - exampleCount) + " من " + (tokens.length - exampleCount)
          + " — " + token.dataset.note + "، الرمز " + token.dataset.bits;
      index += 1;
    };
    advance();
    state.timer = window.setInterval(advance, 780);
  });
}
window.addEventListener("pagehide", () => stopLetterPlayback(""));

function renderLetterLearning(container, analysis, includeExamples = false) {
  const section = element("section", "letter-learning");
  section.setAttribute("aria-label", "التقطيع العروضي حرفًا حرفًا");
  section.append(element("h3", "", includeExamples ? "التقطيع حرفًا حرفًا — دليل الحرف الواحد" : "التقطيع حرفًا حرفًا"));
  section.append(element("p", "letter-learning-intro",
    includeExamples
      ? "كل حرف يظهر أسفله تشكيله وفوقه رمزه الصوتي: 0 للساكن أو المد، و1 للمتحرك. الشدة والتنوين يظهران بتتابع رمزين."
      : "يُعرض رمز كل حرف فوقه، ويُبرز التتبع حرفًا واحدًا في كل خطوة."));
  const tokens = [];
  let exampleCount = 0;
  if (includeExamples) {
    const legend = element("div", "letter-learning-legend");
    for (const example of LETTER_SCANSION_EXAMPLES) {
      const sample = element("span", "letter-example");
      sample.dataset.kind = "example";
      sample.dataset.bits = example.bits;
      sample.dataset.note = example.label;
      sample.dataset.glyph = example.glyph;
      sample.title = example.label + "؛ الرمز: " + example.bits;
      sample.append(element("b", "letter-example-bits", example.bits));
      sample.append(element("strong", "letter-example-glyph", example.glyph));
      sample.append(element("small", "letter-example-label", example.label));
      legend.append(sample);
      tokens.push(sample);
    }
    exampleCount = tokens.length;
    section.append(legend);
  }
  const actions = element("div", "letter-learning-actions");
  const playButton = element("button", "action-button letter-learning-play", "ابدأ تتبع الحروف");
  playButton.type = "button";
  playButton.setAttribute("aria-pressed", "false");
  const status = element("span", "letter-learning-status", includeExamples
    ? "يبدأ بأشكال الحرف الواحد ثم يتتبع حروف البيت."
    : "اضغط لبدء تتبع حروف هذا البيت.");
  status.setAttribute("aria-live", "polite");
  actions.append(playButton, status);
  section.append(actions);
  for (const [side, label] of [["sadr", "الصدر"], ["ajuz", "العجز"]]) {
    const sideData = buildLetterScansion(analysis?.[side]);
    const row = element("div", "letter-learning-half");
    row.append(element("strong", "letter-learning-label", label));
    const track = element("div", "letter-learning-track");
    track.setAttribute("role", "list");
    track.setAttribute("aria-label", "حروف " + label + " ورموزها");
    let sideCount = 0;
    for (const word of sideData.words) {
      const wordGroup = element("span", "letter-learning-word");
      for (const item of word.tokens) {
        const stateClass = item.state === "silent" ? "is-silent"
          : item.state === "unresolved" ? "is-unresolved" : "is-mapped";
        const token = element("span", "letter-token " + stateClass);
        token.setAttribute("role", "listitem");
        token.dataset.kind = "poem";
        token.dataset.glyph = item.text;
        token.dataset.bits = item.bits;
        token.dataset.note = item.note;
        token.title = item.note + "؛ الرمز: " + item.bits;
        token.append(element("span", "letter-token-bits", item.bits));
        token.append(element("span", "letter-token-glyph", item.text));
        wordGroup.append(token);
        tokens.push(token);
        sideCount += 1;
      }
      if (wordGroup.childElementCount) track.append(wordGroup);
    }
    if (!sideCount) track.append(element("span", "letter-learning-empty", "لا تتوفر وحدات حرفية لهذا الشطر بعد."));
    row.append(track);
    section.append(row);
  }
  section.append(element("p", "letter-learning-footnote",
    "تُعرض الألف الفارقة بلا وزن لأنها لا تُنطق، وتُعرض حروف المد والألف المقصورة وفق أثرها الصوتي في التحليل. وعلامة ؟ تعني أن حركة الحرف لم تُحسم."));
  connectLetterPlayback(playButton, tokens, status, exampleCount);
  container.append(section);
}

function renderWitness(container, analysis) {
  const candidate = analysis.candidates?.length === 1 ? analysis.candidates[0] : null;
  const nearestName = analysis.sadr?.identification?.nearMatches?.[0]?.name
    || analysis.ajuz?.identification?.nearMatches?.[0]?.name;
  const witness = candidate
    ? PROSODY_WITNESSES.find(item => item.meterKey === candidate.key)
    : PROSODY_WITNESSES.find(item => item.meterName === nearestName);
  if (!witness) return;

  const card = element("div", "witness");
  card.append(element("strong", "", "شاهد شعري — " + witness.poet + "، " + witness.meterName));
  card.append(element("p", "", witness.sadr));
  card.append(element("p", "", witness.ajuz));
  const source = document.createElement("a");
  source.href = witness.sourceUrl;
  source.target = "_blank";
  source.rel = "noopener noreferrer";
  source.textContent = "مصدر الشاهد";
  card.append(element("small", "", witness.poemTitle));
  card.append(source);
  container.append(card);
}

function renderVerse(item, meterKey = null) {
  const analysis = prepareMeterDisplayAnalysis(item.analysis, meterKey);
  const matched = (analysis.candidates || []).length === 1;
  const ready = Boolean(analysis.sadr?.ready && analysis.ajuz?.ready);
  const card = element("article", "verse-result " + (matched ? "good" : "review"));
  const heading = element("h2");
  const autoVocalized = Boolean(item.vocalization?.usedForAnalysis && item.vocalization?.changed);
  heading.append(element("span", "status", matched ? autoVocalized ? "✓ مطابقة بعد تشكيل مقترح" : "✓ مطابق للقالب" : ready ? "⚠ يحتاج مراجعة" : "… استكمل الضبط"));
  heading.append(document.createTextNode("  ·  البيت " + (item.index + 1)));
  card.append(heading);

  if (matched) {
    const candidate = analysis.candidates[0];
    card.append(element("p", "verse-meta", "الوزن الموافق: " + candidate.name
      + ". المطابقة الحالية لا تلغي مراجعة النطق والرواية."));
    const phoneticLabels = [...new Set(analysis.candidates.flatMap(candidate =>
      (candidate.parses ?? []).flatMap(parse =>
        (parse.phoneticChanges ?? []).map(change => change.label).filter(Boolean)
      )
    ))];
    if (phoneticLabels.length) {
      card.append(element("p", "verse-meta", "القراءة الصوتية الموافقة: " + phoneticLabels.join("، ")
        + ". أبقى النص المكتوب كما هو؛ هذا وصف للنطق العروضي المقترح.")); 
    }
  } else if (ready && (analysis.candidates || []).length > 1) {
    card.append(element("p", "verse-meta", "يُرجع تعيين البحر إلى مقارنة الصدر والعجز وسائر أبيات القصيدة؛ لا يعرض هذا البيت وحده أكثر من حكم."));
  } else if (ready) {
    card.append(element("p", "verse-meta", "لم يتطابق الصدر والعجز مع قالب واحد من القوالب المسجلة."));
  } else {
    card.append(element("p", "verse-meta", "يلزم استكمال التشكيل أو مراجعة النطق قبل إصدار نتيجة."));
  }

  if (item.vocalization?.changed) {
    const suggestion = element("div", "tashkeel-suggestion");
    const safeForAnalysis = item.vocalization.usedForAnalysis === true;
    suggestion.append(element("strong", "", safeForAnalysis
      ? "اقتراح التشكيل الآلي — استُخدم داخليًا دون تغيير نصك"
      : "اقتراح تشكيل غير مكتمل — لم يُستخدم في فحص الوزن"));
    suggestion.append(element("p", "", "الصدر: " + item.vocalization.suggestedSadr));
    suggestion.append(element("p", "", "العجز: " + item.vocalization.suggestedAjuz));
    suggestion.append(element("p", "verse-meta", safeForAnalysis
      ? "اجتاز الاقتراح فحص اكتمال الحركات وفق قواعد الماسح الحالية. قد يقع خطأ سياقي؛ راجع الحركات قبل اعتمادها."
      : "لم يجتز الاقتراح فحص اكتمال الحركات؛ استُخدم نصك الأصلي في التحليل ولم يصدر حكم وزن اعتمادًا على هذا الاقتراح."));
    if (safeForAnalysis) {
      const accept = element("button", "secondary", "اعتماد التشكيل في النص");
      accept.type = "button";
      accept.addEventListener("click", () => adoptSuggestedVocalization(item.index, item.vocalization));
      suggestion.append(accept);
    }
    card.append(suggestion);
  } else if (item.vocalization?.status === "unavailable" || item.vocalization?.status === "partial") {
    card.append(element("p", "verse-meta", "تعذر استكمال التشكيل الآلي لهذا البيت؛ بقي نصك كما كتبته ولم يُصدر المحرك حكمًا قطعيًا."));
  }

  if (item.vocalization?.meterGuidedAlternatives?.length) {
    const alternatives = element("div", "tashkeel-alternatives");
    alternatives.append(element("strong", "", "قراءات بديلة يساندها الوزن"));
    alternatives.append(element("p", "verse-meta", "هذه قراءات مقترحة من النموذج توافق قالبًا عروضيًا مسجلًا؛ وليست إثباتًا لصحة النطق. اختر تجربة القراءة إذا وافقت قصدك."));
    for (const alternative of item.vocalization.meterGuidedAlternatives) {
      const option = element("div", "tashkeel-alternative");
      option.append(element("p", "", "الصدر: " + alternative.suggestedSadr));
      option.append(element("p", "", "العجز: " + alternative.suggestedAjuz));
      option.append(element("small", "verse-meta", "القوالب الموافقة: " + alternative.meterNames.join("، ")));
      const tryReading = element("button", "secondary", "جرّب هذه القراءة");
      tryReading.type = "button";
      tryReading.addEventListener("click", () => adoptSuggestedVocalization(item.index, alternative));
      option.append(tryReading);
      alternatives.append(option);
    }
    card.append(alternatives);
  }

  const sadrLabel = element("strong", "muted", "تقطيع الصدر");
  card.append(sadrLabel);
  renderScansion(card, analysis.sadr, matched, analysis.reasoning?.criticalReview, "الصدر");
  card.append(element("strong", "muted", "تقطيع العجز"));
  renderScansion(card, analysis.ajuz, matched, analysis.reasoning?.criticalReview, "العجز");
  renderLetterLearning(card, analysis, item.index === 0);

  if (!matched && analysis.reasoning?.criticalReview?.findings?.length) {
    const findings = analysis.reasoning.criticalReview.findings.slice(0, 4)
      .map(finding => finding.side + "، الموضع " + finding.position + ": " + finding.description);
    card.append(element("div", "diagnostic", "مواضع تحتاج إلى فحص: " + findings.join("؛ ")));
  } else if (matched) {
    card.append(element("p", "verse-meta", "لا تظهر مخالفة في المطابقة المشتركة الحالية."));
  }

  renderWitness(card, analysis);
  return card;
}


function renderMeterLibrary() {
  const grid = document.querySelector("#meter-library-grid");
  const search = document.querySelector("#meter-search");
  const tools = grid.parentElement.querySelector(".library-tools");
  grid.replaceChildren();
  meterVoiceButtons.clear();

  const presetRow = element("div", "voice-preset-row");
  const presetLabel = element("label", "", "تغيير نبرة المنشد");
  presetLabel.htmlFor = "meter-voice-preset";
  const preset = document.createElement("select");
  preset.id = "meter-voice-preset";
  preset.className = "voice-preset";
  for (const [key, option] of Object.entries(PROSODY_VOICE_PRESETS)) {
    const item = document.createElement("option");
    item.value = key;
    item.textContent = option.label;
    preset.append(item);
  }
  preset.value = selectedVoicePreset;
  preset.addEventListener("change", () => {
    selectedVoicePreset = Object.hasOwn(PROSODY_VOICE_PRESETS, preset.value) ? preset.value : "natural";
    applyVoicePreset();
  });
  presetRow.append(presetLabel, preset);
  tools.append(presetRow);

  for (const meter of METER_CATALOG) {
    const tile = element("div", "meter-tile");
    const footNames = meter.feet.map(key => FOOT_CATALOG[key]?.name || key);
    const form = meter.form || (meter.key.endsWith("-majzu") ? "مجزوء" : "القالب الأساس");
    tile.dataset.search = [meter.name, form, ...footNames].join(" ").toLocaleLowerCase("ar");

    const copy = element("div", "meter-tile-copy");
    copy.append(element("strong", "", meter.name));
    copy.append(element("span", "", form + " · " + footNames.join(" / ")));
    tile.append(copy);

    const play = element("button", "meter-play", "▶");
    play.type = "button";
    play.disabled = true;
    play.dataset.meterKey = meter.key;
    play.dataset.meterName = meter.name;
    play.setAttribute("aria-pressed", "false");
    play.setAttribute("aria-label", "لا يوجد تسجيل لبحر " + meter.name);
    play.title = "لا يوجد تسجيل مأذون محفوظ لهذا البحر على هذا الجهاز.";
    play.addEventListener("click", () => { void playMeterVoice(play, meter); });
    meterVoiceButtons.set(meter.key, play);
    tile.append(play);

    copy.append(renderMeterVoiceImport(meter, play));
    grid.append(tile);
  }

  search.addEventListener("input", () => {
    const query = search.value.trim().toLocaleLowerCase("ar");
    for (const tile of grid.children) {
      tile.hidden = query.length > 0 && !tile.dataset.search.includes(query);
    }
  });

  void loadMeterVoiceClips();
}

function resetDashboard() {
  document.querySelector("#meter-summary").className = "card status-banner neutral";
  document.querySelector("#meter-summary-title").textContent = "أدخل بيتا لبدء التحليل";
  document.querySelector("#meter-summary-text").textContent = "سيظهر هنا البحر بعد فحص التفعيلات ومقارنة الأبيات.";
  document.querySelector("#meter-summary-count").textContent = "—";
  document.querySelector("#meter-name").textContent = "لم يتحدد بعد";
  document.querySelector("#meter-form").textContent = "الصورة العروضية: غير محسومة";
  document.querySelector("#meter-feet").replaceChildren();
  document.querySelector("#scansion-intro").textContent = "سيظهر تقطيع الصدر والعجز بعد التحليل.";
  document.querySelector("#scansion-preview").replaceChildren();
  document.querySelector("#variation-note").textContent = "تظهر التغييرات المرخصة فقط عندما يطابق البيت قالبا مسجلا.";
  document.querySelector("#indicator-verses").textContent = "0";
  document.querySelector("#indicator-compatible").textContent = "—";
  document.querySelector("#indicator-compatible-fill").style.width = "0%";
  document.querySelector("#indicator-readiness").textContent = "بانتظار النص";
  document.querySelector("#indicator-readiness").className = "indicator-value muted";
  document.querySelector("#meter-candidates").replaceChildren();
  document.querySelector("#broken-summary").textContent = "لم يُحلل أي بيت بعد. سيُبرز الميزان موضع الكسر عند ثبوته في الرموز وحروف الكلمة."
  document.querySelector("#broken-summary").className = "diagnostic-empty";
  document.querySelector("#broken-details").replaceChildren();
}

function renderFeet(container, parse) {
  if (!parse?.feet?.length) return;
  for (const foot of parse.feet) {
    const chip = element("span", "foot-chip" + (foot.rule && foot.rule !== "سالمة" ? " changed" : ""));
    const footLabel = foot.footKey === "mafailun" && foot.rule === "القبض" && foot.actualName
      ? foot.actualName
      : foot.actualName
        ? (foot.base || "تفعيلة") + " ← " + foot.actualName
        : (foot.base || "تفعيلة");
    chip.append(element("strong", "", footLabel));
    if (foot.rule && foot.rule !== "سالمة") {
      chip.append(element("small", "", foot.rule + (foot.position ? " · " + foot.position : "")));
    }
    container.append(chip);
    if (foot.aestheticNote) {
      container.append(element("small", "aesthetic-note", foot.aestheticNote));
    }
  }
}

function updateCandidateLibrary(report) {
  const host = document.querySelector("#meter-candidates");
  host.replaceChildren();
  if (!report.meter || !report.meterKey) return;
  const candidate = (report.possibleMeters || []).find(item => item.key === report.meterKey);
  if (!candidate) return;
  const chip = element("div", "candidate-chip");
  chip.append(element("strong", "", candidate.name));
  chip.append(element("span", "", "متوافق في " + candidate.possibleSupport + " من " + report.totalVerses + " بيتًا"));
  host.append(chip);
}

function updateDiagnostic(report) {
  const summary = document.querySelector("#broken-summary");
  const details = document.querySelector("#broken-details");
  details.replaceChildren();
  const findings = [];
  (report.verses || []).forEach(item => {
    const analysis = item.analysis;
    const critical = analysis.reasoning?.criticalReview;
    if (critical?.findings?.length) {
      critical.findings.slice(0, 8).forEach(finding => {
        findings.push({
          verse: item.index + 1,
          side: finding.side,
          position: finding.position,
          description: finding.description
        });
      });
    } else if (!analysis.candidates?.length && analysis.sadr?.ready && analysis.ajuz?.ready) {
      findings.push({ verse: item.index + 1, side: "البيت", position: null,
        description: "الصدر والعجز لا يشتركان في قالب واحد من القوالب المسجلة." });
    }
  });
  if (report.basitDarbConsistency?.message) {
    details.append(element("div", "diagnostic-item", "اتساق ضرب البسيط وقافيته: " + report.basitDarbConsistency.message));
  }
  if (!findings.length) {
    summary.textContent = report.basitDarbConsistency?.message
      || "لم يرصد التحليل موضع اختلاف في القوالب المشتركة الحالية."
    summary.className = "diagnostic-empty";
    return;
  }
  summary.textContent = "مواضع اختلاف عروضية رصدها التحليل وتحتاج إلى مراجعة:"
  summary.className = "diagnostic-empty";
  findings.slice(0, 16).forEach(finding => {
    const position = finding.position ? " · الوحدة " + finding.position : "";
    details.append(element("div", "diagnostic-item",
      "البيت " + finding.verse + " · " + finding.side + position + ": " + finding.description));
  });
}

function updateDashboard(report) {
  updateLiveWeightFromReport(report);
  const total = report.totalVerses || report.verses.length;
  const compatible = report.meter ? report.compatibleVerses : null;
  const banner = document.querySelector("#meter-summary");
  const title = document.querySelector("#meter-summary-title");
  const text = document.querySelector("#meter-summary-text");
  banner.className = "card status-banner " + (report.meter ? "" : report.status === "insufficient-evidence" ? "warning" : "neutral");
  title.textContent = report.meter
    ? "البحر: " + report.meter
    : "لم يتحدد البحر من النص الحالي";
  text.textContent = report.message;
  document.querySelector("#meter-summary-count").textContent =
    compatible === null ? "—" : compatible + "/" + total;

  document.querySelector("#indicator-verses").textContent = String(total);
  document.querySelector("#indicator-compatible").textContent =
    compatible === null ? "غير محسوم" : compatible + " / " + total;
  document.querySelector("#indicator-compatible-fill").style.width =
    compatible === null || !total ? "0%" : (Math.min(1, compatible / total) * 100) + "%";

  const readiness = report.needsReviewVerses > 0
    ? "تحتاج إلى استكمال الضبط"
    : report.unmatchedVerses > 0 ? "اكتمل الضبط وتبقى المطابقة" : "اكتمل فحص القوالب";
  const readinessNode = document.querySelector("#indicator-readiness");
  readinessNode.textContent = readiness;
  readinessNode.className = "indicator-value" + (report.needsReviewVerses > 0 ? " warn" : "");

  const primaryItem = report.meterKey
    ? report.verses.find(item => item.analysis.candidates?.some(candidate => candidate.key === report.meterKey))
    : null;
  const firstCandidate = primaryItem?.analysis.reasoning.commonCandidates
    ?.find(candidate => candidate.key === report.meterKey);
  const meterName = document.querySelector("#meter-name");
  const meterForm = document.querySelector("#meter-form");
  const feetHost = document.querySelector("#meter-feet");
  feetHost.replaceChildren();

  if (report.meter) {
    meterName.textContent = report.meter;
    meterForm.textContent = firstCandidate?.formAssessment?.label || "الصورة العروضية: تحتاج إلى مراجعة المصدر";
  } else {
    meterName.textContent = "لم يتحدد بعد";
    meterForm.textContent = "تحتاج النتيجة إلى استكمال التشكيل أو مراجعة أبيات أخرى.";
  }

  if (firstCandidate) {
    const sadrParse = selectPreferredDisplayParse(firstCandidate.sadr?.parses);
    const ajuzParse = selectPreferredDisplayParse(firstCandidate.ajuz?.parses);
    feetHost.append(element("small", "subtle", "الصدر"));
    renderFeet(feetHost, sadrParse);
    feetHost.append(element("small", "subtle", "العجز"));
    renderFeet(feetHost, ajuzParse);
  }

  const scansionHost = document.querySelector("#scansion-preview");
  scansionHost.replaceChildren();
  const firstVerse = prepareMeterDisplayAnalysis(report.verses[0]?.analysis, report.meterKey);
  const rhymeNote = document.querySelector("#rhyme-note");
  const basitRelevant = report.meterKey === "basit"
    || firstVerse?.candidates?.some(candidate => candidate.key === "basit")
    || firstVerse?.sadr?.identification?.candidates?.some(candidate => candidate.key === "basit")
    || firstVerse?.ajuz?.identification?.candidates?.some(candidate => candidate.key === "basit");
  if (basitRelevant && firstVerse?.tasriAssessment) {
    const assessment = firstVerse.tasriAssessment;
    if (assessment.compatible) {
      const rawi = assessment.sadr?.rawi || assessment.ajuz?.rawi;
      const sadrWasl = assessment.sadr?.wasl?.family;
      const ajuzWasl = assessment.ajuz?.wasl?.family;
      const waslText = sadrWasl && ajuzWasl
        ? " والوصل متوافق بين الشطرين."
        : "";
      rhymeNote.textContent = "تصريع المطلع متوافق؛ الروي: "
        + (rawi || "متطابق")
        + "." + waslText
        + " لذلك لا تُرفض صورة العروض المقطوعة لمجرد ظهور فَعْلُنْ.";
    } else {
      rhymeNote.textContent = "لم يثبت تصريع المطلع من القافية؛ لا يعتمد المحرك فَعْلُنْ في العروض بهذا الموضع دون تحقق التصريع.";
    }
  } else if (report.basitDarbConsistency?.qafiya?.message) {
    rhymeNote.textContent = report.basitDarbConsistency.qafiya.message;
  } else if (report.meterKey === "basit") {
    rhymeNote.textContent = "تم التعرف على البسيط. يحتاج فحص ثبات الروي والردف إلى بيتين على الأقل.";
  } else {
    rhymeNote.textContent = "يظهر فحص الروي والردف عند التعرف على البسيط أو عند توفر أبيات تكفي لمراجعة القافية؛ لا يُعرض حرف روي بالتخمين.";
  }
  if (firstVerse) {
    const combinedPattern = String(firstVerse.sadr?.pattern || "") + String(firstVerse.ajuz?.pattern || "");
    const movingCount = (combinedPattern.match(/1/gu) || []).length;
    const stillCount = (combinedPattern.match(/0/gu) || []).length;
    document.querySelector("#scansion-intro").textContent =
      "البيت الأول — " + movingCount + " متحرك، " + stillCount + " ساكن. تظهر العلامات الحمراء عند ثبوت الكسر فقط.";
    const sadrTitle = element("strong", "subtle", "الصدر");
    scansionHost.append(sadrTitle);
    renderScansion(scansionHost, firstVerse.sadr, firstVerse.candidates?.length > 0, firstVerse.reasoning?.criticalReview, "الصدر");
    const ajuzTitle = element("strong", "subtle", "العجز");
    scansionHost.append(ajuzTitle);
    renderScansion(scansionHost, firstVerse.ajuz, firstVerse.candidates?.length > 0, firstVerse.reasoning?.criticalReview, "العجز");
  }

  const variations = [];
  for (const item of report.verses) {
    for (const candidate of item.analysis.reasoning?.commonCandidates || []) {
      for (const side of ["sadr", "ajuz"]) {
        for (const parse of candidate[side]?.parses || []) {
          for (const foot of parse.feet || []) {
            if (foot.rule && foot.rule !== "سالمة") {
              variations.push(foot.rule + " في " + foot.base);
            }
          }
        }
      }
    }
  }
  const uniqueVariations = [...new Set(variations)];
  document.querySelector("#variation-note").textContent = uniqueVariations.length
    ? uniqueVariations.join("، ")
    : "لا توجد تغييرات مرخصة ظاهرة في المطابقات الحالية؛ لا يعني ذلك نفي بقية الصور غير المغطاة.";

  updateCandidateLibrary(report);
  updateDiagnostic(report);
}

function clearForInputIssue(message) {
  resetDashboard();
  document.querySelector("#meter-summary-title").textContent = "أكمل إدخال الشطرين";
  document.querySelector("#meter-summary-text").textContent = message;
  document.querySelector("#meter-summary").className = "card status-banner warning";
  results.replaceChildren(element("div", "card empty-state", message));
}


async function analyzePoem(scrollTarget) {
  stopLetterPlayback("توقف التتبع لتحديث نتيجة التحليل.");
  window.clearTimeout(analysisTimer);
  const parsed = syncPoemInput();
  const sequence = ++analysisSequence;
  if (!poemText.value.trim()) {
    clearForInputIssue("أدخل بيتا أو قصيدة قبل بدء التحليل.");
    return;
  }
  if (parsed.issue || !parsed.verses.length) {
    clearForInputIssue(parsed.issue || "تعذر تقسيم النص إلى صدر وعجز.");
    await renderPartialLiveWeight(sequence);
    return;
  }

  analyzeButton.disabled = true;
  scanButton.disabled = true;
  meterButton.disabled = true;
  results.replaceChildren(element("div", "card empty-state", "جارٍ فحص الأبيات والتشكيل محليا…"));
  try {
    const verses = parsed.verses.map(verse => [verse.sadr, verse.ajuz]);
    if (partialTashkeelPromise) {
      try { await partialTashkeelPromise; } catch {}
      if (sequence !== analysisSequence) return;
    }
    const report = await analyzePoemWithLearning(verses, { sourceVerses: parsed.verses });
    if (sequence !== analysisSequence) return;
    updateDashboard(report);
    const fragment = document.createDocumentFragment();
    report.verses.forEach(item => fragment.append(renderVerse(item, report.meterKey)));
    results.replaceChildren(fragment);
    if (scrollTarget) {
      const target = document.querySelector(scrollTarget);
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  } catch {
    if (sequence === analysisSequence) {
      clearForInputIssue("تعذر إكمال الفحص الآن. أبقِ نص القصيدة محفوظا ثم أعد المحاولة.");
    }
  } finally {
    if (sequence === analysisSequence) {
      analyzeButton.disabled = false;
      scanButton.disabled = false;
      meterButton.disabled = false;
    }
  }
}

function scheduleAnalysis() {
  renderLiveDraft();
  stopLetterPlayback("توقف التتبع لأن النص تغيّر.");
  resizePoemInput();
  window.clearTimeout(analysisTimer);
  analysisSequence += 1;
  analyzeButton.disabled = false;
  scanButton.disabled = false;
  meterButton.disabled = false;
  resetDashboard();
  if (!autoDetection.checked) {
    document.querySelector("#meter-summary-title").textContent = "النص تغيّر؛ أعد الفحص";
    document.querySelector("#meter-summary-text").textContent = "الفحص التلقائي متوقف. اضغط زر فحص الميزان لعرض نتيجة النص الحالي.";
    results.replaceChildren(element("div", "card empty-state", "النص تغيّر؛ أعد التحليل لتحديث التقطيع والنتيجة."));
    return;
  }
  document.querySelector("#meter-summary-title").textContent = "جارٍ تحديث التحليل";
  document.querySelector("#meter-summary-text").textContent = "سيُعاد فحص النص بعد توقف الكتابة.";
  results.replaceChildren(element("div", "card empty-state", "جارٍ إعادة تحليل النص الحالي…"));
  analysisTimer = window.setTimeout(() => analyzePoem(), 900);
}

analyzeButton.addEventListener("click", () => analyzePoem("#meter-summary"));
scanButton.addEventListener("click", () => analyzePoem("#scansion-summary"));
meterButton.addEventListener("click", () => analyzePoem("#meter-detail"));
poemText.addEventListener("input", scheduleAnalysis);
liveMeterSelect?.addEventListener("change", () => {
  if (lastLiveReport) updateLiveWeightFromReport(lastLiveReport);
  else renderLiveDraft();
});
autoDetection.addEventListener("change", () => {
  window.clearTimeout(analysisTimer);
  if (autoDetection.checked && poemText.value.trim()) scheduleAnalysis();
});

renderMeterLibrary();
populateLiveMeterSelect();
resizePoemInput();
renderLiveDraft();
resetDashboard();

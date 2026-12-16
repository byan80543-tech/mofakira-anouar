import { createProsodySymbolRow } from "./anwar-prosody-symbols.js?v=20261212-official-pattern-text";
import { analyzePoemWithLearning } from "./anwar-prosody-runtime-learning.js";
import { analyzePoemQafiya } from "./anwar-prosody-qafiya.js?v=20261216-qafiya-wasl-khurooj-4";
import { PROSODY_WITNESSES } from "./anwar-prosody-evidence.js";
import { METER_CATALOG, FOOT_CATALOG, scanHemistich } from "./anwar-prosody-scanner.js?v=20261215-basit-default-cadence-1";
import { getProsodyMeterFootTemplate } from "./anwar-prosody-foot-vocalization.js?v=20261215-basit-default-cadence-1";
import { buildLetterScansion } from "./anwar-prosody-letter-learning.js?v=20261213-qafiya-ithlaq";
import { parsePoemText } from "./anwar-poem-text.js";
import { prepareVersesWithTashkeel } from "./anwar-prosody-tashkeel-bridge.js?v=20261214-explicit-rawi-vowel";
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
const autoDetection = document.querySelector("#auto-detect");
const liveSadrTrack = document.querySelector("#live-sadr-track");
const liveAjuzTrack = document.querySelector("#live-ajuz-track");
const prosodyFocusDialog = document.querySelector("#prosody-focus-dialog");
const prosodyFocusClose = document.querySelector("#prosody-focus-close");
const prosodyFocusSadrText = document.querySelector("#prosody-focus-sadr-text");
const prosodyFocusAjuzText = document.querySelector("#prosody-focus-ajuz-text");
const prosodyFocusSadrTrack = document.querySelector("#prosody-focus-sadr-track");
const prosodyFocusAjuzTrack = document.querySelector("#prosody-focus-ajuz-track");
const prosodyFocusTriggers = document.querySelectorAll("[data-prosody-focus-trigger]");
let prosodyFocusReturnTarget = null;
const meterLibraryDrawer = document.querySelector("#meter-library");
const meterLibraryToggle = document.querySelector("#meter-library-toggle");
const analysisOutput = document.querySelector("#analysis-output");
const analysisOutputHome = document.querySelector("#analysis-output-home");
const analysisSidebar = document.querySelector("#analysis-sidebar");
const analysisSidebarHome = document.querySelector("#analysis-sidebar-home");
const prosodyResultsDialog = document.querySelector("#prosody-results-dialog");
const prosodyResultsContent = document.querySelector("#prosody-results-content");
const prosodyResultsLoading = document.querySelector("#prosody-results-loading");
const prosodyResultsClose = document.querySelector("#prosody-results-close");
let prosodyResultsReturnSelection = null;

function setMeterLibraryExpanded(expanded, scrollToPanel = false) {
  if (!meterLibraryDrawer || !meterLibraryToggle) return;
  meterLibraryDrawer.hidden = !expanded;
  meterLibraryToggle.setAttribute("aria-expanded", String(expanded));
  meterLibraryToggle.setAttribute("aria-label",
    expanded ? "إخفاء موسوعة البحور الستة عشر" : "فتح موسوعة البحور الستة عشر");
  meterLibraryToggle.title = expanded ? "إخفاء موسوعة البحور الستة عشر" : "فتح موسوعة البحور الستة عشر";
  if (scrollToPanel && expanded) meterLibraryDrawer.scrollIntoView({ behavior: "smooth", block: "start" });
}

meterLibraryToggle?.addEventListener("click", () => {
  const opening = Boolean(meterLibraryDrawer?.hidden);
  setMeterLibraryExpanded(opening, opening);
});

document.querySelectorAll('a[href="#meter-library"]').forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();
    setMeterLibraryExpanded(true, true);
  });
});
let partialTashkeelPromise = null;
let partialTashkeelTimer = 0;
let analysisTimer = 0;
let analysisSequence = 0;
const meterVoiceClips = new Map();
const meterVoiceButtons = new Map();
let activeVoiceButton = null;
let activeVoiceKey = null;
let activeVoiceObjectUrl = null;
let selectedVoicePreset = "natural";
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

function installMeterLibrarySymbolFocus(grid) {
  if (!grid || grid.dataset.symbolFocusReady === "true") return;
  grid.dataset.symbolFocusReady = "true";

  const layer = element("div", "prosody-symbol-focus-layer");
  layer.hidden = true;
  const dialog = element("section", "prosody-symbol-focus-card");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", "prosody-symbol-focus-title");

  const heading = element("div", "prosody-symbol-focus-heading");
  const title = element("strong", "", "معاينة مكبّرة للرمز");
  title.id = "prosody-symbol-focus-title";
  const close = element("button", "prosody-symbol-focus-close", "إغلاق");
  close.type = "button";
  close.setAttribute("aria-label", "إغلاق معاينة الرمز");
  const glyph = element("span", "prosody-symbol-focus-glyph", "؟");
  glyph.setAttribute("aria-hidden", "true");
  const meaning = element("strong", "prosody-symbol-focus-meaning", "رمز غير محسوم");
  const note = element("p", "prosody-symbol-focus-note", "اضغط على الرمز لقراءته بحجم أوضح.");

  heading.append(title, close);
  dialog.append(heading, glyph, meaning, note);
  layer.append(dialog);
  document.body.append(layer);

  let returnFocus = null;
  const closeDialog = () => {
    layer.hidden = true;
    if (returnFocus?.isConnected) {
      try { returnFocus.focus({ preventScroll: true }); } catch { returnFocus.focus(); }
    }
    returnFocus = null;
  };
  const openDialog = cell => {
    const symbol = String(cell.textContent || "").trim();
    returnFocus = cell;
    glyph.textContent = symbol || "؟";
    glyph.className = "prosody-symbol-focus-glyph " +
      (symbol === "/" ? "is-moving" : symbol === "0" ? "is-still" : "is-unknown");
    meaning.textContent = symbol === "/" ? "حرف متحرك ( / )"
      : symbol === "0" ? "حرف ساكن ( 0 )" : "رمز غير محسوم ( ؟ )";
    note.textContent = symbol === "/"
      ? "يمثل الحرف الذي يحمل حركة قصيرة: فتحة أو ضمة أو كسرة."
      : symbol === "0"
        ? "يمثل الحرف الساكن، ويدخل كذلك في مواضع حروف المد عند التقطيع."
        : "لم يكتمل تحديد الرمز في هذا الموضع.";
    layer.hidden = false;
    close.focus();
  };

  close.addEventListener("click", closeDialog);
  layer.addEventListener("click", event => {
    if (event.target === layer) closeDialog();
  });
  document.addEventListener("keydown", event => {
    if (!layer.hidden && event.key === "Escape") {
      event.preventDefault();
      closeDialog();
    }
  });

  // The preview is deliberately scoped to the sixteen-meter reference library.
  // Game symbols remain ordinary, immediate interaction targets.
  for (const cell of grid.querySelectorAll(".meter-tile .prosody-game-symbol")) {
    cell.tabIndex = 0;
    cell.setAttribute("role", "button");
    const symbol = String(cell.textContent || "").trim();
    const name = symbol === "/" ? "متحرك" : symbol === "0" ? "ساكن" : "رمز غير محسوم";
    cell.setAttribute("aria-label", name + "؛ اضغط لتكبير الرمز");
    cell.title = "اضغط لتكبير الرمز";
  }

  grid.addEventListener("click", event => {
    const cell = event.target.closest?.(".meter-tile .prosody-game-symbol");
    if (!cell || !grid.contains(cell)) return;
    openDialog(cell);
  });
  grid.addEventListener("keydown", event => {
    const cell = event.target.closest?.(".meter-tile .prosody-game-symbol");
    if (!cell || !grid.contains(cell) || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    openDialog(cell);
  });
}



function preferLiveQafiyaReading(hemistichAnalysis) {
  const ishba = hemistichAnalysis?.readings?.find(reading =>
    reading.mode === "ishba" && Array.isArray(reading.trace)
  );
  return ishba
    ? { ...hemistichAnalysis, pattern: ishba.pattern, trace: ishba.trace }
    : hemistichAnalysis;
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
  const allTokens = (letterMap.words || []).flatMap(word => word.tokens || [])
    .filter(token => token.state !== "silent");
  const latestTokenIndex = allTokens.length - 1;
  for (const word of letterMap.words || []) {
    const wordNode = element("span", "live-word");
    for (const token of word.tokens || []) {
      if (token.state === "silent") continue;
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
      const displayedBits = bits || "؟";
      node.append(createProsodySymbolRow(displayedBits, "live-token-bits", { errorIndexes: isError ? new Set(binary.map((_, index) => index)) : undefined }));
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
  syncProsodyFocusView();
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
  const draft = liveDraftHalves();
  renderLiveHalf(liveSadrTrack, scanHemistich(draft.sadr, { pauseAtEnd: false }), null, "الصدر");
  renderLiveHalf(liveAjuzTrack, preferLiveQafiyaReading(
    scanHemistich(draft.ajuz, { pauseAtEnd: false })
  ), null, "العجز");
}

async function renderPartialLiveWeight(sequence) {
  const draft = liveDraftHalves();
  if (!draft.sadr && !draft.ajuz) {
    renderLiveDraft();
    return;
  }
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
    // Never display a half-formed model path as if it were a complete reading.
    // The raw draft remains visible until both halves pass scanner completeness.
    const canUseSuggestion = suggestion?.usedForAnalysis === true;
    const sadrText = canUseSuggestion ? suggestion.suggestedSadr : draft.sadr;
    const ajuzText = canUseSuggestion ? suggestion.suggestedAjuz : draft.ajuz;
    renderLiveHalf(liveSadrTrack, scanHemistich(sadrText, { pauseAtEnd: false }), null, "الصدر");
    renderLiveHalf(liveAjuzTrack, preferLiveQafiyaReading(
      scanHemistich(ajuzText, { pauseAtEnd: false })
    ), null, "العجز");
  } catch {
    if (sequence === analysisSequence) renderLiveDraft();
  } finally {
    if (task && partialTashkeelPromise === task) partialTashkeelPromise = null;
  }
}

function updateLiveWeightFromReport(report) {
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
}


function syncProsodyFocusView(force = false) {
  if (!prosodyFocusDialog || (!force && !prosodyFocusDialog.open)) return;
  const draft = liveDraftHalves();
  if (prosodyFocusSadrText) {
    prosodyFocusSadrText.textContent = draft.sadr || "يظهر الصدر هنا مع الكتابة.";
  }
  if (prosodyFocusAjuzText) {
    prosodyFocusAjuzText.textContent = draft.ajuz || "يظهر العجز هنا بعد فصل الشطرين.";
  }
  const mirrorTrack = (source, target) => {
    if (!source || !target) return;
    target.replaceChildren(...Array.from(source.childNodes, node => node.cloneNode(true)));
  };
  mirrorTrack(liveSadrTrack, prosodyFocusSadrTrack);
  mirrorTrack(liveAjuzTrack, prosodyFocusAjuzTrack);
}

function restoreProsodyFocusTarget() {
  document.documentElement.classList.remove("prosody-focus-open");
  const target = prosodyFocusReturnTarget;
  prosodyFocusReturnTarget = null;
  if (target?.isConnected) target.focus({ preventScroll: true });
}

function openProsodyFocus(event) {
  if (!prosodyFocusDialog) return;
  prosodyFocusReturnTarget = event.currentTarget;
  syncProsodyFocusView(true);
  document.documentElement.classList.add("prosody-focus-open");
  try {
    if (typeof prosodyFocusDialog.showModal === "function") {
      prosodyFocusDialog.showModal();
    } else {
      prosodyFocusDialog.setAttribute("open", "");
    }
  } catch {
    prosodyFocusDialog.setAttribute("open", "");
  }
  prosodyFocusClose?.focus({ preventScroll: true });
}

function closeProsodyFocus() {
  if (!prosodyFocusDialog) return;
  try {
    if (prosodyFocusDialog.open && typeof prosodyFocusDialog.close === "function") {
      prosodyFocusDialog.close();
      return;
    }
  } catch {}
  prosodyFocusDialog.removeAttribute("open");
  restoreProsodyFocusTarget();
}

function restoreProsodyResultsHome() {
  if (analysisOutputHome?.parentNode && analysisOutput?.parentNode !== analysisOutputHome.parentNode) {
    analysisOutputHome.after(analysisOutput);
  }
  if (analysisSidebarHome?.parentNode && analysisSidebar?.parentNode !== analysisSidebarHome.parentNode) {
    analysisSidebarHome.after(analysisSidebar);
  }
  document.documentElement.classList.remove("prosody-results-open");
  if (poemText) {
    poemText.focus({ preventScroll: true });
    if (prosodyResultsReturnSelection) {
      try {
        poemText.setSelectionRange(
          prosodyResultsReturnSelection.start,
          prosodyResultsReturnSelection.end,
          prosodyResultsReturnSelection.direction
        );
      } catch {}
    }
  }
  prosodyResultsReturnSelection = null;
}

function openProsodyResultsDialog({ loading = false } = {}) {
  if (!prosodyResultsDialog || !prosodyResultsContent || !analysisOutput) return false;

  if (!prosodyResultsDialog.open) {
    prosodyResultsReturnSelection = {
      start: poemText.selectionStart,
      end: poemText.selectionEnd,
      direction: poemText.selectionDirection
    };
  }

  // Move the actual result nodes; never clone the report or maintain a second UI state.
  if (analysisOutput.parentNode !== prosodyResultsContent) {
    prosodyResultsContent.append(analysisOutput);
  }
  if (analysisSidebar && analysisSidebar.parentNode !== prosodyResultsContent) {
    prosodyResultsContent.append(analysisSidebar);
  }
  if (prosodyResultsLoading) prosodyResultsLoading.hidden = !loading;
  prosodyResultsContent.scrollTop = 0;
  document.documentElement.classList.add("prosody-results-open");

  if (!prosodyResultsDialog.open) {
    try {
      if (typeof prosodyResultsDialog.showModal === "function") {
        prosodyResultsDialog.showModal();
      } else {
        prosodyResultsDialog.setAttribute("open", "");
      }
    } catch {
      prosodyResultsDialog.setAttribute("open", "");
    }
  }
  prosodyResultsClose?.focus({ preventScroll: true });
  return true;
}

function closeProsodyResultsDialog() {
  if (!prosodyResultsDialog) return;
  try {
    if (prosodyResultsDialog.open && typeof prosodyResultsDialog.close === "function") {
      prosodyResultsDialog.close();
      return;
    }
  } catch {}
  prosodyResultsDialog.removeAttribute("open");
  restoreProsodyResultsHome();
}

prosodyResultsClose?.addEventListener("click", closeProsodyResultsDialog);
prosodyResultsDialog?.addEventListener("close", restoreProsodyResultsHome);
prosodyResultsDialog?.addEventListener("click", event => {
  if (event.target === prosodyResultsDialog) closeProsodyResultsDialog();
});
prosodyResultsDialog?.addEventListener("keydown", event => {
  if (event.key === "Escape" && typeof prosodyResultsDialog.close !== "function") {
    event.preventDefault();
    closeProsodyResultsDialog();
  }
});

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

  const symbolLine = createProsodySymbolRow(symbols, "scansion", { errorIndexes });
  symbolLine.dir = "rtl";
  symbolLine.style.setProperty("--prosody-symbol-count", String(symbolLine.childElementCount || 1));
  container.append(symbolLine);

  // Align each written grapheme under the exact symbol span produced by the
  // phonetic trace. Shadda and other multi-unit letters remain grouped.
  const letterMap = buildLetterScansion(analysis);
  const letterTokens = (letterMap.words || []).flatMap(word => word.tokens || [])
    .filter(token => token.state !== "silent" && /^[01]+$/u.test(String(token.bits || "")));
  const mappedPattern = letterTokens.map(token => token.bits).join("");
  if (mappedPattern === symbols.join("")) {
    const letterLine = element("div", "scansion-letters");
    letterLine.dir = "rtl";
    letterLine.style.setProperty("--prosody-symbol-count", String(symbols.length || 1));
    let tokenStart = 0;
    for (const token of letterTokens) {
      const bits = String(token.bits);
      const tokenNode = element("span", "scansion-letter");
      tokenNode.style.gridColumn = "span " + bits.length;
      tokenNode.textContent = token.text || token.letter || "";
      tokenNode.title = token.note || "الحرف المقابل لهذا الموضع العروضي";
      if ([...errorIndexes].some(index => index >= tokenStart && index < tokenStart + bits.length)) {
        tokenNode.classList.add("is-error");
      }
      letterLine.append(tokenNode);
      tokenStart += bits.length;
    }
    container.append(letterLine);
  }

  if (confirmedBreak && brokenWordIndexes.size) {
    const words = analysis.words || (analysis.normalized || "").split(/\s+/u);
    const wordLine = element("div", "scansion-words");
    words.forEach((word, index) => {
      wordLine.append(element("span", "scansion-word" + (brokenWordIndexes.has(index) ? " error" : ""), word));
    });
    container.append(wordLine);
  }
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

  container.append(card);
}

function renderVerse(item, meterKey = null) {
  const analysis = prepareMeterDisplayAnalysis(item.analysis, meterKey);
  const matched = (analysis.candidates || []).length === 1;
  const ready = Boolean(analysis.sadr?.ready && analysis.ajuz?.ready);
  const card = element("article", "verse-result " + (matched ? "good" : "review"));
  const heading = element("h2");
  const autoVocalized = Boolean(item.vocalization?.usedForAnalysis && item.vocalization?.changed);
  heading.append(element("span", "status", matched ? autoVocalized ? "✓ صحيح الوزن وفق القراءة الصوتية المساعدة" : "✓ البيت صحيح الوزن" : ready ? "⚠ يحتاج مراجعة" : "… استكمل الضبط"));
  heading.append(document.createTextNode("  ·  البيت " + (item.index + 1)));
  card.append(heading);

  if (matched) {
    const candidate = analysis.candidates[0];
    card.append(element("p", "verse-meta", "البيت صحيح الوزن على " + candidate.name
      + "؛ توافقت تفعيلات الصدر والعجز مع صور البحر."
      + (autoVocalized ? " وقد اعتمد الميزان قراءة صوتية مساعدة دون تغيير نصك المكتوب." : "")));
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
    const meterTemplate = getProsodyMeterFootTemplate(meter.key);
    if (!meterTemplate) throw new Error("قالب التفعيلات الصوتي غير موجود للبحر: " + meter.key);
    const displayFeet = meterTemplate.feet;
    const footNames = displayFeet.map(foot => foot.name);
    const form = meter.form || (meter.key.endsWith("-majzu") ? "مجزوء" : "القالب الأساس");
    tile.dataset.search = [meter.name, form, ...footNames].join(" ").toLocaleLowerCase("ar");

    const copy = element("div", "meter-tile-copy");
    copy.append(element("strong", "", meter.name));
    copy.append(element("span", "", form + " · " + footNames.join(" / ")));
    const patterns = element("div", "meter-tile-patterns");
    for (const foot of displayFeet) {
      if (!foot.pattern) continue;
      const footPattern = element("div", "meter-tile-foot-pattern");
      footPattern.append(element("small", "", foot.name));
      footPattern.append(createProsodySymbolRow(foot.pattern));
      patterns.append(footPattern);
    }
    if (patterns.childElementCount) copy.append(patterns);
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

  installMeterLibrarySymbolFocus(grid);

  search.addEventListener("input", () => {
    const query = search.value.trim().toLocaleLowerCase("ar");
    for (const tile of grid.children) {
      tile.hidden = query.length > 0 && !tile.dataset.search.includes(query);
    }
  });

  void loadMeterVoiceClips();
}

function resetDashboard() {
  analysisOutput.hidden = true;
  document.querySelector("#broken-detector").hidden = true;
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
  document.querySelector("#indicator-verses").textContent = "—";
  document.querySelector("#indicator-compatible").textContent = "—";
  document.querySelector("#indicator-compatible-fill").style.width = "0%";
  document.querySelector("#indicator-readiness").textContent = "بعد التحليل";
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
  const panel = document.querySelector("#broken-detector");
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
  const consistencyMessage = report.basitDarbConsistency?.message;
  if (consistencyMessage) {
    details.append(element("div", "diagnostic-item", "اتساق ضرب البسيط وقافيته: " + consistencyMessage));
  }
  if (!findings.length && !consistencyMessage) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  if (!findings.length) {
    summary.textContent = consistencyMessage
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


function describeQafiyaPart(label, part) {
  if (!part) return label + ": غير متاح";
  let value = "غير محسوم";
  if (part.status === "present") value = "ثابت" + (part.letter ? " (" + part.letter + ")" : "");
  else if (part.status === "absent") value = "غير ظاهر";
  else if (part.status === "possible-generated") value = "قد يتولد بالإشباع";
  else if (part.status === "possible") value = "محتمل";
  else if (part.status === "unknown") value = "يتطلب دليلًا إضافيًا";
  const detail = [part.kind, part.subtype].filter(Boolean).join(" · ");
  return label + ": " + value + (detail ? " · " + detail : "")
    + (part.reason ? " — " + part.reason : "");
}

function renderQafiyaAnalysis(report, extraNotes = []) {
  const note = document.querySelector("#rhyme-note");
  const details = document.querySelector("#rhyme-details");
  if (!note || !details || !report) return;

  const rawiSummary = report.rawi
    ? (report.rawi.scope === "matla-only" ? " روي المطلع: " : " الروي الظاهر: ") + report.rawi.letter
      + (report.rawi.confidence === "high" ? " (ثابت)" : " (غير محسوم)")
      + (report.rawi.movementConfidence === "high" ? "؛ حركته مضبوطة" : "؛ حركته تحتاج ضبطًا صريحًا")
    : " لم يكتمل بعد تعيين روي القصيدة.";
  note.textContent = report.message + rawiSummary;
  details.replaceChildren();

  report.endings.forEach(ending => {
    const card = element("div", "rhyme-ending");
    const rawiText = ending.rawi.status === "identified"
      ? ending.rawi.letter + " (حرف واضح)"
      : "غير محسوم"
        + (ending.rawi.candidates?.length
          ? "؛ المرشحات: " + ending.rawi.candidates.map(item => item.letter).join(" / ")
          : "");
    card.append(element("strong", "", "البيت " + ending.index + " · كلمة القافية: " + (ending.finalWord || "—")));
    card.append(element("p", "", "الروي: " + rawiText
      + " · حركة الروي: " + (ending.rawiMovement?.label || "غير معلومة")
      + " · نوع القافية: " + (ending.rhymeType || "غير محسومة")));
    const breakdown = element("details", "rhyme-breakdown");
    breakdown.append(element("summary", "", "تفاصيل الحروف والحركات وأسباب الحكم"));
    const rawiReason = ending.rawi?.reason || "لم يتوفر سبب كاف لتعيين الروي.";
    const movementReason = ending.rawiMovement?.reason || "لم تثبت حركة الروي في النص المدخل.";
    [
      "سبب تعيين الروي: " + rawiReason,
      "سبب حكم حركة الروي: " + movementReason,
      "الوقف: " + (ending.pauseAndConnection?.pauseNote || "يلزم ضبط وجه الأداء."),
      "الوصل الصوتي: " + (ending.pauseAndConnection?.connectionReason || "غير محسوم."),
      "حركة الوصل (النفاذ): " + (ending.waslMovement?.label || "غير معلومة")
        + (ending.waslMovement?.reason ? " — " + ending.waslMovement.reason : ""),
      describeQafiyaPart("الردف", ending.radif),
      describeQafiyaPart("التأسيس", ending.taasis),
      describeQafiyaPart("الدخيل", ending.dakhil),
      describeQafiyaPart("الوصل", ending.wasl),
      describeQafiyaPart("الخروج", ending.khurooj)
    ].forEach(line => breakdown.append(element("p", "", line)));
    card.append(breakdown);
    if (ending.notes?.length) card.append(element("p", "subtle", ending.notes.join(" ")));
    details.append(card);
  });

  const sanadFindings = (report.sanad || []).filter(item =>
    item.status === "observed" || item.status === "needs-review"
  );
  sanadFindings.forEach(item => {
    const className = item.status === "observed" ? "rhyme-sanad" : "rhyme-sanad rhyme-review";
    const sourceNote = item.sourceNote ? " " + item.sourceNote : "";
    details.append(element("div", className, item.label + ": " + item.reason + sourceNote));
  });

  if (report.rawiMovementFinding?.status === "observed") {
    details.append(element("div", "rhyme-sanad rhyme-review",
      report.rawiMovementFinding.label + ": " + report.rawiMovementFinding.reason));
  }
  extraNotes.forEach(message => {
    details.append(element("div", "rhyme-sanad", message));
  });
}

function updateDashboard(report, qafiyaReport) {
  updateLiveWeightFromReport(report);
  const total = report.totalVerses || report.verses.length;
  const compatible = report.meter ? report.compatibleVerses : null;
  const banner = document.querySelector("#meter-summary");
  const title = document.querySelector("#meter-summary-title");
  const text = document.querySelector("#meter-summary-text");
  banner.className = "card status-banner " + (report.meter ? "" : report.status === "insufficient-evidence" ? "warning" : "neutral");
  title.textContent = report.meter
    ? "بحر " + report.meter + " · " + (report.isFullyMatched ? "صحيح" : report.needsReviewVerses > 0 || report.unmatchedVerses > 0 ? "يحتاج مراجعة" : "سليم")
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
  const qafiyaNotes = [];
  const basitRelevant = report.meterKey === "basit"
    || firstVerse?.candidates?.some(candidate => candidate.key === "basit")
    || firstVerse?.sadr?.identification?.candidates?.some(candidate => candidate.key === "basit")
    || firstVerse?.ajuz?.identification?.candidates?.some(candidate => candidate.key === "basit");
  if (basitRelevant && firstVerse?.tasriAssessment) {
    const assessment = firstVerse.tasriAssessment;
    if (assessment.compatible) {
      if (qafiyaReport.openingTasri?.status === "matching") {
        const opening = qafiyaReport.openingTasri;
        qafiyaNotes.push("تصريع المطلع في البسيط صحيح؛ الروي «" + opening.rawi.letter
          + "»، والردف «" + (opening.radif.letter || "لا يوجد") + "»، والوصل «ا».");
      } else {
        qafiyaNotes.push("نهايتا الصدر والعجز متوافقتان كتابيًا في المطلع؛ لا يصف الميزان الروي بالمتطابق حتى تتحدد حروفه.");
      }
    } else {
      qafiyaNotes.push("لم يثبت تصريع المطلع في البسيط؛ لا تُقبل صورة العروض المقطوعة فَعْلُنْ بهذا الموضع دون تحقق التصريع.");
    }
  }
  if (report.basitDarbConsistency?.qafiya?.message) {
    qafiyaNotes.push("مراجعة خاصة بضرب البسيط: " + report.basitDarbConsistency.qafiya.message);
  }
  renderQafiyaAnalysis(qafiyaReport, qafiyaNotes);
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
  analysisOutput.hidden = false;
}

function clearForInputIssue(message) {
  resetDashboard();
  analysisOutput.hidden = false;
  document.querySelector("#meter-summary-title").textContent = "أكمل إدخال الشطرين";
  document.querySelector("#meter-summary-text").textContent = message;
  document.querySelector("#meter-summary").className = "card status-banner warning";
  results.replaceChildren(element("div", "card empty-state", message));
  if (prosodyResultsLoading) prosodyResultsLoading.hidden = true;
}


async function analyzePoem(scrollTarget) {
  window.clearTimeout(analysisTimer);
  window.clearTimeout(partialTashkeelTimer);
  partialTashkeelTimer = 0;
  analysisOutput.hidden = true;
  document.querySelector("#broken-detector").hidden = true;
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
  results.replaceChildren(element("div", "card empty-state", "جارٍ فحص الأبيات والتشكيل محليا…"));
  try {
    const verses = parsed.verses.map(verse => [verse.sadr, verse.ajuz]);
    if (partialTashkeelPromise) {
      try { await partialTashkeelPromise; } catch {}
      if (sequence !== analysisSequence) return;
    }
    const report = await analyzePoemWithLearning(verses, { sourceVerses: parsed.verses });
    if (sequence !== analysisSequence) return;
    const qafiyaReport = analyzePoemQafiya(parsed.verses);
    updateDashboard(report, qafiyaReport);
    const fragment = document.createDocumentFragment();
    report.verses.forEach(item => fragment.append(renderVerse(item, report.meterKey)));
    results.replaceChildren(fragment);
    if (prosodyResultsLoading) prosodyResultsLoading.hidden = true;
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
    }
  }
}

function scheduleAnalysis() {
  renderLiveDraft();
  resizePoemInput();
  window.clearTimeout(analysisTimer);
  window.clearTimeout(partialTashkeelTimer);
  const previewSequence = ++analysisSequence;
  // The live strip must use the same local diacritizer as the full analysis.
  // Debounce inference so a model pass is not started for every keystroke.
  partialTashkeelTimer = window.setTimeout(() => {
    partialTashkeelTimer = 0;
    void renderPartialLiveWeight(previewSequence);
  }, 500);
  analyzeButton.disabled = false;
  scanButton.disabled = false;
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
scanButton.addEventListener("click", () => {
  if (!poemText.value.trim()) {
    poemText.focus({ preventScroll: true });
    return;
  }
  const needsAnalysis = analysisOutput.hidden;
  openProsodyResultsDialog({ loading: needsAnalysis });
  if (needsAnalysis) void analyzePoem();
});
document.querySelectorAll("[data-analysis-target]").forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();
    if (!poemText.value.trim()) {
      poemText.focus();
      poemText.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!analysisOutput.hidden) {
      document.querySelector(link.dataset.analysisTarget)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    analyzePoem(link.dataset.analysisTarget);
  });
});
poemText.addEventListener("input", scheduleAnalysis);
autoDetection.addEventListener("change", () => {
  window.clearTimeout(analysisTimer);
  if (autoDetection.checked && poemText.value.trim()) scheduleAnalysis();
});


prosodyFocusTriggers.forEach(frame => {
  frame.addEventListener("click", openProsodyFocus);
  frame.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openProsodyFocus(event);
    }
  });
});
prosodyFocusClose?.addEventListener("click", closeProsodyFocus);
prosodyFocusDialog?.addEventListener("close", restoreProsodyFocusTarget);
prosodyFocusDialog?.addEventListener("keydown", event => {
  if (event.key === "Escape" && typeof prosodyFocusDialog.close !== "function") {
    event.preventDefault();
    closeProsodyFocus();
  }
});
renderMeterLibrary();
resizePoemInput();
renderLiveDraft();
resetDashboard();

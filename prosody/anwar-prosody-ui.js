import { analyzePoemWithLearning } from "./anwar-prosody-runtime-learning.js";
import { PROSODY_WITNESSES } from "./anwar-prosody-evidence.js";
import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";
import { parsePoemText } from "./anwar-poem-text.js";

const poemText = document.querySelector("#poem-text");
const results = document.querySelector("#analysis-results");
const analyzeButton = document.querySelector("#analyze-poem");
const scanButton = document.querySelector("#scan-poem");
const meterButton = document.querySelector("#meter-hint");
const autoDetection = document.querySelector("#auto-detect");
let analysisTimer = 0;
let analysisSequence = 0;
let selectedTapStyle = "sticks";
let audioContext = null;
let activeRhythmButton = null;
let activeRhythmSources = [];
let rhythmStopTimer = 0;

function stopMeterRhythm() {
  window.clearTimeout(rhythmStopTimer);
  rhythmStopTimer = 0;
  for (const source of activeRhythmSources) {
    try { source.stop(); } catch {}
    try { source.disconnect(); } catch {}
  }
  activeRhythmSources = [];
  if (activeRhythmButton) {
    activeRhythmButton.textContent = "▶";
    activeRhythmButton.setAttribute("aria-pressed", "false");
    activeRhythmButton.setAttribute("aria-label", "تشغيل نقرات بحر " + activeRhythmButton.dataset.meterName);
    activeRhythmButton = null;
  }
}

function syllableDurations(pattern) {
  const durations = [];
  for (let index = 0; index < pattern.length; index += 1) {
    if (pattern[index] !== "1") continue;
    if (pattern[index + 1] === "0") {
      durations.push(2);
      index += 1;
    } else {
      durations.push(1);
    }
  }
  return durations;
}

function playPercussionTap(context, startAt, style) {
  const isDaf = style === "daf";
  const duration = isDaf ? 0.12 : 0.032;
  const frameCount = Math.max(1, Math.ceil(context.sampleRate * duration));
  const buffer = context.createBuffer(1, frameCount, context.sampleRate);
  const samples = buffer.getChannelData(0);
  const decayPower = isDaf ? 2.3 : 5.5;
  let seed = (Math.floor(startAt * 100000) | 1) >>> 0;
  for (let index = 0; index < frameCount; index += 1) {
    const decay = Math.pow(1 - index / frameCount, decayPower);
    seed = (seed * 48271) % 2147483647;
    samples[index] = (seed / 1073741823.5 - 1) * decay;
  }

  const noise = context.createBufferSource();
  noise.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = isDaf ? "lowpass" : "highpass";
  filter.frequency.setValueAtTime(isDaf ? 760 : 2300, startAt);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, startAt);
  envelope.gain.exponentialRampToValueAtTime(isDaf ? 0.28 : 0.17, startAt + 0.003);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  noise.connect(filter);
  filter.connect(envelope);
  envelope.connect(context.destination);
  noise.start(startAt);
  noise.stop(startAt + duration);
  activeRhythmSources.push(noise);

  if (isDaf) {
    const membrane = context.createOscillator();
    const membraneGain = context.createGain();
    membrane.type = "sine";
    membrane.frequency.setValueAtTime(112, startAt);
    membrane.frequency.exponentialRampToValueAtTime(58, startAt + 0.09);
    membraneGain.gain.setValueAtTime(0.0001, startAt);
    membraneGain.gain.exponentialRampToValueAtTime(0.13, startAt + 0.006);
    membraneGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.105);
    membrane.connect(membraneGain);
    membraneGain.connect(context.destination);
    membrane.start(startAt);
    membrane.stop(startAt + 0.11);
    activeRhythmSources.push(membrane);
  }
}

async function playMeterRhythm(button, meter) {
  if (activeRhythmButton === button) {
    stopMeterRhythm();
    return;
  }
  stopMeterRhythm();
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    button.title = "الصوت الإيقاعي غير متاح في هذا المتصفح";
    return;
  }

  const pattern = (meter.feet || [])
    .map(key => FOOT_CATALOG[key]?.pattern || "")
    .join("");
  const durations = syllableDurations(pattern);
  if (!durations.length) {
    button.title = "لا يتوفر نمط إيقاعي لهذا القالب";
    return;
  }

  try {
    audioContext ||= new AudioContextClass();
    if (audioContext.state === "suspended") await audioContext.resume();
    let startAt = audioContext.currentTime + 0.045;
    const rhythmStart = startAt;
    for (const units of durations) {
      playPercussionTap(audioContext, startAt, selectedTapStyle);
      startAt += 0.19 * units;
    }
    activeRhythmButton = button;
    button.textContent = "■";
    button.setAttribute("aria-pressed", "true");
    button.setAttribute("aria-label", "إيقاف نقرات بحر " + meter.name);
    rhythmStopTimer = window.setTimeout(stopMeterRhythm, Math.ceil((startAt - rhythmStart) * 1000) + 180);
  } catch {
    stopMeterRhythm();
    button.title = "تعذر تشغيل النقرات على هذا الجهاز";
  }
}

window.addEventListener("pagehide", stopMeterRhythm);

function element(tag, className = "", text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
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

function renderVerse(item) {
  const analysis = item.analysis;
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

  const soundModes = element("div", "meter-sound-modes");
  soundModes.setAttribute("role", "group");
  soundModes.setAttribute("aria-label", "اختيار آلة النقر الإيقاعي");
  [
    { key: "sticks", label: "الأعواد" },
    { key: "daf", label: "الدف" }
  ].forEach(mode => {
    const button = element("button", "meter-sound-mode", mode.label);
    button.type = "button";
    button.setAttribute("aria-pressed", String(selectedTapStyle === mode.key));
    button.addEventListener("click", () => {
      selectedTapStyle = mode.key;
      stopMeterRhythm();
      for (const choice of soundModes.querySelectorAll("button")) {
        choice.setAttribute("aria-pressed", String(choice === button));
      }
    });
    soundModes.append(button);
  });
  tools.append(soundModes);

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
    play.dataset.meterName = meter.name;
    play.setAttribute("aria-pressed", "false");
    play.setAttribute("aria-label", "تشغيل نقرات بحر " + meter.name);
    play.title = "تشغيل نقرات بحر " + meter.name;
    play.addEventListener("click", () => { void playMeterRhythm(play, meter); });
    tile.append(play);
    grid.append(tile);
  }

  search.addEventListener("input", () => {
    const query = search.value.trim().toLocaleLowerCase("ar");
    for (const tile of grid.children) {
      tile.hidden = query.length > 0 && !tile.dataset.search.includes(query);
    }
  });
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
    chip.append(element("strong", "", foot.actualName
      ? (foot.base || "تفعيلة") + " ← " + foot.actualName
      : (foot.base || "تفعيلة")));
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
    const sadrParse = firstCandidate.sadr?.parses?.[0];
    const ajuzParse = firstCandidate.ajuz?.parses?.[0];
    feetHost.append(element("small", "subtle", "الصدر"));
    renderFeet(feetHost, sadrParse);
    feetHost.append(element("small", "subtle", "العجز"));
    renderFeet(feetHost, ajuzParse);
  }

  const scansionHost = document.querySelector("#scansion-preview");
  scansionHost.replaceChildren();
  const firstVerse = report.verses[0]?.analysis;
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
    document.querySelector("#scansion-intro").textContent =
      "البيت الأول — 1 متحرك، 0 ساكن. تظهر العلامات الحمراء عند ثبوت الكسر فقط.";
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
  window.clearTimeout(analysisTimer);
  const parsed = syncPoemInput();
  const sequence = ++analysisSequence;
  if (!poemText.value.trim()) {
    clearForInputIssue("أدخل بيتا أو قصيدة قبل بدء التحليل.");
    return;
  }
  if (parsed.issue || !parsed.verses.length) {
    clearForInputIssue(parsed.issue || "تعذر تقسيم النص إلى صدر وعجز.");
    return;
  }

  analyzeButton.disabled = true;
  scanButton.disabled = true;
  meterButton.disabled = true;
  results.replaceChildren(element("div", "card empty-state", "جارٍ فحص الأبيات والتشكيل محليا…"));
  try {
    const verses = parsed.verses.map(verse => [verse.sadr, verse.ajuz]);
    const report = await analyzePoemWithLearning(verses, { sourceVerses: parsed.verses });
    if (sequence !== analysisSequence) return;
    updateDashboard(report);
    const fragment = document.createDocumentFragment();
    report.verses.forEach(item => fragment.append(renderVerse(item)));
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
autoDetection.addEventListener("change", () => {
  window.clearTimeout(analysisTimer);
  if (autoDetection.checked && poemText.value.trim()) scheduleAnalysis();
});

renderMeterLibrary();
resizePoemInput();
resetDashboard();

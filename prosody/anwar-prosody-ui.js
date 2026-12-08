import { analyzePoemWithLearning, getProsodyLearningRuntimeStatus } from "./anwar-prosody-runtime-learning.js";
import { PROSODY_WITNESSES } from "./anwar-prosody-evidence.js";
import { pairHemistichLines } from "./anwar-poem-input.js";
import { getPoemFieldHeight } from "./anwar-poem-layout.js";

const sadrInput = document.querySelector("#sadr");
const ajuzInput = document.querySelector("#ajuz");
const poemInput = document.querySelector("#poem");
const results = document.querySelector("#results");
const analyzeButton = document.querySelector("#analyze-poem");
const levelFill = document.querySelector(".level-fill");
const levelTrack = document.querySelector(".level-track");

async function refreshLevelIndicator() {
  try {
    const status = await getProsodyLearningRuntimeStatus();
    const books = status.books || [];
    const progress = books.reduce((sum, book) => {
      if (!Number.isFinite(book.expectedPageCount) || book.expectedPageCount <= 0) return sum;
      return sum + Math.min(1, Math.max(0, book.pagesRead / book.expectedPageCount));
    }, 0);
    const percent = Math.round((progress / 7) * 100);
    levelFill.style.width = percent + "%";
    levelTrack.setAttribute("aria-valuenow", String(percent));
  } catch {
    levelFill.style.width = "0%";
  }
}


function element(tag, className = "", text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function resizePoemFields() {
  const fields = [sadrInput, ajuzInput].filter(Boolean);
  if (!fields.length) return;

  // Measure both fields after clearing the old inline height. The shared
  // height keeps the two hemistich columns aligned as either side grows.
  fields.forEach(field => {
    field.style.height = "0px";
    field.style.overflowY = "hidden";
  });
  const sharedHeight = fields.reduce(
    (height, field) => Math.max(height, getPoemFieldHeight(field.scrollHeight)),
    0
  );
  fields.forEach(field => {
    field.style.height = sharedHeight + "px";
  });
}

let observedPoemFieldWidth = 0;
function resizePoemFieldsWhenWidthChanges() {
  const width = sadrInput?.getBoundingClientRect().width ?? 0;
  if (!width || Math.abs(width - observedPoemFieldWidth) < 0.5) return;
  observedPoemFieldWidth = width;
  resizePoemFields();
}

function syncPoemInput() {
  const paired = pairHemistichLines(sadrInput.value, ajuzInput.value);
  linePairingNotice = paired.continuations.map(item =>
    item.side === "sadr"
      ? "تم وصل السطر الزائد في الصدر بالشطر السابق لأنه لا يقابله سطر في العجز."
      : "تم وصل السطر الزائد في العجز بالشطر السابق لأنه لا يقابله سطر في الصدر."
  ).join(" ");
  poemInput.value = paired.verses
    .map(verse => verse.sadr || verse.ajuz ? verse.sadr + " *** " + verse.ajuz : "")
    .filter(Boolean)
    .join("\n");
}
function adoptSuggestedVocalization(index, suggestion) {
  if (!suggestion?.usedForAnalysis) return;
  const left = sadrInput.value.split(/\r?\n/u);
  const right = ajuzInput.value.split(/\r?\n/u);
  left[index] = suggestion.suggestedSadr;
  right[index] = suggestion.suggestedAjuz;
  sadrInput.value = left.join("\n");
  ajuzInput.value = right.join("\n");
  resizePoemFields();
  syncPoemInput();
  analyzePoem();
}

function renderScansion(container, analysis, matched) {
  if (!analysis?.pattern) return;
  const line = element("div", "scansion");
  const symbols = [...analysis.pattern];
  const nearest = (analysis.identification?.nearMatches || [])[0];
  const errorIndexes = new Set((nearest?.differences || [])
    .filter(diff => Number.isInteger(diff.actualIndex) && diff.type !== "missing-bit")
    .map(diff => diff.actualIndex));
  symbols.forEach((symbol, index) => {
    const state = matched ? " good" : errorIndexes.has(index) ? " error" : "";
    line.append(element("span", "scan-unit" + state, symbol));
  });
  container.append(line);
}

function renderWitness(container, analysis) {
  const candidate = analysis.candidates?.[0]
    || analysis.sadr?.identification?.candidates?.[0]
    || analysis.ajuz?.identification?.candidates?.[0];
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
  const matched = (analysis.candidates || []).length > 0;
  const ready = Boolean(analysis.sadr?.ready && analysis.ajuz?.ready);
  const card = element("article", "verse-result " + (matched ? "good" : "review"));
  const heading = element("h2");
  const autoVocalized = Boolean(item.vocalization?.usedForAnalysis && item.vocalization?.changed);
  heading.append(element("span", "status", matched ? autoVocalized ? "✓ مطابقة بعد تشكيل مقترح" : "✓ سليم مبدئيًا" : ready ? "⚠ يحتاج مراجعة" : "… استكمل الضبط"));
  heading.append(document.createTextNode("  ·  البيت " + (item.index + 1)));
  card.append(heading);

  if (matched) {
    const names = analysis.candidates.map(candidate => candidate.name);
    card.append(element("p", "verse-meta", "الوزن الموافق: " + names.join("، ")
      + ". المطابقة الحالية لا تلغي مراجعة النطق والرواية."));
    const phoneticLabels = [...new Set(analysis.candidates.flatMap(candidate =>
      (candidate.parses ?? []).flatMap(parse =>
        (parse.phoneticChanges ?? []).map(change => change.label).filter(Boolean)
      )
    ))];
    if (phoneticLabels.length) {
      card.append(element("p", "verse-meta", "القراءة الصوتية الموافقة: " + phoneticLabels.join("، ")
        + ". أبقى النص المكتوب كما هو؛ هذا وصف للنطق العروضي المحتمل.")); 
    }
  } else if (ready) {
    card.append(element("p", "verse-meta", "لم يظهر بحر مشترك في القوالب المغطاة. العلامات الحمراء مواضع اختلاف صوتي تستحق الفحص، ولا تعني وحدها ثبوت الكسر."));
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
      ? "اجتاز الاقتراح فحص اكتمال الحركات وفق قواعد الماسح الحالية. يظل احتمال الخطأ السياقي قائمًا؛ راجع الحركات قبل اعتمادها."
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
    alternatives.append(element("p", "verse-meta", "هذه احتمالات من النموذج تتوافق مع قالب عروضي مغطى؛ ليست إثباتًا لصحة النطق. اختر تجربة القراءة إذا وافقت قصدك."));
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
  renderScansion(card, analysis.sadr, matched);
  card.append(element("strong", "muted", "تقطيع العجز"));
  renderScansion(card, analysis.ajuz, matched);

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

let linePairingNotice = "";
let analysisTimer = 0;
let analysisSequence = 0;

async function analyzePoem() {
  syncPoemInput();
  const verses = poemInput.value.split(/\r?\n/u)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const parts = line.split(/\s*\*\*\*\s*/u);
      return parts.length === 2 ? [parts[0], parts[1]] : null;
    });

  const sequence = ++analysisSequence;
  if (!verses.length) {
    results.replaceChildren();
    return;
  }
  if (verses.some(verse => !verse || !verse[0] || !verse[1])) {
    results.replaceChildren(element("p", "status-note", "يوجد بيت ينقصه الصدر أو العجز؛ اكتب الشطرين المتقابلين قبل التحليل."));
    return;
  }
  analyzeButton.disabled = true;
  results.replaceChildren(element("p", "status-note", "جارٍ فحص الأبيات والتشكيل محليًا عند الحاجة… قد يستغرق التحميل الأول للنموذج وقتًا إضافيًا."));
  try {
    const report = await analyzePoemWithLearning(verses);
    if (sequence !== analysisSequence) return;
    const fragment = document.createDocumentFragment();
    report.verses.forEach(item => fragment.append(renderVerse(item)));
    results.replaceChildren(fragment);
  } catch {
    if (sequence === analysisSequence) {
      results.replaceChildren(element("p", "status-note", "تعذر إكمال الفحص الآن. أبقِ نص القصيدة محفوظًا ثم أعد المحاولة."));
    }
  } finally {
    if (sequence === analysisSequence) {
      analyzeButton.disabled = false;
      // Refresh from persisted book-page ingestion; poem analysis itself does
      // not fabricate reading progress or increment the learning bar.
      await refreshLevelIndicator();
    }
  }
}

function scheduleAnalysis() {
  resizePoemFields();
  syncPoemInput();
  window.clearTimeout(analysisTimer);
  analysisTimer = window.setTimeout(analyzePoem, 850);
}

window.addEventListener("anwar:prosody-learning-progress", refreshLevelIndicator);
window.addEventListener("resize", resizePoemFields, { passive: true });
if (typeof ResizeObserver !== "undefined") {
  const poemFieldResizeObserver = new ResizeObserver(resizePoemFieldsWhenWidthChanges);
  poemFieldResizeObserver.observe(sadrInput);
  poemFieldResizeObserver.observe(ajuzInput);
}
sadrInput.addEventListener("input", scheduleAnalysis);
ajuzInput.addEventListener("input", scheduleAnalysis);
analyzeButton.addEventListener("click", analyzePoem);

resizePoemFields();
if (document.fonts?.ready) document.fonts.ready.then(resizePoemFields).catch(() => {});
refreshLevelIndicator();

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pairHemistichLines } from "./anwar-poem-input.js";
import { scanHemistich } from "./anwar-prosody-scanner.js";
import { buildLetterScansion } from "./anwar-prosody-letter-learning.js";
import { getProsodyMeterFootTemplate } from "./anwar-prosody-foot-vocalization.js";
// Regression tests cover the consented human-voice playback flow.

const root = new URL("./", import.meta.url);

test("prosody page uses the Arabic analysis dashboard layout", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(html, /class="site-nav"/u);
  assert.match(html, /class="hero(?:\s|")/u);
  assert.match(html, /الوزن المباشر/u);
  assert.match(html, /id="live-sadr-track"/u);
  assert.match(html, /id="live-ajuz-track"/u);
  assert.match(html, /id="poem-text"/u);
  assert.doesNotMatch(html, /id="live-weight-status"|id="live-meter-select"|live-meter-picker|live-weight-footer/u);
  assert.ok(html.indexOf('id="poem-text"') < html.indexOf('id="live-sadr-track"'));
  assert.ok(html.indexOf('id="live-sadr-track"') < html.indexOf('id="live-ajuz-track"'));
  assert.ok(html.indexOf('id="live-ajuz-track"') < html.indexOf('id="analyze-poem"'));
  assert.ok(html.indexOf('id="poem-text"') < html.indexOf('id="prosody-clock-home"'));
  assert.ok(html.indexOf('id="prosody-clock-home"') < html.indexOf('id="prosody-section-grid"'));
  assert.doesNotMatch(html, /id="meter-hint"/u);
  assert.ok(html.indexOf('id="live-ajuz-track"') < html.indexOf('id="analyze-poem"'));
  assert.ok(html.indexOf('id="analyze-poem"') > html.indexOf('id="live-ajuz-track"'));
  assert.doesNotMatch(html, /id="meter-hint"/u);
  assert.match(html, /id="meter-summary"/u);
  assert.match(html, /id="meter-library"/u);
  assert.match(html, /id="meter-library-toggle"/u);
  assert.match(html, /aria-controls="meter-library"/u);
  assert.match(html, /id="meter-library"[^>]*hidden/u);
  assert.match(html, /id="analysis-output" class="analysis-output" hidden/u);
  assert.match(html, /class="card indicators-disclosure"/u);
  assert.doesNotMatch(html, /class="input-help"/u);
  assert.match(html, /class="prosody-sections" id="prosody-section-grid" aria-label="أقسام ميزان أنوار"/u);
  assert.match(html, /التقطيع ومراجعة الخلل/u);
  assert.doesNotMatch(html, /prosody-icon-tools|prosody-game-launch-grid|data-mode-launch/u);
  assert.match(html, /id="quiz-title">مساحة العمل المركزة/u);
  assert.match(html, /\.workspace\{grid-template-columns:minmax\(0,1fr\)/u);
  assert.match(html, /\.live-weight-inline \.live-track\{[^}]*width:100%[^}]*height:50px[^}]*min-height:50px[^}]*max-height:50px[^}]*overflow-x:auto[^}]*overflow-y:hidden/u);
  assert.match(html, /\.live-weight-inline \.live-word\{[^}]*flex-wrap:nowrap/u);
  assert.match(html, /\.live-weight-inline \.live-token-bits\{[^}]*flex-wrap:nowrap/u);
  assert.doesNotMatch(html, /<a class="nav-action" href="\.\.\/index\.html">الرئيسية<\/a>/u);
  assert.doesNotMatch(html, /حلّل قصيدتك الآن/u);
  assert.doesNotMatch(html, /nav-action primary/u);
  assert.doesNotMatch(html, /بيت جديد/u);
  assert.ok(html.indexOf('id="meter-library-toggle"') > html.indexOf('class="hero live-weight-hero"'));
  assert.ok(html.indexOf('id="meter-library-toggle"') < html.indexOf('id="analysis-output"'));
  assert.ok(html.indexOf('id="meter-library"') > html.indexOf('id="prosody-section-grid"'));
  assert.ok(html.indexOf('id="meter-library"') < html.indexOf('id="analysis-output"'));
  assert.match(html, /id="live-sadr-track"/u);
  assert.match(html, /id="live-ajuz-track"/u);
  assert.doesNotMatch(html, /id="prosody-game-toggle"/u);
  assert.match(html, /<section class="card prosody-quiz-panel" id="prosody-game" aria-label="ألعاب العروض">/u);
  assert.match(html, /id="quiz-modes" class="prosody-game-groups"/u);
  assert.match(html, /id="quiz-activities" class="prosody-game-activities"/u);
  assert.match(html, /id="quiz-special" class="prosody-game-special" hidden/u);

  assert.match(html, /id="broken-detector"/u);
  assert.match(html, /id="auto-detect"/u);
  assert.doesNotMatch(html, /id="sadr"|id="ajuz"/u);
  assert.equal(html.split("<textarea").length - 1, 1,
    "the poem input must be one well-formed textarea, not a nested or duplicated start tag");
  assert.match(html, /<textarea id="poem-text" class="poem-input"[^>]*><\/textarea>/u,
    "the live writing field must retain its styling class");
});


test("زر التقطيع الكامل يعرض لوحة التحليل والمؤشرات داخل نافذة مركزية واحدة", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.match(html, /<dialog id="prosody-results-dialog" class="prosody-results-dialog"/u);
  assert.match(html, /id="prosody-results-content" class="prosody-results-content"/u);
  assert.match(html, /id="prosody-results-loading"[^>]*hidden/u);
  assert.match(html, /id="analysis-output-home"/u);
  assert.match(html, /id="analysis-sidebar-home"/u);
  assert.match(html, /id="analysis-sidebar" class="side-column"/u);
  assert.match(html, /\.prosody-results-content\{[^}]*overflow-y:auto/u);
  assert.match(html, /\.prosody-results-content \.scansion\.prosody-game-symbols\{[^}]*grid-template-columns:repeat\(var\(--prosody-symbol-count,1\),minmax\(0,1fr\)\)/u,
    "the focused result view must size all scansion cells to the available width");
  assert.match(html, /\.prosody-results-content \.scansion\.prosody-game-symbols>\.prosody-game-symbol\{[^}]*font-size:clamp\(/u,
    "scansion symbols must scale down with their fitted cells");
  assert.match(ui, /buildLetterScansion\(analysis\)/u, "full scansion must use the engine's letter-to-sound trace");
  assert.match(ui, /mappedPattern === symbols\.join\(""\)/u, "letters must only be shown when their phonetic trace matches the displayed pattern");
  assert.match(ui, /element\("div", "scansion-letters"\)/u, "the aligned source-letter row must be rendered");
  assert.match(html, /\.prosody-results-content \.scansion-letters\{[^}]*grid-template-columns:repeat\(var\(--prosody-symbol-count,1\),minmax\(0,1fr\)\)/u);
  assert.match(html, /body\.prosody-game-focus-open::before\{content:"";position:fixed;inset:0;z-index:11999;background:#f4f8f5/u,
    "the focused game must cover the page behind it");
  assert.match(html, /#prosody-game\.is-focused\{[^}]*isolation:isolate;box-sizing:border-box/u);
  assert.match(ui, /symbolLine\.style\.setProperty\("--prosody-symbol-count", String\(symbolLine\.childElementCount \|\| 1\)\)/u,
    "the renderer must expose the actual number of rendered symbols to the fit layout");
  assert.match(html, /@media\(max-width:600px\)\{[\s\S]*?\.prosody-results-dialog\{inset:0;[^}]*width:100vw/u);
  assert.match(ui, /function openProsodyResultsDialog\(/u);
  assert.match(ui, /prosodyResultsContent\.append\(analysisOutput\)/u);
  assert.match(ui, /prosodyResultsContent\.append\(analysisSidebar\)/u);
  assert.match(ui, /analysisOutputHome\.after\(analysisOutput\)/u);
  assert.match(ui, /analysisSidebarHome\.after\(analysisSidebar\)/u);
  assert.match(ui, /scanButton\.addEventListener\("click",[\s\S]*?openProsodyResultsDialog\(\{ loading: needsAnalysis \}\)/u);
  assert.match(ui, /prosodyResultsDialog\?\.addEventListener\("close", restoreProsodyResultsHome\)/u);
  assert.match(ui, /poemText\.setSelectionRange\(/u,
    "closing the modal should restore the writing caret");
  assert.doesNotMatch(ui, /scanButton\.addEventListener\("click", \(\) => analyzePoem\("#scansion-summary"\)\)/u,
    "the full-scansion button must not send the user to the distant page section");
});

test("long poem text and scansion symbols stay inside fixed page bounds", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(html, /html,body\{[^}]*overflow-x:hidden/u,
    "the document must not widen when a symbol stream is longer than the viewport");
  assert.match(html, /\.workspace,\.main-column,\.input-card,\.input-body,\.analysis-output,\.analysis-grid,#analysis-results,\.result-list,\.verse-result,#scansion-summary,#scansion-preview\{[^}]*min-width:0/u,
    "every layout ancestor must be allowed to shrink within the viewport");
  assert.match(html, /\.live-weight-inline\{[^}]*height:142px;min-height:142px;max-height:142px;[^}]*overflow:hidden/u,
    "the live translation panel must keep a stable height");
  assert.match(html, /\.live-weight-inline \.live-track\{[^}]*overflow-x:auto;overflow-y:hidden/u,
    "long live symbol streams must scroll inside their own track");
  assert.match(html, /\.scansion\.prosody-game-symbols\{[^}]*overflow-x:auto;overflow-y:hidden/u,
    "full scansion symbols must scroll inside their own row");
  assert.match(html, /\.poem-input\{[^}]*height:112px;min-height:112px;[^}]*overflow:auto;overflow-wrap:anywhere/u,
    "long input must scroll and wrap inside the writing field");
});

test("symbol cells keep their full size and long patterns scroll inside their own frames", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(html, /\.prosody-game-symbols\{[^}]*width:100%[^}]*max-width:100%[^}]*min-width:0[^}]*overflow-x:auto[^}]*overflow-y:hidden/u,
    "symbol rows must stay inside their available width and scroll internally");
  assert.match(html, /\.prosody-game-symbol\{[^}]*flex:0 0 clamp\(25px,2vw,29px\)[^}]*width:clamp\(25px,2vw,29px\)[^}]*min-width:clamp\(25px,2vw,29px\)/u,
    "symbol cells must not shrink until they are cut or disappear");
  assert.match(html, /\.matrix-answer-key \.prosody-game-symbols,[\s\S]*?padding:0;[\s\S]*?overflow:visible/u,
    "compact answer keys must keep their complete symbols visible");
  assert.match(html, /\.meter-identify-pattern\{[^}]*width:100%[^}]*max-width:100%[^}]*min-width:0/u,
    "the blind scansion pattern must occupy its frame without widening the page");
  assert.match(html, /\.prosody-quiz-panel\{[^}]*left:50%;[^}]*transform:translateX\(-50%\);[^}]*width:100vw;[^}]*max-width:none/u,
    "the game panel must break out of the editor's narrower content column");
  assert.match(html, /@media\(max-width:480px\)\{[\s\S]*?\.prosody-quiz-panel\{[\s\S]*?width:100vw/u,
    "the full-bleed game layout must remain full width on phones");
  assert.match(html, /\.workspace\{[^}]*max-width:1120px/u,
    "the poem editor layout must remain independent of the full-width game canvas");
});

test("the official meter catalogue is a section card in the unified sections grid", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.match(html, /id="prosody-section-grid"/u);
  assert.match(html, /id="meter-library-toggle" class="prosody-section-card"/u);
  assert.match(html, /prosody-section-card-icon/u);
  assert.doesNotMatch(html, /prosody-icon-tools/u);
  assert.match(html, /class="card meter-library-drawer" id="meter-library"[^>]*hidden/u);
  assert.ok(html.indexOf('id="meter-library"') > html.indexOf('id="prosody-section-grid"'));
  assert.match(ui, /function setMeterLibraryExpanded/u);
  assert.match(ui, /a\[href="#meter-library"\]/u);
  assert.match(ui, /setMeterLibraryExpanded\(opening, opening\)/u);
  assert.match(ui, /analysisOutput\.hidden = true/u);
  assert.match(ui, /analysisOutput\.hidden = false/u);
  assert.match(ui, /querySelectorAll\("\[data-analysis-target\]"\)/u);
  assert.match(ui, /panel\.hidden = true/u);
});


test("ألعاب العروض مجمعة في خمسة مجالات وتعرض أنشطة المجال المختار فقط", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const game = await readFile(new URL("anwar-prosody-quiz.js", root), "utf8");
  assert.match(html, /id="quiz-modes" class="prosody-game-groups"/u);
  assert.match(html, /id="quiz-activities" class="prosody-game-activities"/u);
  assert.match(game, /function renderModes\(\)[\s\S]*?for \(const group of PROSODY_GAME_GROUPS\)/u);
  assert.match(game, /function renderActivities\(\)/u);
  assert.match(game, /button\.dataset\.gameGroup = group\.id/u);
  assert.match(game, /button\.dataset\.mode = mode\.id/u);
  assert.match(game, /host\.hidden = modes\.length < 2/u);
  for (const group of ["letters", "feet", "meters", "verses", "assessment"]) {
    assert.ok(game.includes('id:"' + group + '"'), "missing learning station " + group);
  }
  assert.ok(game.includes('modes:["foundation","structures","structure-classify","prosody-clock"]'));
  assert.ok(game.includes('modes:["feet","composition"]'));
  assert.ok(game.includes('modes:["meter-identify","meter-changes","jigsaw","matrix","dictionary"]'));
  const changes = await readFile(new URL("anwar-prosody-meter-changes.js", root), "utf8");
  assert.match(changes, /function renderMeterSequence\(/u);
  assert.match(changes, /challenge\.meterFeet\.forEach/u);
  assert.match(changes, /createQuestionSlot\(pattern, slotIndex, state\)/u);
  assert.ok(game.includes('modes:["verse-grid"]'));
  assert.ok(game.includes('modes:["comprehensive","true-false"]'));
  assert.match(game, /button\.dataset\.gameGroup = group\.id/u);
});

test("meter library cards render every foot from the cadence-aware shared template", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(ui, /getProsodyMeterFootTemplate\(meter\.key\)/u);
  assert.match(ui, /const displayFeet = meterTemplate\.feet/u);
  assert.match(ui, /const footNames = displayFeet\.map\(foot => foot\.name\)/u);
  assert.match(ui, /for \(const foot of displayFeet\)/u);
  assert.doesNotMatch(ui, /meter\.feet\.map\(key => FOOT_CATALOG\[key\]/u);
  const basit = getProsodyMeterFootTemplate("basit");
  assert.equal(basit.feet.at(-1).name, "فَعِلُنْ");
  assert.equal(basit.feet.at(-1).pattern, "1110");
  assert.ok(html.includes("anwar-prosody-ui.js?v=20261216-positive-verdict-1"));
});

test("symbol magnification is restricted to the sixteen-meter reference library", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const game = await readFile(new URL("anwar-prosody-quiz.js", root), "utf8");
  assert.match(ui, /function installMeterLibrarySymbolFocus\(grid\)/u);
  assert.match(ui, /\.meter-tile \.prosody-game-symbol/u);
  assert.match(ui, /grid\.addEventListener\("click"/u);
  assert.match(ui, /grid\.addEventListener\("keydown"/u);
  assert.match(game, /function renderPartPattern/u);
  assert.doesNotMatch(game, /prosody-symbol-focus|prepareGameSymbolFocus|symbolFocus\.open/u);
  assert.match(html, /\.prosody-symbol-focus-layer\{position:fixed;inset:0/u);
  assert.match(html, /\.prosody-symbol-focus-glyph\{[^}]*width:104px;height:104px/u);
  assert.match(html, /\.prosody-game-groups\{display:grid;grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/u);
  assert.match(html, /@media\(max-width:600px\)\{\.prosody-game-groups\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/u);
  assert.match(html, /\.prosody-game-activities\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,132px\),1fr\)\)/u);
});

test("poetic witness cards show the poet as attribution without external source links", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const html = await readFile(new URL("index.html", root), "utf8");
  const start = ui.indexOf("function renderWitness(container, analysis)");
  const end = ui.indexOf("\nfunction renderVerse(", start);
  assert.ok(start >= 0 && end > start, "the witness renderer must remain present");
  const renderer = ui.slice(start, end);
  assert.match(renderer, /witness\.poet/u);
  assert.match(renderer, /witness\.meterName/u);
  assert.match(renderer, /witness\.sadr/u);
  assert.match(renderer, /witness\.ajuz/u);
  assert.doesNotMatch(renderer, /sourceUrl|poemTitle|مصدر الشاهد|createElement\("a"\)/u);
  assert.doesNotMatch(html, /\.witness (?:small|a)\{/u);
});

test("dashboard is connected to the real prosody engine and its evidence", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.match(ui, /analyzePoemWithLearning/u);
  assert.match(ui, /PROSODY_WITNESSES/u);
  assert.match(ui, /METER_CATALOG/u);
  assert.match(ui, /FOOT_CATALOG/u);
  assert.match(ui, /report\.possibleMeters/u);
  assert.match(ui, /report\.compatibleVerses/u);
  assert.match(ui, /criticalReview/u);
  assert.match(ui, /meterGuidedAlternatives/u);
  assert.match(ui, /جرّب هذه القراءة/u);
  assert.doesNotMatch(ui, /High|100% Balanced|Math\.random/u);
});

test("the dashboard shows one resolved meter and never lists competing meter probabilities", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const candidateLibrary = ui.slice(
    ui.indexOf("function updateCandidateLibrary"),
    ui.indexOf("function updateDiagnostic")
  );
  assert.ok(candidateLibrary.includes("if (!report.meter || !report.meterKey) return"));
  assert.ok(candidateLibrary.includes("متوافق في "));
  assert.doesNotMatch(candidateLibrary, /احتمال|ترجيح منفرد/u);
  assert.ok(ui.includes('title.textContent = report.meter'));
});

test("dashboard presents the independent qafiya panel without claiming unsupported certainty", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(html, /id="rhyme-card"/u);
  assert.match(html, /id="rhyme-details"/u);
  assert.match(html, /يعتمد الميزان في بيان الروي والردف والوصل/u);
  assert.match(html, /الإنشاد العروضي/u);
  assert.match(html, /تسجيلات بشرية/u);
  assert.doesNotMatch(html, /الجرس الموسيقي/u);
  assert.doesNotMatch(html, /نسبة ثقة علمية|شهادة نهائية بصحة البيت|التوافق العددي قرينة تنظيمية/u);
});

test("the single poem field is parsed and the automatic scan toggle controls input analysis", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.match(ui, /parsePoemText\(poemText\.value\)/u);
  assert.match(ui, /autoDetection\.checked/u);
  assert.match(ui, /scheduleAnalysis/u);
  assert.match(ui, /analyzeButton\.addEventListener/u);
  assert.match(ui, /scanButton\.addEventListener/u);
  assert.doesNotMatch(ui, /meterButton|#meter-hint/u);
});

test("live weight panel maps scanner trace to per-letter symbols and exposes a focused full-screen view", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.ok(ui.includes("scanHemistich"));
  assert.ok(ui.includes("buildLetterScansion(hemistichAnalysis)"));
  assert.ok(ui.includes("function renderLiveDraft()"));
  assert.ok(ui.includes("async function renderPartialLiveWeight(sequence)"));
  assert.ok(ui.includes("anwar-prosody-tashkeel-bridge.js?v=20261214-explicit-rawi-vowel"));
  assert.ok(ui.includes("function preferLiveQafiyaReading(hemistichAnalysis)"));
  const liveDraftStart = ui.indexOf("function renderLiveDraft()");
  const liveDraftEnd = ui.indexOf("async function renderPartialLiveWeight(sequence)", liveDraftStart);
  const liveDraft = ui.slice(liveDraftStart, liveDraftEnd);
  assert.ok(liveDraft.includes("preferLiveQafiyaReading(") && liveDraft.includes('null, "العجز"'),
    "live draft preview must select the ishba trace for the ajuz rhyme");
  assert.doesNotMatch(liveDraft, /preferLiveQafiyaReading\(\s*scanHemistich\(draft\.sadr/u,
    "the sadr must not receive an automatic rhyme extension");
  const partialStart = liveDraftEnd;
  const partialEnd = ui.indexOf("function updateLiveWeightFromReport(report)", partialStart);
  const partialPreview = ui.slice(partialStart, partialEnd);
  assert.ok(partialPreview.includes("preferLiveQafiyaReading(") && partialPreview.includes("ajuzText"),
    "the auto-diacritized preview must use the same qafiya reading");
  assert.doesNotMatch(partialPreview, /preferLiveQafiyaReading\(\s*scanHemistich\(sadrText/u,
    "the sadr is left unchanged in the partial preview");
  assert.ok(ui.includes("prepareVersesWithTashkeel([[draft.sadr, draft.ajuz]])"));
  assert.ok(ui.includes("const canUseSuggestion = suggestion?.usedForAnalysis === true"),
    "live preview must only render a complete diacritized candidate");
  const scheduleStart = ui.indexOf("function scheduleAnalysis()");
  const scheduleEnd = ui.indexOf("analyzeButton.addEventListener", scheduleStart);
  const schedule = ui.slice(scheduleStart, scheduleEnd);
  assert.match(schedule, /renderPartialLiveWeight\(previewSequence\)/u,
    "typing must schedule local diacritization for the live symbol strip");
  assert.ok(schedule.indexOf("renderPartialLiveWeight") < schedule.indexOf("if (!autoDetection.checked)"),
    "the live strip remains helpful even when automatic full analysis is disabled");
  assert.ok(ui.includes("const item = report?.verses?.at(-1)"));
  assert.ok(ui.includes("function updateLiveWeightFromReport(report)"));
  assert.doesNotMatch(ui, /liveMeterSelect|liveWeightStatus|populateLiveMeterSelect/u);
  assert.ok(ui.includes('criticalReview?.status === "confirmed-break"'));
  assert.ok(ui.includes('node.dataset.trailingBit = trailingBit'));
  assert.ok(ui.includes('node.dataset.recent = "true"'));
  assert.ok(ui.includes('.filter(token => token.state !== "silent")'), "only spoken letters remain in the aligned live sequence");
  assert.ok(ui.includes('if (token.state === "silent") continue;'), "silent orthographic letters must not leave blank glyph columns");
  assert.ok(ui.includes('const displayedBits = bits || "؟"'), "the live renderer must never synthesize a dash");
  assert.ok(html.includes(".live-token[data-state=\"error\"]"));
  assert.ok(html.includes("@keyframes live-zero-arrive"));
  assert.ok(html.includes("prefers-reduced-motion:reduce"));
  assert.ok(html.includes("white-space:nowrap"));
  assert.ok(html.includes("overflow-x:auto"));
  assert.ok(html.includes("grid-template-columns:auto minmax(0,1fr)"));
  assert.ok(html.includes("overflow-x:clip"));
  assert.ok(html.includes("height:27px"));
  assert.ok(html.includes("width:21px;min-width:21px;max-width:21px"));
  assert.match(html, /\.live-weight-inline \.live-weight-half\{[^}]*height:60px;min-height:60px;max-height:60px;overflow:hidden/u);
  assert.match(html, /\.live-weight-inline \.prosody-game-symbol\{flex:0 0 21px;width:21px;min-width:21px;max-width:21px/u);
  assert.match(html, /\.scansion\.prosody-game-symbols \.prosody-game-symbol\{flex:0 0 27px;width:27px;min-width:27px;max-width:27px;height:27px/u);
  assert.ok(html.includes("height:20px"));
  assert.ok(html.includes(".live-weight-inline .live-token-glyph{color:#36594a;font-weight:600;font-size:.72rem;line-height:1.25}"),
    "letters beneath the live scansion symbols should be slightly bolder without growing");
  assert.ok(html.includes(".prosody-focus-track .live-token-glyph{color:#315443;font-weight:600;font-size:1.05rem;line-height:1.5}"),
    "the enlarged view should preserve the same restrained letter emphasis");


  assert.match(html, /id="live-sadr-frame"[^>]*role="button"[^>]*data-prosody-focus-trigger/u);
  assert.match(html, /id="live-ajuz-frame"[^>]*role="button"[^>]*data-prosody-focus-trigger/u);
  assert.match(html, /id="prosody-focus-dialog"[^>]*aria-labelledby="prosody-focus-title"/u);
  for (const id of [
    "prosody-focus-close",
    "prosody-focus-sadr-text",
    "prosody-focus-ajuz-text",
    "prosody-focus-sadr-track",
    "prosody-focus-ajuz-track"
  ]) assert.ok(html.includes('id="' + id + '"'), "missing focus view element " + id);
  assert.match(html, /\.live-weight-inline \.live-track\{[^}]*height:50px[^}]*min-height:50px[^}]*max-height:50px[^}]*overflow-y:hidden/u);
  assert.match(html, /\.prosody-focus-track \.prosody-game-symbol\{[^}]*width:31px[^}]*height:30px/u);
  assert.match(ui, /function syncProsodyFocusView\(force = false\)/u);
  assert.match(ui, /function openProsodyFocus\(event\)/u);
  assert.match(ui, /prosodyFocusDialog\.showModal\(\)/u);
  assert.match(ui, /event\.key === "Enter" \|\| event\.key === " "/u);
  assert.match(ui, /mirrorTrack\(liveSadrTrack, prosodyFocusSadrTrack\)/u);
});

test("live letter stream expands a non-tanween shadda into two aligned cells", () => {
  const analysis = scanHemistich("بَّ", { pauseAtEnd: false });
  const tokens = buildLetterScansion(analysis).words[0].tokens;
  assert.equal(analysis.normalized, "بْبَ");
  assert.deepEqual(tokens.map(token => [token.text, token.bits]), [
    ["بْ", "0"],
    ["بَ", "1"]
  ]);
});

test("legacy paired-column input helper still joins an extra continuation without loss", () => {
  const paired = pairHemistichLines(
    "أَنَا أَفْضَلُ الشُّعَرَاءِ أَعْتَرِفُ",
    "وَأُحِبُّ أَهْلَ الشِّعْرِ\nوَالْأَدَبِ"
  );
  assert.deepEqual(paired.verses, [{
    sadr: "أَنَا أَفْضَلُ الشُّعَرَاءِ أَعْتَرِفُ",
    ajuz: "وَأُحِبُّ أَهْلَ الشِّعْرِ وَالْأَدَبِ"
  }]);
  assert.deepEqual(paired.continuations, [{ side: "ajuz", count: 1 }]);
});

test("matching legacy line counts remain separate verses", () => {
  const paired = pairHemistichLines("صدر 1\nصدر 2", "عجز 1\nعجز 2");
  assert.deepEqual(paired.verses, [
    { sadr: "صدر 1", ajuz: "عجز 1" },
    { sadr: "صدر 2", ajuz: "عجز 2" }
  ]);
  assert.deepEqual(paired.continuations, []);
});


test("التقطيع يعرض كل وحدة في مربعات موحدة مع سطر عربي قابل للتمرير", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.ok(html.includes(".scansion{direction:rtl"));
  assert.ok(html.includes(".prosody-game-symbols{"));
  assert.ok(html.includes(".prosody-game-slot{display:grid;justify-items:center;gap:7px;min-width:0"));
  assert.ok(html.includes(".prosody-game-piece{display:grid;justify-items:center;align-content:start;gap:7px;min-width:0"));
  assert.ok(html.includes("width:27px;min-width:19px;max-width:27px"));
  assert.ok(html.includes("height:clamp(22px,7vw,29px)"));
  assert.ok(html.includes(".prosody-game-symbol.is-moving{"));
  assert.ok(html.includes(".prosody-game-symbol.is-still{"));
  assert.ok(!html.includes(".prosody-game-symbol.is-silent{"));
  assert.ok(html.includes("white-space:nowrap"));
  assert.ok(html.includes("overflow-x:auto"));
  assert.ok(!html.includes(".scan-unit{"));
  assert.ok(!html.includes(".matrix-solved-pattern{max-width:100%;overflow-x:auto;color:#246343;font:800 1rem ui-monospace,monospace;direction:ltr"));
  assert.ok(!html.includes('id="quiz-rhythm" class="prosody-quiz-rhythm" dir="ltr"'));
});



test("the jigsaw is mounted lazily inside the game museum and remains separate from the analyzer", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const game = await readFile(new URL("anwar-prosody-quiz.js", root), "utf8");
  const html = await readFile(new URL("index.html", root), "utf8");
  const learning = await readFile(new URL("anwar-prosody-letter-learning.js", root), "utf8");
  assert.ok(ui.includes('import { buildLetterScansion } from "./anwar-prosody-letter-learning.js?v=20261213-qafiya-ithlaq"'));
  assert.doesNotMatch(ui, /mountProsodyJigsaw|anwar-prosody-jigsaw/u);
  assert.ok(game.includes("anwar-prosody-jigsaw.js?v=20261215-basit-default-cadence-1"));
  assert.ok(game.includes("anwar-prosody-matrix.js?v=20261215-smart-letter-matrix"));
  assert.match(game, /function renderJigsaw\(\)/u);
  assert.match(game, /mountProsodyJigsaw\(root\)/u);
  assert.match(game, /if\(kind==="jigsaw"\) renderJigsaw\(\)/u);
  assert.doesNotMatch(html, /id="prosody-jigsaw"|id="jigsaw-levels"/u);
  assert.ok(html.includes(".jigsaw-card-toggle{"));
  assert.ok(html.includes(".jigsaw-board{"));
  assert.ok(html.includes("#prosody-game.is-focused"));
  assert.ok(html.includes(".matrix-token-board{"));
  assert.ok(html.includes(".matrix-token-letter{"));
  assert.ok(html.includes(".matrix-symbol-stage{height:100%;min-height:0;overflow:hidden"));
  assert.ok(html.includes(".matrix-token-board{display:grid"));
  assert.ok(html.includes("flex-wrap:nowrap"));
  assert.ok(html.includes(".matrix-meter-side-label{"));
  assert.ok(html.includes(".matrix-solved-line{"));
  assert.match(html, /\.matrix-pattern-row\{[^}]*direction:rtl;flex-wrap:nowrap/u);
  assert.match(html, /\.matrix-build-slots\{[^}]*direction:rtl;flex-wrap:nowrap/u);
  assert.match(html, /\.matrix-meter-slots\{[^}]*direction:rtl/u);
  assert.doesNotMatch(html, /matrix-symbol-stage\{grid-template-rows:auto minmax\(160px,1fr\) auto\}/u);
  assert.doesNotMatch(html, /matrix-symbol-stage\{grid-template-rows:auto minmax\(120px,1fr\) auto\}/u);
  assert.ok(learning.includes('unit.reason === "tanween-nun"'));
  assert.ok(learning.includes("isSilentPluralAlif"));
});

test("bird click feedback stays local and adds no misplaced bird icon controls", async () => {
  const rootHtml = await readFile(new URL("../index.html", root), "utf8");
  const prosodyHtml = await readFile(new URL("index.html", root), "utf8");
  const sound = await readFile(new URL("../anwar-bird-clicks.js", root), "utf8");
  const worker = await readFile(new URL("../service-worker.js", root), "utf8");
  assert.ok(rootHtml.includes("anwar-bird-clicks.js?v=20261209-2"));
  assert.ok(prosodyHtml.includes("../anwar-bird-clicks.js?v=20261209-2"));
  assert.ok(!rootHtml.includes("anwar-bird-clicks.css"));
  assert.ok(!prosodyHtml.includes("anwar-bird-clicks.css"));
  assert.ok(!sound.includes("createControl"));
  assert.ok(!sound.includes("mountControl"));
  assert.ok(!sound.includes("anwar-sound-control"));
  assert.ok(sound.includes("localStorage"));
  assert.ok(sound.includes("anwar:media-playing"));
  assert.ok(sound.includes("AudioContext"));
  assert.ok(sound.includes("createOscillator"));
  assert.ok(!sound.includes("new Audio("));
  assert.ok(sound.includes("#rb"));
  assert.ok(sound.includes(".meter-play"));
  assert.ok(/anwar-shell-\d{4}-\d{2}-\d{2}-v\d+/.test(worker))
  assert.ok(worker.includes("./prosody/anwar-prosody-game-atlas.js"));
  assert.ok(worker.includes("./prosody/anwar-prosody-meter-changes.js?v=20261214-meter-change-game-1"));
  assert.ok(worker.includes("./prosody/anwar-prosody-clock.js?v=20261215-clock-letter-teaching-guide-1"));
  assert.ok(worker.includes("./prosody/anwar-prosody-ui.js?v=20261216-positive-verdict-1"));
  assert.ok(worker.includes("./prosody/anwar-prosody-game-atlas.js?v=20261215-basit-default-cadence-1"));
  assert.ok(worker.includes("./prosody/anwar-prosody-meter-challenge.js?v=20261215-basit-default-cadence-1"));
  assert.ok(worker.includes("./prosody/anwar-prosody-glossary.js?v=20261215-basit-default-cadence-1"));
  assert.ok(prosodyHtml.includes("anwar-prosody-quiz.js?v=20261215-clock-letter-teaching-guide-1"));
  assert.ok(worker.includes("./prosody/anwar-prosody-symbols.js"));
  assert.ok(worker.includes("./prosody/anwar-prosody-jigsaw.js") && worker.includes("./prosody/anwar-prosody-matrix.js"));
  assert.ok(worker.includes("./anwar-bird-clicks.js?v=20261209-2"));
  assert.ok(!worker.includes("anwar-bird-clicks.css"));
});

test("red binary units and word letters require an explicit confirmed break", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const start = ui.indexOf("function renderScansion");
  const end = ui.indexOf("function renderWitness", start);
  const renderer = ui.slice(start, end);
  assert.ok(renderer.includes('criticalReview?.status === "confirmed-break"'));
  assert.ok(renderer.includes("traceUnits = (analysis.trace || []).filter"));
  assert.ok(renderer.includes("brokenWordIndexes"));
  assert.ok(!renderer.includes("nearMatches"));
  assert.ok(renderer.includes("scansion-words"));
  assert.ok(ui.includes('firstVerse.reasoning?.criticalReview, "الصدر"'));
  assert.ok(ui.includes('firstVerse.reasoning?.criticalReview, "العجز"'));
});

test("each meter offers a human recording player and a local voice-tone modifier", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.ok(ui.includes("meter-play"));
  assert.ok(ui.includes("playMeterVoice"));
  assert.ok(ui.includes("document.createElement(\"audio\")"));
  assert.ok(ui.includes("voiceAudio.preservesPitch = false"));
  assert.ok(ui.includes("saveProsodyVoiceClip"));
  assert.ok(ui.includes("deleteProsodyVoiceClip"));
  assert.ok(ui.includes("listProsodyVoiceClips"));
  assert.ok(ui.includes("تغيير نبرة المنشد"));
  assert.ok(html.includes("تسجيلات بشرية"));
  assert.ok(!ui.includes("playPercussionTap"));
  assert.ok(!ui.includes("syllableDurations"));
  assert.ok(!ui.includes("meter-sound-modes"));
});

test("voice recording upload is an explicit consent flow and remains local to the device", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const voices = await readFile(new URL("anwar-prosody-voices.js", root), "utf8");
  assert.ok(ui.includes("أملك هذا التسجيل أو لدي إذن صريح بتعديله واستخدامه."));
  assert.ok(ui.includes("لم يُرفع إلى خادم"));
  assert.ok(voices.includes('storage: "local-device-only"'));
  assert.ok(voices.includes("permissionConfirmed !== true"));
  assert.ok(voices.includes("globalThis.indexedDB"));
  assert.ok(!voices.includes("fetch("));
});

test("the service worker refreshes the cached prosody page, UI and human voice module", async () => {
  const sw = await readFile(new URL("../service-worker.js", root), "utf8");
  assert.ok(/anwar-shell-\d{4}-\d{2}-\d{2}-v\d+/.test(sw));
  assert.ok(sw.includes("'./prosody/index.html'"));
  assert.ok(sw.includes("'./solar-engine-lab/'"));
  assert.ok(sw.includes("'./solar-engine-lab/engine.js?v=20261219-6'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-ui.js'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-ui.js?v=20261216-positive-verdict-1'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-qafiya.js?v=20261216-positive-verdict-1'"));
  assert.ok(sw.includes("anwar-shell-2026-12-19-v701"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-voices.js'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-quiz.js'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-quiz.js?v=20261215-clock-letter-teaching-guide-1'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-meter-changes.js?v=20261214-meter-change-game-1'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-change-challenge.js'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-change-challenge.js?v=20261214-timed-65q-r3'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-glossary.js'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-game-atlas.js'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-jigsaw.js'"));
  assert.ok(sw.includes("'./prosody/anwar-prosody-matrix.js'"));
  assert.ok(sw.includes("'./prosody/meters/index.js'"));
  assert.ok(sw.includes("'./prosody/meters/primitives.js'"));
  for (const meter of [
    "tawil", "madid", "basit", "wafir", "kamil", "hazaj", "rajaz", "ramal",
    "saree", "munsarih", "khafif", "mudari", "muqtadib", "mujtath",
    "mutaqarib", "mutadarik"
  ]) {
    assert.ok(sw.includes(`'./prosody/meters/${meter}.js'`), "offline shell must precache " + meter);
  }
});

test("meter summary and library omit defensive confidence disclaimers", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.ok(!html.includes("لا نسبة ثقة علمية"));
  assert.ok(!html.includes("قرينة تنظيمية"));
  assert.ok(html.includes('id="meter-voice-status"'));
  assert.ok(html.includes("التسجيلات المضافة تُحفظ على هذا الجهاز فقط."));
});


test("matched meter scansion uses the accepted ishba reading for both binary and letter views", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.match(ui, /function selectPreferredDisplayParse\(parses\)/u);
  assert.match(ui, /selectPreferredDisplayParse\(acceptedParses\)/u);
  assert.match(ui, /selectPreferredDisplayParse\(firstCandidate\.sadr\?\.parses\)/u);
  assert.match(ui, /selectPreferredDisplayParse\(firstCandidate\.ajuz\?\.parses\)/u);
  assert.match(ui, /selectedReading\.trace \|\| analysis\[side\]\.trace/u);
  assert.match(ui, /prepareMeterDisplayAnalysis\(report\.verses\[0\]\?\.analysis, report\.meterKey\)/u);
  assert.match(ui, /buildLetterScansion\(hemistichAnalysis\)/u);
  assert.match(ui, /foot\.footKey === "mafailun" && foot\.rule === "القبض" && foot\.actualName/u);
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.ok(html.includes(".live-token-bits{display:flex"));
  assert.ok(html.includes(".prosody-game-symbols{display:flex"));
  assert.ok(html.includes("direction:rtl"));
  assert.match(html, /\.live-token-glyph\{/u);
  assert.doesNotMatch(html, /\.letter-example-bits\{|\.letter-token-bits\{/u);
});


test("مصفوفة التقطيع تعرض لوحة أبجدية مدمجة وإدخالًا دفعيًا", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const matrix = await readFile(new URL("anwar-prosody-matrix.js", root), "utf8");
  const quiz = await readFile(new URL("anwar-prosody-quiz.js", root), "utf8");
  assert.ok(html.includes(".matrix-meter-keyboard"));
  assert.ok(html.includes(".matrix-meter-letter-grid"));
  assert.ok(html.includes(".matrix-meter-mark-grid"));
  assert.ok(matrix.includes("لوحة الحروف العربية"));
  assert.ok(matrix.includes("إدخال متتابع"));
  assert.ok(matrix.includes("تحديد دفعة"));
  assert.ok(quiz.includes("anwar-prosody-matrix.js?v=20261215-smart-letter-matrix"));
  assert.ok(!matrix.includes("matrixMeterPiece"));
  assert.match(matrix, /previousScroll\.atBottom\s*\?\s*nextStage\.scrollHeight/u);
  assert.match(matrix, /render\(\{ scrollToKeyboard: true \}\)/u);
});

test("the pre-scansion normalization dictionary is versioned and precached", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const worker = await readFile(new URL("../service-worker.js", root), "utf8");
  const scanner = await readFile(new URL("anwar-prosody-scanner.js", root), "utf8");
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const engine = await readFile(new URL("anwar-prosody-engine.js", root), "utf8");
  assert.ok(html.includes("anwar-prosody-ui.js?v=20261216-positive-verdict-1"));
  assert.ok(ui.includes("anwar-prosody-scanner.js?v=20261215-basit-default-cadence-1"));
  assert.ok(ui.includes("anwar-prosody-letter-learning.js?v=20261213-qafiya-ithlaq"));
  assert.ok(engine.includes("anwar-prosody-scanner.js?v=20261215-basit-default-cadence-1"));
  assert.ok(scanner.includes("anwar-prosody-normalization.js?v=20261213-general-shadda"));
  assert.ok(scanner.includes("anwar-prosody-foot-vocalization.js?v=20261215-basit-default-cadence-1"));
  assert.ok(/anwar-shell-\d{4}-\d{2}-\d{2}-v\d+/.test(worker));
  assert.ok(worker.includes("./prosody/anwar-linguistic-library.js"));
  assert.ok(worker.includes("./prosody/anwar-prosody-scanner.js?v=20261215-basit-default-cadence-1"));
  assert.ok(worker.includes("./prosody/anwar-prosody-normalization.js?v=20261216-wafir-walakin"));
  assert.ok(worker.includes("./prosody/anwar-prosody-foot-vocalization.js"));
  assert.ok(worker.includes("./prosody/anwar-prosody-foot-vocalization.js?v=20261215-basit-default-cadence-1"));
  assert.ok(worker.includes("./prosody/anwar-prosody-foot-vocalization.js?v=20261215-basit-default-cadence-1"));
  assert.ok(worker.includes("./prosody/anwar-prosody-letter-learning.js?v=20261213-qafiya-ithlaq"));
  assert.ok(worker.includes("./prosody/anwar-prosody-tashkeel-bridge.js?v=20261214-explicit-rawi-vowel"));
});

test("every prosody surface uses the shared slash-and-zero symbol component", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  for (const name of [
    "anwar-prosody-ui.js",
    "anwar-prosody-quiz.js",
    "anwar-prosody-matrix.js",
    "anwar-prosody-jigsaw.js"
  ]) {
    const source = await readFile(new URL(name, root), "utf8");
    assert.ok(source.includes("createProsodySymbolRow("), name);
    const symbolModuleVersion = name === "anwar-prosody-jigsaw.js" ? "official-symbol-cells-manual-scale" : "official-pattern-text";
    assert.ok(source.includes("anwar-prosody-symbols.js?v=20261212-" + symbolModuleVersion), name);
  }
  assert.ok(html.includes(".prosody-game-symbol{"));
  assert.ok(html.includes("flex:0 1 27px"));
  assert.ok(html.includes("min-width:19px;max-width:27px"));
  assert.ok(html.includes("width:max-content;max-width:100%;min-width:0"));
  assert.ok(html.includes(".scansion.prosody-game-symbols{width:100%"));
  assert.ok(html.includes(".prosody-game-verse-cells{display:flex;flex-flow:row nowrap"));
  assert.ok(html.includes(".jigsaw-toggle-value>.prosody-game-symbols"));
  assert.ok(html.includes(".jigsaw-symbol-scale-control"));
  assert.ok(html.includes(".jigsaw-answer-pattern .jigsaw-answer-part"));
  assert.ok(html.includes(".jigsaw-answer-name .jigsaw-answer-value"));
  assert.ok(html.includes(".matrix-solved-pattern-text{") && html.includes("direction:rtl"));
  assert.ok(html.includes(".matrix-meter-row{grid-template-columns:repeat(2,minmax(0,1fr));overflow:visible"));
  assert.ok(html.includes('id="quiz-rhythm" class="prosody-quiz-rhythm" dir="rtl"'));
  assert.ok(html.includes(".prosody-game-symbol.is-moving{"));
  assert.ok(html.includes(".prosody-game-symbol.is-still{"));
  assert.ok(html.includes('id="live-sadr-track"'));
  assert.ok(html.includes('id="meter-library-grid"'));
});

test("the writing wall exposes a direct editor-only entry to learn prosody", async () => {
  const html = await readFile(new URL("../index.html", root), "utf8");
  assert.ok(html.includes('id="anwarProsodyLearnLink"'));
  assert.ok(html.includes('href="./prosody/index.html"'));
  assert.ok(html.includes('<span>تعلم العَروض</span>'));
  assert.ok(html.includes('class="anwar-prosody-balance-icon"'));
  const launcherStyle = html.slice(
    html.indexOf('<style id="anwar-prosody-learning-launcher-v1">'),
    html.indexOf("</style>", html.indexOf('<style id="anwar-prosody-learning-launcher-v1">'))
  );
  assert.ok(launcherStyle.includes("display:none!important"));
  assert.ok(launcherStyle.includes("#app.ed > .tb > #anwarProsodyLearnLink{display:inline-flex!important}"));
});


test("لوحة القافية المستقلة تعرض الدليل ودرجة الحسم دون تحويل التشكيل الآلي إلى دليل", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  const analyzer = await readFile(new URL("anwar-prosody-qafiya.js", root), "utf8");
  assert.match(html, /id="rhyme-card"/u);
  assert.match(html, /id="rhyme-details"/u);
  assert.match(ui, /import \{ analyzePoemQafiya \} from "\.\/anwar-prosody-qafiya\.js\?v=20261216-positive-verdict-1";/u);
  assert.match(ui, /const qafiyaReport = analyzePoemQafiya\(parsed\.verses\)/u);
  assert.match(ui, /renderQafiyaAnalysis\(qafiyaReport, qafiyaNotes\)/u);
  assert.match(ui, /تفاصيل الحروف والحركات وأسباب الحكم/u);
  assert.match(ui, /part\.reason/u);
  assert.match(ui, /نوع القافية/u);
  assert.match(ui, /الوقف/u);
  assert.match(ui, /الوصل الصوتي/u);
  assert.match(ui, /movementConfidence === "high"/u);
  assert.match(ui, /حركة الوصل \(النفاذ\)/u);
  assert.match(ui, /ending\.waslMovement\?\.label/u);
  assert.match(analyzer, /status: "ambiguous"/u);
  assert.match(analyzer, /status: "needs-review"/u);
  assert.match(analyzer, /sourceVariant = "ahda-sabil-before-radif"/u);
  assert.match(analyzer, /sourceVariant = "mizan-al-dhahab-before-mutlaq-rawi"/u);
  assert.doesNotMatch(ui, /analyzePoemQafiya\(prepared\.verses\)/u);
});


test("the interface gives a direct positive verdict for exact matches and never fabricates a matching rawi", async () => {
  const ui = await readFile(new URL("anwar-prosody-ui.js", root), "utf8");
  assert.match(ui, /report\.isFullyMatched \? "صحيح"/u);
  assert.match(ui, /البيت صحيح الوزن على /u);
  assert.match(ui, /qafiyaReport\.openingTasri\?\.status === "matching"/u);
  assert.doesNotMatch(ui, /rawi \|\| "متطابق"/u);
});


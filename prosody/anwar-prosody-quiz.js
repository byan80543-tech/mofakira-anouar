import { createProsodySymbolRow } from "./anwar-prosody-symbols.js?v=20261217-silent-letter-steady-strip";
import { PROSODY_GLOSSARY_ITEMS, PROSODY_GLOSSARY_SOURCES, getProsodyGlossaryItem } from "./anwar-prosody-glossary.js?v=20261215-basit-default-cadence-1";
import { PROSODY_GAME_MODES, PROSODY_GAME_COMPONENTS, PROSODY_GAME_BUILD_CHALLENGES, PROSODY_GAME_VERSES, PROSODY_GAME_TRUE_FALSE, getProsodyGameMode } from "./anwar-prosody-game-atlas.js?v=20261215-basit-default-cadence-1";
import { mountProsodyClock } from "./anwar-prosody-clock.js?v=20261215-clock-letter-teaching-guide-1";
import { PROSODY_METER_IDENTIFY_METERS, PROSODY_METER_IDENTIFY_CHALLENGES, PROSODY_METER_IDENTIFY_FOOT_BANK, createProsodyMeterChallengeDeck, createProsodyMeterFootBank, getProsodyMeterIdentifyChallenge } from "./anwar-prosody-meter-challenge.js?v=20261215-basit-default-cadence-1";
import { mountProsodyJigsaw } from "./anwar-prosody-jigsaw.js?v=20261215-basit-default-cadence-1";
import { mountProsodyMatrix } from "./anwar-prosody-matrix.js?v=20261215-smart-letter-matrix";
import { mountProsodyMeterChanges, unmountProsodyMeterChanges, getProsodyMeterChangesStats } from "./anwar-prosody-meter-changes.js?v=20261214-meter-change-game-1";
import { PROSODY_CHANGE_CHALLENGE_QUESTIONS, PROSODY_CHANGE_CHALLENGE_SECONDS, createProsodyChangeChallengeRound } from "./anwar-prosody-change-challenge.js?v=20261214-timed-65q-r3";

export const PROSODY_QUIZ_STAGES = Object.freeze([
  { id: 1, label: "المرحلة ١ (١–٥)", title: "الحركة والسكون" },
  { id: 2, label: "المرحلة ٢ (٦–١٠)", title: "الأسباب العروضية" },
  { id: 3, label: "المرحلة ٣ (١١–١٥)", title: "الأوتاد والفواصل" },
  { id: 4, label: "المرحلة ٤ (١٦–٢٠)", title: "التفعيلات والأنماط" },
  { id: 5, label: "المرحلة ٥", title: "الزحافات والعلل" }
]);

const opt = (value, label) => ({ value, label });
const q = (id, stage, stimulus, prompt, options, correct, rhythm, explanation) =>
  Object.freeze({ id, stage, stimulus, prompt, options: Object.freeze(options), correct, rhythm: Object.freeze(rhythm), explanation });

export const PROSODY_QUIZ_QUESTIONS = Object.freeze([
  q(1,1,"كَـ","ما التصنيف العروضي للحرف المفتوح؟",[opt("/","متحرك ( / )"),opt("0","ساكن ( 0 )")],"/",["/"],"الحرف المفتوح متحرك؛ لذلك يرمز إليه بالشرطة المائلة (/)."),
  q(2,1,"مْ","ما التصنيف العروضي للحرف الذي عليه سكون؟",[opt("/","متحرك ( / )"),opt("0","ساكن ( 0 )")],"0",["0"],"الحرف الساكن يرمز إليه بالدائرة (0)."),
  q(3,1,"لَا","ما رمز ألف المد في المقطع (لَا)؟",[opt("/","متحرك ( / )"),opt("0","ساكن ( 0 )")],"0",["/","0"],"اللام مفتوحة ومتحركة (/)، وألف المد بعدها ساكنة في التقطيع (0)."),
  q(4,1,"قُـ","ما تصنيف الحرف المضموم؟",[opt("/","متحرك ( / )"),opt("0","ساكن ( 0 )")],"/",["/"],"الضمة حركة قصيرة؛ لذلك يكون الحرف المضموم متحركًا (/)."),
  q(5,1,"بِـ","ما تصنيف الحرف المكسور؟",[opt("/","متحرك ( / )"),opt("0","ساكن ( 0 )")],"/",["/"],"الكسرة حركة قصيرة؛ لذلك يكون الحرف المكسور متحركًا (/)."),
  q(6,2,"قَدْ","أي سبب تمثله البنية الصوتية لكلمة (قَدْ)؟",[opt("sabab_khafif","سبب خفيف ( / 0 )"),opt("sabab_thaqil","سبب ثقيل ( / / )")],"sabab_khafif",["/","0"],"القاف متحركة والدال ساكنة؛ فهذه بنية السبب الخفيف."),
  q(7,2,"لَكَ","أي سبب تمثله البنية الصوتية لكلمة (لَكَ)؟",[opt("sabab_khafif","سبب خفيف ( / 0 )"),opt("sabab_thaqil","سبب ثقيل ( / / )")],"sabab_thaqil",["/","/"],"اللام والكاف متحركتان متتابعتان؛ فهذه بنية السبب الثقيل."),
  q(8,2,"لَمْ","ما نوع السبب في كلمة (لَمْ)؟",[opt("sabab_khafif","سبب خفيف ( / 0 )"),opt("sabab_thaqil","سبب ثقيل ( / / )")],"sabab_khafif",["/","0"],"اللام متحركة والميم ساكنة؛ لذلك فهي سبب خفيف."),
  q(9,2,"بِكَ","ما نوع السبب في كلمة (بِكَ)؟",[opt("sabab_khafif","سبب خفيف ( / 0 )"),opt("sabab_thaqil","سبب ثقيل ( / / )")],"sabab_thaqil",["/","/"],"الباء مكسورة والكاف مفتوحة؛ والحرفان متحركان، فتتكون بنية السبب الثقيل."),
  q(10,2,"مُتَـ","ما نوع المقطع (مُتَـ) في بداية (مُتَفَاعِلُنْ)؟",[opt("sabab_khafif","سبب خفيف ( / 0 )"),opt("sabab_thaqil","سبب ثقيل ( / / )")],"sabab_thaqil",["/","/"],"الميم والتاء متحركان متتابعان؛ فيمثلان سببًا ثقيلًا."),
  q(11,3,"نَعَمْ","ما البنية العروضية لكلمة (نَعَمْ)؟",[opt("watad_majmu","وتد مجموع ( / / 0 )"),opt("watad_mafruq","وتد مفروق ( / 0 / )"),opt("fasila_sughra","فاصلة صغرى ( / / / 0 )")],"watad_majmu",["/","/","0"],"النون والعين متحركتان، والميم ساكنة؛ وهذا هو الوتد المجموع."),
  q(12,3,"قَامَ","ما البنية العروضية في (قَامَ)؟",[opt("watad_majmu","وتد مجموع ( / / 0 )"),opt("watad_mafruq","وتد مفروق ( / 0 / )"),opt("fasila_sughra","فاصلة صغرى ( / / / 0 )")],"watad_mafruq",["/","0","/"],"القاف متحركة، وألف المد ساكنة، والميم متحركة؛ وهذه بنية الوتد المفروق."),
  q(13,3,"جَبَلًا","ما البنية الصوتية عند نطق (جَبَلًا) في الوصل؟",[opt("watad_majmu","وتد مجموع ( / / 0 )"),opt("watad_mafruq","وتد مفروق ( / 0 / )"),opt("fasila_sughra","فاصلة صغرى ( / / / 0 )")],"fasila_sughra",["/","/","/","0"],"ينطق تنوين الفتح نونًا ساكنة. ألف التنوين مكتوبة بعد اللام، لكنها لا تقابل علامة مستقلة في الرموز؛ فالتتابع الصوتي هو جَ / بَ / لَ / نْ."),
  q(14,3,"فَعُو","ما المقطع الذي يفتتح تفعيلة (فَعُولُنْ)؟",[opt("watad_majmu","وتد مجموع ( / / 0 )"),opt("watad_mafruq","وتد مفروق ( / 0 / )"),opt("fasila_kubra","فاصلة كبرى ( / / / / 0 )")],"watad_majmu",["/","/","0"],"تتكون (فَعُو) من متحركين يتلوهما حرف مد ساكن؛ فهي وتد مجموع."),
  q(15,3,"كَتَبَهُمْ","أي مصطلح يوافق البنية الصوتية لكلمة (كَتَبَهُمْ)؟",[opt("watad_majmu","وتد مجموع ( / / 0 )"),opt("watad_mafruq","وتد مفروق ( / 0 / )"),opt("fasila_kubra","فاصلة كبرى ( / / / / 0 )")],"fasila_kubra",["/","/","/","/","0"],"الكاف والتاء والباء والهاء متحركة، ثم الميم ساكنة: كَ / تَ / بَ / هُ / مْ؛ وهذا يحقق أربعة متحركات يليها ساكن، أي الفاصلة الكبرى."),
  q(16,4,"فَعُولُنْ","ما البناء العروضي لتفعيلة (فَعُولُنْ)؟",[opt("faulun_pat","وتد مجموع + سبب خفيف ( / / 0 / 0 )"),opt("failatun_pat","سبب خفيف + وتد مجموع + سبب خفيف ( / 0 / / 0 / 0 )"),opt("mustafilun_pat","سببان خفيفان + وتد مجموع ( / 0 / 0 / / 0 )")],"faulun_pat",["/","/","0","/","0"],"تتكون (فَعُولُنْ) من وتد مجموع ( / / 0 ) يتبعه سبب خفيف ( / 0 )."),
  q(17,4,"فَاعِلَاتُنْ","ما البناء العروضي لتفعيلة (فَاعِلَاتُنْ)؟",[opt("faulun_pat","وتد مجموع + سبب خفيف ( / / 0 / 0 )"),opt("failatun_pat","سبب خفيف + وتد مجموع + سبب خفيف ( / 0 / / 0 / 0 )"),opt("mutafailun_pat","سبب ثقيل + سبب خفيف + وتد مجموع ( / / / 0 / / 0 )")],"failatun_pat",["/","0","/","/","0","/","0"],"تتكون (فَاعِلَاتُنْ) من سبب خفيف، ثم وتد مجموع، ثم سبب خفيف."),
  q(18,4,"مُسْتَفْعِلُنْ","ما البناء العروضي لتفعيلة (مُسْتَفْعِلُنْ)؟",[opt("mustafilun_pat","سببان خفيفان + وتد مجموع ( / 0 / 0 / / 0 )"),opt("mufaalatun_pat","وتد مجموع + سبب ثقيل + سبب خفيف ( / / 0 / / / 0 )"),opt("faulun_pat","وتد مجموع + سبب خفيف ( / / 0 / 0 )")],"mustafilun_pat",["/","0","/","0","/","/","0"],"تتكون (مُسْتَفْعِلُنْ) من سببين خفيفين يتبعهما وتد مجموع."),
  q(19,4,"مُتَفَاعِلُنْ","ما البناء العروضي لتفعيلة (مُتَفَاعِلُنْ)؟",[opt("mutafailun_pat","سبب ثقيل + سبب خفيف + وتد مجموع ( / / / 0 / / 0 )"),opt("mustafilun_pat","سببان خفيفان + وتد مجموع ( / 0 / 0 / / 0 )"),opt("failatun_pat","سبب خفيف + وتد مجموع + سبب خفيف ( / 0 / / 0 / 0 )")],"mutafailun_pat",["/","/","/","0","/","/","0"],"تتكون (مُتَفَاعِلُنْ) من سبب ثقيل، ثم سبب خفيف، ثم وتد مجموع."),
  q(20,4,"مُفَاعَلَتُنْ","ما البناء العروضي لتفعيلة (مُفَاعَلَتُنْ)؟",[opt("mufaalatun_pat","وتد مجموع + سبب ثقيل + سبب خفيف ( / / 0 / / / 0 )"),opt("mutafailun_pat","سبب ثقيل + سبب خفيف + وتد مجموع ( / / / 0 / / 0 )"),opt("failatun_pat","سبب خفيف + وتد مجموع + سبب خفيف ( / 0 / / 0 / 0 )")],"mufaalatun_pat",["/","/","0","/","/","/","0"],"تتكون (مُفَاعَلَتُنْ) من وتد مجموع، ثم سبب ثقيل، ثم سبب خفيف.")
]);

export function getProsodyQuizQuestions(stage = 0) {
  return stage === 0 ? PROSODY_QUIZ_QUESTIONS : PROSODY_QUIZ_QUESTIONS.filter(item => item.stage === stage);
}

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export const PROSODY_GAME_GROUPS = Object.freeze([
  Object.freeze({id:"letters",title:"الحرف والبنية",subtitle:"الحركة والسكون والأسباب والأوتاد والزحافات",modes:["foundation","structures","structure-classify","prosody-clock"]}),
  Object.freeze({id:"feet",title:"التفعيلات",subtitle:"مطابقة الوحدات وتركيب التفعيلة",modes:["feet","composition"]}),
  Object.freeze({id:"meters",title:"البحور والأوزان",subtitle:"اكتشاف البحر وبناء صورته وتحليل تقطيعه",modes:["meter-identify","meter-changes","jigsaw","matrix","dictionary"]}),
  Object.freeze({id:"verses",title:"الشواهد الشعرية",subtitle:"تطبيق الوزن على أبيات الشعراء",modes:["verse-grid"]}),
  Object.freeze({id:"assessment",title:"اختبر فهمك",subtitle:"أسئلة متدرجة وميزان الأحكام",modes:["comprehensive","true-false"]})
]);

function mountProsodyQuiz() {
  const panel = document.querySelector("#prosody-game");
  if (!panel || panel.dataset.mounted === "true") return;
  const ids = ["quiz-activities","quiz-standard","quiz-special","quiz-special-content","quiz-stages","quiz-prev","quiz-next","quiz-indicator","quiz-pills","quiz-stage-tag","quiz-stimulus","quiz-prompt","quiz-options","quiz-explanation","quiz-feedback-heading","quiz-explanation-text","quiz-rhythm","quiz-rhythm-label","quiz-timer","quiz-timer-seconds","quiz-timer-track","quiz-timer-fill","quiz-round-restart","quiz-show-explanation","quiz-replay","quiz-reset","quiz-sound","quiz-points","quiz-accuracy","quiz-answered","quiz-home-button","quiz-title","quiz-subtitle"];
  const n = Object.fromEntries(ids.map(id => [id, panel.querySelector("#" + id)]));
  n["quiz-modes"] = document.querySelector("#quiz-modes");
  const clockHome = document.querySelector("#prosody-clock-home");
  if (Object.values(n).some(node => !node)) return;
  panel.dataset.mounted = "true";

  const state = {
    mode: "meter-identify", activeGameGroup: "meters", stage: 0, id: 1, answers: new Map(), explained: new Set(),
    points: 0, sound: true, buildIndex: 0, buildPicked: [], buildMistakes: 0,
    buildCompleted: 0, buildDoneIds: new Set(), gameFeedback: "", gameFeedbackTone: "neutral",
    classificationSelectedId: null, classificationDoneIds: new Set(), classificationMistakes: 0,
    matchSelectedFootId: null, matchDoneIds: new Set(), matchMistakes: 0,
    verseIndex: 0, verseChoices: [], verseCursor: 0, verseErrors: 0, verseFeedback: "",
    glossaryFilter: "all", glossarySearch: "", glossarySelectedId: "term-bayt", glossaryResults: new Map(),
    meterChallengeDeck: [], meterChallengeIndex: -1, meterChallengeId: null,
    meterFootBank: [], meterSelectedKey: null, meterPickedFeet: [],
    meterFeedback: "", meterFeedbackTone: "neutral", meterAttemptedIds: new Set(), meterCorrectIds: new Set(),
    timedRoundIds: [], timedRemainingByQuestion: new Map(),
    focused: false
  };

  let audio = null;
  let clockUnmount = null;
  const questionBank = () => {
    const kind = getProsodyGameMode(state.mode).kind;
    if (kind === "true-false") return PROSODY_GAME_TRUE_FALSE;
    if (kind === "timed-choice") return PROSODY_CHANGE_CHALLENGE_QUESTIONS;
    return PROSODY_QUIZ_QUESTIONS;
  };
  const current = () => questionBank().find(item => item.id === state.id) || questionBank()[0];
  const currentVerse = () => PROSODY_GAME_VERSES[state.verseIndex] || PROSODY_GAME_VERSES[0];
  const visible = () => {
    const mode = getProsodyGameMode(state.mode);
    return questionBank().filter(item => mode.questionIds.includes(item.id)
      && (mode.kind !== "timed-choice" || state.timedRoundIds.includes(item.id))
      && (state.stage === 0 || item.stage === state.stage));
  };

  function beat(symbol, offset = 0) {
    if (!state.sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audio) audio = new Ctx();
      if (audio.state === "suspended") void audio.resume();
      const t = audio.currentTime + offset;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = symbol === "/" ? "triangle" : "sine";
      oscillator.frequency.setValueAtTime(symbol === "/" ? 587.33 : 293.66, t);
      gain.gain.setValueAtTime(.12, t);
      gain.gain.exponentialRampToValueAtTime(.001, t + .17);
      oscillator.connect(gain); gain.connect(audio.destination);
      oscillator.start(t); oscillator.stop(t + .18);
    } catch { /* الصوت تحسين اختياري ولا يوقف اللعبة */ }
  }
  function rhythm(pattern) { pattern.forEach((symbol, i) => beat(symbol, i * .18)); }

  const THINKING_DURATION_MS = PROSODY_CHANGE_CHALLENGE_SECONDS * 1000;
  let thinkingInterval = null;
  let thinkingQuestionId = null;
  let thinkingRemainingMs = THINKING_DURATION_MS;

  function paintThinkingTimer(remainingMs) {
    const remaining = Math.max(0, Math.min(THINKING_DURATION_MS, remainingMs));
    const seconds = Math.ceil(remaining / 1000);
    const fraction = THINKING_DURATION_MS ? remaining / THINKING_DURATION_MS : 0;
    n["quiz-timer-fill"].style.width = (fraction * 100) + "%";
    n["quiz-timer-seconds"].textContent = remaining > 0
      ? seconds.toLocaleString("ar") + " ثانية"
      : "انتهى وقت التفكير";
    n["quiz-timer-track"].setAttribute("aria-valuenow", String(seconds));
    n["quiz-timer-track"].setAttribute("aria-valuetext", remaining > 0
      ? seconds.toLocaleString("ar") + " ثانية متبقية" : "انتهى وقت التفكير");
    n["quiz-timer"].classList.toggle("is-expired", remaining <= 0);
  }

  function stopThinkingTimer() {
    if (thinkingInterval !== null) window.clearInterval(thinkingInterval);
    thinkingInterval = null;
    if (thinkingQuestionId !== null) {
      state.timedRemainingByQuestion.set(thinkingQuestionId, thinkingRemainingMs);
    }
    thinkingQuestionId = null;
  }

  function startThinkingTimer(item) {
    if (state.answers.has(item.id)) {
      stopThinkingTimer();
      thinkingRemainingMs = state.timedRemainingByQuestion.get(item.id) ?? 0;
      paintThinkingTimer(thinkingRemainingMs);
      return;
    }
    if (thinkingInterval !== null && thinkingQuestionId === item.id) {
      paintThinkingTimer(thinkingRemainingMs);
      return;
    }
    stopThinkingTimer();
    thinkingQuestionId = item.id;
    thinkingRemainingMs = state.timedRemainingByQuestion.has(item.id)
      ? state.timedRemainingByQuestion.get(item.id) : THINKING_DURATION_MS;
    const deadline = Date.now() + thinkingRemainingMs;
    state.timedRemainingByQuestion.set(item.id, thinkingRemainingMs);
    paintThinkingTimer(thinkingRemainingMs);

    const tick = () => {
      thinkingRemainingMs = Math.max(0, deadline - Date.now());
      state.timedRemainingByQuestion.set(item.id, thinkingRemainingMs);
      paintThinkingTimer(thinkingRemainingMs);
      if (thinkingRemainingMs <= 0) {
        stopThinkingTimer();
        answer(null, true);
      }
    };
    if (thinkingRemainingMs <= 0) tick();
    else thinkingInterval = window.setInterval(tick, 200);
  }

  function beginTimedRound(previousFirstId = null) {
    stopThinkingTimer();
    state.timedRoundIds = [...createProsodyChangeChallengeRound(Math.random, previousFirstId)];
    state.timedRemainingByQuestion.clear();
    state.answers.clear();
    state.explained.clear();
    state.points = 0;
    state.stage = 0;
    state.id = state.timedRoundIds[0];
  }

  function renderModes() {
    const host = n["quiz-modes"];
    host.replaceChildren();
    for (const group of PROSODY_GAME_GROUPS) {
      const active = state.activeGameGroup === group.id;
      const button = make("button", "prosody-game-tab" + (active ? " is-active" : ""));
      button.type = "button";
      button.dataset.gameGroup = group.id;
      button.setAttribute("aria-pressed", String(active));
      button.append(make("strong", "", group.title), make("small", "", group.subtitle));
      host.append(button);
    }
  }

  function renderActivities() {
    const host = n["quiz-activities"];
    host.replaceChildren();
    const group = PROSODY_GAME_GROUPS.find(item => item.id === state.activeGameGroup);
    const modes = (group?.modes || []).filter(modeId => modeId !== "prosody-clock");
    host.hidden = modes.length < 2;
    if (host.hidden) return;
    host.setAttribute("aria-label", "أنشطة مجال " + group.title);
    for (const modeId of modes) {
      const mode = getProsodyGameMode(modeId);
      const active = state.mode === mode.id;
      const button = make("button", "prosody-game-activity" + (active ? " is-active" : ""), mode.title);
      button.type = "button";
      button.dataset.mode = mode.id;
      button.title = mode.subtitle;
      button.setAttribute("aria-pressed", String(active));
      host.append(button);
    }
  }

  function renderPartPattern(pattern,className="prosody-game-symbols"){
    return createProsodySymbolRow(pattern,className);
  }
  function renderComposition(){
    const host=n["quiz-special-content"]; host.replaceChildren();
    const challenge=PROSODY_GAME_BUILD_CHALLENGES[state.buildIndex];
    const title=make("div","prosody-game-title");
    title.append(make("span","prosody-game-kicker","مختبر التركيب الهندسي"),make("h3","","ابنِ التفعيلة: "+challenge.foot),make("p","","اختر اللبنات العروضية بالترتيب، حتى تتصل الأجزاء وتكتمل البنية."));
    host.append(title);
    const selector=make("div","prosody-game-challenge-picker");
    PROSODY_GAME_BUILD_CHALLENGES.forEach((item,index)=>{
      const button=make("button","prosody-game-challenge"+(index===state.buildIndex?" is-active":""),item.foot);
      button.type="button"; button.dataset.buildChallenge=String(index); selector.append(button);
    });
    host.append(selector);
    const diagram=make("section","prosody-game-diagram");
    diagram.append(make("div","prosody-game-section-heading","مخطط التفعيلة"));
    const slots=make("div","prosody-game-slots");
    challenge.order.forEach((partId,index)=>{
      const pickedId=state.buildPicked[index];
      const pickedPart=pickedId&&challenge.parts.find(item=>item.id===pickedId);
      const component=pickedPart&&PROSODY_GAME_COMPONENTS.find(item=>item.id===pickedPart.componentId);
      const slot=make("div","prosody-game-slot"+(pickedPart?" is-filled":""));
      slot.append(make("small","","الجزء "+(index+1).toLocaleString("ar")));
      if(component) slot.append(make("strong","",component.title),renderPartPattern(component.pattern));
      else slot.append(make("strong","is-empty","اختر لبنة"),make("span","prosody-game-slot-hint","بانتظار التركيب"));
      slots.append(slot);
    });
    diagram.append(slots);
    const progress=make("div","prosody-game-progress");
    progress.append(make("span","","تقدّم التركيب"),make("strong","",state.buildPicked.length.toLocaleString("ar")+" / "+challenge.order.length.toLocaleString("ar")));
    diagram.append(progress); host.append(diagram);
    const bank=make("section","prosody-game-bank");
    bank.append(make("div","prosody-game-section-heading","لبنات البناء · اختر الجزء التالي"));
    const bankGrid=make("div","prosody-game-pieces");
    [...challenge.parts].reverse().forEach(item=>{
      const component=PROSODY_GAME_COMPONENTS.find(value=>value.id===item.componentId);
      const used=state.buildPicked.includes(item.id);
      const button=make("button","prosody-game-piece"+(used?" is-used":""),"");
      button.type="button"; button.dataset.buildPiece=item.id; button.disabled=used||state.buildPicked.length===challenge.order.length;
      button.append(make("span","prosody-game-piece-family",component.family),make("strong","",component.title),renderPartPattern(component.pattern),make("small","",component.description));
      bankGrid.append(button);
    });
    bank.append(bankGrid); host.append(bank);
    const feedback=make("p","prosody-game-feedback"+(state.buildMistakes?" has-mistake":""),state.gameFeedback||"تأمل اتجاه البناء: السبب والوتد وحدات صوتية، وموقع كل وحدة يغيّر صورة التفعيلة.");
    feedback.setAttribute("aria-live","polite"); host.append(feedback);
    if(state.buildPicked.length===challenge.order.length){
      const result=make("section","prosody-game-result");
      result.append(make("strong","","اكتمل التركيب"),make("p","",challenge.explanation),renderPartPattern(challenge.pattern,"prosody-game-symbols is-complete"));
      const decomposition=make("p","prosody-game-decomposition");
      decomposition.textContent=challenge.parts.map(item=>PROSODY_GAME_COMPONENTS.find(value=>value.id===item.componentId).title).join(" ← ");
      result.append(decomposition); host.append(result);
    }
    const actions=make("div","prosody-game-actions");
    const reset=make("button","prosody-quiz-action","إعادة تركيب التفعيلة"); reset.type="button"; reset.dataset.buildReset="true";
    const next=make("button","prosody-quiz-action is-primary","التفعيلة التالية"); next.type="button"; next.dataset.buildNext="true";
    next.disabled=state.buildPicked.length!==challenge.order.length||state.buildIndex>=PROSODY_GAME_BUILD_CHALLENGES.length-1;
    actions.append(reset,next); host.append(actions);
  }
  function versePattern(verse){return verse.hemistichs.flatMap(line=>line.feet.flatMap(foot=>foot.pattern));}
  function renderVerseGrid(){
    const host=n["quiz-special-content"]; host.replaceChildren();
    const verse=currentVerse(), expected=versePattern(verse), total=expected.length;
    const title=make("div","prosody-game-title");
    title.append(
      make("span","prosody-game-kicker","قالب الشاهد الوزني"),
      make("h3","","أعد بناء قالب البيت"),
      make("p","",verse.poet+" · "+verse.title+" · بحر "+verse.meter+" · الشاهد "+(state.verseIndex+1).toLocaleString("ar")+" من "+PROSODY_GAME_VERSES.length.toLocaleString("ar"))
    );
    host.append(title);
    const poem=make("section","prosody-game-poem");
    verse.hemistichs.forEach(line=>{
      const row=make("div","prosody-game-hemistich");
      row.append(make("span","prosody-game-hemistich-label",line.label),make("p","",line.text)); poem.append(row);
    });
    host.append(poem); host.append(make("p","prosody-game-note",verse.note));
    const sourceLink=make("a","prosody-game-source-link","راجع مصدر الشاهد: "+verse.sourceTitle);
    sourceLink.href=verse.sourceUrl; sourceLink.target="_blank"; sourceLink.rel="noopener noreferrer";
    host.append(sourceLink);
    const gridCard=make("section","prosody-game-diagram");
    gridCard.append(make("div","prosody-game-section-heading","شبكة إجابتك · رتّب الحركة والسكون"));
    let cursor=0;
    verse.hemistichs.forEach(line=>{
      const half=make("div","prosody-game-answer-half"); half.append(make("strong","",line.label));
      const feet=make("div","prosody-game-feet-grid");
      line.feet.forEach(foot=>{
        const footCard=make("div","prosody-game-verse-foot"); footCard.append(make("small","",foot.name));
        const chosenSymbols=[];
        foot.pattern.forEach(()=>{
          chosenSymbols.push(state.verseChoices[cursor] || "؟");
          cursor++;
        });
        footCard.append(createProsodySymbolRow(chosenSymbols,"prosody-game-verse-cells"));
        feet.append(footCard);
      });
      half.append(feet); gridCard.append(half);
    });
    const progress=make("div","prosody-game-progress");
    progress.append(make("span","","موضعك في الشاهد"),make("strong","",state.verseCursor.toLocaleString("ar")+" / "+total.toLocaleString("ar")));
    gridCard.append(progress); host.append(gridCard);
    const keys=make("div","prosody-game-symbol-keys");
    const moving=make("button","prosody-game-key"); moving.type="button"; moving.dataset.verseSymbol="/"; moving.disabled=state.verseCursor>=total;
    moving.append(createProsodySymbolRow(["/"]),make("span","prosody-game-key-label","متحرك"));
    const still=make("button","prosody-game-key"); still.type="button"; still.dataset.verseSymbol="0"; still.disabled=state.verseCursor>=total;
    still.append(createProsodySymbolRow(["0"]),make("span","prosody-game-key-label","ساكن"));
    keys.append(moving,still); host.append(keys);
    const feedback=make("p","prosody-game-feedback"+(state.verseErrors?" has-mistake":""),state.verseFeedback||"ابدأ من أول موضع. لا ينتقل المؤشر إلى الرمز التالي حتى تصيب الاختيار.");
    feedback.setAttribute("aria-live","polite"); host.append(feedback);
    const model=make("details","prosody-game-model"); model.open=state.verseCursor===total;
    model.append(make("summary","","عرض التقطيع النموذجي الكامل"));
    verse.hemistichs.forEach(line=>{
      const row=make("div","prosody-game-model-half"); row.append(make("strong","",line.label+" · "+line.text));
      const feet=make("div","prosody-game-feet-grid");
      line.feet.forEach(foot=>{
        const card=make("div","prosody-game-verse-foot");
        card.append(make("small","",foot.name),renderPartPattern(foot.pattern,"prosody-game-verse-cells")); feet.append(card);
      });
      row.append(feet); model.append(row);
    });
    host.append(model);
    const actions=make("div","prosody-game-actions");
    const reset=make("button","prosody-quiz-action is-secondary","إعادة الشاهد"); reset.type="button"; reset.dataset.verseReset="true";
    const next=make("button","prosody-quiz-action is-primary","التالي"); next.type="button"; next.dataset.verseNext="true";
    actions.append(reset,next); host.append(actions);
    if(state.verseCursor===total){
      const done=make("section","prosody-game-result");
      done.append(make("strong","","اكتمل ترتيب الشاهد"),make("p","","طابقت جميع الرموز وعددها "+total.toLocaleString("ar")+" ترتيب القالب العروضي. أُضيفت نقاط التمرين.")); host.append(done);
    }
  }
  function renderClassification() {
    const host=n["quiz-special-content"]; host.replaceChildren();
    const total=PROSODY_GAME_COMPONENTS.length;
    const done=state.classificationDoneIds.size;
    const title=make("div","prosody-game-title");
    title.append(make("span","prosody-game-kicker","مختبر التصنيف"),make("h3","","إلى أي بنية تنتمي هذه الوحدة؟"),
      make("p","","اختر بطاقة، ثم صنّفها في السبب أو الوتد أو الفاصلة. لا يكفي شكل الرمز وحده؛ انظر إلى ترتيب المتحركات والسواكن."));
    host.append(title);
    const diagram=make("section","prosody-game-diagram");
    const progress=make("div","prosody-game-progress");
    progress.append(make("span","","الوحدات المصنفة"),make("strong","",done.toLocaleString("ar")+" / "+total.toLocaleString("ar")));
    diagram.append(progress);
    const bank=make("div","prosody-game-pieces");
    for(const item of PROSODY_GAME_COMPONENTS){
      const completed=state.classificationDoneIds.has(item.id);
      const selected=state.classificationSelectedId===item.id;
      const button=make("button","prosody-game-piece prosody-classify-unit"+(selected?" is-selected":"")+(completed?" is-complete":""));
      button.type="button";button.dataset.classifyUnit=item.id;button.disabled=completed;
      button.append(make("strong","",item.title),renderPartPattern(item.pattern),make("small","",completed?"تم التصنيف":item.description));
      bank.append(button);
    }
    diagram.append(bank);host.append(diagram);
    const bins=make("section","prosody-game-class-bins");
    bins.append(make("div","prosody-game-section-heading","اختر الفئة الصحيحة"));
    const familyNotes={"سبب":"متحركان أو متحرك فساكن","وتد":"ثلاثة أحرف ببنية الوتد","فاصلة":"تتابع من المتحركات يعقبه ساكن"};
    for(const family of ["سبب","وتد","فاصلة"]){
      const button=make("button","prosody-game-class-bin"+(state.classificationSelectedId?"":" is-waiting"));
      button.type="button";button.dataset.classifyFamily=family;button.disabled=!state.classificationSelectedId;
      button.append(make("strong","",family),make("small","",familyNotes[family]));
      bins.append(button);
    }
    host.append(bins);
    if(state.gameFeedback) host.append(make("p","prosody-game-feedback"+(state.gameFeedbackTone==="warning"?" has-mistake":""),state.gameFeedback));
    if(done===total){
      const result=make("section","prosody-game-result");
      result.append(make("strong","","أتممت تصنيف الوحدات الست"),make("p","","أصبحت تميز بين السبب والوتد والفاصلة من بنيتها الصوتية. يمكنك إعادة المختبر لتثبيت الفروق."));
      host.append(result);
    }
  }

  function renderMatching() {
    const host=n["quiz-special-content"]; host.replaceChildren();
    const challenges=PROSODY_GAME_BUILD_CHALLENGES;
    const done=state.matchDoneIds.size;
    const title=make("div","prosody-game-title");
    title.append(make("span","prosody-game-kicker","مختبر المطابقة"),make("h3","","أوصل التفعيلة بإيقاعها"),
      make("p","","اختر اسم التفعيلة من بنك الأسماء، ثم اضغط صف الرموز الذي يطابقها. لكل اسم صف واحد."));
    host.append(title);
    const progress=make("div","prosody-game-progress");
    progress.append(make("span","","التفعيلات المتطابقة"),make("strong","",done.toLocaleString("ar")+" / "+challenges.length.toLocaleString("ar")));
    host.append(progress);
    const board=make("section","prosody-game-match-board");
    const patterns=make("div","prosody-game-match-patterns");
    // Deliberately reverse the pattern bank so matching cannot be solved by
    // pairing the same row position in the two columns.
    for(const item of [...challenges].reverse()){
      const matched=state.matchDoneIds.has(item.id);
      const button=make("button","prosody-game-match-pattern"+(matched?" is-matched":""));
      button.type="button";button.dataset.matchPattern=item.id;button.disabled=matched;
      button.append(renderPartPattern(item.pattern),make("small","",matched?item.foot:"اضغط بعد اختيار الاسم"));
      patterns.append(button);
    }
    const names=make("div","prosody-game-match-names");
    for(const item of challenges){
      const matched=state.matchDoneIds.has(item.id);
      const selected=state.matchSelectedFootId===item.id;
      const button=make("button","prosody-game-match-name"+(selected?" is-selected":"")+(matched?" is-matched":""));
      button.type="button";button.dataset.matchFoot=item.id;button.disabled=matched;
      button.textContent=item.foot;
      names.append(button);
    }
    board.append(make("div","prosody-game-section-heading","أنماط الإيقاع"),patterns,
      make("div","prosody-game-section-heading","أسماء التفعيلات"),names);
    host.append(board);
    if(state.gameFeedback) host.append(make("p","prosody-game-feedback"+(state.gameFeedbackTone==="warning"?" has-mistake":""),state.gameFeedback));
    if(done===challenges.length){
      const result=make("section","prosody-game-result");
      result.append(make("strong","","اكتملت المطابقة"),make("p","","تعرفت على التفعيلات الست من ترتيب حركاتها وسكناتها."));
      host.append(result);
    }
  }

  function renderJigsaw() {
    const host=n["quiz-special-content"];
    if(host.querySelector("#prosody-jigsaw")) return;
    host.replaceChildren();
    const title=make("div","prosody-game-title");
    title.append(make("span","prosody-game-kicker","أحجية البحور"),make("h3","","أعد بناء صورة البحر"),
      make("p","","رتّب تفعيلات الصدر والعجز، واستبدل القطع المبعثرة. تعمل كل لوحة مستقلة، ويُحفظ تقدمها على هذا الجهاز."));
    const root=make("section","jigsaw-museum");root.id="prosody-jigsaw";
    const stats=make("div","jigsaw-museum-stats");
    const score=make("div","jigsaw-museum-stat");score.append(make("small","","رصيدك"),make("strong","","0"));score.querySelector("strong").id="jigsaw-score";
    const rank=make("div","jigsaw-museum-stat");rank.append(make("small","","رتبتك"),make("strong","","طالب مجتهد"));rank.querySelector("strong").id="jigsaw-rank";
    const completed=make("div","jigsaw-museum-stat");completed.append(make("small","","الألواح المكتملة"),make("strong","","0 / 16"));completed.querySelector("strong").id="jigsaw-completed";
    stats.append(score,rank,completed);root.append(stats);
    const progress=make("div","jigsaw-museum-progress");
    const track=make("div","jigsaw-progress-track");const fill=make("div","jigsaw-progress-fill");fill.id="jigsaw-progress-fill";track.append(fill);
    const progressText=make("p","","أكملت 0 من 16 لوحة");progressText.id="jigsaw-progress-text";
    progress.append(track,progressText);root.append(progress);
    const note=make("p","jigsaw-rank-note","");note.id="jigsaw-rank-note";root.append(note);
    const toggle=make("button","jigsaw-toggle-levels","استعراض البحور الستة عشر");toggle.type="button";toggle.id="jigsaw-toggle-levels";root.append(toggle);
    const levels=make("div","jigsaw-levels");levels.id="jigsaw-levels";root.append(levels);
    host.append(title,root);
    if(!mountProsodyJigsaw(root)){
      const warning=make("p","prosody-game-feedback has-mistake","تعذر تهيئة الأحجية. لم تتأثر بقية أنماط اللعبة.");
      host.append(warning);
    }
  }

  function renderMatrix(){
    const host=n["quiz-special-content"];
    if(host.querySelector("#prosody-matrix-game")) return;
    host.replaceChildren();
    const root=make("section","matrix-game-shell");root.id="prosody-matrix-game";
    host.append(root);
    if(!mountProsodyMatrix(root)) host.append(make("p","prosody-game-feedback has-mistake","تعذر تهيئة اللعبة؛ لم تتأثر بقية الأنماط."));
  }

  function renderGlossary(){
    const host=n["quiz-special-content"];
    host.replaceChildren();
    const shell=make("div","prosody-glossary-shell");
    const intro=make("div","prosody-game-title");
    intro.append(
      make("span","prosody-game-kicker","معجم داخل مسار اللعب"),
      make("h3","","المعجم التطبيقي للعروض"),
      make("p","","تصفّح المفاهيم، وافحص بناء التفعيلات، ثم اختبر فهمك بسؤال قصير لكل مدخل.")
    );
    shell.append(intro);

    const toolbar=make("div","prosody-glossary-toolbar");
    const search=make("input","prosody-glossary-search");
    search.type="search";
    search.placeholder="ابحث عن مصطلح أو تفعيلة أو بحر...";
    search.setAttribute("aria-label","البحث في المعجم العروضي");
    search.dataset.glossarySearch="true";
    search.value=state.glossarySearch;
    toolbar.append(search);
    const filters=make("div","prosody-glossary-filters");
    const filterOptions=[
      ["all","الكل"],["term","المصطلحات"],["foot","التفعيلات"],["meter","البحور"]
    ];
    for(const [value,label] of filterOptions){
      const button=make("button","prosody-glossary-filter"+(state.glossaryFilter===value?" is-active":""),label);
      button.type="button";
      button.dataset.glossaryFilter=value;
      button.setAttribute("aria-pressed",String(state.glossaryFilter===value));
      filters.append(button);
    }
    toolbar.append(filters);
    shell.append(toolbar);

    const normalizedSearch=state.glossarySearch.trim().toLocaleLowerCase("ar");
    const visibleItems=PROSODY_GLOSSARY_ITEMS.filter(item=>{
      const matchesFilter=state.glossaryFilter==="all"||item.kind===state.glossaryFilter;
      const searchable=[item.title,item.definition,item.related,item.patternText||"",...(item.feet||[]).map(foot=>foot.name)].join(" ").toLocaleLowerCase("ar");
      return matchesFilter&&(!normalizedSearch||searchable.includes(normalizedSearch));
    });
    if(!visibleItems.some(item=>item.id===state.glossarySelectedId)){
      state.glossarySelectedId=visibleItems[0]?.id||null;
    }
    const layout=make("div","prosody-glossary-layout");
    const list=make("div","prosody-glossary-list");
    list.setAttribute("aria-label","مداخل المعجم");
    if(!visibleItems.length){
      list.append(make("p","prosody-glossary-empty","لا توجد نتائج مطابقة. جرّب كلمة أخرى."));
    }
    for(const item of visibleItems){
      const button=make("button","prosody-glossary-item"+(item.id===state.glossarySelectedId?" is-active":""));
      button.type="button";
      button.dataset.glossaryItem=item.id;
      button.setAttribute("aria-pressed",String(item.id===state.glossarySelectedId));
      button.append(
        make("strong","",item.title),
        make("small","",item.category+" · "+(item.kind==="meter"?(item.patternText||"ترتيب التفعيلات"):item.related))
      );
      list.append(button);
    }
    layout.append(list);

    const detail=make("section","prosody-glossary-detail");
    const item=getProsodyGlossaryItem(state.glossarySelectedId);
    if(!item||!visibleItems.some(value=>value.id===item.id)){
      detail.append(make("p","prosody-glossary-empty","اختر مدخلًا من القائمة لعرض شرحه."));
    }else{
      detail.append(
        make("span","prosody-glossary-category",item.category),
        make("h4","",item.title),
        make("p","prosody-glossary-definition",item.definition)
      );
      if(item.kind==="meter"){
        detail.append(make("strong","prosody-glossary-section-label","ترتيب التفعيلات في الصورة الأساس"));
        const feet=make("div","prosody-glossary-meter-feet");
        for(const foot of item.feet){
          const row=make("div","prosody-glossary-meter-foot");
          row.append(make("span","prosody-glossary-foot-name",foot.name));
          if(foot.pattern?.length) row.append(createProsodySymbolRow(foot.pattern,"prosody-glossary-foot-pattern"));
          feet.append(row);
        }
        detail.append(feet);
        detail.append(make("p","prosody-glossary-caution","هذا ترتيب تعليمي للصورة الأساس؛ أما الحكم على البيت فيراعي صور البحر والزحافات والعلل والعَروض والضرب."));
      }else if(item.pattern?.length){
        detail.append(make("strong","prosody-glossary-section-label","النمط الصوتي"));
        detail.append(createProsodySymbolRow(item.pattern,"prosody-glossary-foot-pattern"));
        detail.append(make("p","prosody-glossary-notation","/ متحرك · 0 ساكن"));
      }
      if(item.related) detail.append(make("p","prosody-glossary-related","مرتبط بـ: "+item.related));

      const challenge=make("section","prosody-glossary-challenge");
      challenge.append(
        make("strong","prosody-glossary-section-label","اختبر فهمك"),
        make("p","",item.quiz.prompt)
      );
      const previous=state.glossaryResults.get(item.id);
      const choices=make("div","prosody-glossary-choices");
      for(const choice of item.quiz.choices){
        let cls="prosody-glossary-answer";
        if(previous&&choice.id===item.quiz.answerId) cls+=" is-correct";
        else if(previous&&choice.id===previous.chosen&&!previous.correct) cls+=" is-wrong";
        const button=make("button",cls,choice.label);
        button.type="button";
        button.dataset.glossaryAnswer=choice.id;
        button.disabled=Boolean(previous);
        choices.append(button);
      }
      challenge.append(choices);
      if(previous){
        const correctChoice=item.quiz.choices.find(choice=>choice.id===item.quiz.answerId);
        const feedback=make("p","prosody-glossary-feedback"+(previous.correct?" is-correct":" is-wrong"),
          previous.correct?"إجابة صحيحة؛ أُضيفت ١٠ نقاط.":"ليست الإجابة الصحيحة. الصواب: "+(correctChoice?.label||item.title)+".");
        challenge.append(feedback);
      }
      detail.append(challenge);
    }
    layout.append(detail);
    shell.append(layout);

    const attribution=make("p","prosody-glossary-attribution","صيغت شروح أنوار بأسلوب تعليمي مستقل، واستُعين بالمعجم وفهرس البحور للمراجعة العامة. قواعد المحرك مستقلة ومرجعها سجل أنوار العلمي.");
    for(const source of PROSODY_GLOSSARY_SOURCES){
      const link=document.createElement("a");
      link.href=source.url;link.target="_blank";link.rel="noopener noreferrer";
      link.textContent=source.title;
      attribution.append(document.createTextNode(" · "),link);
    }
    shell.append(attribution);
    host.append(shell);
  }

  function beginMeterIdentifyQuestion(){
    if(state.meterChallengeIndex+1>=state.meterChallengeDeck.length){
      state.meterChallengeDeck=createProsodyMeterChallengeDeck(Math.random,state.meterChallengeId);
      state.meterChallengeIndex=-1;
    }
    state.meterChallengeIndex++;
    state.meterChallengeId=state.meterChallengeDeck[state.meterChallengeIndex];
    state.meterFootBank=createProsodyMeterFootBank();
    state.meterSelectedKey=null;
    state.meterPickedFeet=[];
    state.meterFeedback="";
    state.meterFeedbackTone="neutral";
  }

  function renderMeterIdentify(){
    const host=n["quiz-special-content"];
    host.replaceChildren();
    if(!state.meterChallengeId) beginMeterIdentifyQuestion();
    const challenge=getProsodyMeterIdentifyChallenge(state.meterChallengeId);
    const shell=make("div","meter-identify-shell");
    const header=make("div","meter-identify-head");
    const prompt=make("div","meter-identify-prompt");
    prompt.append(
      make("span","meter-identify-kicker","تحدي استنتاج البحر"),
      make("h3","","اختر البحر الذي يوافق هذا التقطيع")
    );
    const progress=make("span","meter-identify-progress",
      (state.meterChallengeIndex+1).toLocaleString("ar")+" / "+PROSODY_METER_IDENTIFY_CHALLENGES.length.toLocaleString("ar")
    );
    header.append(prompt,progress);
    shell.append(header);

    const body=make("div","meter-identify-layout");
    const meterPanel=make("section","meter-identify-meters-panel");
    meterPanel.append(make("h4","","اختر اسم البحر"));
    const meters=make("div","meter-identify-meters");
    for(const meter of PROSODY_METER_IDENTIFY_METERS){
      const button=make("button","meter-identify-meter"+(state.meterSelectedKey===meter.key?" is-selected":"")+
        (state.meterFeedbackTone==="correct"&&state.meterSelectedKey===meter.key?" is-correct":""));
      button.type="button";
      button.dataset.meterChoice=meter.key;
      button.textContent=meter.name;
      button.setAttribute("aria-pressed",String(state.meterSelectedKey===meter.key));
      button.disabled=state.meterFeedbackTone==="correct";
      meters.append(button);
    }
    meterPanel.append(meters);
    body.append(meterPanel);

    const work=make("div","meter-identify-work");
    const question=make("section","meter-identify-question");
    question.append(make("span","meter-identify-label","التقطيع المعروض"));
    const pattern=createProsodySymbolRow(challenge.pattern,"meter-identify-pattern",{ariaLabel:"تقطيع متصل دون تقسيم التفعيلات"});
    pattern.setAttribute("dir","rtl");
    pattern.style.setProperty("--meter-pattern-symbol-count",String(challenge.pattern.length));
    question.append(pattern);
    question.append(make("p","meter-identify-help","استخرج البحر من تسلسل الحركات والسكنات، ثم اختر تفعيلاته بالترتيب."));
    work.append(question);

    const bankPanel=make("section","meter-identify-bank-panel");
    bankPanel.append(make("h4","","بنك التفعيلات"));
    bankPanel.append(make("p","meter-identify-bank-hint","اختر التفعيلات من الأسماء أدناه؛ لا تظهر رموزها هنا."));
    const bank=make("div","meter-identify-bank");
    for(const foot of state.meterFootBank){
      const button=make("button","meter-identify-foot",foot.name);
      button.type="button";
      button.dataset.meterFoot=foot.key;
      button.disabled=state.meterFeedbackTone==="correct";
      bank.append(button);
    }
    bankPanel.append(bank);
    work.append(bankPanel);

    const composer=make("section","meter-identify-composer-panel");
    const composerHead=make("div","meter-identify-composer-head");
    composerHead.append(make("h4","","رتّب التفعيلات"));
    const selectedMeter=PROSODY_METER_IDENTIFY_METERS.find(item=>item.key===state.meterSelectedKey);
    composerHead.append(make("span","meter-identify-selected-name",
      selectedMeter?"البحر المختار: "+selectedMeter.name:"لم تختر البحر بعد"
    ));
    composer.append(composerHead);
    const composerRow=make("div","meter-identify-composer");
    if(!state.meterPickedFeet.length){
      composerRow.append(make("span","meter-identify-empty","انقر على التفعيلات لتكوين الوزن"));
    }else{
      state.meterPickedFeet.forEach((key,index)=>{
        const foot=PROSODY_METER_IDENTIFY_FOOT_BANK.find(item=>item.key===key);
        const chip=make("button","meter-identify-chip",foot?.name||key);
        chip.type="button";
        chip.dataset.meterRemove=String(index);
        chip.title="إزالة هذه التفعيلة";
        chip.disabled=state.meterFeedbackTone==="correct";
        composerRow.append(chip);
      });
    }
    composer.append(composerRow);

    const actions=make("div","meter-identify-actions");
    const clear=make("button","meter-identify-secondary","مسح التفعيلات");
    clear.type="button";clear.dataset.meterClear="true";
    clear.disabled=!state.meterPickedFeet.length||state.meterFeedbackTone==="correct";
    const check=make("button","meter-identify-check","تحقق من الإجابة");
    check.type="button";check.dataset.meterCheck="true";
    check.disabled=state.meterFeedbackTone==="correct";
    actions.append(clear,check);
    if(state.meterFeedbackTone==="correct"){
      const next=make("button","meter-identify-next","السؤال التالي");
      next.type="button";next.dataset.meterNext="true";
      actions.append(next);
    }
    composer.append(actions);
    if(state.meterFeedback){
      const feedback=make("p","meter-identify-feedback is-"+state.meterFeedbackTone,state.meterFeedback);
      feedback.setAttribute("role","status");
      composer.append(feedback);
    }
    work.append(composer);
    body.append(work);
    shell.append(body);
    host.append(shell);
  }

  function renderProsodyClock(){
    if(!clockHome) return;
    let root=clockHome.querySelector("#prosody-clock-game");
    if(root?.dataset.mounted==="true") return;
    if(!root){
      root=make("section","prosody-clock-root");
      root.id="prosody-clock-game";
      clockHome.append(root);
    }
    clockUnmount=mountProsodyClock(root);
    if(!clockUnmount){
      root.replaceChildren(make("p","prosody-game-feedback has-mistake","تعذر تشغيل الساعة العروضية؛ لم تتأثر بقية الألعاب."));
    }
  }

  function renderMeterChanges(){
    const host=n["quiz-special-content"];
    if(host.querySelector("#prosody-meter-changes-game")) return;
    host.replaceChildren();
    const root=make("section","meter-change-game-shell");
    root.id="prosody-meter-changes-game";
    host.append(root);
    if(!mountProsodyMeterChanges(root)){
      host.append(make("p","prosody-game-feedback has-mistake","تعذر تهيئة لعبة تغييرات البحور؛ لم تتأثر بقية الأنماط."));
    }
  }

  function renderSpecial(){
    const kind=getProsodyGameMode(state.mode).kind;
    const existingChanges=n["quiz-special-content"].querySelector("#prosody-meter-changes-game");
    if(kind!=="meter-changes"&&existingChanges) unmountProsodyMeterChanges(existingChanges);
    const active=["classify","match","composition","verse-grid","jigsaw","matrix","glossary","meter-identify","meter-changes","clock"].includes(kind);
    n["quiz-standard"].hidden=active;
    n["quiz-special"].hidden=!active;
    if(!active) return;
    if(kind==="classify") renderClassification();
    else if(kind==="match") renderMatching();
    else if(kind==="composition") renderComposition();
    else if(kind==="verse-grid") renderVerseGrid();
    else if(kind==="jigsaw") renderJigsaw();
    else if(kind==="matrix") renderMatrix();
    else if(kind==="glossary") renderGlossary();
    else if(kind==="meter-identify") renderMeterIdentify();
    else if(kind==="meter-changes") renderMeterChanges();
    else if(kind==="clock") renderProsodyClock();
  }

  function renderStages() {
    const mode=getProsodyGameMode(state.mode);
    const bank=questionBank();
    const allowed=mode.kind==="timed-choice" ? visible() : bank.filter(item=>mode.questionIds.includes(item.id));
    n["quiz-stages"].replaceChildren();
    const all = make("button","prosody-quiz-stage" + (state.stage === 0 ? " is-active" : ""));
    all.type = "button"; all.dataset.stage = "0";
    all.append(make("small","","المسار الكامل · "+allowed.length.toLocaleString("ar")+" سؤالًا"),make("strong","","جميع المراحل المتاحة"));
    n["quiz-stages"].append(all);
    for (const stage of PROSODY_QUIZ_STAGES) {
      const items=allowed.filter(item=>item.stage===stage.id);
      if(!items.length) continue;
      const button = make("button","prosody-quiz-stage" + (state.stage === stage.id ? " is-active" : ""));
      button.type = "button"; button.dataset.stage = String(stage.id);
      const first=items[0].id,last=items[items.length-1].id;
      const stageSummary = mode.kind === "timed-choice"
        ? "جولة سريعة · ٦ أسئلة"
        : "الأسئلة "+first.toLocaleString("ar")+"–"+last.toLocaleString("ar");
      button.append(make("small","",stage.label),make("strong","",stage.title),
        make("span","",stageSummary));
      n["quiz-stages"].append(button);
    }
  }
  function renderNavigation() {
    const list = visible(), qNow = current(), pos = list.findIndex(item => item.id === qNow.id);
    n["quiz-prev"].disabled = pos <= 0; n["quiz-next"].disabled = pos < 0 || pos >= list.length - 1;
    n["quiz-indicator"].textContent = "السؤال " + (pos+1).toLocaleString("ar") + " من " + list.length.toLocaleString("ar");
    n["quiz-pills"].replaceChildren();
    for (const item of list) {
      const answer = state.answers.get(item.id);
      let cls = "prosody-quiz-pill";
      if (item.id === qNow.id) cls += " is-current";
      else if (answer) cls += answer.isCorrect ? " is-correct" : " is-wrong";
      const displayNumber = getProsodyGameMode(state.mode).kind === "timed-choice" ? list.indexOf(item) + 1 : item.id;
      const pill = make("button",cls,String(displayNumber).replace(/[0-9]/g,d=>"٠١٢٣٤٥٦٧٨٩"[Number(d)]));
      pill.type = "button"; pill.dataset.question = String(item.id);
      pill.setAttribute("aria-label","السؤال " + displayNumber);
      pill.setAttribute("aria-current",item.id === qNow.id ? "step" : "false");
      n["quiz-pills"].append(pill);
    }
  }
  function renderQuestion() {
    const item = current(), mode = getProsodyGameMode(state.mode);
    const stage = PROSODY_QUIZ_STAGES.find(value => value.id === item.stage) || {label:"التحدي العروضي",title:"الزحافات والعلل"};
    const answer = state.answers.get(item.id);
    const list=visible(),position=list.findIndex(value=>value.id===item.id)+1;
    n["quiz-stage-tag"].textContent = stage.label + " · " + (mode.kind==="true-false"?"العبارة ":"السؤال ")
      + position.toLocaleString("ar") + " من " + list.length.toLocaleString("ar");
    const isTimed = mode.kind === "timed-choice";
    n["quiz-timer"].hidden = !isTimed;
    if (isTimed) startThinkingTimer(item); else stopThinkingTimer();
    const roundComplete = isTimed && state.timedRoundIds.length > 0
      && state.timedRoundIds.every(id => state.answers.has(id));
    n["quiz-round-restart"].hidden = !roundComplete;
    n["quiz-stimulus"].textContent = mode.kind==="true-false" ? "حكم عروضي" : item.stimulus;
    n["quiz-prompt"].textContent = mode.kind==="true-false" ? item.statement : item.prompt;
    n["quiz-options"].replaceChildren();
    const candidates = mode.kind==="true-false"
      ? [{value:"true",label:"صحيح"},{value:"false",label:"خطأ"}]
      : item.options;
    for (const candidate of candidates) {
      let cls = "prosody-quiz-option";
      if (answer && candidate.value === answer.chosen) cls += answer.isCorrect ? " is-correct" : " is-wrong";
      else if (answer && !answer.isCorrect && candidate.value === item.correct) cls += " is-correct";
      const button = make("button",cls,candidate.label);
      button.type = "button"; button.dataset.value = candidate.value; button.disabled = Boolean(answer);
      n["quiz-options"].append(button);
    }
    const show = Boolean(answer) || state.explained.has(item.id);
    n["quiz-explanation"].hidden = !show;
    n["quiz-explanation"].classList.remove("is-correct","is-wrong","is-neutral");
    if (answer) {
      n["quiz-explanation"].classList.add(answer.isCorrect ? "is-correct" : "is-wrong");
      n["quiz-feedback-heading"].textContent = answer.timedOut ? "انتهى وقت التفكير" : answer.isCorrect ? "إجابة صحيحة · أُضيفت ١٠ نقاط" : "إجابة غير صحيحة · راجع التفسير";
    } else if (show) {
      n["quiz-explanation"].classList.add("is-neutral");
      n["quiz-feedback-heading"].textContent = "شرح النمط العروضي";
    }
    n["quiz-explanation-text"].textContent = item.explanation;
    n["quiz-rhythm"].dir="rtl";
    const hasRhythm = Array.isArray(item.rhythm) && item.rhythm.length > 0;
    n["quiz-rhythm-label"].hidden = !hasRhythm;
    n["quiz-rhythm"].hidden = !hasRhythm;
    n["quiz-rhythm"].replaceChildren();
    if (hasRhythm) n["quiz-rhythm"].append(createProsodySymbolRow(item.rhythm,"prosody-quiz-rhythm"));
  }
  function renderStats() {
    const mode=getProsodyGameMode(state.mode);
    const statsPanel=panel.querySelector(".prosody-quiz-stats");
    if(statsPanel) statsPanel.style.display=mode.kind==="clock"?"none":"";
    const answers=[...state.answers.values()];
    const correct=answers.filter(item=>item.isCorrect).length;
    let total=0,answered=0,accuracy=0;
    if(mode.kind==="glossary"){
      total=PROSODY_GLOSSARY_ITEMS.length;answered=state.glossaryResults.size;
      const correctGlossary=[...state.glossaryResults.values()].filter(result=>result.correct).length;
      accuracy=answered?Math.round(correctGlossary/answered*100):0;
    }
    else if(mode.kind==="timed-choice"){total=state.timedRoundIds.length;answered=state.timedRoundIds.filter(id=>state.answers.has(id)).length;accuracy=answered?Math.round(state.timedRoundIds.filter(id=>state.answers.get(id)?.isCorrect).length/answered*100):0;}
    else if(mode.kind==="meter-identify"){
      total=PROSODY_METER_IDENTIFY_CHALLENGES.length;
      answered=state.meterAttemptedIds.size;
      accuracy=answered?Math.round(state.meterCorrectIds.size/answered*100):0;
    }
    else if(mode.kind==="meter-changes"){
      const stats=getProsodyMeterChangesStats();
      total=stats.total;
      answered=stats.answered;
      accuracy=stats.accuracy;
      state.points=stats.points;
    }
    else if(mode.kind==="composition"){total=PROSODY_GAME_BUILD_CHALLENGES.length;answered=state.buildCompleted;}
    else if(mode.kind==="verse-grid"){total=versePattern(currentVerse()).length;answered=state.verseCursor;}
    else if(mode.kind==="classify"){total=PROSODY_GAME_COMPONENTS.length;answered=state.classificationDoneIds.size;}
    else if(mode.kind==="match"){total=PROSODY_GAME_BUILD_CHALLENGES.length;answered=state.matchDoneIds.size;}
    else if(mode.kind==="jigsaw"){
      total=16;
      try{
        const saved=JSON.parse(window.localStorage?.getItem("anwar-prosody-jigsaw-v2")||"null");
        answered=Array.isArray(saved?.completed)?saved.completed.length:0;
        state.points=Number.isFinite(saved?.score)?saved.score:0;
      }catch{answered=0;}
    }else{total=visible().length;answered=answers.length;}
    if(mode.kind!=="glossary"&&mode.kind!=="meter-identify"&&mode.kind!=="timed-choice"&&mode.kind!=="meter-changes") accuracy=total?Math.round(answered/total*100):0;
    if(mode.kind==="choice"||mode.kind==="true-false"||mode.kind==="timed-choice") accuracy=answers.length?Math.round(correct/answers.length*100):0;
    n["quiz-points"].textContent=state.points.toLocaleString("ar");
    n["quiz-accuracy"].textContent=accuracy.toLocaleString("ar")+"٪";
    n["quiz-answered"].textContent=answered.toLocaleString("ar")+" / "+total.toLocaleString("ar");
  }
  panel.addEventListener("anwar:prosody-meter-change-stats",()=>{
    if(state.mode==="meter-changes") renderStats();
  });
  function render() {
    panel.dataset.activeMode=state.mode;
    panel.classList.toggle("is-focused",state.focused);
    panel.hidden=!state.focused;
    document.body.classList.toggle("prosody-game-focus-open",state.focused);
    const activeGroup=PROSODY_GAME_GROUPS.find(group=>group.id===state.activeGameGroup);
    const activeMode=getProsodyGameMode(state.mode);
    if(n["quiz-title"]) n["quiz-title"].textContent=[activeGroup?.title,activeMode?.title].filter(Boolean).join(" · ")||"مساحة العمل المركزة";
    if(n["quiz-subtitle"]) n["quiz-subtitle"].textContent=activeMode?.subtitle||activeGroup?.subtitle||"نشاط عروضي مستقل.";
    renderModes(); renderActivities(); renderSpecial();
    const kind=getProsodyGameMode(state.mode).kind;
    if(kind==="choice"||kind==="true-false"||kind==="timed-choice"){renderStages();renderNavigation();renderQuestion();}
    renderStats();
  }
  function answer(value, timedOut = false) {
    const item = current();
    if (state.answers.has(item.id)) return;
    if (getProsodyGameMode(state.mode).kind === "timed-choice") stopThinkingTimer();
    const isCorrect = !timedOut && value === item.correct;
    state.answers.set(item.id,{chosen:value,isCorrect,timedOut}); state.explained.add(item.id);
    if (isCorrect) { state.points += 10; if (item.rhythm?.length) rhythm(item.rhythm); else beat("/"); }
    else if (!timedOut) beat("0");
    render();
  }

  function activateMode(modeId) {
    if (!PROSODY_GAME_MODES.some(mode => mode.id === modeId) || modeId === state.mode) return;
    stopThinkingTimer();
    state.mode = modeId;
    state.focused = true;
    state.activeGameGroup = PROSODY_GAME_GROUPS.find(group => group.modes.includes(state.mode))?.id || null;
    state.stage = 0; state.answers.clear(); state.explained.clear(); state.points = 0;
    state.timedRoundIds = [];
    state.timedRemainingByQuestion.clear();
    if (getProsodyGameMode(state.mode).kind === "timed-choice") {
      state.timedRoundIds = [...createProsodyChangeChallengeRound()];
    }
    state.buildIndex = 0; state.buildPicked = []; state.buildMistakes = 0; state.buildCompleted = 0; state.buildDoneIds.clear();
    state.gameFeedback = ""; state.gameFeedbackTone = "neutral";
    state.classificationSelectedId = null; state.classificationDoneIds.clear(); state.classificationMistakes = 0;
    state.matchSelectedFootId = null; state.matchDoneIds.clear(); state.matchMistakes = 0;
    state.verseChoices = []; state.verseCursor = 0; state.verseErrors = 0; state.verseFeedback = "";
    if (getProsodyGameMode(state.mode).kind === "meter-identify") {
      state.meterChallengeDeck = createProsodyMeterChallengeDeck(Math.random, state.meterChallengeId);
      state.meterChallengeIndex = -1;
      beginMeterIdentifyQuestion();
    }
    state.id = visible()[0]?.id ?? 1;
    render();
  }

  n["quiz-modes"].addEventListener("click", event => {
    const button = event.target.closest("button[data-game-group]");
    if (!button) return;
    const group = PROSODY_GAME_GROUPS.find(item => item.id === button.dataset.gameGroup);
    if (!group) return;
    const firstMode = group.modes.includes(state.mode) ? state.mode : group.modes[0];
    if (firstMode === state.mode) {
      state.activeGameGroup = group.id;
      state.focused = true;
      render();
      return;
    }
    activateMode(firstMode);
  });
  n["quiz-activities"].addEventListener("click", event => {
    const button = event.target.closest("button[data-mode]");
    if (button) activateMode(button.dataset.mode);
  });
  n["quiz-stages"].addEventListener("click",event => {
    const button = event.target.closest("button[data-stage]");
    if (!button) return;
    state.stage = Number(button.dataset.stage);
    if (!visible().some(item => item.id === state.id)) state.id = visible()[0].id;
    render();
  });
  n["quiz-pills"].addEventListener("click",event => {
    const button = event.target.closest("button[data-question]");
    if (button) { state.id = Number(button.dataset.question); render(); }
  });
  n["quiz-special-content"].addEventListener("input",event=>{
    const search=event.target.closest("input[data-glossary-search]");
    if(!search||state.mode!=="dictionary") return;
    const position=search.selectionStart;
    state.glossarySearch=search.value;
    renderGlossary();
    const restored=n["quiz-special-content"].querySelector("input[data-glossary-search]");
    restored?.focus();
    if(Number.isInteger(position)) restored?.setSelectionRange(position,position);
  });

  n["quiz-special-content"].addEventListener("click",event => {
    if(state.mode==="meter-identify"){
      const meterChoice=event.target.closest("button[data-meter-choice]");
      if(meterChoice&&state.meterFeedbackTone!=="correct"){
        state.meterSelectedKey=meterChoice.dataset.meterChoice;
        state.meterFeedback="";
        state.meterFeedbackTone="neutral";
        render();return;
      }
      const footChoice=event.target.closest("button[data-meter-foot]");
      if(footChoice&&state.meterFeedbackTone!=="correct"){
        state.meterPickedFeet.push(footChoice.dataset.meterFoot);
        state.meterFeedback="";
        state.meterFeedbackTone="neutral";
        render();return;
      }
      const removeFoot=event.target.closest("button[data-meter-remove]");
      if(removeFoot&&state.meterFeedbackTone!=="correct"){
        state.meterPickedFeet.splice(Number(removeFoot.dataset.meterRemove),1);
        state.meterFeedback="";
        state.meterFeedbackTone="neutral";
        render();return;
      }
      if(event.target.closest("button[data-meter-clear]")&&state.meterFeedbackTone!=="correct"){
        state.meterPickedFeet=[];
        state.meterFeedback="";
        state.meterFeedbackTone="neutral";
        render();return;
      }
      if(event.target.closest("button[data-meter-check]")){
        const challenge=getProsodyMeterIdentifyChallenge(state.meterChallengeId);
        if(!state.meterSelectedKey||!state.meterPickedFeet.length){
          state.meterFeedback="اختر البحر ثم أضف تفعيلاته بالترتيب قبل التحقق.";
          state.meterFeedbackTone="warning";
          render();return;
        }
        const correctMeter=state.meterSelectedKey===challenge.meterKey;
        const expected=challenge.feet.map(foot=>foot.key);
        const correctFeet=expected.length===state.meterPickedFeet.length
          && expected.every((key,index)=>key===state.meterPickedFeet[index]);
        state.meterAttemptedIds.add(challenge.id);
        if(correctMeter&&correctFeet){
          state.meterCorrectIds.add(challenge.id);
          state.points+=10;
          const feetText=challenge.feet.map(foot=>foot.name).join("  ·  ");
          state.meterFeedback="إجابة صحيحة! البحر: "+challenge.meterName+
            (challenge.form&&challenge.form!=="تام"&&challenge.form!=="أساس"?" — "+challenge.form:"")+
            ". التفعيلات: "+feetText+".";
          state.meterFeedbackTone="correct";
        }else{
          state.meterFeedback="ليست الإجابة المطابقة بعد. راجع البحر وترتيب التفعيلات وحاول مرة أخرى.";
          state.meterFeedbackTone="wrong";
        }
        render();return;
      }
      if(event.target.closest("button[data-meter-next]")){
        beginMeterIdentifyQuestion();
        render();return;
      }
      return;
    }
    const glossaryFilter=event.target.closest("button[data-glossary-filter]");
    if(glossaryFilter&&state.mode==="dictionary"){
      state.glossaryFilter=glossaryFilter.dataset.glossaryFilter;
      const next=PROSODY_GLOSSARY_ITEMS.find(item=>
        (state.glossaryFilter==="all"||item.kind===state.glossaryFilter)
        && [item.title,item.definition,item.related,item.patternText||"",...(item.feet||[]).map(foot=>foot.name)].join(" ").toLocaleLowerCase("ar").includes(state.glossarySearch.trim().toLocaleLowerCase("ar"))
      );
      state.glossarySelectedId=next?.id||null;
      render();return;
    }
    const glossaryItem=event.target.closest("button[data-glossary-item]");
    if(glossaryItem&&state.mode==="dictionary"){
      state.glossarySelectedId=glossaryItem.dataset.glossaryItem;
      render();return;
    }
    const glossaryAnswer=event.target.closest("button[data-glossary-answer]");
    if(glossaryAnswer&&state.mode==="dictionary"){
      const item=getProsodyGlossaryItem(state.glossarySelectedId);
      if(!item||state.glossaryResults.has(item.id)) return;
      const chosen=glossaryAnswer.dataset.glossaryAnswer;
      const correct=chosen===item.quiz.answerId;
      state.glossaryResults.set(item.id,{chosen,correct});
      if(correct) state.points+=10;
      render();return;
    }
    const classifyUnit=event.target.closest("button[data-classify-unit]");
    if(classifyUnit&&state.mode==="structure-classify"&&!classifyUnit.disabled){
      state.classificationSelectedId=classifyUnit.dataset.classifyUnit;
      state.gameFeedback="اختر الآن فئة هذه الوحدة: سبب أو وتد أو فاصلة.";
      state.gameFeedbackTone="neutral";render();return;
    }
    const classifyFamily=event.target.closest("button[data-classify-family]");
    if(classifyFamily&&state.mode==="structure-classify"&&state.classificationSelectedId){
      const unit=PROSODY_GAME_COMPONENTS.find(item=>item.id===state.classificationSelectedId);
      if(unit&&unit.family===classifyFamily.dataset.classifyFamily){
        state.classificationDoneIds.add(unit.id);state.classificationSelectedId=null;
        state.classificationMistakes=0;state.points+=10;
        state.gameFeedback=unit.title+": "+unit.description;
        state.gameFeedbackTone="neutral";
      }else{
        state.classificationMistakes++;state.gameFeedback="ليست هذه الفئة. أعد النظر في عدد المتحركات وموضع الساكن.";
        state.gameFeedbackTone="warning";
      }
      render();return;
    }
    const matchFoot=event.target.closest("button[data-match-foot]");
    if(matchFoot&&state.mode==="feet"&&!matchFoot.disabled){
      state.matchSelectedFootId=matchFoot.dataset.matchFoot;
      state.gameFeedback="تم اختيار الاسم. اضغط صف الرموز الذي يوافقه.";
      state.gameFeedbackTone="neutral";render();return;
    }
    const matchPattern=event.target.closest("button[data-match-pattern]");
    if(matchPattern&&state.mode==="feet"&&!matchPattern.disabled&&state.matchSelectedFootId){
      if(matchPattern.dataset.matchPattern===state.matchSelectedFootId){
        state.matchDoneIds.add(state.matchSelectedFootId);state.matchSelectedFootId=null;
        state.matchMistakes=0;state.points+=10;
        const item=PROSODY_GAME_BUILD_CHALLENGES.find(value=>value.id===matchPattern.dataset.matchPattern);
        state.gameFeedback="مطابقة صحيحة: "+item.foot+".";
        state.gameFeedbackTone="neutral";
      }else{
        state.matchMistakes++;state.gameFeedback="هذا النمط لا يوافق التفعيلة المختارة. قارن مواضع السواكن ثم حاول.";
        state.gameFeedbackTone="warning";
      }
      render();return;
    }
    const challengeButton=event.target.closest("button[data-build-challenge]");
    if(challengeButton&&state.mode==="composition"){
      state.buildIndex=Number(challengeButton.dataset.buildChallenge);state.buildPicked=[];state.buildMistakes=0;state.gameFeedback="";render();return;
    }
    const pieceButton=event.target.closest("button[data-build-piece]");
    if(pieceButton&&state.mode==="composition"&&!pieceButton.disabled){
      const challenge=PROSODY_GAME_BUILD_CHALLENGES[state.buildIndex];
      const expectedId=challenge.order[state.buildPicked.length];
      if(pieceButton.dataset.buildPiece===expectedId){
        state.buildPicked.push(expectedId);state.points+=3;
        state.gameFeedback=state.buildPicked.length===challenge.order.length?"اكتمل الترتيب؛ انظر إلى المخطط الهندسي والتقطيع الناتج.":"صحيح. اختر اللبنة التي تليها.";
        if(state.buildPicked.length===challenge.order.length){
          if(!state.buildDoneIds.has(challenge.id)){state.buildDoneIds.add(challenge.id);state.buildCompleted=state.buildDoneIds.size;}
          state.points+=5;
        }
      }else{state.buildMistakes++;state.gameFeedback="هذا الجزء لا يوافق موضعه الحالي. قارن بنيته بالفراغ التالي ثم أعد المحاولة.";}
      render();return;
    }
    if(event.target.closest("button[data-build-reset]")&&state.mode==="composition"){
      state.buildPicked=[];state.buildMistakes=0;state.gameFeedback="أُعيد مخطط هذه التفعيلة إلى البداية.";render();return;
    }
    if(event.target.closest("button[data-build-next]")&&state.mode==="composition"){
      if(state.buildPicked.length===PROSODY_GAME_BUILD_CHALLENGES[state.buildIndex].order.length&&state.buildIndex<PROSODY_GAME_BUILD_CHALLENGES.length-1){
        state.buildIndex++;state.buildPicked=[];state.buildMistakes=0;state.gameFeedback="ابدأ تركيب التفعيلة الجديدة.";render();
      }
      return;
    }
    const symbolButton=event.target.closest("button[data-verse-symbol]");
    if(symbolButton&&state.mode==="verse-grid"&&!symbolButton.disabled){
      const expected=versePattern(currentVerse())[state.verseCursor];
      const chosen=symbolButton.dataset.verseSymbol;
      if(chosen===expected){
        state.verseChoices[state.verseCursor]=chosen;state.verseCursor++;state.points+=1;
        state.verseFeedback=state.verseCursor===versePattern(currentVerse()).length?"أحسنت: اكتمل ترتيب الوزن في الشطرين.":"صحيح؛ انتقل إلى الموضع التالي.";
      }else{state.verseErrors++;state.verseFeedback="ليس هذا الرمز في هذا الموضع. بقي المؤشر هنا؛ اختر الرمز الآخر.";}
      render();return;
    }
    if(event.target.closest("button[data-verse-next]")&&state.mode==="verse-grid"){
      state.verseIndex=(state.verseIndex+1)%PROSODY_GAME_VERSES.length;
      state.verseChoices=[];state.verseCursor=0;state.verseErrors=0;
      state.verseFeedback="انتقلت إلى شاهد جديد من بحر "+currentVerse().meter+".";
      render();return;
    }
    if(event.target.closest("button[data-verse-reset]")&&state.mode==="verse-grid"){
      state.verseChoices=[];state.verseCursor=0;state.verseErrors=0;state.verseFeedback="بدأت جولة جديدة من أول رمز في هذا الشاهد.";render();
    }
  });

  n["quiz-options"].addEventListener("click",event => {
    const button = event.target.closest("button[data-value]");
    if (button && !button.disabled) answer(button.dataset.value);
  });
  n["quiz-prev"].addEventListener("click",() => {
    const list = visible(), index = list.findIndex(item => item.id === state.id);
    if (list[index - 1]) { state.id = list[index - 1].id; render(); }
  });
  n["quiz-next"].addEventListener("click",() => {
    const list = visible(), index = list.findIndex(item => item.id === state.id);
    if (list[index + 1]) { state.id = list[index + 1].id; render(); }
  });
  n["quiz-show-explanation"].addEventListener("click",() => {
    state.explained.add(state.id); if (current().rhythm?.length) rhythm(current().rhythm); render();
  });
  n["quiz-round-restart"].addEventListener("click",() => {
    if (getProsodyGameMode(state.mode).kind !== "timed-choice") return;
    beginTimedRound(state.timedRoundIds[0] ?? null);
    render();
  });
  n["quiz-replay"].addEventListener("click",() => rhythm(current().rhythm));
  n["quiz-sound"].addEventListener("click",() => {
    state.sound = !state.sound;
    n["quiz-sound"].textContent = state.sound ? "الصوت مفعّل" : "الصوت مكتوم";
    n["quiz-sound"].setAttribute("aria-pressed",String(state.sound));
  });
  n["quiz-home-button"].addEventListener("click",() => {
    stopThinkingTimer();
    state.focused=false;
    render();
    document.querySelector("#top")?.scrollIntoView({behavior:"smooth",block:"start"});
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&state.focused){
      stopThinkingTimer();
      state.focused=false;
      render();
    }
  });
  n["quiz-reset"].addEventListener("click",() => {
    if (!window.confirm("ستُمسح إجابات الجولة ونقاطها. هل تريد إعادة البدء؟")) return;
    stopThinkingTimer();
    state.timedRoundIds = []; state.timedRemainingByQuestion.clear();
    state.mode = "meter-identify"; state.activeGameGroup="meters"; state.stage = 0; state.id = 1; state.answers.clear(); state.explained.clear(); state.points = 0;
    state.glossaryFilter="all";state.glossarySearch="";state.glossarySelectedId="term-bayt";state.glossaryResults.clear();
    state.buildIndex = 0; state.buildPicked = []; state.buildMistakes = 0; state.buildCompleted = 0; state.buildDoneIds = new Set();
    state.gameFeedback = ""; state.gameFeedbackTone = "neutral";
    state.classificationSelectedId = null; state.classificationDoneIds = new Set(); state.classificationMistakes = 0;
    state.matchSelectedFootId = null; state.matchDoneIds = new Set(); state.matchMistakes = 0;
    state.verseChoices = []; state.verseCursor = 0; state.verseErrors = 0; state.verseFeedback = "";
    state.meterChallengeDeck=createProsodyMeterChallengeDeck(Math.random,state.meterChallengeId);state.meterChallengeIndex=-1;state.meterAttemptedIds=new Set();state.meterCorrectIds=new Set();beginMeterIdentifyQuestion();render();
  });
  renderProsodyClock();
  render();
}
if (typeof document !== "undefined") mountProsodyQuiz();

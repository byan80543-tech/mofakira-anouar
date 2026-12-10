import { PROSODY_GAME_MODES, PROSODY_GAME_SOURCES, getProsodyGameMode } from "./anwar-prosody-game-atlas.js";

export const PROSODY_QUIZ_STAGES = Object.freeze([
  { id: 1, label: "المرحلة ١ (١–٥)", title: "الحركة والسكون" },
  { id: 2, label: "المرحلة ٢ (٦–١٠)", title: "الأسباب العروضية" },
  { id: 3, label: "المرحلة ٣ (١١–١٥)", title: "الأوتاد والفواصل" },
  { id: 4, label: "المرحلة ٤ (١٦–٢٠)", title: "التفعيلات والأنماط" }
]);

const opt = (value, label) => ({ value, label });
const q = (id, stage, stimulus, prompt, options, correct, rhythm, explanation) =>
  Object.freeze({ id, stage, stimulus, prompt, options: Object.freeze(options), correct, rhythm: Object.freeze(rhythm), explanation });

export const PROSODY_QUIZ_QUESTIONS = Object.freeze([
  q(1,1,"كَـ","ما التصنيف العروضي للحرف المفتوح؟",[opt("/","متحرك ( / )"),opt("o","ساكن ( o )")],"/",["/"],"الحرف المفتوح متحرك؛ لذلك يرمز إليه بالشرطة المائلة (/)."),
  q(2,1,"مْ","ما التصنيف العروضي للحرف الذي عليه سكون؟",[opt("/","متحرك ( / )"),opt("o","ساكن ( o )")],"o",["o"],"الحرف الساكن يرمز إليه بالدائرة (o)."),
  q(3,1,"لَا","ما رمز ألف المد في المقطع (لَا)؟",[opt("/","متحرك ( / )"),opt("o","ساكن ( o )")],"o",["/","o"],"اللام مفتوحة ومتحركة (/)، وألف المد بعدها ساكنة في التقطيع (o)."),
  q(4,1,"قُـ","ما تصنيف الحرف المضموم؟",[opt("/","متحرك ( / )"),opt("o","ساكن ( o )")],"/",["/"],"الضمة حركة قصيرة؛ لذلك يكون الحرف المضموم متحركًا (/)."),
  q(5,1,"بِـ","ما تصنيف الحرف المكسور؟",[opt("/","متحرك ( / )"),opt("o","ساكن ( o )")],"/",["/"],"الكسرة حركة قصيرة؛ لذلك يكون الحرف المكسور متحركًا (/)."),
  q(6,2,"قَدْ","أي سبب تمثله البنية الصوتية لكلمة (قَدْ)؟",[opt("sabab_khafif","سبب خفيف ( / o )"),opt("sabab_thaqil","سبب ثقيل ( / / )")],"sabab_khafif",["/","o"],"القاف متحركة والدال ساكنة؛ فهذه بنية السبب الخفيف."),
  q(7,2,"لَكَ","أي سبب تمثله البنية الصوتية لكلمة (لَكَ)؟",[opt("sabab_khafif","سبب خفيف ( / o )"),opt("sabab_thaqil","سبب ثقيل ( / / )")],"sabab_thaqil",["/","/"],"اللام والكاف متحركتان متتابعتان؛ فهذه بنية السبب الثقيل."),
  q(8,2,"لَمْ","ما نوع السبب في كلمة (لَمْ)؟",[opt("sabab_khafif","سبب خفيف ( / o )"),opt("sabab_thaqil","سبب ثقيل ( / / )")],"sabab_khafif",["/","o"],"اللام متحركة والميم ساكنة؛ لذلك فهي سبب خفيف."),
  q(9,2,"بِكَ","ما نوع السبب في كلمة (بِكَ)؟",[opt("sabab_khafif","سبب خفيف ( / o )"),opt("sabab_thaqil","سبب ثقيل ( / / )")],"sabab_thaqil",["/","/"],"الباء مكسورة والكاف مفتوحة؛ والحرفان متحركان، فتتكون بنية السبب الثقيل."),
  q(10,2,"مُتَـ","ما نوع المقطع (مُتَـ) في بداية (مُتَفَاعِلُنْ)؟",[opt("sabab_khafif","سبب خفيف ( / o )"),opt("sabab_thaqil","سبب ثقيل ( / / )")],"sabab_thaqil",["/","/"],"الميم والتاء متحركان متتابعان؛ فيمثلان سببًا ثقيلًا."),
  q(11,3,"نَعَمْ","ما البنية العروضية لكلمة (نَعَمْ)؟",[opt("watad_majmu","وتد مجموع ( / / o )"),opt("watad_mafruq","وتد مفروق ( / o / )"),opt("fasila_sughra","فاصلة صغرى ( / / / o )")],"watad_majmu",["/","/","o"],"النون والعين متحركتان، والميم ساكنة؛ وهذا هو الوتد المجموع."),
  q(12,3,"قَامَ","ما البنية العروضية في (قَامَ)؟",[opt("watad_majmu","وتد مجموع ( / / o )"),opt("watad_mafruq","وتد مفروق ( / o / )"),opt("fasila_sughra","فاصلة صغرى ( / / / o )")],"watad_mafruq",["/","o","/"],"القاف متحركة، وألف المد ساكنة، والميم متحركة؛ وهذه بنية الوتد المفروق."),
  q(13,3,"جَبَلٌ","ما البنية عند نطق (جَبَلٌ) في الوصل مع إظهار التنوين؟",[opt("watad_majmu","وتد مجموع ( / / o )"),opt("watad_mafruq","وتد مفروق ( / o / )"),opt("fasila_sughra","فاصلة صغرى ( / / / o )")],"fasila_sughra",["/","/","/","o"],"عند الوصل ينطق التنوين نونًا ساكنة: جَ / بَ / لُ / نْ؛ فتتكون ثلاثة متحركات يليها ساكن، وهي الفاصلة الصغرى."),
  q(14,3,"فَعُو","ما المقطع الذي يفتتح تفعيلة (فَعُولُنْ)؟",[opt("watad_majmu","وتد مجموع ( / / o )"),opt("watad_mafruq","وتد مفروق ( / o / )"),opt("fasila_kubra","فاصلة كبرى ( / / / / o )")],"watad_majmu",["/","/","o"],"تتكون (فَعُو) من متحركين يتلوهما حرف مد ساكن؛ فهي وتد مجموع."),
  q(15,3,"كَتَبَهُمْ","أي مصطلح يوافق البنية الصوتية لكلمة (كَتَبَهُمْ)؟",[opt("watad_majmu","وتد مجموع ( / / o )"),opt("watad_mafruq","وتد مفروق ( / o / )"),opt("fasila_kubra","فاصلة كبرى ( / / / / o )")],"fasila_kubra",["/","/","/","/","o"],"الكاف والتاء والباء والهاء متحركة، ثم الميم ساكنة: كَ / تَ / بَ / هُ / مْ؛ وهذا يحقق أربعة متحركات يليها ساكن، أي الفاصلة الكبرى."),
  q(16,4,"فَعُولُنْ","ما البناء العروضي لتفعيلة (فَعُولُنْ)؟",[opt("faulun_pat","وتد مجموع + سبب خفيف ( / / o / o )"),opt("failatun_pat","سبب خفيف + وتد مجموع + سبب خفيف ( / o / / o / o )"),opt("mustafilun_pat","سببان خفيفان + وتد مجموع ( / o / o / / o )")],"faulun_pat",["/","/","o","/","o"],"تتكون (فَعُولُنْ) من وتد مجموع ( / / o ) يتبعه سبب خفيف ( / o )."),
  q(17,4,"فَاعِلَاتُنْ","ما البناء العروضي لتفعيلة (فَاعِلَاتُنْ)؟",[opt("faulun_pat","وتد مجموع + سبب خفيف ( / / o / o )"),opt("failatun_pat","سبب خفيف + وتد مجموع + سبب خفيف ( / o / / o / o )"),opt("mutafailun_pat","سبب ثقيل + سبب خفيف + وتد مجموع ( / / / o / / o )")],"failatun_pat",["/","o","/","/","o","/","o"],"تتكون (فَاعِلَاتُنْ) من سبب خفيف، ثم وتد مجموع، ثم سبب خفيف."),
  q(18,4,"مُسْتَفْعِلُنْ","ما البناء العروضي لتفعيلة (مُسْتَفْعِلُنْ)؟",[opt("mustafilun_pat","سببان خفيفان + وتد مجموع ( / o / o / / o )"),opt("mufaalatun_pat","وتد مجموع + سبب ثقيل + سبب خفيف ( / / o / / / o )"),opt("faulun_pat","وتد مجموع + سبب خفيف ( / / o / o )")],"mustafilun_pat",["/","o","/","o","/","/","o"],"تتكون (مُسْتَفْعِلُنْ) من سببين خفيفين يتبعهما وتد مجموع."),
  q(19,4,"مُتَفَاعِلُنْ","ما البناء العروضي لتفعيلة (مُتَفَاعِلُنْ)؟",[opt("mutafailun_pat","سبب ثقيل + سبب خفيف + وتد مجموع ( / / / o / / o )"),opt("mustafilun_pat","سببان خفيفان + وتد مجموع ( / o / o / / o )"),opt("failatun_pat","سبب خفيف + وتد مجموع + سبب خفيف ( / o / / o / o )")],"mutafailun_pat",["/","/","/","o","/","/","o"],"تتكون (مُتَفَاعِلُنْ) من سبب ثقيل، ثم سبب خفيف، ثم وتد مجموع."),
  q(20,4,"مُفَاعَلَتُنْ","ما البناء العروضي لتفعيلة (مُفَاعَلَتُنْ)؟",[opt("mufaalatun_pat","وتد مجموع + سبب ثقيل + سبب خفيف ( / / o / / / o )"),opt("mutafailun_pat","سبب ثقيل + سبب خفيف + وتد مجموع ( / / / o / / o )"),opt("failatun_pat","سبب خفيف + وتد مجموع + سبب خفيف ( / o / / o / o )")],"mufaalatun_pat",["/","/","o","/","/","/","o"],"تتكون (مُفَاعَلَتُنْ) من وتد مجموع، ثم سبب ثقيل، ثم سبب خفيف.")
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

function mountProsodyQuiz() {
  const panel = document.querySelector("#prosody-game");
  const toggle = document.querySelector("#prosody-game-toggle");
  if (!panel || !toggle || panel.dataset.mounted === "true") return;
  const ids = ["quiz-close","quiz-modes","quiz-library","quiz-stages","quiz-prev","quiz-next","quiz-indicator","quiz-pills","quiz-stage-tag","quiz-stimulus","quiz-prompt","quiz-options","quiz-explanation","quiz-feedback-heading","quiz-explanation-text","quiz-rhythm","quiz-show-explanation","quiz-replay","quiz-reset","quiz-sound","quiz-points","quiz-accuracy","quiz-answered"];
  const n = Object.fromEntries(ids.map(id => [id, panel.querySelector("#" + id)]));
  if (Object.values(n).some(node => !node)) return;
  panel.dataset.mounted = "true";

  const state = { mode: "foundation", stage: 0, id: 1, answers: new Map(), explained: new Set(), points: 0, sound: true };
  let audio = null;
  const current = () => PROSODY_QUIZ_QUESTIONS.find(item => item.id === state.id) || PROSODY_QUIZ_QUESTIONS[0];
  const visible = () => {
    const mode = getProsodyGameMode(state.mode);
    return PROSODY_QUIZ_QUESTIONS.filter(item => mode.questionIds.includes(item.id) && (state.stage === 0 || item.stage === state.stage));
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

  function renderStages() {
    n["quiz-stages"].replaceChildren();
    const all = make("button","prosody-quiz-stage" + (state.stage === 0 ? " is-active" : ""));
    all.type = "button"; all.dataset.stage = "0";
    all.append(make("small","","المسار الكامل · ٢٠ سؤالًا"),make("strong","","المراحل الأربع بالترتيب"));
    n["quiz-stages"].append(all);
    for (const stage of PROSODY_QUIZ_STAGES) {
      const button = make("button","prosody-quiz-stage" + (state.stage === stage.id ? " is-active" : ""));
      button.type = "button"; button.dataset.stage = String(stage.id);
      const first = (stage.id - 1) * 5 + 1;
      button.append(make("small","",stage.label),make("strong","",stage.title),make("span","","الأسئلة " + first + "–" + (first + 4)));
      n["quiz-stages"].append(button);
    }
  }
  function renderNavigation() {
    const list = visible(), qNow = current(), pos = list.findIndex(item => item.id === qNow.id);
    n["quiz-prev"].disabled = pos <= 0; n["quiz-next"].disabled = pos >= list.length - 1;
    n["quiz-indicator"].textContent = "السؤال " + qNow.id + " من ٢٠";
    n["quiz-pills"].replaceChildren();
    for (const item of list) {
      const answer = state.answers.get(item.id);
      let cls = "prosody-quiz-pill";
      if (item.id === qNow.id) cls += " is-current";
      else if (answer) cls += answer.isCorrect ? " is-correct" : " is-wrong";
      const pill = make("button",cls,String(item.id));
      pill.type = "button"; pill.dataset.question = String(item.id);
      pill.setAttribute("aria-label","السؤال " + item.id);
      pill.setAttribute("aria-current",item.id === qNow.id ? "step" : "false");
      n["quiz-pills"].append(pill);
    }
  }
  function renderQuestion() {
    const item = current(), stage = PROSODY_QUIZ_STAGES.find(value => value.id === item.stage);
    const answer = state.answers.get(item.id), mode = getProsodyGameMode(state.mode);
    n["quiz-stage-tag"].textContent = stage.label + " · السؤال " + item.id + " من ٢٠";
    n["quiz-stimulus"].textContent = item.stimulus;
    n["quiz-prompt"].textContent = mode.kind === "true-false"
      ? "الحكم: " + item.stimulus + " = " + item.options.find(option => option.value === item.correct).label + "؛ هل هذا صحيح؟"
      : item.prompt;
    n["quiz-options"].replaceChildren();
    const mode = getProsodyGameMode(state.mode);
    const candidates = mode.kind === "true-false"
      ? [{ value: "true", label: "صحيح" }, { value: "false", label: "خطأ" }]
      : item.options;
    for (const candidate of candidates) {
      let cls = "prosody-quiz-option";
      if (answer && candidate.value === answer.chosen) cls += answer.isCorrect ? " is-correct" : " is-wrong";
      else if (answer && !answer.isCorrect && candidate.value === (mode.kind === "true-false" ? "true" : item.correct)) cls += " is-correct";
      const button = make("button",cls,candidate.label);
      button.type = "button"; button.dataset.value = candidate.value; button.disabled = Boolean(answer);
      n["quiz-options"].append(button);
    }
    const show = Boolean(answer) || state.explained.has(item.id);
    n["quiz-explanation"].hidden = !show;
    n["quiz-explanation"].classList.remove("is-correct","is-wrong","is-neutral");
    if (answer) {
      n["quiz-explanation"].classList.add(answer.isCorrect ? "is-correct" : "is-wrong");
      n["quiz-feedback-heading"].textContent = answer.isCorrect ? "إجابة صحيحة · أُضيفت ١٠ نقاط" : "إجابة غير صحيحة · راجع التفسير";
    } else if (show) {
      n["quiz-explanation"].classList.add("is-neutral");
      n["quiz-feedback-heading"].textContent = "شرح النمط العروضي";
    }
    n["quiz-explanation-text"].textContent = item.explanation;
    n["quiz-rhythm"].replaceChildren();
    for (const symbol of item.rhythm) {
      const bead = make("span","prosody-quiz-bead " + (symbol === "/" ? "is-moving" : "is-still"),symbol);
      bead.setAttribute("aria-label",symbol === "/" ? "متحرك" : "ساكن");
      n["quiz-rhythm"].append(bead);
    }
  }
  function renderStats() {
    const answers = [...state.answers.values()], correct = answers.filter(item => item.isCorrect).length;
    const accuracy = answers.length ? Math.round(correct / answers.length * 100) : 0;
    n["quiz-points"].textContent = state.points.toLocaleString("ar");
    n["quiz-accuracy"].textContent = accuracy.toLocaleString("ar") + "٪";
    n["quiz-answered"].textContent = answers.length.toLocaleString("ar") + " / " + PROSODY_GAME_MODES.find(mode => mode.id === state.mode).questionIds.length.toLocaleString("ar");
  }
  function render() { renderModes(); renderStages(); renderNavigation(); renderQuestion(); renderStats(); }
  function open(opened) {
    panel.hidden = !opened; toggle.setAttribute("aria-expanded",String(opened));
    if (opened) { render(); panel.scrollIntoView({behavior:"smooth",block:"start"}); }
    else toggle.focus();
  }
  function answer(value) {
    const item = current();
    if (state.answers.has(item.id)) return;
    const isCorrect = getProsodyGameMode(state.mode).kind === "true-false" ? value === "true" : value === item.correct;
    state.answers.set(item.id,{chosen:value,isCorrect}); state.explained.add(item.id);
    if (isCorrect) { state.points += 10; rhythm(item.rhythm); } else beat("o");
    render();
  }

  toggle.addEventListener("click",() => open(panel.hidden));
  n["quiz-close"].addEventListener("click",() => open(false));
  n["quiz-modes"].addEventListener("click",event => {
    const button = event.target.closest("button[data-mode]");
    if (!button) return;
    state.mode = button.dataset.mode; state.stage = 0; state.answers.clear(); state.explained.clear(); state.points = 0;
    state.id = visible()[0]?.id ?? 1;
    render();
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
    state.explained.add(state.id); rhythm(current().rhythm); render();
  });
  n["quiz-replay"].addEventListener("click",() => rhythm(current().rhythm));
  n["quiz-sound"].addEventListener("click",() => {
    state.sound = !state.sound;
    n["quiz-sound"].textContent = state.sound ? "الصوت مفعّل" : "الصوت مكتوم";
    n["quiz-sound"].setAttribute("aria-pressed",String(state.sound));
  });
  n["quiz-reset"].addEventListener("click",() => {
    if (!window.confirm("ستُمسح إجابات الجولة ونقاطها. هل تريد إعادة البدء؟")) return;
    state.mode = "foundation"; state.stage = 0; state.id = 1; state.answers.clear(); state.explained.clear(); state.points = 0; render();
  });
  render();
}
if (typeof document !== "undefined") mountProsodyQuiz();

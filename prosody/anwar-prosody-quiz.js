import { PROSODY_GAME_MODES, PROSODY_GAME_SOURCES, PROSODY_GAME_COMPONENTS, PROSODY_GAME_BUILD_CHALLENGES, PROSODY_GAME_VERSES, getProsodyGameMode } from "./anwar-prosody-game-atlas.js";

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
  const ids = ["quiz-close","quiz-modes","quiz-library","quiz-standard","quiz-special","quiz-special-content","quiz-stages","quiz-prev","quiz-next","quiz-indicator","quiz-pills","quiz-stage-tag","quiz-stimulus","quiz-prompt","quiz-options","quiz-explanation","quiz-feedback-heading","quiz-explanation-text","quiz-rhythm","quiz-show-explanation","quiz-replay","quiz-reset","quiz-sound","quiz-points","quiz-accuracy","quiz-answered"];
  const n = Object.fromEntries(ids.map(id => [id, panel.querySelector("#" + id)]));
  if (Object.values(n).some(node => !node)) return;
  panel.dataset.mounted = "true";

  const state = { mode: "foundation", stage: 0, id: 1, answers: new Map(), explained: new Set(), points: 0, sound: true, buildIndex: 0, buildPicked: [], buildMistakes: 0, buildCompleted: 0, buildDoneIds: new Set(), gameFeedback: "", verseChoices: [], verseCursor: 0, verseErrors: 0, verseFeedback: "" };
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


  function renderModes() {
    n["quiz-modes"].replaceChildren();
    for (const mode of PROSODY_GAME_MODES) {
      const button=make("button","prosody-quiz-mode"+(state.mode===mode.id?" is-active":""));
      button.type="button"; button.dataset.mode=mode.id;
      button.setAttribute("aria-pressed",String(state.mode===mode.id));
      button.append(make("strong","",mode.title),make("small","",mode.subtitle));
      n["quiz-modes"].append(button);
    }
  }
  function renderLibrary() {
    const wasOpen=n["quiz-library"].open;
    const summary=make("summary","","مصادر العلم السبعة · حالة الدراسة");
    const list=make("div","prosody-game-source-list");
    for(const source of PROSODY_GAME_SOURCES){
      const item=make("article","prosody-game-source");
      item.append(make("strong","",source.title),make("span","prosody-game-source-status",source.status),make("p","",source.note));
      list.append(item);
    }
    n["quiz-library"].replaceChildren(summary,list); n["quiz-library"].open=wasOpen;
  }
  function renderPartPattern(pattern,className="prosody-game-symbols"){
    const row=make("div",className); row.dir="ltr";
    for(const symbol of pattern){
      const bead=make("span","prosody-game-symbol "+(symbol==="/"?"is-moving":"is-still"),symbol);
      bead.setAttribute("aria-label",symbol==="/"?"متحرك":"ساكن"); row.append(bead);
    }
    return row;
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
    const verse=PROSODY_GAME_VERSES[0], expected=versePattern(verse), total=expected.length;
    const title=make("div","prosody-game-title");
    title.append(make("span","prosody-game-kicker","شبكة تقطيع الشواهد"),make("h3","","قطّع البيت رمزًا بعد رمز"),make("p","",verse.poet+" · "+verse.title+" · بحر "+verse.meter));
    host.append(title);
    const poem=make("section","prosody-game-poem");
    verse.hemistichs.forEach(line=>{
      const row=make("div","prosody-game-hemistich");
      row.append(make("span","prosody-game-hemistich-label",line.label),make("p","",line.text)); poem.append(row);
    });
    host.append(poem); host.append(make("p","prosody-game-note",verse.note));
    const gridCard=make("section","prosody-game-diagram");
    gridCard.append(make("div","prosody-game-section-heading","شبكة إجابتك · رتّب الحركة والسكون"));
    let cursor=0;
    verse.hemistichs.forEach(line=>{
      const half=make("div","prosody-game-answer-half"); half.append(make("strong","",line.label));
      const feet=make("div","prosody-game-feet-grid");
      line.feet.forEach(foot=>{
        const footCard=make("div","prosody-game-verse-foot"); footCard.append(make("small","",foot.name));
        const cells=make("div","prosody-game-verse-cells");
        foot.pattern.forEach(()=>{
          const chosen=state.verseChoices[cursor];
          const cell=make("span","prosody-game-verse-cell"+(chosen?" is-filled":""),chosen||"؟");
          if(chosen) cell.classList.add(chosen==="/"?"is-moving":"is-still");
          cell.setAttribute("aria-label",chosen?(chosen==="/"?"متحرك":"ساكن"):"موضع لم يحدد");
          cells.append(cell); cursor++;
        });
        footCard.append(cells); feet.append(footCard);
      });
      half.append(feet); gridCard.append(half);
    });
    const progress=make("div","prosody-game-progress");
    progress.append(make("span","","موضعك في البيت"),make("strong","",state.verseCursor.toLocaleString("ar")+" / "+total.toLocaleString("ar")));
    gridCard.append(progress); host.append(gridCard);
    const keys=make("div","prosody-game-symbol-keys");
    const moving=make("button","prosody-game-key is-moving","/  متحرك"); moving.type="button"; moving.dataset.verseSymbol="/"; moving.disabled=state.verseCursor>=total;
    const still=make("button","prosody-game-key is-still","o  ساكن"); still.type="button"; still.dataset.verseSymbol="o"; still.disabled=state.verseCursor>=total;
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
    const reset=make("button","prosody-quiz-action is-primary","إعادة تقطيع البيت"); reset.type="button"; reset.dataset.verseReset="true";
    actions.append(reset); host.append(actions);
    if(state.verseCursor===total){
      const done=make("section","prosody-game-result");
      done.append(make("strong","","اكتمل تقطيع البيت"),make("p","","طابقت جميع الرموز الأربعين ترتيب النموذج العروضي. أُضيفت نقاط التمرين.")); host.append(done);
    }
  }
  function renderSpecial(){
    const kind=getProsodyGameMode(state.mode).kind;
    const active=kind==="composition"||kind==="verse-grid";
    n["quiz-standard"].hidden=active; n["quiz-special"].hidden=!active;
    if(!active) return;
    if(kind==="composition") renderComposition();
    if(kind==="verse-grid") renderVerseGrid();
  }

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
    const statementIsTrue = item.id % 2 === 0;
    const statementOption = item.options.find(option => option.value === (statementIsTrue ? item.correct : item.options.find(option => option.value !== item.correct).value));
    n["quiz-prompt"].textContent = mode.kind === "true-false"
      ? "الحكم: " + item.stimulus + " = " + statementOption.label + "؛ هل هذا صحيح؟"
      : item.prompt;
    n["quiz-options"].replaceChildren();
    const candidates = mode.kind === "true-false"
      ? [{ value: "true", label: "صحيح" }, { value: "false", label: "خطأ" }]
      : item.options;
    for (const candidate of candidates) {
      let cls = "prosody-quiz-option";
      if (answer && candidate.value === answer.chosen) cls += answer.isCorrect ? " is-correct" : " is-wrong";
      else if (answer && !answer.isCorrect && candidate.value === (mode.kind === "true-false" ? (item.id % 2 === 0 ? "true" : "false") : item.correct)) cls += " is-correct";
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
    const mode=getProsodyGameMode(state.mode);
    const answers=[...state.answers.values()];
    const correct=answers.filter(item=>item.isCorrect).length;
    const total=mode.kind==="composition"?PROSODY_GAME_BUILD_CHALLENGES.length
      :mode.kind==="verse-grid"?versePattern(PROSODY_GAME_VERSES[0]).length:mode.questionIds.length;
    const answered=mode.kind==="composition"?state.buildCompleted
      :mode.kind==="verse-grid"?state.verseCursor:answers.length;
    const accuracy=mode.kind==="composition"?(total?Math.round(answered/total*100):0)
      :mode.kind==="verse-grid"?(total?Math.round(answered/total*100):0)
      :(answers.length?Math.round(correct/answers.length*100):0);
    n["quiz-points"].textContent=state.points.toLocaleString("ar");
    n["quiz-accuracy"].textContent=accuracy.toLocaleString("ar")+"٪";
    n["quiz-answered"].textContent=answered.toLocaleString("ar")+" / "+total.toLocaleString("ar");
  }
  function render() {
    renderModes(); renderLibrary(); renderSpecial();
    const kind=getProsodyGameMode(state.mode).kind;
    if(kind!=="composition"&&kind!=="verse-grid"){renderStages();renderNavigation();renderQuestion();}
    renderStats();
  }
  function open(opened) {
    panel.hidden = !opened; toggle.setAttribute("aria-expanded",String(opened));
    if (opened) { render(); panel.scrollIntoView({behavior:"smooth",block:"start"}); }
    else toggle.focus();
  }
  function answer(value) {
    const item = current();
    if (state.answers.has(item.id)) return;
    const isCorrect = getProsodyGameMode(state.mode).kind === "true-false" ? value === (item.id % 2 === 0 ? "true" : "false") : value === item.correct;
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
    state.buildIndex = 0; state.buildPicked = []; state.buildMistakes = 0; state.buildCompleted = 0; state.buildDoneIds.clear(); state.gameFeedback = "";
    state.verseChoices = []; state.verseCursor = 0; state.verseErrors = 0; state.verseFeedback = "";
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
  n["quiz-special-content"].addEventListener("click",event => {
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
      const expected=versePattern(PROSODY_GAME_VERSES[0])[state.verseCursor];
      const chosen=symbolButton.dataset.verseSymbol;
      if(chosen===expected){
        state.verseChoices[state.verseCursor]=chosen;state.verseCursor++;state.points+=1;
        state.verseFeedback=state.verseCursor===versePattern(PROSODY_GAME_VERSES[0]).length?"أحسنت: اكتمل ترتيب الوزن في الشطرين.":"صحيح؛ انتقل إلى الموضع التالي.";
      }else{state.verseErrors++;state.verseFeedback="ليس هذا الرمز في هذا الموضع. بقي المؤشر هنا؛ اختر الرمز الآخر.";}
      render();return;
    }
    if(event.target.closest("button[data-verse-reset]")&&state.mode==="verse-grid"){
      state.verseChoices=[];state.verseCursor=0;state.verseErrors=0;state.verseFeedback="بدأت جولة جديدة من أول رمز.";render();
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
    state.mode = "foundation"; state.stage = 0; state.id = 1; state.answers.clear(); state.explained.clear(); state.points = 0; state.buildIndex = 0; state.buildPicked = []; state.buildMistakes = 0; state.buildCompleted = 0; state.buildDoneIds = new Set(); state.gameFeedback = ""; state.verseChoices = []; state.verseCursor = 0; state.verseErrors = 0; state.verseFeedback = ""; render();
  });
  render();
}
if (typeof document !== "undefined") mountProsodyQuiz();

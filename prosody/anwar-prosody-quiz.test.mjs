import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PROSODY_QUIZ_QUESTIONS, PROSODY_QUIZ_STAGES, PROSODY_GAME_GROUPS, getProsodyQuizQuestions } from "./anwar-prosody-quiz.js";
import { PROSODY_GAME_MODES, PROSODY_GAME_SOURCES, PROSODY_GAME_COMPONENTS, PROSODY_GAME_BUILD_CHALLENGES, PROSODY_GAME_VERSES, PROSODY_GAME_TRUE_FALSE, ORIGINAL_PROSODY_METER_KEYS, getProsodyGameMode } from "./anwar-prosody-game-atlas.js";
import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";
import { PROSODY_METER_FOOT_TEMPLATES, getProsodyMeterFootTemplate } from "./anwar-prosody-foot-vocalization.js";
import { PROSODY_GLOSSARY_ITEMS, PROSODY_GLOSSARY_METERS, PROSODY_GLOSSARY_FEET, PROSODY_GLOSSARY_SOURCES, getProsodyGlossaryItem } from "./anwar-prosody-glossary.js";
import { PROSODY_LEARNING_BOOKS } from "./anwar-prosody-learning.js";
import { PROSODY_METER_IDENTIFY_METERS, PROSODY_METER_IDENTIFY_CHALLENGES, PROSODY_METER_IDENTIFY_FOOT_BANK, createProsodyMeterChallengeDeck, createProsodyMeterFootBank, getProsodyMeterIdentifyChallenge } from "./anwar-prosody-meter-challenge.js";
import { PROSODY_CHANGE_CHALLENGE_QUESTIONS, PROSODY_CHANGE_CHALLENGE_SECONDS, PROSODY_CHANGE_CHALLENGE_ROUND_SIZE, createProsodyChangeChallengeRound } from "./anwar-prosody-change-challenge.js";
import { PROSODY_CLOCK_INTERVAL_MS, PROSODY_CLOCK_METERS, PROSODY_CLOCK_SEQUENCE, PROSODY_CLOCK_CYCLE, PROSODY_CLOCK_STATIONS } from "./anwar-prosody-clock.js";

test("المراحل الأساسية تبقى عشرين سؤالًا، ويضاف باب مستقل للزحافات والعلل", () => {
  assert.equal(PROSODY_QUIZ_STAGES.length,5);
  assert.equal(PROSODY_QUIZ_QUESTIONS.length,20);
  assert.deepEqual(PROSODY_QUIZ_QUESTIONS.map(item => item.id),Array.from({length:20},(_,i)=>i+1));
  for (const stage of PROSODY_QUIZ_STAGES.filter(item=>item.id<=4)) assert.equal(getProsodyQuizQuestions(stage.id).length,5);
  assert.equal(getProsodyQuizQuestions(5).length,0);
  assert.equal(getProsodyQuizQuestions(0).length,20);
});
test("لكل سؤال إجابة صحيحة وخيارات ونمط صوتي صالح", () => {
  for (const item of PROSODY_QUIZ_QUESTIONS) {
    assert.ok(item.options.some(candidate => candidate.value === item.correct),"السؤال "+item.id);
    assert.ok(item.rhythm.length > 0);
    assert.ok(item.rhythm.every(symbol => symbol === "/" || symbol === "0"));
  }
});
test("التفعيلات الخمس لها الأنماط المقررة", () => {
  assert.deepEqual(PROSODY_QUIZ_QUESTIONS.slice(15).map(item => item.rhythm),[
    ["/","/","0","/","0"],
    ["/","0","/","/","0","/","0"],
    ["/","0","/","0","/","/","0"],
    ["/","/","/","0","/","/","0"],
    ["/","/","0","/","/","/","0"]
  ]);
});
test("الفاصلة الكبرى أربعة متحركات يليها ساكن", () => {
  assert.deepEqual(PROSODY_QUIZ_QUESTIONS[14].rhythm,["/","/","/","/","0"]);
});

test("بنك التحدي السريع يغطي الزحافات والعلل وأسماءها الأساسية", () => {
  assert.equal(PROSODY_CHANGE_CHALLENGE_QUESTIONS.length,65);
  assert.equal(PROSODY_CHANGE_CHALLENGE_SECONDS,33);
  assert.equal(PROSODY_CHANGE_CHALLENGE_ROUND_SIZE,6);
  const requiredTerms = [
    "الإضمار","الخبن","الطي","الوقص","العصب","القبض","الكف","العقل",
    "الخبل","الخزل","الشكل","النقص","التذييل","الترفيل","التسبيغ",
    "الحذف","القطع","القصر","البتر","الحذذ","الصلم","الوقف",
    "التشعيث","الخرم","الثلم","الثرم","القطف","الأعضب","الأقصم","الأجم","الأعقص","الكشف والكسف","الأخرم","الأشتر","الأخرب","المكبول","المذال المخبون","المذال المطوي","المذال المخبول","الخبن في مفعولات","الزحاف والعلة","مجرى الزحاف والعلة","الخزم","الإذالة","القطف والقصر","الخبن والحذف",
    "السبب الخفيف","السبب الثقيل","الوتد المجموع","الوتد المفروق","الفاصلة الصغرى","الفاصلة الكبرى"
  ];
  for (const term of requiredTerms) {
    assert.ok(PROSODY_CHANGE_CHALLENGE_QUESTIONS.some(item=>item.term===term), "المصطلح موجود في البنك: "+term);
  }
  for (const item of PROSODY_CHANGE_CHALLENGE_QUESTIONS) {
    assert.ok(item.prompt && item.explanation && item.stimulus && item.locator);
    assert.ok(item.options.some(option=>option.value===item.correct), "الإجابة الصحيحة موجودة: "+item.id);
    assert.equal(new Set(item.options.map(option=>option.value)).size,item.options.length);
    assert.ok(["بنية","مفرد","مزدوج","زيادة","نقص","تطبيق"].includes(item.topicGroup));
    assert.ok(["mizan-al-dhahab","ahda-sabil","ilm-al-arud-wa-alqafiya","musiqat-al-shiir","fann-al-taqti-al-shiri","al-kafi-fi-al-arud-wa-alqawafi","al-qistas-fi-ilm-al-arud"].includes(item.bookId));
  }
});

test("كل جولة سريعة من ستة أسئلة تمثل مجموعات التغييرات الرئيسية بلا تكرار", () => {
  const round = createProsodyChangeChallengeRound(()=>0.37);
  assert.equal(round.length,6);
  assert.equal(new Set(round).size,6);
  const selected = round.map(id=>PROSODY_CHANGE_CHALLENGE_QUESTIONS.find(item=>item.id===id));
  assert.deepEqual(new Set(selected.map(item=>item.topicGroup)),new Set(["بنية","مفرد","مزدوج","زيادة","نقص","تطبيق"]));
  const next = createProsodyChangeChallengeRound(()=>0.37,round[0]);
  assert.notEqual(next[0],round[0]);
});

test("شريط التفكير والمؤقت محصوران في تحدي التغييرات ولا يبدلان سلوك ميزان العروض", async () => {
  const source = await readFile(new URL("anwar-prosody-quiz.js",import.meta.url),"utf8");
  const html = await readFile(new URL("index.html",import.meta.url),"utf8");
  assert.match(source,/PROSODY_CHANGE_CHALLENGE_SECONDS/u);
  assert.match(source,/window\.setInterval\(tick, 200\)/u);
  assert.match(source,/answer\(null, true\)/u);
  assert.match(source,/kind === "timed-choice"/u);
  assert.match(source,/quiz-round-restart/u);
  assert.match(html,/id="quiz-timer"/u);
  assert.match(html,/id="quiz-timer-fill"/u);
  assert.match(html,/id="quiz-round-restart"/u);
  assert.match(html,/aria-valuemax="33"/u);
});

test("أقسام اللعبة متمايزة وتغطي الأسئلة التأسيسية كلها دون فجوات", () => {
  assert.equal(PROSODY_GAME_MODES.length,14);
  const ids = PROSODY_GAME_MODES.find(mode => mode.id === "comprehensive").questionIds;
  assert.deepEqual(ids,Array.from({length:20},(_,i)=>i+1));
  assert.deepEqual(PROSODY_GAME_MODES.find(mode => mode.id === "foundation").questionIds,[1,2,3,4,5]);
  assert.deepEqual(PROSODY_GAME_MODES.find(mode => mode.id === "structures").questionIds,Array.from({length:65},(_,i)=>i+1));
  assert.deepEqual(PROSODY_GAME_MODES.find(mode => mode.id === "structure-classify").questionIds,[]);
  assert.deepEqual(PROSODY_GAME_MODES.find(mode => mode.id === "feet").questionIds,[]);
  assert.equal(getProsodyGameMode("structures").kind,"timed-choice");
  assert.equal(getProsodyGameMode("structure-classify").kind,"classify");
  assert.equal(getProsodyGameMode("feet").kind,"match");
  assert.equal(getProsodyGameMode("true-false").kind,"true-false");
  assert.deepEqual(getProsodyGameMode("true-false").questionIds,[1,2,3,4,5,6,7,8,9,10]);
  assert.equal(getProsodyGameMode("meter-identify").kind,"meter-identify");
  assert.deepEqual(getProsodyGameMode("meter-identify").questionIds,[]);
  assert.equal(getProsodyGameMode("jigsaw").kind,"jigsaw");
  assert.deepEqual(getProsodyGameMode("jigsaw").questionIds,[]);
  assert.equal(getProsodyGameMode("matrix").kind,"matrix");
  assert.deepEqual(getProsodyGameMode("matrix").questionIds,[]);
  assert.equal(getProsodyGameMode("prosody-clock").kind,"clock");
  assert.deepEqual(getProsodyGameMode("prosody-clock").questionIds,[]);
});
test("الساعة العروضية تتبع تفعيلات البحور الستة عشر وتحافظ على القرص ذي المحطات الاثنتي عشرة", () => {
  assert.equal(PROSODY_CLOCK_INTERVAL_MS,2000);
  assert.equal(PROSODY_CLOCK_METERS.length,16);
  assert.deepEqual(PROSODY_CLOCK_METERS.map(item=>item.key),ORIGINAL_PROSODY_METER_KEYS);
  assert.equal(PROSODY_CLOCK_STATIONS.length,12);
  assert.ok(PROSODY_CLOCK_SEQUENCE.length>12);
  assert.equal(PROSODY_CLOCK_CYCLE.length,PROSODY_CLOCK_SEQUENCE.length);
  assert.ok(PROSODY_GAME_GROUPS.find(group=>group.id==="letters").modes.includes("prosody-clock"));
});

test("تجميع الألعاب يعرض الأنماط الأربعة عشر مرة واحدة ويحافظ على استقلالها", () => {
  assert.deepEqual(PROSODY_GAME_GROUPS.map(group => group.id), ["letters","feet","meters","verses","assessment"]);
  const groupedModes = PROSODY_GAME_GROUPS.flatMap(group => group.modes);
  assert.equal(groupedModes.length, 14);
  assert.equal(new Set(groupedModes).size, 14);
  assert.deepEqual([...groupedModes].sort(), PROSODY_GAME_MODES.map(mode => mode.id).sort());
  assert.deepEqual(PROSODY_GAME_GROUPS.map(group => group.modes.length), [4,2,5,1,2]);
});

test("المعجم التطبيقي يضم المصطلحات والتفعيلات والبحور مع أسئلة قصيرة", () => {
  assert.ok(PROSODY_GLOSSARY_ITEMS.length >= 40);
  assert.ok(PROSODY_GLOSSARY_ITEMS.every(item =>
    item.id && item.title && item.definition && item.quiz?.prompt
    && item.quiz.answerId === item.id
    && item.quiz.choices.length === 3
    && new Set(item.quiz.choices.map(choice => choice.id)).size === 3
    && item.quiz.choices.some(choice => choice.id === item.id)
  ));
  assert.equal(getProsodyGlossaryItem("term-bayt").title, "البيت");
  assert.ok(PROSODY_GLOSSARY_SOURCES.some(source => source.url === "https://mizanalarab.com/glossary"));
  assert.ok(PROSODY_GLOSSARY_SOURCES.some(source => source.url === "https://mizanalarab.com/meters"));
});

test("مداخل البحور الستة عشر تعرض تفعيلات فهرس أنوار نفسها دون ترقية المجزوء إلى بحر مستقل", () => {
  assert.deepEqual(PROSODY_GLOSSARY_METERS.map(item => item.key), ORIGINAL_PROSODY_METER_KEYS);
  assert.equal(PROSODY_GLOSSARY_METERS.length, 16);
  for (const item of PROSODY_GLOSSARY_METERS) {
    const canonical = METER_CATALOG.find(meter => meter.key === item.key);
    assert.ok(canonical, "البحر مسجل في محرك أنوار: " + item.key);
    assert.equal(item.title, canonical.name);
    const template = getProsodyMeterFootTemplate(item.key);
    assert.ok(template, "القالب الصوتي المحكوم بالعَروض والضرب موجود: " + item.key);
    assert.equal(item.feet.length, template.feet.length);
    assert.deepEqual(item.feet.map(foot => foot.key), canonical.feet);
    for (const [index, foot] of item.feet.entries()) {
      const sourceFoot = FOOT_CATALOG[foot.key];
      assert.ok(sourceFoot, "التفعيلة الأصلية مسجلة: " + foot.key);
      assert.equal(foot.name, template.feet[index].name);
      assert.deepEqual(foot.pattern, Array.from(template.feet[index].pattern, bit => bit === "1" ? "/" : "0"));
    }
    assert.ok(item.quiz.choices.some(choice => choice.id === item.id));
  }
  assert.ok(PROSODY_GLOSSARY_METERS.every(item => !item.key.includes("-")));
  const basitGlossary = PROSODY_GLOSSARY_METERS.find(item => item.key === "basit");
  assert.equal(basitGlossary.feet.at(-1).name, "فَعِلُنْ");
  assert.deepEqual(basitGlossary.feet.at(-1).pattern, ["/", "/", "/", "0"]);
});

test("تحدي استنتاج البحور يغطي البحور الأصلية وصورها الست والعشرين من فهرس المحرك", () => {
  assert.equal(PROSODY_METER_IDENTIFY_METERS.length, 16);
  assert.deepEqual(PROSODY_METER_IDENTIFY_METERS.map(item => item.key), ORIGINAL_PROSODY_METER_KEYS);
  assert.equal(PROSODY_METER_IDENTIFY_CHALLENGES.length, METER_CATALOG.length);
  assert.equal(PROSODY_METER_IDENTIFY_CHALLENGES.length, 26);
  assert.equal(new Set(PROSODY_METER_IDENTIFY_CHALLENGES.map(item => item.id)).size, 26);
  assert.deepEqual(
    PROSODY_METER_IDENTIFY_CHALLENGES.map(item => item.id),
    METER_CATALOG.map(item => item.key)
  );
  const patterns = PROSODY_METER_IDENTIFY_CHALLENGES.map(item => item.pattern.join(""));
  assert.equal(new Set(patterns).size, patterns.length, "لا تتكرر أسئلة التقطيع بين الصور الست والعشرين");
  for (const challenge of PROSODY_METER_IDENTIFY_CHALLENGES) {
    const catalog = METER_CATALOG.find(item => item.key === challenge.id);
    assert.ok(catalog);
    assert.equal(challenge.meterKey, ORIGINAL_PROSODY_METER_KEYS.find(key =>
      catalog.key === key || catalog.key.startsWith(key + "-")
    ));
    assert.ok(PROSODY_METER_IDENTIFY_METERS.some(item => item.key === challenge.meterKey));
    assert.deepEqual(challenge.pattern, challenge.feet.flatMap(foot => foot.pattern));
    assert.ok(challenge.pattern.length > 0);
    assert.ok(challenge.pattern.every(symbol => symbol === "/" || symbol === "0"));
    assert.ok(challenge.feet.every(foot => foot.name && foot.key));
    assert.equal(challenge.form, catalog.form || "الصورة الأصلية");
    const sharedTemplate = getProsodyMeterFootTemplate(catalog.key);
    assert.ok(sharedTemplate);
    assert.deepEqual(
      challenge.feet.map(foot => foot.key),
      sharedTemplate.feet.map(foot => foot.variantKey || foot.key)
    );
  }
  const basit = getProsodyMeterIdentifyChallenge("basit");
  assert.equal(basit.feet.at(-1).key, "failun-khabn");
  assert.equal(basit.feet.at(-1).name, "فَعِلُنْ");
  assert.deepEqual(basit.feet.at(-1).pattern, ["/","/","/","0"]);
});

test("بنك التفعيلات يعرض الأسماء فقط ويتيح إعادة التفعيلة عند بناء التكرارات", () => {
  const variantKeys = new Set(PROSODY_METER_FOOT_TEMPLATES.flatMap(template =>
    template.feet.map(foot => foot.variantKey).filter(Boolean)
  ));
  assert.deepEqual(
    PROSODY_METER_IDENTIFY_FOOT_BANK.map(item => item.key).filter(key => !variantKeys.has(key)).sort(),
    Object.keys(FOOT_CATALOG).sort()
  );
  assert.ok(PROSODY_METER_IDENTIFY_FOOT_BANK.some(item =>
    item.key === "failun-khabn" && item.name === "فَعِلُنْ"
  ));
  assert.equal(PROSODY_METER_IDENTIFY_FOOT_BANK.length, 11);
  assert.ok(PROSODY_METER_IDENTIFY_FOOT_BANK.every(item => item.name && !("pattern" in item)));
  const bank = createProsodyMeterFootBank(() => 0);
  assert.equal(bank.length, 11);
  assert.deepEqual(new Set(bank.map(item => item.key)), new Set(PROSODY_METER_IDENTIFY_FOOT_BANK.map(item => item.key)));
  const deck = createProsodyMeterChallengeDeck(() => 0);
  assert.equal(deck.length, 26);
  assert.deepEqual(new Set(deck), new Set(PROSODY_METER_IDENTIFY_CHALLENGES.map(item => item.id)));
  const previousId = PROSODY_METER_IDENTIFY_CHALLENGES[0].id;
  const reshuffled = createProsodyMeterChallengeDeck(() => 0, previousId);
  assert.notEqual(reshuffled[0], previousId, "تجنب تكرار سؤال الجولة السابقة في بداية الجولة الجديدة");
});

test("طبقة التحدي تعرض تقطيعًا متصلًا ولا تطبع رموز التفعيلات في بنك الاختيار", async () => {
  const source = await readFile(new URL("anwar-prosody-quiz.js", import.meta.url), "utf8");
  const html = await readFile(new URL("index.html", import.meta.url), "utf8");
  assert.match(source, /createProsodySymbolRow\(challenge\.pattern,"meter-identify-pattern"/u);
  assert.match(source, /button=make\("button","meter-identify-foot",foot\.name\)/u);
  assert.match(source, /button\.dataset\.meterFoot=foot\.key/u);
  assert.match(source, /challenge\.feet\.map\(foot=>foot\.name\)/u);
  assert.match(source, /correctMeter&&correctFeet/u);
  assert.match(html, /id="prosody-game" aria-label="ألعاب العروض"/u);
  assert.doesNotMatch(html, /id="prosody-game-toggle"/u);
  assert.doesNotMatch(html, /id="quiz-close"/u);
  assert.match(source, /pattern\.style\.setProperty\("--meter-pattern-symbol-count",String\(challenge\.pattern\.length\)\)/u);
  assert.match(html, /\.meter-identify-pattern\s*\{[\s\S]*?container-type:inline-size/u);
  assert.match(html, /\.meter-identify-pattern \.prosody-game-symbol\s*\{[\s\S]*?flex:1 1 27px/u);
  assert.match(html, /#prosody-game \.meter-identify-pattern\s*\{[^}]*overflow:hidden[^}]*container-type:inline-size/u);
  assert.match(html, /#prosody-game \.meter-identify-pattern \.prosody-game-symbol\s*\{[^}]*flex:1 1 27px[^}]*aspect-ratio:1 \/ 1/u);
  assert.match(html, /font-size:clamp\(5px,calc\(58cqi \/ var\(--meter-pattern-symbol-count,1\)\),\.96rem\)/u);
  assert.match(html, /\.prosody-game-tab[\s\S]*?white-space:nowrap/u);
  assert.match(html, /20261215-basit-default-cadence-1/u);
});

test("مداخل التفعيلات تطابق سجل التفعيلات وأنماط الحركة والسكون", () => {
  assert.deepEqual(PROSODY_GLOSSARY_FEET.map(item => item.key).sort(), Object.keys(FOOT_CATALOG).sort());
  for (const item of PROSODY_GLOSSARY_FEET) {
    const canonical = FOOT_CATALOG[item.key];
    assert.equal(item.title, canonical.name);
    assert.deepEqual(item.pattern, Array.from(canonical.pattern, bit => bit === "1" ? "/" : "0"));
    assert.ok(item.pattern.every(symbol => symbol === "/" || symbol === "0"));
  }
});

test("واجهة المعجم جزء من اللعبة وتفصل الشرح عن أحكام المحرك", async () => {
  assert.equal(getProsodyGameMode("dictionary").kind, "glossary");
  assert.ok(PROSODY_GAME_GROUPS.find(group => group.id === "meters").modes.includes("dictionary"));
  const source = await readFile(new URL("anwar-prosody-quiz.js", import.meta.url), "utf8");
  const html = await readFile(new URL("index.html", import.meta.url), "utf8");
  assert.match(source, /function renderGlossary\(\)/u);
  assert.match(source, /PROSODY_GLOSSARY_ITEMS\.filter/u);
  assert.match(source, /data-glossary-answer/u);
  assert.match(html, /\.prosody-glossary-layout/u);
  assert.match(html, /20261215-basit-default-cadence-1/u);
});

test("موسوعة اللعبة تعرض الكتب السبعة بحالة دراسة صريحة ولا توهم باكتمالها", () => {
  assert.equal(PROSODY_GAME_SOURCES.length,7);
  assert.ok(PROSODY_GAME_SOURCES.every(source => source.id && source.title && source.status && source.note));
  assert.ok(PROSODY_GAME_SOURCES.some(source => source.status.includes("بانتظار الإدخال")));
});


test("نمطا التركيب والشبكة مستقلان عن مسار الأسئلة التقليدي", () => {
  assert.equal(getProsodyGameMode("composition").kind,"composition");
  assert.equal(getProsodyGameMode("verse-grid").kind,"verse-grid");
  assert.deepEqual(getProsodyGameMode("composition").questionIds,[]);
  assert.deepEqual(getProsodyGameMode("verse-grid").questionIds,[]);
});

test("كل تركيب هندسي يساوي تسلسل أجزائه العروضية دون زيادة أو نقص", () => {
  assert.equal(PROSODY_GAME_COMPONENTS.length,6);
  const fasilaSughra=PROSODY_GAME_COMPONENTS.find(item=>item.id==="fasila-sughra");
  const fasilaKubra=PROSODY_GAME_COMPONENTS.find(item=>item.id==="fasila-kubra");
  assert.equal(fasilaSughra.family,"فاصلة");
  assert.deepEqual(fasilaSughra.pattern,["/","/","/","0"]);
  assert.equal(fasilaKubra.family,"فاصلة");
  assert.deepEqual(fasilaKubra.pattern,["/","/","/","/","0"]);
  assert.equal(PROSODY_GAME_BUILD_CHALLENGES.length,6);
  for (const challenge of PROSODY_GAME_BUILD_CHALLENGES) {
    const composed=challenge.order.flatMap(id=>{
      const part=challenge.parts.find(item=>item.id===id);
      assert.ok(part,"الجزء موجود في "+challenge.id);
      const component=PROSODY_GAME_COMPONENTS.find(item=>item.id===part.componentId);
      assert.ok(component,"تعريف الجزء موجود في "+challenge.id);
      return component.pattern;
    });
    assert.deepEqual(composed,challenge.pattern,challenge.foot);
  }
  assert.ok(PROSODY_GAME_BUILD_CHALLENGES.every(item=>item.order.length===item.parts.length));
});

test("شبكة الشواهد تعرض شاهداً قديماً موثقاً لكل بحر أصلي من البحور الستة عشر", () => {
  const expectedKeys = [
    "tawil", "madid", "basit", "wafir", "kamil", "hazaj", "rajaz", "ramal",
    "saree", "munsarih", "khafif", "mudari", "muqtadib", "mujtath",
    "mutaqarib", "mutadarik"
  ];
  assert.equal(PROSODY_GAME_VERSES.length, 16);
  assert.deepEqual(PROSODY_GAME_VERSES.map(verse => verse.meterKey), expectedKeys);
  assert.equal(new Set(PROSODY_GAME_VERSES.map(verse => verse.meterKey)).size, 16);
  assert.equal(new Set(PROSODY_GAME_VERSES.map(verse => verse.poet)).size, 16);

  for (const verse of PROSODY_GAME_VERSES) {
    const meter = METER_CATALOG.find(item => item.key === verse.meterKey);
    assert.ok(meter, "البحر الأصلي موجود في الفهرس: " + verse.meterKey);
    assert.ok(!verse.meterKey.includes("-"), "لا تُعرض صورة فرعية بوصفها بحراً مستقلاً");
    assert.equal(verse.meter, meter.name);
    assert.ok(verse.poet && verse.title && verse.sourceTitle);
    assert.match(verse.sourceUrl, /^https:\/\//u);
    assert.doesNotMatch(verse.poet, /الشابي/u);
    assert.equal(verse.hemistichs.length, 2);

    const sharedTemplate = getProsodyMeterFootTemplate(verse.meterKey);
    assert.ok(sharedTemplate, "قالب الشاهد مأخوذ من السجل العروضي نفسه: " + verse.meterKey);
    const expectedFeet = sharedTemplate.feet.map(foot => ({
      name: foot.name,
      pattern: Array.from(foot.pattern, bit => bit === "1" ? "/" : "0").join("")
    }));

    if (verse.meterKey === "basit") {
      for (const hemistich of verse.hemistichs) {
        assert.equal(hemistich.feet.at(-1).name, "فَعِلُنْ");
        assert.deepEqual(hemistich.feet.at(-1).pattern, ["/", "/", "/", "0"]);
      }
    }

    for (const hemistich of verse.hemistichs) {
      assert.ok(hemistich.text && hemistich.label);
      assert.equal(hemistich.feet.length, expectedFeet.length);
      assert.deepEqual(
        hemistich.feet.map(foot => ({ name: foot.name, pattern: foot.pattern.join("") })),
        expectedFeet
      );
      assert.ok(hemistich.feet.every(foot => foot.pattern.every(symbol => symbol === "/" || symbol === "0")));
    }
  }
  for (const hemistich of PROSODY_GAME_VERSES.find(item => item.meterKey === "mudari").hemistichs) {
    assert.ok(hemistich.text);
  }
  const hazaj = PROSODY_GAME_VERSES.find(item => item.meterKey === "hazaj");
  assert.equal(hazaj.hemistichs[1].text, "فَصَوِّرْهَا هُنَا فَوْزًا وَصَوِّرْ ثُمَّ عَبَّاسَا");
  const mudari = PROSODY_GAME_VERSES.find(item => item.meterKey === "mudari");
  assert.deepEqual(mudari.hemistichs.map(item => item.text), [
    "بَدَا لِي عَلَى الْكَثِيبِ", "بِنَعْمَانَ مَا يَرُوعُ"
  ]);
  const muqtadib = PROSODY_GAME_VERSES.find(item => item.meterKey === "muqtadib");
  assert.match(muqtadib.note, /نسبة بعض الشواهد/u);
});

test("زر التالي ينتقل إلى شاهد وبحر آخر ويبدأ الجولة الجديدة من الصفر", async () => {
  const source = await readFile(new URL("anwar-prosody-quiz.js", import.meta.url), "utf8");
  assert.match(source, /data-verse-next/u);
  assert.match(source, /state\.verseIndex=\(state\.verseIndex\+1\)%PROSODY_GAME_VERSES\.length/u);
  assert.match(source, /state\.verseChoices=\[\];state\.verseCursor=0;state\.verseErrors=0/u);
  assert.match(source, /const verse=currentVerse\(\)/u);
  assert.doesNotMatch(source, /versePattern\(PROSODY_GAME_VERSES\[0\]\)/u);
});

test("ترتيب الرموز في شبكة الشواهد وشريط الرموز يبدأ من اليمين العربي", async () => {
  const source = await readFile(new URL("anwar-prosody-quiz.js", import.meta.url), "utf8");
  const html = await readFile(new URL("index.html", import.meta.url), "utf8");
  assert.ok(source.includes("createProsodySymbolRow(pattern,className)"));
  assert.ok(source.includes('n["quiz-rhythm"].dir="rtl"'));
  assert.ok(source.includes('createProsodySymbolRow(item.rhythm,"prosody-quiz-rhythm")'));
  assert.ok(html.includes(".prosody-game-symbols{"));
  assert.ok(html.includes("direction:rtl"));
  assert.ok(html.includes(".prosody-game-verse-cells{"));
  assert.ok(html.includes(".scansion{direction:rtl"));
  const ui = await readFile(new URL("anwar-prosody-ui.js", import.meta.url), "utf8");
  assert.ok(ui.includes('symbolLine.dir = "rtl"'));
  assert.ok(!ui.includes('Array.from(bits).reverse().join("")'));
  assert.ok(html.includes('id="quiz-rhythm" class="prosody-quiz-rhythm" dir="rtl"'));
});

test("واجهة اللعبة تعرض مصدر كل كتاب مع حالة الدراسة ولا تنسب قواعد للكتب غير المدروسة", () => {
  const sourceIds=PROSODY_GAME_SOURCES.map(item=>item.id);
  assert.equal(new Set(sourceIds).size,7);
  assert.ok(PROSODY_GAME_SOURCES.some(item=>item.status==="بانتظار الإدخال"));
  assert.ok(PROSODY_GAME_SOURCES.some(item=>item.status==="النص متاح — الدراسة لم تبدأ"));
});

test("أحكام الصح والخطأ بيانات مستقلة ذات عبارات وإجابات وتعليلات صريحة", () => {
  assert.equal(PROSODY_GAME_TRUE_FALSE.length,10);
  assert.deepEqual(PROSODY_GAME_TRUE_FALSE.map(item=>item.id),Array.from({length:10},(_,i)=>i+1));
  for(const item of PROSODY_GAME_TRUE_FALSE){
    assert.ok(item.statement && item.explanation,"العبارة والتعليل للسؤال "+item.id);
    assert.ok(item.correct==="true"||item.correct==="false");
    assert.ok(item.rhythm.length>0);
    assert.ok(item.rhythm.every(symbol=>symbol==="/"||symbol==="0"));
  }
  assert.equal(PROSODY_GAME_TRUE_FALSE[5].correct,"true");
  assert.equal(PROSODY_GAME_TRUE_FALSE[6].correct,"true");
  assert.notEqual(PROSODY_GAME_TRUE_FALSE[5].correct,"false");
});

test("واجهة المصادر تطابق سجل الكتب السبعة ولا تخلط عناوينها أو مؤلفيها", () => {
  const sourceIds = PROSODY_GAME_SOURCES.map(item => item.id).sort();
  const approvedIds = PROSODY_LEARNING_BOOKS.map(item => item.id).sort();
  assert.deepEqual(sourceIds, approvedIds);
  assert.ok(PROSODY_GAME_SOURCES.some(item => item.title === "موسيقى الشعر بين الاتباع والابتداع — شعبان صلاح"));
  assert.ok(PROSODY_GAME_SOURCES.some(item => item.title === "فن التقطيع الشعري والقافية — صفاء خلوصي"));
});

test("شبكة الشاهد تصف نفسها بأنها بناء لقالب البحر لا تقطيع صوتي حرفي", async () => {
  const source = await readFile(new URL("anwar-prosody-quiz.js", import.meta.url), "utf8");
  assert.match(source, /أعد بناء قالب البيت/u);
  assert.doesNotMatch(source, /قطّع البيت رمزًا بعد رمز/u);
});

test("كل مختبر جديد يستخدم مكونه التفاعلي المستقل", async () => {
  const source=await readFile(new URL("anwar-prosody-quiz.js",import.meta.url),"utf8");
  assert.ok(source.includes("anwar-prosody-jigsaw.js?v=20261215-basit-default-cadence-1"));
  assert.ok(source.includes("anwar-prosody-matrix.js?v=20261211-shadda-scope-allah"));
  assert.ok(source.includes("anwar-prosody-game-atlas.js?v=20261215-basit-default-cadence-1"));
  assert.match(source,/if\(kind==="jigsaw"\) renderJigsaw\(\)/u);
  assert.match(source,/if\(kind==="matrix"\) renderMatrix\(\)/u);
  assert.match(source,/function activateMode\(modeId\)/u);
  assert.match(source,/button\.dataset\.gameGroup/u);
  assert.match(source,/function renderActivities\(\)/u);
  assert.match(source,/function renderMeterIdentify\(\)/u);
  assert.match(source,/createProsodyMeterChallengeDeck\(/u);
  assert.match(source,/if\(kind==="classify"\) renderClassification\(\)/u);
  assert.match(source,/if\(kind==="match"\) renderMatching\(\)/u);
  assert.match(source,/for\(const item of \[\.\.\.challenges\]\.reverse\(\)\)/u);
  assert.match(source,/const isCorrect = !timedOut && value === item\.correct/u);
  assert.doesNotMatch(source,/item\.id % 2/u);
});

test("لوحة الموسوعة تتضمن حالات الواجهة المستقلة والمحمولة", async () => {
  const html=await readFile(new URL("index.html",import.meta.url),"utf8");
  for(const selector of [
    ".prosody-game-class-bins",".prosody-game-match-board",".jigsaw-levels",
    ".jigsaw-levels[hidden]",".jigsaw-card",".jigsaw-work-frame",".jigsaw-answer-group",".jigsaw-answer-row",".jigsaw-answer-token",".jigsaw-bank",".jigsaw-piece.is-wrong",
    '#prosody-game[data-active-mode="jigsaw"] .prosody-quiz-stats'
  ]) assert.ok(html.includes(selector),"تنسيق الواجهة: "+selector);
  assert.ok(html.includes("grid-template-columns:1fr"));
});


test("سؤال التنوين يوضح أن ألف تنوين الفتح مكتوبة ولا تضيف رمزًا إلى الوزن", () => {
  const item = PROSODY_QUIZ_QUESTIONS.find(question => question.id === 13);
  assert.ok(item);
  assert.equal(item.stimulus, "جَبَلًا");
  assert.deepEqual(item.rhythm, ["/", "/", "/", "0"]);
  assert.match(item.explanation, /ألف التنوين مكتوبة/u);
  assert.match(item.explanation, /لا تقابل علامة مستقلة/u);
  assert.match(item.explanation, /نونًا ساكنة/u);
});

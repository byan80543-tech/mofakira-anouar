import test from "node:test";
import assert from "node:assert/strict";
import { PROSODY_QUIZ_QUESTIONS, PROSODY_QUIZ_STAGES, getProsodyQuizQuestions } from "./anwar-prosody-quiz.js";
import { PROSODY_GAME_MODES, PROSODY_GAME_SOURCES, PROSODY_GAME_COMPONENTS, PROSODY_GAME_BUILD_CHALLENGES, PROSODY_GAME_VERSES, getProsodyGameMode } from "./anwar-prosody-game-atlas.js";

test("أربع مراحل ثابتة وعشرون سؤالًا بالترتيب", () => {
  assert.equal(PROSODY_QUIZ_STAGES.length,4);
  assert.equal(PROSODY_QUIZ_QUESTIONS.length,20);
  assert.deepEqual(PROSODY_QUIZ_QUESTIONS.map(item => item.id),Array.from({length:20},(_,i)=>i+1));
  for (const stage of PROSODY_QUIZ_STAGES) assert.equal(getProsodyQuizQuestions(stage.id).length,5);
  assert.equal(getProsodyQuizQuestions(0).length,20);
});
test("لكل سؤال إجابة صحيحة وخيارات ونمط صوتي صالح", () => {
  for (const item of PROSODY_QUIZ_QUESTIONS) {
    assert.ok(item.options.some(candidate => candidate.value === item.correct),"السؤال "+item.id);
    assert.ok(item.rhythm.length > 0);
    assert.ok(item.rhythm.every(symbol => symbol === "/" || symbol === "o"));
  }
});
test("التفعيلات الخمس لها الأنماط المقررة", () => {
  assert.deepEqual(PROSODY_QUIZ_QUESTIONS.slice(15).map(item => item.rhythm),[
    ["/","/","o","/","o"],
    ["/","o","/","/","o","/","o"],
    ["/","o","/","o","/","/","o"],
    ["/","/","/","o","/","/","o"],
    ["/","/","o","/","/","/","o"]
  ]);
});
test("الفاصلة الكبرى أربعة متحركات يليها ساكن", () => {
  assert.deepEqual(PROSODY_QUIZ_QUESTIONS[14].rhythm,["/","/","/","/","o"]);
});

test("أقسام اللعبة متمايزة وتغطي الأسئلة التأسيسية كلها دون فجوات", () => {
  assert.equal(PROSODY_GAME_MODES.length,5);
  const ids = PROSODY_GAME_MODES.find(mode => mode.id === "comprehensive").questionIds;
  assert.deepEqual(ids,Array.from({length:20},(_,i)=>i+1));
  assert.deepEqual(PROSODY_GAME_MODES.find(mode => mode.id === "foundation").questionIds,[1,2,3,4,5]);
  assert.deepEqual(PROSODY_GAME_MODES.find(mode => mode.id === "structures").questionIds,[6,7,8,9,10,11,12,13,14,15]);
  assert.deepEqual(PROSODY_GAME_MODES.find(mode => mode.id === "feet").questionIds,[16,17,18,19,20]);
  assert.equal(getProsodyGameMode("true-false").kind,"true-false");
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
  assert.equal(PROSODY_GAME_COMPONENTS.length,4);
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

test("شبكة الشاهد تعرض شطرين كاملين وأربع تفعيلات في كل شطر", () => {
  assert.ok(PROSODY_GAME_VERSES.length>=1);
  const verse=PROSODY_GAME_VERSES[0];
  assert.equal(verse.hemistichs.length,2);
  for (const hemistich of verse.hemistichs) assert.equal(hemistich.feet.length,4);
  const flattened=verse.hemistichs.flatMap(line=>line.feet.flatMap(foot=>foot.pattern));
  assert.equal(flattened.length,40);
  assert.ok(flattened.every(symbol=>symbol==="/"||symbol==="o"));
  assert.ok(verse.hemistichs.every(line=>line.text&&line.label));
  assert.equal(verse.meter,"المتقارب");
});

test("واجهة اللعبة تعرض مصدر كل كتاب مع حالة الدراسة ولا تنسب قواعد للكتب غير المدروسة", () => {
  const sourceIds=PROSODY_GAME_SOURCES.map(item=>item.id);
  assert.equal(new Set(sourceIds).size,7);
  assert.ok(PROSODY_GAME_SOURCES.some(item=>item.status==="بانتظار الإدخال"));
  assert.ok(PROSODY_GAME_SOURCES.some(item=>item.status==="النص متاح — الدراسة لم تبدأ"));
});

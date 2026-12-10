import test from "node:test";
import assert from "node:assert/strict";
import { PROSODY_QUIZ_QUESTIONS, PROSODY_QUIZ_STAGES, getProsodyQuizQuestions } from "./anwar-prosody-quiz.js";\nimport { PROSODY_GAME_MODES, PROSODY_GAME_SOURCES, getProsodyGameMode } from "./anwar-prosody-game-atlas.js";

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

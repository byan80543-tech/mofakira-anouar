import test from "node:test";
import assert from "node:assert/strict";
import { PROSODY_QUIZ_QUESTIONS, PROSODY_QUIZ_STAGES, getProsodyQuizQuestions } from "./anwar-prosody-quiz.js";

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

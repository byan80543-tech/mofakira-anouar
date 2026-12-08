import test from "node:test";
import assert from "node:assert/strict";
import { parsePoemText } from "./anwar-poem-text.js";

test("a single-line verse splits at the Arabic ellipsis without losing either hemistich", () => {
  const result = parsePoemText("أَنَا أَفْضَلُ الشُّعَرَاءِ أَعْتَرِفُ … وَأُحِبُّ أَهْلَ الشِّعْرِ وَالْأَدَبِ");
  assert.equal(result.issue, null);
  assert.deepEqual(result.verses, [{
    sadr: "أَنَا أَفْضَلُ الشُّعَرَاءِ أَعْتَرِفُ",
    ajuz: "وَأُحِبُّ أَهْلَ الشِّعْرِ وَالْأَدَبِ"
  }]);
});

test("the parser accepts the explicit triple-star and vertical-bar separators", () => {
  assert.deepEqual(parsePoemText("صدر البيت *** عجز البيت").verses, [
    { sadr: "صدر البيت", ajuz: "عجز البيت" }
  ]);
  assert.deepEqual(parsePoemText("صدر البيت | عجز البيت").verses, [
    { sadr: "صدر البيت", ajuz: "عجز البيت" }
  ]);
});

test("two consecutive lines are paired as the two halves of one verse", () => {
  const result = parsePoemText("الصدر الأول\nالعجز الأول\nالصدر الثاني\nالعجز الثاني");
  assert.equal(result.issue, null);
  assert.deepEqual(result.verses, [
    { sadr: "الصدر الأول", ajuz: "العجز الأول" },
    { sadr: "الصدر الثاني", ajuz: "العجز الثاني" }
  ]);
});

test("an unmatched final half-line is rejected instead of silently mispaired", () => {
  const result = parsePoemText("صدر البيت\nعجز البيت\nصدر البيت التالي");
  assert.match(result.issue, /بقي شطر دون مقابل/u);
  assert.equal(result.verses.length, 1);
});

test("blank lines are ignored while poem boundaries remain explicit", () => {
  const result = parsePoemText("صدر 1 … عجز 1\n\nصدر 2 … عجز 2");
  assert.equal(result.issue, null);
  assert.equal(result.verses.length, 2);
});

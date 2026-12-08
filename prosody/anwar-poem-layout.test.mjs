import test from "node:test";
import assert from "node:assert/strict";
import { getPoemFieldHeight, MIN_POEM_FIELD_HEIGHT } from "./anwar-poem-layout.js";

test("poem field height never falls below its calm writing minimum", () => {
  assert.equal(MIN_POEM_FIELD_HEIGHT, 190);
  assert.equal(getPoemFieldHeight(72), 190);
  assert.equal(getPoemFieldHeight(219, 220), 220);
});

test("poem field expands to fit all visually wrapped lines", () => {
  assert.equal(getPoemFieldHeight(485), 485);
  assert.equal(getPoemFieldHeight(485, 220), 485);
  assert.equal(getPoemFieldHeight(485.2, 220), 486);
});

test("invalid measurements fall back safely instead of collapsing the field", () => {
  assert.equal(getPoemFieldHeight(Number.NaN), 190);
  assert.equal(getPoemFieldHeight(300, Number.NaN), 300);
});

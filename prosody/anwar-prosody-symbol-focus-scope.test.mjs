import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const uiUrl = new URL("./anwar-prosody-ui.js", import.meta.url);
const quizUrl = new URL("./anwar-prosody-quiz.js", import.meta.url);

test("symbol magnification is installed only on the sixteen-meter reference library", async () => {
  const ui = await readFile(uiUrl, "utf8");
  assert.match(ui, /function installMeterLibrarySymbolFocus\(grid\)/u);
  assert.match(ui, /grid\.addEventListener\("click"/u);
  assert.match(ui, /\.meter-tile \.prosody-game-symbol/u);
  assert.match(ui, /installMeterLibrarySymbolFocus\(grid\)/u);

  const renderLoopEnd = ui.indexOf("grid.append(tile);");
  const installCall = ui.lastIndexOf("  installMeterLibrarySymbolFocus(grid);");
  assert.ok(renderLoopEnd >= 0 && installCall > renderLoopEnd,
    "the library cells must exist before keyboard accessibility is assigned");
});

test("game panel has no global symbol preview or focus interception", async () => {
  const quiz = await readFile(quizUrl, "utf8");
  assert.doesNotMatch(quiz, /prosody-symbol-focus|prepareGameSymbolFocus|symbolFocus\.open/u);
  assert.doesNotMatch(quiz, /panel\.addEventListener\(["']click["'][\s\S]{0,500}prosody-game-symbol/u);
  assert.doesNotMatch(quiz, /panel\.addEventListener\(["']keydown["'][\s\S]{0,500}prosody-game-symbol/u);
});

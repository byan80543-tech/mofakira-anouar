import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [controls, notebook, writing, instrumented, workflow] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/NativeTextAutoScrollController.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/AnwarKeyboardSmartToolsInstrumentedTest.kt"),
  read(".github/workflows/build-anwar-android.yml")
]);

assert.match(controls, /internal class NativeTextAutoScrollControls/);
assert.match(controls, /fun createToggleButton\(\)/);
assert.match(controls, /fun onImeVisible\(\)[\s\S]*?hidePanel\(\)[\s\S]*?controller\.stop\(\)/);
assert.match(controls, /fun hidePanel\(\)[\s\S]*?panel\.visibility = android\.view\.View\.GONE[\s\S]*?updateToggleButtons\(\)/);
const hidePanel = controls.slice(
  controls.indexOf("fun hidePanel()"),
  controls.indexOf("fun onImeVisible()")
);
assert.doesNotMatch(hidePanel, /controller\.stop\(\)/,
  "closing the inline panel must not stop the independent scrolling controller");
assert.match(controls, /إيقاف التمرير التلقائي/);
assert.match(controls, /actionButton\("■", "إيقاف التمرير التلقائي"\) \{ controller\.stop\(\) \}/);
assert.match(controls, /ضبط سرعة التمرير من 10 إلى 180/);
assert.match(controls, /NativeTextAutoScrollGlyphView/);

assert.doesNotMatch(notebook, /scrollControlBubble|scrollControlPanel|fun scrollControlAction/,
  "the old floating overlay and its stuck popup are removed from the primary notebook");
assert.match(notebook, /val autoScrollControls = NativeTextAutoScrollControls/);
assert.match(notebook, /editorRoot\.addView\(autoScrollControls\.panel/);
assert.match(notebook, /addDockAction\(writingRow, autoScrollControls\.createToggleButton\(\)\)/);
assert.match(notebook, /addCompactAction\(autoScrollControls\.createToggleButton\(\)\)/);
assert.match(notebook, /if \(imeVisible\) autoScrollControls\.onImeVisible\(\)/);
assert.match(notebook, /val header = FrameLayout\(this\)\.apply \{[\s\S]*?layoutDirection = View\.LAYOUT_DIRECTION_LTR/);
assert.match(notebook, /FrameLayout\.LayoutParams\(dp\(124\), dp\(44\), Gravity\.CENTER\)/,
  "the prosody action is centered independently of the shield action");
assert.match(notebook, /FrameLayout\.LayoutParams\(\s*dp\(40\), dp\(40\), Gravity\.END or Gravity\.CENTER_VERTICAL/);

assert.match(writing, /autoScrollController = NativeTextAutoScrollController\([\s\S]*?target = editorScroll/);
assert.match(writing, /autoScrollControls = NativeTextAutoScrollControls/);
assert.match(writing, /editorShell\.addView\(autoScrollControls\.panel/);
assert.match(writing, /add\(autoScrollControls\.createToggleButton\(\)\)/);
assert.match(writing, /addAction\(documentTools, autoScrollControls\.createToggleButton\(\)\)/);
assert.match(writing, /if \(imeVisible\) autoScrollControls\.onImeVisible\(\)/);
assert.match(writing, /override fun onPause\(\) \{[\s\S]*?autoScrollController\?\.stop\(\)/);
assert.match(writing, /override fun onDestroy\(\) \{[\s\S]*?autoScrollController\?\.dispose\(\)/);

assert.match(instrumented, /closingInlineAutoScrollToolsDoesNotStopTheRunningController/);
assert.match(instrumented, /Closing the controls must not stop automatic scrolling/);
assert.match(workflow, /name: Validate native Android auto-scroll controls and editor header layout/);
assert.match(workflow, /run: node scripts\/test-native-auto-scroll-controls\.mjs/);

console.log("Native auto-scroll tool-dock placement, independent close behavior, editor parity, and centered prosody header passed.");

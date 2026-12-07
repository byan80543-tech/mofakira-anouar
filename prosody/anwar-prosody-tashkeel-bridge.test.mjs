import test from "node:test";
import assert from "node:assert/strict";
import { prepareVersesWithTashkeel } from "./anwar-prosody-tashkeel-bridge.js";

test("the hidden bridge diacritizes unvocalized hemistichs before meter analysis", async () => {
  let calls = 0;
  const result = await prepareVersesWithTashkeel(
    [["كتب الشاعر", "ثم أتم البيت"]],
    async () => ({
      revision: "test-model",
      async diacritize(text) {
        calls += 1;
        return text === "كتب الشاعر" ? "كَتَبَ الشَّاعِرُ" : "ثُمَّ أَتَمَّ الْبَيْتَ";
      }
    })
  );
  assert.equal(calls, 2);
  assert.deepEqual(result.verses, [["كَتَبَ الشَّاعِرُ", "ثُمَّ أَتَمَّ الْبَيْتَ"]]);
  assert.equal(result.suggestions[0].status, "suggested");
  assert.equal(result.suggestions[0].changed, true);
  assert.equal(result.suggestions[0].usedForAnalysis, true);
});

test("the bridge leaves already-vocalized text untouched and does not load the model", async () => {
  let loaded = false;
  const source = [["مُتَفَاعِلُنْ", "مُتَفَاعِلُنْ"]];
  const result = await prepareVersesWithTashkeel(source, async () => {
    loaded = true;
    throw new Error("must not load");
  });
  assert.equal(loaded, false);
  assert.deepEqual(result.verses, source);
  assert.equal(result.suggestions[0].status, "already-vocalized");
  assert.equal(result.suggestions[0].usedForAnalysis, true);
});

test("model failure preserves the poet's original text for cautious review", async () => {
  const source = [["بيت غير مشكول", "شطر غير مشكول"]];
  const result = await prepareVersesWithTashkeel(source, async () => {
    throw new Error("offline");
  });
  assert.deepEqual(result.verses, source);
  assert.equal(result.suggestions[0].status, "unavailable");
  assert.equal(result.suggestions[0].originalSadr, source[0][0]);
  assert.equal(result.suggestions[0].usedForAnalysis, false);
});

test("an incomplete non-empty model output is not passed to the meter scanner", async () => {
  const source = [["كتب الشاعر", "ثم أتم البيت"]];
  const result = await prepareVersesWithTashkeel(source, async () => ({
    revision: "test-model",
    async diacritize(text) {
      return text === "كتب الشاعر" ? "كَتَبَ الشاعر" : "ثُمَّ أَتَمَّ الْبَيْتَ";
    }
  }));

  assert.equal(result.suggestions[0].status, "partial");
  assert.equal(result.suggestions[0].changed, true);
  assert.equal(result.suggestions[0].usedForAnalysis, false);
  assert.deepEqual(result.verses, source);
  assert.equal(result.suggestions[0].suggestedSadr, "كَتَبَ الشاعر");
  assert.match(result.suggestions[0].message, /لم يُستخدم/u);
});

test("a complete proposal is rejected atomically if the other hemistich remains incomplete", async () => {
  const source = [["مُتَفَاعِلُنْ", "كتب الشاعر"]];
  const result = await prepareVersesWithTashkeel(source, async () => ({
    revision: "test-model",
    async diacritize() {
      return "كَتَبَ الشاعر";
    }
  }));

  assert.equal(result.suggestions[0].status, "partial");
  assert.equal(result.suggestions[0].usedForAnalysis, false);
  assert.deepEqual(result.verses, source);
});

test("an empty model output cannot silently become a successful unchanged proposal", async () => {
  const source = [["كتب الشاعر", "ثم أتم البيت"]];
  const result = await prepareVersesWithTashkeel(source, async () => ({
    async diacritize() {
      return "";
    }
  }));

  assert.equal(result.suggestions[0].status, "partial");
  assert.equal(result.suggestions[0].usedForAnalysis, false);
  assert.deepEqual(result.verses, source);
});

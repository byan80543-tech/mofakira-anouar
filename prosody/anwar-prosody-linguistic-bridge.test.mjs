import test from "node:test";
import assert from "node:assert/strict";
import { prepareVersesWithTashkeel } from "./anwar-prosody-tashkeel-bridge.js";

test("the linguistic library reranks a real unvocalized Mutanabbi verse before scansion", async () => {
  const source = [[
    "إذا غامرت في شرف مروم",
    "فلا تقنع بما دون النجوم"
  ]];
  const expectedSadr = "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ";
  const expectedAjuz = "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ";
  const wrongSadr = "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٌ";
  const wrongAjuz = "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومُ";

  const result = await prepareVersesWithTashkeel(source, async () => ({
    revision: "test-model-with-competing-readings",
    async diacritizeCandidates(text) {
      return text === source[0][0]
        ? [
            { text: wrongSadr, score: -0.05 },
            { text: expectedSadr, score: -0.18 }
          ]
        : [
            { text: wrongAjuz, score: -0.05 },
            { text: expectedAjuz, score: -0.18 }
          ];
    }
  }));

  assert.equal(result.suggestions[0].modelTopSadr, wrongSadr);
  assert.equal(result.suggestions[0].modelTopAjuz, wrongAjuz);
  assert.equal(result.suggestions[0].suggestedSadr, expectedSadr);
  assert.equal(result.suggestions[0].suggestedAjuz, expectedAjuz);
  assert.equal(result.suggestions[0].usedForAnalysis, true);
  assert.ok(result.suggestions[0].linguisticEvidenceScore > 0);
  assert.deepEqual(result.verses, [[expectedSadr, expectedAjuz]]);
});

import test from "node:test";
import assert from "node:assert/strict";
import { prepareVersesWithTashkeel } from "./anwar-prosody-tashkeel-bridge.js";
import { analyzePoem } from "./anwar-prosody-engine.js";
import { scanHemistich } from "./anwar-prosody-scanner.js";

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

test("explicit sukun on عِنْدِي overrides a conflicting model vowel while missing marks are completed", async () => {
  const sadr = "أُمِّي أَجَلُّ وَأَعْلَى شَأْنُهَا عِنْدِي وَكتب";
  const proposedSadr = "أُمِّي أَجَلُّ وَأَعْلَى شَأْنُهَا عِنُدِي وَكَتَبَ";
  const expectedSadr = "أُمِّي أَجَلُّ وَأَعْلَى شَأْنُهَا عِنْدِي وَكَتَبَ";
  const ajuz = "مِنْ شَأْنِ رِيمٍ وَمِنْ لَيْلَى وَمِنْ هِنْدِ";

  const result = await prepareVersesWithTashkeel(
    [[sadr, ajuz]],
    async () => ({
      revision: "test-preserve-explicit-marks",
      async diacritize() {
        return proposedSadr;
      }
    })
  );

  assert.equal(result.suggestions[0].suggestedSadr, expectedSadr);
  assert.equal(result.verses[0][0], expectedSadr);
  assert.equal(result.suggestions[0].usedForAnalysis, true);
  assert.equal(result.suggestions[0].changed, true);
  assert.match(result.verses[0][0], /عِنْدِي/u);
  assert.doesNotMatch(result.verses[0][0], /عِنُدِي/u);
});

test("the bridge rejects a model proposal that changes the poet's Arabic letter sequence", async () => {
  const source = [["كتب الشاعر", "ثم أتم البيت"]];
  const result = await prepareVersesWithTashkeel(
    source,
    async () => ({
      revision: "test-no-letter-substitution",
      async diacritize(text) {
        return text === "كتب الشاعر" ? "قَتَبَ الشَّاعِرُ" : "ثُمَّ أَتَمَّ الْبَيْتَ";
      }
    })
  );

  assert.equal(result.suggestions[0].status, "partial");
  assert.equal(result.suggestions[0].usedForAnalysis, false);
  assert.deepEqual(result.verses, source);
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

test("the bridge selects the first complete candidate when the top-ranked reading is incomplete", async () => {
  const source = [["فيعني", "مُتَفَاعِلُنْ"]];
  const topIncomplete = "فَيعْنِي";
  const completeAlternative = "فَيَعْنِي";
  const result = await prepareVersesWithTashkeel(
    source,
    async () => ({
      revision: "test-complete-candidate-selection",
      async diacritizeCandidates() {
        return [
          { text: topIncomplete, score: -0.1 },
          { text: completeAlternative, score: -0.2 }
        ];
      }
    })
  );

  assert.equal(result.suggestions[0].modelTopSadr, topIncomplete);
  assert.equal(result.suggestions[0].suggestedSadr, completeAlternative);
  assert.equal(result.suggestions[0].selectedSadrRank, 2);
  assert.equal(result.suggestions[0].usedForAnalysis, true);
  assert.deepEqual(result.verses, [[completeAlternative, source[0][1]]]);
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


test("meter-guided alternatives surface a lower-ranked reading without replacing the model top proposal", async () => {
  const referenceSadr = "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ";
  const referenceAjuz = "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ";
  const sourceSadr = "إذَا غامرت في شرف مروم";
  const sourceAjuz = "فلا تقنع بما دون النجوم";
  const topSadr = "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٌ";
  const topAjuz = "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومُ";
  const result = await prepareVersesWithTashkeel(
    [[sourceSadr, sourceAjuz]],
    async () => ({
      revision: "test-nbest",
      async diacritize(text) {
        return text === sourceSadr ? topSadr : topAjuz;
      },
      async diacritizeCandidates(text) {
        return text === sourceSadr
          ? [
              { text: topSadr, score: -0.1 },
              { text: referenceSadr, score: -0.2 }
            ]
          : [
              { text: topAjuz, score: -0.1 },
              { text: referenceAjuz, score: -0.2 }
            ];
      }
    }),
    { rankCandidates: candidates => candidates }
  );

  assert.equal(result.verses[0][0], topSadr);
  assert.equal(result.verses[0][1], topAjuz);
  assert.ok(result.suggestions[0].meterGuidedAlternatives.some(item =>
    item.suggestedSadr === referenceSadr && item.suggestedAjuz === referenceAjuz
  ));
  assert.equal(result.suggestions[0].meterGuidedAlternatives[0].usedForAnalysis, true);
  assert.equal(result.suggestions[0].meterGuidedAlternatives[0].selectionBasis, "meter-guided-alternative");
});

test("unmarked final rawi selects the local model's moving qafiya alternative before ishba", async () => {
  const sadr = "مُتَفَاعِلُنْ";
  const sourceAjuz = "أخرجت من كيس دهقان";
  const pausedCandidate = "أَخْرَجَتْ مِنْ كِيسِ دِهْقَانْ";
  const wrongMovingCandidate = "أَخْرَجَتْ مِنْ كِيسِ دِهْقَانُ";
  const movingCandidate = "أَخْرَجَتْ مِنْ كِيسِ دِهْقَانِ";
  let requestedLimit = 0;
  const prepared = await prepareVersesWithTashkeel(
    [[sadr, sourceAjuz]],
    async () => ({
      revision: "test-qafiya-final-case",
      async diacritizeCandidates(text, options) {
        requestedLimit = options.limit;
        assert.equal(text, sourceAjuz);
        return [
          { text: pausedCandidate, score: -0.1 },
          { text: wrongMovingCandidate, score: -0.2 },
          { text: movingCandidate, score: -0.3 }
        ];
      }
    }),
    { rankCandidates: candidates => candidates }
  );

  const suggestion = prepared.suggestions[0];
  assert.equal(requestedLimit, 8);
  assert.equal(suggestion.modelTopAjuz, pausedCandidate);
  assert.equal(suggestion.suggestedAjuz, movingCandidate);
  assert.equal(suggestion.selectionBasis, "qafiya-moving-ending-candidate");
  assert.equal(suggestion.qafiyaEndingSelection.kind, "model-ranked-moving-rawi");
  assert.equal(suggestion.usedForAnalysis, true);

  const scan = scanHemistich(prepared.verses[0][1], { pauseAtEnd: false });
  const ishba = scan.readings.find(reading => reading.mode === "ishba");
  assert.ok(ishba, "the selected kasra must unlock a qafiya ishba reading");
  assert.deepEqual(
    ishba.trace.slice(-2).map(unit => [unit.letter, unit.bit, unit.reason]),
    [["ن", "1", "short-vowel"], ["ي", "0", "ishba-extension"]]
  );
});

test("an explicit poet sukun on the rawi is never replaced by a model moving candidate", async () => {
  const sourceAjuz = "أخرجت من كيس دِهْقَانْ";
  const pausedCandidate = "أَخْرَجَتْ مِنْ كِيسِ دِهْقَانْ";
  const movingCandidate = "أَخْرَجَتْ مِنْ كِيسِ دِهْقَانِ";
  const prepared = await prepareVersesWithTashkeel(
    [["مُتَفَاعِلُنْ", sourceAjuz]],
    async () => ({
      async diacritizeCandidates() {
        return [
          { text: pausedCandidate, score: -0.1 },
          { text: movingCandidate, score: -0.2 }
        ];
      }
    }),
    { rankCandidates: candidates => candidates }
  );

  assert.equal(prepared.suggestions[0].suggestedAjuz, pausedCandidate);
  assert.notEqual(prepared.suggestions[0].selectionBasis, "qafiya-moving-ending-candidate");
  assert.equal(prepared.verses[0][1].includes("دِهْقَانْ"), true);
});

test("the bridge remains compatible with a single-reading local model", async () => {
  const result = await prepareVersesWithTashkeel(
    [["كتب الشاعر", "ثم أتم البيت"]],
    async () => ({
      async diacritize(text) {
        return text === "كتب الشاعر" ? "كَتَبَ الشَّاعِرُ" : "ثُمَّ أَتَمَّ الْبَيْتَ";
      }
    })
  );
  assert.equal(result.suggestions[0].usedForAnalysis, true);
  assert.deepEqual(result.suggestions[0].meterGuidedAlternatives, []);
});


test("local tashkeel bridge preserves tanween alif and reaches the majzu Mutaqarib poem template", async () => {
  const source = [["بلى إن لي سيدا", "مواهبه أكثر"]];
  const prepared = await prepareVersesWithTashkeel(source, async () => ({
    revision: "test-mutaqarib-majzu",
    async diacritize(text) {
      return text === source[0][0]
        ? "بَلَى إِنَّ لِي سَيِّدًا"
        : "مَوَاهِبُهُ أَكْثَرُ";
    }
  }));

  assert.equal(prepared.suggestions[0].usedForAnalysis, true);
  const report = analyzePoem(prepared.verses);
  assert.equal(report.meterKey, "mutaqarib-majzu", report.message);
  assert.equal(report.meter, "مجزوء المتقارب");
});

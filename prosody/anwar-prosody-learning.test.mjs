import test from "node:test";
import assert from "node:assert/strict";
import {
  PROSODY_LEARNING_BOOKS,
  PROSODY_LEARNING_TOPICS,
  getProsodyLearningBook,
  getProsodyLearningBookIds,
  extractProsodyLearningCandidates,
  prepareProsodyBookIngestion,
  createMemoryProsodyLearningStore,
  createProsodyLearningEngine,
  parseProsodyBookPackage,
  auditProsodyBookPackage,
  fingerprintProsodySource
} from "./anwar-prosody-learning.js";
import { applyVerifiedProsodyKnowledge } from "./anwar-prosody-runtime-learning.js";

const sourceHash = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const page = "مقدمة في علم العروض\n\nيتألف الوزن الشعري من الأسباب والأوتاد والفواصل، وتتركب منها التفعيلات العشر. ويبحث هذا الفصل في بحر الطويل وصورته التامة والمجزوءة، ويذكر القبض في الحشو، مع الزحافات والعلل والقافية والتقطيع الشعري.";

test("the learning corpus is restricted to exactly the seven approved books", () => {
  assert.equal(PROSODY_LEARNING_BOOKS.length, 7);
  assert.equal(new Set(getProsodyLearningBookIds()).size, 7);
  assert.equal(getProsodyLearningBook("unknown-book"), null);
});

test("the seven source identifiers and book details remain stable", () => {
  assert.deepEqual(getProsodyLearningBookIds(), [
    "mizan-al-dhahab",
    "ahda-sabil",
    "ilm-al-arud-wa-alqafiya",
    "musiqat-al-shiir",
    "fann-al-taqti-al-shiri",
    "al-kafi-fi-al-arud-wa-alqawafi",
    "al-qistas-fi-ilm-al-arud"
  ]);
  assert.match(getProsodyLearningBook("mizan-al-dhahab").title, /ميزان الذهب/u);
  assert.match(getProsodyLearningBook("al-qistas-fi-ilm-al-arud").author, /الزمخشري/u);
});

test("unknown books are rejected before they can enter the corpus", async () => {
  await assert.rejects(
    prepareProsodyBookIngestion("another-book", [{ pageNumber: 1, text: page }]),
    /الكتب السبعة المحددة/u
  );
});

test("a page is indexed with its exact book, page, section and SHA-256 provenance", async () => {
  const prepared = await prepareProsodyBookIngestion("mizan-al-dhahab", [
    { pageNumber: 12, section: "مقدمات علم العروض", text: page }
  ]);
  assert.equal(prepared.pages.length, 1);
  assert.equal(prepared.pages[0].pageNumber, 12);
  assert.equal(prepared.pages[0].section, "مقدمات علم العروض");
  assert.match(prepared.pages[0].contentHash, /^[a-f0-9]{64}$/u);
  assert.ok(prepared.candidates.length > 0);
  assert.ok(prepared.candidates.every(candidate => candidate.bookId === "mizan-al-dhahab"));
  assert.ok(prepared.candidates.every(candidate => candidate.pageNumber === 12));
  assert.ok(prepared.candidates.every(candidate => candidate.status === "pending"));
});

test("candidate extraction classifies topics but never marks extracted text as verified", async () => {
  const prepared = await prepareProsodyBookIngestion("ahda-sabil", [
    { pageNumber: 8, text: page }
  ]);
  const ids = new Set(prepared.candidates.flatMap(candidate => candidate.topicIds));
  assert.ok(ids.has("foundations"));
  assert.ok(ids.has("meters"));
  assert.ok(ids.has("zihafat"));
  assert.ok(prepared.candidates.every(candidate => candidate.verification === null));
  const signals = prepared.candidates.find(candidate => candidate.topicIds.includes("meters"))?.studySignals;
  assert.ok(signals);
  assert.ok(signals.meters.includes("tawil"));
  assert.ok(signals.forms.includes("tam"));
  assert.ok(signals.forms.includes("majzu"));
  assert.ok(signals.rules.includes("القبض"));
  assert.equal(signals.extractionKind, "lexical-signals-not-semantic-understanding");
});

test("ingestion rejects empty, duplicate and invalid page records", async () => {
  await assert.rejects(prepareProsodyBookIngestion("mizan-al-dhahab", []), /لم تُقدَّم صفحات/u);
  await assert.rejects(
    prepareProsodyBookIngestion("mizan-al-dhahab", [
      { pageNumber: 1, text: page },
      { pageNumber: 1, text: page }
    ]),
    /تكرار رقم الصفحة/u
  );
  await assert.rejects(
    prepareProsodyBookIngestion("mizan-al-dhahab", [{ pageNumber: 0, text: page }]),
    /رقم صفحة غير صالح/u
  );
  await assert.rejects(
    prepareProsodyBookIngestion("mizan-al-dhahab", [{ pageNumber: 1, text: "قصير" }]),
    /فارغة أو قصيرة/u
  );
});

test("learning progress reports missing books instead of claiming they were read", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  const progress = await engine.getProgress();
  assert.equal(progress.approvedSourceCount, 7);
  assert.equal(progress.ingestedBookCount, 0);
  assert.equal(progress.totalPagesRead, 0);
  assert.equal(progress.books.length, 7);
  assert.ok(progress.books.every(book => book.status === "not-ingested"));
});

test("verified knowledge requires a reviewer, rationale and complete rule coordinates", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  await engine.ingestBookPages("mizan-al-dhahab", [{ pageNumber: 1, text: page }]);
  const [candidate] = await engine.getCandidateQueue({ bookId: "mizan-al-dhahab" });
  await assert.rejects(
    engine.assessCandidate(candidate.id, { status: "verified", reviewer: "مراجع", rationale: "صحيح" }),
    /تعليل علمي واضح/u
  );
  await assert.rejects(
    engine.assessCandidate(candidate.id, {
      status: "verified",
      reviewer: "مراجع",
      rationale: "تمت مقارنة القاعدة بنص الصفحة والشاهد المرتبط بها.",
      knowledge: {
        kind: "meter-rule",
        statement: "قاعدة تجريبية مكتملة الحقول.",
        meterKey: "unknown",
        footKey: "مفاعيلن",
        location: "hashw",
        change: "القبض"
      }
    }),
    /قاعدة البحر تحتاج/u
  );
});

test("book progress accumulates across page batches and counts replaced pages once", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  const first = await engine.ingestBookPages("mizan-al-dhahab", [
    { pageNumber: 1, text: page }
  ]);
  assert.equal(first.pagesRead, 1);

  const second = await engine.ingestBookPages("mizan-al-dhahab", [
    { pageNumber: 2, section: "البحور", text: page + "\n\nيتناول هذا الباب البحور وأوزانها وتفاصيل التفعيلات." }
  ]);
  assert.equal(second.pagesRead, 2);
  const progress = await engine.getProgress();
  const book = progress.books.find(item => item.bookId === "mizan-al-dhahab");
  assert.equal(book.pagesRead, 2);
  assert.equal(book.charactersIndexed, page.length + (page + "\n\nيتناول هذا الباب البحور وأوزانها وتفاصيل التفعيلات.").length);

  const replaced = await engine.ingestBookPages("mizan-al-dhahab", [
    { pageNumber: 1, text: page + "\n\nإضافة موثقة في الصفحة نفسها." }
  ]);
  assert.equal(replaced.pagesRead, 2);
  assert.equal(replaced.pagesAddedOrReplaced, 1);
  const allPages = await engine.getProgress();
  assert.equal(allPages.books.find(item => item.bookId === "mizan-al-dhahab").pagesRead, 2);
});

test("each successful page-ingestion batch publishes persisted progress exactly once", async () => {
  const previousDispatch = globalThis.dispatchEvent;
  const previousCustomEvent = globalThis.CustomEvent;
  const events = [];
  globalThis.CustomEvent = class {
    constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
  };
  globalThis.dispatchEvent = event => { events.push(event); return true; };
  try {
    const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
    const result = await engine.ingestBookPages("mizan-al-dhahab", [
      { pageNumber: 1, text: page }
    ], { edition: "طبعة اختبار", expectedPageCount: 2, sourceFingerprint: sourceHash });
    assert.equal(result.pagesRead, 1);
    assert.equal(events.length, 1);
    assert.equal(events[0].type, "anwar:prosody-learning-progress");
    assert.equal(events[0].detail.pagesRead, 1);
    assert.equal(events[0].detail.completionPercent, 50);
  } finally {
    if (previousDispatch === undefined) delete globalThis.dispatchEvent;
    else globalThis.dispatchEvent = previousDispatch;
    if (previousCustomEvent === undefined) delete globalThis.CustomEvent;
    else globalThis.CustomEvent = previousCustomEvent;
  }
});

test("verified entries keep provenance and remain proposals, not live grammar mutations", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  await engine.ingestBookPages("ahda-sabil", [{ pageNumber: 33, section: "الزحاف المفرد", text: page }]);
  const candidates = await engine.getCandidateQueue({ bookId: "ahda-sabil" });
  const candidate = candidates.find(item => item.topicIds.includes("zihafat"));
  assert.ok(candidate);

  const verified = await engine.assessCandidate(candidate.id, {
    status: "verified",
    reviewer: "مراجع عروض",
    rationale: "قورنت العبارة بأصل الصفحة وسياق الباب، وأثبتت دلالتها المحددة.",
    knowledge: {
      kind: "meter-rule",
      statement: "قاعدة تجريبية لاختبار مسار التوثيق قبل اعتمادها.",
      meterKey: "tawil",
      footKey: "مفاعيلن",
      location: "hashw",
      change: "القبض"
    }
  });
  assert.equal(verified.status, "verified");
  assert.equal(verified.pageNumber, 33);

  const snapshot = await engine.getVerifiedKnowledgeSnapshot();
  assert.equal(snapshot.verifiedKnowledge.length, 1);
  assert.equal(snapshot.verifiedKnowledge[0].source, "ahda-sabil");
  assert.equal(snapshot.verifiedKnowledge[0].pageNumber, 33);
  assert.equal(snapshot.activation, "verified-meter-rules-applied-at-runtime; phonetic-and-qafiya-study-only");
});

test("candidate queues can be filtered by the approved book and topic taxonomy", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  await engine.ingestBookPages("mizan-al-dhahab", [{ pageNumber: 2, text: page }]);
  const filtered = await engine.getCandidateQueue({ bookId: "mizan-al-dhahab", topicId: "foundations" });
  assert.ok(filtered.length > 0);
  assert.ok(filtered.every(candidate => candidate.topicIds.includes("foundations")));
  await assert.rejects(engine.getCandidateQueue({ topicId: "invented-topic" }), /موضوع التعلم غير معروف/u);
});

test("topic taxonomy is finite and each candidate topic belongs to it", async () => {
  assert.ok(PROSODY_LEARNING_TOPICS.length >= 10);
  const prepared = await prepareProsodyBookIngestion("fann-al-taqti-al-shiri", [
    { pageNumber: 5, text: page }
  ]);
  const known = new Set(PROSODY_LEARNING_TOPICS.map(topic => topic.id));
  for (const candidate of prepared.candidates) {
    for (const topicId of candidate.topicIds) assert.ok(known.has(topicId));
  }
});

test("binary source fingerprints are stable for ArrayBuffer and typed-array inputs", async () => {
  const bytes = new TextEncoder().encode("anwar-prosody-source");
  const fromView = await fingerprintProsodySource(bytes);
  const fromBuffer = await fingerprintProsodySource(bytes.buffer);
  assert.match(fromView, /^[a-f0-9]{64}$/u);
  assert.equal(fromView, fromBuffer);
});
test("book packages preserve edition metadata and reject page-number gaps during audit", () => {
  const pack = parseProsodyBookPackage({
    schemaVersion: 1, bookId: "mizan-al-dhahab", edition: "طبعة الاختبار", expectedPageCount: 3, sourceFingerprint: sourceHash,
    pages: [
      { pageNumber: 1, pageLabel: "أ", text: page },
      { pageNumber: 3, pageLabel: "1", section: "البحور", text: page + " وتختلف صور البحور في مواضع العروض والضرب." }
    ]
  });
  assert.equal(pack.pages[0].pageLabel, "أ");
  const audit = auditProsodyBookPackage(pack);
  assert.equal(audit.complete, false);
  assert.deepEqual(audit.missingPageNumbers, [2]);
  assert.equal(audit.status, "incomplete-or-needs-extraction-review");
});

test("book packages reject unapproved sources, duplicate pages and hidden empty pages", () => {
  assert.throws(() => parseProsodyBookPackage({ schemaVersion: 1, bookId: "outside-book", edition: "طبعة", expectedPageCount: 1, pages: [{ pageNumber: 1, text: page }] }), /الكتب السبعة المحددة/u);
  assert.throws(() => parseProsodyBookPackage({ schemaVersion: 1, bookId: "mizan-al-dhahab", edition: "طبعة", expectedPageCount: 1, sourceFingerprint: sourceHash, pages: [{ pageNumber: 1, text: page }, { pageNumber: 1, text: page }] }), /تكرر رقم الصفحة/u);
  assert.throws(() => parseProsodyBookPackage({ schemaVersion: 1, bookId: "mizan-al-dhahab", edition: "طبعة", expectedPageCount: 1, sourceFingerprint: sourceHash, pages: [{ pageNumber: 1, text: "" }] }), /لا تُخفِ الصفحة/u);
});

test("declared blank pages are retained in page coverage without being indexed as text", async () => {
  const prepared = await prepareProsodyBookIngestion("mizan-al-dhahab", [
    { pageNumber: 1, text: page }, { pageNumber: 2, isBlank: true, text: "" }
  ]);
  assert.equal(prepared.pages[1].isBlank, true);
  assert.equal(prepared.pages[1].characterCount, 0);
  assert.deepEqual(prepared.pages[1].extractionFindings, []);
});

test("incremental book-package ingestion never calls a partial edition complete", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  const first = await engine.ingestBookPages("mizan-al-dhahab", [{ pageNumber: 1, text: page }], { edition: "طبعة الاختبار", expectedPageCount: 2, sourceFingerprint: sourceHash });
  assert.equal(first.corpusStatus, "partial-or-needs-text-review");
  assert.deepEqual(first.missingPageNumbers, [2]);
  const final = await engine.ingestBookPages("mizan-al-dhahab", [{ pageNumber: 2, text: page + " ويتناول هذا الموضع القافية والروي والردف." }]);
  assert.equal(final.corpusStatus, "complete-pending-knowledge-review");
  assert.deepEqual(final.missingPageNumbers, []);
  const finalized = await engine.finalizeBookImport("mizan-al-dhahab");
  assert.equal(finalized.complete, true);
  assert.equal(finalized.canStartKnowledgeReview, true);
});

test("a book index refuses to mix editions or source fingerprints", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  await engine.ingestBookPages("mizan-al-dhahab", [{ pageNumber: 1, text: page }], { edition: "الطبعة الأولى", expectedPageCount: 2, sourceFingerprint: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" });
  await assert.rejects(engine.ingestBookPages("mizan-al-dhahab", [{ pageNumber: 2, text: page }], { edition: "الطبعة الثانية" }), /خلط طبعتين/u);
  await assert.rejects(engine.ingestBookPages("mizan-al-dhahab", [{ pageNumber: 2, text: page }], { sourceFingerprint: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" }), /بصمة ملف المصدر تغيرت/u);
});

test("the JSON book-package entry point returns an audit and complete corpus status", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  const result = await engine.ingestBookPackage({
    schemaVersion: 1, bookId: "ahda-sabil", edition: "طبعة الاختبار", expectedPageCount: 2, sourceFingerprint: sourceHash,
    pages: [
      { pageNumber: 1, text: page },
      { pageNumber: 2, text: page + " وفي هذا الباب تفصيل التفعيلات والعلل والقوافي." }
    ]
  });
  assert.equal(result.packageAudit.complete, true);
  assert.equal(result.corpusStatus, "complete-pending-knowledge-review");
  assert.equal(result.pagesRead, 2);
});

test("corpus audits detect repeated page text and reject malformed source fingerprints", () => {
  const duplicate = {
    schemaVersion: 1, bookId: "mizan-al-dhahab", edition: "طبعة الاختبار", expectedPageCount: 2, sourceFingerprint: sourceHash,
    pages: [{ pageNumber: 1, text: page }, { pageNumber: 2, text: page }]
  };
  const audit = auditProsodyBookPackage(duplicate);
  assert.equal(audit.complete, false);
  assert.deepEqual(audit.duplicateTextPages, [{ pageNumber: 2, duplicatesPageNumber: 1 }]);
  assert.throws(() => parseProsodyBookPackage({ ...duplicate, sourceFingerprint: "not-a-hash" }), /SHA-256/u);
});


test("verified meter knowledge accepts distinct full and majzu form identifiers", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  await engine.ingestBookPages("mizan-al-dhahab", [
    { pageNumber: 71, text: page },
    { pageNumber: 72, text: page + "\n\nصفحة ثانية لاختبار صورة البحر المجزوء." }
  ]);
  for (const [pageNumber, meterKey] of [[71, "kamil"], [72, "kamil-majzu"], [73, "wafir-majzu"]]) {
    if (pageNumber === 73) {
      await engine.ingestBookPages("mizan-al-dhahab", [
        { pageNumber, text: page + "\n\nصفحة ثالثة لصورة الوافر المجزوء." }
      ]);
    }
    const candidate = (await engine.getCandidateQueue({ bookId: "mizan-al-dhahab" }))
      .find(item => item.pageNumber === pageNumber);
    assert.ok(candidate, "candidate exists for page " + pageNumber);
    const verified = await engine.assessCandidate(candidate.id, {
      status: "verified",
      reviewer: "مراجع عروض",
      rationale: "تم التحقق من موضع القاعدة وصورة البحر وتفعيلته قبل اعتمادها.",
      knowledge: {
        kind: "meter-rule",
        statement: "قاعدة اختبارية مرتبطة بصورة البحر المحددة.",
        meterKey,
        footKey: "mutafailun",
        location: "darb",
        change: "الحذف"
      }
    });
    assert.equal(verified.verification.knowledge.meterKey, meterKey);
  }
});

test("phonetic rules require scoped conditions and source-linked examples, and stay out of the meter runtime", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  await engine.ingestBookPages("mizan-al-dhahab", [{ pageNumber: 14, section: "التقطيع والنطق", text: page }]);
  const [candidate] = await engine.getCandidateQueue({ bookId: "mizan-al-dhahab" });
  const baseDecision = {
    status: "verified",
    reviewer: "مراجع عروض",
    rationale: "قورنت القاعدة بنص الصفحة وسياق الشاهد، وحُفظت القراءة الأصلية للمقابلة.",
    knowledge: {
      kind: "phonetic-rule",
      statement: "قاعدة صوتية موضعية للاختبار ولا تفعل آليًا.",
      scope: "tashkeel",
      condition: "عند ورود الكلمة في هذا السياق المحدد",
      effect: "ترجيح قراءة التشكيل الموثقة",
      examples: [{ input: "كتب الشاعر", expected: "كَتَبَ الشَّاعِرُ", explanation: "شاهد توضيحي مرتبط بموضع الصفحة وسياقها." }]
    }
  };
  await assert.rejects(engine.assessCandidate(candidate.id, {
    ...baseDecision, knowledge: { ...baseDecision.knowledge, examples: [] }
  }), /تحتاج شاهدًا/u);
  const verified = await engine.assessCandidate(candidate.id, baseDecision);
  assert.equal(verified.status, "verified");
  assert.equal(verified.verification.knowledge.runtimePolicy, "study-only-until-dedicated-phonetic-engine");
  const snapshot = await engine.getVerifiedKnowledgeSnapshot();
  assert.equal(snapshot.verifiedKnowledge[0].knowledge.kind, "phonetic-rule");
  const result = applyVerifiedProsodyKnowledge({
    reasoning: { commonCandidates: [{ key: "tawil", name: "الطويل", sadr: { parses: [] }, ajuz: { parses: [] } }] }
  }, snapshot);
  assert.equal(result.learning.applicableRuleCount, 0);
  assert.deepEqual(result.reasoning.commonCandidates[0].learningEvidence, []);
});

test("qafiya rules require a recognized qafiya topic and at least one explained witness", async () => {
  const engine = createProsodyLearningEngine(createMemoryProsodyLearningStore());
  await engine.ingestBookPages("al-kafi-fi-al-arud-wa-alqawafi", [{ pageNumber: 20, section: "القافية", text: page }]);
  const [candidate] = await engine.getCandidateQueue({ bookId: "al-kafi-fi-al-arud-wa-alqawafi" });
  const knowledge = {
    kind: "qafiya-rule",
    statement: "قاعدة قافوية موضعية محفوظة للدراسة.",
    topic: "rawi",
    condition: "عند تحديد حرف الروي في البيت",
    effect: "تعيين الحرف الذي تبنى عليه القافية",
    examples: [{ input: "مثال شعري", expected: "حرف الروي", explanation: "تعليل تجريبي يوضح موضع الشاهد في الباب." }]
  };
  await assert.rejects(engine.assessCandidate(candidate.id, {
    status: "verified", reviewer: "مراجع", rationale: "تمت مراجعة موضع القاعدة وسياقها في المصدر.",
    knowledge: { ...knowledge, topic: "invented" }
  }), /بابًا محددًا/u);
  const verified = await engine.assessCandidate(candidate.id, {
    status: "verified", reviewer: "مراجع", rationale: "تمت مراجعة موضع القاعدة وسياقها في المصدر.",
    knowledge
  });
  assert.equal(verified.verification.knowledge.runtimePolicy, "study-only-until-dedicated-qafiya-engine");
});


test("runtime activation is limited to verified meter rules; phonetic and qafiya knowledge stays isolated", async () => {
  const candidate = {
    key: "tawil",
    name: "الطويل",
    sadr: { parses: [{ feet: [{ position: 2, base: "مفاعيلن", actual: "مفاعلن", rule: "القبض", positionKind: "hashw" }] }] },
    ajuz: { parses: [] }
  };
  const common = {
    approvedSourceIds: ["mizan-al-dhahab"],
    verifiedKnowledge: [
      {
        source: "mizan-al-dhahab",
        pageNumber: 42,
        knowledge: { kind: "meter-rule", meterKey: "tawil", footKey: "مفاعيلن", location: "hashw", change: "القبض", statement: "قاعدة عروضية موثقة." }
      },
      {
        source: "mizan-al-dhahab",
        pageNumber: 43,
        knowledge: { kind: "phonetic-rule", scope: "phonology", condition: "عند تحقق السياق الصوتي المحدد.", effect: "يتغير الوصل الصوتي.", statement: "قاعدة صوتية موثقة." }
      },
      {
        source: "mizan-al-dhahab",
        pageNumber: 44,
        knowledge: { kind: "qafiya-rule", topic: "rawi", condition: "عند ثبات حرف الروي في القصيدة.", effect: "يثبت حكم الروي.", statement: "قاعدة قافية موثقة." }
      }
    ]
  };
  const result = applyVerifiedProsodyKnowledge(
    { reasoning: { commonCandidates: [candidate] } },
    common
  );
  assert.equal(result.learning.verifiedKnowledgeCount, 3);
  assert.equal(result.learning.applicableRuleCount, 1);
  assert.equal(result.reasoning.commonCandidates[0].learningEvidence.length, 1);
  assert.equal(result.reasoning.commonCandidates[0].learningEvidence[0].pageNumber, 42);
});

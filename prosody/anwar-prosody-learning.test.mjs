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
  createProsodyLearningEngine
} from "./anwar-prosody-learning.js";

const page = "مقدمة في علم العروض\n\nيتألف الوزن الشعري من الأسباب والأوتاد والفواصل، وتتركب منها التفعيلات العشر. ويبحث هذا الفصل في البحور والزحافات والعلل والقافية والتقطيع الشعري.";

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
  assert.equal(snapshot.activation, "not-applied-to-runtime-grammar");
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

import test from "node:test";
import assert from "node:assert/strict";
import { PROSODY_STUDY_BOOK_COVERAGE, PROSODY_STUDY_ENTRIES, getProsodyStudyEntries, getProsodyStudyCoverage } from "./anwar-prosody-study-ledger.js";
import {
  getFreeProsodySources,
  getFreeProsodySource,
  assessVerseMeterForm,
  buildProsodyCritique,
  createProsodyStudyNote
} from "./anwar-prosody-mentor.js";

const catalog = [{ key: "tawil", name: "الطويل", feet: ["faulun", "mafailun", "faulun", "mafailun"] }];
const parse = count => ({ feet: Array.from({ length: count }, (_, i) => ({ position: i + 1 })) });
const candidate = (key, sadrCount, ajuzCount) => ({
  key,
  sadr: { parses: [parse(sadrCount)] },
  ajuz: { parses: [parse(ajuzCount)] }
});

test("free source list is limited to the seven approved books and carries rights cautions", () => {
  const sources = getFreeProsodySources();
  assert.equal(sources.length, 7);
  assert.equal(new Set(sources.map(item => item.bookId)).size, 7);
  assert.ok(sources.every(item => item.url.startsWith("https://")));
  assert.ok(sources.every(item => item.rights));
  assert.equal(getFreeProsodySource("unapproved"), null);
});

test("a base-template match is reported as a provisional complete form", () => {
  const result = assessVerseMeterForm(candidate("tawil", 4, 4), catalog);
  assert.equal(result.status, "tam-template");
  assert.equal(result.label, "تام بحسب قالب البحر الحالي");
  assert.equal(result.verified, false);
});

test("one fewer foot in both halves is only a provisional majzu candidate", () => {
  const result = assessVerseMeterForm(candidate("tawil", 3, 3), catalog);
  assert.equal(result.status, "majzu-potential");
  assert.equal(result.candidates[0], "مجزوء");
  assert.equal(result.verified, false);
});

test("declared catalog forms remain distinct in the form assessor", () => {
  const forms = [
    { key: "rajaz", name: "الرجز", form: "تام", feet: ["mustafilun", "mustafilun", "mustafilun"] },
    { key: "rajaz-majzu", name: "مجزوء الرجز", form: "مجزوء", feet: ["mustafilun", "mustafilun"] },
    { key: "rajaz-manhuk", name: "منهوك الرجز", form: "منهوك", feet: ["mustafilun"] }
  ];
  for (const meter of forms) {
    const result = assessVerseMeterForm(candidate(meter.key, meter.feet.length, meter.feet.length), forms);
    assert.equal(result.candidates[0], meter.form);
    assert.equal(result.label, meter.form + " بحسب قالب البحر الحالي");
    assert.equal(result.verified, false);
  }
  assert.equal(assessVerseMeterForm(candidate("rajaz", 3, 3), forms).status, "tam-template");
  assert.equal(assessVerseMeterForm(candidate("rajaz-majzu", 2, 2), forms).status, "majzu-template");
  assert.equal(assessVerseMeterForm(candidate("rajaz-manhuk", 1, 1), forms).status, "manhuk-template");
});

test("Mukhalla is distinguished from the cut-ending form of majzu Basit", () => {
  const forms = [
    { key: "basit-majzu", name: "مجزوء البسيط", form: "مجزوء", feet: ["mustafilun", "failun", "mustafilun"] },
    { key: "basit-mukhalla", name: "مخلع البسيط", form: "مخلع", feet: ["mustafilun", "failun", "faulun"] }
  ];
  const mukhalla = candidate("basit-mukhalla", 3, 3);
  mukhalla.sadr.parses[0].feet[2] = { base: "فعولن", rule: "سالمة" };
  mukhalla.ajuz.parses[0].feet[2] = { base: "فعولن", rule: "سالمة" };
  const mukhallaResult = assessVerseMeterForm(mukhalla, forms);
  assert.equal(mukhallaResult.status, "mukhalla-basit-template");
  assert.equal(mukhallaResult.label, "مخلع البسيط (فعولن لازمة في العروض والضرب)");

  const cutMajzu = candidate("basit-majzu", 3, 3);
  cutMajzu.sadr.parses[0].feet[2] = { base: "مفعولن", rule: "القطع" };
  cutMajzu.ajuz.parses[0].feet[2] = { base: "مفعولن", rule: "القطع" };
  const majzuResult = assessVerseMeterForm(cutMajzu, forms);
  assert.equal(majzuResult.status, "majzu-template");
  assert.equal(majzuResult.label, "مجزوء بحسب قالب البحر الحالي");
});

test("unclassified foot counts are not mislabeled as broken or manhuk", () => {
  const result = assessVerseMeterForm(candidate("tawil", 2, 2), catalog);
  assert.equal(result.status, "unclassified-form");
  assert.equal(result.candidates.length, 0);
  assert.match(result.note, /لا يكفي وحده/u);
});

test("critique distinguishes missing shared templates from a proven metrical break", () => {
  const analysis = { ready: true, identification: { candidates: [], nearMatches: [{ name: "الطويل", differences: [{ type: "missing-bit", actualIndex: 4 }] }] } };
  const result = buildProsodyCritique(analysis, analysis);
  assert.equal(result.status, "unmatched-needs-review");
  assert.match(result.verdict, /ليست إثباتًا للكسر/u);
  assert.equal(result.findings[0].description, "نقص صوتي يحتاج إلى مراجعة");
});

test("study notes preserve source location and cannot mutate active rules", () => {
  const note = createProsodyStudyNote({ bookId: "mizan-al-dhahab", pageNumber: 12, topicIds: ["meters"], claim: "تتغير صورة البحر بحسب موضع التفعيلة في الشطر." });
  assert.equal(note.status, "hypothesis-needs-review");
  assert.equal(note.canChangeRuntimeRules, false);
  assert.throws(() => createProsodyStudyNote({ bookId: "outside", pageNumber: 1, claim: "قاعدة عروضية طويلة بما يكفي" }), /الكتب السبعة/u);
});

test("the source-study ledger covers exactly the seven approved books", () => {
  const coverage = getProsodyStudyCoverage();
  assert.equal(coverage.length, 7);
  assert.deepEqual(new Set(coverage.map(item => item.bookId)), new Set([
    "mizan-al-dhahab", "ahda-sabil", "ilm-al-arud-wa-alqafiya",
    "musiqat-al-shiir", "fann-al-taqti-al-shiri",
    "al-kafi-fi-al-arud-wa-alqawafi", "al-qistas-fi-ilm-al-arud"
  ]));
  assert.equal(PROSODY_STUDY_BOOK_COVERAGE.length, 7);
});

test("all study claims retain book locators and remain excluded from runtime rules", () => {
  assert.ok(PROSODY_STUDY_ENTRIES.length >= 12);
  for (const entry of PROSODY_STUDY_ENTRIES) {
    assert.ok(PROSODY_STUDY_BOOK_COVERAGE.some(book => book.bookId === entry.bookId));
    assert.ok(entry.locator && entry.locator.type && (entry.locator.page || entry.locator.from || entry.locator.label));
    assert.ok(entry.sourceUrls.length > 0);
    assert.equal(entry.runtimeEligible, false);
    assert.match(entry.reviewStatus, /review|reconciliation|cross-check|contextual/u);
  }
});

test("study ledger filters by approved book, meter and topic without mutating source records", () => {
  const first = getProsodyStudyEntries({ meterKey: "tawil" });
  assert.ok(first.length >= 2);
  assert.ok(first.every(entry => entry.meterKey === "tawil"));
  const byBook = getProsodyStudyEntries({ bookId: "ilm-al-arud-wa-alqafiya" });
  assert.ok(byBook.length > 0 && byBook.every(entry => entry.bookId === "ilm-al-arud-wa-alqafiya"));
  const copy = getProsodyStudyEntries({ meterKey: "tawil" });
  copy[0].claim = "تعديل اختباري";
  assert.notEqual(getProsodyStudyEntries({ meterKey: "tawil" })[0].claim, "تعديل اختباري");
});

test("source registry points to readable text for the books where verified text access exists", () => {
  const ateeq = getFreeProsodySource("ilm-al-arud-wa-alqafiya");
  const fann = getFreeProsodySource("fann-al-taqti-al-shiri");
  assert.equal(ateeq.url, "https://turath.io/book/11298");
  assert.equal(fann.pages, 160);
  assert.match(fann.edition, /1962/u);
});

test("the free source catalog exposes the readable Qistas text without claiming redistribution rights", () => {
  const qistas = getFreeProsodySource("al-qistas-fi-ilm-al-arud");
  assert.equal(qistas.textAccessUrl, "https://turath.io/book/1008454");
  assert.equal(qistas.textPages, 144);
  assert.equal(qistas.alternateTextAccessUrl, "https://qurangallery.com/maktabah/book/658");
  assert.equal(qistas.alternateTextPages, 118);
  assert.match(qistas.rights, /text-redistribution-not-assumed/u);
});

test("the Mizan source keeps the alternate full-text edition and chapter count explicit", () => {
  const mizan = getFreeProsodySource("mizan-al-dhahab");
  assert.equal(mizan.textAccessUrl, "https://mizanalarab.com/kitab/mizan");
  assert.equal(mizan.textChapters, 72);
});

test("Ahdā Sabil Kamil evidence is linked to its printed page and remains unactivated", () => {
  const entry = getProsodyStudyEntries({ bookId: "ahda-sabil", meterKey: "kamil" })[0];
  assert.equal(entry.locator.page, 40);
  assert.match(entry.claim, /ثلاث أعاريض وتسعة أضرب/u);
  assert.match(entry.claim, /في مجزوئه تبقى تفعيلتان/u);
  assert.match(entry.claim, /صحيح ومقطوع ومذيل ومرفل/u);
  assert.equal(entry.runtimeEligible, false);
  assert.equal(entry.sourceUrls[0], "https://turath.io/book/10860?page=64");
});

test("Ateeq Kamil evidence records the printed majzu page and four darb families", () => {
  const entry = getProsodyStudyEntries({ bookId: "ilm-al-arud-wa-alqafiya", meterKey: "kamil" })
    .find(item => item.id === "ateeq-kamil-majzu-cadences-p61");
  assert.ok(entry);
  assert.equal(entry.locator.page, 61);
  assert.deepEqual(entry.scope.darb.slice(0, 4), ["صحيح", "صحيح مضمر", "مقطوع", "مقطوع مضمر"]);
  assert.equal(entry.runtimeEligible, false);
});

test("Kafi and Qistas expose exact-book OCR text tied to authoritative scans", () => {
  const kafi = getFreeProsodySource("al-kafi-fi-al-arud-wa-alqawafi");
  const qistas = getFreeProsodySource("al-qistas-fi-ilm-al-arud");
  assert.equal(kafi.textAccessUrl, "https://turath.io/book/1008464");
  assert.equal(kafi.textPages, 252);
  assert.match(kafi.textProvenance, /scan-is-authoritative/u);
  assert.equal(qistas.textAccessUrl, "https://turath.io/book/1008454");
  assert.equal(qistas.textPages, 144);
  assert.equal(qistas.alternateTextPages, 118);
});

test("Qistas chapter evidence covers structural rules while remaining pending scan review", () => {
  const entries = getProsodyStudyEntries({ bookId: "al-qistas-fi-ilm-al-arud" });
  assert.ok(entries.length >= 14);
  assert.ok(entries.every(entry => entry.runtimeEligible === false));
  const wafirSquare = entries.find(entry => entry.id === "qistas-wafir-hashw-and-endings");
  assert.equal(wafirSquare.reviewStatus, "source-attested-contextual-not-enabled");
  assert.equal(wafirSquare.locator.page, 76);
  assert.ok(entries.filter(entry => entry.id !== "qistas-wafir-hashw-and-endings")
    .every(entry => entry.reviewStatus === "source-attested-pending-scan-cross-check"));
  assert.ok(entries.some(entry => entry.meterKey === "khafif" && entry.scope.prohibited.includes("الطي")));
  assert.ok(entries.some(entry => entry.meterKey === "mujtath" && entry.scope.form === "مجزوء"));
  assert.ok(entries.some(entry => entry.meterKey === "rajaz" && entry.scope.forms.includes("منهوك")));
});
test("Qistas catalog keeps the chapter-level full-text cross-check separate from page-numbered OCR", () => {
  const qistas = getFreeProsodySource("al-qistas-fi-ilm-al-arud");
  assert.equal(qistas.fullTextCrossCheckUrl, "https://www.arabic-keyboard.info/books/ar/read-book/القسطاس-في-علم-العروض");
  assert.match(qistas.fullTextCrossCheckProvenance, /locator not established/u);
});

test("Wafir is compared across the approved Mizan, Ahdā Sabil, Ateeq and Qistas sources", () => {
  const entries = getProsodyStudyEntries({ meterKey: "wafir" });
  const books = new Set(entries.map(entry => entry.bookId));
  assert.ok(books.has("mizan-al-dhahab"));
  assert.ok(books.has("ahda-sabil"));
  assert.ok(books.has("ilm-al-arud-wa-alqafiya"));
  assert.ok(books.has("al-qistas-fi-ilm-al-arud"));
  const ateeq = entries.find(entry => entry.id === "ateeq-wafir-tam-and-majzu-cadences-p54-55");
  const qistas = entries.find(entry => entry.id === "qistas-wafir-hashw-and-endings");
  assert.ok(ateeq);
  assert.equal(ateeq.locator.from, 55);
  assert.equal(ateeq.locator.to, 57);
  assert.ok(qistas);
  assert.equal(qistas.locator.type, "printed-page");
  assert.equal(qistas.locator.page, 76);
  assert.equal(qistas.runtimeEligible, false);
  assert.ok(entries.every(entry => entry.runtimeEligible === false));
});


test("Qistas transcription audit covers all sixteen meter chapters without claiming scan verification", () => {
  const entries = getProsodyStudyEntries({ bookId: "al-qistas-fi-ilm-al-arud" });
  const expected = [
    "tawil", "madid", "basit", "wafir", "kamil", "hazaj", "rajaz", "ramal",
    "saree", "munsarih", "khafif", "mudari", "muqtadib", "mujtath",
    "mutaqarib", "mutadarik"
  ];
  const actual = [...new Set(entries.map(entry => entry.meterKey).filter(Boolean))].sort();
  assert.deepEqual(actual, [...expected].sort());
  for (const entry of entries) {
    assert.equal(entry.runtimeEligible, false);
    assert.equal(entry.transcriptionEvidence.sourceKind, "independent-full-text-transcription");
    assert.equal(entry.transcriptionEvidence.printedPageLocatorEstablished, false);
    assert.equal(entry.transcriptionEvidence.scanVerified, false);
    assert.equal(entry.transcriptionEvidence.sourceUrl, getFreeProsodySource("al-qistas-fi-ilm-al-arud").fullTextCrossCheckUrl);
    assert.equal(entry.transcriptionEvidence.locator.type, "web-line-range");
    assert.ok(entry.transcriptionEvidence.locator.startLine > 0);
    assert.ok(entry.transcriptionEvidence.locator.endLine >= entry.transcriptionEvidence.locator.startLine);
  }
});

test("Qistas study notes retain source disputes and position-sensitive restrictions", () => {
  const entries = getProsodyStudyEntries({ bookId: "al-qistas-fi-ilm-al-arud" });
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  assert.match(byId.get("qistas-tawil-arud-and-darb").claim, /للمفضل/u);
  assert.match(byId.get("qistas-hazaj-majzu-and-qabd-position").claim, /الزجاج/u);
  assert.equal(byId.get("qistas-mudari-majzu-muraqaba-and-kaf").scope.allowedPosition, "العروض فقط في فاع لاتن");
  assert.deepEqual(byId.get("qistas-munsarih-buildings-and-khabl-position").scope.prohibitedPositions, ["العروض", "الضرب"]);
  assert.equal(byId.get("qistas-basit-forms").scope.unresolvedHeading, "موضع فقرة المربع في التفريغ قبل تفصيل البسيط يحتاج إلى مقابلة الصورة");
  const wafirSquare = byId.get("qistas-wafir-hashw-and-endings");
  assert.equal(wafirSquare.reviewStatus, "source-attested-contextual-not-enabled");
  assert.equal(wafirSquare.locator.page, 76);
  assert.ok(entries.filter(entry => entry.id !== "qistas-wafir-hashw-and-endings")
    .every(entry => entry.reviewStatus === "source-attested-pending-scan-cross-check"));
});

test("the seven approved books retain the user's supplied reading and PDF entry points", () => {
  const expected = {
    "mizan-al-dhahab": ["https://ebook.univeyes.com/105252"],
    "ahda-sabil": ["https://perpustakaanislamdigital.com/pdf/bhs_2019_107.pdf", "https://ebook.univeyes.com/109916"],
    "ilm-al-arud-wa-alqafiya": ["https://www.noor-book.com/كتاب-علم-العروض-والقافية-pdf"],
    "musiqat-al-shiir": ["https://www.alukah.net/personal_pages/7/154977/موسيقى-الشعر-بين-الاتّباع-والابتداع-pdf/"],
    "fann-al-taqti-al-shiri": ["https://archive.org/download/taqtee3/445577.pdf", "https://ebook.univeyes.com/105851"],
    "al-kafi-fi-al-arud-wa-alqawafi": ["https://waqfeya.net/books/الكافي-في-العروض-والقوافي-التبريزي-ط-الخانجي-00c03e5411c34fc2aaa432a0d273a88b"],
    "al-qistas-fi-ilm-al-arud": ["https://shamela.ws/category/33"]
  };
  for (const [bookId, links] of Object.entries(expected)) {
    const source = getFreeProsodySource(bookId);
    assert.deepEqual(source.userSuppliedLinks, links);
  }
});

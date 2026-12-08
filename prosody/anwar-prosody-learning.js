/**
 * Anwar Prosody Learning Core
 *
 * The learner accepts corpus text only from the seven explicitly approved
 * books. It indexes passages locally, preserves page-level provenance, and
 * creates review candidates. No candidate can alter the active meter grammar
 * until it has an explicit, traceable verification record.
 */

export const PROSODY_LEARNING_VERSION = "1.1.0";
export const PROSODY_CORPUS_PACKAGE_SCHEMA = 1;
export const PROSODY_LEARNING_DB_NAME = "anwar-prosody-learning-v1";

export const PROSODY_LEARNING_BOOKS = Object.freeze([
  {
    id: "mizan-al-dhahab",
    title: "ميزان الذهب في صناعة شعر العرب",
    author: "أحمد الهاشمي",
    domains: ["foundations", "meters", "feet", "zihafat", "ilal", "qafiya", "scansion", "exercises"]
  },
  {
    id: "ahda-sabil",
    title: "أهدى سبيل إلى علمي الخليل العروض والقافية",
    author: "محمود مصطفى",
    domains: ["foundations", "meters", "feet", "zihafat", "ilal", "qafiya", "scansion", "exercises"]
  },
  {
    id: "ilm-al-arud-wa-alqafiya",
    title: "علم العروض والقافية",
    author: "عبد العزيز عتيق",
    domains: ["foundations", "meters", "feet", "zihafat", "ilal", "qafiya", "scansion", "exercises"]
  },
  {
    id: "musiqat-al-shiir",
    title: "موسيقى الشعر",
    catalogTitle: "موسيقى الشعر بين الاتباع والابتداع",
    author: "شعبان صلاح",
    domains: ["rhythm", "meters", "poetic-forms", "scansion"]
  },
  {
    id: "fann-al-taqti-al-shiri",
    title: "فن التقطيع الشعري",
    catalogTitle: "فن التقطيع الشعري والقافية",
    author: "صفاء خلوصي",
    domains: ["scansion", "qafiya", "meters", "exercises", "witnesses"]
  },
  {
    id: "al-kafi-fi-al-arud-wa-alqawafi",
    title: "الكافي في العروض والقوافي",
    author: "الخطيب التبريزي",
    domains: ["foundations", "meters", "feet", "zihafat", "ilal", "qafiya", "poetic-forms", "witnesses"]
  },
  {
    id: "al-qistas-fi-ilm-al-arud",
    title: "القسطاس في علم العروض",
    author: "الزمخشري",
    domains: ["foundations", "meters", "feet", "scansion", "poetic-forms", "witnesses"]
  }
]);

export const PROSODY_LEARNING_TOPICS = Object.freeze([
  { id: "foundations", label: "أصول العروض", pattern: /سبب|وتد|فاصلة|دائرة عروضية|دوائر الشعر|أسباب|أوتاد|فواصل/u },
  { id: "meters", label: "البحور", pattern: /بحر|البحور|الطويل|المديد|البسيط|الوافر|الكامل|الهزج|الرجز|الرمل|السريع|المنسرح|الخفيف|المضارع|المقتضب|المجتث|المتقارب|المتدارك/u },
  { id: "feet", label: "التفعيلات", pattern: /فعولن|مفاعيلن|مفاعلتن|فاعِلاتن|فاعلاتن|فاعلن|مستفعلن|متفاعلن|مفعولات|مستفع لن/u },
  { id: "zihafat", label: "الزحافات", pattern: /الزحاف|الخبن|الطي|القبض|الكف|الإضمار|الوقص|العصب|العقل|الخبل|الخزل|الشكل|النقص/u },
  { id: "ilal", label: "العلل", pattern: /العلة|العلل|الحذف|القطع|القصر|التذييل|التسبيغ|الحذذ|الصلم|الوقف|الكشف|الكسف/u },
  { id: "positions", label: "مواضع التفعيلات وصورها", pattern: /الحشو|العروض|الضرب|التام|المجزوء|المشطور|المنهوك|المخلع/u },
  { id: "rhythm", label: "الموسيقى والإيقاع", pattern: /موسيقى|إيقاع|نغم|جرس|ذوق|إيقاعي|الموسيقي/u },
  { id: "scansion", label: "التقطيع والنطق", pattern: /التقطيع|الكتابة العروضية|متحرك|ساكن|الوصل|الوقف|النطق|التقطيع الصوتي/u },
  { id: "qafiya", label: "القافية", pattern: /القافية|القوافي|الروي|الردف|التأسيس|الدخيل|الوصل|الخروج|المجرى|النفاذ|التوجيه|الإشباع|السناد/u },
  { id: "poetic-forms", label: "صور الشعر", pattern: /التصريع|التدوير|المجزوء|المشطور|المنهوك|الموشح|الدوبيت|الزجل/u },
  { id: "witnesses", label: "الشواهد والروايات", pattern: /شاهد|شواهد|بيت من الشعر|أبيات|رواية|الشاعر|أنشد|قال الشاعر/u },
  { id: "exercises", label: "التدريبات والتطبيق", pattern: /تمرين|تدريب|مثال|تطبيق|قطّع|قطع البيت|حلّل|وازن/u }
]);

const BOOK_BY_ID = new Map(PROSODY_LEARNING_BOOKS.map(book => [book.id, book]));
const TOPIC_BY_ID = new Map(PROSODY_LEARNING_TOPICS.map(topic => [topic.id, topic]));
const METER_KEYS = new Set([
  "tawil", "madid", "basit", "wafir", "wafir-majzu", "kamil", "kamil-majzu",
  "hazaj", "rajaz", "ramal", "saree", "munsarih", "khafif", "mudari",
  "muqtadib", "mujtath", "mutaqarib", "mutadarik"
]);
const LOCATIONS = new Set(["hashw", "arud", "darb"]);
const KNOWLEDGE_KINDS = new Set([
  "concept", "meter-form", "meter-rule", "phonetic-rule", "qafiya-rule", "poetic-form", "exercise", "witness"
]);

const clone = value => typeof structuredClone === "function"
  ? structuredClone(value)
  : JSON.parse(JSON.stringify(value));

function assertKnownBook(bookId) {
  if (!BOOK_BY_ID.has(bookId)) {
    throw new TypeError("مصدر التعلم غير معتمد؛ تقتصر المكتبة على الكتب السبعة المحددة.");
  }
  return BOOK_BY_ID.get(bookId);
}

function normalizePageText(value) {
  if (typeof value !== "string") throw new TypeError("نص الصفحة يجب أن يكون نصًا.");
  return value.normalize("NFC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/gu, "")
    .replace(/[\u200B-\u200F\uFEFF]/gu, "")
    .replace(/\r\n?/gu, "\n")
    .trim();
}

function inspectCorpusPage(page) {
  if (page.isBlank) return [];
  const text = normalizePageText(page.text || "");
  const findings = [];
  if (text.length < 10) findings.push("page-text-too-short");
  if (!/\p{Script=Arabic}/u.test(text)) findings.push("no-arabic-text");
  const replacementCount = (text.match(/[\uFFFD�□]/gu) || []).length;
  if (replacementCount > 0) findings.push("ocr-replacement-glyphs");
  const suspiciousCount = (text.match(/[�□]/gu) || []).length;
  if (text.length > 0 && suspiciousCount / text.length > 0.01) findings.push("high-ocr-noise");
  return [...new Set(findings)];
}

export function parseProsodyBookPackage(input) {
  let source = input;
  if (typeof input === "string") {
    try { source = JSON.parse(input); }
    catch { throw new TypeError("ملف حزمة الكتاب ليس JSON صالحًا."); }
  }
  if (!source || typeof source !== "object" || Array.isArray(source)) throw new TypeError("حزمة الكتاب يجب أن تكون كائنًا منظمًا.");
  if (source.schemaVersion !== PROSODY_CORPUS_PACKAGE_SCHEMA) throw new TypeError("إصدار بنية حزمة الكتاب غير مدعوم.");
  const book = assertKnownBook(source.bookId);
  const edition = String(source.edition || "").trim();
  if (edition.length < 2 || edition.length > 180) throw new TypeError("يلزم تحديد الطبعة أو النسخة التي يجري استيعابها.");
  const expectedPageCount = source.expectedPageCount;
  if (!Number.isSafeInteger(expectedPageCount) || expectedPageCount < 1 || expectedPageCount > 10000) throw new TypeError("عدد صفحات النسخة المتوقع غير صالح.");
  const sourceFingerprint = String(source.sourceFingerprint || "").trim();
  if (!/^[a-f0-9]{64}$/u.test(sourceFingerprint)) throw new TypeError("يلزم إرفاق بصمة SHA-256 لملف النسخة الأصلي.");
  if (!Array.isArray(source.pages) || source.pages.length === 0) throw new TypeError("حزمة الكتاب لا تحتوي على صفحات.");
  const seen = new Set();
  const pages = source.pages.map((page, index) => {
    if (!page || typeof page !== "object" || Array.isArray(page)) throw new TypeError("سجل الصفحة رقم " + (index + 1) + " غير صالح.");
    const pageNumber = page.pageNumber;
    if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || pageNumber > expectedPageCount) throw new TypeError("رقم صفحة خارج نطاق النسخة المتوقع.");
    if (seen.has(pageNumber)) throw new TypeError("تكرر رقم الصفحة داخل حزمة الكتاب.");
    seen.add(pageNumber);
    const isBlank = page.isBlank === true;
    const text = normalizePageText(page.text ?? "");
    if (!isBlank && text.length < 10) throw new TypeError("صفحة غير فارغة بلا نص كافٍ؛ لا تُخفِ الصفحة باعتبارها فارغة.");
    if (isBlank && text.length > 0) throw new TypeError("الصفحة الموسومة فارغة لا يجوز أن تحتوي نصًا.");
    return { pageNumber, pageLabel: String(page.pageLabel ?? pageNumber).trim().slice(0, 40), section: String(page.section || "").trim().slice(0, 180), text, isBlank };
  }).sort((a, b) => a.pageNumber - b.pageNumber);
  return { schemaVersion: PROSODY_CORPUS_PACKAGE_SCHEMA, bookId: book.id, bookTitle: book.title, author: book.author, edition, publisher: String(source.publisher || "").trim().slice(0, 180), publicationYear: String(source.publicationYear || "").trim().slice(0, 40), sourceFingerprint: String(source.sourceFingerprint || "").trim().slice(0, 128), expectedPageCount, pages };
}

export function auditProsodyBookPackage(input) {
  const pack = parseProsodyBookPackage(input);
  const present = new Set(pack.pages.map(page => page.pageNumber));
  const missingPageNumbers = [];
  for (let number = 1; number <= pack.expectedPageCount; number++) if (!present.has(number)) missingPageNumbers.push(number);
  const pageFindings = pack.pages.map(page => ({ pageNumber: page.pageNumber, findings: inspectCorpusPage(page) })).filter(item => item.findings.length > 0);
  const nonBlankPages = pack.pages.filter(page => !page.isBlank);
  const pagesWithoutArabic = pageFindings.filter(item => item.findings.includes("no-arabic-text")).map(item => item.pageNumber);
  const duplicateTextPages = [];
  const seenText = new Map();
  for (const page of nonBlankPages) {
    const normalized = normalizePageText(page.text).replace(/\s+/gu, " ");
    if (seenText.has(normalized)) duplicateTextPages.push({ pageNumber: page.pageNumber, duplicatesPageNumber: seenText.get(normalized) });
    else seenText.set(normalized, page.pageNumber);
  }
  const complete = missingPageNumbers.length === 0 && pageFindings.length === 0 && duplicateTextPages.length === 0 && nonBlankPages.length > 0;
  return { bookId: pack.bookId, edition: pack.edition, expectedPageCount: pack.expectedPageCount, suppliedPageCount: pack.pages.length, missingPageNumbers, pageFindings, pagesWithoutArabic, duplicateTextPages, complete, status: complete ? "complete-page-coverage-clean-text" : "incomplete-or-needs-extraction-review", note: "اكتمال الصفحات وفحص النص لا يثبتان صحة OCR أو صحة الفهم العلمي؛ يلزم تدقيق النص مقابل صور الصفحات ومراجعة المعرفة المستخلصة." };
}
function splitPassages(text) {
  const blocks = text.split(/\n\s*\n/gu).map(part => part.trim()).filter(Boolean);
  const sourceBlocks = blocks.length
    ? blocks
    : [text.replace(/\n+/gu, " ").trim()].filter(Boolean);
  const passages = [];
  for (const block of sourceBlocks) {
    if (block.length <= 2200) {
      passages.push(block);
      continue;
    }
    const sentences = block.split(/(?<=[.!؟؛])\s+/u).filter(Boolean);
    let current = "";
    for (const sentence of sentences) {
      if (current && (current.length + sentence.length + 1) > 2200) {
        passages.push(current.trim());
        current = "";
      }
      current += (current ? " " : "") + sentence;
    }
    if (current.trim()) passages.push(current.trim());
  }
  return passages;
}

function classifyPassage(text) {
  return PROSODY_LEARNING_TOPICS
    .filter(topic => topic.pattern.test(text))
    .map(topic => topic.id);
}

const STUDY_SIGNAL_TERMS = Object.freeze({
  meters: [
    ["tawil", "الطويل"], ["madid", "المديد"], ["basit", "البسيط"],
    ["wafir", "الوافر"], ["kamil", "الكامل"], ["hazaj", "الهزج"],
    ["rajaz", "الرجز"], ["ramal", "الرمل"], ["saree", "السريع"],
    ["munsarih", "المنسرح"], ["khafif", "الخفيف"], ["mudari", "المضارع"],
    ["muqtadib", "المقتضب"], ["mujtath", "المجتث"],
    ["mutaqarib", "المتقارب"], ["mutadarik", "المتدارك"], ["mutadarik", "الخبب"]
  ],
  forms: [
    ["tam", "التام"], ["majzu", "المجزوء"], ["majzu", "مجزوء"],
    ["mashtur", "المشطور"], ["mashtur", "مشطور"],
    ["manhuk", "المنهوك"], ["manhuk", "منهوك"],
    ["mukhalla", "المخلع"], ["mukhalla", "مخلع"]
  ],
  rules: [
    ["الخبن", "الخبن"], ["الطي", "الطي"], ["القبض", "القبض"],
    ["الكف", "الكف"], ["الإضمار", "الإضمار"], ["الوقص", "الوقص"],
    ["العصب", "العصب"], ["العقل", "العقل"], ["الخبل", "الخبل"],
    ["الحذف", "الحذف"], ["القطع", "القطع"], ["القصر", "القصر"],
    ["التذييل", "التذييل"], ["التسبيغ", "التسبيغ"], ["القطف", "القطف"]
  ],
  positions: [["hashw", "الحشو"], ["arud", "العروض"], ["darb", "الضرب"]],
  feet: ["فعولن", "مفاعيلن", "مفاعلتن", "فاعلاتن", "فاعلن", "مستفعلن", "متفاعلن", "مفعولات"]
});

function extractStudySignals(text) {
  const collect = entries => [...new Set(entries.filter(([, term]) => text.includes(term)).map(([key]) => key))];
  return {
    meters: collect(STUDY_SIGNAL_TERMS.meters),
    forms: collect(STUDY_SIGNAL_TERMS.forms),
    rules: collect(STUDY_SIGNAL_TERMS.rules),
    positions: collect(STUDY_SIGNAL_TERMS.positions),
    feet: STUDY_SIGNAL_TERMS.feet.filter(foot => text.includes(foot)),
    extractionKind: "lexical-signals-not-semantic-understanding",
    requiresContextReview: true
  };
}

async function sha256Hex(text, cryptoProvider = globalThis.crypto) {
  if (!cryptoProvider?.subtle || typeof TextEncoder === "undefined") {
    throw new Error("يتطلب فهرسة الكتب دعم SHA-256 في المتصفح أو بيئة التشغيل.");
  }
  const digest = await cryptoProvider.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function fingerprintProsodySource(sourceBytes, cryptoProvider = globalThis.crypto) {
  if (!cryptoProvider?.subtle) throw new Error("يتطلب توثيق ملف المصدر دعم SHA-256.");
  let bytes;
  if (sourceBytes instanceof ArrayBuffer) bytes = new Uint8Array(sourceBytes);
  else if (ArrayBuffer.isView(sourceBytes)) bytes = new Uint8Array(sourceBytes.buffer, sourceBytes.byteOffset, sourceBytes.byteLength);
  else throw new TypeError("مرر بايتات ملف المصدر أو ArrayBuffer لحساب بصمته.");
  const digest = await cryptoProvider.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export function getProsodyLearningBook(bookId) {
  const book = BOOK_BY_ID.get(bookId);
  return book ? clone(book) : null;
}

export function getProsodyLearningBookIds() {
  return PROSODY_LEARNING_BOOKS.map(book => book.id);
}

export function extractProsodyLearningCandidates({ bookId, pageNumber, section = "", text, contentHash }) {
  const book = assertKnownBook(bookId);
  if (!Number.isSafeInteger(pageNumber) || pageNumber < 1) {
    throw new TypeError("رقم الصفحة يجب أن يكون عددًا صحيحًا موجبًا.");
  }
  if (typeof contentHash !== "string" || !/^[a-f0-9]{64}$/u.test(contentHash)) {
    throw new TypeError("بصمة الصفحة غير صالحة.");
  }
  const normalized = normalizePageText(text);
  const passages = splitPassages(normalized);
  const candidates = [];

  passages.forEach((passage, index) => {
    if (passage.length < 28 || !/\p{Script=Arabic}/u.test(passage)) return;
    const topicIds = classifyPassage(passage);
    if (!topicIds.length) return;

    const id = bookId + ":p" + pageNumber + ":" + contentHash.slice(0, 16) + ":" + index;
    candidates.push({
      id,
      bookId,
      bookTitle: book.title,
      author: book.author,
      pageNumber,
      section: String(section || "").trim().slice(0, 180),
      passageIndex: index,
      topicIds,
      studySignals: extractStudySignals(passage),
      excerpt: passage,
      contentHash,
      status: "pending",
      verification: null,
      createdBy: "deterministic-topic-extractor"
    });
  });

  return candidates;
}

export async function prepareProsodyBookIngestion(bookId, pages, options = {}) {
  const book = assertKnownBook(bookId);
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new TypeError("لم تُقدَّم صفحات لقراءتها.");
  }
  const seenPages = new Set();
  const preparedPages = [];
  const candidates = [];
  let totalCharacters = 0;

  for (const inputPage of pages) {
    const pageNumber = inputPage?.pageNumber;
    if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || pageNumber > 100000) {
      throw new TypeError("يوجد رقم صفحة غير صالح في محتوى الكتاب.");
    }
    if (seenPages.has(pageNumber)) throw new TypeError("لا يجوز تكرار رقم الصفحة في الدفعة نفسها.");
    seenPages.add(pageNumber);

    const isBlank = inputPage.isBlank === true;
    const text = normalizePageText(inputPage.text ?? "");
    if (!isBlank && text.length < 10) throw new TypeError("إحدى الصفحات فارغة أو قصيرة أكثر من اللازم؛ يجب التصريح بالصفحة البيضاء صراحة.");
    if (isBlank && text.length > 0) throw new TypeError("الصفحة البيضاء المصرح بها لا يجوز أن تحتوي نصًا.");
    const contentHash = await sha256Hex(text, options.crypto);
    const page = {
      id: bookId + ":" + pageNumber,
      bookId,
      bookTitle: book.title,
      author: book.author,
      edition: String(options.edition || "").trim().slice(0, 180),
      pageNumber,
      pageLabel: String(inputPage.pageLabel ?? pageNumber).trim().slice(0, 40),
      section: String(inputPage.section || "").trim().slice(0, 180),
      isBlank,
      extractionFindings: inspectCorpusPage({ isBlank, text }),
      text,
      contentHash,
      characterCount: [...text].length,
      indexedBy: PROSODY_LEARNING_VERSION
    };
    preparedPages.push(page);
    totalCharacters += page.characterCount;
    candidates.push(...extractProsodyLearningCandidates({
      bookId,
      pageNumber,
      section: page.section,
      text,
      contentHash
    }));
  }

  return {
    bookId,
    bookTitle: book.title,
    author: book.author,
    pages: preparedPages,
    candidates,
    progress: {
      bookId,
      bookTitle: book.title,
      pageCount: preparedPages.length,
      totalCharacters,
      candidateCount: candidates.length,
      lastIndexedVersion: PROSODY_LEARNING_VERSION,
      status: "indexed-needs-knowledge-review"
    }
  };
}

export function createMemoryProsodyLearningStore() {
  const pages = new Map();
  const candidates = new Map();
  const progress = new Map();

  return {
    async commitIngestion(bundle) {
      const pageIds = new Set(bundle.pages.map(page => page.id));
      for (const [id, candidate] of candidates) {
        if (pageIds.has(candidate.bookId + ":" + candidate.pageNumber)) candidates.delete(id);
      }
      for (const page of bundle.pages) pages.set(page.id, clone(page));
      for (const candidate of bundle.candidates) candidates.set(candidate.id, clone(candidate));
      progress.set(bundle.progress.bookId, clone(bundle.progress));
    },
    async listPages(bookId) {
      return [...pages.values()].filter(item => !bookId || item.bookId === bookId).map(clone);
    },
    async listCandidates(bookId) {
      return [...candidates.values()].filter(item => !bookId || item.bookId === bookId).map(clone);
    },
    async getCandidate(id) {
      const candidate = candidates.get(id);
      return candidate ? clone(candidate) : null;
    },
    async updateCandidate(candidate) {
      if (!candidates.has(candidate.id)) throw new Error("عنصر التعلم غير موجود.");
      candidates.set(candidate.id, clone(candidate));
    },
    async updateProgress(item) {
      progress.set(item.bookId, clone(item));
    },
    async listProgress() {
      return [...progress.values()].map(clone);
    }
  };
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("تعذر قراءة قاعدة التعلم المحلية."));
  });
}

export function createIndexedDbProsodyLearningStore(indexedDBProvider = globalThis.indexedDB) {
  if (!indexedDBProvider?.open) throw new Error("التخزين المحلي المفهرس غير متاح في هذا المتصفح.");

  const dbPromise = new Promise((resolve, reject) => {
    const request = indexedDBProvider.open(PROSODY_LEARNING_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("pages")) db.createObjectStore("pages", { keyPath: "id" });
      if (!db.objectStoreNames.contains("candidates")) db.createObjectStore("candidates", { keyPath: "id" });
      if (!db.objectStoreNames.contains("progress")) db.createObjectStore("progress", { keyPath: "bookId" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("تعذر فتح قاعدة التعلم المحلية."));
    request.onblocked = () => reject(new Error("قاعدة التعلم المحلية مشغولة بتحديث سابق."));
  });

  async function readAll(storeName) {
    const db = await dbPromise;
    const transaction = db.transaction(storeName, "readonly");
    return requestResult(transaction.objectStore(storeName).getAll());
  }

  return {
    async commitIngestion(bundle) {
      const db = await dbPromise;
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(["pages", "candidates", "progress"], "readwrite");
        const pageStore = transaction.objectStore("pages");
        const candidateStore = transaction.objectStore("candidates");
        const pageIds = new Set(bundle.pages.map(page => page.id));
        const currentCandidates = candidateStore.getAll();

        currentCandidates.onsuccess = () => {
          for (const candidate of currentCandidates.result) {
            if (pageIds.has(candidate.bookId + ":" + candidate.pageNumber)) {
              candidateStore.delete(candidate.id);
            }
          }
          for (const page of bundle.pages) pageStore.put(page);
          for (const candidate of bundle.candidates) candidateStore.put(candidate);
          transaction.objectStore("progress").put(bundle.progress);
        };
        currentCandidates.onerror = () => transaction.abort();
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error("فشل حفظ صفحات التعلم."));
        transaction.onabort = () => reject(transaction.error || new Error("أُلغيت عملية حفظ صفحات التعلم."));
      });
    },
    async listPages(bookId) {
      return (await readAll("pages")).filter(item => !bookId || item.bookId === bookId);
    },
    async listCandidates(bookId) {
      return (await readAll("candidates")).filter(item => !bookId || item.bookId === bookId);
    },
    async getCandidate(id) {
      const db = await dbPromise;
      const transaction = db.transaction("candidates", "readonly");
      return requestResult(transaction.objectStore("candidates").get(id));
    },
    async updateCandidate(candidate) {
      const db = await dbPromise;
      await new Promise((resolve, reject) => {
        const transaction = db.transaction("candidates", "readwrite");
        transaction.objectStore("candidates").put(candidate);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error("تعذر تحديث مراجعة المعرفة."));
        transaction.onabort = () => reject(transaction.error || new Error("أُلغيت مراجعة المعرفة."));
      });
    },
    async updateProgress(item) {
      const db = await dbPromise;
      await new Promise((resolve, reject) => {
        const transaction = db.transaction("progress", "readwrite");
        transaction.objectStore("progress").put(item);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error("تعذر حفظ تقدم قراءة الكتاب."));
        transaction.onabort = () => reject(transaction.error || new Error("أُلغيت عملية حفظ تقدم القراءة."));
      });
    },
    async listProgress() {
      return readAll("progress");
    }
  };
}

const PHONETIC_RULE_SCOPES = new Set(["tashkeel", "phonology", "morphology", "syntax", "prosodic-pronunciation"]);
const QAFIYA_RULE_TOPICS = new Set(["rawi", "ridf", "taasis", "dakhil", "wasl", "khuruj", "majra", "nafadh", "tawjih", "sinad", "general"]);

function normalizeKnowledgeExamples(value, kind) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 8) {
    throw new TypeError("المعرفة الصوتية أو القافوية تحتاج شاهدًا واحدًا إلى ثمانية شواهد موثقة.");
  }
  return value.map((example, index) => {
    if (!example || typeof example !== "object" || Array.isArray(example)) {
      throw new TypeError("الشاهد رقم " + (index + 1) + " غير صالح.");
    }
    const input = String(example.input || "").trim();
    const expected = String(example.expected || "").trim();
    const explanation = String(example.explanation || "").trim();
    if (input.length < 2 || expected.length < 2 || explanation.length < 10) {
      throw new TypeError("كل شاهد يحتاج نصًا أصليًا وقراءة متوقعة وتعليلًا يوضح وجه الاستدلال.");
    }
    return { input: input.slice(0, 240), expected: expected.slice(0, 240), explanation: explanation.slice(0, 500) };
  });
}

function validateKnowledgeRecord(candidate, decision) {
  if (!decision || !["verified", "rejected"].includes(decision.status)) {
    throw new TypeError("قرار المراجعة يجب أن يكون verified أو rejected.");
  }
  const reviewer = String(decision.reviewer || "").trim();
  const rationale = String(decision.rationale || "").trim();
  if (reviewer.length < 2 || rationale.length < 20) {
    throw new TypeError("يلزم اسم مراجِع وتعليل علمي واضح لا يقل عن 20 حرفًا.");
  }

  if (decision.status === "rejected") {
    return { status: "rejected", reviewer, rationale, knowledge: null };
  }

  const knowledge = decision.knowledge;
  if (!knowledge || !KNOWLEDGE_KINDS.has(knowledge.kind)) {
    throw new TypeError("نوع المعرفة المعتمدة غير معروف.");
  }
  const statement = String(knowledge.statement || "").trim();
  if (statement.length < 12 || statement.length > 1200) {
    throw new TypeError("صياغة المعرفة المعتمدة يجب أن تتراوح بين 12 و1200 حرف.");
  }
  const normalizedKnowledge = {
    kind: knowledge.kind,
    statement,
    meterKey: knowledge.meterKey || null,
    footKey: knowledge.footKey || null,
    location: knowledge.location || null,
    change: knowledge.change || null,
    scope: knowledge.scope || null,
    condition: knowledge.condition || null,
    effect: knowledge.effect || null,
    topic: knowledge.topic || null,
    examples: null
  };
  if (knowledge.kind === "meter-rule") {
    if (!METER_KEYS.has(normalizedKnowledge.meterKey)
      || typeof normalizedKnowledge.footKey !== "string"
      || !normalizedKnowledge.footKey.trim()
      || !LOCATIONS.has(normalizedKnowledge.location)
      || typeof normalizedKnowledge.change !== "string"
      || !normalizedKnowledge.change.trim()) {
      throw new TypeError("قاعدة البحر تحتاج بحرًا وتفعيلة وموضعًا وتغييرا محددة.");
    }
  } else if (knowledge.kind === "phonetic-rule") {
    if (!PHONETIC_RULE_SCOPES.has(normalizedKnowledge.scope)
      || typeof normalizedKnowledge.condition !== "string" || normalizedKnowledge.condition.trim().length < 10
      || typeof normalizedKnowledge.effect !== "string" || normalizedKnowledge.effect.trim().length < 8) {
      throw new TypeError("القاعدة الصوتية تحتاج مجالًا محددًا وشرط تطبيق وأثرًا لغويًا واضحًا.");
    }
    normalizedKnowledge.examples = normalizeKnowledgeExamples(knowledge.examples, knowledge.kind);
    normalizedKnowledge.runtimePolicy = "study-only-until-dedicated-phonetic-engine";
  } else if (knowledge.kind === "qafiya-rule") {
    if (!QAFIYA_RULE_TOPICS.has(normalizedKnowledge.topic)
      || typeof normalizedKnowledge.condition !== "string" || normalizedKnowledge.condition.trim().length < 10
      || typeof normalizedKnowledge.effect !== "string" || normalizedKnowledge.effect.trim().length < 8) {
      throw new TypeError("قاعدة القافية تحتاج بابًا محددًا وشرطًا وأثرًا واضحين.");
    }
    normalizedKnowledge.examples = normalizeKnowledgeExamples(knowledge.examples, knowledge.kind);
    normalizedKnowledge.runtimePolicy = "study-only-until-dedicated-qafiya-engine";
  }
  return { status: "verified", reviewer, rationale, knowledge: normalizedKnowledge };
}

export function createProsodyLearningEngine(store = createIndexedDbProsodyLearningStore()) {
  for (const method of ["commitIngestion", "listPages", "listCandidates", "getCandidate", "updateCandidate", "listProgress", "updateProgress"]) {
    if (typeof store?.[method] !== "function") throw new TypeError("مخزن التعلم لا يطبق العقد المطلوب: " + method);
  }

  return Object.freeze({
    async ingestBookPages(bookId, pages, options = {}) {
      assertKnownBook(bookId);
      const prior = (await store.listProgress()).find(item => item.bookId === bookId);
      const edition = String(options.edition ?? prior?.edition ?? "").trim().slice(0, 180);
      const expectedPageCount = options.expectedPageCount ?? prior?.expectedPageCount ?? null;
      const sourceFingerprint = String(options.sourceFingerprint ?? prior?.sourceFingerprint ?? "").trim().slice(0, 128);
      if (expectedPageCount !== null && (!Number.isSafeInteger(expectedPageCount) || expectedPageCount < 1 || expectedPageCount > 10000)) throw new TypeError("عدد صفحات النسخة المتوقع غير صالح.");
      if (Number.isSafeInteger(expectedPageCount) && edition.length < 2) throw new TypeError("لا يمكن إعلان اكتمال نسخة بلا تعريف واضح لطبعتها.");
      if (Number.isSafeInteger(expectedPageCount) && !/^[a-f0-9]{64}$/u.test(sourceFingerprint)) throw new TypeError("يلزم تثبيت بصمة SHA-256 لملف النسخة قبل استيعابها كاملة.");
      if (sourceFingerprint && !/^[a-f0-9]{64}$/u.test(sourceFingerprint)) throw new TypeError("بصمة ملف المصدر يجب أن تكون SHA-256 بصيغة سداسية.");
      if (Number.isSafeInteger(expectedPageCount) && pages.some(page => page.pageNumber > expectedPageCount)) throw new TypeError("إحدى الصفحات تتجاوز العدد المعلن لصفحات النسخة.");
      if (prior?.edition && edition && prior.edition !== edition) throw new Error("لا يجوز خلط طبعتين من الكتاب في فهرس واحد؛ ابدأ مجموعة استيعاب مستقلة للطبعة الجديدة.");
      if (prior?.expectedPageCount && expectedPageCount && prior.expectedPageCount !== expectedPageCount) throw new Error("عدد صفحات النسخة لا يطابق بيان الاستيعاب السابق.");
      if (prior?.sourceFingerprint && sourceFingerprint && prior.sourceFingerprint !== sourceFingerprint) throw new Error("بصمة ملف المصدر تغيرت؛ لا تخلط صفحات من ملفين مختلفين.");
      const bundle = await prepareProsodyBookIngestion(bookId, pages, { ...options, edition });
      await store.commitIngestion(bundle);
      const [allPages, allCandidates] = await Promise.all([store.listPages(bookId), store.listCandidates(bookId)]);
      const missingPageNumbers = Number.isSafeInteger(expectedPageCount)
        ? Array.from({ length: expectedPageCount }, (_, index) => index + 1).filter(number => !allPages.some(page => page.pageNumber === number))
        : [];
      const extractionFindings = allPages.filter(page => (page.extractionFindings || []).length > 0)
        .map(page => ({ pageNumber: page.pageNumber, findings: page.extractionFindings }));
      const seenPageText = new Map();
      const duplicateTextPages = [];
      for (const page of allPages.filter(item => !item.isBlank)) {
        const normalized = normalizePageText(page.text).replace(/\s+/gu, " ");
        if (seenPageText.has(normalized)) duplicateTextPages.push({ pageNumber: page.pageNumber, duplicatesPageNumber: seenPageText.get(normalized) });
        else seenPageText.set(normalized, page.pageNumber);
      }
      const complete = Number.isSafeInteger(expectedPageCount) && allPages.length === expectedPageCount && missingPageNumbers.length === 0
        && extractionFindings.length === 0 && duplicateTextPages.length === 0 && allPages.some(page => !page.isBlank);
      const cumulativeProgress = {
        bookId, bookTitle: bundle.bookTitle, edition: edition || null, expectedPageCount,
        sourceFingerprint: sourceFingerprint || null, pageCount: allPages.length,
        totalCharacters: allPages.reduce((sum, page) => sum + page.characterCount, 0),
        candidateCount: allCandidates.length, missingPageNumbers, extractionFindings, duplicateTextPages,
        completionPercent: Number.isSafeInteger(expectedPageCount)
          ? Math.round((allPages.length / expectedPageCount) * 1000) / 10 : null,
        corpusStatus: complete ? "complete-pending-knowledge-review"
          : Number.isSafeInteger(expectedPageCount) ? "partial-or-needs-text-review" : "extent-not-verified",
        lastIndexedVersion: PROSODY_LEARNING_VERSION, status: "indexed-needs-knowledge-review"
      };
      await store.updateProgress(cumulativeProgress);
      // Publish only persisted corpus-page progress; analyzing poems is not reading a book.
      if (typeof globalThis.dispatchEvent === "function" && typeof globalThis.CustomEvent === "function") {
        globalThis.dispatchEvent(new globalThis.CustomEvent("anwar:prosody-learning-progress", {
          detail: { bookId, pagesRead: cumulativeProgress.pageCount, expectedPageCount: cumulativeProgress.expectedPageCount, completionPercent: cumulativeProgress.completionPercent }
        }));
      }
      return {
        bookId, bookTitle: bundle.bookTitle, pagesRead: cumulativeProgress.pageCount,
        pagesAddedOrReplaced: bundle.pages.length, expectedPageCount, missingPageNumbers,
        completionPercent: cumulativeProgress.completionPercent, corpusStatus: cumulativeProgress.corpusStatus,
        extractionFindings, duplicateTextPages, charactersIndexed: cumulativeProgress.totalCharacters,
        knowledgeCandidates: cumulativeProgress.candidateCount, status: cumulativeProgress.status
      };
    },

    async ingestBookPackage(input) {
      const pack = parseProsodyBookPackage(input);
      const audit = auditProsodyBookPackage(pack);
      const result = await this.ingestBookPages(pack.bookId, pack.pages, {
        edition: pack.edition, expectedPageCount: pack.expectedPageCount, sourceFingerprint: pack.sourceFingerprint
      });
      return { ...result, packageAudit: audit };
    },

    async finalizeBookImport(bookId) {
      assertKnownBook(bookId);
      const progress = await this.getProgress();
      const book = progress.books.find(item => item.bookId === bookId);
      return { bookId, complete: book.corpusStatus === "complete-pending-knowledge-review",
        corpusStatus: book.corpusStatus, pagesRead: book.pagesRead, expectedPageCount: book.expectedPageCount,
        missingPageNumbers: book.missingPageNumbers, extractionFindings: book.extractionFindings,
        canStartKnowledgeReview: book.corpusStatus === "complete-pending-knowledge-review" };
    },

    async getProgress() {
      const stored = await store.listProgress();
      const byId = new Map(stored.map(item => [item.bookId, item]));
      const books = PROSODY_LEARNING_BOOKS.map(book => {
        const progress = byId.get(book.id);
        return {
          bookId: book.id,
          title: book.title,
          author: book.author,
          pagesRead: progress?.pageCount ?? 0,
          charactersIndexed: progress?.totalCharacters ?? 0,
          knowledgeCandidates: progress?.candidateCount ?? 0,
          edition: progress?.edition ?? null,
          expectedPageCount: progress?.expectedPageCount ?? null,
          missingPageNumbers: progress?.missingPageNumbers ?? [],
          extractionFindings: progress?.extractionFindings ?? [],
          duplicateTextPages: progress?.duplicateTextPages ?? [],
          completionPercent: progress?.completionPercent ?? null,
          corpusStatus: progress?.corpusStatus ?? "not-imported",
          status: progress?.status ?? "not-ingested"
        };
      });
      return {
        approvedSourceCount: PROSODY_LEARNING_BOOKS.length,
        ingestedBookCount: books.filter(book => book.pagesRead > 0).length,
        totalPagesRead: books.reduce((sum, book) => sum + book.pagesRead, 0),
        totalCharactersIndexed: books.reduce((sum, book) => sum + book.charactersIndexed, 0),
        pendingCandidates: (await store.listCandidates()).filter(item => item.status === "pending").length,
        verifiedCandidates: (await store.listCandidates()).filter(item => item.status === "verified").length,
        books
      };
    },

    async getCandidateQueue({ bookId, topicId, status } = {}) {
      if (bookId) assertKnownBook(bookId);
      if (topicId && !TOPIC_BY_ID.has(topicId)) throw new TypeError("موضوع التعلم غير معروف.");
      return (await store.listCandidates(bookId))
        .filter(item => !topicId || item.topicIds.includes(topicId))
        .filter(item => !status || item.status === status)
        .sort((a, b) => a.bookId.localeCompare(b.bookId) || a.pageNumber - b.pageNumber || a.passageIndex - b.passageIndex);
    },

    async assessCandidate(candidateId, decision) {
      const current = await store.getCandidate(candidateId);
      if (!current) throw new Error("لم يُعثر على موضع المعرفة المطلوب مراجعته.");
      const verification = validateKnowledgeRecord(current, decision);
      const updated = {
        ...current,
        status: verification.status,
        verification: {
          reviewer: verification.reviewer,
          rationale: verification.rationale,
          knowledge: verification.knowledge
        }
      };
      await store.updateCandidate(updated);
      return clone(updated);
    },

    async getVerifiedKnowledgeSnapshot() {
      const verified = (await store.listCandidates())
        .filter(item => item.status === "verified" && item.verification?.knowledge)
        .map(item => ({
          id: item.id,
          source: item.bookId,
          pageNumber: item.pageNumber,
          section: item.section,
          contentHash: item.contentHash,
          topics: item.topicIds,
          knowledge: item.verification.knowledge,
          reviewer: item.verification.reviewer,
          rationale: item.verification.rationale
        }));
      return {
        version: PROSODY_LEARNING_VERSION,
        approvedSourceIds: getProsodyLearningBookIds(),
        verifiedKnowledge: verified,
        activation: "verified-meter-rules-applied-at-runtime; phonetic-and-qafiya-study-only",
        safetyNote: "قواعد البحر الموثقة فقط تمر إلى المطابقة الحية مع إحالاتها؛ القواعد الصوتية والقافوية تبقى للدراسة حتى بناء محركين مستقلين واختبارهما واعتماد إصدارهما."
      };
    }
  });
}

export async function initializeProsodyLearningEngine(options = {}) {
  const indexedDBProvider = options.indexedDB ?? globalThis.indexedDB;
  if (!indexedDBProvider?.open) {
    return { available: false, engine: null, reason: "indexeddb-unavailable" };
  }
  const store = createIndexedDbProsodyLearningStore(indexedDBProvider);
  const engine = createProsodyLearningEngine(store);
  const progress = await engine.getProgress();
  return { available: true, engine, progress };
}

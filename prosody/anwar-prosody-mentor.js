/**
 * Free-access source registry and cautious prosodic mentorship helpers.
 * Free access is not treated as a redistribution license.
 */

export {
  PROSODY_STUDY_LEDGER_VERSION,
  PROSODY_STUDY_BOOK_COVERAGE,
  PROSODY_STUDY_ENTRIES,
  getProsodyStudyEntries,
  getProsodyStudyCoverage
} from "./anwar-prosody-study-ledger.js";

export const PROSODY_FREE_SOURCES = Object.freeze([
  { bookId: "mizan-al-dhahab", title: "ميزان الذهب في صناعة شعر العرب", author: "أحمد الهاشمي", url: "https://www.khizanat.com/book/ahmad-hashimi-mizan-dhahab", userSuppliedLinks: ["https://ebook.univeyes.com/105252"], textAccessUrl: "https://mizanalarab.com/kitab/mizan", textChapters: 72, scanOcrUrl: "https://turath.io/book/1008459", scanOcrPages: 179, scanOcrProvenance: "machine-extracted-from-scans; scan-is-authoritative", access: "free-readable-text-and-scan-ocr", rights: "openiti-cc-by-nc-sa-4.0-listed; alternate-text-cc-by-4.0-listed; scanned-edition-rights-not-confirmed", pages: 34 },
  { bookId: "ahda-sabil", title: "أهدى سبيل إلى علمي الخليل العروض والقافية", author: "محمود مصطفى", url: "https://turath.io/book/10860", userSuppliedLinks: ["https://perpustakaanislamdigital.com/pdf/bhs_2019_107.pdf", "https://ebook.univeyes.com/109916"], access: "free-reading-and-pdf", rights: "edition-rights-not-confirmed", pages: 136 },
  { bookId: "ilm-al-arud-wa-alqafiya", title: "علم العروض والقافية", author: "عبد العزيز عتيق", url: "https://turath.io/book/11298", userSuppliedLinks: ["https://www.noor-book.com/كتاب-علم-العروض-والقافية-pdf"], access: "free-readable-text-and-scan", rights: "edition-rights-not-confirmed", pages: 211 },
  { bookId: "musiqat-al-shiir", title: "موسيقى الشعر بين الاتباع والابتداع", author: "شعبان صلاح", url: "https://www.alukah.net/personal_pages/7/154977/", userSuppliedLinks: ["https://www.alukah.net/personal_pages/7/154977/موسيقى-الشعر-بين-الاتّباع-والابتداع-pdf/"], access: "free-pdf-and-browser-reading", rights: "author-page-says-personal-use-on-noor; redistribution-not-confirmed", pages: 424 },
  { bookId: "fann-al-taqti-al-shiri", title: "فن التقطيع الشعري والقافية", author: "صفاء خلوصي", url: "https://trath.lisanarb.com/2019/10/pdf_68.html", userSuppliedLinks: ["https://archive.org/download/taqtee3/445577.pdf", "https://ebook.univeyes.com/105851"], access: "free-pdf-listed", rights: "edition-rights-not-confirmed", edition: "طبعة الزعيم، 1962", pages: 160 },
  { bookId: "al-kafi-fi-al-arud-wa-alqawafi", title: "الكافي في العروض والقوافي", author: "الخطيب التبريزي", url: "https://waqfeya.net/books/الكافي-في-العروض-والقوافي-التبريزي-ط-الخانجي-00c03e5411c34fc2aaa432a0d273a88b", userSuppliedLinks: ["https://waqfeya.net/books/الكافي-في-العروض-والقوافي-التبريزي-ط-الخانجي-00c03e5411c34fc2aaa432a0d273a88b"], textAccessUrl: "https://turath.io/book/1008464", textPages: 252, textProvenance: "machine-extracted-from-scans; scan-is-authoritative", access: "free-pdf-and-ocr-text", rights: "original-text-public-domain; edited-edition-rights-not-confirmed; text-redistribution-not-assumed", pages: 252 },
  { bookId: "al-qistas-fi-ilm-al-arud", title: "القسطاس في علم العروض", author: "الزمخشري", url: "https://waqfeya.net/books/القسطاس-في-علم-العروض/7a1341d65c294a3b9d2867463f7c9fa0", userSuppliedLinks: ["https://shamela.ws/category/33"], textAccessUrl: "https://turath.io/book/1008454", textPages: 144, textProvenance: "machine-extracted-from-scans; scan-is-authoritative", alternateTextAccessUrl: "https://qurangallery.com/maktabah/book/658", alternateTextPages: 118, alternateTextProvenance: "shamela-transcription; printed-page numbering", fullTextCrossCheckUrl: "https://www.arabic-keyboard.info/books/ar/read-book/القسطاس-في-علم-العروض", fullTextCrossCheckProvenance: "full-text transcription; printed-page locator not established", access: "free-pdf-and-multiple-text-transcriptions", rights: "original-text-public-domain; edited-edition-rights-not-confirmed; text-redistribution-not-assumed", pages: 144 }
]);

const clone = value => JSON.parse(JSON.stringify(value));

export function getFreeProsodySources() {
  return PROSODY_FREE_SOURCES.map(clone);
}

export function getFreeProsodySource(bookId) {
  const source = PROSODY_FREE_SOURCES.find(item => item.bookId === bookId);
  return source ? clone(source) : null;
}

function firstParse(candidate) {
  return candidate?.parses?.[0] ?? null;
}

/**
 * The current scanner catalog describes one hemistich's base template.
 * This function reports structural candidates only; it never certifies a
 * form unless the relevant form rule has been verified against a source page.
 */
export function assessVerseMeterForm(candidate, meterCatalog) {
  const meter = meterCatalog?.find(item => item.key === candidate?.key);
  const sadr = firstParse(candidate?.sadr);
  const ajuz = firstParse(candidate?.ajuz);
  if (!meter || !sadr || !ajuz) {
    return { status: "insufficient-structure", label: "الصورة العروضية غير محسومة", candidates: [], verified: false };
  }

  const baseCount = meter.feet.length;
  const sadrCount = sadr.feet?.length ?? 0;
  const ajuzCount = ajuz.feet?.length ?? 0;
  if (!sadrCount || !ajuzCount) {
    return { status: "insufficient-structure", label: "الصورة العروضية غير محسومة", candidates: [], verified: false };
  }

  if (candidate.key === "basit-mukhalla") {
    const sadrEnding = sadr.feet?.at(-1);
    const ajuzEnding = ajuz.feet?.at(-1);
    const fixedFaulun = sadrEnding?.base === "فعولن" && sadrEnding.rule === "سالمة"
      && ajuzEnding?.base === "فعولن" && ajuzEnding.rule === "سالمة";
    if (sadrCount === 3 && ajuzCount === 3 && fixedFaulun) {
      return {
        status: "mukhalla-basit-template",
        label: "مخلع البسيط (فعولن لازمة في العروض والضرب)",
        candidates: ["مخلع"],
        baseFootCountPerHemistich: baseCount,
        observedFootCounts: { sadr: sadrCount, ajuz: ajuzCount },
        verified: false,
        note: "هذا قالب المخلع المستقل: مستفعلن فاعلن فعولن في كل شطر؛ لا تخلطه بمجزوء البسيط ذي الضرب مفعولن."
      };
    }
  }

  if (sadrCount === baseCount && ajuzCount === baseCount) {
    const declaredForm = meter.form || "تام";
    const statusByForm = {
      "تام": "tam-template",
      "مجزوء": "majzu-template",
      "منهوك": "manhuk-template",
      "مشطور": "shatr-template"
    };
    return {
      status: statusByForm[declaredForm] || "declared-form-template",
      label: declaredForm + " بحسب قالب البحر الحالي",
      candidates: [declaredForm],
      baseFootCountPerHemistich: baseCount,
      observedFootCounts: { sadr: sadrCount, ajuz: ajuzCount },
      verified: false,
      note: (meter.formNote ? meter.formNote + " " : "") + "وصف بنيوي بحسب صورة القالب المسجلة؛ يلزم مراجعته مع باب صور البحر في الكتب المعتمدة."
    };
  }

  if (sadrCount === baseCount - 1 && ajuzCount === baseCount - 1) {
    return {
      status: "majzu-potential",
      label: "صورة مجزوءة من حيث عدد التفعيلات",
      candidates: ["مجزوء"],
      baseFootCountPerHemistich: baseCount,
      observedFootCounts: { sadr: sadrCount, ajuz: ajuzCount },
      verified: false,
      note: "لا يعتمد الحكم بالتجزئة إلا إذا ثبت جوازها لهذا البحر في مصدر موثق."
    };
  }

  return {
    status: "unclassified-form",
    label: "صورة تحتاج إلى مراجعة",
    candidates: [],
    baseFootCountPerHemistich: baseCount,
    observedFootCounts: { sadr: sadrCount, ajuz: ajuzCount },
    verified: false,
    note: "اختلاف عدد التفعيلات عن القالب الأساس لا يكفي وحده لتسمية المشطور أو المنهوك أو الحكم بالكسر."
  };
}

/**
 * Builds a diagnostic critique without turning a failed template match into
 * a definitive broken-meter verdict.
 */
export function buildProsodyCritique(sadrAnalysis, ajuzAnalysis) {
  if (!sadrAnalysis?.ready || !ajuzAnalysis?.ready) {
    return {
      status: "needs-vocalization",
      title: "يلزم استكمال الضبط",
      findings: [],
      verdict: "لا يصدر حكم بالكسر قبل استكمال التشكيل والنطق."
    };
  }

  const sadrCandidates = sadrAnalysis.identification?.candidates ?? [];
  const ajuzCandidates = ajuzAnalysis.identification?.candidates ?? [];
  const common = sadrCandidates.filter(left => ajuzCandidates.some(right => right.key === left.key));
  if (common.length) {
    return {
      status: "shared-meter-candidates",
      title: "لم يظهر كسر قاطع في المطابقة الحالية",
      findings: [],
      verdict: "توجد بحور مشتركة؛ تبقى مراجعة الزحافات والعلل والرواية وصورة البحر ضرورية."
    };
  }

  const summarize = (side, analysis) => (analysis.identification?.nearMatches ?? [])
    .slice(0, 2)
    .flatMap(match => (match.differences ?? []).slice(0, 5).map(diff => ({
      side,
      meter: match.name,
      type: diff.type,
      position: (diff.actualIndex ?? diff.expectedIndex ?? 0) + 1,
      description: diff.type === "extra-bit" ? "زيادة صوتية تحتاج إلى مراجعة"
        : diff.type === "missing-bit" ? "نقص صوتي يحتاج إلى مراجعة"
          : "اختلاف في الحركة أو السكون"
    })));
  const findings = [...summarize("الصدر", sadrAnalysis), ...summarize("العجز", ajuzAnalysis)];
  return {
    status: "unmatched-needs-review",
    title: "لم يظهر بحر مشترك في القوالب المغطاة",
    findings,
    verdict: "هذه نتيجة تشخيصية وليست إثباتًا للكسر؛ قد يكون السبب ضبطًا أو رواية أو صورة بحر غير مغطاة. لا يعتمد النقد النهائي إلا بعد مراجعة القواعد الموثقة."
  };
}

export function createProsodyStudyNote({ bookId, pageNumber, topicIds = [], claim, evidence = "" }) {
  if (!getFreeProsodySource(bookId)) throw new TypeError("لا يقبل سجل التعلم إلا الكتب السبعة المحددة.");
  if (!Number.isSafeInteger(pageNumber) || pageNumber < 1) throw new TypeError("يلزم رقم صفحة صحيح.");
  const statement = String(claim ?? "").trim();
  if (statement.length < 12) throw new TypeError("الملاحظة العلمية قصيرة ولا تكفي للمراجعة.");
  return {
    bookId,
    pageNumber,
    topicIds: [...new Set(topicIds)],
    claim: statement,
    evidence: String(evidence ?? "").trim(),
    status: "hypothesis-needs-review",
    canChangeRuntimeRules: false
  };
}

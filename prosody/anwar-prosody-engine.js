/**
 * Public reasoning layer for the Anwar Prosody Engine.
 *
 * The scanner supplies deterministic patterns. This layer explains the
 * evidence, separates exact matches from possible interpretations, and
 * summarizes poem-level agreement without turning heuristic scores into
 * claims of metrical certainty.
 */
import {
  normalizeProsodyInput,
  scanHemistich,
  identifyMeters,
  analyzeHemistich as scanAnalyzeHemistich,
  analyzeVerse as scanAnalyzeVerse,
  FOOT_CATALOG,
  METER_CATALOG
} from "./anwar-prosody-scanner.js?v=20261215-basit-default-cadence-1";
import { getMeterAestheticNote, PROSODY_RULE_SOURCES } from "./anwar-meter-grammar.js";
import { assessVerseMeterForm, buildProsodyCritique } from "./anwar-prosody-mentor.js";

export {
  normalizeProsodyInput as normalizeArabicText,
  scanHemistich,
  identifyMeters,
  FOOT_CATALOG,
  METER_CATALOG,
  PROSODY_RULE_SOURCES
};

/**
 * Definitions are explanatory. Whether a change is licensed in a particular
 * meter, foot position, ʿarud, or darb must still be checked against that
 * meter's complete grammar; the present matcher does not claim that coverage.
 */
export const PROSODY_RULE_GUIDE = Object.freeze({
  "سالمة": {
    family: "الصورة الأصلية",
    explanation: "جاءت التفعيلة على صورتها الأساسية في القالب.",
    note: "المطابقة الأساسية لا تغني عن مراجعة النطق والسياق."
  },
  "الخبن": {
    family: "زحاف مفرد",
    explanation: "حذف الساكن الثاني من السبب.",
    note: "لا يُقبل إلا في التفعيلات والمواضع التي يجيزهما البحر."
  },
  "الطي": {
    family: "زحاف مفرد",
    explanation: "حذف الساكن الرابع من التفعيلة.",
    note: "تختلف مواضع جوازه باختلاف البحر والتفعيلة."
  },
  "القبض": {
    family: "زحاف مفرد",
    explanation: "حذف الساكن الخامس من التفعيلة.",
    note: "يجب التحقق من التفعيلة والموضع العروضي."
  },
  "الكف": {
    family: "زحاف مفرد",
    explanation: "حذف الساكن السابع من التفعيلة.",
    note: "ليس تغييرًا عامًا لكل تفعيلة."
  },
  "الإضمار": {
    family: "زحاف مفرد",
    explanation: "تسكين المتحرك الثاني من التفعيلة.",
    note: "من أشهر مواضعه تفعيلة متفاعلن في الكامل."
  },
  "الوقص": {
    family: "زحاف مفرد",
    explanation: "حذف المتحرك الثاني من التفعيلة.",
    note: "وروده قليل، ولا يُعمّم على جميع البحور."
  },
  "العصب": {
    family: "زحاف مفرد",
    explanation: "تسكين المتحرك الخامس من التفعيلة.",
    note: "من أشهر مواضعه مفاعلتن في الوافر."
  },
  "العقل": {
    family: "زحاف مفرد",
    explanation: "حذف المتحرك الخامس من التفعيلة.",
    note: "يجب التحقق من موضعه في البحر."
  },
  "الخبل": {
    family: "زحاف مزدوج",
    explanation: "اجتماع الخبن والطي في التفعيلة.",
    note: "لا يُقبل إلا في التفعيلات والمواضع التي يجيزهما نظام البحر."
  },
  "الخزل": {
    family: "زحاف مزدوج",
    explanation: "اجتماع الإضمار والطي في التفعيلة.",
    note: "ينبغي مراجعة صورته في البحر قبل اعتماد التحليل."
  },
  "القطع": {
    family: "علة نقص",
    explanation: "حذف ساكن الوتد المجموع الأخير وإسكان ما قبله.",
    note: "في الرجز التام يقع القطع في الضرب: مستفعلن ← مستفعلْ. وفي مجزوء الكامل له صور ومواضع أخرى موثقة على حدة."
  },
  "التذييل": {
    family: "علة زيادة",
    explanation: "زيادة حرف ساكن على آخر الوتد المجموع.",
    note: "في مجزوء الكامل تتحول متفاعلن إلى متفاعلان في الضرب المذيل."
  },
  "الترفيل": {
    family: "علة زيادة",
    explanation: "زيادة سبب خفيف على ما آخره وتد مجموع.",
    note: "في مجزوء الكامل تتحول متفاعلن إلى متفاعلاتن في الضرب المرفل."
  },
  "الإضمار والقطع": {
    family: "زحاف مع علة",
    explanation: "إضمار متفاعلن مع وقوع القطع في الضرب المقطوع من مجزوء الكامل.",
    note: "لا يقبل الضرب المقطوع هنا الوقص أو الخزل."
  },
  "الخبن والقطع": {
    family: "زحاف مع علة",
    explanation: "اجتماع الخبن والقطع في مستفعلن؛ يسميه القسطاس المكبول، وصورته متفعلْ.",
    note: "ورد هذا الوجه في مشطور الرجز عند القسطاس، ولا يُنقل إلى الرجز التام أو مجزوئه."
  },
  "التشعيث": {
    family: "تغيير في الوتد",
    explanation: "حذف أول الوتد المجموع من فاعلاتن؛ وتُنقل صورته إلى فالاتن أو مفعولن.",
    note: "في الخفيف يثبت في الضرب، ولا يفعّل في العروض إلا مع التصريع الموثق."
  },
  "الخبن والقصر": {
    family: "زحاف مع علة",
    explanation: "خبن مستفعِ لن ثم قصر آخرها، فتؤول في مجزوء الخفيف إلى فعولن.",
    note: "صورة مخصوصة بضرب مجزوء الخفيف؛ لا تُنقل إلى عروضه أو إلى التام."
  },
  "الإضمار والتذييل": {
    family: "زحاف مع زيادة",
    explanation: "إضمار متفاعلن مع تذييل الضرب بزيادة ساكن.",
    note: "هذه الصورة خاصة بضرب مجزوء الكامل المذيل."
  },
  "الإضمار والترفيل": {
    family: "زحاف مع زيادة",
    explanation: "إضمار متفاعلن ثم ترفيل الضرب بزيادة سبب خفيف.",
    note: "هذه الصورة خاصة بضرب مجزوء الكامل المرفل."
  },
  "الوقص والتذييل": {
    family: "زحاف مع علة زيادة",
    explanation: "حذف المتحرك الثاني من متفاعلن ثم تذييل الضرب بزيادة ساكن.",
    note: "صورة موقوص مذيل منصوص عليها في القسطاس ضمن ضرب مجزوء الكامل المربع."
  },
  "الخزل والتذييل": {
    family: "زحاف مزدوج مع علة زيادة",
    explanation: "اجتماع الإضمار والطي في متفاعلن ثم تذييل الضرب بزيادة ساكن.",
    note: "صورة مخزول مذيل منصوص عليها في القسطاس ضمن ضرب مجزوء الكامل المربع."
  },
  "الوقص والترفيل": {
    family: "زحاف مع علة زيادة",
    explanation: "حذف المتحرك الثاني من متفاعلن ثم ترفيل الضرب بزيادة سبب خفيف.",
    note: "صورة موقوص مرفل منصوص عليها في القسطاس ضمن ضرب مجزوء الكامل المربع."
  },
  "الخزل والترفيل": {
    family: "زحاف مزدوج مع علة زيادة",
    explanation: "اجتماع الإضمار والطي في متفاعلن ثم ترفيل الضرب بزيادة سبب خفيف.",
    note: "صورة مخزول مرفل منصوص عليها في القسطاس ضمن ضرب مجزوء الكامل المربع."
  },
  "الشكل": {
    family: "زحاف مزدوج",
    explanation: "اجتماع الخبن والكف في التفعيلة.",
    note: "ليس من التغييرات المطلقة في جميع البحور."
  },
  "النقص": {
    family: "زحاف مزدوج",
    explanation: "اجتماع العصب والكف في التفعيلة.",
    note: "يتطلب التحقق من التفعيلة وموضعها."
  },
  "الحذف (قيد التوثيق)": {
    family: "علة قيد التوثيق",
    explanation: "إسقاط السبب الخفيف من آخر التفعيلة.",
    note: "لا تُعتمد إلا بعد فحص العروض أو الضرب وأحكام البحر."
  },
  "الحذف": {
    family: "علة نقص",
    explanation: "إسقاط السبب الخفيف من آخر التفعيلة في الموضع الذي يجيزه البحر.",
    note: "يختلف اقترانه باختلاف البحر؛ وفي الخفيف التام يلزم الضرب المحذوف عند ورود عروض محذوفة."
  },
  "القصر (قيد التوثيق)": {
    family: "علة قيد التوثيق",
    explanation: "حذف ساكن السبب الخفيف الأخير وإسكان ما قبله.",
    note: "تحتاج إلى مراجعة موضع العروض أو الضرب."
  },
  "القطع (قيد التوثيق)": {
    family: "علة قيد التوثيق",
    explanation: "حذف ساكن الوتد المجموع وإسكان ما قبله.",
    note: "لا تكفي المطابقة الثنائية وحدها لإثبات جوازها."
  },
  "الحذذ (قيد التوثيق)": {
    family: "علة قيد التوثيق",
    explanation: "حذف الوتد المجموع من آخر التفعيلة.",
    note: "يجب التحقق من البحر وصورة الضرب."
  },
  "القطف (قيد التوثيق)": {
    family: "علة قيد التوثيق",
    explanation: "اجتماع العصب والحذف في التفعيلة.",
    note: "يُراجع في مواضعه المعروفة، ولا يُعمّم."
  }
});

const ENDING_LABELS = Object.freeze({
  pause: "الوقف",
  connected: "الوصل",
  ishba: "الإشباع",
  given: "القراءة المدخلة"
});

const TRACE_EXPLANATIONS = Object.freeze({
  "hamzat-wasl-at-start": "نُطقت همزة الوصل لوقوعها في ابتداء الشطر.",
  "short-vowel": "حرف متحرك بحركة قصيرة.",
  "long-vowel": "حرف مد بعد حركة مجانسة.",
  "ana-alif-dropped-in-wasl": "ألف أنا مكتوبة للوقف؛ سقط صوتها عند وصل الضمير بالكلمة التالية.",
  "madd-dropped-before-wasl-article": "حُذف حرف المد الأخير لفظًا عند الوصل قبل لام التعريف للتخلص من التقاء الساكنين.",
  "pause-sukun": "وُقف على الروي المتحرك في نهاية الشطر؛ سُكّن صوتيًا مع بقاء الحركة في النص المكتوب.",
  "shadda-first": "الجزء الأول من الحرف المشدد ساكن.",
  "tanween-vowel": "حركة التنوين المنطوقة.",
  "tanween-nun": "أُثبتت نون التنوين الساكنة في الكتابة العروضية.",
  "sukun": "حرف ساكن بعلامة السكون.",
  "pause-sukun": "وُقف على الروي المتحرك في نهاية الشطر؛ سُكّن صوتيًا مع بقاء الحركة في النص المكتوب.",
  "ishba-extension": "امتداد صوتي لحركة الروي في قراءة الإشباع.",
  "silent-alif-al-fariqa": "ألف التفريق بعد واو الجماعة لا تُنطق.",
  "silent-tanween-alif": "ألف تنوين النصب رسمية لا تضيف صوتًا بعد نون التنوين أو زمنه.",
  "haa-sila-extension": "صلة هاء الضمير بواو أو ياء مد عند وقوعها بين متحركين.",
});

function describeFoot(foot, index) {
  const rule = PROSODY_RULE_GUIDE[foot.rule] ?? {
    family: "تغيير يحتاج إلى مراجعة",
    explanation: "لم تُسجّل للمطابقة الحالية قاعدة تفسيرية موثقة لهذا التغيير.",
    note: "لا تعتمد النتيجة قبل المراجعة."
  };
  const aestheticNote = getMeterAestheticNote({
    meterKey: foot.meterKey,
    footKey: foot.footKey,
    rule: foot.rule,
    role: foot.role,
    footPosition: foot.footPosition
  });
  const baseNote = foot.license?.note || rule.note;
  return {
    position: index + 1,
    base: foot.base,
    footKey: foot.footKey,
    actual: foot.actual,
    actualName: foot.actualName ?? null,
    rule: foot.rule,
    family: rule.family,
    explanation: rule.explanation,
    note: aestheticNote ? baseNote + " " + aestheticNote : baseNote,
    aestheticNote,
    changed: foot.rule !== "سالمة",
    licenseStatus: foot.rule === "سالمة" ? "الصورة الأصلية"
      : foot.license?.status === "source-attested-needs-half-line-context" ? "شاهد مصدري يحتاج إلى تحديد جهة الشطر"
      : foot.license?.status === "source-disputed-contextual" ? "حكم موضعي مختلف فيه يحتاج إلى سياق"
      : foot.license?.status === "explicitly-prohibited-by-source" ? "صورة ممنوعة في المصدر المسجل"
      : foot.license?.status === "source-attested-pending-specialist-review" ? "شاهد مصدري قيد المراجعة"
      : foot.license?.status === "verified-learned-source" ? "قاعدة متعلمة موثقة من مصدر معتمد"
      : "تغيير في القاعدة الأولية غير موثق بالكامل",
    positionKind: foot.location || "غير محدد",
    sourceIds: foot.license?.sourceIds ?? [],
    evidenceIds: foot.license?.evidenceIds ?? [],
    reviewNote: foot.license?.reviewNote ?? null,
    licenseEvidence: foot.license?.status ?? "not-recorded"
  };
}

function explainCandidate(candidate) {
  return {
    key: candidate.key,
    name: candidate.name,
    parseCount: candidate.parses.length,
    parses: candidate.parses.slice(0, 4).map(parse => ({
      endingMode: parse.endingMode,
      endingLabel: ENDING_LABELS[parse.endingMode] ?? "غير محددة",
      variations: parse.variations,
      feet: parse.feet.map(describeFoot)
    }))
  };
}

function buildHemistichReasoning(analysis) {
  if (!analysis.ready) {
    return {
      status: "needs-review",
      summary: "لم يكتمل ضبط الحروف والحركات وفق قواعد المحرك؛ أُوقف تعيين البحر حتى يستكمل الضبط.",
      issueCodes: [...new Set(analysis.issues.map(issue => issue.code))]
    };
  }

  const candidates = analysis.identification.candidates.map(explainCandidate);
  if (candidates.length === 1) {
    return {
      status: "single-template-candidate",
      summary: "وجد المحرك قالبًا واحدًا مطابقًا ضمن القوالب الحالية. هذه قرينة تركيبية تحتاج إلى مراجعة مواضع التغييرات والعروض والضرب.",
      candidates,
      nearMatchNote: null
    };
  }
  if (candidates.length > 1) {
    return {
      status: "ambiguous",
      summary: "تطابق النمط مع أكثر من قالب؛ يؤجل تعيين البحر إلى مقارنة الصدر والعجز ومجموع القصيدة.",
      candidates,
      nearMatchNote: null
    };
  }
  return {
    status: "no-covered-template",
    summary: "لم يطابق النمط القوالب الحالية. أقرب الأنماط أدوات تشخيصية فقط، ولا تثبت وجود كسر.",
    candidates: [],
    nearMatchNote: "مؤشر التقارب الشكلي لا يثبت صحة البحر ولا سلامة البيت."
  };
}

function enrichHemistich(analysis) {
  if (!analysis) return analysis;
  return {
    ...analysis,
    reasoning: buildHemistichReasoning(analysis),
    traceExplanation: analysis.trace.slice(0, 160).map((unit, index) => ({
      index: index + 1,
      bit: unit.bit,
      letter: unit.letter,
      reason: unit.reason,
      explanation: TRACE_EXPLANATIONS[unit.reason] ?? "وحدة صوتية رصدها المحرك."
    }))
  };
}

export function analyzeHemistich(input, options = {}) {
  return enrichHemistich(scanAnalyzeHemistich(input, options));
}

export function analyzeVerse(sadrText, ajuzText, options = {}) {
  const verse = scanAnalyzeVerse(sadrText, ajuzText, options);
  const sadr = enrichHemistich(verse.sadr);
  const ajuz = enrichHemistich(verse.ajuz);
  const commonCandidates = (verse.candidates ?? []).map(candidate => {
    const sadrCandidate = explainCandidate(sadr.identification.candidates.find(item => item.key === candidate.key));
    const ajuzCandidate = explainCandidate(ajuz.identification.candidates.find(item => item.key === candidate.key));
    return {
      key: candidate.key,
      name: candidate.name,
      sadr: sadrCandidate,
      ajuz: ajuzCandidate,
      formAssessment: assessVerseMeterForm({ key: candidate.key, sadr: sadrCandidate, ajuz: ajuzCandidate }, METER_CATALOG)
    };
  });
  const criticalReview = buildProsodyCritique(sadr, ajuz);

  const reasoningStatus = verse.status === "single-candidate"
    ? "shared-single-candidate"
    : verse.status === "ambiguous"
      ? "shared-ambiguous-candidates"
      : verse.status === "needs-vocalization"
        ? "needs-review"
        : "no-shared-covered-template";

  return {
    ...verse,
    sadr,
    ajuz,
    reasoning: {
      status: reasoningStatus,
      summary: verse.message,
      sadrCandidateCount: sadr.identification.candidates.length,
      ajuzCandidateCount: ajuz.identification.candidates.length,
      sharedCandidateCount: commonCandidates.length,
      commonCandidates,
      criticalReview,
      caution: "اشتراك الصدر والعجز في قالب لا يثبت وحده سلامة الوزن؛ يلزم التحقق من النطق والرواية وأحكام البحر."
    }
  };
}

function getVerseParts(verse) {
  if (Array.isArray(verse)) return { sadr: verse[0], ajuz: verse[1] };
  if (verse && typeof verse === "object") return { sadr: verse.sadr, ajuz: verse.ajuz };
  return { sadr: "", ajuz: "" };
}

const HAZAJ_WAFIR_MAJZU_KEYS = new Set(["hazaj", "wafir-majzu"]);

function hasOriginalMafaalatun(candidate) {
  return (candidate?.parses || []).some(parse =>
    (parse.feet || []).some(foot =>
      foot.base === FOOT_CATALOG.mafaalatun.name
      && foot.actual === FOOT_CATALOG.mafaalatun.pattern
      && foot.rule === "سالمة"
    )
  );
}

function hasWafirSpecificForm(candidate) {
  return (candidate?.parses || []).some(parse =>
    (parse.feet || []).some(foot => foot.rule !== "العصب")
  );
}

/**
 * Resolve the classical overlap between hazaj and majzu wafir at poem level.
 *
 * The identical pattern مفاعيلن may be the original hazaj foot or asabified
 * مفاعلتن in majzu wafir. Following Ahda Sabil: when the poem contains an
 * original مفاعلتن (or another wafir-only licensed form), it is majzu wafir;
 * when every overlapping line is only the shared asab pattern, the original
 * hazaj form takes precedence. No pair of competing meter names is exposed.
 */
export function resolveHazajWafirOverlap(analyses) {
  const readyItems = analyses.filter(item =>
    item.analysis.sadr?.ready && item.analysis.ajuz?.ready
  );
  const pairItems = readyItems.filter(item =>
    (item.analysis.candidates || []).some(candidate =>
      HAZAJ_WAFIR_MAJZU_KEYS.has(candidate.key)
    )
  );
  if (!pairItems.length) return null;

  const hasForeignCandidate = readyItems.some(item =>
    (item.analysis.candidates || []).some(candidate =>
      !HAZAJ_WAFIR_MAJZU_KEYS.has(candidate.key)
    )
  );
  if (hasForeignCandidate) return null;

  const wafirEvidence = pairItems.find(item => {
    const candidates = item.analysis.candidates || [];
    const wafir = candidates.find(candidate => candidate.key === "wafir-majzu");
    if (!wafir) return false;
    const hasHazaj = candidates.some(candidate => candidate.key === "hazaj");
    return !hasHazaj || hasWafirSpecificForm(wafir);
  });

  if (wafirEvidence) {
    const wafir = wafirEvidence.analysis.candidates.find(candidate => candidate.key === "wafir-majzu");
    return {
      key: "wafir-majzu",
      basis: hasOriginalMafaalatun(wafir) ? "original-mafaalatun" : "wafir-specific-form",
      verseIndex: wafirEvidence.index + 1
    };
  }

  const hazajCoversAll = pairItems.every(item =>
    (item.analysis.candidates || []).some(candidate => candidate.key === "hazaj")
  );
  if (!hazajCoversAll) return null;

  return { key: "hazaj", basis: "original-hazaj-pattern", verseIndex: null };
}



const KAMIL_RAJAZ_MAJZU_KEYS = new Set(["kamil-majzu", "rajaz-majzu"]);

function hasOriginalMutafailun(candidate) {
  return (candidate?.parses || []).some(parse =>
    (parse.feet || []).some(foot =>
      foot.base === FOOT_CATALOG.mutafailun.name
      && foot.actual === FOOT_CATALOG.mutafailun.pattern
      && foot.rule === "سالمة"
    )
  );
}

/**
 * Resolve the classical overlap between majzu Rajaz and majzu Kamil.
 *
 * مستفعلن مستفعلن is the original Rajaz pattern and also the result of
 * idmar in متفاعلن متفاعلن. Therefore a poem containing only the shared
 * pattern is attributed preferentially to majzu Rajaz. If any verse contains
 * original متفاعلن, the poem-level evidence identifies majzu Kamil and the
 * previously shared verses are reinterpreted as its idmar form.
 */
export function resolveKamilRajazMajzuOverlap(analyses) {
  const readyItems = analyses.filter(item =>
    item.analysis.sadr?.ready && item.analysis.ajuz?.ready
  );
  const pairItems = readyItems.filter(item =>
    (item.analysis.candidates || []).some(candidate =>
      KAMIL_RAJAZ_MAJZU_KEYS.has(candidate.key)
    )
  );
  if (!pairItems.length) return null;

  const hasForeignCandidate = readyItems.some(item =>
    (item.analysis.candidates || []).some(candidate =>
      !KAMIL_RAJAZ_MAJZU_KEYS.has(candidate.key)
    )
  );
  if (hasForeignCandidate) return null;

  const kamilEvidence = pairItems.find(item => {
    const candidates = item.analysis.candidates || [];
    const kamil = candidates.find(candidate => candidate.key === "kamil-majzu");
    const rajaz = candidates.find(candidate => candidate.key === "rajaz-majzu");
    return Boolean(kamil && (!rajaz || hasOriginalMutafailun(kamil)));
  });

  if (kamilEvidence) {
    const kamil = kamilEvidence.analysis.candidates.find(candidate => candidate.key === "kamil-majzu");
    return {
      key: "kamil-majzu",
      basis: hasOriginalMutafailun(kamil) ? "original-mutafailun" : "kamil-specific-form",
      verseIndex: kamilEvidence.index + 1
    };
  }

  const rajazCoversAll = pairItems.every(item =>
    (item.analysis.candidates || []).some(candidate => candidate.key === "rajaz-majzu")
  );
  if (!rajazCoversAll) return null;

  return { key: "rajaz-majzu", basis: "shared-mustafilun-default", verseIndex: null };
}

function restrictHemistichToMeter(hemistich, meterKey, summary) {
  if (!hemistich) return hemistich;
  const identification = hemistich.identification;
  const reasoning = hemistich.reasoning;
  return {
    ...hemistich,
    identification: identification ? {
      ...identification,
      status: "single-candidate",
      message: summary,
      candidates: (identification.candidates || []).filter(candidate => candidate.key === meterKey)
    } : identification,
    reasoning: reasoning ? {
      ...reasoning,
      status: "single-template-candidate",
      summary,
      candidates: (reasoning.candidates || []).filter(candidate => candidate.key === meterKey)
    } : reasoning
  };
}

function applyPoemMeterResolution(item, resolution) {
  const analysis = item.analysis;
  const selected = (analysis.candidates || []).find(candidate => candidate.key === resolution.key);
  if (!selected) return item;

  const summary = resolution.key === "hazaj"
    ? "حُسم البحر على مستوى القصيدة: الهزج؛ جاءت الصورة على مفاعيلن الأصلية ولم تظهر مفاعلتن السالمة التي تميز مجزوء الوافر."
    : resolution.key === "wafir-majzu"
      ? "حُسم البحر على مستوى القصيدة: مجزوء الوافر؛ ظهرت صورة خاصة بالوافر لا يطابقها قالب الهزج الثابت."
      : resolution.key === "rajaz-majzu"
        ? "رُجّح مجزوء الرجز على مستوى القصيدة؛ جاءت التفعيلات على مستفعلن، وهي أصل الرجز، وتوافق الإضمار في الكامل، ولم تظهر متفاعلن على أصلها."
        : resolution.basis === "original-mutafailun"
          ? "حُسم البحر على مستوى القصيدة: مجزوء الكامل؛ ظهرت متفاعلن على أصلها في البيت " + resolution.verseIndex + "، فكانت قرينة على أن مستفعلن في الأبيات الأخرى صورة الإضمار."
          : "حُسم البحر على مستوى القصيدة: مجزوء الكامل؛ ظهرت صورة مرخصة خاصة بالكامل لا يطابقها مجزوء الرجز.";

  const commonCandidates = (analysis.reasoning?.commonCandidates || [])
    .filter(candidate => candidate.key === resolution.key);

  return {
    ...item,
    analysis: {
      ...analysis,
      status: "single-candidate",
      message: summary,
      candidates: [selected],
      sadr: restrictHemistichToMeter(analysis.sadr, resolution.key, summary),
      ajuz: restrictHemistichToMeter(analysis.ajuz, resolution.key, summary),
      reasoning: {
        ...analysis.reasoning,
        status: "shared-single-candidate",
        summary,
        sadrCandidateCount: analysis.sadr?.identification?.candidates?.filter(candidate => candidate.key === resolution.key).length ?? 0,
        ajuzCandidateCount: analysis.ajuz?.identification?.candidates?.filter(candidate => candidate.key === resolution.key).length ?? 0,
        sharedCandidateCount: 1,
        commonCandidates
      }
    }
  };
}

export function analyzePoem(verses, options = {}) {
  if (!Array.isArray(verses) || verses.length === 0) {
    return {
      status: "empty",
      verses: [],
      meter: null,
      meterKey: null,
      totalVerses: 0,
      supportingVerses: 0,
      possibleMeters: [],
      analyzedVerses: 0,
      ambiguousVerses: 0,
      unmatchedVerses: 0,
      needsReviewVerses: 0,
      message: "أدخل أبيات القصيدة."
    };
  }

  const analyses = verses.map((verse, index) => {
    const parts = getVerseParts(verse);
    // Only the opening verse may use Basit tasriʿ. Enable the check by
    // default for that verse; the rhyme assessor must still confirm matching
    // rawi/radif/wasl before a cut arud (فَعْلُنْ) is admitted.
    const verseOptions = {
      ...options,
      allowBasitTasri: index === 0 && options.allowBasitTasri !== false
    };
    return {
      index,
      analysis: analyzeVerse(
        typeof parts.sadr === "string" ? parts.sadr : "",
        typeof parts.ajuz === "string" ? parts.ajuz : "",
        verseOptions
      )
    };
  });

  const strictCounts = new Map();
  const possibleCounts = new Map();
  let analyzedVerses = 0;
  let ambiguousVerses = 0;
  let unmatchedVerses = 0;
  let needsReviewVerses = 0;

  for (const item of analyses) {
    const analysis = item.analysis;
    const ready = analysis.sadr.ready && analysis.ajuz.ready;
    if (!ready) {
      needsReviewVerses += 1;
      continue;
    }
    analyzedVerses += 1;

    if (analysis.candidates.length === 0) {
      unmatchedVerses += 1;
      continue;
    }
    if (analysis.candidates.length > 1) ambiguousVerses += 1;
    for (const candidate of analysis.candidates) {
      possibleCounts.set(candidate.key, (possibleCounts.get(candidate.key) ?? 0) + 1);
    }
    // Only a verse with one shared candidate gives a strict vote. Ambiguous
    // verses remain possible evidence but cannot decide the poem's meter.
    if (analysis.candidates.length === 1) {
      const key = analysis.candidates[0].key;
      strictCounts.set(key, (strictCounts.get(key) ?? 0) + 1);
    }
  }

  const overlapResolution = resolveHazajWafirOverlap(analyses)
    ?? resolveKamilRajazMajzuOverlap(analyses);
  const strictRanking = [...strictCounts.entries()].sort((a, b) => b[1] - a[1]);
  const strictTie = strictRanking.length > 1 && strictRanking[0][1] === strictRanking[1][1];
  const rankedLeader = strictRanking.length && !strictTie ? strictRanking[0] : null;
  const overlapSupport = overlapResolution
    ? analyses.filter(item => item.analysis.candidates.some(candidate => candidate.key === overlapResolution.key)).length
    : 0;
  const leader = overlapResolution
    ? [overlapResolution.key, overlapSupport]
    : rankedLeader;
  const resolvedAnalyses = overlapResolution
    ? analyses.map(item => applyPoemMeterResolution(item, overlapResolution))
    : analyses;
  const meterDefinition = leader
    ? METER_CATALOG.find(item => item.key === leader[0])
    : null;
  const meterKey = meterDefinition?.key ?? null;
  const meter = meterDefinition?.name ?? null;
  const compatibleVerses = meterKey
    ? analyses.filter(item => item.analysis.candidates.some(candidate => candidate.key === meterKey)).length
    : 0;
  const outlierIndices = meterKey
    ? analyses.filter(item => item.analysis.sadr.ready && item.analysis.ajuz.ready
      && !item.analysis.candidates.some(candidate => candidate.key === meterKey))
      .map(item => item.index + 1)
    : [];

  const isFullyMatched = Boolean(meterKey)
    && analyzedVerses === verses.length
    && needsReviewVerses === 0
    && unmatchedVerses === 0
    && compatibleVerses === verses.length
    && outlierIndices.length === 0
    && resolvedAnalyses.every(item => {
      const analysis = item.analysis;
      return analysis.sadr?.ready === true
        && analysis.ajuz?.ready === true
        && analysis.candidates?.length === 1
        && analysis.candidates[0].key === meterKey
        && analysis.reasoning?.criticalReview?.status !== "confirmed-break";
    });

  const possibleMeters = overlapResolution
    ? [{
        key: overlapResolution.key,
        name: METER_CATALOG.find(item => item.key === overlapResolution.key)?.name ?? overlapResolution.key,
        strictSupport: strictCounts.get(overlapResolution.key) ?? 0,
        possibleSupport: compatibleVerses
      }]
    : [...possibleCounts.entries()]
      .map(([key, possibleSupport]) => ({
        key,
        name: METER_CATALOG.find(item => item.key === key)?.name ?? key,
        strictSupport: strictCounts.get(key) ?? 0,
        possibleSupport
      }))
      .sort((a, b) => b.strictSupport - a.strictSupport || b.possibleSupport - a.possibleSupport);

  let status = "insufficient-evidence";
  let message = "لم تتوفر مطابقة كافية ضمن القوالب الحالية. راجع التشكيل أو وجود صورة غير ممثلة في المحرك.";
  if (overlapResolution?.key === "hazaj") {
    status = "provisional-consensus";
    message = "الحكم: بحر الهزج. جاءت التفعيلات على مفاعيلن في صورتها الأصلية، ولم تظهر مفاعلتن على أصلها في مجموع القصيدة؛ لذلك تُحمل الصورة المشتركة على الهزج لا على مجزوء الوافر.";
  } else if (overlapResolution?.key === "wafir-majzu") {
    status = "provisional-consensus";
    message = overlapResolution.basis === "original-mafaalatun"
      ? "الحكم: مجزوء الوافر. ظهرت مفاعلتن على أصلها في البيت " + overlapResolution.verseIndex + "؛ وهذه الصورة تميز الوافر عن قالب الهزج الثابت."
      : "الحكم: مجزوء الوافر. ظهرت في البيت " + overlapResolution.verseIndex + " صورة عروضية مرخصة خاصة بالوافر لا يطابقها قالب الهزج.";
  } else if (overlapResolution?.key === "rajaz-majzu") {
    status = "provisional-consensus";
    message = "الحكم الأرجح: مجزوء الرجز. جاءت الأبيات على مستفعلن مستفعلن، وهي صورة الرجز الأصلية وتوافق الإضمار في مجزوء الكامل؛ ولعدم ظهور متفاعلن على أصلها تُقدّم نسبة الرجز. إذا ظهرت متفاعلن في بيت آخر من القصيدة أعيد تصنيف الأبيات المشتركة على أنها من مجزوء الكامل المضمر.";
  } else if (overlapResolution?.key === "kamil-majzu") {
    status = "provisional-consensus";
    message = overlapResolution.basis === "original-mutafailun"
      ? "الحكم: مجزوء الكامل. ظهرت متفاعلن على أصلها في البيت " + overlapResolution.verseIndex + "؛ لذلك تُحمل مستفعلن في الأبيات الأخرى على الإضمار."
      : "الحكم: مجزوء الكامل. ظهرت صورة خاصة بالكامل في البيت " + overlapResolution.verseIndex + " لا يطابقها مجزوء الرجز.";
  } else if (meterKey) {
    status = "provisional-consensus";
    message = "البحر المتوافق مع الأبيات ذات المطابقة المنفردة هو " + meter
      + "؛ عدد الأبيات المطابقة: " + leader[1] + "، وعدد الأبيات المتوافقة: " + compatibleVerses + ".";
  } else if (strictTie) {
    status = "ambiguous-consensus";
    message = "لم تتفق الأبيات ذات المطابقة المنفردة على بحر واحد؛ أُوقف الحكم حتى تراجع الشواهد وصورة البحر.";
  } else if (possibleMeters.length) {
    status = "ambiguous-consensus";
    message = "تطابقت بعض الأبيات مع أكثر من قالب، ولم تكف بقية الأبيات لحسم البحر. أضف بقية القصيدة أو راجع الضبط والشواهد.";
  }

  if (isFullyMatched) {
    status = "confirmed-match";
    let confirmationEvidence = "توافقت تفعيلات الصدر والعجز مع صورة البحر المسجلة.";
    if (overlapResolution?.key === "hazaj") {
      confirmationEvidence = "الحكم: بحر الهزج؛ جاءت مفاعيلن في صورتها الأصلية، ولم تظهر مفاعلتن على أصلها.";
    } else if (overlapResolution?.key === "wafir-majzu") {
      confirmationEvidence = "ثبت مجزوء الوافر؛ ظهرت مفاعلتن على أصلها في البيت " + overlapResolution.verseIndex + ".";
    } else if (overlapResolution?.key === "rajaz-majzu") {
      confirmationEvidence = "ثبت مجزوء الرجز؛ جاءت مستفعلن على أصلها، ولم تظهر متفاعلن على أصلها.";
    } else if (overlapResolution?.key === "kamil-majzu") {
      confirmationEvidence = "ثبت مجزوء الكامل؛ ظهرت متفاعلن على أصلها في البيت " + overlapResolution.verseIndex + ".";
    }
    message = verses.length === 1
      ? "البيت صحيح الوزن على بحر " + meter + "؛ " + confirmationEvidence + " أحسنت، إيقاع البيت مستقيم ومتزن!"
      : "القصيدة مستقيمة الوزن على بحر " + meter + "؛ " + confirmationEvidence + " أحسنت، نسيجك الشعري متماسك الإيقاع!";
  }

  return {
    status,
    isFullyMatched,
    meter,
    meterKey,
    supportingVerses: leader?.[1] ?? 0,
    compatibleVerses,
    totalVerses: verses.length,
    analyzedVerses,
    ambiguousVerses: overlapResolution ? 0 : ambiguousVerses,
    unmatchedVerses,
    needsReviewVerses,
    possibleMeters,
    outlierIndices,
    verses: resolvedAnalyses,
    message,
    caution: "اختلاف البيت عن البحر المتوافق مع بقية الأبيات لا يثبت الكسر؛ يُحلَّل كل بيت وفق تفعيلاته وأحكام بحره."
  };
}

export function inspectVocalization(input) {
  const scan = scanHemistich(input, { pauseAtEnd: false });
  return {
    normalized: scan.normalized,
    status: scan.ready ? "vocalized-for-current-rules" : "needs-review",
    ready: scan.ready,
    issueCount: scan.issues.length,
    issues: scan.issues,
    warning: scan.ready
      ? "اكتمال التشكيل وفق القواعد الحالية لا يغني عن مراجعة النطق العروضي."
      : "النص يحتاج إلى ضبط أو مراجعة قبل إصدار نتيجة وزنية."
  };
}

export function splitArabicGraphemes(input) {
  const normalized = normalizeProsodyInput(input);
  const result = [];
  let current = "";
  const marks = /[\u064B-\u065F\u0670]/u;
  for (const char of normalized) {
    if (/^\p{Script=Arabic}$/u.test(char) && !marks.test(char)) {
      if (current) result.push(current);
      current = char;
    } else if (marks.test(char) && current) {
      current += char;
    } else if (current) {
      result.push(current);
      current = "";
    }
  }
  if (current) result.push(current);
  return result;
}

export function analyzeProsodyInput(input) {
  const scan = scanHemistich(input);
  return {
    ...scan,
    graphemes: splitArabicGraphemes(input),
    readyForMeterScan: scan.ready,
    reason: scan.ready
      ? "يمكن مطابقة النمط مع القوالب الأولية؛ النتيجة لا تزال بحاجة إلى تحقق عروضي."
      : "لا يصح إصدار حكم قطعي قبل استكمال ضبط النص."
  };
}

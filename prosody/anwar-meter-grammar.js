/**
 * Meter-specific licensing table for the Anwar prosody scanner.
 *
 * A rule is generated only when this table permits the exact:
 * meter + foot + location + change tuple. Unlisted combinations are rejected.
 * Coverage is intentionally conservative: absent entries mean "not covered",
 * not "poetically impossible".
 */
import { PROSODY_LEARNING_BOOKS } from "./anwar-prosody-learning.js";

export const PROSODY_RULE_SOURCES = Object.freeze(Object.fromEntries(
  PROSODY_LEARNING_BOOKS.map(book => [book.id, Object.freeze({
    title: book.title,
    author: book.author,
    scope: "مصدر التعلم المعتمد. لا تُنسب إليه قاعدة محددة حتى توثق إحالة الصفحة وتراجع علميًا."
  })])
));

const license = (rule, location, note) => Object.freeze({
  rule,
  location,
  status: "provisional-pending-seven-book-verification",
  sourceIds: [],
  note: note + " جدول الترخيص الحالي يحافظ على سلوك الإصدار السابق، لكنه لم يُعَد اعتماده بعد على صفحات الكتب السبعة."
});

/**
 * Position keys:
 * - hashw: any non-final foot in the half-line.
 * - arud: final foot of the first hemistich.
 * - darb: final foot of the second hemistich.
 *
 * This initial table encodes common, source-backed zihaf positions. It does
 * not infer cadence illnesses from a generic foot shape.
 */
export const METER_RULE_LICENSES = Object.freeze({
  tawil: {
    hashw: {
      faulun: ["القبض"],
      mafailun: ["القبض", "الكف"]
    },
    arud: { mafailun: ["القبض"] },
    darb: { mafailun: ["القبض", "الحذف"] }
  },
  madid: {
    hashw: {
      failatun: ["الخبن", "الكف", "الشكل"],
      failun: ["الخبن"]
    }
  },
  basit: {
    hashw: {
      mustafilun: ["الخبن", "الطي", "الخبل"],
      failun: ["الخبن"]
    },
    arud: { failun: ["الخبن"] },
    darb: { failun: ["الخبن"] }
  },
  wafir: {
    hashw: {
      mafaalatun: ["العصب", "العقل", "النقص"]
    }
  },
  kamil: {
    hashw: {
      mutafailun: ["الإضمار", "الوقص", "الخزل"]
    },
    arud: { mutafailun: ["الإضمار"] },
    darb: { mutafailun: ["الإضمار"] }
  },
  hazaj: {
    hashw: {
      mafailun: ["القبض", "الكف"]
    }
  },
  rajaz: {
    hashw: {
      mustafilun: ["الخبن", "الطي", "الخبل"]
    }
  },
  ramal: {
    hashw: {
      failatun: ["الخبن", "الكف", "الشكل"]
    }
  },
  saree: {
    hashw: {
      mustafilun: ["الخبن", "الطي", "الخبل"],
      mafoolatu: ["الخبن", "الطي"]
    }
  },
  munsarih: {
    hashw: {
      mustafilun: ["الخبن", "الطي"],
      mafoolatu: ["الخبن", "الطي"]
    }
  },
  khafif: {
    hashw: {
      failatun: ["الخبن", "الكف", "الشكل"],
      mustafeilun: ["الخبن", "الكف"]
    }
  },
  mudari: {
    hashw: {
      mafailun: ["القبض", "الكف"]
    }
  },
  muqtadib: {
    hashw: {
      mafoolatu: ["الخبن", "الطي"],
      mustafilun: ["الخبن", "الطي"]
    }
  },
  mujtath: {
    hashw: {
      mustafeilun: ["الخبن", "الكف"],
      failatun: ["الخبن", "الكف"]
    }
  },
  mutaqarib: {
    hashw: { faulun: ["القبض"] },
    arud: { faulun: ["القبض"] },
    darb: { faulun: ["القبض"] }
  },
  mutadarik: {
    hashw: { failun: ["الخبن"] }
  }
});

const LOCATION_LABELS = Object.freeze({
  hashw: "الحشو",
  arud: "العروض — آخر تفعيلة في الصدر",
  darb: "الضرب — آخر تفعيلة في العجز"
});

export function getMeterRuleLicense(meterKey, location, footKey, rule) {
  const allowed = METER_RULE_LICENSES[meterKey]?.[location]?.[footKey] ?? [];
  if (!allowed.includes(rule)) return null;
  return license(
    rule,
    location,
    "أُجيز هذا التغيير في " + LOCATION_LABELS[location]
      + " لهذه التفعيلة في جدول البحر الحالي؛ لا يُعمّم على غير هذا الموضع."
  );
}

export function getMeterRuleLocation(position, count, role = "unknown") {
  if (position !== count - 1) return "hashw";
  return role === "arud" || role === "darb" ? role : "ending-unknown";
}

export const PROSODY_WITNESSES = Object.freeze([
  {
    id: "tawil-imru-alqays",
    meterKey: "tawil",
    meterName: "الطويل",
    poet: "امرؤ القيس",
    poemTitle: "قفا نبك من ذكرى حبيب ومنزل",
    sadr: "قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ",
    ajuz: "بِسِقْطِ اللِّوَى بَيْنَ الدَّخُولِ فَحَوْمَلِ",
    sourceTitle: "ديوان امرئ القيس — الديوان",
    sourceUrl: "https://www.aldiwan.net/poem050.html",
    evidenceKind: "poem-attribution-and-text"
  },
  {
    id: "basit-abu-tammam",
    meterKey: "basit",
    meterName: "البسيط",
    poet: "أبو تمام",
    poemTitle: "السيف أصدق أنباء من الكتب",
    sadr: "السَّيْفُ أَصْدَقُ أَنْبَاءً مِنَ الْكُتُبِ",
    ajuz: "فِي حَدِّهِ الْحَدُّ بَيْنَ الْجِدِّ وَاللَّعِبِ",
    sourceTitle: "الموسوعة الشعرية — دائرة الثقافة والسياحة",
    sourceUrl: "https://poetry.dct.gov.ae/poems/1118-%D8%A7%D9%84%D8%B3%D9%8A%D9%81-%D8%A3%D8%B5%D8%AF%D9%82-%D8%A3%D9%86%D8%A8%D8%A7%D8%A1-%D9%85%D9%86-%D8%A7%D9%84%D9%83%D8%AA%D8%A8",
    evidenceKind: "poem-attribution-and-text"
  },
  {
    id: "wafir-almutanabbi",
    meterKey: "wafir",
    meterName: "الوافر",
    poet: "المتنبي",
    poemTitle: "إذا غامرت في شرف مروم",
    sadr: "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ",
    ajuz: "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ",
    sourceTitle: "ديوان المتنبي — الديوان",
    sourceUrl: "https://www.aldiwan.net/poem10566.html",
    evidenceKind: "poem-attribution-and-text"
  }
]);

export const RULE_COVERAGE = Object.freeze({
  status: "provisional-pending-seven-book-verification",
  meterCount: Object.keys(METER_RULE_LICENSES).length,
  note: "جدول القواعد الحالي مرحلة أولية محفوظة من الإصدار السابق، ولم يُطابق بعد صفحةً بصفحة مع الكتب السبعة. لا تُعد أي قاعدة معتمدة علميًا قبل توثيق الكتاب والصفحة والباب والشاهد ومراجعتها؛ وما لم يُسجل يعني غير مغطى بعد، لا أنه ممتنع شعرًا."
});

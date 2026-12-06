/**
 * Meter-specific licensing table for the Anwar prosody scanner.
 *
 * A rule is generated only when this table permits the exact:
 * meter + foot + location + change tuple. Unlisted combinations are rejected.
 * Coverage is intentionally conservative: absent entries mean "not covered",
 * not "poetically impossible".
 */
export const PROSODY_RULE_SOURCES = Object.freeze({
  nyuTable: {
    title: "جدول الزحافات وموقعه من الجزء والبحور التي يدخلها",
    url: "https://mc.dlib.nyu.edu/files/books/nyu_aco000259/nyu_aco000259_hi.pdf#page=50",
    scope: "جدول يربط الزحاف بالتفعيلة والبحور التي يدخلها، ويشرح مواضع الخبن والوقص والإضمار والقبض والعصب والعقل والطي والكف"
  },
  mustansiriyaTable: {
    title: "جدول الزحافات والبحور التي تدخل عليها — الجامعة المستنصرية",
    url: "https://uomustansiriyah.edu.iq/media/lectures/8/8_2026_05_17%2111_56_33_PM.pdf#page=15",
    scope: "جدول يحدد البحور التي يدخلها كل زحاف مفرد ومزدوج، من الخبن والطي والقبض والكف إلى الخبل والخزل والشكل والنقص"
  },
  nyuTawil: {
    title: "بحر الطويل: العروض والضرب وصور القبض",
    url: "https://mc.dlib.nyu.edu/files/books/columbia_aco002484/columbia_aco002484_lo.pdf#page=112",
    scope: "مرجع يقرر عروض الطويل المقبوضة ويفصل صور الضرب الصحيح والمقبوض والمحذوف، ويذكر القبض في الحشو والعروض والضرب"
  },
  imamUniversity: {
    title: "ما يدخل الأبحر الستة من الزحاف والعلل",
    url: "https://units.imamu.edu.sa/deanships/elearn/Documents/e-learning_1/hs3/%D8%A7%D9%84%D8%B9%D8%B1%D9%88%D8%B6-%D9%88%D8%A7%D9%84%D9%82%D8%A7%D9%81%D9%8A%D8%A9-%D8%AB%D8%A7%D9%84%D8%AB%D8%A9-%D8%AB%D8%A7%D9%86%D9%88%D9%8A-%D9%811-%D9%812.pdf#page=42",
    scope: "جدول تعليمي يفرق بين زحافات الحشو وأحكام العروض والضرب وبعض صور العلل"
  },
  bohoor: {
    title: "مدخل إلى العروض: المقاطع والتفعيلات والزحافات والعلل",
    url: "https://bohoor.net/bahrs/arud",
    scope: "مراجعة تعريفات الزحافات المفردة والمزدوجة والبحور التي تدخلها"
  },
  ouargla: {
    title: "أدوات الممارسة النقدية في كتاب المتوسط الكافي في علمي العروض والقوافي",
    url: "https://dspace.univ-ouargla.dz/jspui/bitstream/123456789/39444/1/%D9%84%D9%88%D8%B5%D9%8A%D9%81%20%D8%B1%D9%81%D9%8A%D8%AF%D8%A9.pdf#page=44",
    scope: "نقل وتحليل مواضع قبض الطويل، مع التفريق بين فعولن ومفاعيلن في الحشو والعروض والضرب"
  }
});

const SHARED_RULE_SOURCE = Object.freeze({
  "الخبن": ["nyuTable", "bohoor", "mustansiriyaTable"],
  "الطي": ["nyuTable", "bohoor", "mustansiriyaTable"],
  "القبض": ["nyuTable", "ouargla", "mustansiriyaTable"],
  "الكف": ["nyuTable", "bohoor", "mustansiriyaTable"],
  "الإضمار": ["nyuTable", "bohoor", "mustansiriyaTable"],
  "الوقص": ["nyuTable", "bohoor", "mustansiriyaTable"],
  "العصب": ["nyuTable", "bohoor", "mustansiriyaTable"],
  "العقل": ["nyuTable", "bohoor", "mustansiriyaTable"],
  "الخبل": ["bohoor", "mustansiriyaTable"],
  "الخزل": ["bohoor", "mustansiriyaTable"],
  "الشكل": ["bohoor", "mustansiriyaTable"],
  "النقص": ["bohoor", "mustansiriyaTable"],
  "الحذف": ["nyuTawil", "mustansiriyaTable"],
});

const license = (rule, location, note) => Object.freeze({
  rule,
  location,
  status: "documented-in-current-rule-table",
  sourceIds: SHARED_RULE_SOURCE[rule] ?? [],
  note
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
  status: "conservative-source-backed-subset",
  meterCount: Object.keys(METER_RULE_LICENSES).length,
  note: "تغطي القاعدة صورًا موثقة من الزحافات في البحور الستة عشر. لم تُستكمل بعد جميع أعاريض كل بحر وأضربه وعلله وطرائق الرواية؛ التغيير غير المدرج لا يُقبل آليًا ولا يوصف بأنه ممتنع شعرًا."
});

/**
 * Meter-specific licensing table for the Anwar prosody scanner.
 *
 * A rule is generated only when this table permits the exact:
 * meter + foot + location + change tuple. Unlisted combinations are rejected.
 * Coverage is intentionally conservative: absent entries mean "not covered",
 * not "poetically impossible".
 */
import { PROSODY_LEARNING_BOOKS } from "./anwar-prosody-learning.js";
import { PROSODY_STUDY_ENTRIES } from "./anwar-prosody-study-ledger.js";
import { PROSODY_FREE_SOURCES } from "./anwar-prosody-mentor.js";

const FREE_SOURCE_BY_ID = new Map(PROSODY_FREE_SOURCES.map(source => [source.bookId, source]));

export const PROSODY_RULE_SOURCES = Object.freeze(Object.fromEntries(
  PROSODY_LEARNING_BOOKS.map(book => {
    const source = FREE_SOURCE_BY_ID.get(book.id);
    return [book.id, Object.freeze({
      title: book.title,
      author: book.author,
      url: source?.textAccessUrl || source?.url || "",
      catalogUrl: source?.url || "",
      access: source?.access || "free-access-path-not-confirmed",
      scope: "مصدر التعلم المعتمد. لا تُنسب إليه قاعدة محددة حتى توثق إحالة الصفحة وتراجع علميًا."
    })];
  })
));

const license = (rule, location, note, meterKey, footKey) => {
  const review = getMeterRuleReviewNote(meterKey, location, footKey, rule);
  const evidenceIds = findRuleEvidence(meterKey, location, footKey, rule);
  const entries = evidenceIds.map(id => STUDY_ENTRY_BY_ID.get(id)).filter(Boolean);
  const sourceIds = [...new Set(entries.map(entry => entry.bookId))];
  return Object.freeze({
    rule,
    location,
    status: review?.status ?? (entries.length
      ? "source-attested-pending-specialist-review"
      : "provisional-pending-seven-book-verification"),
    sourceIds: review?.sourceIds ?? sourceIds,
    evidenceIds: review?.evidenceIds ?? evidenceIds,
    reviewNote: review?.note ?? null,
    note: note + (entries.length
      ? " توجد إحالة إلى مادة مصدرية مسجلة، لكنها لم تعتمد نهائيًا بعد."
      : " جدول الترخيص الحالي يحافظ على سلوك الإصدار السابق، لكنه لم يُعَد اعتماده بعد على صفحات الكتب السبعة.")
  });
};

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
    darb: { failun: ["الخبن", "القطع"] }
  },
  wafir: {
    hashw: {
      mafaalatun: ["العصب", "العقل", "النقص", "العضب", "الأقصم", "الأجم", "الأعقص"]
    },
    arud: { faulun: ["القطف"] },
    darb: {
      faulun: ["القطف"],
      mafaalatun: ["العصب", "القطف"]
    }
  },
  kamil: {
    hashw: {
      mutafailun: ["الإضمار", "الوقص", "الخزل"]
    },
    arud: { mutafailun: ["الإضمار"] },
    darb: { mutafailun: ["الإضمار"] }
  },
  hazaj: {},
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
    },
    arud: {
      failatun_mafruq: ["الكف"]
    }
  },
  muqtadib: {
    hashw: {
      mafoolatu: ["الخبن", "الطي"]
    },
    arud: {
      mustafilun: ["الطي"]
    },
    darb: {
      mustafilun: ["الطي"]
    }
  },
  mujtath: {
    hashw: {
      mustafeilun: ["الخبن", "الكف"],
      failatun: ["الخبن", "الكف"]
    }
  },
  mutaqarib: {
    hashw: { faulun: ["القبض", "الثلم", "الثرم"] },
    arud: { faulun: ["القبض", "الحذف"] },
    darb: { faulun: ["الحذف", "القصر", "البتر"] }
  },
  mutadarik: {
    hashw: { failun: ["الخبن", "التشعيث"] }
  }
});
 
// Form-specific cadences override the base meter table. This prevents a
// square-form cadence from leaking into the full six-foot Kamil.
export const METER_FORM_RULE_LICENSES = Object.freeze({
  // Rajaz has separate cadence permissions for its full and square forms.
  // The full form permits the three Rajaz zihafs in hashw, arud and sound darb;
  // its maqtu darb is a separate cadence and is not compounded with tayy.
  rajaz: {
    hashw: { mustafilun: ["الخبن", "الطي", "الخبل"] },
    arud: { mustafilun: ["الخبن", "الطي", "الخبل"] },
    darb: { mustafilun: ["الخبن", "الطي", "الخبل", "القطع"] }
  },
  "rajaz-majzu": {
    hashw: { mustafilun: ["الخبن", "الطي", "الخبل"] },
    arud: { mustafilun: ["الخبن", "الطي", "الخبل"] },
    darb: { mustafilun: ["الخبن", "الطي", "الخبل"] }
  },
  // Manhuk is one foot in each half-line. Qistas explicitly lists khabn and
  // tayy for this form; it does not list khabl here, so keep that combination
  // outside this form's runtime permission set.
  "rajaz-manhuk": {
    arud: { mustafilun: ["الخبن", "الطي"] },
    darb: { mustafilun: ["الخبن", "الطي"] }
  },
  // A cut Basit arud is permitted only for first-verse tasri\u02bf and
  // must mirror the darb exactly; ordinary arud remains makhbuna.
  basit: {
    hashw: { mustafilun: ["الخبن", "الطي", "الخبل"], failun: ["الخبن"] },
    arud: { failun: ["الخبن", "القطع"] },
    darb: { failun: ["الخبن", "القطع"] }
  },
  "kamil-majzu": {
    hashw: { mutafailun: ["الإضمار", "الوقص", "الخزل"] },
    arud: { mutafailun: ["الإضمار"] },
    darb: {
      // The square Kamil darb admits the source-attested waqs/khazl
      // combinations with tadhyil and tarfil; these do not license arud,
      // sound darb, maqtu darb, or the full six-foot Kamil.
      mutafailun: [
        "الإضمار", "القطع", "الإضمار والقطع",
        "التذييل", "الترفيل",
        "الإضمار والتذييل", "الإضمار والترفيل",
        "الوقص والتذييل", "الخزل والتذييل",
        "الوقص والترفيل", "الخزل والترفيل"
      ]
    }
  },
  // Majzu Basit is a separate three-foot half-line template. Its last foot
  // uses a constrained cadence matrix; a cut arud requires a cut darb.
  "basit-majzu": {
    hashw: {
      mustafilun: ["الخبن", "الطي", "الخبل"],
      failun: ["الخبن"]
    },
    // In the lesson's cadence table, سالم مستفعلن arud admits سالم,
    // mudhayyal and maqtu darb; maqtu (مفعولن) arud requires matching darb.
    arud: { mustafilun: ["القطع"] },
    darb: { mustafilun: ["القطع", "التذييل"] }
  },
  ramal: {
    hashw: { failatun: ["الخبن", "الكف", "الشكل"] },
    // The full arud is normally deleted; its deletion may also take khabn.
    // The sound form is filtered separately and enabled only by verified tasri.
    arud: { failatun: ["الحذف", "الحذف والخبن"] },
    // The full darb may be complete, makhbun, maqsur (with khabn),
    // or deleted like the arud. Kaf is not permitted in the full Ramal darb.
    darb: { failatun: ["سالمة", "الخبن", "الحذف", "القصر", "القصر والخبن", "الحذف والخبن"] }
  },
  "ramal-majzu": {
    hashw: { failatun: ["الخبن", "الكف", "الشكل"] },
    arud: { failatun: ["سالمة", "الخبن"] },
    darb: { failatun: ["سالمة", "الخبن", "التسبيغ", "الحذف"] }
  },
  "basit-mukhalla": {
    hashw: {
      mustafilun: ["الخبن", "الطي", "الخبل"],
      failun: ["الخبن"]
    }
  },
  // Majzu Wafir has a distinct, conservative license set. Only asab is
  // enabled in hashw/arud/darb; the qatf darb reported by al-Qistas conflicts
  // with the two darb forms listed by Ahda Sabil and remains under review.
  "wafir-majzu": {
    // Opening-foot variants are source-listed; endings remain narrower.
    hashw: { mafaalatun: ["العصب", "العقل", "النقص", "العضب", "الأقصم", "الأجم", "الأعقص"] },
    arud: { mafaalatun: ["العصب"] },
    darb: { mafaalatun: ["العصب"] }
  },
  "mutaqarib-majzu": {
    arud: { faulun: ["الحذف", "البتر"] },
    darb: { faulun: ["الحذف", "البتر"] }
  },
  "mutadarik-majzu": {
    darb: { failun: ["التذييل", "الخبن والترفيل"] }
  }
});

// Classical default policy for segmentation (tajzi'a), kept separate from
// shatr/manhuk structures and from the meter's individual cadence rules.
export const METER_FORM_POLICIES = Object.freeze({
  tawil: { tajzia: "prohibited", defaultForm: "تام" },
  madid: { tajzia: "obligatory", defaultForm: "مجزوء", note: "الاستعمال المشهور في التقسيم التعليمي واجب الجزء." },
  basit: { tajzia: "permissible", defaultForm: "تام أو مجزوء", otherForms: ["مخلع"] },
  wafir: { tajzia: "permissible", defaultForm: "تام أو مجزوء" },
  kamil: { tajzia: "permissible", defaultForm: "تام أو مجزوء" },
  hazaj: { tajzia: "obligatory", defaultForm: "مجزوء", dispute: "ينسب إلى الأخفش والزجاج إجازة التمام؛ لا يعتمدها القالب الافتراضي." },
  rajaz: { tajzia: "permissible", defaultForm: "تام أو مجزوء", otherForms: ["مشطور", "منهوك"] },
  ramal: { tajzia: "permissible", defaultForm: "تام أو مجزوء" },
  saree: { tajzia: "prohibited", defaultForm: "تام", otherForms: ["مشطور"] },
  munsarih: { tajzia: "prohibited", defaultForm: "تام", otherForms: ["منهوك"] },
  khafif: { tajzia: "permissible", defaultForm: "تام أو مجزوء" },
  mudari: { tajzia: "obligatory", defaultForm: "مجزوء" },
  muqtadib: { tajzia: "obligatory", defaultForm: "مجزوء" },
  mujtath: { tajzia: "obligatory", defaultForm: "مجزوء" },
  mutaqarib: { tajzia: "permissible", defaultForm: "تام أو مجزوء" },
  mutadarik: { tajzia: "permissible", defaultForm: "تام أو مجزوء" }
});

// Local monitoring: exactly one of the two adjacent sabab positions is changed.
export const METER_FOOT_VARIANT_POLICIES = Object.freeze({
  mudari: {
    hashw: {
      mafailun: Object.freeze({
        mode: "exactly-one-of",
        rules: ["القبض", "الكف"],
        evidenceIds: ["qistas-mudari-majzu-muraqaba-and-kaf"]
      })
    }
  },
  muqtadib: {
    hashw: {
      mafoolatu: Object.freeze({
        mode: "exactly-one-of",
        rules: ["الخبن", "الطي"],
        evidenceIds: ["qistas-muqtadib-majzu-and-muraqaba"]
      })
    }
  }
});

// Cross-foot mu'aqaba constraints. The two documented adjacent pairs in
// khafif are checked independently; only simultaneous deletion is forbidden.
export const METER_ADJACENT_FOOT_POLICIES = Object.freeze({
  khafif: Object.freeze([
    Object.freeze({
      leftIndex: 0, rightIndex: 1,
      leftFootKey: "failatun", rightFootKey: "mustafeilun",
      leftRule: "الكف", rightRule: "الخبن",
      evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"]
    }),
    Object.freeze({
      leftIndex: 1, rightIndex: 2,
      leftFootKey: "mustafeilun", rightFootKey: "failatun",
      leftRule: "الكف", rightRule: "الخبن",
      evidenceIds: ["ahda-khafif-muaqaba-between-middle-and-final"]
    })
  ])
});

export function areMeterFootSequenceCompatible(meterKey, feet) {
  for (const policy of METER_ADJACENT_FOOT_POLICIES[meterKey] ?? []) {
    const left = feet[policy.leftIndex];
    const right = feet[policy.rightIndex];
    if (!left || !right) continue;
    if (left.footKey !== policy.leftFootKey || right.footKey !== policy.rightFootKey) continue;
    if (left.rule === policy.leftRule && right.rule === policy.rightRule) return false;
  }
  // The default matcher follows Khalil's stricter restriction in mutaqarib:
  // the foot immediately before deleted or abtar darb remains salim.
  if ((meterKey === "mutaqarib" || meterKey === "mutaqarib-majzu") && feet.length >= 2) {
    const preceding = feet.at(-2);
    const darb = feet.at(-1);
    if (preceding?.rule === "القبض" && ["الحذف", "البتر"].includes(darb?.rule)) return false;
  }
  return true;
}

// The final مستفعلن of the muqtadib must be طيًّا in both hemistichs.
export const METER_REQUIRED_FOOT_RULES = Object.freeze({
  // In full Basit the arud must be makhbuna (فَعِلُنْ), while the darb
  // must remain in one of its two established families.
  basit: {
    arud: { failun: ["الخبن"] },
    darb: { failun: ["الخبن", "القطع"] }
  },
  // Majzu Basit has separate endings; its original سالم ending remains
  // available alongside the explicitly licensed changed forms.
  "basit-majzu": {
    arud: { mustafilun: ["سالمة", "القطع"] },
    darb: { mustafilun: ["سالمة", "القطع", "التذييل"] }
  },
  muqtadib: {
    arud: { mustafilun: "الطي" },
    darb: { mustafilun: "الطي" }
  },
  "mutaqarib-majzu": {
    arud: { faulun: ["الحذف", "البتر"] }
  },
  ramal: { arud: { failatun: ["الحذف", "الحذف والخبن"] } },
  "ramal-majzu": {
    arud: { failatun: ["سالمة", "الخبن"] },
    darb: { failatun: ["سالمة", "الخبن", "التسبيغ", "الحذف"] }
  }
});





const STUDY_ENTRY_BY_ID = new Map(PROSODY_STUDY_ENTRIES.map(entry => [entry.id, entry]));

export const METER_RULE_EVIDENCE = Object.freeze({
  tawil: {
    hashw: {
      faulun: { "القبض": ["ateeq-tawil-hashw-zihafat-p29", "ahda-tawil-hashw-zihafat"] },
      mafailun: {
        "القبض": ["ateeq-tawil-hashw-zihafat-p29", "ahda-tawil-hashw-zihafat"],
        "الكف": ["ateeq-tawil-hashw-zihafat-p29", "ahda-tawil-hashw-zihafat"]
      }
    },
    arud: { mafailun: { "القبض": ["ateeq-tawil-base-and-arud-p28", "mizan-tawil-arud-paired", "qistas-tawil-arud-and-darb"] } },
    darb: { mafailun: { "القبض": ["ateeq-tawil-darb-variation-p28", "qistas-tawil-arud-and-darb"], "الحذف": ["qistas-tawil-arud-and-darb"] } }
  },
  madid: {
    hashw: { failatun: { "الخبن": ["ateeq-madid-forms-p39", "qistas-madid-structures"] } }
  },
  basit: {
    hashw: {
      mustafilun: {
        "الخبن": ["ateeq-basit-zihaf-p46-47", "qistas-basit-forms"],
        "الطي": ["ateeq-basit-zihaf-p46-47", "mizan-basit-tayy-position"],
        "الخبل": ["ahda-basit-forms-and-zihaf", "qistas-basit-forms"]
      },
      failun: { "الخبن": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"] }
    },
    arud: { failun: {
      "الخبن": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"],
      "القطع": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"]
    } },
    darb: { failun: {
      "الخبن": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"],
      "القطع": ["ahda-basit-forms-and-zihaf"]
    } }
  },
  "basit-majzu": {
    hashw: {
      mustafilun: {
        "الخبن": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"],
        "الطي": ["mizan-basit-tayy-position", "ateeq-basit-zihaf-p46-47"],
        "الخبل": ["ahda-basit-forms-and-zihaf"]
      },
      failun: { "الخبن": ["ateeq-basit-zihaf-p46-47"] }
    },
    arud: { mustafilun: {
      "القطع": ["mizan-basit-majzu-cadence", "ahda-basit-forms-and-zihaf"]
    } },
    darb: { mustafilun: {
      "القطع": ["mizan-basit-majzu-cadence", "ahda-basit-forms-and-zihaf"],
      "التذييل": ["mizan-basit-majzu-cadence", "ahda-basit-forms-and-zihaf"]
    } }
  },
  "basit-mukhalla": {
    hashw: {
      mustafilun: {
        "الخبن": ["ahda-basit-forms-and-zihaf", "qistas-basit-forms"],
        "الطي": ["ateeq-basit-zihaf-p46-47", "mizan-basit-tayy-position"],
        "الخبل": ["ahda-basit-forms-and-zihaf"]
      },
      failun: { "الخبن": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"] }
    }
  },
  "wafir-majzu": {
    hashw: { mafaalatun: {
      "العصب": ["qistas-wafir-hashw-and-endings"],
      "العقل": ["qistas-wafir-hashw-and-endings"],
      "النقص": ["qistas-wafir-hashw-and-endings"],
      "العضب": ["qistas-wafir-hashw-and-endings"],
      "الأقصم": ["qistas-wafir-hashw-and-endings"],
      "الأجم": ["qistas-wafir-hashw-and-endings"],
      "الأعقص": ["qistas-wafir-hashw-and-endings"]
    } },
    arud: { mafaalatun: { "العصب": ["ahda-wafir-qutuf-and-majzu-forms-p37"] } },
    darb: { mafaalatun: { "العصب": ["ahda-wafir-qutuf-and-majzu-forms-p37"] } }
  },
  wafir: {
    hashw: { mafaalatun: {
      "العصب": ["qistas-wafir-hashw-and-endings"],
      "العقل": ["qistas-wafir-hashw-and-endings"],
      "النقص": ["qistas-wafir-hashw-and-endings"],
      "العضب": ["qistas-wafir-hashw-and-endings"],
      "الأقصم": ["qistas-wafir-hashw-and-endings"],
      "الأجم": ["qistas-wafir-hashw-and-endings"],
      "الأعقص": ["qistas-wafir-hashw-and-endings"]
    } },
    arud: { faulun: { "القطف": ["qistas-wafir-hashw-and-endings"] } },
    darb: {
      faulun: { "القطف": ["qistas-wafir-hashw-and-endings"] },
      mafaalatun: {
        "العصب": ["qistas-wafir-hashw-and-endings"],
        "القطف": ["qistas-wafir-hashw-and-endings"]
      }
    }
  },
  kamil: {
    hashw: { mutafailun: { "الإضمار": ["qistas-kamil-structures"] } }
  },
  "kamil-majzu": {
    hashw: {
      mutafailun: {
        "الإضمار": ["ahda-kamil-tam-and-majzu-p40"],
        "الوقص": ["ahda-kamil-tam-and-majzu-p40"],
        "الخزل": ["ahda-kamil-tam-and-majzu-p40"]
      }
    },
    arud: {
      mutafailun: {
        "الإضمار": ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61"]
      }
    },
    darb: {
      mutafailun: {
        "الإضمار": ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61"],
        "القطع": ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61"],
        "الإضمار والقطع": ["ateeq-kamil-majzu-cadences-p61"],
        "التذييل": ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61"],
        "الترفيل": ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61"],
        "الإضمار والتذييل": ["ahda-kamil-tam-and-majzu-p40"],
        "الإضمار والترفيل": ["ahda-kamil-tam-and-majzu-p40"],
        "الوقص والتذييل": ["qistas-kamil-structures"],
        "الخزل والتذييل": ["qistas-kamil-structures"],
        "الوقص والترفيل": ["qistas-kamil-structures"],
        "الخزل والترفيل": ["qistas-kamil-structures"]
      }
    }
  },
  rajaz: {
    hashw: {
      mustafilun: {
        "الخبن": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"],
        "الطي": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"]
      }
    },
    arud: {
      mustafilun: {
        "الخبن": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الطي": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73"]
      }
    },
    darb: {
      mustafilun: {
        "الخبن": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الطي": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73"],
        "القطع": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"]
      }
    }
  },
  "rajaz-majzu": {
    hashw: {
      mustafilun: {
        "الخبن": ["ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الطي": ["ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73"]
      }
    },
    arud: {
      mustafilun: {
        "الخبن": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الطي": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73"]
      }
    },
    darb: {
      mustafilun: {
        "الخبن": ["ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الطي": ["ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73"]
      }
    }
  },
  "rajaz-manhuk": {
    arud: {
      mustafilun: {
        "الخبن": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"],
        "الطي": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"]
      }
    },
    darb: {
      mustafilun: {
        "الخبن": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"],
        "الطي": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"]
      }
    }
  },
  ramal: {
    hashw: { failatun: {
      "الخبن": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83", "ahda-ramal-full-and-majzu-cadences"],
      "الكف": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83"],
      "الشكل": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83"]
    } },
    arud: { failatun: {
      "الحذف": ["mizan-ramal-full-and-majzu-cadences", "qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83", "ahda-ramal-full-and-majzu-cadences"],
      "الحذف والخبن": ["ahda-ramal-full-and-majzu-cadences"]
    } },
    darb: { failatun: {
      "سالمة": ["mizan-ramal-full-and-majzu-cadences", "ahda-ramal-full-and-majzu-cadences"],
      "الحذف": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83", "ahda-ramal-full-and-majzu-cadences"],
      "الخبن": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83", "ahda-ramal-full-and-majzu-cadences"],
      "القصر": ["mizan-ramal-full-and-majzu-cadences", "qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83"],
      "القصر والخبن": ["ateeq-ramal-full-and-majzu-p79-83", "ahda-ramal-full-and-majzu-cadences"],
      "الحذف والخبن": ["ateeq-ramal-full-and-majzu-p79-83", "ahda-ramal-full-and-majzu-cadences"]
    } }
  },
  "ramal-majzu": {
    hashw: { failatun: {
      "الخبن": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83"],
      "الكف": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83"],
      "الشكل": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83"]
    } },
    arud: { failatun: { "الخبن": ["ateeq-ramal-full-and-majzu-p79-83"] } },
    darb: { failatun: {
      "الخبن": ["ateeq-ramal-full-and-majzu-p79-83"],
      "التسبيغ": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83"],
      "الحذف": ["ateeq-ramal-full-and-majzu-p79-83"]
    } }
  },
  saree: {
    hashw: {
      mustafilun: { "الخبن": ["qistas-sari-position-restrictions"], "الطي": ["qistas-sari-position-restrictions"], "الخبل": ["qistas-sari-position-restrictions"] },
      mafoolatu: { "الخبن": ["qistas-sari-position-restrictions"], "الطي": ["qistas-sari-position-restrictions"] }
    }
  },
  mudari: {
    hashw: {
      mafailun: {
        "القبض": ["qistas-mudari-majzu-muraqaba-and-kaf"],
        "الكف": ["qistas-mudari-majzu-muraqaba-and-kaf"]
      }
    },
    arud: {
      failatun_mafruq: { "الكف": ["qistas-mudari-majzu-muraqaba-and-kaf"] }
    }
  },
  muqtadib: {
    hashw: { mafoolatu: {
      "الخبن": ["ateeq-muqtadab-form-p110-111", "qistas-muqtadib-majzu-and-muraqaba"],
      "الطي": ["ateeq-muqtadab-form-p110-111", "qistas-muqtadib-majzu-and-muraqaba"]
    } },
    arud: { mustafilun: { "الطي": ["mizan-muqtadib-final-tayy"] } },
    darb: { mustafilun: { "الطي": ["mizan-muqtadib-final-tayy"] } }
  },
  mujtath: {
    hashw: {
      mustafeilun: { "الخبن": ["ateeq-mujtath-khabn-only-p116", "qistas-mujtath-majzu-and-allowed-changes"], "الكف": ["qistas-mujtath-majzu-and-allowed-changes"] },
      failatun: { "الخبن": ["qistas-mujtath-majzu-and-allowed-changes"], "الكف": ["qistas-mujtath-majzu-and-allowed-changes"] }
    }
  },
  khafif: {
    hashw: {
      failatun: { "الخبن": ["qistas-khafif-no-tayy-in-mustafeilun"], "الكف": ["qistas-khafif-no-tayy-in-mustafeilun"] },
      mustafeilun: { "الخبن": ["qistas-khafif-no-tayy-in-mustafeilun"], "الكف": ["qistas-khafif-no-tayy-in-mustafeilun"] }
    },
    arud: { failatun: { "التشعيث": ["qistas-khafif-no-tayy-in-mustafeilun"] } },
    darb: { failatun: { "التشعيث": ["qistas-khafif-no-tayy-in-mustafeilun"] } }
  },
  khafif: {
    hashw: {
      failatun: { "الخبن": ["qistas-khafif-no-tayy-in-mustafeilun"], "الكف": ["qistas-khafif-no-tayy-in-mustafeilun"] },
      mustafeilun: { "الخبن": ["qistas-khafif-no-tayy-in-mustafeilun"], "الكف": ["qistas-khafif-no-tayy-in-mustafeilun"] }
    },
    arud: { failatun: { "الخبن": ["ateeq-khafif-full-forms-p99-100"] } },
    darb: { failatun: { "الخبن": ["ateeq-khafif-full-forms-p99-100"], "التشعيث": ["qistas-khafif-no-tayy-in-mustafeilun"] } }
  },
  mutaqarib: {
    hashw: { faulun: {
      "القبض": ["qistas-mutaqarib-qabd-dispute"],
      "الثلم": ["qistas-mutaqarib-kharm-thalm-tharm", "ateeq-mutaqarib-kharm-opening"],
      "الثرم": ["qistas-mutaqarib-kharm-thalm-tharm"]
    } },
    arud: { faulun: { "القبض": ["qistas-mutaqarib-qabd-dispute"], "الحذف": ["qistas-mutaqarib-qabd-dispute"] } },
    darb: { faulun: { "الحذف": ["qistas-mutaqarib-qabd-dispute"], "القصر": ["qistas-mutaqarib-qabd-dispute"], "البتر": ["qistas-mutaqarib-qabd-dispute"] } }
  },
  "mutaqarib-majzu": {
    hashw: { faulun: {
      "الثلم": ["qistas-mutaqarib-kharm-thalm-tharm", "ateeq-mutaqarib-kharm-opening"],
      "الثرم": ["qistas-mutaqarib-kharm-thalm-tharm"]
    } },
    arud: { faulun: {
      "الحذف": ["qistas-mutaqarib-qabd-dispute"],
      "البتر": ["qistas-mutaqarib-majzu-abtar-arud-mahdhuf-darb"]
    } },
    darb: { faulun: { "الحذف": ["qistas-mutaqarib-qabd-dispute"], "البتر": ["qistas-mutaqarib-qabd-dispute"] } }
  },
  mutadarik: {
    hashw: { failun: { "الخبن": ["ateeq-mutadarik-forms-p130"], "التشعيث": ["ateeq-mutadarik-forms-p130"] } }
  },
  "mutadarik-majzu": {
    darb: { failun: { "التذييل": ["ateeq-mutadarik-forms-p130"], "الخبن والترفيل": ["ateeq-mutadarik-forms-p130"] } }
  }
});

export const METER_RULE_REVIEW_QUEUE = Object.freeze([
  {
    meterKey: "wafir-majzu", location: "darb", footKey: "mafaalatun", rule: "القطف",
    status: "source-attested-contextual-not-enabled",
    sourceIds: ["al-qistas-fi-ilm-al-arud", "ahda-sabil"],
    evidenceIds: ["qistas-wafir-hashw-and-endings", "ahda-wafir-qutuf-and-majzu-forms-p37"],
    note: "ورد شاهد قطف ضرب المربع في التفريغ النصي للقسطاس، ولم تقابل صورته المطبوعة بعد؛ بينما يفصل أهدى سبيل ضرب مجزوء الوافر إلى صحيح ومعصوب. يبقى القطف قيد الموازنة ولا يدخل المطابقة الآلية قبل حسم اختلاف المصدرين."
  },
  {
    meterKey: "hazaj", location: "hashw", footKey: "mafailun", rule: "القبض",
    status: "source-attested-contextual-not-enabled",
    sourceIds: ["al-qistas-fi-ilm-al-arud"],
    evidenceIds: ["qistas-hazaj-majzu-and-qabd-position"],
    note: "القسطاس يذكر القبض في الصدر والابتداء دون العروض والضرب، وينقل قول الزجاج؛ أُبقيت هذه الرواية في سجل المراجعة ولم تُفعّل في المطابقة الافتراضية للهزج."
  },
  {
    meterKey: "hazaj", location: "hashw", footKey: "mafailun", rule: "الكف",
    status: "source-attested-contextual-not-enabled",
    sourceIds: ["al-qistas-fi-ilm-al-arud"],
    evidenceIds: ["qistas-hazaj-majzu-and-qabd-position"],
    note: "ورد شاهد مكفوف في القسطاس؛ لا يُعمم على جميع المواضع، ولذلك لا يُفعّل في القالب الافتراضي."
  },
  {
    meterKey: "basit", location: "hashw", footKey: "mustafilun", rule: "الطي",
    status: "source-attested-needs-half-line-context",
    sourceIds: ["mizan-al-dhahab", "ilm-al-arud-wa-alqafiya"],
    evidenceIds: ["mizan-basit-tayy-position", "ateeq-basit-zihaf-p46-47"],
    note: "ميزان الذهب يقيد قبول الطي بصدر البيت؛ لذلك لا يفعّله المحرك في العجز. ويظل جوازه العروضي منفصلًا عن الاستحسان: الطي في التفعيلة الثالثة من صدر البسيط صحيح وزنًا، لكنه مستثقل ومهجور في الاستعمال المصقول بحسب توجيه المراجعة، فلا يُحكم معه بالكسر."
  },
  {
    meterKey: "mujtath", location: "hashw", footKey: "failatun", rule: "الكف",
    status: "source-disputed-contextual",
    sourceIds: ["al-qistas-fi-ilm-al-arud"],
    evidenceIds: ["qistas-mujtath-majzu-and-allowed-changes"],
    note: "القسطاس يربط كف فاعلاتن بسلامة مستفع لن وينقل خلافًا في هذه الصورة؛ يحتاج الترخيص إلى فحص التفعيلة المجاورة."
  },
  {
    meterKey: "mutaqarib", location: "hashw", footKey: "faulun", rule: "القبض",
    status: "source-disputed-contextual",
    sourceIds: ["al-qistas-fi-ilm-al-arud"],
    evidenceIds: ["qistas-mutaqarib-qabd-dispute"],
    note: "القسطاس ينقل منع الخليل قبض التفعيلة الواقعة مباشرة قبل الضرب المحذوف أو الأبتر، مع إجازة غيره. يعتمد المحرك هذا المنع في الوضع الافتراضي، ويحفظ القول الآخر في سجل الخلاف."
  },
  {
    meterKey: "mutaqarib-majzu", location: "arud", footKey: "faulun", rule: "البتر",
    status: "source-attested-pending-scan-cross-check",
    sourceIds: ["al-qistas-fi-ilm-al-arud"],
    evidenceIds: ["qistas-mutaqarib-majzu-abtar-arud-mahdhuf-darb"],
    note: "القسطاس يورد في المسدس المزاحف صورة أبتر العروض محذوف الضرب. لا تُقبل هذه العروض إلا مع الضرب المحذوف، ولا تُعمم على أضرب المجزوء الأخرى."
  },
  {
    meterKey: "mutaqarib", location: "hashw", footKey: "faulun", rule: "الثلم",
    status: "source-attested-pending-specialist-review",
    sourceIds: ["al-qistas-fi-ilm-al-arud", "ilm-al-arud-wa-alqafiya"],
    evidenceIds: ["qistas-mutaqarib-kharm-thalm-tharm", "ateeq-mutaqarib-kharm-opening"],
    note: "الخرم في فعولن السالمة يسمى الثلم، وصورته عولن؛ لا يفعّل إلا في أول تفعيلة من صدر البيت، وفق موضع عتيق الصريح. لم تستكمل بعد مقابلة الصفحات المصورة."
  },
  {
    meterKey: "mutaqarib", location: "hashw", footKey: "faulun", rule: "الثرم",
    status: "source-attested-pending-scan-cross-check",
    sourceIds: ["al-qistas-fi-ilm-al-arud"],
    evidenceIds: ["qistas-mutaqarib-kharm-thalm-tharm"],
    note: "الثرم خرم فعولن بعد قبضها، وصورته عول؛ يظل مقيدًا بأول تفعيلة من صدر البيت، ولا يعمم على الحشو أو أول العجز. يلزم استكمال مقابلة صورة الطبعة."
  },
  {
    meterKey: "khafif", location: "hashw", footKey: "mustafeilun", rule: "الطي",
    status: "explicitly-prohibited-by-source",
    sourceIds: ["al-qistas-fi-ilm-al-arud"],
    evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
    note: "القسطاس ينص على منع الطي في مستفع لن في الخفيف."
  },
  {
    meterKey: "mutadarik", location: "hashw", footKey: "failun", rule: "القطع",
    status: "source-disputed-alias-not-enabled",
    sourceIds: ["al-qistas-fi-ilm-al-arud", "ahda-sabil"],
    evidenceIds: ["qistas-rakd-mutadarik-alias", "ahda-mutadarik-arud-darb-p73"],
    note: "صورة فعلن في المتدارك لها تفسيرات اصطلاحية متعددة: التشعيث أو القطع أو الإضمار بعد الخبن. لا يُنشأ ترخيص مستقل باسم القطع حتى لا تتكرر الصورة نفسها بأسماء متعارضة؛ يعتمد المحرك الصورة الصوتية الموثقة دون مضاعفة التحليل."
  },
  {
    meterKey: "khafif", location: "hashw", footKey: "mustafeilun", rule: "الخبل",
    status: "explicitly-prohibited-by-source",
    sourceIds: ["al-qistas-fi-ilm-al-arud"],
    evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
    note: "القسطاس ينص على منع الخبل في مستفع لن في الخفيف."
  },
]);

function findRuleEvidence(meterKey, location, footKey, rule) {
  return METER_RULE_EVIDENCE[meterKey]?.[location]?.[footKey]?.[rule] ?? [];
}

export function getMeterRuleReviewNote(meterKey, location, footKey, rule) {
  const exact = METER_RULE_REVIEW_QUEUE.find(item =>
    item.meterKey === meterKey && item.location === location
      && item.footKey === footKey && item.rule === rule
  );
  if (exact) return exact;
  const canonicalMeterKey = meterKey.endsWith("-majzu")
    ? meterKey.replace("-majzu", "")
    : null;
  return canonicalMeterKey
    ? METER_RULE_REVIEW_QUEUE.find(item =>
      item.meterKey === canonicalMeterKey && item.location === location
        && item.footKey === footKey && item.rule === rule
    ) ?? null
    : null;
}

const LOCATION_LABELS = Object.freeze({
  hashw: "الحشو",
  arud: "العروض — آخر تفعيلة في الصدر",
  darb: "الضرب — آخر تفعيلة في العجز"
});

export function getMeterRuleLicense(meterKey, location, footKey, rule) {
  const review = getMeterRuleReviewNote(meterKey, location, footKey, rule);
  if (["explicitly-prohibited-by-source", "source-attested-contextual-not-enabled", "source-disputed-alias-not-enabled"].includes(review?.status)) return null;
  const canonicalMeterKey = meterKey.endsWith("-majzu")
    ? meterKey.replace("-majzu", "")
    : meterKey === "basit-mukhalla" ? "basit" : meterKey;
  const formRules = METER_FORM_RULE_LICENSES[meterKey]?.[location]?.[footKey];
  const allowed = formRules
    ?? METER_RULE_LICENSES[canonicalMeterKey]?.[location]?.[footKey]
    ?? [];
  if (!allowed.includes(rule)) return null;
  return license(
    rule,
    location,
    "أُجيز هذا التغيير في " + LOCATION_LABELS[location]
      + " لهذه التفعيلة في جدول البحر الحالي؛ لا يُعمّم على غير هذا الموضع.",
    meterKey,
    footKey
  );
}

export function getMeterRuleLocation(position, count, role = "unknown") {
  if (position !== count - 1) return "hashw";
  return role === "arud" || role === "darb" ? role : "ending-unknown";
}

export function getMeterAestheticNote({ meterKey, footKey, rule, role, footPosition }) {
  if ((meterKey === "basit" || meterKey === "basit-majzu" || meterKey === "basit-mukhalla")
      && footKey === "mustafilun" && rule === "الطي" && role === "arud" && footPosition === 1) {
    return "تنبيه ذوقي ومصدري: الطي في مستفعلن الأولى صورة قديمة نادرة، نُقلت في بعض كتب العروض قبل نحو 150هـ ولم تجر عليها القصائد المصقولة بعد ذلك؛ لا تعتمد صورة قياسية، والأفضل تركها لما تحدثه من نشاز إيقاعي. لا تعممها على مستفعلن الثالثة في التام، فهي تبقى سالمة.";
  }
  if (meterKey === "basit" && footKey === "failun" && rule === "القطع" && role === "darb") {
    return "قيد القافية: الضرب المقطوع فَعْلُنْ لا يستعمل في البسيط التام إلا مردفًا؛ يجب أن يسبق الروي حرف مد أو لين. والقطع علة لازمة في أضرب القصيدة.";
  }
  if ((meterKey === "basit" || meterKey === "basit-majzu" || meterKey === "basit-mukhalla")
      && footKey === "mustafilun" && rule === "الخبل") {
    return "تنبيه ذوقي: الخبل من زحافات مستفعلن الأولى في هذا الباب، وهو قبيح ومستثقل في الاستعمال؛ الأفضل اجتنابه، ولا يُحكم على البيت بالكسر لمجرد وروده.";
  }
  return null;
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


const cadence = (name, output, rule = null, status = "source-attested") =>
  Object.freeze({ name, output, rule, status });
const cadenceForm = (form, arud, darb, notes = []) => Object.freeze({
  form,
  arud: Object.freeze(arud),
  darb: Object.freeze(darb),
  notes: Object.freeze(notes)
});

// Reference matrix for the sixteen meter families. It records cadence
// pairings by form; it is not a blanket permission table. Runtime permissions
// remain restricted by METER_RULE_LICENSES and METER_FORM_RULE_LICENSES.
export const METER_CADENCE_MATRIX = Object.freeze({
  tawil: Object.freeze({
    name: "الطويل", sourceStatus: "source-attested",
    evidenceIds: ["ateeq-tawil-base-and-arud-p28", "mizan-tawil-arud-paired", "qistas-tawil-arud-and-darb"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("مقبوضة", "مفاعلن", "القبض")],
        [cadence("مقبوض", "مفاعلن", "القبض"), cadence("محذوف", "مفاعي (تنقل إلى فعولن)", "الحذف"), cadence("صحيح", "مفاعيلن")])
    ])
  }),
  madid: Object.freeze({
    name: "المديد", sourceStatus: "source-attested",
    evidenceIds: ["ateeq-madid-forms-p39", "qistas-madid-structures"],
    forms: Object.freeze([
      cadenceForm("مجزوء",
        [cadence("صحيحة", "فاعلاتن"), cadence("محذوفة", "فاعلن", "الحذف"), cadence("محذوفة مخبونة", "فعِلن", "الحذف والخبن")],
        [cadence("صحيح", "فاعلاتن"), cadence("مقصور", "فاعلاتْ", "القصر"), cadence("محذوف مخبون", "فعِلن", "الحذف والخبن")],
        ["يسمي عتيق الصورة المستعملة ذات الثلاث تفعيلات في الشطر مديدًا تامًا؛ ويصنفها جدول التجزئة الدائري واجبة الجزء. حُفظ الاسمان دون تغيير بنية الوزن.", "في الحشو معاقبة بين كف فاعلاتن وخبن فاعلن؛ لا يجتمع الحذفان في الزوج المتجاور."])
    ])
  }),
  basit: Object.freeze({
    name: "البسيط", sourceStatus: "source-attested",
    formNotes: Object.freeze([
      "في التام: العروض مخبونة فَعِلُنْ. والضرب إما مخبون فَعِلُنْ، وإما مقطوع فَعْلُنْ؛ والضرب المقطوع مشروط بالردف: حرف مد أو لين قبل الروي.",
      "صورة الضرب علة لازمة في القصيدة؛ لا يخلط الناظم بين فَعِلُنْ المخبونة وفَعْلُنْ المقطوعة في الأبيات. ويستثنى تصريع المطلع في عروض البيت الأول.",
      "في الحشو: الخبن في فاعلن ومستفعلن، والطي في مستفعلن، والخبل اجتماع الخبن والطي. والطي في مستفعلن مقيد بالسياق؛ ميزان الذهب يقبله في صدر البيت فقط، ويظل صحيحًا وزنًا وإن استثقل في موضعه.",
      "في التام: فَعِلُنْ المخبونة للضرب لا تُخلط بفَعْلُنْ المقطوعة المردفة؛ يلزم ثبات عائلة الضرب في القصيدة كلها، مع جواز تصريع المطلع وحده.",
      "في التام: التفعيلة الثالثة مستفعلن تبقى سالمة في الصدر والعجز؛ التغييرات الحشوية في مستفعلن الأولى فقط. الخبن في فاعلن الثانية ممكن، والعروض الأخيرة فَعِلُنْ.",
      "الطي والخبل في مستفعلن الأولى موضعهما مقيد؛ الطي النادر في صدر البيت موصوف في ميزان الذهب، أما مفتعلن ومتعلن في الشواهد القديمة فصورتان نادرتان مهجورتان لا تدمجان في الترخيص القياسي.",
      "في المجزوء: التغييرات الحشوية في مستفعلن الأولى، والخبن في فاعلن الثانية؛ أما مستفعلن الأخيرة فلها عائلات ضرب مستقلة: عروض سالمة تقابلها أضرب مستفعلن أو مستفعلان أو مفعولن، وعروض مقطوعة مفعولن تقابلها مفعولن.",
      "المخلع صورة مستقلة من المجزوء: مستفعلن فاعلن فعولن في كل شطر، وفعولن لازمة في العروض والضرب. الخبن والقطع يجتمعان في التفعيلة الأخيرة ثم تنقل إلى فعولن.",

    ]),
    evidenceIds: ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf", "mizan-basit-majzu-cadence", "qistas-basit-forms"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("مخبونة", "فَعِلُن", "الخبن")],
        [cadence("مخبون", "فَعِلُن", "الخبن"), cadence("مقطوع مردف", "فَعْلُنْ", "القطع")]),
      cadenceForm("مجزوء", [cadence("صحيحة", "مستفعلن")],
        [cadence("صحيح", "مستفعلن"), cadence("مذيل", "مستفعلان", "التذييل"), cadence("مقطوع", "مفعولن", "القطع")],
        ["هذه صورة مجزوء البسيط ذات العروض الصحيحة: أضربها الصحيح والمذيل والمقطوع المنقول إلى مفعولن."]),
      cadenceForm("مجزوء", [cadence("مقطوعة", "مفعولن", "القطع")],
        [cadence("مقطوع", "مفعولن", "القطع")],
        ["إذا جاءت العروض مفعولن لزم الضرب الصورة نفسها مفعولن."]),
      cadenceForm("مخلع", [cadence("مخلعة", "فعولن", "الخبن والقطع")],
        [cadence("مخلع", "فعولن", "الخبن والقطع")],
        ["المخلع من مجزوء البسيط، ووزنه مستفعلن فاعلن فعولن في الشطرين؛ آخر تفعيلة في العروض والضرب فعولن دائمًا."])
    ])
  }),
  wafir: Object.freeze({
    name: "الوافر", sourceStatus: "source-attested",
    evidenceIds: ["ahda-wafir-qutuf-and-majzu-forms-p37", "qistas-wafir-hashw-and-endings"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("مقطوفة", "فعولن", "القطف")], [cadence("مقطوف", "فعولن", "القطف")]),
      cadenceForm("مجزوء", [cadence("صحيحة", "مفاعلتن"), cadence("معصوبة", "مفاعلْتن", "العصب")],
        [cadence("صحيح", "مفاعلتن"), cadence("معصوب", "مفاعلْتن", "العصب")],
        ["ورد القطف في ضرب المربع في التفريغ النصي للقسطاس ولم تقابل صورته المطبوعة بعد؛ ويختلف عن حصر أهدى سبيل للضرب في الصحيح والمعصوب، لذلك يبقى قيد المراجعة ولا يفعّل آليًا."])
    ])
  }),
  kamil: Object.freeze({
    name: "الكامل", sourceStatus: "source-attested",
    evidenceIds: ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61", "qistas-kamil-structures"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("صحيحة", "متفاعلن")],
        [cadence("صحيح", "متفاعلن"), cadence("مقطوع", "متفاعلْ", "القطع"), cadence("أحذ مضمر", "متْفا", "الحذذ والإضمار")]),
      cadenceForm("تام", [cadence("حذاء", "متَفا", "الحذذ")],
        [cadence("أحذ", "متَفا", "الحذذ"), cadence("أحذ مضمر", "متْفا", "الحذذ والإضمار")]),
      cadenceForm("مجزوء",
        [cadence("صحيحة", "متفاعلن"), cadence("مضمرة", "متْفاعلن", "الإضمار")],
        [
          cadence("صحيح", "متفاعلن"), cadence("صحيح مضمر", "متْفاعلن", "الإضمار"),
          cadence("مقطوع", "متفاعلْ", "القطع"), cadence("مقطوع مضمر", "متْفاعلْ", "الإضمار والقطع"),
          cadence("مذيل", "متفاعلان", "التذييل"), cadence("مذيل مضمر", "متْفاعلان", "الإضمار والتذييل"),
          cadence("مرفل", "متفاعلاتن", "الترفيل"), cadence("مرفل مضمر", "متْفاعلاتن", "الإضمار والترفيل"),
          cadence("موقوص مذيل", "مفاعلان", "الوقص والتذييل"),
          cadence("مخزول مذيل", "مفتعلان", "الخزل والتذييل"),
          cadence("موقوص مرفل", "مفاعلاتن", "الوقص والترفيل"),
          cadence("مخزول مرفل", "مفتعلاتن", "الخزل والترفيل")
        ],
        ["الإضمار ثابت في العروض والضرب الصحيح، ويجوز مع القطع في الضرب المقطوع. وينص القسطاس على صور موقوص مذيل ومخزول مذيل وموقوص مرفل ومخزول مرفل في ضرب مجزوء الكامل المربع؛ ولا يُنقل هذا الترخيص إلى العروض أو الكامل التام المسدس."]
      )
    ])
  }),
  hazaj: Object.freeze({
    name: "الهزج", sourceStatus: "source-attested",
    evidenceIds: ["qistas-hazaj-majzu-and-qabd-position"],
    forms: Object.freeze([
      cadenceForm("مجزوء", [cadence("صحيحة", "مفاعيلن")],
        [cadence("صحيح", "مفاعيلن"), cadence("محذوف", "مفاعلْ", "الحذف")],
        ["لا يجيز هذا الجدول القبض في العروض أو الضرب؛ موضعه وخلاف الزجاج محفوظان في سجل المراجعة."])
    ])
  }),
  rajaz: Object.freeze({
    name: "الرجز", sourceStatus: "source-attested-pending-specialist-review",
    evidenceIds: [
      "mizan-rajaz-full-and-majzu-cadences",
      "ateeq-rajaz-zihafat-and-forms-p72-73",
      "qistas-rajaz-four-forms"
    ],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("صحيحة", "مستفعلن")],
        [cadence("صحيح", "مستفعلن"), cadence("مقطوع", "مستفعلْ", "القطع")],
        ["المسدس التام: عروض صحيحة، وضربان صحيح ومقطوع؛ القطع في الضرب لا في الحشو. ويجيز عتيق الخبن والطي والخبل في أصل الرجز، مع التنبيه إلى ندرة الخبل إذا عمّ جميع التفعيلات."]),
      cadenceForm("مجزوء", [
        cadence("صحيحة", "مستفعلن"),
        cadence("مخبونة", "متفعلن", "الخبن"),
        cadence("مطوية", "مفتعلن", "الطي"),
        cadence("مخبولة", "متعلن", "الخبل")
      ], [
        cadence("صحيح", "مستفعلن"),
        cadence("مخبون", "متفعلن", "الخبن"),
        cadence("مطوي", "مفتعلن", "الطي"),
        cadence("مخبول", "متعلن", "الخبل")
      ], [
        "المربع: تفعيلتان في كل شطر. عتيق يذكر زحافات الرجز الثلاثة على وجه العموم؛ والقسطاس يورد في أمثلة المربع طي العروض والضرب والخبل، ولا يفرد مثالًا للمخبون فيه."
      ]),
      cadenceForm("مشطور", [
        cadence("سالم منقول مختلف فيه", "مستفعلن", null, "source-disputed"),
        cadence("مخبون", "متفعلن", "الخبن"),
        cadence("مطوي", "مفتعلن", "الطي"),
        cadence("مخبول", "متعلن", "الخبل"),
        cadence("مقطوع", "مستفعلْ", "القطع"),
        cadence("مكبول", "متفعلْ", "الخبن والقطع")
      ], [
        cadence("سالم منقول مختلف فيه", "مستفعلن", null, "source-disputed"),
        cadence("مخبون", "متفعلن", "الخبن"),
        cadence("مطوي", "مفتعلن", "الطي"),
        cadence("مخبول", "متعلن", "الخبل"),
        cadence("مقطوع", "مستفعلْ", "القطع"),
        cadence("مكبول", "متفعلْ", "الخبن والقطع")
      ], [
        "المشطورة ثلاث تفعيلات في سطر واحد، والعروض هي الضرب. ينقل القسطاس أن المشطور السالم ليس شعرًا عند الخليل؛ هذا خلاف منسوب لا يُعرض كإجماع. ويورد للمشطور المزاحف الخبن والطي والخبل والقطع والمكبول.",
        "المكبول في القسطاس هو المخبون المقطوع: مستفعلن ← متفعلْ، ويرد إلى فعولن. هذه صورة خاصة موثقة للمشطور، ولا تُنقل إلى التام أو المجزوء."
      ]),
      cadenceForm("منهوك", [
        cadence("صحيحة", "مستفعلن"),
        cadence("مخبونة", "متفعلن", "الخبن"),
        cadence("مطوية", "مفتعلن", "الطي")
      ], [
        cadence("صحيح", "مستفعلن"),
        cadence("مخبون", "متفعلن", "الخبن"),
        cadence("مطوي", "مفتعلن", "الطي")
      ], [
        "المنهوك تفعيلتان في البيت، تفعيلة واحدة في كل نصف. يذكر القسطاس السالم والمخبون والمطوي؛ لم يذكر الخبل في صور المنهوك المعروضة."
      ])
    ]),
    structureMetadata: Object.freeze({
      mashṭur: Object.freeze({
        name: "مشطور الرجز",
        feetPerBayt: 3,
        inputShape: "single-line",
        arudEqualsDarb: true,
        runtimeEnabled: false,
        sourceVariants: Object.freeze([
          { name: "مخبون", output: "متفعلن", change: "الخبن" },
          { name: "مطوي", output: "مفتعلن", change: "الطي" },
          { name: "مخبول", output: "متعلن", change: "الخبل" },
          { name: "مقطوع", output: "مستفعلْ", change: "القطع" },
          { name: "مكبول", output: "متفعلْ", change: "الخبن والقطع", equivalent: "فعولن" }
        ]),
        note: "ثلاث تفعيلات في سطر واحد؛ لا يحلله المحرك عبر خانتي صدر وعجز عاديتين. تحفظ صوره في الموسوعة حتى يضاف مسار إدخال مستقل للسطر المفرد."
      }),
      manhuk: Object.freeze({
        name: "منهوك الرجز",
        feetPerBayt: 2,
        feetPerHemistich: 1,
        runtimeEnabled: true,
        sourceVariants: Object.freeze(["سالم", "مخبون", "مطوي"])
      })
    }),
    sourceNotes: Object.freeze([
      "عتيق يذكر ندرة الخبل في جميع التفعيلات، ويوصي بمراعاة سلامة تفعيلة أخرى أو دخول زحاف واحد فيها لتعويض النقص؛ تحفظ الملاحظة تفسيرية ولا تتحول إلى قيد آلي عابر للشطرين.",
      "القسطاس يذكر في المربع الطي والخبل، وفي المشطور المخبون والمطوي والمخبول والمقطوع والمكبول، وفي المنهوك المخبون والمطوي؛ لا تُسوّى هذه القوائم المختلفة بين الأبنية.",
      "القسطاس ينقل حكمًا منسوبًا إلى الخليل في المشطور السالم؛ يبقى خلافًا منسوبًا لا منعًا عامًا."
    ])
  }),
  ramal: Object.freeze({
    name: "الرمل", sourceStatus: "source-attested-pending-specialist-review",
    evidenceIds: ["mizan-ramal-full-and-majzu-cadences", "qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p79-83", "ahda-ramal-full-and-majzu-cadences"],
    forms: Object.freeze([
      cadenceForm("تام",
        [
          cadence("محذوفة", "فاعلن", "الحذف"),
          cadence("محذوفة مخبونة", "فَعِلُنْ", "الحذف والخبن"),
          cadence("صحيحة في التصريع", "فاعلاتن", null, "first-verse-only")
        ],
        [
          cadence("محذوف", "فاعلن", "الحذف"),
          cadence("مخبون", "فَعِلاتُنْ", "الخبن"),
          cadence("مقصور", "فاعلان", "القصر"),
          cadence("مقصور مخبون", "فَعِلانْ", "القصر والخبن"),
          cadence("صحيح", "فاعلاتن"),
          cadence("محذوف مخبون", "فَعِلُنْ", "الحذف والخبن")
        ],
        [
          "العروض القياسية في التام محذوفة، وترد محذوفة مخبونة؛ ولا تقبل العروض الصحيحة إلا في تصريع المطلع مع ضرب صحيح.",
          "أضرب التام: صحيح، ومخبون، ومحذوف مثل العروض، ومقصور يجوز فيه الخبن. ويجوز خبن العروض المحذوفة؛ فإذا جاءت صورة الحذف والخبن في العروض لزمها الضرب المحذوف المخبون. الخبن يدخل جميع أجزاء الرمل، أما الكف فلا يدخل الضرب مطلقًا."
        ]),
      cadenceForm("مجزوء",
        [cadence("صحيحة", "فاعلاتن"), cadence("مخبونة", "فعلاتن", "الخبن")],
        [cadence("صحيح", "فاعلاتن"), cadence("مخبون", "فعلاتن", "الخبن"), cadence("مسبغ", "فاعلاتان", "التسبيغ"), cadence("محذوف", "فاعلن", "الحذف")],
        ["المربع: فاعلاتن مرتان في كل شطر. يذكر القسطاس صورًا مزاحفة متعددة، بينما يفصل عتيق ثلاثة أضرب للمجزوء؛ أبقينا التسبيغ والحذف مضبوطين في الضرب."])
    ])
  }),
  saree: Object.freeze({
    name: "السريع", sourceStatus: "source-attested",
    evidenceIds: ["qistas-sari-position-restrictions"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("مطوية مكسوفة", "فاعلن", "الطي والكسف")],
        [cadence("مطوي مكسوف", "فاعلن", "الطي والكسف"), cadence("أصلم", "فعْلن", "الصلم"), cadence("مطوي موقوف", "مفعلاتْ", "الطي والوقف")]),
      cadenceForm("تام", [cadence("مخبولة مكسوفة", "فعَلن", "الخبل والكسف")],
        [cadence("مخبول مكسوف", "فعَلن", "الخبل والكسف"), cadence("أصلم", "فعْلن", "الصلم")])
    ]),
    otherStructures: Object.freeze(["مشطور: موقوف أو مكسوف"])
  }),
  munsarih: Object.freeze({
    name: "المنسرح", sourceStatus: "source-attested",
    evidenceIds: ["qistas-munsarih-buildings-and-khabl-position"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("مطوية", "مستعلن", "الطي")],
        [cadence("مطوي", "مستعلن", "الطي"), cadence("مقطوع", "مستفعلْ", "القطع")])
    ]),
    otherStructures: Object.freeze(["منهوك: الوقف أو الكسف في مفعولات"])
  }),
  khafif: Object.freeze({
    name: "الخفيف", sourceStatus: "source-attested",
    evidenceIds: ["ateeq-khafif-full-forms-p99-100", "ateeq-khafif-majzu-p102", "qistas-khafif-no-tayy-in-mustafeilun", "ahda-khafif-muaqaba-between-middle-and-final"],
    forms: Object.freeze([
      cadenceForm("تام",
        [cadence("صحيحة", "فاعلاتن"), cadence("مخبونة", "فعلاتن", "الخبن"), cadence("مشعثة في التصريع", "فالاتن", "التشعيث", "first-verse-only")],
        [cadence("صحيح", "فاعلاتن"), cadence("مخبون", "فعلاتن", "الخبن"), cadence("محذوف", "فاعلن", "الحذف"), cadence("مشعث", "فالاتن", "التشعيث")],
        ["التشعيث في الضرب، وفي العروض عند التصريع فقط؛ الكف في فاعلاتن قبيح شاذ. لا طي ولا خبل في مستفع لن. تطبق المعاقبة على زوجي الأسباب المتجاورين الموثقين."]),
      cadenceForm("مجزوء", [cadence("صحيحة", "مستفع لن"), cadence("مخبونة", "متفع لن", "الخبن")],
        [cadence("صحيح", "مستفع لن"), cadence("مخبون مقصور", "متفع لْ", "الخبن والقصر"), cadence("مخبون", "متفع لن", "الخبن")])
    ])
  }),
  mudari: Object.freeze({
    name: "المضارع", sourceStatus: "source-attested",
    evidenceIds: ["qistas-mudari-majzu-muraqaba-and-kaf"],
    forms: Object.freeze([
      cadenceForm("مجزوء", [cadence("صحيحة", "فاع لاتن")], [cadence("صحيح", "فاع لاتن")],
        ["الحشو مفاعيلن لا تستعمل سالمة؛ يجب القبض أو الكف بالمراقبة."])
    ])
  }),
  muqtadib: Object.freeze({
    name: "المقتضب", sourceStatus: "source-attested",
    evidenceIds: ["ateeq-muqtadab-form-p110-111", "mizan-muqtadib-final-tayy"],
    forms: Object.freeze([
      cadenceForm("مجزوء", [cadence("مطوية وجوبًا", "مفتعلن", "الطي")], [cadence("مطوي وجوبًا", "مفتعلن", "الطي")],
        ["الطي لازم في مستفعلن الأخيرة من الصدر والعجز؛ لا يمدد إلى الحشو."])
    ])
  }),
  mujtath: Object.freeze({
    name: "المجتث", sourceStatus: "source-attested",
    evidenceIds: ["ateeq-mujtath-khabn-only-p116", "qistas-mujtath-majzu-and-allowed-changes"],
    forms: Object.freeze([
      cadenceForm("مجزوء", [cadence("صحيحة", "فاعلاتن"), cadence("مخبونة", "فعلاتن", "الخبن")],
        [cadence("صحيح", "فاعلاتن"), cadence("مخبون", "فعلاتن", "الخبن"), cadence("مشعث", "فالاتن", "التشعيث")],
        ["مستفع لن في الحشو تقبل الخبن ولا تقبل الطي."])
    ])
  }),
  mutaqarib: Object.freeze({
    name: "المتقارب", sourceStatus: "source-attested-with-dispute",
    sourceNotes: Object.freeze([
      "الخرم في أول تفعيلة من الشطر: الثلم من فعولن السالمة، والثرم من فعولن المقبوضة. الصدر هو الأصل، والقسطاس ينقل جوازه في الابتداء عند بعضهم؛ لا يفتح في التفعيلات اللاحقة.",
      "المجزوء القياسي عروضه محذوفة وضربه محذوف أو أبتر. ويورد القسطاس صورة خاصة في المسدس المزاحف: أبتر العروض مع محذوف الضرب فقط.",
      "يعتمد المحرك منع قبض التفعيلة الواقعة قبل الضرب المحذوف أو الأبتر على مذهب الخليل، مع حفظ قول غيره في سجل الخلاف."
    ]),
    evidenceIds: ["qistas-mutaqarib-qabd-dispute", "qistas-mutaqarib-majzu-abtar-arud-mahdhuf-darb"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("صحيحة", "فعولن"), cadence("مقبوضة", "فعول", "القبض"), cadence("محذوفة", "فعَلْ", "الحذف")],
        [cadence("صحيح", "فعولن"), cadence("محذوف", "فعَلْ", "الحذف"), cadence("مقصور", "فعولْ", "القصر"), cadence("أبتر", "فعْ", "البتر")],
        ["القبض لا يدخل الضرب. يعتمد المحرك منع قبض التفعيلة السابقة مباشرة للضرب المحذوف أو الأبتر على مذهب الخليل، مع حفظ الخلاف."]),
      cadenceForm("مجزوء", [cadence("محذوفة", "فعَلْ", "الحذف"), cadence("أبتر — صورة خاصة", "فعْ", "البتر", "source-attested-pending-scan-cross-check")],
        [cadence("محذوف", "فعَلْ", "الحذف"), cadence("أبتر", "فعْ", "البتر")],
        ["الصورتان القياسيتان: محذوف العروض مع محذوف الضرب أو أبتره. ويضاف في القسطاس اقتران أبتر العروض بمحذوف الضرب وحده؛ لا يُستنتج منه جواز أبتر العروض مع أبتر الضرب."])
    ])
  }),
  mutadarik: Object.freeze({
    name: "المتدارك", sourceStatus: "source-attested-with-cause-dispute",
    evidenceIds: ["ateeq-mutadarik-forms-p130", "qistas-rakd-mutadarik-alias", "ahda-mutadarik-arud-darb-p73"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("صحيحة", "فاعلن")], [cadence("صحيح", "فاعلن")],
        ["صورة فعلن قد تفسر بالتشعيث أو القطع أو الإضمار بعد الخبن؛ الخلاف في تسمية التغيير لا ينشئ عروضًا أو ضربًا إضافيًا."]),
      cadenceForm("مجزوء", [cadence("صحيحة", "فاعلن")],
        [cadence("صحيح", "فاعلن"), cadence("مخبون مرفل", "فعلاتن", "الخبن والترفيل"), cadence("مذيل", "فاعلان", "التذييل")])
    ])
  })
});

export function getMeterCadenceMatrixEntry(meterKey, form) {
  const canonicalMeterKey = meterKey.endsWith("-majzu") || meterKey.endsWith("-manhuk")
    ? meterKey.replace(/-(?:majzu|manhuk)$/u, "")
    : meterKey === "basit-mukhalla" ? "basit" : meterKey;
  const meter = METER_CADENCE_MATRIX[canonicalMeterKey];
  return meter?.forms.filter(item => item.form === form) ?? [];
}

export const RULE_COVERAGE = Object.freeze({
  status: "provisional-pending-seven-book-verification",
  meterCount: Object.keys(METER_RULE_LICENSES).length,
  note: "جدول القواعد الحالي مرحلة أولية محفوظة من الإصدار السابق، ولم يُطابق بعد صفحةً بصفحة مع الكتب السبعة. لا تُعد أي قاعدة معتمدة علميًا قبل توثيق الكتاب والصفحة والباب والشاهد ومراجعتها؛ وما لم يُسجل يعني غير مغطى بعد، لا أنه ممتنع شعرًا."
});

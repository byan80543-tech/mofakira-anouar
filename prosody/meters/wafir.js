import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "wafir",
  ruleLicenses: Object.freeze({
  wafir: {
    hashw: {
      mafaalatun: ["العصب", "العقل", "النقص", "العضب", "الأقصم", "الأجم", "الأعقص"]
    },
    arud: { faulun: ["القطف"] },
    darb: {
      faulun: ["القطف"],
      mafaalatun: ["العصب", "القطف"]
    }
  }
}),
  formRuleLicenses: Object.freeze({
  "wafir-majzu": {
    // Opening-foot variants are source-listed; endings remain narrower.
    hashw: { mafaalatun: ["العصب", "العقل", "النقص", "العضب", "الأقصم", "الأجم", "الأعقص"] },
    arud: { mafaalatun: ["العصب"] },
    darb: { mafaalatun: ["العصب"] }
  }
}),
  formPolicies: Object.freeze({
  wafir: { tajzia: "permissible", defaultForm: "تام أو مجزوء" }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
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
  }
}),
  reviewQueue: Object.freeze([
    {
        meterKey: "wafir-majzu", location: "darb", footKey: "mafaalatun", rule: "القطف",
        status: "source-attested-contextual-not-enabled",
        sourceIds: ["al-qistas-fi-ilm-al-arud", "ahda-sabil"],
        evidenceIds: ["qistas-wafir-hashw-and-endings", "ahda-wafir-qutuf-and-majzu-forms-p37"],
        note: "ورد شاهد قطف ضرب المربع في التفريغ النصي للقسطاس، ولم تقابل صورته المطبوعة بعد؛ بينما يفصل أهدى سبيل ضرب مجزوء الوافر إلى صحيح ومعصوب. يبقى القطف قيد الموازنة ولا يدخل المطابقة الآلية قبل حسم اختلاف المصدرين."
      }
  ]),
  cadenceMatrix: Object.freeze({
  wafir: Object.freeze({
    name: "الوافر", sourceStatus: "source-attested",
    evidenceIds: ["ahda-wafir-qutuf-and-majzu-forms-p37", "qistas-wafir-hashw-and-endings"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("مقطوفة", "فعولن", "القطف")], [cadence("مقطوف", "فعولن", "القطف")]),
      cadenceForm("مجزوء", [cadence("صحيحة", "مفاعلتن"), cadence("معصوبة", "مفاعلْتن", "العصب")],
        [cadence("صحيح", "مفاعلتن"), cadence("معصوب", "مفاعلْتن", "العصب")],
        ["ورد القطف في ضرب المربع في التفريغ النصي للقسطاس ولم تقابل صورته المطبوعة بعد؛ ويختلف عن حصر أهدى سبيل للضرب في الصحيح والمعصوب، لذلك يبقى قيد المراجعة ولا يفعّل آليًا."])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "wafir", name: "الوافر", form: "تام", feet: ["mafaalatun", "mafaalatun", "faulun"] },
    { key: "wafir-majzu", name: "مجزوء الوافر", form: "مجزوء", feet: ["mafaalatun", "mafaalatun"] }
  ]),
  witnesses: Object.freeze([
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
  ])
});


export const METER_RUNTIME = createMeterRuntime(["wafir", "wafir-majzu"], {
  baseVariant({ meterKey, footKey, position, count, location, getMeterRuleLicense }) {
    if (meterKey !== "wafir" || footKey !== "faulun" || position !== count - 1) return null;
    const license = getMeterRuleLicense(meterKey, location, footKey, "القطف");
    return license ? { rule: "القطف", license } : null;
  },
  addPreCompoundVariants({ meterKey, footKey, position, count, role, base }, add, helpers) {
    const { removePatternBit, setPatternBit } = helpers;
    if ((meterKey === "wafir" || meterKey === "wafir-majzu")
        && footKey === "mafaalatun" && position === 0) {
      add(removePatternBit(base, 0), "العضب");
      add(removePatternBit(setPatternBit(base, 4, "0"), 0), "الأقصم");
      add(removePatternBit(removePatternBit(base, 4), 0), "الأجم");
      add(removePatternBit(removePatternBit(setPatternBit(base, 4, "0"), 6), 0), "الأعقص");
    }
    if (meterKey === "wafir-majzu" && footKey === "mafaalatun"
        && position === count - 1 && role === "darb") {
      const asab = setPatternBit(base, 4, "0");
      add(asab.slice(0, -2), "القطف");
    }
  }
});

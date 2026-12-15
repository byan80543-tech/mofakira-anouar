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
      faulun: ["القطف"]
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
    arud: { mafaalatun: { "العصب": [
      "ahda-wafir-qutuf-and-majzu-forms-p37",
      "ateeq-wafir-tam-and-majzu-cadences-p55-57"
    ] } },
    darb: { mafaalatun: { "العصب": [
      "ahda-wafir-qutuf-and-majzu-forms-p37",
      "ateeq-wafir-tam-and-majzu-cadences-p55-57"
    ] } }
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
    arud: { faulun: { "القطف": [
      "qistas-wafir-hashw-and-endings",
      "ahda-wafir-qutuf-and-majzu-forms-p37",
      "ateeq-wafir-tam-and-majzu-cadences-p55-57"
    ] } },
    darb: {
      faulun: { "القطف": [
        "qistas-wafir-hashw-and-endings",
        "ahda-wafir-qutuf-and-majzu-forms-p37",
        "ateeq-wafir-tam-and-majzu-cadences-p55-57"
      ] }
    }
  }
}),
  reviewQueue: Object.freeze([
    {
        meterKey: "wafir-majzu", location: "darb", footKey: "mafaalatun", rule: "القطف",
        status: "source-attested-contextual-not-enabled",
        sourceIds: ["al-qistas-fi-ilm-al-arud", "mizan-al-dhahab", "ahda-sabil", "ilm-al-arud-wa-alqafiya"],
        evidenceIds: [
          "qistas-wafir-hashw-and-endings",
          "mizan-wafir-full-and-majzu-forms",
          "ahda-wafir-qutuf-and-majzu-forms-p37",
          "ateeq-wafir-tam-and-majzu-cadences-p55-57"
        ],
        note: "يثبت القسطاس في الصفحة المطبوعة 76 شاهدًا صريحًا لقطف ضرب المربع. وهو وجه سياقي نادر خاص بالمربع، لا تنص عليه صور مجزوء الوافر القياسية في ميزان الذهب وأهدى سبيل وعتيق؛ لذلك يبقى موثقًا في سجل الشواهد ولا يدخل المطابقة الآلية العامة."
      }
  ]),
  cadenceMatrix: Object.freeze({
  wafir: Object.freeze({
    name: "الوافر", sourceStatus: "source-attested",
    evidenceIds: [
      "ahda-wafir-qutuf-and-majzu-forms-p37",
      "qistas-wafir-hashw-and-endings",
      "mizan-wafir-full-and-majzu-forms",
      "ateeq-wafir-tam-and-majzu-cadences-p55-57"
    ],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("مقطوفة", "فعولن", "القطف")], [cadence("مقطوف", "فعولن", "القطف")]),
      cadenceForm("مجزوء", [cadence("صحيحة", "مفاعلتن"), cadence("معصوبة", "مفاعيلن", "العصب")],
        [cadence("صحيح", "مفاعلتن"), cadence("معصوب", "مفاعيلن", "العصب")],
        ["أثبت القسطاس شاهدًا نادرًا لقطف ضرب المربع؛ أما ميزان الذهب وأهدى سبيل وعتيق فتسوق الصورة القياسية لمجزوء الوافر بضرب صحيح أو معصوب. يبقى شاهد القسطاس قيد مقابلة النسخة المصورة، فلا يتحول إلى ترخيص آلي عام."])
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
    // Qistas records a rare qataf witness in the square darb; the exact tuple
    // is deliberately blocked by reviewQueue: it is a contextual square-only exception.
    if (meterKey === "wafir-majzu" && footKey === "mafaalatun"
        && position === count - 1 && role === "darb") {
      const asab = setPatternBit(base, 4, "0");
      add(asab.slice(0, -2), "القطف");
    }
  }
});

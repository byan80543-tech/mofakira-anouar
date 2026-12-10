import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "tawil",
  ruleLicenses: Object.freeze({
  tawil: {
    hashw: {
      faulun: ["القبض"],
      mafailun: ["القبض", "الكف"]
    },
    arud: { mafailun: ["القبض"] },
    darb: { mafailun: ["القبض", "الحذف"] }
  }
}),
  formRuleLicenses: Object.freeze({}),
  formPolicies: Object.freeze({
  tawil: { tajzia: "prohibited", defaultForm: "تام" }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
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
  }
}),
  reviewQueue: Object.freeze([]),
  cadenceMatrix: Object.freeze({
  tawil: Object.freeze({
    name: "الطويل", sourceStatus: "source-attested",
    evidenceIds: ["ateeq-tawil-base-and-arud-p28", "mizan-tawil-arud-paired", "qistas-tawil-arud-and-darb"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("مقبوضة", "مفاعلن", "القبض")],
        [cadence("مقبوض", "مفاعلن", "القبض"), cadence("محذوف", "مفاعي (تنقل إلى فعولن)", "الحذف"), cadence("صحيح", "مفاعيلن")])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "tawil", name: "الطويل", feet: ["faulun", "mafailun", "faulun", "mafailun"] }
  ]),
  witnesses: Object.freeze([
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
      }
  ])
});


export const METER_RUNTIME = createMeterRuntime(["tawil"], {
  actualName({ footKey, rule }) {
    return footKey === "mafailun" && rule === "القبض" ? "مفاعلن" : null;
  },
  addPostCompoundVariants({ meterKey, location, base, footKey }, add) {
    if (meterKey === "tawil" && location === "darb" && base.endsWith("10") && footKey !== "faulun") {
      add(base.slice(0, -2), "الحذف");
    }
  }
});

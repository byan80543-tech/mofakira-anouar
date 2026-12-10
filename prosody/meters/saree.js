import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "saree",
  ruleLicenses: Object.freeze({
  saree: {
    hashw: {
      mustafilun: ["الخبن", "الطي", "الخبل"],
      mafoolatu: ["الخبن", "الطي"]
    }
  }
}),
  formRuleLicenses: Object.freeze({}),
  formPolicies: Object.freeze({
  saree: { tajzia: "prohibited", defaultForm: "تام", otherForms: ["مشطور"] }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
  saree: {
    hashw: {
      mustafilun: { "الخبن": ["qistas-sari-position-restrictions"], "الطي": ["qistas-sari-position-restrictions"], "الخبل": ["qistas-sari-position-restrictions"] },
      mafoolatu: { "الخبن": ["qistas-sari-position-restrictions"], "الطي": ["qistas-sari-position-restrictions"] }
    }
  }
}),
  reviewQueue: Object.freeze([]),
  cadenceMatrix: Object.freeze({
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
  })
}),
  catalog: Object.freeze([
    { key: "saree", name: "السريع", feet: ["mustafilun", "mustafilun", "mafoolatu"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["saree"]);

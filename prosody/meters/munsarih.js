import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "munsarih",
  ruleLicenses: Object.freeze({
  munsarih: {
    hashw: {
      mustafilun: ["الخبن", "الطي"],
      mafoolatu: ["الخبن", "الطي"]
    }
  }
}),
  formRuleLicenses: Object.freeze({}),
  formPolicies: Object.freeze({
  munsarih: { tajzia: "prohibited", defaultForm: "تام", otherForms: ["منهوك"] }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({}),
  reviewQueue: Object.freeze([]),
  cadenceMatrix: Object.freeze({
  munsarih: Object.freeze({
    name: "المنسرح", sourceStatus: "source-attested",
    evidenceIds: ["qistas-munsarih-buildings-and-khabl-position"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("مطوية", "مستعلن", "الطي")],
        [cadence("مطوي", "مستعلن", "الطي"), cadence("مقطوع", "مستفعلْ", "القطع")])
    ]),
    otherStructures: Object.freeze(["منهوك: الوقف أو الكسف في مفعولات"])
  })
}),
  catalog: Object.freeze([
    { key: "munsarih", name: "المنسرح", feet: ["mustafilun", "mafoolatu", "mustafilun"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["munsarih"]);

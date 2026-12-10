import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "mujtath",
  ruleLicenses: Object.freeze({
  mujtath: {
    hashw: {
      mustafeilun: ["الخبن", "الكف"],
      failatun: ["الخبن", "الكف"]
    }
  }
}),
  formRuleLicenses: Object.freeze({}),
  formPolicies: Object.freeze({
  mujtath: { tajzia: "obligatory", defaultForm: "مجزوء" }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
  mujtath: {
    hashw: {
      mustafeilun: { "الخبن": ["ateeq-mujtath-khabn-only-p116", "qistas-mujtath-majzu-and-allowed-changes"], "الكف": ["qistas-mujtath-majzu-and-allowed-changes"] },
      failatun: { "الخبن": ["qistas-mujtath-majzu-and-allowed-changes"], "الكف": ["qistas-mujtath-majzu-and-allowed-changes"] }
    }
  }
}),
  reviewQueue: Object.freeze([
    {
        meterKey: "mujtath", location: "hashw", footKey: "failatun", rule: "الكف",
        status: "source-disputed-contextual",
        sourceIds: ["al-qistas-fi-ilm-al-arud"],
        evidenceIds: ["qistas-mujtath-majzu-and-allowed-changes"],
        note: "القسطاس يربط كف فاعلاتن بسلامة مستفع لن وينقل خلافًا في هذه الصورة؛ يحتاج الترخيص إلى فحص التفعيلة المجاورة."
      }
  ]),
  cadenceMatrix: Object.freeze({
  mujtath: Object.freeze({
    name: "المجتث", sourceStatus: "source-attested",
    evidenceIds: ["ateeq-mujtath-khabn-only-p116", "qistas-mujtath-majzu-and-allowed-changes"],
    forms: Object.freeze([
      cadenceForm("مجزوء", [cadence("صحيحة", "فاعلاتن"), cadence("مخبونة", "فعلاتن", "الخبن")],
        [cadence("صحيح", "فاعلاتن"), cadence("مخبون", "فعلاتن", "الخبن"), cadence("مشعث", "فالاتن", "التشعيث")],
        ["مستفع لن في الحشو تقبل الخبن ولا تقبل الطي."])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "mujtath", name: "المجتث", feet: ["mustafeilun", "failatun"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["mujtath"]);

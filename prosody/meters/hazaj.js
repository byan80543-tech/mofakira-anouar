import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "hazaj",
  ruleLicenses: Object.freeze({
  hazaj: {}
}),
  formRuleLicenses: Object.freeze({}),
  formPolicies: Object.freeze({
  hazaj: { tajzia: "obligatory", defaultForm: "مجزوء", dispute: "ينسب إلى الأخفش والزجاج إجازة التمام؛ لا يعتمدها القالب الافتراضي." }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({}),
  reviewQueue: Object.freeze([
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
      }
  ]),
  cadenceMatrix: Object.freeze({
  hazaj: Object.freeze({
    name: "الهزج", sourceStatus: "source-attested",
    evidenceIds: ["qistas-hazaj-majzu-and-qabd-position"],
    forms: Object.freeze([
      cadenceForm("مجزوء", [cadence("صحيحة", "مفاعيلن")],
        [cadence("صحيح", "مفاعيلن"), cadence("محذوف", "مفاعلْ", "الحذف")],
        ["لا يجيز هذا الجدول القبض في العروض أو الضرب؛ موضعه وخلاف الزجاج محفوظان في سجل المراجعة."])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "hazaj", name: "الهزج", feet: ["mafailun", "mafailun"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["hazaj"], {
  allowVariant({ meterKey }) { return meterKey !== "hazaj"; }
});

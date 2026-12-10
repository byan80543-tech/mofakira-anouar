import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "madid",
  ruleLicenses: Object.freeze({
  madid: {
    hashw: {
      failatun: ["الخبن", "الكف", "الشكل"],
      failun: ["الخبن"]
    }
  }
}),
  formRuleLicenses: Object.freeze({}),
  formPolicies: Object.freeze({
  madid: { tajzia: "obligatory", defaultForm: "مجزوء", note: "الاستعمال المشهور في التقسيم التعليمي واجب الجزء." }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
  madid: {
    hashw: { failatun: { "الخبن": ["ateeq-madid-forms-p39", "qistas-madid-structures"] } }
  }
}),
  reviewQueue: Object.freeze([]),
  cadenceMatrix: Object.freeze({
  madid: Object.freeze({
    name: "المديد", sourceStatus: "source-attested",
    evidenceIds: ["ateeq-madid-forms-p39", "qistas-madid-structures"],
    forms: Object.freeze([
      cadenceForm("مجزوء",
        [cadence("صحيحة", "فاعلاتن"), cadence("محذوفة", "فاعلن", "الحذف"), cadence("محذوفة مخبونة", "فعِلن", "الحذف والخبن")],
        [cadence("صحيح", "فاعلاتن"), cadence("مقصور", "فاعلاتْ", "القصر"), cadence("محذوف مخبون", "فعِلن", "الحذف والخبن")],
        ["يسمي عتيق الصورة المستعملة ذات الثلاث تفعيلات في الشطر مديدًا تامًا؛ ويصنفها جدول التجزئة الدائري واجبة الجزء. حُفظ الاسمان دون تغيير بنية الوزن.", "في الحشو معاقبة بين كف فاعلاتن وخبن فاعلن؛ لا يجتمع الحذفان في الزوج المتجاور."])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "madid", name: "المديد", feet: ["failatun", "failun", "failatun"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["madid"]);

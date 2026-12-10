import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "khafif",
  ruleLicenses: Object.freeze({
  khafif: {
    hashw: {
      failatun: ["الخبن", "الكف", "الشكل"],
      mustafeilun: ["الخبن", "الكف"]
    }
  }
}),
  formRuleLicenses: Object.freeze({}),
  formPolicies: Object.freeze({
  khafif: { tajzia: "permissible", defaultForm: "تام أو مجزوء" }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({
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
}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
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
  }
}),
  reviewQueue: Object.freeze([
    {
        meterKey: "khafif", location: "hashw", footKey: "mustafeilun", rule: "الطي",
        status: "explicitly-prohibited-by-source",
        sourceIds: ["al-qistas-fi-ilm-al-arud"],
        evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
        note: "القسطاس ينص على منع الطي في مستفع لن في الخفيف."
      },
    {
        meterKey: "khafif", location: "hashw", footKey: "mustafeilun", rule: "الخبل",
        status: "explicitly-prohibited-by-source",
        sourceIds: ["al-qistas-fi-ilm-al-arud"],
        evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
        note: "القسطاس ينص على منع الخبل في مستفع لن في الخفيف."
      }
  ]),
  cadenceMatrix: Object.freeze({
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
  })
}),
  catalog: Object.freeze([
    { key: "khafif", name: "الخفيف", feet: ["failatun", "mustafeilun", "failatun"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["khafif"]);

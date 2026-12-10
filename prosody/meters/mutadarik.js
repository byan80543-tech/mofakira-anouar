import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "mutadarik",
  ruleLicenses: Object.freeze({
  mutadarik: {
    hashw: { failun: ["الخبن", "التشعيث"] }
  }
}),
  formRuleLicenses: Object.freeze({
  "mutadarik-majzu": {
    darb: { failun: ["التذييل", "الخبن والترفيل"] }
  }
}),
  formPolicies: Object.freeze({
  mutadarik: { tajzia: "permissible", defaultForm: "تام أو مجزوء" }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
  mutadarik: {
    hashw: { failun: { "الخبن": ["ateeq-mutadarik-forms-p130"], "التشعيث": ["ateeq-mutadarik-forms-p130"] } }
  },
  "mutadarik-majzu": {
    darb: { failun: { "التذييل": ["ateeq-mutadarik-forms-p130"], "الخبن والترفيل": ["ateeq-mutadarik-forms-p130"] } }
  }
}),
  reviewQueue: Object.freeze([
    {
        meterKey: "mutadarik", location: "hashw", footKey: "failun", rule: "القطع",
        status: "source-disputed-alias-not-enabled",
        sourceIds: ["al-qistas-fi-ilm-al-arud", "ahda-sabil"],
        evidenceIds: ["qistas-rakd-mutadarik-alias", "ahda-mutadarik-arud-darb-p73"],
        note: "صورة فعلن في المتدارك لها تفسيرات اصطلاحية متعددة: التشعيث أو القطع أو الإضمار بعد الخبن. لا يُنشأ ترخيص مستقل باسم القطع حتى لا تتكرر الصورة نفسها بأسماء متعارضة؛ يعتمد المحرك الصورة الصوتية الموثقة دون مضاعفة التحليل."
      }
  ]),
  cadenceMatrix: Object.freeze({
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
}),
  catalog: Object.freeze([
    { key: "mutadarik", name: "المتدارك", form: "تام", feet: ["failun", "failun", "failun", "failun"] },
    { key: "mutadarik-majzu", name: "مجزوء المتدارك", form: "مجزوء", feet: ["failun", "failun", "failun"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["mutadarik", "mutadarik-majzu"], {
  addPreCompoundVariants({ meterKey, footKey, base }, add, helpers) {
    if ((meterKey === "mutadarik" || meterKey === "mutadarik-majzu") && footKey === "failun") {
      add(helpers.removePatternBit(base, 2), "التشعيث");
    }
  },
  addPostCompoundVariants({ meterKey, footKey, location, base }, add, helpers) {
    if (meterKey === "mutadarik-majzu" && footKey === "failun" && location === "darb") {
      add(base + "0", "التذييل");
      add(helpers.removePatternBit(base, 1) + "10", "الخبن والترفيل");
    }
  }
});

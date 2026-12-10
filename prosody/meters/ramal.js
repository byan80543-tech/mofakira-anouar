import { cadence, cadenceForm } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "ramal",
  ruleLicenses: Object.freeze({
  ramal: {
    hashw: {
      failatun: ["الخبن", "الكف", "الشكل"]
    }
  }
}),
  formRuleLicenses: Object.freeze({
  ramal: {
    hashw: { failatun: ["الخبن", "الكف", "الشكل"] },
    // The full arud is normally deleted; its deletion may also take khabn.
    // The sound form is filtered separately and enabled only by verified tasri.
    arud: { failatun: ["الحذف", "الحذف والخبن"] },
    // The full darb may be complete, makhbun, maqsur (with khabn),
    // or deleted like the arud. Kaf is not permitted in the full Ramal darb.
    darb: { failatun: ["سالمة", "الخبن", "الحذف", "القصر", "القصر والخبن", "الحذف والخبن"] }
  },
  "ramal-majzu": {
    hashw: { failatun: ["الخبن", "الكف", "الشكل"] },
    arud: { failatun: ["سالمة", "الخبن"] },
    darb: { failatun: ["سالمة", "الخبن", "التسبيغ", "الحذف"] }
  }
}),
  formPolicies: Object.freeze({
  ramal: { tajzia: "permissible", defaultForm: "تام أو مجزوء" }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({
  ramal: { arud: { failatun: ["الحذف", "الحذف والخبن"] } },
  "ramal-majzu": {
    arud: { failatun: ["سالمة", "الخبن"] },
    darb: { failatun: ["سالمة", "الخبن", "التسبيغ", "الحذف"] }
  }
}),
  ruleEvidence: Object.freeze({
  ramal: {
    hashw: { failatun: {
      "الخبن": ["ahda-ramal-full-and-majzu-cadences", "qistas-ramal-structures"],
      "الكف": ["ahda-ramal-full-and-majzu-cadences", "qistas-ramal-structures"],
      "الشكل": ["qistas-ramal-structures"]
    } },
    arud: { failatun: {
      "الحذف": ["mizan-ramal-full-and-majzu-cadences", "ateeq-ramal-full-and-majzu-p80-82", "ahda-ramal-full-and-majzu-cadences"],
      "الحذف والخبن": ["ahda-ramal-full-and-majzu-cadences"]
    } },
    darb: { failatun: {
      "سالمة": ["mizan-ramal-full-and-majzu-cadences", "ateeq-ramal-full-and-majzu-p80-82", "ahda-ramal-full-and-majzu-cadences"],
      "الحذف": ["mizan-ramal-full-and-majzu-cadences", "ateeq-ramal-full-and-majzu-p80-82", "ahda-ramal-full-and-majzu-cadences"],
      "الخبن": ["ahda-ramal-full-and-majzu-cadences"],
      "القصر": ["mizan-ramal-full-and-majzu-cadences", "ateeq-ramal-full-and-majzu-p80-82", "ahda-ramal-full-and-majzu-cadences"],
      "القصر والخبن": ["ahda-ramal-full-and-majzu-cadences"],
      "الحذف والخبن": ["ahda-ramal-full-and-majzu-cadences"]
    } }
  },
  "ramal-majzu": {
    hashw: { failatun: {
      "الخبن": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p80-82"],
      "الكف": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p80-82"],
      "الشكل": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p80-82"]
    } },
    arud: { failatun: { "الخبن": ["ateeq-ramal-full-and-majzu-p80-82"] } },
    darb: { failatun: {
      "الخبن": ["ateeq-ramal-full-and-majzu-p80-82"],
      "التسبيغ": ["qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p80-82"],
      "الحذف": ["ateeq-ramal-full-and-majzu-p80-82"]
    } }
  }
}),
  reviewQueue: Object.freeze([]),
  cadenceMatrix: Object.freeze({
  ramal: Object.freeze({
    name: "الرمل", sourceStatus: "source-attested-pending-specialist-review",
    evidenceIds: ["mizan-ramal-full-and-majzu-cadences", "qistas-ramal-structures", "ateeq-ramal-full-and-majzu-p80-82", "ahda-ramal-full-and-majzu-cadences"],
    forms: Object.freeze([
      cadenceForm("تام",
        [
          cadence("محذوفة", "فاعلن", "الحذف"),
          cadence("محذوفة مخبونة", "فَعِلُنْ", "الحذف والخبن"),
          cadence("صحيحة في التصريع", "فاعلاتن", null, "first-verse-only")
        ],
        [
          cadence("محذوف", "فاعلن", "الحذف"),
          cadence("مخبون", "فَعِلاتُنْ", "الخبن"),
          cadence("مقصور", "فاعلان", "القصر"),
          cadence("مقصور مخبون", "فَعِلانْ", "القصر والخبن"),
          cadence("صحيح", "فاعلاتن"),
          cadence("محذوف مخبون", "فَعِلُنْ", "الحذف والخبن")
        ],
        [
          "العروض القياسية في التام محذوفة، وترد محذوفة مخبونة؛ ولا تقبل العروض الصحيحة إلا في تصريع المطلع مع ضرب صحيح.",
          "أضرب التام: صحيح، ومخبون، ومحذوف مثل العروض، ومقصور يجوز فيه الخبن. ويجوز خبن العروض المحذوفة؛ فإذا جاءت صورة الحذف والخبن في العروض لزمها الضرب المحذوف المخبون. الخبن يدخل جميع أجزاء الرمل، أما الكف فلا يدخل الضرب مطلقًا."
        ]),
      cadenceForm("مجزوء",
        [cadence("صحيحة", "فاعلاتن"), cadence("مخبونة", "فعلاتن", "الخبن")],
        [cadence("صحيح", "فاعلاتن"), cadence("مخبون", "فعلاتن", "الخبن"), cadence("مسبغ", "فاعلاتان", "التسبيغ"), cadence("محذوف", "فاعلن", "الحذف")],
        ["المربع: فاعلاتن مرتان في كل شطر. يذكر القسطاس صورًا مزاحفة متعددة، بينما يفصل عتيق ثلاثة أضرب للمجزوء؛ أبقينا التسبيغ والحذف مضبوطين في الضرب."])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "ramal", name: "الرمل", form: "تام", feet: ["failatun", "failatun", "failatun"] },
    { key: "ramal-majzu", name: "مجزوء الرمل", form: "مجزوء", feet: ["failatun", "failatun"] }
  ]),
  witnesses: Object.freeze([])
});

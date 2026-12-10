import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "kamil",
  ruleLicenses: Object.freeze({
  kamil: {
    hashw: {
      mutafailun: ["الإضمار", "الوقص", "الخزل"]
    },
    arud: { mutafailun: ["الإضمار"] },
    darb: { mutafailun: ["الإضمار"] }
  }
}),
  formRuleLicenses: Object.freeze({
  "kamil-majzu": {
    hashw: { mutafailun: ["الإضمار", "الوقص", "الخزل"] },
    arud: { mutafailun: ["الإضمار"] },
    darb: {
      // The square Kamil darb admits the source-attested waqs/khazl
      // combinations with tadhyil and tarfil; these do not license arud,
      // sound darb, maqtu darb, or the full six-foot Kamil.
      mutafailun: [
        "الإضمار", "القطع", "الإضمار والقطع",
        "التذييل", "الترفيل",
        "الإضمار والتذييل", "الإضمار والترفيل",
        "الوقص والتذييل", "الخزل والتذييل",
        "الوقص والترفيل", "الخزل والترفيل"
      ]
    }
  }
}),
  formPolicies: Object.freeze({
  kamil: { tajzia: "permissible", defaultForm: "تام أو مجزوء" }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
  kamil: {
    hashw: { mutafailun: { "الإضمار": ["qistas-kamil-structures"] } }
  },
  "kamil-majzu": {
    hashw: {
      mutafailun: {
        "الإضمار": ["ahda-kamil-tam-and-majzu-p40"],
        "الوقص": ["ahda-kamil-tam-and-majzu-p40"],
        "الخزل": ["ahda-kamil-tam-and-majzu-p40"]
      }
    },
    arud: {
      mutafailun: {
        "الإضمار": ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61"]
      }
    },
    darb: {
      mutafailun: {
        "الإضمار": ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61"],
        "القطع": ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61"],
        "الإضمار والقطع": ["ateeq-kamil-majzu-cadences-p61"],
        "التذييل": ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61"],
        "الترفيل": ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61"],
        "الإضمار والتذييل": ["ahda-kamil-tam-and-majzu-p40"],
        "الإضمار والترفيل": ["ahda-kamil-tam-and-majzu-p40"],
        "الوقص والتذييل": ["qistas-kamil-structures"],
        "الخزل والتذييل": ["qistas-kamil-structures"],
        "الوقص والترفيل": ["qistas-kamil-structures"],
        "الخزل والترفيل": ["qistas-kamil-structures"]
      }
    }
  }
}),
  reviewQueue: Object.freeze([]),
  cadenceMatrix: Object.freeze({
  kamil: Object.freeze({
    name: "الكامل", sourceStatus: "source-attested",
    evidenceIds: ["ahda-kamil-tam-and-majzu-p40", "ateeq-kamil-majzu-cadences-p61", "qistas-kamil-structures"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("صحيحة", "متفاعلن")],
        [cadence("صحيح", "متفاعلن"), cadence("مقطوع", "متفاعلْ", "القطع"), cadence("أحذ مضمر", "متْفا", "الحذذ والإضمار")]),
      cadenceForm("تام", [cadence("حذاء", "متَفا", "الحذذ")],
        [cadence("أحذ", "متَفا", "الحذذ"), cadence("أحذ مضمر", "متْفا", "الحذذ والإضمار")]),
      cadenceForm("مجزوء",
        [cadence("صحيحة", "متفاعلن"), cadence("مضمرة", "متْفاعلن", "الإضمار")],
        [
          cadence("صحيح", "متفاعلن"), cadence("صحيح مضمر", "متْفاعلن", "الإضمار"),
          cadence("مقطوع", "متفاعلْ", "القطع"), cadence("مقطوع مضمر", "متْفاعلْ", "الإضمار والقطع"),
          cadence("مذيل", "متفاعلان", "التذييل"), cadence("مذيل مضمر", "متْفاعلان", "الإضمار والتذييل"),
          cadence("مرفل", "متفاعلاتن", "الترفيل"), cadence("مرفل مضمر", "متْفاعلاتن", "الإضمار والترفيل"),
          cadence("موقوص مذيل", "مفاعلان", "الوقص والتذييل"),
          cadence("مخزول مذيل", "مفتعلان", "الخزل والتذييل"),
          cadence("موقوص مرفل", "مفاعلاتن", "الوقص والترفيل"),
          cadence("مخزول مرفل", "مفتعلاتن", "الخزل والترفيل")
        ],
        ["الإضمار ثابت في العروض والضرب الصحيح، ويجوز مع القطع في الضرب المقطوع. وينص القسطاس على صور موقوص مذيل ومخزول مذيل وموقوص مرفل ومخزول مرفل في ضرب مجزوء الكامل المربع؛ ولا يُنقل هذا الترخيص إلى العروض أو الكامل التام المسدس."]
      )
    ])
  })
}),
  catalog: Object.freeze([
    { key: "kamil", name: "الكامل", form: "تام", feet: ["mutafailun", "mutafailun", "mutafailun"] },
    { key: "kamil-majzu", name: "مجزوء الكامل", form: "مجزوء", feet: ["mutafailun", "mutafailun"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["kamil", "kamil-majzu"], {
  addPreCompoundVariants({ meterKey, footKey, position, count, role, base }, add, helpers) {
    if (meterKey !== "kamil-majzu" || footKey !== "mutafailun"
        || position !== count - 1 || role !== "darb") return;
    const { removePatternBit, setPatternBit } = helpers;
    const idmar = setPatternBit(base, 1, "0");
    const waqs = removePatternBit(base, 1);
    const khazl = removePatternBit(idmar, 3);
    add(base.slice(0, -2) + "0", "القطع");
    add(idmar.slice(0, -2) + "0", "الإضمار والقطع");
    add(base + "0", "التذييل");
    add(idmar + "0", "الإضمار والتذييل");
    add(base + "10", "الترفيل");
    add(idmar + "10", "الإضمار والترفيل");
    add(waqs + "0", "الوقص والتذييل");
    add(khazl + "0", "الخزل والتذييل");
    add(waqs + "10", "الوقص والترفيل");
    add(khazl + "10", "الخزل والترفيل");
  }
});

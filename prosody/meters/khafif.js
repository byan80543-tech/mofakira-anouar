import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

const fullKhafifMuaqaba = Object.freeze([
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
]);

const majzuKhafifMuaqaba = Object.freeze([
  Object.freeze({
    leftIndex: 0, rightIndex: 1,
    leftFootKey: "failatun", rightFootKey: "mustafeilun",
    leftRule: "الكف", rightRule: "الخبن",
    evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"]
  }),
  Object.freeze({
    leftIndex: 0, rightIndex: 1,
    leftFootKey: "failatun", rightFootKey: "mustafeilun",
    leftRule: "الكف", rightRule: "الخبن والقصر",
    evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"]
  })
]);

const finalRule = parse => parse?.feet?.at(-1)?.rule ?? "سالمة";

/** قواعد الخفيف وصوره؛ كل صورة تشغيلية مرتبطة بموضعها وبالدليل المسجل. */
export const METER_DATA = Object.freeze({
  key: "khafif",
  ruleLicenses: Object.freeze({
    khafif: {
      hashw: {
        failatun: ["الخبن", "الكف", "التشعيث"],
        mustafeilun: ["الخبن", "الكف"]
      }
    }
  }),
  formRuleLicenses: Object.freeze({
    khafif: {
      arud: { failatun: ["الخبن", "الكف", "الحذف", "التشعيث"] },
      darb: { failatun: ["الخبن", "الكف", "الحذف", "التشعيث"] }
    },
    "khafif-majzu": {
      hashw: { failatun: ["الخبن", "الكف"] },
      arud: { mustafeilun: ["الخبن"] },
      darb: { mustafeilun: ["الخبن", "الخبن والقصر"] }
    }
  }),
  formPolicies: Object.freeze({
    khafif: { tajzia: "permissible", defaultForm: "تام أو مجزوء" }
  }),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({
    khafif: fullKhafifMuaqaba,
    "khafif-majzu": majzuKhafifMuaqaba
  }),
  requiredFootRules: Object.freeze({
    khafif: {
      arud: { failatun: ["سالمة", "الخبن", "الكف", "الحذف"] },
      darb: { failatun: ["سالمة", "الخبن", "الكف", "الحذف", "التشعيث"] }
    },
    "khafif-majzu": {
      arud: { mustafeilun: ["سالمة", "الخبن"] },
      darb: { mustafeilun: ["سالمة", "الخبن", "الخبن والقصر"] }
    }
  }),
  ruleEvidence: Object.freeze({
    khafif: {
      hashw: {
        failatun: {
          "الخبن": ["ateeq-khafif-full-forms-p99-100"],
          "الكف": ["ateeq-khafif-full-forms-p99-100"],
          "التشعيث": ["ateeq-khafif-full-forms-p99-100"]
        },
        mustafeilun: {
          "الخبن": ["ateeq-khafif-full-forms-p99-100"],
          "الكف": ["ahda-khafif-muaqaba-between-middle-and-final", "qistas-khafif-no-tayy-in-mustafeilun"]
        }
      },
      arud: {
        failatun: {
          "الخبن": ["ateeq-khafif-full-forms-p99-100"],
          "الكف": ["ateeq-khafif-full-forms-p99-100"],
          "الحذف": ["ahda-khafif-full-and-majzu-cadences", "ateeq-khafif-full-forms-p99-100"],
          "التشعيث": ["qistas-khafif-no-tayy-in-mustafeilun", "ahda-khafif-full-and-majzu-cadences"]
        }
      },
      darb: {
        failatun: {
          "الخبن": ["ateeq-khafif-full-forms-p99-100"],
          "الكف": ["ateeq-khafif-full-forms-p99-100"],
          "الحذف": ["ahda-khafif-full-and-majzu-cadences", "ateeq-khafif-full-forms-p99-100"],
          "التشعيث": ["qistas-khafif-no-tayy-in-mustafeilun", "ahda-khafif-full-and-majzu-cadences"]
        }
      }
    },
    "khafif-majzu": {
      hashw: {
        failatun: {
          "الخبن": ["ateeq-khafif-majzu-p102"],
          "الكف": ["qistas-khafif-no-tayy-in-mustafeilun"]
        }
      },
      arud: {
        mustafeilun: {
          "الخبن": ["ateeq-khafif-majzu-p102"]
        }
      },
      darb: {
        mustafeilun: {
          "الخبن": ["ateeq-khafif-majzu-p102"],
          "الخبن والقصر": ["ateeq-khafif-majzu-p102"]
        }
      }
    }
  }),
  reviewQueue: Object.freeze([
    Object.freeze({
      meterKey: "khafif", location: "hashw", footKey: "mustafeilun", rule: "الطي",
      status: "explicitly-prohibited-by-source",
      sourceIds: ["al-qistas-fi-ilm-al-arud"],
      evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
      note: "القسطاس يمنع الطي في مستفعِ لن في الخفيف؛ لا يُنقل إليها حكم مستفعلن."
    }),
    Object.freeze({
      meterKey: "khafif", location: "hashw", footKey: "mustafeilun", rule: "الخبل",
      status: "explicitly-prohibited-by-source",
      sourceIds: ["al-qistas-fi-ilm-al-arud"],
      evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
      note: "القسطاس يمنع الخبل في مستفعِ لن في الخفيف."
    }),
    Object.freeze({
      meterKey: "khafif", location: "arud", footKey: "mustafeilun", rule: "الطي",
      status: "explicitly-prohibited-by-source",
      sourceIds: ["al-qistas-fi-ilm-al-arud"],
      evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
      note: "الطي ممنوع في مستفعِ لن حتى في عروض مجزوء الخفيف."
    }),
    Object.freeze({
      meterKey: "khafif", location: "arud", footKey: "mustafeilun", rule: "الخبل",
      status: "explicitly-prohibited-by-source",
      sourceIds: ["al-qistas-fi-ilm-al-arud"],
      evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
      note: "الخبل ممنوع في مستفعِ لن حتى في عروض مجزوء الخفيف."
    }),
    Object.freeze({
      meterKey: "khafif", location: "darb", footKey: "mustafeilun", rule: "الطي",
      status: "explicitly-prohibited-by-source",
      sourceIds: ["al-qistas-fi-ilm-al-arud"],
      evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
      note: "الطي ممنوع في مستفعِ لن حتى في ضرب مجزوء الخفيف."
    }),
    Object.freeze({
      meterKey: "khafif", location: "darb", footKey: "mustafeilun", rule: "الخبل",
      status: "explicitly-prohibited-by-source",
      sourceIds: ["al-qistas-fi-ilm-al-arud"],
      evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
      note: "الخبل ممنوع في مستفعِ لن حتى في ضرب مجزوء الخفيف."
    }),
    Object.freeze({
      meterKey: "khafif", location: "arud", footKey: "failatun", rule: "التشعيث",
      status: "source-attested-needs-half-line-context",
      sourceIds: ["al-qistas-fi-ilm-al-arud"],
      evidenceIds: ["qistas-khafif-no-tayy-in-mustafeilun"],
      note: "لا يُفعّل تشعيث العروض إلا مع ثبوت التصريع في المطلع؛ يمرر صراحة بالخيار allowKhafifTasri."
    })
  ]),
  cadenceMatrix: Object.freeze({
    khafif: Object.freeze({
      name: "الخفيف",
      sourceStatus: "source-attested-pending-scan-cross-check",
      evidenceIds: [
        "ateeq-khafif-full-forms-p99-100",
        "ahda-khafif-full-and-majzu-cadences",
        "ateeq-khafif-majzu-p102",
        "qistas-khafif-no-tayy-in-mustafeilun",
        "ahda-khafif-muaqaba-between-middle-and-final"
      ],
      forms: Object.freeze([
        cadenceForm("تام",
          [
            cadence("صحيحة", "فاعلاتن"),
            cadence("مخبونة", "فعلاتن", "الخبن"),
            cadence("مكفوفة نادرة", "فاعلاتُ", "الكف"),
            cadence("مشعثة في تصريع المطلع", "فالاتن (مفعولن)", "التشعيث", "first-verse-only")
          ],
          [
            cadence("صحيح", "فاعلاتن"),
            cadence("مخبون", "فعلاتن", "الخبن"),
            cadence("محذوف", "فاعلن", "الحذف"),
            cadence("مكفوف", "فاعلاتُ", "الكف"),
            cadence("مشعث", "فالاتن (مفعولن)", "التشعيث")
          ],
          [
            "الحذف في العروض يقتضي الحذف في الضرب.",
            "التشعيث يقع في الضرب، ويقل في الحشو والعروض؛ ولا يفعّل في العروض إلا مع التصريع الموثق عند اختلاف المصادر.",
            "الكف في فاعلاتن قبيح شاذ، والتشعيث في الحشو نادر؛ والمعاقبة تمنع اجتماع الحذفين المتجاورين."
          ]),
        cadenceForm("تام",
          [cadence("محذوفة", "فاعلن", "الحذف")],
          [cadence("محذوف", "فاعلن", "الحذف")],
          ["العروض المحذوفة يلزمها ضرب محذوف مثلها."]),
        cadenceForm("مجزوء",
          [cadence("صحيحة", "مستفعِ لن"), cadence("مخبونة", "متفعِ لن", "الخبن")],
          [
            cadence("صحيح", "مستفعِ لن"),
            cadence("مخبون مقصور", "متفع لْ (فعولن)", "الخبن والقصر"),
            cadence("مخبون", "متفعِ لن", "الخبن")
          ],
          [
            "المجزوء تفعيلتان في كل شطر: فاعلاتن مستفعِ لن.",
            "إذا كانت العروض مخبونة لزم الضرب المخبون؛ ومع العروض الصحيحة يرد الضرب الصحيح أو المخبون المقصور."
          ])
      ])
    })
  }),
  catalog: Object.freeze([
    { key: "khafif", name: "الخفيف", form: "تام", feet: ["failatun", "mustafeilun", "failatun"] },
    { key: "khafif-majzu", name: "مجزوء الخفيف", form: "مجزوء", feet: ["failatun", "mustafeilun"] }
  ]),
  witnesses: Object.freeze([])
});

export const METER_RUNTIME = createMeterRuntime(["khafif", "khafif-majzu"], {
  actualName({ meterKey, footKey, rule }) {
    if (footKey === "failatun") {
      return ({
        "الخبن": "فعلاتن",
        "الكف": "فاعلاتُ",
        "الحذف": "فاعلن",
        "التشعيث": "فالاتن (مفعولن)"
      })[rule] ?? null;
    }
    if (footKey === "mustafeilun") {
      return ({
        "الخبن": "متفعِ لن",
        "الكف": "مستفعِلُ",
        "الخبن والقصر": "متفع لْ (فعولن)"
      })[rule] ?? null;
    }
    return null;
  },
  addPreCompoundVariants({ meterKey, footKey, position, count, role, base, options }, add, helpers) {
    if (meterKey === "khafif" && footKey === "failatun"
        && position !== count - 1) {
      const rareTashith = base.slice(0, 2) + base.slice(3);
      add(rareTashith, "التشعيث", "فالاتن (مفعولن)");
    }
    if (meterKey === "khafif" && footKey === "failatun"
        && position === count - 1 && (role === "arud" || role === "darb")) {
      add(base.slice(0, -2), "الحذف", "فاعلن");
    }
    if (meterKey === "khafif" && footKey === "failatun"
        && position === count - 1 && role === "darb") {
      const tashith = base.slice(0, 2) + base.slice(3);
      add(tashith, "التشعيث", "فالاتن (مفعولن)");
    }
    if (meterKey === "khafif" && footKey === "failatun"
        && position === count - 1 && role === "arud"
        && options.allowKhafifTasri === true) {
      const tashith = base.slice(0, 2) + base.slice(3);
      add(tashith, "التشعيث", "فالاتن (مفعولن)");
    }
    if (meterKey === "khafif-majzu" && footKey === "mustafeilun"
        && position === count - 1 && role === "darb") {
      const makhbun = helpers.removePatternBit(base, 1);
      const makhbunMaqsur = makhbun.slice(0, -2) + "0";
      add(makhbunMaqsur, "الخبن والقصر", "متفع لْ (فعولن)");
    }
  },
  filterVariants({ meterKey, location, variants, options }) {
    if (meterKey === "khafif" && location === "arud" && options.allowKhafifTasri === true) {
      return variants.filter(variant =>
        ["سالمة", "الخبن", "الكف", "الحذف", "التشعيث"].includes(variant.rule)
      );
    }
    return null;
  },
  areCadenceParsesCompatible({ meterKey, arudParse, darbParse, options }) {
    const arudRule = finalRule(arudParse);
    const darbRule = finalRule(darbParse);
    if (meterKey === "khafif") {
      if (arudRule === "الحذف") return darbRule === "الحذف";
      if (arudRule === "التشعيث") return options.allowKhafifTasri === true;
      return ["سالمة", "الخبن", "الكف"].includes(arudRule)
        && ["سالمة", "الخبن", "الكف", "الحذف", "التشعيث"].includes(darbRule);
    }
    if (meterKey === "khafif-majzu") {
      if (arudRule === "سالمة") return ["سالمة", "الخبن والقصر"].includes(darbRule);
      if (arudRule === "الخبن") return darbRule === "الخبن";
      return false;
    }
    return true;
  }
});

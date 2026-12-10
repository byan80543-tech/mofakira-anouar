import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "rajaz",
  ruleLicenses: Object.freeze({
  rajaz: {
    hashw: {
      mustafilun: ["الخبن", "الطي", "الخبل"]
    }
  }
}),
  formRuleLicenses: Object.freeze({
  rajaz: {
    hashw: { mustafilun: ["الخبن", "الطي", "الخبل"] },
    arud: { mustafilun: ["الخبن", "الطي", "الخبل"] },
    darb: { mustafilun: ["الخبن", "الطي", "الخبل", "القطع"] }
  },
  "rajaz-majzu": {
    hashw: { mustafilun: ["الخبن", "الطي", "الخبل"] },
    arud: { mustafilun: ["الخبن", "الطي", "الخبل"] },
    darb: { mustafilun: ["الخبن", "الطي", "الخبل"] }
  },
  "rajaz-manhuk": {
    arud: { mustafilun: ["الخبن", "الطي"] },
    darb: { mustafilun: ["الخبن", "الطي"] }
  }
}),
  formPolicies: Object.freeze({
  rajaz: { tajzia: "permissible", defaultForm: "تام أو مجزوء", otherForms: ["مشطور", "منهوك"] }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
  rajaz: {
    hashw: {
      mustafilun: {
        "الخبن": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"],
        "الطي": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"]
      }
    },
    arud: {
      mustafilun: {
        "الخبن": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الطي": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73"]
      }
    },
    darb: {
      mustafilun: {
        "الخبن": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الطي": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73"],
        "القطع": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"]
      }
    }
  },
  "rajaz-majzu": {
    hashw: {
      mustafilun: {
        "الخبن": ["ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الطي": ["ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73"]
      }
    },
    arud: {
      mustafilun: {
        "الخبن": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الطي": ["mizan-rajaz-full-and-majzu-cadences", "ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73"]
      }
    },
    darb: {
      mustafilun: {
        "الخبن": ["ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الطي": ["ateeq-rajaz-zihafat-and-forms-p72-73"],
        "الخبل": ["ateeq-rajaz-zihafat-and-forms-p72-73"]
      }
    }
  },
  "rajaz-manhuk": {
    arud: {
      mustafilun: {
        "الخبن": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"],
        "الطي": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"]
      }
    },
    darb: {
      mustafilun: {
        "الخبن": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"],
        "الطي": ["ateeq-rajaz-zihafat-and-forms-p72-73", "qistas-rajaz-four-forms"]
      }
    }
  }
}),
  reviewQueue: Object.freeze([]),
  cadenceMatrix: Object.freeze({
  rajaz: Object.freeze({
    name: "الرجز", sourceStatus: "source-attested-pending-specialist-review",
    evidenceIds: [
      "mizan-rajaz-full-and-majzu-cadences",
      "ateeq-rajaz-zihafat-and-forms-p72-73",
      "qistas-rajaz-four-forms"
    ],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("صحيحة", "مستفعلن")],
        [cadence("صحيح", "مستفعلن"), cadence("مقطوع", "مستفعلْ", "القطع")],
        ["المسدس التام: عروض صحيحة، وضربان صحيح ومقطوع؛ القطع في الضرب لا في الحشو. ويجيز عتيق الخبن والطي والخبل في أصل الرجز، مع التنبيه إلى ندرة الخبل إذا عمّ جميع التفعيلات."]),
      cadenceForm("مجزوء", [
        cadence("صحيحة", "مستفعلن"),
        cadence("مخبونة", "متفعلن", "الخبن"),
        cadence("مطوية", "مفتعلن", "الطي"),
        cadence("مخبولة", "متعلن", "الخبل")
      ], [
        cadence("صحيح", "مستفعلن"),
        cadence("مخبون", "متفعلن", "الخبن"),
        cadence("مطوي", "مفتعلن", "الطي"),
        cadence("مخبول", "متعلن", "الخبل")
      ], [
        "المربع: تفعيلتان في كل شطر. عتيق يذكر زحافات الرجز الثلاثة على وجه العموم؛ والقسطاس يورد في أمثلة المربع طي العروض والضرب والخبل، ولا يفرد مثالًا للمخبون فيه."
      ]),
      cadenceForm("مشطور", [
        cadence("سالم منقول مختلف فيه", "مستفعلن", null, "source-disputed"),
        cadence("مخبون", "متفعلن", "الخبن"),
        cadence("مطوي", "مفتعلن", "الطي"),
        cadence("مخبول", "متعلن", "الخبل"),
        cadence("مقطوع", "مستفعلْ", "القطع"),
        cadence("مكبول", "متفعلْ", "الخبن والقطع")
      ], [
        cadence("سالم منقول مختلف فيه", "مستفعلن", null, "source-disputed"),
        cadence("مخبون", "متفعلن", "الخبن"),
        cadence("مطوي", "مفتعلن", "الطي"),
        cadence("مخبول", "متعلن", "الخبل"),
        cadence("مقطوع", "مستفعلْ", "القطع"),
        cadence("مكبول", "متفعلْ", "الخبن والقطع")
      ], [
        "المشطورة ثلاث تفعيلات في سطر واحد، والعروض هي الضرب. ينقل القسطاس أن المشطور السالم ليس شعرًا عند الخليل؛ هذا خلاف منسوب لا يُعرض كإجماع. ويورد للمشطور المزاحف الخبن والطي والخبل والقطع والمكبول.",
        "المكبول في القسطاس هو المخبون المقطوع: مستفعلن ← متفعلْ، ويرد إلى فعولن. هذه صورة خاصة موثقة للمشطور، ولا تُنقل إلى التام أو المجزوء."
      ]),
      cadenceForm("منهوك", [
        cadence("صحيحة", "مستفعلن"),
        cadence("مخبونة", "متفعلن", "الخبن"),
        cadence("مطوية", "مفتعلن", "الطي")
      ], [
        cadence("صحيح", "مستفعلن"),
        cadence("مخبون", "متفعلن", "الخبن"),
        cadence("مطوي", "مفتعلن", "الطي")
      ], [
        "المنهوك تفعيلتان في البيت، تفعيلة واحدة في كل نصف. يذكر القسطاس السالم والمخبون والمطوي؛ لم يذكر الخبل في صور المنهوك المعروضة."
      ])
    ]),
    structureMetadata: Object.freeze({
      mashṭur: Object.freeze({
        name: "مشطور الرجز",
        feetPerBayt: 3,
        inputShape: "single-line",
        arudEqualsDarb: true,
        runtimeEnabled: false,
        sourceVariants: Object.freeze([
          { name: "مخبون", output: "متفعلن", change: "الخبن" },
          { name: "مطوي", output: "مفتعلن", change: "الطي" },
          { name: "مخبول", output: "متعلن", change: "الخبل" },
          { name: "مقطوع", output: "مستفعلْ", change: "القطع" },
          { name: "مكبول", output: "متفعلْ", change: "الخبن والقطع", equivalent: "فعولن" }
        ]),
        note: "ثلاث تفعيلات في سطر واحد؛ لا يحلله المحرك عبر خانتي صدر وعجز عاديتين. تحفظ صوره في الموسوعة حتى يضاف مسار إدخال مستقل للسطر المفرد."
      }),
      manhuk: Object.freeze({
        name: "منهوك الرجز",
        feetPerBayt: 2,
        feetPerHemistich: 1,
        runtimeEnabled: true,
        sourceVariants: Object.freeze(["سالم", "مخبون", "مطوي"])
      })
    }),
    sourceNotes: Object.freeze([
      "عتيق يذكر ندرة الخبل في جميع التفعيلات، ويوصي بمراعاة سلامة تفعيلة أخرى أو دخول زحاف واحد فيها لتعويض النقص؛ تحفظ الملاحظة تفسيرية ولا تتحول إلى قيد آلي عابر للشطرين.",
      "القسطاس يذكر في المربع الطي والخبل، وفي المشطور المخبون والمطوي والمخبول والمقطوع والمكبول، وفي المنهوك المخبون والمطوي؛ لا تُسوّى هذه القوائم المختلفة بين الأبنية.",
      "القسطاس ينقل حكمًا منسوبًا إلى الخليل في المشطور السالم؛ يبقى خلافًا منسوبًا لا منعًا عامًا."
    ])
  })
}),
  catalog: Object.freeze([
    { key: "rajaz", name: "الرجز", form: "تام", feet: ["mustafilun", "mustafilun", "mustafilun"] },
    { key: "rajaz-majzu", name: "مجزوء الرجز", form: "مجزوء", feet: ["mustafilun", "mustafilun"] },
    { key: "rajaz-manhuk", name: "منهوك الرجز", form: "منهوك", feet: ["mustafilun"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["rajaz", "rajaz-majzu", "rajaz-manhuk"], {
  addPreCompoundVariants({ meterKey, footKey, position, count, role, base }, add) {
    if (meterKey === "rajaz" && footKey === "mustafilun"
        && position === count - 1 && role === "darb") {
      add(base.slice(0, -2) + "0", "القطع");
    }
  }
});

import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/**
 * Mu'aqaba in Ramal: a foot carrying kaf or shakl cannot be followed by a
 * foot carrying khabn, shakl, or a cadence compound that contains khabn.
 * The policy is applied within each hemistich;
 * cross-hemistich transmission is disputed in the classical sources.
 */
const ramalMuaqabaPolicies = pairs => Object.freeze(
  pairs.flatMap(([leftIndex, rightIndex]) =>
    ["الكف", "الشكل"].flatMap(leftRule =>
      ["الخبن", "الشكل", "الحذف والخبن", "القصر والخبن"].map(rightRule => Object.freeze({
        leftIndex,
        rightIndex,
        leftFootKey: "failatun",
        rightFootKey: "failatun",
        leftRule,
        rightRule,
        evidenceIds: Object.freeze(["qistas-ramal-structures"])
      }))
    )
  )
);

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
  adjacentFootPolicies: Object.freeze({
    ramal: ramalMuaqabaPolicies([[0, 1], [1, 2]]),
    "ramal-majzu": ramalMuaqabaPolicies([[0, 1]])
  }),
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
  reviewQueue: Object.freeze([
    Object.freeze({
      meterKey: "ramal",
      location: "hashw",
      footKey: "failatun",
      rule: "الشكل",
      status: "source-disputed-contextual",
      sourceIds: ["al-qistas-fi-ilm-al-arud", "ahda-sabil"],
      evidenceIds: ["qistas-ramal-structures", "ahda-ramal-full-and-majzu-cadences"],
      note: "يورد القسطاس صورة المشكول في شواهد حشو الرمل ويشرح المعاقبة، بينما ينقل أهدى سبيل خلافًا في الجمع بين الخبن والكف ولا يدرج الشكل ضمن الصور التي يعتمدها. لذلك يبقى الشكل مرخصًا في الحشو وحده بوصفه صورة مختلفًا فيها، ولا يعمم على العروض أو الضرب."
    })
  ]),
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
          cadence("مقصور", "فاعلاتْ (فاعلانْ)", "القصر"),
          cadence("مقصور مخبون", "فَعِلاتْ (فَعِلانْ)", "القصر والخبن"),
          cadence("صحيح", "فاعلاتن"),
          cadence("محذوف مخبون", "فَعِلُنْ", "الحذف والخبن")
        ],
        [
          "العروض القياسية في التام محذوفة، وترد محذوفة مخبونة؛ ولا تقبل العروض الصحيحة إلا في تصريع المطلع مع ضرب صحيح.",
          "أضرب التام: صحيح، ومخبون، ومحذوف مثل العروض، ومقصور يجوز فيه الخبن. صورة القصر هي فاعلاتْ، وتُنقل اصطلاحًا إلى فاعلانْ؛ والمقصور المخبون فَعِلاتْ ويُنقل إلى فَعِلانْ. ويجوز خبن العروض المحذوفة؛ فإذا جاءت صورة الحذف والخبن في العروض لزمها الضرب المحذوف المخبون. الخبن يدخل جميع أجزاء الرمل، أما الكف فلا يدخل الضرب مطلقًا."
        ]),
      cadenceForm("مجزوء",
        [cadence("صحيحة", "فاعلاتن"), cadence("مخبونة", "فعلاتن", "الخبن")],
        [cadence("صحيح", "فاعلاتن"), cadence("مخبون", "فعلاتن", "الخبن"), cadence("مسبغ", "فاعلاتان", "التسبيغ"), cadence("محذوف", "فاعلن", "الحذف")],
        ["المربع: فاعلاتن مرتان في كل شطر. العروض القياسية صحيحة، ويجوز خبنها في بعض النقول. الأضرب القياسية: الصحيح، والمسبغ، والمحذوف. وتُسجل رواية العروض المحذوفة مع الضرب المحذوف في خانة الشواذ فقط، ولا تُفعّل قالبًا قياسيًا."])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "ramal", name: "الرمل", form: "تام", feet: ["failatun", "failatun", "failatun"] },
    { key: "ramal-majzu", name: "مجزوء الرمل", form: "مجزوء", feet: ["failatun", "failatun"] }
  ]),
  witnesses: Object.freeze([])
});


const ramalFinalRule = parse => parse?.feet?.at(-1)?.rule ?? "سالمة";
export const METER_RUNTIME = createMeterRuntime(["ramal", "ramal-majzu"], {
  actualName({ meterKey, footKey, rule }) {
    if (!["ramal", "ramal-majzu"].includes(meterKey) || footKey !== "failatun") return null;
    return ({
      "الخبن": "فَعِلاتُنْ",
      "الكف": "فَاعِلاتُ",
      "الشكل": "فَعِلاتُ"
    })[rule] ?? null;
  },
  addPreCompoundVariants({ meterKey, footKey, position, count, role, base, options }, add, helpers) {
    const { removePatternBit } = helpers;
    if (meterKey === "ramal" && footKey === "failatun" && position === count - 1) {
      const deleted = base.slice(0, -2);
      if (role === "arud") {
        add(deleted, "الحذف", "فَاعِلُنْ");
        add(removePatternBit(deleted, 1), "الحذف والخبن", "فَعِلُنْ");
        if (options.allowRamalTasri === true) add(base, "سالمة", "فَاعِلَاتُنْ");
      } else if (role === "darb") {
        add(deleted, "الحذف", "فَاعِلُنْ");
        add(removePatternBit(deleted, 1), "الحذف والخبن", "فَعِلُنْ");
        add(removePatternBit(base, 1), "الخبن", "فَعِلاتُنْ");
        const maqsur = base.slice(0, -2) + "0";
        add(maqsur, "القصر", "فَاعِلَانْ");
        add(removePatternBit(maqsur, 1), "القصر والخبن", "فَعِلَانْ");
      }
    }
    if (meterKey === "ramal-majzu" && footKey === "failatun"
        && position === count - 1 && role === "darb") {
      add(base + "0", "التسبيغ", "فَاعِلَاتَانْ");
      add(base.slice(0, -2), "الحذف", "فَاعِلُنْ");
    }
  },
  filterVariants({ meterKey, location, variants, requiredRule, options }) {
    if (!requiredRule) return null;
    let requiredRules = Array.isArray(requiredRule) ? requiredRule : [requiredRule];
    if (meterKey === "ramal" && location === "arud" && options.allowRamalTasri === true) {
      requiredRules = ["الحذف", "الحذف والخبن", "سالمة"];
    }
    return variants.filter(variant => requiredRules.includes(variant.rule));
  },
  areCadenceParsesCompatible({ meterKey, arudParse, darbParse, options }) {
    if (meterKey !== "ramal") return true;
    const arudRule = ramalFinalRule(arudParse);
    const darbRule = ramalFinalRule(darbParse);
    if (arudRule === "سالمة") {
      return options.allowTasri === true
        && ["سالمة", "الخبن", "القصر", "القصر والخبن", "الحذف", "الحذف والخبن"].includes(darbRule);
    }
    if (arudRule === "الحذف") {
      return ["سالمة", "الخبن", "القصر", "القصر والخبن", "الحذف", "الحذف والخبن"].includes(darbRule);
    }
    if (arudRule === "الحذف والخبن") return darbRule === "الحذف والخبن";
    return false;
  }
});

import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "basit",
  ruleLicenses: Object.freeze({
  basit: {
    hashw: {
      mustafilun: ["الخبن", "الطي", "الخبل"],
      failun: ["الخبن"]
    },
    arud: { failun: ["الخبن"] },
    darb: { failun: ["الخبن", "القطع"] }
  }
}),
  formRuleLicenses: Object.freeze({
  basit: {
    hashw: { mustafilun: ["الخبن", "الطي", "الخبل"], failun: ["الخبن"] },
    arud: { failun: ["الخبن", "القطع"] },
    darb: { failun: ["الخبن", "القطع"] }
  },
  "basit-majzu": {
    hashw: {
      mustafilun: ["الخبن", "الطي", "الخبل"],
      failun: ["الخبن"]
    },
    // In the lesson's cadence table, سالم مستفعلن arud admits سالم,
    // mudhayyal and maqtu darb; maqtu (مفعولن) arud requires matching darb.
    arud: { mustafilun: ["القطع"] },
    darb: { mustafilun: ["القطع", "التذييل"] }
  },
  "basit-mukhalla": {
    hashw: {
      mustafilun: ["الخبن", "الطي", "الخبل"],
      failun: ["الخبن"]
    }
  }
}),
  formPolicies: Object.freeze({
  basit: { tajzia: "permissible", defaultForm: "تام أو مجزوء", otherForms: ["مخلع"] }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({
  basit: {
    arud: { failun: ["الخبن"] },
    darb: { failun: ["الخبن", "القطع"] }
  },
  "basit-majzu": {
    arud: { mustafilun: ["سالمة", "القطع"] },
    darb: { mustafilun: ["سالمة", "القطع", "التذييل"] }
  }
}),
  ruleEvidence: Object.freeze({
  basit: {
    hashw: {
      mustafilun: {
        "الخبن": ["ateeq-basit-zihaf-p46-47", "qistas-basit-forms"],
        "الطي": ["ateeq-basit-zihaf-p46-47", "mizan-basit-tayy-position"],
        "الخبل": ["ahda-basit-forms-and-zihaf", "qistas-basit-forms"]
      },
      failun: { "الخبن": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"] }
    },
    arud: { failun: {
      "الخبن": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"],
      "القطع": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"]
    } },
    darb: { failun: {
      "الخبن": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"],
      "القطع": ["ahda-basit-forms-and-zihaf"]
    } }
  },
  "basit-majzu": {
    hashw: {
      mustafilun: {
        "الخبن": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"],
        "الطي": ["mizan-basit-tayy-position", "ateeq-basit-zihaf-p46-47"],
        "الخبل": ["ahda-basit-forms-and-zihaf"]
      },
      failun: { "الخبن": ["ateeq-basit-zihaf-p46-47"] }
    },
    arud: { mustafilun: {
      "القطع": ["mizan-basit-majzu-cadence", "ahda-basit-forms-and-zihaf"]
    } },
    darb: { mustafilun: {
      "القطع": ["mizan-basit-majzu-cadence", "ahda-basit-forms-and-zihaf"],
      "التذييل": ["mizan-basit-majzu-cadence", "ahda-basit-forms-and-zihaf"]
    } }
  },
  "basit-mukhalla": {
    hashw: {
      mustafilun: {
        "الخبن": ["ahda-basit-forms-and-zihaf", "qistas-basit-forms"],
        "الطي": ["ateeq-basit-zihaf-p46-47", "mizan-basit-tayy-position"],
        "الخبل": ["ahda-basit-forms-and-zihaf"]
      },
      failun: { "الخبن": ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf"] }
    }
  }
}),
  reviewQueue: Object.freeze([
    {
        meterKey: "basit", location: "hashw", footKey: "mustafilun", rule: "الطي",
        status: "source-attested-needs-half-line-context",
        sourceIds: ["mizan-al-dhahab", "ilm-al-arud-wa-alqafiya"],
        evidenceIds: ["mizan-basit-tayy-position", "ateeq-basit-zihaf-p46-47"],
        note: "ميزان الذهب يقيد قبول الطي بصدر البيت؛ لذلك لا يفعّله المحرك في العجز. ويظل جوازه العروضي منفصلًا عن الاستحسان: الطي في التفعيلة الثالثة من صدر البسيط صحيح وزنًا، لكنه مستثقل ومهجور في الاستعمال المصقول بحسب توجيه المراجعة، فلا يُحكم معه بالكسر."
      }
  ]),
  cadenceMatrix: Object.freeze({
  basit: Object.freeze({
    name: "البسيط", sourceStatus: "source-attested",
    formNotes: Object.freeze([
      "في التام: العروض مخبونة فَعِلُنْ. والضرب إما مخبون فَعِلُنْ، وإما مقطوع فَعْلُنْ؛ والضرب المقطوع مشروط بالردف: حرف مد أو لين قبل الروي.",
      "صورة الضرب علة لازمة في القصيدة؛ لا يخلط الناظم بين فَعِلُنْ المخبونة وفَعْلُنْ المقطوعة في الأبيات. ويستثنى تصريع المطلع في عروض البيت الأول.",
      "في الحشو: الخبن في فاعلن ومستفعلن، والطي في مستفعلن، والخبل اجتماع الخبن والطي. والطي في مستفعلن مقيد بالسياق؛ ميزان الذهب يقبله في صدر البيت فقط، ويظل صحيحًا وزنًا وإن استثقل في موضعه.",
      "في التام: فَعِلُنْ المخبونة للضرب لا تُخلط بفَعْلُنْ المقطوعة المردفة؛ يلزم ثبات عائلة الضرب في القصيدة كلها، مع جواز تصريع المطلع وحده.",
      "في التام: التفعيلة الثالثة مستفعلن تبقى سالمة في الصدر والعجز؛ التغييرات الحشوية في مستفعلن الأولى فقط. الخبن في فاعلن الثانية ممكن، والعروض الأخيرة فَعِلُنْ.",
      "الطي والخبل في مستفعلن الأولى موضعهما مقيد؛ الطي النادر في صدر البيت موصوف في ميزان الذهب، أما مفتعلن ومتعلن في الشواهد القديمة فصورتان نادرتان مهجورتان لا تدمجان في الترخيص القياسي.",
      "في المجزوء: التغييرات الحشوية في مستفعلن الأولى، والخبن في فاعلن الثانية؛ أما مستفعلن الأخيرة فلها عائلات ضرب مستقلة: عروض سالمة تقابلها أضرب مستفعلن أو مستفعلان أو مفعولن، وعروض مقطوعة مفعولن تقابلها مفعولن.",
      "المخلع صورة مستقلة من المجزوء: مستفعلن فاعلن فعولن في كل شطر، وفعولن لازمة في العروض والضرب. الخبن والقطع يجتمعان في التفعيلة الأخيرة ثم تنقل إلى فعولن.",

    ]),
    evidenceIds: ["ateeq-basit-zihaf-p46-47", "ahda-basit-forms-and-zihaf", "mizan-basit-majzu-cadence", "qistas-basit-forms"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("مخبونة", "فَعِلُن", "الخبن")],
        [cadence("مخبون", "فَعِلُن", "الخبن"), cadence("مقطوع مردف", "فَعْلُنْ", "القطع")]),
      cadenceForm("مجزوء", [cadence("صحيحة", "مستفعلن")],
        [cadence("صحيح", "مستفعلن"), cadence("مذيل", "مستفعلان", "التذييل"), cadence("مقطوع", "مفعولن", "القطع")],
        ["هذه صورة مجزوء البسيط ذات العروض الصحيحة: أضربها الصحيح والمذيل والمقطوع المنقول إلى مفعولن."]),
      cadenceForm("مجزوء", [cadence("مقطوعة", "مفعولن", "القطع")],
        [cadence("مقطوع", "مفعولن", "القطع")],
        ["إذا جاءت العروض مفعولن لزم الضرب الصورة نفسها مفعولن."]),
      cadenceForm("مخلع", [cadence("مخلعة", "فعولن", "الخبن والقطع")],
        [cadence("مخلع", "فعولن", "الخبن والقطع")],
        ["المخلع من مجزوء البسيط، ووزنه مستفعلن فاعلن فعولن في الشطرين؛ آخر تفعيلة في العروض والضرب فعولن دائمًا."])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "basit", name: "البسيط", form: "تام", defaultFinalRule: "الخبن", feet: ["mustafilun", "failun", "mustafilun", "failun"] },
    { key: "basit-majzu", name: "مجزوء البسيط", form: "مجزوء", feet: ["mustafilun", "failun", "mustafilun"] },
    { key: "basit-mukhalla", name: "مخلع البسيط", form: "مخلع", feet: ["mustafilun", "failun", "faulun"] }
  ]),
  witnesses: Object.freeze([
    {
        id: "basit-abu-tammam",
        meterKey: "basit",
        meterName: "البسيط",
        poet: "أبو تمام",
        poemTitle: "السيف أصدق أنباء من الكتب",
        sadr: "السَّيْفُ أَصْدَقُ أَنْبَاءً مِنَ الْكُتُبِ",
        ajuz: "فِي حَدِّهِ الْحَدُّ بَيْنَ الْجِدِّ وَاللَّعِبِ",
        sourceTitle: "الموسوعة الشعرية — دائرة الثقافة والسياحة",
        sourceUrl: "https://poetry.dct.gov.ae/poems/1118-%D8%A7%D9%84%D8%B3%D9%8A%D9%81-%D8%A3%D8%B5%D8%AF%D9%82-%D8%A3%D9%86%D8%A8%D8%A7%D8%A1-%D9%85%D9%86-%D8%A7%D9%84%D9%83%D8%AA%D8%A8",
        evidenceKind: "poem-attribution-and-text"
      }
  ])
});


const basitFinalRule = parse => parse?.feet?.at(-1)?.rule ?? "سالمة";
export const METER_RUNTIME = createMeterRuntime(["basit", "basit-majzu", "basit-mukhalla"], {
  allowVariant({ meterKey, footKey, position, count, role, rule }) {
    if (footKey === "mustafilun") {
      if ((meterKey === "basit" || meterKey === "basit-mukhalla") && position !== 0) return false;
      if (meterKey === "basit-majzu" && position !== 0 && position !== count - 1) return false;
      if (meterKey === "basit-majzu" && position === count - 1 && !["القطع", "التذييل"].includes(rule)) return false;
    }
    if (meterKey === "basit-mukhalla" && footKey === "faulun" && position === count - 1) return false;
    if (footKey === "mustafilun" && rule === "الطي" && role !== "arud") return false;
    return true;
  },
  actualName({ footKey, rule }) {
    if (footKey === "failun" && rule === "الخبن") return "فَعِلُنْ";
    if (footKey === "failun" && rule === "القطع") return "فَعْلُنْ";
    if (footKey === "mustafilun" && rule === "الخبن") return "مُتَفْعِلُنْ";
    if (footKey === "mustafilun" && rule === "الطي") return "مُفْتَعِلُنْ";
    if (footKey === "mustafilun" && rule === "الخبل") return "مُتَعِلُنْ";
    if (footKey === "mustafilun" && rule === "القطع") return "مَفْعُولُنْ";
    if (footKey === "mustafilun" && rule === "التذييل") return "مُسْتَفْعِلَانْ";
    return null;
  },
  addPreCompoundVariants({ meterKey, footKey, position, count, role, base, options }, add) {
    if (meterKey === "basit" && footKey === "failun" && position === count - 1 && role === "darb") {
      add(base.slice(0, -2) + "0", "القطع", "فَعْلُنْ");
    }
    if (meterKey === "basit" && footKey === "failun" && position === count - 1
        && role === "arud" && options.allowBasitTasri === true) {
      add(base.slice(0, -2) + "0", "القطع", "فَعْلُنْ");
    }
    if (meterKey === "basit-majzu" && footKey === "mustafilun" && position === count - 1) {
      add(base.slice(0, -2) + "0", "القطع", "مَفْعُولُنْ");
      if (role === "darb") add(base + "0", "التذييل", "مُسْتَفْعِلَانْ");
    }
  },
  filterVariants({ meterKey, location, variants, requiredRule, options }) {
    if (!requiredRule) return null;
    let requiredRules = Array.isArray(requiredRule) ? requiredRule : [requiredRule];
    if (meterKey === "basit" && location === "arud" && options.allowBasitTasri === true) {
      requiredRules = ["الخبن", "القطع"];
    }
    return variants.filter(variant => requiredRules.includes(variant.rule));
  },
  areCadenceParsesCompatible({ meterKey, arudParse, darbParse, options }) {
    const arudRule = basitFinalRule(arudParse);
    const darbRule = basitFinalRule(darbParse);
    if (meterKey === "basit") {
      if (arudRule === "الخبن") return ["الخبن", "القطع"].includes(darbRule);
      return options.allowTasri === true
        && ["الخبن", "القطع"].includes(arudRule)
        && arudRule === darbRule
        && arudParse?.feet?.at(-1)?.actual === darbParse?.feet?.at(-1)?.actual;
    }
    if (meterKey === "basit-majzu") {
      if (arudRule === "الخبن والقطع") return darbRule === "الخبن والقطع";
      if (arudRule === "القطع") return darbRule === "القطع";
      if (["سالمة", "الخبن", "الطي", "الخبل"].includes(arudRule)) {
        return ["سالمة", "القطع", "التذييل"].includes(darbRule);
      }
      return false;
    }
    if (meterKey === "basit-mukhalla") {
      const arud = arudParse?.feet?.at(-1);
      const darb = darbParse?.feet?.at(-1);
      const base = "11010";
      return arudParse?.feet?.length === 3 && darbParse?.feet?.length === 3
        && arud?.footKey === "faulun" && arud.rule === "سالمة" && arud.actual === base
        && darb?.footKey === "faulun" && darb.rule === "سالمة" && darb.actual === base;
    }
    return true;
  }
});

import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "mutaqarib",
  ruleLicenses: Object.freeze({
  mutaqarib: {
    hashw: { faulun: ["القبض", "الثلم", "الثرم"] },
    arud: { faulun: ["القبض", "الحذف"] },
    darb: { faulun: ["الحذف", "القصر", "البتر"] }
  }
}),
  formRuleLicenses: Object.freeze({
  "mutaqarib-majzu": {
    arud: { faulun: ["الحذف", "البتر"] },
    darb: { faulun: ["الحذف", "البتر"] }
  }
}),
  formPolicies: Object.freeze({
  mutaqarib: { tajzia: "permissible", defaultForm: "تام أو مجزوء" }
}),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({
  "mutaqarib-majzu": {
    arud: { faulun: ["الحذف", "البتر"] }
  }
}),
  ruleEvidence: Object.freeze({
  mutaqarib: {
    hashw: { faulun: {
      "القبض": ["qistas-mutaqarib-qabd-dispute"],
      "الثلم": ["qistas-mutaqarib-kharm-thalm-tharm", "ateeq-mutaqarib-kharm-opening"],
      "الثرم": ["qistas-mutaqarib-kharm-thalm-tharm"]
    } },
    arud: { faulun: { "القبض": ["qistas-mutaqarib-qabd-dispute"], "الحذف": ["qistas-mutaqarib-qabd-dispute"] } },
    darb: { faulun: { "الحذف": ["qistas-mutaqarib-qabd-dispute"], "القصر": ["qistas-mutaqarib-qabd-dispute"], "البتر": ["qistas-mutaqarib-qabd-dispute"] } }
  },
  "mutaqarib-majzu": {
    hashw: { faulun: {
      "الثلم": ["qistas-mutaqarib-kharm-thalm-tharm", "ateeq-mutaqarib-kharm-opening"],
      "الثرم": ["qistas-mutaqarib-kharm-thalm-tharm"]
    } },
    arud: { faulun: {
      "الحذف": ["qistas-mutaqarib-qabd-dispute"],
      "البتر": ["qistas-mutaqarib-majzu-abtar-arud-mahdhuf-darb"]
    } },
    darb: { faulun: { "الحذف": ["qistas-mutaqarib-qabd-dispute"], "البتر": ["qistas-mutaqarib-qabd-dispute"] } }
  }
}),
  reviewQueue: Object.freeze([
    {
        meterKey: "mutaqarib", location: "hashw", footKey: "faulun", rule: "القبض",
        status: "source-disputed-contextual",
        sourceIds: ["al-qistas-fi-ilm-al-arud"],
        evidenceIds: ["qistas-mutaqarib-qabd-dispute"],
        note: "القسطاس ينقل منع الخليل قبض التفعيلة الواقعة مباشرة قبل الضرب المحذوف أو الأبتر، مع إجازة غيره. يعتمد المحرك هذا المنع في الوضع الافتراضي، ويحفظ القول الآخر في سجل الخلاف."
      },
    {
        meterKey: "mutaqarib-majzu", location: "arud", footKey: "faulun", rule: "البتر",
        status: "source-attested-pending-scan-cross-check",
        sourceIds: ["al-qistas-fi-ilm-al-arud"],
        evidenceIds: ["qistas-mutaqarib-majzu-abtar-arud-mahdhuf-darb"],
        note: "القسطاس يورد في المسدس المزاحف صورة أبتر العروض محذوف الضرب. لا تُقبل هذه العروض إلا مع الضرب المحذوف، ولا تُعمم على أضرب المجزوء الأخرى."
      },
    {
        meterKey: "mutaqarib", location: "hashw", footKey: "faulun", rule: "الثلم",
        status: "source-attested-pending-specialist-review",
        sourceIds: ["al-qistas-fi-ilm-al-arud", "ilm-al-arud-wa-alqafiya"],
        evidenceIds: ["qistas-mutaqarib-kharm-thalm-tharm", "ateeq-mutaqarib-kharm-opening"],
        note: "الخرم في فعولن السالمة يسمى الثلم، وصورته عولن؛ لا يفعّل إلا في أول تفعيلة من صدر البيت، وفق موضع عتيق الصريح. لم تستكمل بعد مقابلة الصفحات المصورة."
      },
    {
        meterKey: "mutaqarib", location: "hashw", footKey: "faulun", rule: "الثرم",
        status: "source-attested-pending-scan-cross-check",
        sourceIds: ["al-qistas-fi-ilm-al-arud"],
        evidenceIds: ["qistas-mutaqarib-kharm-thalm-tharm"],
        note: "الثرم خرم فعولن بعد قبضها، وصورته عول؛ يظل مقيدًا بأول تفعيلة من صدر البيت، ولا يعمم على الحشو أو أول العجز. يلزم استكمال مقابلة صورة الطبعة."
      }
  ]),
  cadenceMatrix: Object.freeze({
  mutaqarib: Object.freeze({
    name: "المتقارب", sourceStatus: "source-attested-with-dispute",
    sourceNotes: Object.freeze([
      "الخرم في أول تفعيلة من الشطر: الثلم من فعولن السالمة، والثرم من فعولن المقبوضة. الصدر هو الأصل، والقسطاس ينقل جوازه في الابتداء عند بعضهم؛ لا يفتح في التفعيلات اللاحقة.",
      "المجزوء القياسي عروضه محذوفة وضربه محذوف أو أبتر. ويورد القسطاس صورة خاصة في المسدس المزاحف: أبتر العروض مع محذوف الضرب فقط.",
      "يعتمد المحرك منع قبض التفعيلة الواقعة قبل الضرب المحذوف أو الأبتر على مذهب الخليل، مع حفظ قول غيره في سجل الخلاف."
    ]),
    evidenceIds: ["qistas-mutaqarib-qabd-dispute", "qistas-mutaqarib-majzu-abtar-arud-mahdhuf-darb"],
    forms: Object.freeze([
      cadenceForm("تام", [cadence("صحيحة", "فعولن"), cadence("مقبوضة", "فعول", "القبض"), cadence("محذوفة", "فعَلْ", "الحذف")],
        [cadence("صحيح", "فعولن"), cadence("محذوف", "فعَلْ", "الحذف"), cadence("مقصور", "فعولْ", "القصر"), cadence("أبتر", "فعْ", "البتر")],
        ["القبض لا يدخل الضرب. يعتمد المحرك منع قبض التفعيلة السابقة مباشرة للضرب المحذوف أو الأبتر على مذهب الخليل، مع حفظ الخلاف."]),
      cadenceForm("مجزوء", [cadence("محذوفة", "فعَلْ", "الحذف"), cadence("أبتر — صورة خاصة", "فعْ", "البتر", "source-attested-pending-scan-cross-check")],
        [cadence("محذوف", "فعَلْ", "الحذف"), cadence("أبتر", "فعْ", "البتر")],
        ["الصورتان القياسيتان: محذوف العروض مع محذوف الضرب أو أبتره. ويضاف في القسطاس اقتران أبتر العروض بمحذوف الضرب وحده؛ لا يُستنتج منه جواز أبتر العروض مع أبتر الضرب."])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "mutaqarib", name: "المتقارب", form: "تام", feet: ["faulun", "faulun", "faulun", "faulun"] },
    { key: "mutaqarib-majzu", name: "مجزوء المتقارب", form: "مجزوء", feet: ["faulun", "faulun", "faulun"] }
  ]),
  witnesses: Object.freeze([])
});


const mutaqaribFinalRule = parse => parse?.feet?.at(-1)?.rule ?? "سالمة";
export const METER_RUNTIME = createMeterRuntime(["mutaqarib", "mutaqarib-majzu"], {
  actualName({ footKey, rule }) {
    return footKey === "faulun" && rule === "القبض" ? "فَعُول" : null;
  },
  addPreCompoundVariants({ meterKey, footKey, position, role, base }, add, helpers) {
    if ((meterKey === "mutaqarib" || meterKey === "mutaqarib-majzu")
        && footKey === "faulun" && position === 0 && (role === "arud" || role === "darb")) {
      const { removePatternBit } = helpers;
      add(removePatternBit(base, 0), "الثلم", "عَوْلُنْ");
      if (base[4] === "0") {
        add(removePatternBit(removePatternBit(base, 4), 0), "الثرم", "عَوْلُ");
      }
    }
  },
  addPostCompoundVariants({ meterKey, footKey, location, base }, add, helpers) {
    if (meterKey !== "mutaqarib" && meterKey !== "mutaqarib-majzu") return;
    if (footKey !== "faulun") return;
    if (location === "arud" || location === "darb") {
      add(base.slice(0, -2), "الحذف", "فَعَلْ");
    }
    if (meterKey === "mutaqarib" && location === "darb") {
      const { setPatternBit } = helpers;
      add(setPatternBit(base.slice(0, -1), base.length - 2, "0"), "القصر", "فَعُولْ");
      add("10", "البتر", "فَعْ");
    }
    if (meterKey === "mutaqarib-majzu" && (location === "arud" || location === "darb")) {
      add("10", "البتر", "فَعْ");
    }
  },
  filterVariants({ meterKey, location, variants, requiredRule }) {
    if (requiredRule) return null;
    if (meterKey === "mutaqarib-majzu" && location === "darb") {
      return variants.filter(variant => ["الحذف", "البتر"].includes(variant.rule));
    }
    return null;
  },
  areCadenceParsesCompatible({ meterKey, arudParse, darbParse }) {
    if (meterKey !== "mutaqarib-majzu") return true;
    const arudRule = mutaqaribFinalRule(arudParse);
    const darbRule = mutaqaribFinalRule(darbParse);
    if (arudRule === "الحذف") return ["الحذف", "البتر"].includes(darbRule);
    return arudRule === "البتر" && darbRule === "الحذف";
  },
  isFootSequenceCompatible({ meterKey, feet }) {
    if ((meterKey === "mutaqarib" || meterKey === "mutaqarib-majzu") && feet.length >= 2) {
      const preceding = feet.at(-2);
      const darb = feet.at(-1);
      if (preceding?.rule === "القبض" && ["الحذف", "البتر"].includes(darb?.rule)) return false;
    }
    return true;
  }
});

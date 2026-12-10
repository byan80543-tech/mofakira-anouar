import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "mudari",
  ruleLicenses: Object.freeze({
  mudari: {
    hashw: {
      mafailun: ["القبض", "الكف"]
    },
    arud: {
      failatun_mafruq: ["الكف"]
    }
  }
}),
  formRuleLicenses: Object.freeze({}),
  formPolicies: Object.freeze({
  mudari: { tajzia: "obligatory", defaultForm: "مجزوء" }
}),
  footVariantPolicies: Object.freeze({
  mudari: {
    hashw: {
      mafailun: Object.freeze({
        mode: "exactly-one-of",
        rules: ["القبض", "الكف"],
        evidenceIds: ["qistas-mudari-majzu-muraqaba-and-kaf"]
      })
    }
  }
}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
  mudari: {
    hashw: {
      mafailun: {
        "القبض": ["qistas-mudari-majzu-muraqaba-and-kaf"],
        "الكف": ["qistas-mudari-majzu-muraqaba-and-kaf"]
      }
    },
    arud: {
      failatun_mafruq: { "الكف": ["qistas-mudari-majzu-muraqaba-and-kaf"] }
    }
  }
}),
  reviewQueue: Object.freeze([]),
  cadenceMatrix: Object.freeze({
  mudari: Object.freeze({
    name: "المضارع", sourceStatus: "source-attested",
    evidenceIds: ["qistas-mudari-majzu-muraqaba-and-kaf"],
    forms: Object.freeze([
      cadenceForm("مجزوء", [cadence("صحيحة", "فاع لاتن")], [cadence("صحيح", "فاع لاتن")],
        ["الحشو مفاعيلن لا تستعمل سالمة؛ يجب القبض أو الكف بالمراقبة."])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "mudari", name: "المضارع", feet: ["mafailun", "failatun_mafruq"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["mudari"], {
  actualName({ footKey, rule }) {
    return footKey === "mafailun" && rule === "القبض" ? "مفاعلن" : null;
  }
});

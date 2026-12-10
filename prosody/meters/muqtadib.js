import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

/** قواعد هذا البحر وصوره وتوثيقه؛ لا يحتوي ملف بحر آخر. */
export const METER_DATA = Object.freeze({
  key: "muqtadib",
  ruleLicenses: Object.freeze({
  muqtadib: {
    hashw: {
      mafoolatu: ["الخبن", "الطي"]
    },
    arud: {
      mustafilun: ["الطي"]
    },
    darb: {
      mustafilun: ["الطي"]
    }
  }
}),
  formRuleLicenses: Object.freeze({}),
  formPolicies: Object.freeze({
  muqtadib: { tajzia: "obligatory", defaultForm: "مجزوء" }
}),
  footVariantPolicies: Object.freeze({
  muqtadib: {
    hashw: {
      mafoolatu: Object.freeze({
        mode: "exactly-one-of",
        rules: ["الخبن", "الطي"],
        evidenceIds: ["qistas-muqtadib-majzu-and-muraqaba"]
      })
    }
  }
}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({
  muqtadib: {
    arud: { mustafilun: "الطي" },
    darb: { mustafilun: "الطي" }
  }
}),
  ruleEvidence: Object.freeze({
  muqtadib: {
    hashw: { mafoolatu: {
      "الخبن": ["ateeq-muqtadab-form-p110-111", "qistas-muqtadib-majzu-and-muraqaba"],
      "الطي": ["ateeq-muqtadab-form-p110-111", "qistas-muqtadib-majzu-and-muraqaba"]
    } },
    arud: { mustafilun: { "الطي": ["mizan-muqtadib-final-tayy"] } },
    darb: { mustafilun: { "الطي": ["mizan-muqtadib-final-tayy"] } }
  }
}),
  reviewQueue: Object.freeze([]),
  cadenceMatrix: Object.freeze({
  muqtadib: Object.freeze({
    name: "المقتضب", sourceStatus: "source-attested",
    evidenceIds: ["ateeq-muqtadab-form-p110-111", "mizan-muqtadib-final-tayy"],
    forms: Object.freeze([
      cadenceForm("مجزوء", [cadence("مطوية وجوبًا", "مفتعلن", "الطي")], [cadence("مطوي وجوبًا", "مفتعلن", "الطي")],
        ["الطي لازم في مستفعلن الأخيرة من الصدر والعجز؛ لا يمدد إلى الحشو."])
    ])
  })
}),
  catalog: Object.freeze([
    { key: "muqtadib", name: "المقتضب", feet: ["mafoolatu", "mustafilun"] }
  ]),
  witnesses: Object.freeze([])
});


export const METER_RUNTIME = createMeterRuntime(["muqtadib"]);

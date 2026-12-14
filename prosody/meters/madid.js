import { cadence, cadenceForm, createMeterRuntime } from "./primitives.js";

const MADID_RULE_EVIDENCE = Object.freeze([
  "ateeq-madid-forms-p39",
  "qistas-madid-structures",
  "qistas-madid-mahdhuf-arud-abtar-darb-p106"
]);

/** صور المديد مفصولة بحسب موضع التفعيلة، لا بحسب تشابهها الصوتي وحده. */
export const METER_DATA = Object.freeze({
  key: "madid",
  ruleLicenses: Object.freeze({
    madid: {
      hashw: {
        failatun: ["الخبن", "الكف", "الشكل"],
        failun: ["الخبن"]
      },
      arud: {
        failatun: ["الحذف", "الحذف والخبن"]
      },
      darb: {
        failatun: ["القصر", "الحذف", "الحذف والخبن", "البتر"]
      }
    }
  }),
  formRuleLicenses: Object.freeze({}),
  formPolicies: Object.freeze({
    madid: {
      tajzia: "obligatory",
      defaultForm: "مجزوء",
      note: "يُعرض هنا وفق تصنيف المسدس/المجزوء؛ وبعض الشروح، ومنها اصطلاح عتيق، تسمي صورة التفعيلات الثلاث في الشطر تامة."
    }
  }),
  footVariantPolicies: Object.freeze({}),
  adjacentFootPolicies: Object.freeze({}),
  requiredFootRules: Object.freeze({}),
  ruleEvidence: Object.freeze({
    madid: {
      hashw: {
        failatun: {
          "الخبن": ["ateeq-madid-forms-p39", "qistas-madid-structures"]
        }
      },
      arud: {
        failatun: {
          "الحذف": MADID_RULE_EVIDENCE,
          "الحذف والخبن": MADID_RULE_EVIDENCE
        }
      },
      darb: {
        failatun: {
          "القصر": ["qistas-madid-structures", "qistas-madid-mahdhuf-arud-abtar-darb-p106"],
          "الحذف": ["qistas-madid-structures", "qistas-madid-mahdhuf-arud-abtar-darb-p106"],
          "الحذف والخبن": ["qistas-madid-structures", "qistas-madid-mahdhuf-arud-abtar-darb-p106"],
          "البتر": ["qistas-madid-mahdhuf-arud-abtar-darb-p106"]
        }
      }
    }
  }),
  reviewQueue: Object.freeze([
    ...["الحذف", "الحذف والخبن"].map(rule => ({
      meterKey: "madid", location: "arud", footKey: "failatun", rule,
      status: "source-attested-pending-scan-cross-check",
      sourceIds: ["al-qistas-fi-al-arud"],
      evidenceIds: ["qistas-madid-mahdhuf-arud-abtar-darb-p106"],
      note: "الصورة منصوص عليها في شاهد المديد المسدس؛ أُثبتت إحالة الصفحة المطبوعة 106، وتبقى مقابلة الصورة المرئية قبل رفع حالة التحقق."
    })),
    ...["القصر", "الحذف", "الحذف والخبن", "البتر"].map(rule => ({
      meterKey: "madid", location: "darb", footKey: "failatun", rule,
      status: "source-attested-pending-scan-cross-check",
      sourceIds: ["al-qistas-fi-al-arud"],
      evidenceIds: rule === "البتر"
        ? ["qistas-madid-mahdhuf-arud-abtar-darb-p106"]
        : ["qistas-madid-structures", "qistas-madid-mahdhuf-arud-abtar-darb-p106"],
      note: "الصورة مقيدة بموضع الضرب في المديد المسدس؛ لا تُنقل إلى الحشو أو العروض دون شاهد مستقل."
    }))
  ]),
  cadenceMatrix: Object.freeze({
    madid: Object.freeze({
      name: "المديد",
      sourceStatus: "source-attested-pending-scan-cross-check",
      evidenceIds: ["qistas-madid-structures", "qistas-madid-mahdhuf-arud-abtar-darb-p106"],
      forms: Object.freeze([
        cadenceForm("مجزوء/مسدس",
          [
            cadence("صحيحة", "فاعلاتن"),
            cadence("محذوفة", "فاعلن", "الحذف"),
            cadence("محذوفة مخبونة", "فَعِلُنْ", "الحذف والخبن")
          ],
          [
            cadence("صحيح", "فاعلاتن"),
            cadence("مقصور", "فاعلاتْ", "القصر"),
            cadence("محذوف", "فاعلن", "الحذف"),
            cadence("محذوف مخبون", "فَعِلُنْ", "الحذف والخبن"),
            cadence("أبتر", "فَعْلُنْ", "البتر")
          ],
          [
            "تُعرض البنية ذات ثلاث تفعيلات في كل شطر باسم المديد المسدس/المجزوء وفق سياسة التصنيف المعتمدة هنا؛ ويسجل اختلاف الاصطلاح عند عتيق الذي يسمي الصورة نفسها تامة.",
            "من الصور الموثقة: العروض المحذوفة مع الضرب المقصور، أو المحذوف، أو الأبتر. لا يكفي تطابق نهاية منفردة؛ يجب فحص اقتران العروض بالضرب.",
            "حالة الشاهد «إنما الذلفاء ياقوتة / أخرجت من كيس دهقان»: العروض محذوفة والضرب أبتر."
          ]
        )
      ])
    })
  }),
  catalog: Object.freeze([
    {
      key: "madid",
      name: "المديد",
      form: "مجزوء",
      formNote: "يسمي القسطاس هذه البنية مسدسة؛ ويصف عتيق صورة التفعيلات الثلاث في الشطر بأنها تامة اصطلاحًا. الاسم هنا تصنيف بنيوي ولا ينفي اختلاف اصطلاح المصادر.",
      feet: ["failatun", "failun", "failatun"]
    }
  ]),
  witnesses: Object.freeze([
    {
      id: "madid-al-dhulfa-qistas-p106",
      meterKey: "madid",
      meterName: "المديد",
      poet: null,
      poemTitle: "إنما الذلفاء ياقوتة",
      sadr: "إِنَّمَا الذَّلْفَاءُ يَاقُوتَةٌ",
      ajuz: "أُخْرِجَتْ مِنْ كِيسِ دِهْقَانِ",
      expectedSadrFeet: ["فاعلاتن", "فاعلن", "فاعلن"],
      expectedAjuzFeet: ["فاعلاتن", "فاعلن", "فَعْلُنْ"],
      arud: "محذوفة",
      darb: "أبتر",
      sourceTitle: "القسطاس المستقيم في علم العروض — باب المديد، الصفحة المطبوعة 106",
      sourceUrl: "https://mc.dlib.nyu.edu/files/books/nyu_aco000260/nyu_aco000260_lo.pdf#page=122",
      evidenceKind: "textbook-witness-pending-visual-scan-cross-check"
    }
  ])
});

export const METER_RUNTIME = createMeterRuntime(["madid"], {
  addPostCompoundVariants({ footKey, location, base }, add, helpers) {
    if (footKey !== "failatun") return;

    if (location === "arud") {
      add(base.slice(0, -2), "الحذف", "فاعلن");
      const khabn = helpers.removePatternBit(base, 1);
      add(khabn.slice(0, -2), "الحذف والخبن", "فَعِلُنْ");
      return;
    }

    if (location === "darb") {
      add(base.slice(0, -2) + "0", "القصر", "فاعلاتْ");
      add(base.slice(0, -2), "الحذف", "فاعلن");
      const khabn = helpers.removePatternBit(base, 1);
      add(khabn.slice(0, -2), "الحذف والخبن", "فَعِلُنْ");
      add(base.slice(0, -4) + "0", "البتر", "فَعْلُنْ");
    }
  },
  actualName({ footKey, rule }) {
    if (footKey !== "failatun") return null;
    if (rule === "الحذف") return "فاعلن";
    if (rule === "القصر") return "فاعلاتْ";
    if (rule === "الحذف والخبن") return "فَعِلُنْ";
    if (rule === "البتر") return "فَعْلُنْ";
    return null;
  },
  areCadenceParsesCompatible({ arudParse, darbParse }) {
    const arudRule = arudParse?.feet?.at(-1)?.rule ?? "سالمة";
    const darbRule = darbParse?.feet?.at(-1)?.rule ?? "سالمة";
    const pairs = new Set([
      "سالمة|سالمة",
      "الحذف|القصر",
      "الحذف|الحذف",
      "الحذف|البتر",
      "الحذف والخبن|الحذف والخبن",
      "الحذف والخبن|البتر"
    ]);
    return pairs.has(arudRule + "|" + darbRule);
  }
});

/**
 * Independent, conservative Arabic qafiya analyzer.
 *
 * This module is intentionally separate from meter matching and from the
 * Basit-only cadence check. It reports only what the written ending and its
 * explicit vocalization support; uncertain morphology or pronunciation is
 * preserved as "needs review" rather than guessed.
 *
 * Reviewed source basis:
 * - ميزان الذهب في صناعة شعر العرب، المباحث في حروف القافية وحركاتها والسناد،
 *   الصفحات المطبوعة 112، 117، 123-125.
 * - أهدى سبيل إلى علمي الخليل، علم القافية، الصفحات المطبوعة 90، 92-97، 102-105.
 * - علم العروض والقافية لعبد العزيز عتيق، باب القافية، الصفحات المطبوعة 134-140.
 *
 * الكافي في العروض والقوافي للتبريزي remains in the approved project list, but
 * its scanned edition has not yet been checked page-by-page for this module.
 * No rules from unapproved websites or books are imported here.
 */

const MARKS = Object.freeze({
  fatha: "\u064E",
  damma: "\u064F",
  kasra: "\u0650",
  sukun: "\u0652",
  shadda: "\u0651",
  fathatan: "\u064B",
  dammatan: "\u064C",
  kasratan: "\u064D"
});

const SHORT_VOWELS = Object.freeze([
  { mark: MARKS.fatha, key: "fatha", label: "فتحة" },
  { mark: MARKS.damma, key: "damma", label: "ضمة" },
  { mark: MARKS.kasra, key: "kasra", label: "كسرة" }
]);

const LONG_OR_GLIDE = new Set(["ا", "ى", "و", "ي"]);
const AMBIGUOUS_FINALS = new Set(["ا", "ى", "و", "ي", "ه", "ة"]);
const ARABIC_LETTER = /^[\u0621-\u064A\u0671-\u06D3]$/u;
const ARABIC_MARK = /^\p{M}$/u;
const ARABIC_PUNCTUATION = /[،؛؟…ـ]/u;

export const PROSODY_QAFIYA_SOURCES = Object.freeze([
  Object.freeze({
    id: "mizan-al-dhahab",
    title: "ميزان الذهب في صناعة شعر العرب",
    locator: "حروف القافية وحركاتها والسناد، ص 112، 117، 123-125",
    url: "https://turath.io/book/1008459?page=123"
  }),
  Object.freeze({
    id: "ahda-sabil",
    title: "أهدى سبيل إلى علمي الخليل",
    locator: "علم القافية، ص 90، 92-97، 102-105",
    url: "https://turath.io/book/10860?page=133"
  }),
  Object.freeze({
    id: "ilm-al-arud-wa-alqafiya",
    title: "علم العروض والقافية",
    locator: "باب القافية، ص 134-140",
    url: "https://turath.io/book/11298?page=138"
  })
]);

function parseGraphemes(value) {
  const result = [];
  for (const char of Array.from(String(value ?? "").normalize("NFC"))) {
    if (char === "\u0640" || ARABIC_PUNCTUATION.test(char)) continue;
    if (ARABIC_MARK.test(char)) {
      if (result.length) result[result.length - 1].marks += char;
      continue;
    }
    if (ARABIC_LETTER.test(char)) {
      result.push({ base: char, marks: "" });
    }
  }
  return result;
}

function getFinalWord(line) {
  const tokens = String(line ?? "")
    .replace(/[\u200E\u200F\u202A-\u202E]/gu, "")
    .trim()
    .split(/\s+/u)
    .filter(Boolean);

  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    const graphemes = parseGraphemes(tokens[index]);
    if (graphemes.length) {
      return { raw: tokens[index], graphemes };
    }
  }
  return { raw: "", graphemes: [] };
}

function getMovement(grapheme) {
  if (!grapheme) return { status: "unknown", value: null, label: "غير معلومة" };
  const marks = grapheme.marks || "";
  const vowels = SHORT_VOWELS.filter(item => marks.includes(item.mark));
  const hasSukun = marks.includes(MARKS.sukun);
  const hasTanwin = [MARKS.fathatan, MARKS.dammatan, MARKS.kasratan].some(mark => marks.includes(mark));

  if (hasTanwin) {
    return {
      status: "needs-review",
      value: null,
      label: "تنوين يحتاج إلى تمييز",
      reason: "لا يُحوّل التنوين آليًا إلى حركة روي؛ فقد تتداخل صورته مع تنوين الترنم أو الإعراب."
    };
  }
  if (vowels.length > 1 || (hasSukun && vowels.length)) {
    return {
      status: "conflicting-marks",
      value: null,
      label: "ضبط متعارض",
      reason: "اجتمعت علامات حركة وسكون متعارضة على الحرف."
    };
  }
  if (hasSukun) return { status: "known", value: "sukun", label: "سكون" };
  if (vowels.length === 1) {
    return {
      status: "known",
      value: vowels[0].key,
      label: vowels[0].label
    };
  }
  return {
    status: "unknown",
    value: null,
    label: "غير مضبوطة",
    reason: "لم تُكتب حركة الحرف صراحةً."
  };
}

function unknownElement(reason) {
  return { status: "unknown", letter: null, confidence: "none", reason };
}

function absentElement(reason) {
  return { status: "absent", letter: null, confidence: "high", reason };
}

function getRadif(graphemes, rawiIndex) {
  const before = graphemes[rawiIndex - 1];
  if (!before) return absentElement("لا يسبق الروي حرف في الكلمة الأخيرة.");

  if (before.base === "ا" || before.base === "ى") {
    return {
      status: "present",
      letter: before.base,
      kind: "alif",
      subtype: "مد",
      confidence: "high",
      reason: "ألف تسبق الروي مباشرة في بنية الكلمة."
    };
  }

  if (before.base === "و" || before.base === "ي") {
    const precedingMovement = getMovement(graphemes[rawiIndex - 2]);
    if (precedingMovement.status !== "known") {
      return {
        status: "needs-review",
        letter: before.base,
        kind: before.base === "و" ? "waw" : "ya",
        confidence: "low",
        reason: "الواو أو الياء قبل الروي لا تُحسم ردفًا إلا بعد معرفة حركة الحرف السابق وتمييز المد من اللين."
      };
    }

    const isMadd = (before.base === "و" && precedingMovement.value === "damma")
      || (before.base === "ي" && precedingMovement.value === "kasra");
    const isLin = precedingMovement.value === "fatha";

    if (isMadd || isLin) {
      return {
        status: "present",
        letter: before.base,
        kind: before.base === "و" ? "waw" : "ya",
        subtype: isMadd ? "مد" : "لين",
        confidence: "high",
        reason: isMadd
          ? "ثبتت حركة المجانسة قبل حرف المد."
          : "ثبتت الفتحة قبل حرف اللين."
      };
    }
    return {
      status: "needs-review",
      letter: before.base,
      kind: before.base === "و" ? "waw" : "ya",
      confidence: "low",
      reason: "الحركة السابقة لا تكفي لإثبات الواو أو الياء ردفًا على وجه واضح."
    };
  }

  return absentElement("لا يوجد ألف أو واو أو ياء لينة/مدية قبل الروي مباشرة.");
}

function getTaasisAndDakhil(graphemes, rawiIndex) {
  const alif = graphemes[rawiIndex - 2];
  const dakhil = graphemes[rawiIndex - 1];

  if (!alif || alif.base !== "ا") {
    return {
      taasis: absentElement("لم تظهر ألف تأسيس في الموضع الذي يفصلها عن الروي حرف متحرك واحد."),
      dakhil: absentElement("لا يوجد دخيل لعدم ثبوت ألف التأسيس.")
    };
  }

  if (!dakhil) {
    return {
      taasis: {
        status: "needs-review",
        letter: "ا",
        confidence: "low",
        reason: "ظهرت ألف قبل موضع الروي، لكن لم يتضح الحرف الفاصل الذي يثبت التأسيس."
      },
      dakhil: unknownElement("لم يتضح الحرف الفاصل بين ألف التأسيس والروي.")
    };
  }

  const movement = getMovement(dakhil);
  const taasis = movement.status === "known" && movement.value !== "sukun"
    ? {
        status: "present",
        letter: "ا",
        confidence: "high",
        reason: "ألف يليها حرف متحرك واحد قبل الروي."
      }
    : {
        status: "needs-review",
        letter: "ا",
        confidence: "low",
        reason: "موضع ألف التأسيس محتمل، لكن حركة الحرف الفاصل غير مثبتة."
      };

  const dakhilResult = movement.status === "known" && movement.value !== "sukun"
    ? {
        status: "present",
        letter: dakhil.base,
        movement: movement.value,
        movementLabel: movement.label,
        confidence: "high",
        reason: "الحرف متحرك بين ألف التأسيس والروي."
      }
    : {
        status: "needs-review",
        letter: dakhil.base,
        movement: null,
        confidence: "low",
        reason: movement.reason || "يلزم ضبط الدخيل لتحديد حركته."
      };

  return { taasis, dakhil: dakhilResult };
}

function getWaslAndKhurooj(graphemes, rawiIndex, rawiMovement) {
  const last = graphemes.at(-1);
  if (rawiIndex !== graphemes.length - 1) {
    if (last?.base === "ه") {
      return {
        wasl: {
          status: "possible",
          letter: "ه",
          confidence: "low",
          reason: "الهاء الأخيرة قد تكون هاء وصل وقد تكون من أصل الكلمة؛ لا يحسمها الرسم وحده."
        },
        khurooj: absentElement("لم يظهر حرف بعد الهاء يثبت الخروج.")
      };
    }
    if (last && LONG_OR_GLIDE.has(last.base)) {
      return {
        wasl: {
          status: "possible",
          letter: graphemes.at(-2)?.base === "ه" ? "ه" : last.base,
          confidence: "low",
          reason: graphemes.at(-2)?.base === "ه"
            ? "الهاء قبل الحرف الأخير مرشحة لأن تكون هاء وصل؛ والحرف الأخير مرشح للخروج."
            : "الحرف الأخير قد يكون وصلاً أو حرفًا أصليًا؛ يلزم ضبط الكلمة وسياقها الصرفي."
        },
        khurooj: LONG_OR_GLIDE.has(last.base) && graphemes.at(-2)?.base === "ه"
          ? {
              status: "possible",
              letter: last.base,
              confidence: "low",
              reason: "قد يكون الحرف الأخير خروجًا بعد هاء وصل محتملة؛ لا يعتمد حتى تثبت وظيفة الهاء وحركتها."
            }
          : absentElement("لم تثبت هاء وصل قبل الحرف الأخير.")
      };
    }
    return {
      wasl: unknownElement("تعذر تحديد موضع الروي قبل الحرف الأخير."),
      khurooj: unknownElement("يتوقف تعيين الخروج على ثبوت هاء الوصل.")
    };
  }

  if (rawiMovement.status === "known") {
    if (rawiMovement.value === "sukun") {
      return {
        wasl: absentElement("الروي مقيد بالسكون في الضبط المدخل؛ لم يظهر إشباع حركة يولّد وصلاً."),
        khurooj: absentElement("لا توجد هاء وصل يتولد بعدها خروج.")
      };
    }
    const generated = rawiMovement.value === "fatha" ? "ا"
      : rawiMovement.value === "damma" ? "و" : "ي";
    return {
      wasl: {
        status: "possible-generated",
        letter: generated,
        confidence: "medium",
        reason: "حركة الروي تسمح بتوليد حرف وصل عند الإشباع؛ لم يُكتب حرف الوصل صراحةً في النص."
      },
      khurooj: absentElement("لا توجد هاء وصل مكتوبة يتولد بعدها خروج.")
    };
  }

  return {
    wasl: unknownElement("حركة الروي غير مثبتة، فلا يمكن الجزم بحرف الوصل المتولد."),
    khurooj: absentElement("لا توجد هاء وصل مكتوبة يتولد بعدها خروج.")
  };
}

export function analyzeQafiyaEnding(line, index = 0) {
  const final = getFinalWord(line);
  const graphemes = final.graphemes;
  if (!graphemes.length) {
    return {
      index,
      sourceText: String(line ?? ""),
      finalWord: "",
      status: "empty",
      confidence: "none",
      rawi: unknownElement("لم يُعثر على كلمة عربية في نهاية السطر."),
      radif: unknownElement("لم تتوفر كلمة أخيرة للتحليل."),
      taasis: unknownElement("لم تتوفر كلمة أخيرة للتحليل."),
      dakhil: unknownElement("لم تتوفر كلمة أخيرة للتحليل."),
      wasl: unknownElement("لم تتوفر كلمة أخيرة للتحليل."),
      waslMovement: { status: "unknown", value: null, label: "غير معلومة", reason: "لم تتوفر كلمة أخيرة للتحليل." },
      khurooj: unknownElement("لم تتوفر كلمة أخيرة للتحليل."),
      rawiMovement: { status: "unknown", value: null, label: "غير معلومة" },
      rhymeType: "غير محسومة",
      pauseAndConnection: {
        status: "needs-review",
        pauseNote: "لا تكفي نهاية البيت وحدها لاستنتاج حركة غير مكتوبة؛ لا يحوّل المحرك الوقف العارض إلى سكون أصلي للروي.",
        connectionStatus: "unknown"
      },
      notes: ["أدخل نهاية البيت أو الشطر."]
    };
  }

  const lastIndex = graphemes.length - 1;
  const last = graphemes[lastIndex];
  const notes = [];

  if (AMBIGUOUS_FINALS.has(last.base)) {
    const hasHaaBeforeKhurooj = LONG_OR_GLIDE.has(last.base)
      && graphemes[lastIndex - 1]?.base === "ه";
    const possibleWaslHaa = hasHaaBeforeKhurooj
      ? graphemes[lastIndex - 1]
      : last.base === "ه" ? last : null;
    const candidate = hasHaaBeforeKhurooj
      ? graphemes[lastIndex - 2] || null
      : graphemes[lastIndex - 1] || null;
    let reason = "آخر الكلمة يحتمل أكثر من وظيفة قافوية، فلا يُعيّن الروي من الرسم وحده.";
    if (hasHaaBeforeKhurooj) {
      reason = "جاء حرف مد أو لين بعد هاء محتملة الوصل؛ فقد يكون الحرف الأخير خروجًا وتكون الهاء وصلًا، لكن لا يُحسم الروي أو وظيفة الهاء من الرسم وحده.";
    } else if (last.base === "ه") {
      reason = "الهاء قد تكون رويًا في بعض الصور أو هاء وصل؛ يلزم ضبط الكلمة ومعرفة وظيفتها الصرفية.";
    } else if (last.base === "ة") {
      reason = "التاء المربوطة يتغير أداؤها عند الوقف والوصل؛ يلزم تحديد وجه القراءة قبل تعيين الروي.";
    } else if (last.base === "ا" || last.base === "ى") {
      reason = "الألف الأخيرة قد تكون أصلية أو ألف وصل/إطلاق أو من بنية صرفية أخرى؛ لا يُحسم الروي آليًا.";
    } else {
      reason = "الواو أو الياء الأخيرة قد تكون أصلية أو حرف وصل أو جزءًا من ضمير؛ يلزم ضبطها وسياقها.";
    }
    if (candidate) {
      notes.push(
        "الحرف «" + candidate.base + "» "
        + (hasHaaBeforeKhurooj
          ? "قبل هاء الوصل المحتملة مرشح للنظر فيه بوصفه رويًا."
          : "السابق مرشح للنظر فيه بوصفه رويًا، لكنه غير معتمد.")
      );
    }
    notes.push(reason);

    const wasl = hasHaaBeforeKhurooj
      ? {
          status: "possible",
          letter: "ه",
          confidence: "low",
          reason: "الهاء المكتوبة قبل الحرف الأخير مرشحة لأن تكون هاء وصل؛ يلزم التحقق من بنيتها الصرفية وسياق القافية."
        }
      : {
          status: "possible",
          letter: last.base,
          confidence: "low",
          reason
        };
    const waslMovement = possibleWaslHaa
      ? getMovement(possibleWaslHaa)
      : {
          status: "unknown",
          value: null,
          label: "غير معلومة",
          reason: "لم يتحدد حرف وصل مكتوب يمكن فحص حركته."
        };
    const khurooj = hasHaaBeforeKhurooj
      ? {
          status: "possible",
          letter: last.base,
          confidence: "low",
          reason: "الحرف الأخير يأتي بعد هاء وصل محتملة، فيُعرض خروجًا محتملًا لا حكمًا قاطعًا حتى تثبت وظيفة الهاء."
        }
      : unknownElement("لا يثبت الخروج من حرف أخير وحده؛ يلزم إثبات هاء الوصل قبله.");

    return {
      index,
      sourceText: String(line ?? ""),
      finalWord: final.raw,
      status: "needs-review",
      confidence: "low",
      rawi: {
        status: "ambiguous",
        letter: null,
        candidates: [
          {
            letter: last.base,
            role: hasHaaBeforeKhurooj
              ? "روي محتمل إذا كان الحرف الأخير أصليًا"
              : "روِيّ محتمل",
            confidence: "low"
          },
          ...(candidate ? [{
            letter: candidate.base,
            role: hasHaaBeforeKhurooj
              ? "روي محتمل قبل هاء الوصل المحتملة"
              : "روي محتمل إذا كانت الهاء أو النهاية وصلاً",
            confidence: "low"
          }] : [])
        ],
        reason
      },
      radif: unknownElement("لا تُستخرج حروف ما قبل الروي قبل حسم موضعه."),
      taasis: unknownElement("لا يُحسم التأسيس قبل حسم موضع الروي."),
      dakhil: unknownElement("لا يُحسم الدخيل قبل حسم التأسيس والروي."),
      wasl,
      waslMovement,
      khurooj,
      rawiMovement: { status: "unknown", value: null, label: "غير معلومة" },
      rhymeType: "غير محسومة",
      pauseAndConnection: {
        status: "needs-review",
        pauseNote: "موضع الوقف لا يحسم وظيفة الحرف الأخير أو حركة الروي؛ يلزم ضبط الكلمة وتحديد أدائها.",
        connectionStatus: wasl.status,
        connectionLetter: wasl.letter || null,
        connectionReason: wasl.reason
      },
      notes
    };
  }

  const rawiMovement = getMovement(last);
  const rawi = {
    status: "identified",
    letter: last.base,
    confidence: "high",
    reason: "انتهت الكلمة بحرف صحيح غير ملتبس من الحروف المستثناة أو المحتملة للوصل."
  };

  const radif = getRadif(graphemes, lastIndex);
  const { taasis, dakhil } = getTaasisAndDakhil(graphemes, lastIndex);
  const { wasl, khurooj } = getWaslAndKhurooj(graphemes, lastIndex, rawiMovement);

  if (rawiMovement.status !== "known") {
    notes.push(rawiMovement.reason || "حركة الروي غير ظاهرة في النص.");
  }
  if (radif.status === "needs-review") notes.push(radif.reason);
  if (taasis.status === "needs-review") notes.push(taasis.reason);
  if (dakhil.status === "needs-review") notes.push(dakhil.reason);
  if (wasl.status === "unknown" || wasl.status === "possible-generated") notes.push(wasl.reason);

  const confidence = rawiMovement.status === "known"
    && radif.status !== "needs-review"
    && taasis.status !== "needs-review"
    ? "high" : "medium";

  return {
    index,
    sourceText: String(line ?? ""),
    finalWord: final.raw,
    status: "identified",
    confidence,
    rawi,
    radif,
    taasis,
    dakhil,
    wasl,
    waslMovement: { status: "not-applicable", value: null, label: "غير منطبقة", reason: "لم تظهر هاء وصل مكتوبة في نهاية الكلمة؛ لذلك لا تُقاس حركة النفاذ هنا." },
    khurooj,
    rawiMovement,
    rhymeType: rawiMovement.status === "known"
      ? rawiMovement.value === "sukun" ? "مقيدة" : "مطلقة"
      : "غير محسومة",
    pauseAndConnection: {
      status: rawiMovement.status === "known" ? "movement-explicit" : "needs-review",
      pauseNote: rawiMovement.status === "known"
        ? "صُنّفت القافية بحسب حركة الروي المصرّح بها؛ لا يُحوّل الوقف العارض في آخر البيت هذه الحركة إلى سكون أصلي."
        : "لا يُستنتج سكون الروي من الوقف وحده؛ حركة الروي تحتاج ضبطًا صريحًا أو قراءة محققة.",
      connectionStatus: wasl.status,
      connectionLetter: wasl.letter || null,
      connectionReason: wasl.reason || "لم يثبت حرف وصل مستقل."
    },
    notes
  };
}

function getVerseSadr(verse) {
  if (Array.isArray(verse)) return verse[0] ?? "";
  if (verse && typeof verse === "object") return verse.sadr ?? verse.start ?? "";
  return "";
}

function sameQafiyaPart(left, right) {
  if (!left || !right || left.status !== right.status) return false;
  if (left.status === "absent") return true;
  if (left.status !== "present") return false;
  return left.letter === right.letter
    && (left.subtype ?? null) === (right.subtype ?? null)
    && (left.movement ?? null) === (right.movement ?? null);
}

function buildMatchedAlifWaslEnding(final, rawiGrapheme, rawiMovement, radif, index) {
  const rawiIndex = final.graphemes.length - 2;
  const { taasis, dakhil } = getTaasisAndDakhil(final.graphemes, rawiIndex);
  return {
    index,
    sourceText: final.raw,
    finalWord: final.raw,
    status: "identified",
    confidence: "high",
    rawi: {
      status: "identified",
      letter: rawiGrapheme.base,
      confidence: "high",
      reason: "اتفق الحرف الصحيح السابق للألف في شطري المطلع، وثبتت حركته؛ فالألف بعده وصل، والحرف السابق لها هو الروي."
    },
    radif,
    taasis,
    dakhil,
    wasl: {
      status: "present",
      letter: "ا",
      confidence: "high",
      reason: "الألف المكتوبة جاءت بعد الروي في نهايتي شطري المطلع، مع التزام الحرف السابق لها؛ فهي وصل."
    },
    waslMovement: {
      status: "not-applicable",
      value: null,
      label: "غير منطبقة",
      reason: "الوصل هنا ألف مكتوبة بعد الروي، وليس هاء وصل تحتاج إلى قياس النفاذ."
    },
    khurooj: absentElement("لا توجد هاء وصل يتولد بعدها خروج."),
    rawiMovement,
    rhymeType: rawiMovement.value === "sukun" ? "مقيدة" : "مطلقة",
    pauseAndConnection: {
      status: "movement-explicit",
      pauseNote: "ثبتت حركة الروي من الضبط المكتوب، ولا يحوّل الوقف العارض الحركة إلى سكون أصلي.",
      connectionStatus: "present",
      connectionLetter: "ا",
      connectionReason: "الألف المكتوبة بعد الروي وصل في نهايتي شطري المطلع."
    },
    notes: []
  };
}

/**
 * Resolve a matlaʿ ending only when both hemistichs end in a written alif,
 * commit to the same preceding consonant, carry the same explicit rawi motion,
 * and agree on the preceding rhyme structure. This follows the classical
 * distinction between rawi and the alif-wasl that may follow it.
 */
function analyzeOpeningTasriQafiya(sadrLine, ajuzLine) {
  if (typeof sadrLine !== "string" || typeof ajuzLine !== "string") return null;
  const sadrFinal = getFinalWord(sadrLine);
  const ajuzFinal = getFinalWord(ajuzLine);
  const left = sadrFinal.graphemes;
  const right = ajuzFinal.graphemes;
  if (left.length < 3 || right.length < 3
      || left.at(-1)?.base !== "ا" || right.at(-1)?.base !== "ا") return null;

  const leftRawiIndex = left.length - 2;
  const rightRawiIndex = right.length - 2;
  const leftRawi = left[leftRawiIndex];
  const rightRawi = right[rightRawiIndex];
  if (!leftRawi || !rightRawi || leftRawi.base !== rightRawi.base
      || AMBIGUOUS_FINALS.has(leftRawi.base)) return null;

  const leftMovement = getMovement(leftRawi);
  const rightMovement = getMovement(rightRawi);
  if (leftMovement.status !== "known" || rightMovement.status !== "known"
      || leftMovement.value === "sukun" || leftMovement.value !== rightMovement.value) {
    return {
      status: "needs-review",
      reason: "اتحد الحرف السابق للألف، لكن حركة الروي في شطري المطلع لا تثبت على وجه واحد."
    };
  }

  const leftRadif = getRadif(left, leftRawiIndex);
  const rightRadif = getRadif(right, rightRawiIndex);
  if (["needs-review", "unknown"].includes(leftRadif.status)
      || ["needs-review", "unknown"].includes(rightRadif.status)) {
    return {
      status: "needs-review",
      reason: "اتحد موضع الروي، لكن الحرف السابق له يحتاج إلى ضبط أوضح قبل حسم الردف."
    };
  }
  if (!sameQafiyaPart(leftRadif, rightRadif)) {
    return {
      status: "mismatch",
      reason: "اختلف الردف أو موضعه بين نهايتي الصدر والعجز."
    };
  }

  const leftTaasis = getTaasisAndDakhil(left, leftRawiIndex);
  const rightTaasis = getTaasisAndDakhil(right, rightRawiIndex);
  if (!sameQafiyaPart(leftTaasis.taasis, rightTaasis.taasis)
      || !sameQafiyaPart(leftTaasis.dakhil, rightTaasis.dakhil)) {
    return {
      status: "mismatch",
      reason: "اختلف التأسيس أو الدخيل بين نهايتي الصدر والعجز."
    };
  }

  const sadr = buildMatchedAlifWaslEnding(sadrFinal, leftRawi, leftMovement, leftRadif, 1);
  const ajuz = buildMatchedAlifWaslEnding(ajuzFinal, rightRawi, rightMovement, rightRadif, 1);
  return {
    status: "matching",
    confidence: "high",
    rawi: { letter: leftRawi.base, confidence: "high", movement: leftMovement },
    radif: leftRadif,
    wasl: { letter: "ا", status: "present", confidence: "high" },
    sadr,
    ajuz,
    reason: "اتحد الروي وحركته والردف والوصل في نهايتي شطري المطلع."
  };
}

function getVerseEnding(verse) {
  if (typeof verse === "string") return verse;
  if (Array.isArray(verse)) return verse[1] ?? verse[0] ?? "";
  if (verse && typeof verse === "object") return verse.ajuz ?? verse.end ?? verse.text ?? "";
  return "";
}

function movementAt(grapheme) {
  const movement = getMovement(grapheme);
  return movement.status === "known" && movement.value !== "sukun"
    ? movement.value : null;
}

function comparePresence(endings, selector, label) {
  const values = endings.map(selector);
  if (values.some(value => value === null || value === undefined)) {
    return {
      status: "needs-review",
      label,
      reason: "بعض النهايات لا توفر دليلًا كافيًا للمقارنة."
    };
  }
  const present = values.filter(Boolean).length;
  if (present > 0 && present < values.length) {
    return {
      status: "observed",
      label,
      reason: "ظهر العنصر في بعض القوافي وغاب عن أخرى؛ وهذا يوافق صورة السناد."
    };
  }
  return {
    status: "not-observed",
    label,
    reason: present === values.length
      ? "العنصر موجود في جميع النهايات المقروءة."
      : "العنصر غير ظاهر في جميع النهايات المقروءة."
  };
}

function compareKnownMovements(endings, selector, label, reason) {
  const values = endings.map(selector);
  if (values.some(value => !value)) {
    return { status: "needs-review", label, reason: "حركة بعض المواضع غير مضبوطة؛ لم يصدر حكم." };
  }
  const unique = [...new Set(values)];
  if (unique.length > 1) {
    return {
      status: "observed",
      label,
      values,
      reason: reason || "اختلفت الحركة بين نهايات الأبيات."
    };
  }
  return {
    status: "not-observed",
    label,
    values,
    reason: "اتحدت الحركة في المواضع التي أمكن ضبطها."
  };
}

function assessSanad(endings, rawiStable) {
  const names = {
    radif: "سناد الردف",
    taasis: "سناد التأسيس",
    ishba: "سناد الإشباع",
    hadhw: "سناد الحذو",
    tawjih: "سناد التوجيه"
  };
  if (!rawiStable) {
    return Object.entries(names).map(([key, label]) => ({
      key,
      label,
      status: "not-assessed",
      reason: "لم يثبت اتحاد الروي بين النهايات؛ يُوقف تشخيص السناد حتى تثبت بنية القافية."
    }));
  }

  const results = [];
  results.push({
    key: "radif",
    ...comparePresence(endings, item => {
      if (item.radif.status === "present") return true;
      if (item.radif.status === "absent") return false;
      return null;
    }, names.radif)
  });

  results.push({
    key: "taasis",
    ...comparePresence(endings, item => {
      if (item.taasis.status === "present") return true;
      if (item.taasis.status === "absent") return false;
      return null;
    }, names.taasis)
  });

  const allTaasis = endings.every(item => item.taasis.status === "present");
  results.push({
    key: "ishba",
    ...(allTaasis
      ? compareKnownMovements(endings, item => item.dakhil.movement, names.ishba,
          "اختلفت حركة الدخيل بين الأبيات مع ثبوت ألف التأسيس.")
      : {
          status: "not-assessed",
          label: names.ishba,
          reason: "لا يُفحص اختلاف حركة الدخيل إلا بعد ثبوت ألف التأسيس والدخيل في النهايات."
        })
  });

  const allRadif = endings.every(item => item.radif.status === "present");
  const noRadif = endings.every(item => item.radif.status === "absent");
  let hadhw;
  if (allRadif) {
    hadhw = compareKnownMovements(
      endings,
      item => {
        const rawiIndex = parseGraphemes(item.finalWord).length - 1;
        const graphemes = parseGraphemes(item.finalWord);
        return movementAt(graphemes[rawiIndex - 2]);
      },
      names.hadhw,
      "اختلفت حركة الحرف السابق للردف؛ وهو تعريف الحذو في أهدى سبيل."
    );
    hadhw.sourceVariant = "ahda-sabil-before-radif";
    hadhw.sourceNote = "اعتمدت هنا صياغة أهدى سبيل: حركة ما قبل الردف.";
  } else if (noRadif && endings.every(item => item.rawiMovement.value !== "sukun")) {
    hadhw = compareKnownMovements(
      endings,
      item => {
        const graphemes = parseGraphemes(item.finalWord);
        return movementAt(graphemes.at(-2));
      },
      names.hadhw,
      "اختلفت حركة الحرف السابق للروي المطلق؛ وهي الصياغة التي يوردها ميزان الذهب."
    );
    hadhw.sourceVariant = "mizan-al-dhahab-before-mutlaq-rawi";
    hadhw.sourceNote = "اعتمدت هنا صياغة ميزان الذهب في باب السناد؛ ويُظهر التقرير اختلاف نطاق التعريف عن صياغة أهدى سبيل.";
  } else {
    hadhw = {
      status: "needs-review",
      label: names.hadhw,
      reason: "لا تنطبق على هذه النهايات حالة واحدة كافية لمقارنة الحذو؛ كما تختلف صياغة نطاقه بين المراجع."
    };
    hadhw.sourceVariant = "unresolved";
  }
  results.push({ key: "hadhw", ...hadhw });
  const allRestricted = endings.every(item => item.rawiMovement.value === "sukun");
  results.push({
    key: "tawjih",
    ...(allRestricted
      ? compareKnownMovements(
          endings,
          item => {
            const graphemes = parseGraphemes(item.finalWord);
            return movementAt(graphemes.at(-2));
          },
          names.tawjih,
          "اختلفت حركة الحرف السابق للروي المقيد."
        )
      : {
          status: "not-assessed",
          label: names.tawjih,
          reason: "سناد التوجيه يختص بحركة ما قبل الروي المقيد؛ لم يثبت أن جميع الرويات مقيدة بالسكون."
        })
  });

  return results;
}

export function analyzePoemQafiya(verses) {
  const sourceVerses = Array.isArray(verses) ? verses : [];
  const endings = sourceVerses.map((verse, index) =>
    analyzeQafiyaEnding(getVerseEnding(verse), index + 1)
  );
  const openingTasri = sourceVerses.length
    ? analyzeOpeningTasriQafiya(getVerseSadr(sourceVerses[0]), getVerseEnding(sourceVerses[0]))
    : null;
  if (openingTasri?.status === "matching" && endings.length) {
    endings[0] = { ...openingTasri.ajuz, index: 1 };
  }
  const usable = endings.filter(item => item.rawi.status === "identified");
  const rawiLetters = [...new Set(usable.map(item => item.rawi.letter))];
  const allRawiKnown = usable.length === endings.length && endings.length > 0;
  const rawiStable = allRawiKnown && rawiLetters.length === 1;

  let rawi = null;
  if (rawiStable) {
    rawi = {
      letter: rawiLetters[0],
      confidence: "high",
      movementConfidence: endings.every(item => item.rawiMovement.status === "known") ? "high" : "needs-explicit-vocalization",
      scope: sourceVerses.length === 1 ? "matla-only" : "poem",
      reason: sourceVerses.length === 1
        ? "ثبت حرف الروي في قافية المطلع بمقارنة نهاية الصدر والعجز؛ لا يمتد هذا الحكم وحده إلى بقية القصيدة."
        : "اتحد حرف الروي في جميع النهايات المقروءة؛ درجة وضوح الحرف مستقلة عن ضبط حركته."
    };
  }

  const sanad = endings.length >= 2
    ? assessSanad(endings, rawiStable)
    : Object.keys({
        radif: 1, taasis: 1, ishba: 1, hadhw: 1, tawjih: 1
      }).map(key => ({
        key,
        label: {
          radif: "سناد الردف", taasis: "سناد التأسيس", ishba: "سناد الإشباع",
          hadhw: "سناد الحذو", tawjih: "سناد التوجيه"
        }[key],
        status: "insufficient-evidence",
        reason: "يلزم بيتان على الأقل لمقارنة القوافي."
      }));

  const rawiMovementStates = endings
    .filter(item => item.rawi.status === "identified")
    .map(item => item.rawiMovement.value);
  const knownMovements = rawiMovementStates.filter(Boolean);
  const distinctMovements = [...new Set(knownMovements)];
  let rawiMovementFinding = {
    status: "not-assessed",
    label: "حركة الروي",
    reason: "لا توجد حركات صريحة كافية لمقارنة المجرى."
  };
  if (rawiStable && knownMovements.length === endings.length && distinctMovements.length > 1) {
    const pair = new Set(distinctMovements);
    let defect = "اختلاف حركة الروي يحتاج إلى مراجعة";
    if (pair.has("damma") && pair.has("kasra") && pair.size === 2) defect = "إقواء محتمل: اختلاف المجرى بين الضم والكسر";
    else if (pair.has("fatha") && pair.size > 1) defect = "إصراف محتمل: دخول الفتح مع حركة أخرى في المجرى";
    rawiMovementFinding = {
      status: "observed",
      label: "حركة الروي",
      movements: distinctMovements,
      reason: defect + "؛ لا يُعتمد الحكم إلا مع صحة قراءة جميع أواخر الأبيات."
    };
  }

  const status = endings.length < 2
    ? "insufficient-evidence"
    : !rawiStable
      ? "needs-review"
      : sanad.some(item => item.status === "observed") || rawiMovementFinding.status === "observed"
        ? "findings"
        : endings.some(item => item.rawiMovement.status !== "known")
          ? "needs-review"
          : "consistent-on-observed-features";

  const message = endings.length < 2
    ? openingTasri?.status === "matching"
      ? "تصريع المطلع صحيح؛ اتفق الروي «" + openingTasri.rawi.letter + "» والردف «" + (openingTasri.radif.letter || "لا ردف") + "» والوصل «ا» بين الصدر والعجز. ويمكن فحص انتظام قافية بقية القصيدة والسناد عند إدخال أبيات أخرى."
      : "يعرض الميزان قافية المطلع؛ ويمكنه فحص انتظام قافية القصيدة والسناد عند إدخال بقية الأبيات."
    : !rawiStable
      ? "لم يثبت الروي نفسه في جميع النهايات؛ يلزم ضبط الكلمات الأخيرة أو مراجعة أصل الحروف قبل إصدار حكم على السناد."
      : status === "findings"
        ? "رُصدت اختلافات قافوية محتملة في النهايات. اقرأ أسبابها ودرجات ثبوتها قبل الحكم على القصيدة."
        : status === "needs-review"
          ? "اتحد الروي الظاهر، لكن بعض الحركات أو عناصر القافية غير مضبوطة بما يكفي للحكم النهائي."
          : "اتحد الروي، ولم يظهر اختلاف في عناصر القافية التي أمكن فحصها؛ وهذا لا يغني عن مراجعة الرواية والأداء.";

  return {
    status,
    message,
    totalEndings: endings.length,
    analyzedEndings: usable.length,
    rawi,
    rawiStable,
    openingTasri,
    rawiMovementFinding,
    endings,
    sanad,
    sourceIds: PROSODY_QAFIYA_SOURCES.map(source => source.id),
    limitations: [
      "لا يعيّن المحرك الهاء أو الألف أو الواو أو الياء الأخيرة رويًا أو وصلاً من غير دليل صرفي وصوتي كاف.",
      "لا يستنتج حركة الروي أو الدخيل من نص غير مشكول.",
      "لا يحكم على الإيطاء أو التضمين؛ فهما يحتاجان إلى تحليل معجمي ودلالي ونحوي يتجاوز شكل نهاية الكلمة.",
      "سناد الحذو يعرض بصيغته ومصدره؛ لا تُدمج اختلافات تعريفه في قاعدة واحدة خفية."
    ]
  };
}

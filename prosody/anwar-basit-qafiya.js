/**
 * Conservative rhyme analysis for Basit cadence review.
 *
 * It identifies only clearly readable written rhyme endings. Ambiguous
 * pronouns, final long vowels and unvocalized glide letters are reported for
 * review rather than treated as a confirmed rhyme defect.
 */
const DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED]/gu;
const ARABIC_LETTERS = /\p{Script=Arabic}/u;
const LONG_LETTERS = new Set(["ا", "و", "ي", "ى"]);
const ALIF_GROUP = new Set(["ا", "ى"]);
const YA_MUTAKALLIM_ENDINGS = new Set([
  "عندي", "لدي", "معي", "مني", "عني", "قلبي", "حبي", "ربي",
  "دربي", "عمري", "كتابي", "بيتي", "أهلي", "نفسي", "عيني",
  "يدي", "دمي", "صوتي", "شعري", "حلمي", "صبري", "فكري",
  "ظلي", "اسمي", "وجهي", "قولي"
]);

function stripMarks(value) {
  return String(value ?? "")
    .normalize("NFC")
    .replace(/[\u0640]/gu, "")
    .replace(DIACRITICS, "");
}

function finalWord(line) {
  const tokens = String(line ?? "")
    .replace(/[\u200f\u200e]/gu, "")
    .trim()
    .split(/\s+/u)
    .filter(Boolean);
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    const letters = [...stripMarks(tokens[index])].filter(letter => ARABIC_LETTERS.test(letter));
    if (letters.length) return { raw: tokens[index], letters };
  }
  return null;
}

function confirmsGlideAsRadif(rawWord, glide) {
  const chars = [...String(rawWord ?? "").normalize("NFC")];
  const position = chars.lastIndexOf(glide);
  if (position < 1) return false;
  let previous = position - 1;
  while (previous >= 0 && /[\u064B-\u065F\u0670]/u.test(chars[previous])) previous -= 1;
  if (previous < 0) return false;
  const marks = chars.slice(previous + 1, position).join("");
  return glide === "و"
    ? marks.includes("\u064F") || marks.includes("\u064E")
    : marks.includes("\u0650") || marks.includes("\u064E");
}

function classifyEnding(line) {
  const token = finalWord(line);
  if (!token || token.letters.length < 2) {
    return { status: "uncertain", rawWord: token?.raw ?? "", rawi: null, radif: null, reason: "لم يمكن استخراج كلمة القافية الأخيرة بثقة." };
  }

  const letters = token.letters;
  const compactWord = letters.join("");
  const hasYaMutakallim = letters.at(-1) === "ي"
    && YA_MUTAKALLIM_ENDINGS.has(compactWord);
  let rawiIndex = hasYaMutakallim ? letters.length - 2 : letters.length - 1;
  let confidence = "clear";

  // Final هاء may be rawi or a pronoun/wāṣil suffix. Orthography alone
  // cannot settle that distinction, so do not assign a confident rawi.
  if (letters.at(-1) === "ه") {
    return {
      status: "uncertain", rawWord: token.raw, rawi: null, radif: null,
      reason: "هاء آخر الكلمة قد تكون رويًا أو هاء وصل؛ يلزم ضبط القافية."
    };
  } else if (LONG_LETTERS.has(letters.at(-1)) && !hasYaMutakallim) {
    return {
      status: "uncertain", rawWord: token.raw, rawi: null, radif: null,
      reason: "آخر الكلمة حرف مد محتمل أن يكون رويًا أو وصلًا؛ لم يُحسم موضع الروي آليًا."
    };
  }

  if (hasYaMutakallim) {
    const rawi = letters[rawiIndex];
    const beforeRawi = letters[rawiIndex - 1] ?? null;
    let radif = null;
    if (beforeRawi && LONG_LETTERS.has(beforeRawi)) {
      radif = {
        letter: beforeRawi,
        family: ALIF_GROUP.has(beforeRawi) ? "alif" : "waw-ya",
        confidence: "orthographic"
      };
    }
    return {
      status: "identified",
      rawWord: token.raw,
      rawi,
      radif,
      wasl: { letter: "ي", family: "ya", source: "ya-mutakallim" },
      waslKnown: true,
      confidence: "clear",
      reason: "الياء ضمير متكلم متصل، فهي وصل بعد الروي ولا تُعامل هي نفسها رويًا."
    };
  }

  const rawi = letters[rawiIndex];
  const beforeRawi = letters[rawiIndex - 1] ?? null;
  let radif = null;
  if (beforeRawi && LONG_LETTERS.has(beforeRawi)) {
    if (ALIF_GROUP.has(beforeRawi)) {
      radif = { letter: beforeRawi, family: "alif", confidence: "orthographic" };
    } else {
      // Waw/ya are long or lin letters only when their vocalic context
      // supports that reading. Do not infer it conclusively from spelling.
      const confirmed = confirmsGlideAsRadif(token.raw, beforeRawi);
      radif = { letter: beforeRawi, family: "waw-ya", confidence: confirmed ? "vocalized" : "probable" };
      if (!confirmed) confidence = "probable";
    }
  }

  const finalMarkRun = [...String(token.raw ?? "").normalize("NFC").matchAll(/([\u0621-\u064A])([\u064B-\u065F\u0670]*)/gu)].at(-1)?.[2] ?? "";
  const wasl = finalMarkRun.includes("\u0650")
    ? { letter: "ي", family: "ya", source: "kasra-isba-candidate" }
    : finalMarkRun.includes("\u064F")
      ? { letter: "و", family: "waw", source: "damma-isba-candidate" }
      : finalMarkRun.includes("\u064E")
        ? { letter: "ا", family: "alif", source: "fatha-isba-candidate" }
        : null;
  // Missing final tashkeel is unknown, not proof that the rawi has no wasl.
  // An explicit sukun, or an explicit vowel, is sufficient evidence either way.
  const waslKnown = Boolean(wasl) || finalMarkRun.includes("\u0652");

  return {
    status: "identified",
    rawWord: token.raw,
    rawi,
    radif,
    ...(wasl ? { wasl } : {}),
    waslKnown,
    confidence,
    reason: radif
      ? "سبق الروي حرف مد أو لين محتمل."
      : wasl
        ? "حركة الروي تسمح بوصلها بإشباعها؛ هذا الوصل يأتي بعد الروي وليس ردفًا."
        : "لم يظهر حرف مد أو لين قبل الروي مباشرة."
  };
}

function hasMatchingWrittenTail(sadrLine, ajuzLine) {
  const left = finalWord(sadrLine)?.letters ?? [];
  const right = finalWord(ajuzLine)?.letters ?? [];
  const leftTail = left.slice(-3).join("");
  const rightTail = right.slice(-3).join("");
  return leftTail.length === 3 && leftTail === rightTail;
}

export function assessBasitTasriRhyme(sadrLine, ajuzLine) {
  const sadr = classifyEnding(sadrLine);
  const ajuz = classifyEnding(ajuzLine);
  if (sadr.status === "identified" && ajuz.status === "identified"
      && sadr.confidence !== "probable" && ajuz.confidence !== "probable") {
    const sameCore = sadr.rawi === ajuz.rawi
      && sameRadifFamily(sadr.radif, ajuz.radif);
    if (!sameCore) {
      return { status: "mismatch", compatible: false, confidence: "identified", sadr, ajuz };
    }
    // Never claim a confirmed wasl when its movement is unknown. If both
    // endings nevertheless share the same written three-letter tail, retain
    // the existing provisional tasriʿ path instead of rejecting identical
    // visible rhyme evidence outright.
    if (!sadr.waslKnown || !ajuz.waslKnown) {
      if (hasMatchingWrittenTail(sadrLine, ajuzLine)) {
        return { status: "matching-written-tail", compatible: true, confidence: "probable", sadr, ajuz };
      }
      return { status: "uncertain-wasl", compatible: false, confidence: "uncertain", sadr, ajuz };
    }
    const same = sameWaslFamily(sadr.wasl, ajuz.wasl);
    return {
      status: same ? "matching" : "mismatch",
      compatible: same,
      confidence: "identified",
      sadr,
      ajuz
    };
  }

  // Possessive yāʾ and some final wāw/ya forms are not safely classifiable
  // from spelling alone. For tasriʿ only, accept a matching three-letter
  // written tail as provisional evidence, and preserve the uncertainty flag.
  if (hasMatchingWrittenTail(sadrLine, ajuzLine)) {
    return { status: "matching-written-tail", compatible: true, confidence: "probable", sadr, ajuz };
  }
  return { status: "uncertain-or-mismatch", compatible: false, confidence: "uncertain", sadr, ajuz };
}

function sameRadifFamily(left, right) {
  if (!left || !right) return left === right;
  if (left.family === "waw-ya" && right.family === "waw-ya") return true;
  return left.family === right.family;
}

function sameWaslFamily(left, right) {
  if (!left || !right) return left === right;
  return left.family === right.family;
}

export function analyzeBasitQafiya(verses, darbRule = null) {
  const endings = (verses ?? []).map((verse, index) => {
    const ajuz = Array.isArray(verse) ? verse[1] : verse?.ajuz;
    return { verse: index + 1, ...classifyEnding(ajuz) };
  });

  if (endings.length < 2) {
    return {
      status: "insufficient-verses",
      consistent: null,
      radif: "unknown",
      rawi: null,
      endings,
      message: "يلزم بيتان على الأقل لفحص التزام الروي والردف."
    };
  }

  const unresolved = endings.filter(item => item.status !== "identified" || item.confidence === "probable");
  const identified = endings.filter(item => item.status === "identified");
  if (unresolved.length || identified.length !== endings.length) {
    return {
      status: "uncertain",
      consistent: null,
      radif: "unknown",
      rawi: null,
      endings,
      message: "تعذر الجزم بالروي أو الردف من بعض أواخر الأبيات؛ لم يصدر حكم بالكسر."
    };
  }

  const first = identified[0];
  const rawiMismatch = identified.some(item => item.rawi !== first.rawi);
  const radifPresenceMismatch = identified.some(item => Boolean(item.radif) !== Boolean(first.radif));
  const radifFamilyMismatch = identified.some(item => !sameRadifFamily(item.radif, first.radif));
  const waslKnownCount = identified.filter(item => item.waslKnown === true).length;
  const mixedWaslEvidence = waslKnownCount > 0 && waslKnownCount < identified.length;
  const allWaslKnown = waslKnownCount === identified.length;
  // Compare wasl only when every ending supplies enough evidence. Unmarked
  // movement must never be treated as a confirmed absence of wasl.
  const waslMismatch = allWaslKnown
    && identified.some(item => !sameWaslFamily(item.wasl, first.wasl));
  const poemMismatch = rawiMismatch || radifPresenceMismatch || radifFamilyMismatch || waslMismatch;

  // Radif is compulsory for the cut full-Basit darb only. It is not
  // forbidden when the darb is makhbun; in that case check consistency
  // across the poem without imposing a radif/no-radif preference.
  const expectedRadif = darbRule === "القطع" ? true : null;
  const darbMismatch = expectedRadif === true
    && identified.some(item => !item.radif);

  const consistent = !poemMismatch && !darbMismatch;
  const waslNeedsReview = consistent && mixedWaslEvidence;
  const message = rawiMismatch
    ? "اختلف حرف الروي الظاهر بين أواخر الأبيات؛ راجع القافية."
    : radifPresenceMismatch
      ? "تخلّف الردف في بعض الأبيات أو ظهر في بعضها؛ راجع سناد الردف."
      : radifFamilyMismatch
        ? "اختلف نوع الردف؛ الألف لا تتناوب مع الواو أو الياء، بينما قد تتعاقب الواو والياء."
        : waslMismatch
          ? "اختلف وصل الروي أو حركة إشباعه مع ثبوت الضبط؛ راجع حركة الروي في أواخر الأبيات."
          : darbMismatch
            ? "الضرب المقطوع فَعْلُنْ يقتضي ردفًا قبل الروي، ولم يظهر الردف في كل أواخر الأبيات."
            : waslNeedsReview
              ? "اتسق الروي والردف الظاهران، لكن حركة الروي غير مضبوطة في بعض الأبيات؛ لا يمكن الجزم باتساق الوصل."
              : waslKnownCount === 0
                ? "اتسق الروي والردف الظاهران؛ لم يتوفر ضبط حركة الروي للحكم على الوصل."
                : "اتسق الروي والردف الظاهران في أواخر الأبيات مع صورة الضرب.";

  return {
    status: waslNeedsReview ? "uncertain" : consistent ? "consistent" : "inconsistent",
    consistent: waslNeedsReview ? null : consistent,
    rawi: rawiMismatch ? null : first.rawi,
    radif: radifPresenceMismatch || radifFamilyMismatch ? "mixed"
      : first.radif ? first.radif.family : "absent",
    waslStatus: mixedWaslEvidence ? "partial" : allWaslKnown ? "confirmed" : "unmarked",
    expectedRadif: expectedRadif === null ? "unconstrained" : expectedRadif ? "present" : "absent",
    endings,
    message
  };
}

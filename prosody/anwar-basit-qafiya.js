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
  while (previous >= 0 && /[\\u064B-\\u065F\\u0670]/u.test(chars[previous])) previous -= 1;
  if (previous < 0) return false;
  const marks = chars.slice(previous + 1, position).join("");
  return glide === "و"
    ? marks.includes("\\u064F") || marks.includes("\\u064E")
    : marks.includes("\\u0650") || marks.includes("\\u064E");
}

function classifyEnding(line) {
  const token = finalWord(line);
  if (!token || token.letters.length < 2) {
    return { status: "uncertain", rawWord: token?.raw ?? "", rawi: null, radif: null, reason: "لم يمكن استخراج كلمة القافية الأخيرة بثقة." };
  }

  const letters = token.letters;
  let rawiIndex = letters.length - 1;
  let confidence = "clear";

  // A final هاء may be the rawi itself, or a وصل suffix. If it follows a
  // long letter it is treated as rawi and the preceding letter as radif;
  // otherwise its role cannot safely be inferred from spelling alone.
  if (letters.at(-1) === "ه") {
    if (LONG_LETTERS.has(letters.at(-2))) {
      rawiIndex = letters.length - 1;
    } else {
      return {
        status: "uncertain", rawWord: token.raw, rawi: null, radif: null,
        reason: "هاء آخر الكلمة قد تكون رويًا أو هاء وصل؛ يلزم ضبط القافية."
      };
    }
  } else if (LONG_LETTERS.has(letters.at(-1))) {
    return {
      status: "uncertain", rawWord: token.raw, rawi: null, radif: null,
      reason: "آخر الكلمة حرف مد محتمل أن يكون رويًا أو وصلًا؛ لم يُحسم موضع الروي آليًا."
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

  return {
    status: "identified",
    rawWord: token.raw,
    rawi,
    radif,
    confidence,
    reason: radif
      ? "سبق الروي حرف مد أو لين محتمل."
      : "لم يظهر حرف مد أو لين قبل الروي مباشرة."
  };
}

function sameRadifFamily(left, right) {
  if (!left || !right) return left === right;
  if (left.family === "waw-ya" && right.family === "waw-ya") return true;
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
  const poemMismatch = rawiMismatch || radifPresenceMismatch || radifFamilyMismatch;

  const expectedRadif = darbRule === "القطع" ? true
    : darbRule === "الخبن" ? false : null;
  const darbMismatch = expectedRadif !== null
    && identified.some(item => Boolean(item.radif) !== expectedRadif);

  const consistent = !poemMismatch && !darbMismatch;
  const message = rawiMismatch
    ? "اختلف حرف الروي الظاهر بين أواخر الأبيات؛ راجع القافية."
    : radifPresenceMismatch
      ? "تخلّف الردف في بعض الأبيات أو ظهر في بعضها؛ راجع سناد الردف."
      : radifFamilyMismatch
        ? "اختلف نوع الردف؛ الألف لا تتناوب مع الواو أو الياء، بينما قد تتعاقب الواو والياء."
        : darbMismatch && darbRule === "القطع"
          ? "الضرب المقطوع فَعْلُنْ يقتضي ردفًا قبل الروي، ولم يظهر الردف في كل أواخر الأبيات."
          : darbMismatch && darbRule === "الخبن"
            ? "ضرب فَعِلُنْ المخبون لا يوافق أواخرًا ظهر فيها ردف؛ راجع تعيين الضرب والقافية."
            : "اتسق الروي والردف الظاهران في أواخر الأبيات مع صورة الضرب.";

  return {
    status: consistent ? "consistent" : "inconsistent",
    consistent,
    rawi: rawiMismatch ? null : first.rawi,
    radif: radifPresenceMismatch || radifFamilyMismatch ? "mixed"
      : first.radif ? first.radif.family : "absent",
    expectedRadif: expectedRadif === null ? "unconstrained" : expectedRadif ? "present" : "absent",
    endings,
    message
  };
}

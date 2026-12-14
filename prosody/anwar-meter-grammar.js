/**
 * Meter-specific licensing table for the Anwar prosody scanner.
 *
 * A rule is generated only when this table permits the exact:
 * meter + foot + location + change tuple. Unlisted combinations are rejected.
 * Coverage is intentionally conservative: absent entries mean "not covered",
 * not "poetically impossible".
 */
import { PROSODY_LEARNING_BOOKS } from "./anwar-prosody-learning.js";
import { PROSODY_STUDY_ENTRIES } from "./anwar-prosody-study-ledger.js";
import { PROSODY_FREE_SOURCES } from "./anwar-prosody-mentor.js";

const FREE_SOURCE_BY_ID = new Map(PROSODY_FREE_SOURCES.map(source => [source.bookId, source]));

export const PROSODY_RULE_SOURCES = Object.freeze(Object.fromEntries(
  PROSODY_LEARNING_BOOKS.map(book => {
    const source = FREE_SOURCE_BY_ID.get(book.id);
    return [book.id, Object.freeze({
      title: book.title,
      author: book.author,
      url: source?.textAccessUrl || source?.url || "",
      catalogUrl: source?.url || "",
      access: source?.access || "free-access-path-not-confirmed",
      scope: "مصدر التعلم المعتمد. لا تُنسب إليه قاعدة محددة حتى توثق إحالة الصفحة وتراجع علميًا."
    })];
  })
));

const license = (rule, location, note, meterKey, footKey) => {
  const review = getMeterRuleReviewNote(meterKey, location, footKey, rule);
  const evidenceIds = findRuleEvidence(meterKey, location, footKey, rule);
  const entries = evidenceIds.map(id => STUDY_ENTRY_BY_ID.get(id)).filter(Boolean);
  const sourceIds = [...new Set(entries.map(entry => entry.bookId))];
  const hasPendingScanCrossCheck = entries.some(entry =>
    entry.reviewStatus === "source-attested-pending-scan-cross-check"
  );
  return Object.freeze({
    rule,
    location,
    status: review?.status ?? (hasPendingScanCrossCheck
      ? "source-attested-pending-scan-cross-check"
      : entries.length
        ? "source-attested-pending-specialist-review"
        : "provisional-pending-seven-book-verification"),
    sourceIds: review?.sourceIds ?? sourceIds,
    evidenceIds: review?.evidenceIds ?? evidenceIds,
    reviewNote: review?.note ?? null,
    note: note + (entries.length
      ? " توجد إحالة إلى مادة مصدرية مسجلة، لكنها لم تعتمد نهائيًا بعد."
      : " جدول الترخيص الحالي يحافظ على سلوك الإصدار السابق، لكنه لم يُعَد اعتماده بعد على صفحات الكتب السبعة.")
  });
};

/**
 * Position keys:
 * - hashw: any non-final foot in the half-line.
 * - arud: final foot of the first hemistich.
 * - darb: final foot of the second hemistich.
 *
 * This initial table encodes common, source-backed zihaf positions. It does
 * not infer cadence illnesses from a generic foot shape.
 */
import {
  METER_RULE_LICENSES, METER_FORM_RULE_LICENSES, METER_FORM_POLICIES,
  METER_FOOT_VARIANT_POLICIES, METER_ADJACENT_FOOT_POLICIES,
  METER_REQUIRED_FOOT_RULES, METER_RULE_EVIDENCE, METER_RULE_REVIEW_QUEUE,
  METER_CADENCE_MATRIX, PROSODY_WITNESSES, METER_RUNTIME_BY_KEY
} from "./meters/index.js";

export {
  METER_RULE_LICENSES, METER_FORM_RULE_LICENSES, METER_FORM_POLICIES,
  METER_FOOT_VARIANT_POLICIES, METER_ADJACENT_FOOT_POLICIES,
  METER_REQUIRED_FOOT_RULES, METER_RULE_EVIDENCE, METER_RULE_REVIEW_QUEUE,
  METER_CADENCE_MATRIX, PROSODY_WITNESSES
} from "./meters/index.js";
export function areMeterFootSequenceCompatible(meterKey, feet) {
  for (const policy of METER_ADJACENT_FOOT_POLICIES[meterKey] ?? []) {
    const left = feet[policy.leftIndex];
    const right = feet[policy.rightIndex];
    if (!left || !right) continue;
    if (left.footKey !== policy.leftFootKey || right.footKey !== policy.rightFootKey) continue;
    if (left.rule === policy.leftRule && right.rule === policy.rightRule) return false;
  }
  return METER_RUNTIME_BY_KEY[meterKey]?.isFootSequenceCompatible?.({ meterKey, feet }) ?? true;
}

const STUDY_ENTRY_BY_ID = new Map(PROSODY_STUDY_ENTRIES.map(entry => [entry.id, entry]));

function findRuleEvidence(meterKey, location, footKey, rule) {
  return METER_RULE_EVIDENCE[meterKey]?.[location]?.[footKey]?.[rule] ?? [];
}

export function getMeterRuleReviewNote(meterKey, location, footKey, rule) {
  const exact = METER_RULE_REVIEW_QUEUE.find(item =>
    item.meterKey === meterKey && item.location === location
      && item.footKey === footKey && item.rule === rule
  );
  if (exact) return exact;
  const canonicalMeterKey = meterKey.endsWith("-majzu")
    ? meterKey.replace("-majzu", "")
    : null;
  return canonicalMeterKey
    ? METER_RULE_REVIEW_QUEUE.find(item =>
      item.meterKey === canonicalMeterKey && item.location === location
        && item.footKey === footKey && item.rule === rule
    ) ?? null
    : null;
}

const LOCATION_LABELS = Object.freeze({
  hashw: "الحشو",
  arud: "العروض — آخر تفعيلة في الصدر",
  darb: "الضرب — آخر تفعيلة في العجز"
});

export function getMeterRuleLicense(meterKey, location, footKey, rule) {
  const review = getMeterRuleReviewNote(meterKey, location, footKey, rule);
  if (["explicitly-prohibited-by-source", "source-attested-contextual-not-enabled", "source-disputed-alias-not-enabled"].includes(review?.status)) return null;
  const canonicalMeterKey = meterKey.endsWith("-majzu")
    ? meterKey.replace("-majzu", "")
    : meterKey === "basit-mukhalla" ? "basit" : meterKey;
  const formRules = METER_FORM_RULE_LICENSES[meterKey]?.[location]?.[footKey];
  const allowed = formRules
    ?? METER_RULE_LICENSES[canonicalMeterKey]?.[location]?.[footKey]
    ?? [];
  if (!allowed.includes(rule)) return null;
  return license(
    rule,
    location,
    "أُجيز هذا التغيير في " + LOCATION_LABELS[location]
      + " لهذه التفعيلة في جدول البحر الحالي؛ لا يُعمّم على غير هذا الموضع.",
    meterKey,
    footKey
  );
}

export function getMeterRuleLocation(position, count, role = "unknown") {
  if (position !== count - 1) return "hashw";
  return role === "arud" || role === "darb" ? role : "ending-unknown";
}

export function getMeterAestheticNote({ meterKey, footKey, rule, role, footPosition }) {
  if ((meterKey === "basit" || meterKey === "basit-majzu" || meterKey === "basit-mukhalla")
      && footKey === "mustafilun" && rule === "الطي" && role === "arud" && footPosition === 1) {
    return "تنبيه ذوقي ومصدري: الطي في مستفعلن الأولى صورة قديمة نادرة، نُقلت في بعض كتب العروض قبل نحو 150هـ ولم تجر عليها القصائد المصقولة بعد ذلك؛ لا تعتمد صورة قياسية، والأفضل تركها لما تحدثه من نشاز إيقاعي. لا تعممها على مستفعلن الثالثة في التام، فهي تبقى سالمة.";
  }
  if (meterKey === "basit" && footKey === "failun" && rule === "القطع" && role === "darb") {
    return "قيد القافية: الضرب المقطوع فَعْلُنْ لا يستعمل في البسيط التام إلا مردفًا؛ يجب أن يسبق الروي حرف مد أو لين. والقطع علة لازمة في أضرب القصيدة.";
  }
  if (meterKey === "khafif" && footKey === "failatun" && rule === "الكف") {
    return "تنبيه عروضي: الكف في فاعلاتن منقول في المصدر مع وصفه بالقبح والشذوذ؛ يُحفظ احتمالًا نادرًا موثقًا ولا يُسوّى بالصور الشائعة.";
  }
  if (meterKey === "khafif" && footKey === "failatun" && rule === "التشعيث") {
    return "تنبيه عروضي: التشعيث في الخفيف أشهر في الضرب، ونقله عتيق نادرًا في الحشو والعروض؛ لذلك لا يعني ظهوره في الحشو أنه صورة شائعة.";
  }
  if ((meterKey === "basit" || meterKey === "basit-majzu" || meterKey === "basit-mukhalla")
      && footKey === "mustafilun" && rule === "الخبل") {
    return "تنبيه ذوقي: الخبل من زحافات مستفعلن الأولى في هذا الباب، وهو قبيح ومستثقل في الاستعمال؛ الأفضل اجتنابه، ولا يُحكم على البيت بالكسر لمجرد وروده.";
  }
  return null;
}

export function getMeterCadenceMatrixEntry(meterKey, form) {
  const canonicalMeterKey = meterKey.endsWith("-majzu") || meterKey.endsWith("-manhuk")
    ? meterKey.replace(/-(?:majzu|manhuk)$/u, "")
    : meterKey === "basit-mukhalla" ? "basit" : meterKey;
  const meter = METER_CADENCE_MATRIX[canonicalMeterKey];
  return meter?.forms.filter(item => item.form === form) ?? [];
}

export const RULE_COVERAGE = Object.freeze({
  status: "provisional-pending-seven-book-verification",
  meterCount: Object.keys(METER_RULE_LICENSES).length,
  note: "جدول القواعد الحالي مرحلة أولية محفوظة من الإصدار السابق، ولم يُطابق بعد صفحةً بصفحة مع الكتب السبعة. لا تُعد أي قاعدة معتمدة علميًا قبل توثيق الكتاب والصفحة والباب والشاهد ومراجعتها؛ وما لم يُسجل يعني غير مغطى بعد، لا أنه ممتنع شعرًا."
});

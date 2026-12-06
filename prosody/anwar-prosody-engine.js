/**
 * Public entry point for the Anwar Prosody Engine.
 * Detailed implementation lives in anwar-prosody-scanner.js.
 */
import {
  normalizeProsodyInput,
  scanHemistich,
  identifyMeters,
  analyzeHemistich,
  analyzeVerse,
  analyzePoem
} from "./anwar-prosody-scanner.js";

export {
  normalizeProsodyInput as normalizeArabicText,
  scanHemistich,
  identifyMeters,
  analyzeHemistich,
  analyzeVerse,
  analyzePoem
};

export function inspectVocalization(input) {
  const scan = scanHemistich(input, { pauseAtEnd: false });
  return {
    normalized: scan.normalized,
    status: scan.ready ? "vocalized-for-current-rules" : "needs-review",
    ready: scan.ready,
    issueCount: scan.issues.length,
    issues: scan.issues,
    warning: scan.ready
      ? "اكتمال التشكيل وفق القواعد الحالية لا يغني عن مراجعة النطق العروضي."
      : "النص يحتاج إلى ضبط أو مراجعة قبل إصدار نتيجة وزنية."
  };
}

export function splitArabicGraphemes(input) {
  const normalized = normalizeProsodyInput(input);
  const result = [];
  let current = "";
  const marks = /[\u064B-\u065F\u0670]/u;
  for (const char of normalized) {
    if (/^\p{Script=Arabic}$/u.test(char) && !marks.test(char)) {
      if (current) result.push(current);
      current = char;
    } else if (marks.test(char) && current) {
      current += char;
    } else if (current) {
      result.push(current);
      current = "";
    }
  }
  if (current) result.push(current);
  return result;
}

export function analyzeProsodyInput(input) {
  const scan = scanHemistich(input);
  return {
    ...scan,
    graphemes: splitArabicGraphemes(input),
    readyForMeterScan: scan.ready,
    reason: scan.ready
      ? "يمكن مطابقة النمط مع القوالب الأولية؛ النتيجة لا تزال بحاجة إلى تحقق عروضي."
      : "لا يصح إصدار حكم قطعي قبل استكمال ضبط النص."
  };
}

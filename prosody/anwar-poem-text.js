/**
 * Parse a single poem textarea into unambiguous hemistich pairs.
 *
 * Accepted formats:
 * - One verse per line, with the two halves separated by …, ..., *** or |.
 * - Two consecutive lines per verse: first sadr, then ajuz.
 */
const HALF_LINE_SEPARATOR = /\\s*(?:\\*{3}|…|\\.{3,}|\\|)\\s*/u;

export function parsePoemText(input) {
  const lines = String(input ?? "")
    .replace(/\\r\\n?/gu, "\\n")
    .split("\\n")
    .map(line => line.trim())
    .filter(Boolean);

  const verses = [];
  const pending = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const parts = line.split(HALF_LINE_SEPARATOR).map(part => part.trim()).filter(Boolean);

    if (parts.length >= 2) {
      if (pending.length === 1) {
        return {
          verses,
          issue: "يوجد شطر منفرد قبل بيت مفصول؛ أكمل الشطر المقابل في سطر تالٍ أو استخدم علامة الفصل بين الشطرين.",
          issueLine: index + 1
        };
      }
      if (parts.length !== 2) {
        return {
          verses,
          issue: "استعمل علامة فصل واحدة فقط بين الصدر والعجز في كل بيت.",
          issueLine: index + 1
        };
      }
      verses.push({ sadr: parts[0], ajuz: parts[1] });
      continue;
    }

    pending.push(line);
    if (pending.length === 2) {
      verses.push({ sadr: pending[0], ajuz: pending[1] });
      pending.length = 0;
    }
  }

  if (pending.length) {
    return {
      verses,
      issue: "بقي شطر دون مقابل. افصل الصدر والعجز بعلامة «…» أو اكتب كل شطر في سطر مستقل.",
      issueLine: lines.length
    };
  }

  return { verses, issue: null, issueLine: null };
}

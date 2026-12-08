/**
 * Pair poem columns by verse. Extra trailing hard-wrapped lines in one
 * column continue its last paired hemistich instead of creating a phantom
 * verse with a missing opposite half.
 */
function splitHemistichLines(value) {
  const lines = String(value ?? "").split(/\\r?\\n/u).map(line => line.trim());
  while (lines.length && !lines.at(-1)) lines.pop();
  return lines;
}

export function pairHemistichLines(sadrText, ajuzText) {
  const sadr = splitHemistichLines(sadrText);
  const ajuz = splitHemistichLines(ajuzText);
  const continuations = [];

  if (sadr.length > ajuz.length && ajuz.length > 0) {
    const extra = sadr.splice(ajuz.length);
    const last = ajuz.length - 1;
    sadr[last] = [sadr[last], ...extra].filter(Boolean).join(" ");
    continuations.push({ side: "sadr", count: extra.filter(Boolean).length });
  } else if (ajuz.length > sadr.length && sadr.length > 0) {
    const extra = ajuz.splice(sadr.length);
    const last = sadr.length - 1;
    ajuz[last] = [ajuz[last], ...extra].filter(Boolean).join(" ");
    continuations.push({ side: "ajuz", count: extra.filter(Boolean).length });
  }

  const count = Math.max(sadr.length, ajuz.length);
  const verses = Array.from({ length: count }, (_, index) => ({
    sadr: sadr[index] ?? "",
    ajuz: ajuz[index] ?? ""
  }));
  return { verses, continuations };
}

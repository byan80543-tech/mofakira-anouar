/**
 * Shared visual identity for every prosody movement/silence symbol.
 * Canonical data remains binary ("1"/"0"); only the presentation is normalized.
 */
export function normalizeProsodySymbol(value) {
  const symbol = String(value ?? "").trim();
  if (symbol === "1" || symbol === "/" || symbol === "١") return "/";
  if (symbol === "0" || symbol === "o" || symbol === "O" || symbol === "٠") return "0";
  // Silent written letters have no cell in the phonetic sequence. If a caller
  // accidentally passes a dash sentinel, drop it rather than drawing a symbol.
  if (symbol === "—" || symbol === "–" || symbol === "-") return "";
  return "؟";
}

export function normalizeProsodyPattern(pattern) {
  const source = Array.isArray(pattern)
    ? pattern
    : Array.from(String(pattern ?? "").replace(/[\s·،]/gu, ""));
  return source.map(normalizeProsodySymbol).filter(symbol => symbol !== "");
}

export function prosodySymbolState(value) {
  const symbol = normalizeProsodySymbol(value);
  if (symbol === "/") return "is-moving";
  if (symbol === "0") return "is-still";
  if (symbol === "—") return "is-silent";
  return "is-unknown";
}

export function createProsodySymbolRow(pattern, className = "", options = {}) {
  const row = document.createElement("div");
  const extraClasses = String(className || "").split(/\s+/u).filter(Boolean)
    .filter(name => name !== "prosody-game-symbols");
  row.className = ["prosody-game-symbols", ...extraClasses].join(" ");
  row.dir = "rtl";
  if (options.ariaLabel) row.setAttribute("aria-label", options.ariaLabel);

  normalizeProsodyPattern(pattern).forEach((symbol, index) => {
    const cell = document.createElement("span");
    const error = options.errorIndexes instanceof Set && options.errorIndexes.has(index);
    cell.className = ["prosody-game-symbol", prosodySymbolState(symbol), error ? "is-error" : ""]
      .filter(Boolean).join(" ");
    cell.textContent = symbol;
    cell.setAttribute("aria-label", symbol === "/" ? "متحرك" : symbol === "0" ? "ساكن" : symbol === "—" ? "حرف مكتوب لا ينطق في هذا الموضع" : "موضع غير محسوم");
    row.append(cell);
  });
  return row;
}

/**
 * Shared visual identity for every prosody movement/silence symbol.
 * Canonical data remains binary ("1"/"0"); only the presentation is normalized.
 */
const PATTERN_TEXT_MIN_FONT_SIZE = 11.5;
const PATTERN_GLYPH_WIDTH_EM = 0.64;

export function normalizeProsodySymbol(value) {
  const symbol = String(value ?? "").trim();
  if (symbol === "1" || symbol === "/" || symbol === "١") return "/";
  if (symbol === "0" || symbol === "o" || symbol === "O" || symbol === "٠") return "0";
  // A long dash is a visual annotation for a written, unpronounced letter.
  // It is not a binary weight bit and must never enter the scanner pattern.
  if (symbol === "—" || symbol === "–" || symbol === "−") return "—";
  if (symbol === "-") return "";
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
  if (symbol === "" || symbol === "—") return "is-silent";
  return "is-unknown";
}

/**
 * Compute a font size for the continuous official slash/zero line.
 * The regular font size is retained unless the complete pattern would exceed
 * its own frame. The lower bound remains readable; the line itself can scroll
 * internally in the exceptional case of an unusually long custom pattern.
 */
export function calculateProsodyPatternFontSize(
  availableWidth,
  symbolCount,
  baseFontSize = 16,
  minimumFontSize = PATTERN_TEXT_MIN_FONT_SIZE,
  glyphWidthEm = PATTERN_GLYPH_WIDTH_EM
) {
  const width = Number(availableWidth);
  const count = Math.max(0, Math.floor(Number(symbolCount)));
  const base = Number(baseFontSize);
  const minimum = Number(minimumFontSize);
  const glyph = Number(glyphWidthEm);
  if (!Number.isFinite(width) || width <= 0 ||
      !Number.isFinite(count) || count <= 0 ||
      !Number.isFinite(base) || base <= 0 ||
      !Number.isFinite(glyph) || glyph <= 0) return base > 0 ? base : 16;

  const floor = Number.isFinite(minimum) ? Math.max(8, Math.min(base, minimum)) : PATTERN_TEXT_MIN_FONT_SIZE;
  const requiredWidth = count * base * glyph;
  if (requiredWidth <= width) return base;
  return Math.max(floor, Math.min(base, base * width / requiredWidth));
}

function observeResponsivePatternText(node) {
  if (typeof ResizeObserver !== "function") return;
  const observer = new ResizeObserver(entries => {
    const entry = entries.find(item => item.target === node);
    const availableWidth = Number(entry?.contentRect?.width || 0);
    if (availableWidth <= 0) return;

    if (!node.dataset.basePatternFontSize) {
      node.dataset.basePatternFontSize = String(Number.parseFloat(getComputedStyle(node).fontSize) || 16);
    }
    const baseFontSize = Number(node.dataset.basePatternFontSize) || 16;
    const size = calculateProsodyPatternFontSize(
      availableWidth,
      Array.from(node.textContent || "").length,
      baseFontSize
    );
    node.style.fontSize = size + "px";
    node.setAttribute("data-pattern-fit", "ready");
  });
  observer.observe(node);
}

/**
 * Render a complete, uninterrupted official pattern as real text, not one
 * framed tile per character. It scales only inside its own measured frame.
 */
export function createResponsiveProsodyPatternText(pattern, className = "", options = {}) {
  const node = document.createElement("span");
  const extraClasses = String(className || "").split(/\s+/u).filter(Boolean);
  node.className = ["prosody-pattern-text", ...extraClasses].join(" ");
  node.dir = "rtl";
  node.textContent = normalizeProsodyPattern(pattern).join("");
  if (options.ariaLabel) node.setAttribute("aria-label", options.ariaLabel);
  observeResponsivePatternText(node);
  return node;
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

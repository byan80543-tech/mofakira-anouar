/**
 * Shared visual identity for every prosody movement/silence symbol.
 * Canonical data remains binary ("1"/"0"); only the presentation is normalized.
 *
 * Rows keep their normal, approved symbol size whenever it fits. A ResizeObserver
 * reduces the complete symbol cells proportionally only when their row is narrower
 * than the symbols require. Very long sequences retain their own horizontal scroll
 * after reaching the readable lower scale.
 */
const MIN_RESPONSIVE_SYMBOL_SCALE = 0.55;

export function calculateProsodySymbolFitScale(
  availableWidth,
  symbolCount,
  symbolWidth,
  gap = 0,
  minimumScale = MIN_RESPONSIVE_SYMBOL_SCALE
) {
  const available = Number(availableWidth);
  const count = Math.floor(Number(symbolCount));
  const width = Number(symbolWidth);
  const spacing = Math.max(0, Number(gap) || 0);
  const floor = Number.isFinite(Number(minimumScale))
    ? Math.max(0.1, Math.min(1, Number(minimumScale)))
    : MIN_RESPONSIVE_SYMBOL_SCALE;

  if (!Number.isFinite(available) || available <= 0 ||
      !Number.isFinite(count) || count <= 0 ||
      !Number.isFinite(width) || width <= 0) {
    return 1;
  }

  const requiredWidth = count * width + Math.max(0, count - 1) * spacing;
  if (requiredWidth <= available) return 1;

  return Math.max(floor, Math.min(1, available / requiredWidth));
}

function getConstrainedAncestorWidth(row) {
  let ancestor = row.parentElement;
  while (ancestor) {
    const style = getComputedStyle(ancestor);
    if (/^(auto|scroll|hidden|clip)$/u.test(style.overflowX)) {
      const padding = (Number.parseFloat(style.paddingLeft) || 0)
        + (Number.parseFloat(style.paddingRight) || 0);
      const width = Math.max(0, ancestor.clientWidth - padding);
      if (width > 0) return width;
    }
    ancestor = ancestor.parentElement;
  }
  return Number.POSITIVE_INFINITY;
}

function observeResponsiveSymbolRow(row) {
  row.setAttribute("data-prosody-symbol-fit", "pending");
  if (typeof ResizeObserver !== "function") return;

  const observer = new ResizeObserver(entries => {
    const entry = entries.find(item => item.target === row);
    const measuredWidth = Number(entry?.contentRect?.width || 0);
    const availableWidth = Math.min(measuredWidth, getConstrainedAncestorWidth(row));
    if (availableWidth <= 0) return;

    const cells = Array.from(row.children).filter(cell =>
      cell.classList?.contains("prosody-game-symbol")
    );
    if (!cells.length) {
      observer.disconnect();
      return;
    }

    const rowStyle = getComputedStyle(row);
    const cellStyle = getComputedStyle(cells[0]);
    const previousScale = Math.max(
      0.1,
      Number.parseFloat(row.style.getPropertyValue("--anwar-prosody-symbol-scale")) || 1
    );

    // Divide by the previous scale so repeated resize observations never compound
    // the reduction (and still follow media-query changes to the original cell size).
    const baseWidth = (Number.parseFloat(cellStyle.width) || 27) / previousScale;
    const baseHeight = (Number.parseFloat(cellStyle.height) || baseWidth) / previousScale;
    const baseFontSize = (Number.parseFloat(cellStyle.fontSize) || 15) / previousScale;
    const computedGap = Number.parseFloat(rowStyle.columnGap);
    const baseGap = (Number.isFinite(computedGap) ? computedGap : 0) / previousScale;

    const scale = calculateProsodySymbolFitScale(
      availableWidth,
      cells.length,
      baseWidth,
      baseGap
    );

    row.style.setProperty("--anwar-prosody-symbol-width", baseWidth + "px");
    row.style.setProperty("--anwar-prosody-symbol-height", baseHeight + "px");
    row.style.setProperty("--anwar-prosody-symbol-font-size", baseFontSize + "px");
    row.style.setProperty("--anwar-prosody-symbol-gap", baseGap + "px");
    row.style.setProperty("--anwar-prosody-symbol-scale", String(scale));
    row.setAttribute("data-prosody-symbol-fit", "ready");
  });

  observer.observe(row);
}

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
  if (symbol === "") return "is-silent";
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

  observeResponsiveSymbolRow(row);
  return row;
}

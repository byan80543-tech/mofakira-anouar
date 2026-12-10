import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";

export const JIGSAW_STORAGE_KEY = "anwar-prosody-jigsaw-v2";
export const JIGSAW_LEVEL_KEYS = Object.freeze([
  "kamil", "tawil", "basit", "rajaz", "ramal", "wafir",
  "hazaj", "madid", "saree", "munsarih", "khafif",
  "mudari", "muqtadib", "mujtath", "mutaqarib", "mutadarik"
]);
export const JIGSAW_RANKS = Object.freeze([
  Object.freeze({ name: "طالب مجتهد", minScore: 0 }),
  Object.freeze({ name: "متقن التقطيع", minScore: 300 }),
  Object.freeze({ name: "فارس البحور", minScore: 700 }),
  Object.freeze({ name: "خبير البحور", minScore: 1200 }),
  Object.freeze({ name: "ملك العروض", minScore: 1850 })
]);
const LEVEL_TIERS = Object.freeze([
  "التمييز", "التمييز", "التمييز", "التمييز", "التمرس", "التمرس",
  "الأساسيات", "الأساسيات", "التمرس", "التمرس", "التمرس",
  "الأساسيات", "التمرس", "الأساسيات", "الإتقان", "الإتقان"
]);

// الصورة القياسية المعروضة في اللعبة لكل بحر. يُفصل آخر الصدر عن آخر العجز
// لأن العَروض والضرب لا يلزم أن يتطابقا في الاسم أو البنية الصوتية.
const JIGSAW_ENDING_OVERRIDES = Object.freeze({
  tawil: Object.freeze({
    sadr: Object.freeze({ name: "مفاعلن", pattern: "110110" }),
    ajuz: Object.freeze({ name: "مفاعيلن", pattern: "1101010" })
  }),
  basit: Object.freeze({
    sadr: Object.freeze({ name: "فَعِلُنْ", pattern: "1110" }),
    ajuz: Object.freeze({ name: "فَعِلُنْ", pattern: "1110" })
  }),
  ramal: Object.freeze({
    sadr: Object.freeze({ name: "فاعلن", pattern: "10110" }),
    ajuz: Object.freeze({ name: "فاعلن", pattern: "10110" })
  }),
  saree: Object.freeze({
    sadr: Object.freeze({ name: "فاعلن", pattern: "10110" }),
    ajuz: Object.freeze({ name: "فاعلن", pattern: "10110" })
  }),
  munsarih: Object.freeze({
    sadr: Object.freeze({ name: "مُسْتَعْلُنْ", pattern: "101110" }),
    ajuz: Object.freeze({ name: "مُسْتَعْلُنْ", pattern: "101110" })
  }),
  muqtadib: Object.freeze({
    sadr: Object.freeze({ name: "مُفْتَعِلُنْ", pattern: "101110" }),
    ajuz: Object.freeze({ name: "مُفْتَعِلُنْ", pattern: "101110" })
  })
});

const JIGSAW_FORM_LABELS = Object.freeze({
  tawil: "تام", kamil: "تام", basit: "تام", rajaz: "تام",
  ramal: "تام", wafir: "تام", hazaj: "مجزوء", madid: "ثلاثي",
  saree: "تام", munsarih: "تام", khafif: "تام",
  mudari: "مجزوء", muqtadib: "مجزوء", mujtath: "مجزوء",
  mutaqarib: "تام", mutadarik: "تام"
});

function getFootVariantKey(foot) {
  return [foot?.footKey || "", foot?.name || "", foot?.pattern || ""].join("|");
}

export function buildJigsawLevels(catalog = METER_CATALOG, footCatalog = FOOT_CATALOG) {
  const byKey = new Map(catalog.map(meter => [meter.key, meter]));
  return JIGSAW_LEVEL_KEYS.map((key, index) => {
    const meter = byKey.get(key);
    if (!meter) throw new Error("بيانات بحر المستوى غير موجودة: " + key);
    const feet = meter.feet.map((footKey, position) => {
      const foot = footCatalog[footKey];
      if (!foot?.name || !/^[01]+$/u.test(foot.pattern || "")) {
        throw new Error("بيانات التفعيلة غير مكتملة: " + footKey);
      }
      return Object.freeze({ footKey, name: foot.name, pattern: foot.pattern, position: position + 1 });
    });
    const sadrFeet = [...feet];
    const ajuzFeet = [...feet];
    const ending = JIGSAW_ENDING_OVERRIDES[key];
    if (ending) {
      sadrFeet[sadrFeet.length - 1] = Object.freeze({ ...sadrFeet.at(-1), ...ending.sadr });
      ajuzFeet[ajuzFeet.length - 1] = Object.freeze({ ...ajuzFeet.at(-1), ...ending.ajuz });
    }
    const frozenSadr = Object.freeze(sadrFeet);
    const frozenAjuz = Object.freeze(ajuzFeet);
    return Object.freeze({
      key, level: index + 1, name: meter.name,
      form: meter.form || JIGSAW_FORM_LABELS[key] || "الصورة الأساسية",
      tier: LEVEL_TIERS[index],
      feet: frozenSadr,
      sadrFeet: frozenSadr,
      ajuzFeet: frozenAjuz,
      pieceCount: frozenSadr.length + frozenAjuz.length
    });
  });
}

export function calculateJigsawRank(score = 0) {
  const points = Number.isFinite(Number(score)) ? Math.max(0, Number(score)) : 0;
  return JIGSAW_RANKS.reduce((rank, item) => points >= item.minScore ? item : rank, JIGSAW_RANKS[0]);
}

function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const raw = Number(random());
    const value = Number.isFinite(raw) ? Math.min(.999999, Math.max(0, raw)) : .5;
    const j = Math.floor(value * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createJigsawPuzzle(level, footCatalog = FOOT_CATALOG, random = Math.random) {
  const sadrFeet = level?.sadrFeet || level?.feet;
  const ajuzFeet = level?.ajuzFeet || level?.feet;
  if (!sadrFeet?.length || !ajuzFeet?.length) throw new Error("لا يمكن إنشاء أحجية دون تفعيلات.");
  const expected = [...sadrFeet, ...ajuzFeet];
  const correct = expected.map((foot, index) => ({
    id: level.key + "-piece-" + index,
    footKey: foot.footKey, name: foot.name, pattern: foot.pattern,
    variantKey: getFootVariantKey(foot),
    originalIndex: index, isDistractor: false
  }));
  const used = new Set(expected.map(foot => foot.footKey));
  const options = shuffle(Object.entries(footCatalog).filter(([key, foot]) =>
    !used.has(key) && foot?.name && /^[01]+$/u.test(foot.pattern || "")
  ), random);
  if (options.length < 2) throw new Error("يلزم تفعيلتان مشتتتان على الأقل لبناء الأحجية.");
  const distractors = options.slice(0, 2).map(([footKey, foot], index) => ({
    id: level.key + "-distractor-" + index,
    footKey, name: foot.name, pattern: foot.pattern,
    variantKey: getFootVariantKey({ footKey, name: foot.name, pattern: foot.pattern }),
    originalIndex: expected.length + index, isDistractor: true
  }));
  const shuffledCorrect = shuffle(correct, random);
  const tray = shuffledCorrect.slice(0, 2).map(piece => piece.id);
  const slots = shuffle([...shuffledCorrect.slice(2), ...distractors], random).map(piece => piece.id);
  const pieces = Object.fromEntries([...correct, ...distractors].map(piece => [piece.id, piece]));
  return { pieces, slots, tray, selectedId: null, attempts: 0, solved: false };
}

function createElement(tag, className = "", text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function readProgress() {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(JIGSAW_STORAGE_KEY) || "null");
    const valid = new Set(JIGSAW_LEVEL_KEYS);
    const completed = [...new Set((Array.isArray(raw?.completed) ? raw.completed : []).filter(key => valid.has(key)))];
    const modes = {};
    for (const key of valid) modes[key] = raw?.modes?.[key] === "binary" ? "binary" : "feet";
    const score = Number.isFinite(raw?.score) ? Math.min(2000, Math.max(0, raw.score)) : 0;
    return { completed, modes, score };
  } catch {
    return { completed: [], modes: {}, score: 0 };
  }
}

function saveProgress(progress) {
  try {
    if (!globalThis.localStorage) return false;
    globalThis.localStorage.setItem(JIGSAW_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function mountProsodyJigsaw(root = document.querySelector("#prosody-jigsaw")) {
  if (!root || root.dataset.mounted === "true") return Boolean(root);
  const ids = [
    "jigsaw-levels", "jigsaw-score", "jigsaw-rank", "jigsaw-completed",
    "jigsaw-progress-fill", "jigsaw-progress-text", "jigsaw-rank-note",
    "jigsaw-toggle-levels"
  ];
  const nodes = Object.fromEntries(ids.map(id => [id, root.querySelector("#" + id)]));
  if (Object.values(nodes).some(node => !node)) return false;

  const levels = buildJigsawLevels();
  const progress = readProgress();
  const themes = ["parchment", "desert", "sea", "oasis", "sunset", "royal"];
  const states = new Map(levels.map(level => [level.key, {
    puzzle: createJigsawPuzzle(level),
    feedback: "بدّل القطع المشتتة، ثم رتّب التفعيلات في الصدر والعجز.",
    tone: "neutral"
  }]));
  root.dataset.mounted = "true";

  function updateStats() {
    const count = progress.completed.length;
    nodes["jigsaw-score"].textContent = progress.score.toLocaleString("ar");
    nodes["jigsaw-rank"].textContent = calculateJigsawRank(progress.score).name;
    nodes["jigsaw-completed"].textContent = count + " / 16";
    nodes["jigsaw-progress-fill"].style.width = (count / 16 * 100) + "%";
    nodes["jigsaw-progress-text"].textContent = "أكملت " + count + " من 16 لوحة";
    const next = JIGSAW_RANKS.find(item => item.minScore > progress.score);
    nodes["jigsaw-rank-note"].textContent = next
      ? "تبقّى " + (next.minScore - progress.score) + " نقطة للرتبة التالية."
      : "بلغت رتبة ملك العروض. أعد التدريب لصقل دقتك.";
  }

  function setFeedback(key, message, tone = "neutral") {
    const state = states.get(key);
    if (state) { state.feedback = message; state.tone = tone; }
  }

  function makePiece(piece, mode, selected, disabled) {
    const button = createElement("button", "jigsaw-piece"
      + (mode === "binary" ? " is-binary" : "")
      + (piece.isDistractor ? " is-distractor" : "")
      + (selected ? " is-selected" : ""));
    button.type = "button";
    button.dataset.pieceId = piece.id;
    button.draggable = !disabled;
    button.disabled = disabled;
    button.setAttribute("aria-pressed", selected ? "true" : "false");
    button.setAttribute("aria-label", piece.name + "، الرمز " + piece.pattern
      + (piece.isDistractor ? "، قطعة مشتتة" : "") + "؛ انقر لاختيارها ثم انقر الخانة، أو اسحبها إلى موضعها الصحيح.");
    button.append(
      createElement("strong", "jigsaw-piece-main", mode === "binary" ? piece.pattern : piece.name),
      createElement("small", "jigsaw-piece-sub", mode === "binary" ? piece.name : piece.pattern)
    );
    return button;
  }

  function renderCard(level) {
    const state = states.get(level.key);
    const puzzle = state.puzzle;
    const mode = progress.modes[level.key] || "feet";
    const card = createElement("article", "jigsaw-card theme-" + themes[(level.level - 1) % themes.length]
      + (progress.completed.includes(level.key) ? " is-complete" : ""));
    card.dataset.levelKey = level.key;

    const header = createElement("header", "jigsaw-card-header");
    const headingRow = createElement("div", "jigsaw-card-heading-row");
    const heading = createElement("div", "jigsaw-card-heading");
    heading.append(
      createElement("span", "jigsaw-level-number", "المستوى " + String(level.level).padStart(2, "0")),
      createElement("h3", "jigsaw-level-name", "بحر " + level.name),
      createElement("small", "jigsaw-level-form", level.form + " · " + level.tier)
    );
    const toggle = createElement("button", "jigsaw-card-toggle");
    toggle.type = "button";
    toggle.dataset.action = "toggle-mode";
    toggle.dataset.levelKey = level.key;
    toggle.setAttribute("aria-label", "تبديل بحر " + level.name + " إلى " + (mode === "feet" ? "الرموز الرقمية" : "التفعيلات"));
    toggle.title = toggle.getAttribute("aria-label");
    toggle.append(
      createElement("span", "jigsaw-refresh", "⟳"),
      createElement("code", "jigsaw-toggle-value", mode === "feet" ? level.feet[0].pattern : level.feet[0].name)
    );
    headingRow.append(heading, toggle);
    header.append(headingRow);
    if (progress.completed.includes(level.key)) header.append(createElement("span", "jigsaw-complete-mark", "✓ أُنجزت اللوحة"));
    card.append(header);

    const board = createElement("div", "jigsaw-board");
    board.setAttribute("aria-label", "لوحة بحر " + level.name);
    const sadrFeet = level.sadrFeet || level.feet;
    const ajuzFeet = level.ajuzFeet || level.feet;
    const sides = [
      { sideName: "الصدر", feet: sadrFeet, start: 0 },
      { sideName: "العجز", feet: ajuzFeet, start: sadrFeet.length }
    ];
    for (const side of sides) {
      const row = createElement("div", "jigsaw-board-row");
      const track = createElement("div", "jigsaw-board-track");
      track.style.setProperty("--feet-count", String(side.feet.length));
      row.append(createElement("strong", "jigsaw-side-label", side.sideName));
      for (let position = 0; position < side.feet.length; position += 1) {
        const slotIndex = side.start + position;
        const pieceId = puzzle.slots[slotIndex];
        const slot = createElement("div", "jigsaw-slot");
        slot.dataset.slotIndex = String(slotIndex);
        slot.setAttribute("aria-label", side.sideName + "، التفعيلة " + (position + 1));
        if (pieceId) slot.append(makePiece(puzzle.pieces[pieceId], mode, puzzle.selectedId === pieceId, puzzle.solved));
        track.append(slot);
      }
      row.append(track);
      board.append(row);
    }
    card.append(board);

    const trayHeading = createElement("div", "jigsaw-tray-heading");
    trayHeading.append(
      createElement("strong", "jigsaw-tray-title", "قطع الاستبدال"),
      createElement("small", "jigsaw-tray-hint", "استخدمها لإزالة القطع غير الموافقة")
    );
    card.append(trayHeading);

    const tray = createElement("div", "jigsaw-piece-tray");
    tray.setAttribute("aria-label", "قطع التفعيلات المتاحة");
    if (!puzzle.tray.length) tray.append(createElement("span", "jigsaw-tray-empty", "لم تبق قطع خارج اللوحة."));
    else for (const pieceId of puzzle.tray) {
      tray.append(makePiece(puzzle.pieces[pieceId], mode, puzzle.selectedId === pieceId, puzzle.solved));
    }
    card.append(tray);

    const footer = createElement("footer", "jigsaw-card-footer");
    const note = createElement("p", "jigsaw-card-feedback", state.feedback);
    note.dataset.tone = state.tone;
    note.setAttribute("aria-live", "polite");
    const actions = createElement("div", "jigsaw-card-actions");
    const reset = createElement("button", "jigsaw-card-reset", "إعادة الخلط");
    const check = createElement("button", "jigsaw-card-check", "تحقق من الحل");
    reset.type = "button"; check.type = "button";
    reset.dataset.action = "reset-puzzle"; check.dataset.action = "check-puzzle";
    reset.dataset.levelKey = level.key; check.dataset.levelKey = level.key;
    reset.disabled = false; check.disabled = puzzle.solved;
    actions.append(reset, check);
    footer.append(note, actions);
    card.append(footer);
    return card;
  }

  function renderOne(key) {
    const level = levels.find(item => item.key === key);
    if (!level) return;
    const active = document.activeElement;
    const activeCard = active?.closest?.(".jigsaw-card");
    const focusedPieceId = activeCard?.dataset.levelKey === key
      ? active?.closest?.("[data-piece-id]")?.dataset.pieceId
      : null;
    const focusedAction = activeCard?.dataset.levelKey === key ? active?.dataset?.action : null;
    const oldCard = nodes["jigsaw-levels"].querySelector('[data-level-key="' + key + '"]');
    const newCard = renderCard(level);
    if (oldCard) oldCard.replaceWith(newCard);
    else nodes["jigsaw-levels"].append(newCard);

    let focusTarget = null;
    if (focusedPieceId) {
      focusTarget = [...newCard.querySelectorAll("[data-piece-id]")]
        .find(node => node.dataset.pieceId === focusedPieceId) || null;
    }
    if (!focusTarget && focusedAction) {
      focusTarget = [...newCard.querySelectorAll("[data-action]")]
        .find(node => node.dataset.action === focusedAction) || null;
    }
    if (focusTarget && !focusTarget.disabled) focusTarget.focus({ preventScroll: true });
    else if (activeCard?.dataset.levelKey === key) newCard.querySelector(".jigsaw-card-toggle")?.focus({ preventScroll: true });
    updateStats();
  }

  function renderAll() {
    nodes["jigsaw-levels"].replaceChildren(...levels.map(renderCard));
    updateStats();
  }

  function placeSelected(level, slotIndex) {
    const puzzle = states.get(level.key).puzzle;
    const selectedId = puzzle.selectedId;
    if (!selectedId || puzzle.solved) return false;
    const sourceSlot = puzzle.slots.indexOf(selectedId);
    const destinationId = puzzle.slots[slotIndex];
    if (sourceSlot === slotIndex) {
      puzzle.selectedId = null;
      return true;
    }
    if (sourceSlot >= 0) {
      puzzle.slots[sourceSlot] = destinationId;
      puzzle.slots[slotIndex] = selectedId;
    } else {
      const trayIndex = puzzle.tray.indexOf(selectedId);
      if (trayIndex < 0) return false;
      puzzle.tray.splice(trayIndex, 1);
      if (destinationId) puzzle.tray.push(destinationId);
      puzzle.slots[slotIndex] = selectedId;
    }
    puzzle.selectedId = null;
    setFeedback(level.key, "انتقلت القطعة. راجع ترتيب الشطرين قبل التحقق.");
    return true;
  }

  function verify(level) {
    const state = states.get(level.key);
    const puzzle = state.puzzle;
    const sadrFeet = level.sadrFeet || level.feet;
    const ajuzFeet = level.ajuzFeet || level.feet;
    const expected = [...sadrFeet, ...ajuzFeet];
    const wrongIndex = puzzle.slots.findIndex((id, index) =>
      !id || puzzle.pieces[id]?.variantKey !== getFootVariantKey(expected[index])
    );
    if (wrongIndex >= 0) {
      puzzle.attempts += 1;
      const inSadr = wrongIndex < sadrFeet.length;
      const position = inSadr ? wrongIndex + 1 : wrongIndex - sadrFeet.length + 1;
      setFeedback(level.key, "راجع التفعيلة رقم " + position
        + " في " + (inSadr ? "الصدر" : "العجز") + "؛ لا توافق موضعها.", "warning");
      renderOne(level.key);
      return;
    }
    if (puzzle.solved) return;
    puzzle.solved = true;
    const repeated = progress.completed.includes(level.key);
    const earned = repeated ? 0 : 100 + (puzzle.attempts === 0 ? 25 : 0);
    if (!repeated) {
      progress.completed.push(level.key);
      progress.score = Math.min(2000, progress.score + earned);
    }
    const saved = repeated || saveProgress(progress);
    setFeedback(level.key, repeated
      ? "حل صحيح. أُنجز هذا البحر سابقًا، فلا تتكرر نقاطه."
      : saved ? "أحسنت. أُنجز بحر " + level.name + "؛ حصلت على " + earned + " نقطة."
      : "الحل صحيح، لكن تعذر حفظ النقاط على هذا الجهاز.", saved ? "success" : "warning");
    renderOne(level.key);
  }

  nodes["jigsaw-levels"].addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const card = target.closest(".jigsaw-card");
    const key = card?.dataset.levelKey;
    const level = levels.find(item => item.key === key);
    if (!level) return;
    const puzzle = states.get(key).puzzle;
    const action = target.closest("[data-action]");

    if (action?.dataset.action === "toggle-mode") {
      progress.modes[key] = (progress.modes[key] || "feet") === "feet" ? "binary" : "feet";
      saveProgress(progress);
      renderOne(key);
      return;
    }
    if (action?.dataset.action === "reset-puzzle") {
      states.set(key, { puzzle: createJigsawPuzzle(level), feedback: "أُعيد خلط القطع. أعد ترتيب الصدر والعجز.", tone: "neutral" });
      renderOne(key);
      return;
    }
    if (action?.dataset.action === "check-puzzle") {
      verify(level);
      return;
    }

    // Physical pointer input is handled by drag-and-drop. Keep click placement
    // only for keyboard activation (detail === 0) as an accessible fallback.
    if (event.detail !== 0) return;
    const slot = target.closest("[data-slot-index]");
    const piece = target.closest("[data-piece-id]");
    if (piece && slot) {
      if (puzzle.selectedId) placeSelected(level, Number(slot.dataset.slotIndex));
      else {
        puzzle.selectedId = piece.dataset.pieceId;
        setFeedback(key, "اختر موضعًا آخر لنقل القطعة، أو قطعة استبدال لإصلاح اللوحة.");
      }
      renderOne(key);
      return;
    }
    if (piece) {
      puzzle.selectedId = puzzle.selectedId === piece.dataset.pieceId ? null : piece.dataset.pieceId;
      setFeedback(key, puzzle.selectedId ? "اختر موضع التفعيلة التي تريد استبدالها." : "أُلغيت إشارة القطعة.");
      renderOne(key);
      return;
    }
    if (slot && puzzle.selectedId) {
      placeSelected(level, Number(slot.dataset.slotIndex));
      renderOne(key);
    }
  });

  let activePointerDrag = null;
  let dragGhost = null;
  let dropHover = null;

  function clearPointerDrag() {
    if (dragGhost) dragGhost.remove();
    if (dropHover) dropHover.classList.remove("is-drop-target");
    dragGhost = null;
    dropHover = null;
    activePointerDrag = null;
  }

  nodes["jigsaw-levels"].addEventListener("pointerdown", event => {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest("[data-action]")) return;
    const piece = target.closest("[data-piece-id]");
    const slot = target.closest("[data-slot-index]");
    const card = (piece || slot)?.closest(".jigsaw-card");
    if (!card) return;
    const key = card.dataset.levelKey;
    const state = states.get(key);
    const level = levels.find(item => item.key === key);
    if (!state || !level || state.puzzle.solved) return;

    // A tap on an empty slot places the already selected piece immediately.
    if (!piece) {
      if (slot && state.puzzle.selectedId) {
        event.preventDefault();
        placeSelected(level, Number(slot.dataset.slotIndex));
        renderOne(key);
      }
      return;
    }
    if (piece.disabled) return;

    event.preventDefault();
    activePointerDrag = {
      pointerId: event.pointerId, levelKey: key, pieceId: piece.dataset.pieceId,
      startX: event.clientX, startY: event.clientY, moved: false
    };
    piece.classList.add("is-dragging");
    dragGhost = piece.cloneNode(true);
    dragGhost.classList.add("jigsaw-drag-ghost");
    dragGhost.removeAttribute("data-piece-id");
    dragGhost.removeAttribute("aria-pressed");
    dragGhost.setAttribute("aria-hidden", "true");
    dragGhost.disabled = true;
    dragGhost.draggable = false;
    dragGhost.style.width = Math.max(68, piece.getBoundingClientRect().width) + "px";
    dragGhost.style.left = event.clientX + "px";
    dragGhost.style.top = event.clientY + "px";
    document.body.append(dragGhost);
    try { nodes["jigsaw-levels"].setPointerCapture(event.pointerId); } catch {}
  });

  nodes["jigsaw-levels"].addEventListener("pointermove", event => {
    if (!activePointerDrag || event.pointerId !== activePointerDrag.pointerId) return;
    if (!activePointerDrag.moved) {
      const dx = event.clientX - activePointerDrag.startX;
      const dy = event.clientY - activePointerDrag.startY;
      if (Math.hypot(dx, dy) < 8) return;
      activePointerDrag.moved = true;
    }
    event.preventDefault();
    if (dragGhost) {
      dragGhost.style.left = event.clientX + "px";
      dragGhost.style.top = event.clientY + "px";
    }
    const underPointer = document.elementFromPoint(event.clientX, event.clientY);
    const slot = underPointer instanceof Element ? underPointer.closest("[data-slot-index]") : null;
    const card = slot?.closest(".jigsaw-card");
    const validSlot = card?.dataset.levelKey === activePointerDrag.levelKey ? slot : null;
    if (dropHover !== validSlot) {
      if (dropHover) dropHover.classList.remove("is-drop-target");
      dropHover = validSlot;
      if (dropHover) dropHover.classList.add("is-drop-target");
    }
  });

  function finishPointerDrag(event, shouldDrop) {
    if (!activePointerDrag || event.pointerId !== activePointerDrag.pointerId) return;
    const drag = activePointerDrag;
    const underPointer = shouldDrop ? document.elementFromPoint(event.clientX, event.clientY) : null;
    const slot = underPointer instanceof Element ? underPointer.closest("[data-slot-index]") : null;
    const card = slot?.closest(".jigsaw-card");
    const validSlot = card?.dataset.levelKey === drag.levelKey ? slot : null;
    const state = states.get(drag.levelKey);
    const level = levels.find(item => item.key === drag.levelKey);
    const piece = nodes["jigsaw-levels"].querySelector('[data-piece-id="' + drag.pieceId + '"]');
    piece?.classList.remove("is-dragging");
    clearPointerDrag();
    if (!state || !level || state.puzzle.solved) return;

    // A short tap selects a piece. Tapping an occupied slot with a selection swaps it.
    if (!drag.moved) {
      if (!shouldDrop) return;
      const tappedSlot = piece?.closest("[data-slot-index]");
      if (tappedSlot && state.puzzle.selectedId && state.puzzle.selectedId !== drag.pieceId) {
        placeSelected(level, Number(tappedSlot.dataset.slotIndex));
      } else {
        state.puzzle.selectedId = state.puzzle.selectedId === drag.pieceId ? null : drag.pieceId;
        setFeedback(level.key, state.puzzle.selectedId
          ? "تم اختيار القطعة. انقر الخانة التي تريد ملأها."
          : "أُلغيت إشارة القطعة.");
      }
      renderOne(level.key);
      return;
    }

    if (!shouldDrop || !validSlot) return;
    state.puzzle.selectedId = drag.pieceId;
    placeSelected(level, Number(validSlot.dataset.slotIndex));
    renderOne(level.key);
  }

  nodes["jigsaw-levels"].addEventListener("pointerup", event => finishPointerDrag(event, true));
  nodes["jigsaw-levels"].addEventListener("pointercancel", event => finishPointerDrag(event, false));
  nodes["jigsaw-levels"].addEventListener("lostpointercapture", event => {
    if (activePointerDrag && event.pointerId === activePointerDrag.pointerId) {
      const piece = nodes["jigsaw-levels"].querySelector('[data-piece-id="' + activePointerDrag.pieceId + '"]');
      piece?.classList.remove("is-dragging");
      clearPointerDrag();
    }
  });

  nodes["jigsaw-levels"].addEventListener("dragstart", event => {
    const piece = event.target instanceof Element ? event.target.closest("[data-piece-id]") : null;
    const card = piece?.closest(".jigsaw-card");
    if (!piece || !card || !event.dataTransfer) return;
    const state = states.get(card.dataset.levelKey);
    if (!state || state.puzzle.solved) return;
    state.puzzle.selectedId = piece.dataset.pieceId;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", card.dataset.levelKey + "::" + piece.dataset.pieceId);
  });
  nodes["jigsaw-levels"].addEventListener("dragover", event => {
    if (event.target instanceof Element && event.target.closest("[data-slot-index]")) event.preventDefault();
  });
  nodes["jigsaw-levels"].addEventListener("drop", event => {
    const slot = event.target instanceof Element ? event.target.closest("[data-slot-index]") : null;
    const card = slot?.closest(".jigsaw-card");
    if (!slot || !card) return;
    const level = levels.find(item => item.key === card.dataset.levelKey);
    const state = level ? states.get(level.key) : null;
    if (!level || !state || state.puzzle.solved) return;
    event.preventDefault();
    const payload = event.dataTransfer?.getData("text/plain") || "";
    const separator = payload.indexOf("::");
    if (separator < 0 || payload.slice(0, separator) !== level.key) return;
    const draggedId = payload.slice(separator + 2);
    if (draggedId && state.puzzle.pieces[draggedId]) state.puzzle.selectedId = draggedId;
    placeSelected(level, Number(slot.dataset.slotIndex));
    renderOne(level.key);
  });

  const levelsToggle = nodes["jigsaw-toggle-levels"];
  nodes["jigsaw-levels"].hidden = true;
  levelsToggle.setAttribute("aria-expanded", "false");
  levelsToggle.textContent = "استعراض البحور الستة عشر";
  levelsToggle.addEventListener("click", () => {
    const expanded = nodes["jigsaw-levels"].hidden;
    nodes["jigsaw-levels"].hidden = !expanded;
    levelsToggle.setAttribute("aria-expanded", expanded ? "true" : "false");
    levelsToggle.textContent = expanded
      ? "إخفاء مستويات البحور"
      : "استعراض البحور الستة عشر";
    if (expanded) renderAll();
  });
  updateStats();
  return true;
}

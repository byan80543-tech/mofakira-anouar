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
    return Object.freeze({
      key, level: index + 1, name: meter.name,
      form: meter.form || "الصورة الأساسية", tier: LEVEL_TIERS[index],
      feet: Object.freeze(feet), pieceCount: feet.length * 2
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
  if (!level?.feet?.length) throw new Error("لا يمكن إنشاء أحجية دون تفعيلات.");
  const expected = [...level.feet, ...level.feet];
  const correct = expected.map((foot, index) => ({
    id: level.key + "-piece-" + index,
    footKey: foot.footKey, name: foot.name, pattern: foot.pattern,
    originalIndex: index, isDistractor: false
  }));
  const used = new Set(level.feet.map(foot => foot.footKey));
  const options = shuffle(Object.entries(footCatalog).filter(([key, foot]) =>
    !used.has(key) && foot?.name && /^[01]+$/u.test(foot.pattern || "")
  ), random);
  if (options.length < 2) throw new Error("يلزم تفعيلتان مشتتتان على الأقل لبناء الأحجية.");
  const distractors = options.slice(0, 2).map(([footKey, foot], index) => ({
    id: level.key + "-distractor-" + index,
    footKey, name: foot.name, pattern: foot.pattern,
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
    "jigsaw-progress-fill", "jigsaw-progress-text", "jigsaw-rank-note"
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
      + (piece.isDistractor ? "، قطعة مشتتة" : "") + "؛ اخترها ثم اختر موضعها.");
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
    for (const [sideIndex, sideName] of [[0, "الصدر"], [1, "العجز"]]) {
      const row = createElement("div", "jigsaw-board-row");
      const track = createElement("div", "jigsaw-board-track");
      track.style.setProperty("--feet-count", String(level.feet.length));
      row.append(createElement("strong", "jigsaw-side-label", sideName));
      for (let position = 0; position < level.feet.length; position += 1) {
        const slotIndex = sideIndex * level.feet.length + position;
        const pieceId = puzzle.slots[slotIndex];
        const slot = createElement("div", "jigsaw-slot");
        slot.dataset.slotIndex = String(slotIndex);
        slot.setAttribute("aria-label", sideName + "، التفعيلة " + (position + 1));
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
    const expected = [...level.feet, ...level.feet];
    const wrongIndex = puzzle.slots.findIndex((id, index) =>
      !id || puzzle.pieces[id]?.footKey !== expected[index]?.footKey
    );
    if (wrongIndex >= 0) {
      puzzle.attempts += 1;
      setFeedback(level.key, "راجع التفعيلة رقم " + (wrongIndex % level.feet.length + 1)
        + " في " + (wrongIndex < level.feet.length ? "الصدر" : "العجز") + "؛ لا توافق موضعها.", "warning");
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

  renderAll();
  return true;
}

import test from "node:test";
import assert from "node:assert/strict";

import {
  ORIGINAL_PROSODY_METER_KEYS,
  PROSODY_METER_CHANGE_CHALLENGES,
  deriveMeterChangeEditScript,
  createMeterChangeEditScriptFromIndexedChanges,
  applyMeterChangeEditScript,
  getProsodyMeterChangeForms,
  getRoleEndingOptions,
  getProsodyMeterChangeChallengesForForm,
  createProsodyMeterChangeRound,
  mountProsodyMeterChanges,
  unmountProsodyMeterChanges
} from "./anwar-prosody-meter-changes.js";
import {
  METER_CATALOG,
  FOOT_CATALOG,
  getMeterFootTrainingVariants
} from "./anwar-prosody-scanner.js";

test("the change game exposes all sixteen original meters", () => {
  assert.equal(ORIGINAL_PROSODY_METER_KEYS.length, 16);
  assert.equal(new Set(ORIGINAL_PROSODY_METER_KEYS).size, 16);
  for (const meterKey of ORIGINAL_PROSODY_METER_KEYS) {
    assert.ok(METER_CATALOG.some(form => form.key === meterKey), `missing base form: ${meterKey}`);
    assert.ok(getProsodyMeterChangeForms(meterKey).some(form => form.key === meterKey),
      `missing selectable original form: ${meterKey}`);
  }
});

test("the licensed challenge bank contains usable exercises", () => {
  assert.ok(PROSODY_METER_CHANGE_CHALLENGES.length > 0);
});

test("every game challenge is licensed by the exact scanner meter/form/foot/location tuple", () => {
  const ids = new Set();
  for (const challenge of PROSODY_METER_CHANGE_CHALLENGES) {
    assert.ok(!ids.has(challenge.id), `duplicate challenge: ${challenge.id}`);
    ids.add(challenge.id);

    const form = METER_CATALOG.find(item => item.key === challenge.formKey);
    assert.ok(form, `missing catalog form: ${challenge.formKey}`);
    assert.equal(form.feet[challenge.footPosition - 1], challenge.footKey);
    assert.deepEqual(challenge.meterFeet.map(item => item.footKey), form.feet);
    assert.deepEqual(challenge.meterFeet.map(item => item.basePattern),
      form.feet.map(key => FOOT_CATALOG[key].pattern));
    assert.equal(FOOT_CATALOG[challenge.footKey].pattern, challenge.basePattern);
    assert.equal(challenge.role, challenge.contexts[0]);
    const targetFoot = challenge.meterFeet[challenge.footPosition - 1];
    assert.equal(targetFoot.footName, challenge.actualName || targetFoot.sourceFootName);
    assert.equal(targetFoot.pattern, challenge.targetPattern);
    assert.equal(targetFoot.sourceFootName,
      FOOT_CATALOG[challenge.footKey].vocalized || FOOT_CATALOG[challenge.footKey].name);
    assert.ok(["hashw", "arud", "darb"].includes(challenge.location));
    assert.ok(challenge.sourceIds.length > 0);
    assert.ok(challenge.evidenceIds.length > 0);
    assert.ok(challenge.sourceTitles.length > 0);
    assert.notEqual(challenge.reviewStatus, "provisional-pending-seven-book-verification");

    const roles = challenge.contexts;
    assert.ok(roles.length > 0);
    for (const role of roles) {
      const variants = getMeterFootTrainingVariants({
        meterKey: challenge.formKey,
        footKey: challenge.footKey,
        position: challenge.footPosition - 1,
        count: challenge.footCount,
        role
      });
      assert.ok(variants.some(variant =>
        variant.rule === challenge.rule
        && variant.pattern === challenge.targetPattern
        && variant.location === challenge.location
        && variant.license.evidenceIds.some(id => challenge.evidenceIds.includes(id))
      ), `challenge bypasses scanner licensing: ${challenge.id}`);
    }
  }
});

test("every challenge's edit plan reconstructs the scanner's exact licensed pattern", () => {
  for (const challenge of PROSODY_METER_CHANGE_CHALLENGES) {
    const operations = challenge.operations;
    assert.ok(operations.length > 0);
    assert.equal(applyMeterChangeEditScript(challenge.basePattern, operations), challenge.targetPattern);
    assert.equal(
      applyMeterChangeEditScript(
        challenge.basePattern, operations,
        operations.filter(operation => operation.type !== "keep").map(operation => operation.value)
      ),
      challenge.targetPattern
    );
    assert.equal(operations.filter(operation => operation.type !== "keep").length,
      challenge.edits.length);
  }
});

test("edit scripts handle deletion, replacement, and insertion without changing retained symbols", () => {
  const cases = [
    ["10110", "0110"],
    ["10110", "11110"],
    ["00", "100"]
  ];
  for (const [source, target] of cases) {
    const operations = deriveMeterChangeEditScript(source, target);
    assert.equal(applyMeterChangeEditScript(source, operations), target);
  }
  assert.deepEqual(deriveMeterChangeEditScript("invalid", "1010"), []);
  assert.deepEqual(deriveMeterChangeEditScript("1010", "1010"), []);
  // The generic aligner must reject multiple equally short placements.
  assert.deepEqual(deriveMeterChangeEditScript("1110110", "110110"), []);
  const exact = createMeterChangeEditScriptFromIndexedChanges("1110110", [
    { type: "delete", index: 1 }
  ]);
  assert.equal(applyMeterChangeEditScript("1110110", exact), "110110");
  assert.deepEqual(exact.filter(operation => operation.type !== "keep").map(operation => operation.sourceIndex), [1]);
});

test("the selected-form preview resolves Basit final feet separately for صدر and عجز", () => {
  const basit = METER_CATALOG.find(item => item.key === "basit");
  assert.ok(basit);

  const arud = getRoleEndingOptions(basit, "arud");
  assert.deepEqual(arud.map(item => item.name), ["فَعِلُنْ"]);
  assert.equal(arud[0].pattern, "1110");
  assert.equal(arud[0].rule, "الخبن");

  const darb = getRoleEndingOptions(basit, "darb");
  assert.deepEqual(
    darb.map(item => item.name).sort(),
    ["فَعْلُنْ", "فَعِلُنْ"].sort()
  );
  assert.deepEqual(
    darb.map(item => item.pattern).sort(),
    ["1010", "1110"].sort()
  );
  assert.ok(darb.every(item => item.rule === "الخبن" || item.rule === "القطع"));
});

test("Basit displays the role-specific licensed final feet instead of the bare catalog foot", () => {
  const sadrHashw = PROSODY_METER_CHANGE_CHALLENGES.find(item =>
    item.formKey === "basit" && item.role === "arud" && item.location === "hashw"
  );
  assert.ok(sadrHashw, "the game should expose a sourced Basit صدر exercise");
  const sadrEnding = sadrHashw.meterFeet.at(-1);
  assert.equal(sadrEnding.footName, "فَعِلُنْ");
  assert.equal(sadrEnding.pattern, "1110");
  assert.equal(sadrEnding.sourceFootName,
    FOOT_CATALOG.failun.vocalized || FOOT_CATALOG.failun.name);

  const ajuzHashw = PROSODY_METER_CHANGE_CHALLENGES.find(item =>
    item.formKey === "basit" && item.role === "darb" && item.location === "hashw"
  );
  assert.ok(ajuzHashw, "the game should expose a sourced Basit عجز exercise");
  const darbEndings = ajuzHashw.meterFeet.at(-1);
  assert.equal(darbEndings.footName, "صور الضرب");
  assert.deepEqual(
    darbEndings.endingOptions.map(item => item.name).sort(),
    ["فَعْلُنْ", "فَعِلُنْ"].sort()
  );
  assert.deepEqual(
    darbEndings.endingOptions.map(item => item.pattern).sort(),
    ["1010", "1110"].sort()
  );

  // The maqtu ending is still shown in the role-specific cadence options above.
  // Its transformation has an ambiguous edit alignment, so the game correctly
  // does not invent letter-level edit slots for it.
});

test("round generation stays inside the selected meter form and is capped at six", () => {
  const challenge = PROSODY_METER_CHANGE_CHALLENGES[0];
  if (!challenge) return;
  const round = createProsodyMeterChangeRound(challenge.meterKey, challenge.formKey, () => 0);
  assert.ok(round.length > 0);
  assert.ok(round.length <= 6);
  assert.ok(round.every(item =>
    item.meterKey === challenge.meterKey && item.formKey === challenge.formKey
  ));
});

test("an empty rule ledger is reported as missing coverage, not a poetic prohibition", () => {
  const hazaj = getProsodyMeterChangeForms("hazaj");
  assert.ok(hazaj.some(form => form.key === "hazaj"));
  // The game may have no eligible exercise for a form; absence is not a denial.
  const formChallenges = getProsodyMeterChangeChallengesForForm("hazaj", "hazaj");
  assert.ok(Array.isArray(formChallenges));
});


class FakeProsodyElement {
  constructor(tagName) {
    this.tagName = String(tagName).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.dataset = {};
    this.attributes = {};
    this.listeners = new Map();
    this.className = "";
    this.type = "";
    this.disabled = false;
    this.style = {};
    this._text = "";
    this.classList = {
      toggle: (name, force) => {
        const names = new Set(this.className.split(/\\s+/u).filter(Boolean));
        const shouldAdd = force === undefined ? !names.has(name) : Boolean(force);
        if (shouldAdd) names.add(name);
        else names.delete(name);
        this.className = [...names].join(" ");
      }
    };
  }

  set textContent(value) {
    this._text = String(value ?? "");
    for (const child of this.children) child.parentNode = null;
    this.children = [];
  }

  get textContent() {
    return this._text + this.children.map(child => child.textContent).join("");
  }

  append(...nodes) {
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue;
      node.parentNode = this;
      this.children.push(node);
    }
  }

  replaceChildren(...nodes) {
    for (const child of this.children) child.parentNode = null;
    this.children = [];
    this._text = "";
    this.append(...nodes);
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  addEventListener(type, listener) {
    const list = this.listeners.get(type) || [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  dispatchEvent(event) {
    for (const listener of this.listeners.get(event.type) || []) listener(event);
    return true;
  }

  closest(selector) {
    if (selector === "button" && this.tagName === "BUTTON") return this;
    return this.parentNode?.closest(selector) || null;
  }

  contains(target) {
    return this === target || this.children.some(child => child.contains(target));
  }

  querySelectorAll(selector) {
    const matches = [];
    const visit = node => {
      for (const child of node.children) {
        if (selector === "button" && child.tagName === "BUTTON") matches.push(child);
        visit(child);
      }
    };
    visit(this);
    return matches;
  }
}

test("clicking every meter activates its tile and reveals the registered form list", () => {
  const previousDocument = globalThis.document;
  const fakeHead = new FakeProsodyElement("head");
  globalThis.document = {
    head: fakeHead,
    getElementById: () => null,
    createElement: tagName => new FakeProsodyElement(tagName)
  };

  const root = new FakeProsodyElement("section");
  try {
    assert.equal(mountProsodyMeterChanges(root), true);
    const click = root.listeners.get("click")?.[0];
    assert.equal(typeof click, "function", "the mounted game must register its click handler");

    for (const meterKey of ORIGINAL_PROSODY_METER_KEYS) {
      const meterButton = root.querySelectorAll("button")
        .find(item => item.dataset.meterKey === meterKey);
      assert.ok(meterButton, `missing selectable button for ${meterKey}`);

      assert.doesNotThrow(() => click({ target: meterButton }),
        `clicking ${meterKey} must not throw`);

      const selectedButton = root.querySelectorAll("button")
        .find(item => item.dataset.meterKey === meterKey);
      assert.ok(selectedButton?.className.includes("is-active"),
        `clicking ${meterKey} must activate its tile`);
      assert.ok(root.textContent.includes("اختر صورة البحر"),
        `clicking ${meterKey} must reveal its meter forms`);
    }
  } finally {
    unmountProsodyMeterChanges(root);
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

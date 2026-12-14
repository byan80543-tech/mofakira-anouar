import assert from "node:assert/strict";
import test from "node:test";
import {
  PROSODY_NETWORKS,
  createProsodyNetworkQuestion,
  getProsodyLearningPath,
  getProsodyNetwork,
  getProsodyNetworkRelations
} from "./anwar-prosody-network-model.js";
import { FOOT_CATALOG } from "./anwar-prosody-scanner.js";

const footName = key => FOOT_CATALOG[key].vocalized || FOOT_CATALOG[key].name;
const symbolGroupFor = footKey => PROSODY_NETWORKS.symbols.items.find(item =>
  item.pattern === FOOT_CATALOG[footKey].pattern
);
const sequenceRandom = values => {
  const queue = [...values];
  return () => queue.length ? queue.shift() : 0.37;
};

test("الشبكات تستند إلى الأصول العروضية الحالية دون نسخ قوائم بديلة", () => {
  assert.equal(PROSODY_NETWORKS.meters.items.length, 16);
  assert.equal(PROSODY_NETWORKS.feet.items.length, 10);
  assert.equal(PROSODY_NETWORKS.components.items.length, 6);
  assert.ok(PROSODY_NETWORKS.meters.items.every(item =>
    item.footKeys.length > 0 && item.footKeys.length === item.feet.length
  ));
  for (const meter of PROSODY_NETWORKS.meters.items) {
    assert.ok(meter.forms.length > 0, "كل بحر يعرض الصورة الأساس: " + meter.id);
    for (const form of meter.forms) {
      assert.ok(form.feet.length > 0, "كل صورة لها تفعيلات: " + form.id);
      assert.ok(form.feet.every(name => typeof name === "string" && name.length > 0));
    }
  }
});

test("شبكة الرموز تجمع التفعيلات ذات النمط الواحد ولا تكرر النمط", () => {
  const patterns = PROSODY_NETWORKS.symbols.items.map(item => item.pattern);
  assert.equal(new Set(patterns).size, patterns.length);
  assert.ok(PROSODY_NETWORKS.symbols.items.some(item => item.footKeys.length > 1));
  for (const item of PROSODY_NETWORKS.symbols.items) {
    assert.equal(item.names.length, item.footKeys.length);
    assert.match(item.pattern, /^[01]+$/u);
  }
});

test("كل مربع في الشبكات الأربع ينتج إجابة وحيدة ومطابقة لمعرفه", () => {
  for (const network of Object.values(PROSODY_NETWORKS)) {
    for (const item of network.items) {
      const question = createProsodyNetworkQuestion(network.id, item.id, () => 0.37);
      const choiceIds = question.choices.map(choice => choice.id);
      assert.equal(question.networkId, network.id);
      assert.equal(choiceIds.filter(id => id === question.correctId).length, 1);
      assert.equal(new Set(choiceIds).size, choiceIds.length);
      assert.ok(question.choices.length >= 2);
      assert.ok(question.explanation.length > 0);
      assert.ok(question.choices.some(choice => choice.id === question.correctId));
    }
  }
});

test("كل موضع من كل بحر ينتج سؤالًا مطابقًا لرمز التفعيلة المسجل فيه", () => {
  for (const meter of PROSODY_NETWORKS.meters.items) {
    for (let position = 0; position < meter.footKeys.length; position += 1) {
      const question = createProsodyNetworkQuestion(
        "meters",
        meter.id,
        sequenceRandom([0, (position + 0.25) / meter.footKeys.length])
      );
      const expectedFootKey = meter.footKeys[position];
      const expectedGroup = symbolGroupFor(expectedFootKey);
      assert.equal(question.kind, "meter-hole");
      assert.equal(question.targetFootKey, expectedFootKey);
      assert.equal(question.targetPosition, position);
      assert.equal(question.correctId, expectedGroup.id);
      assert.ok(question.explanation.includes(footName(expectedFootKey)));
      assert.equal(question.stimulus.sequence.filter(item => item.missing).length, 1);
      assert.equal(question.stimulus.sequence.length, meter.footKeys.length);
      assert.equal(question.choices.filter(item => item.id === question.correctId).length, 1);
      assert.equal(
        question.choices.filter(item => item.pattern === expectedGroup.pattern).length,
        1,
        "لا يظهر نمط مكافئ كخيار ثانٍ: " + meter.id + " / " + position
      );
    }
  }
});

test("كل تفعيلة تربط سؤالها بمجموعة الرمز الصحيحة حتى عند تشارك الأسماء", () => {
  for (const foot of PROSODY_NETWORKS.feet.items) {
    const question = createProsodyNetworkQuestion("feet", foot.id, () => 0.42);
    const group = symbolGroupFor(foot.id);
    assert.equal(question.correctId, group.id);
    assert.ok(question.explanation.includes(foot.name));
    assert.equal(question.choices.filter(item => item.pattern === group.pattern).length, 1);
  }
});

test("تحديات الرموز والبنى تميّز الأنماط ولا تسمح بتكرار خيار صحيح", () => {
  for (const item of PROSODY_NETWORKS.symbols.items) {
    const question = createProsodyNetworkQuestion("symbols", item.id, () => 0.19);
    assert.equal(question.correctId, item.id);
    assert.equal(question.choices.filter(choice => choice.id === item.id).length, 1);
  }
  for (const item of PROSODY_NETWORKS.components.items) {
    const question = createProsodyNetworkQuestion("components", item.id, () => 0.19);
    assert.equal(question.correctId, item.id);
    assert.equal(question.choices.filter(choice => choice.id === item.id).length, 1);
  }
});

test("المعرّفات غير المعروفة أو التي تصطدم بأسماء خصائص الكائن لا تتحول إلى شبكة", () => {
  assert.equal(getProsodyNetwork("unknown"), null);
  assert.equal(getProsodyNetwork("constructor"), null);
  assert.equal(getProsodyNetwork("toString"), null);
  assert.equal(getProsodyNetwork("__proto__"), null);
  assert.throws(() => createProsodyNetworkQuestion("unknown"));
  assert.throws(() => createProsodyNetworkQuestion("meters", "unknown-meter"));
  assert.throws(() => createProsodyNetworkQuestion("meters", ""));
});

test("مولّد العشوائية غير الصالح يرفض بدل إنتاج سؤال غير حتمي", () => {
  assert.throws(() => createProsodyNetworkQuestion("meters", "basit", () => NaN), RangeError);
  assert.throws(() => createProsodyNetworkQuestion("meters", "basit", () => 1), RangeError);
  assert.throws(() => createProsodyNetworkQuestion("meters", "basit", () => -0.1), RangeError);
  assert.throws(() => createProsodyNetworkQuestion("meters", "basit", null), TypeError);
});


test("روابط البحر تحفظ التفعيلات ومواضعها من التسلسل الأصلي", () => {
  for (const meter of PROSODY_NETWORKS.meters.items) {
    const result = getProsodyNetworkRelations("meters", meter.id);
    assert.ok(result);
    assert.equal(result.source.targetId, meter.id);
    const feet = result.groups.find(group => group.id === "meter-feet");
    assert.ok(feet);
    assert.deepEqual(feet.items.map(item => item.targetId), meter.footKeys);
    feet.items.forEach((item, position) => {
      assert.equal(item.networkId, "feet");
      assert.equal(item.detail, "الموضع " + (position + 1).toLocaleString("ar") + " في التسلسل الأساس.");
    });
    const symbols = result.groups.find(group => group.id === "meter-symbols");
    assert.ok(symbols);
    assert.equal(new Set(symbols.items.map(item => item.targetId)).size, symbols.items.length);
  }
});

test("روابط كل تفعيلة تشير إلى رمزها ووحدتها الختامية المصرح بها ومواضعها", () => {
  for (const foot of PROSODY_NETWORKS.feet.items) {
    const result = getProsodyNetworkRelations("feet", foot.id);
    assert.ok(result);
    const symbol = result.groups.find(group => group.id === "foot-symbol");
    assert.equal(symbol.items.length, 1);
    const symbolItem = PROSODY_NETWORKS.symbols.items.find(item => item.id === symbol.items[0].targetId);
    assert.equal(symbolItem.pattern, foot.pattern);

    const ending = result.groups.find(group => group.id === "foot-ending-unit");
    assert.ok(ending, "يجب وجود وحدة ختامية صريحة للتفعيلة " + foot.id);
    const component = PROSODY_NETWORKS.components.items.find(item => item.id === ending.items[0].targetId);
    assert.equal(component.id, foot.endingUnitId);
    assert.equal(ending.items[0].networkId, "components");

    const expectedOccurrences = PROSODY_NETWORKS.meters.items.flatMap(meter =>
      meter.footKeys.flatMap((key, position) => key === foot.id ? [{meterId:meter.id,position}] : [])
    );
    const actualOccurrences = result.groups.find(group => group.id === "foot-meters");
    assert.deepEqual(
      (actualOccurrences?.items || []).map(item => ({
        meterId:item.targetId,
        detail:item.detail
      })),
      expectedOccurrences.map(({meterId,position}) => ({
        meterId,
        detail:"الموضع " + (position + 1).toLocaleString("ar") + " في تسلسل الصورة الأساس."
      }))
    );
  }
});

test("مجموعة الرمز تحفظ أسماء التفعيلات المستقلة ولا تدمجها", () => {
  for (const symbol of PROSODY_NETWORKS.symbols.items) {
    const result = getProsodyNetworkRelations("symbols", symbol.id);
    const feet = result.groups.find(group => group.id === "symbol-feet");
    assert.deepEqual(feet.items.map(item => item.targetId), symbol.footKeys);
    assert.equal(new Set(feet.items.map(item => item.targetId)).size, feet.items.length);
    assert.ok(feet.items.every(item => item.networkId === "feet"));
    for (const footRelation of feet.items) {
      const foot = PROSODY_NETWORKS.feet.items.find(item => item.id === footRelation.targetId);
      assert.equal(foot.pattern, symbol.pattern);
    }
  }
});

test("علاقة الوحدة البنائية بالتفعيلات مقيدة بحقل الوحدة الختامية فقط", () => {
  for (const component of PROSODY_NETWORKS.components.items) {
    const result = getProsodyNetworkRelations("components", component.id);
    const feetGroup = result.groups.find(group => group.id === "component-ending-feet");
    const expected = PROSODY_NETWORKS.feet.items.filter(foot => foot.endingUnitId === component.id);
    assert.deepEqual((feetGroup?.items || []).map(item => item.targetId), expected.map(item => item.id));
    for (const item of feetGroup?.items || []) {
      assert.equal(item.networkId, "feet");
      assert.match(item.detail, /حقل الوحدة الختامية/u);
    }
  }
});

test("المسار المتدرج يحفظ مراحل الروابط وترتيبها ويرفض العناصر المجهولة", () => {
  for (const network of Object.values(PROSODY_NETWORKS)) {
    for (const item of network.items) {
      const relations = getProsodyNetworkRelations(network.id, item.id);
      const path = getProsodyLearningPath(network.id, item.id);
      assert.ok(path);
      assert.deepEqual(path.start, relations.source);
      assert.deepEqual(
        path.stages.map(stage => ({title:stage.title,items:stage.items})),
        relations.groups.map(group => ({title:group.title,items:group.items}))
      );
      path.stages.forEach((stage, index) => assert.equal(stage.number, index + 1));
    }
  }
  assert.equal(getProsodyNetworkRelations("unknown", "x"), null);
  assert.equal(getProsodyNetworkRelations("constructor", "x"), null);
  assert.equal(getProsodyNetworkRelations("toString", "x"), null);
  assert.equal(getProsodyNetworkRelations("__proto__", "x"), null);
  assert.equal(getProsodyNetworkRelations("meters", "unknown"), null);
  assert.equal(getProsodyLearningPath("feet", "unknown"), null);
});

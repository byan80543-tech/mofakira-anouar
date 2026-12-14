import assert from "node:assert/strict";
import test from "node:test";
import {
  PROSODY_NETWORKS,
  createProsodyNetworkQuestion,
  getProsodyNetwork
} from "./anwar-prosody-network-model.js";

test("الشبكات تستند إلى الأصول العروضية الحالية دون نسخ قوائم بديلة", () => {
  assert.equal(PROSODY_NETWORKS.meters.items.length, 16);
  assert.equal(PROSODY_NETWORKS.feet.items.length, 10);
  assert.equal(PROSODY_NETWORKS.components.items.length, 6);
  assert.ok(PROSODY_NETWORKS.meters.items.every(item =>
    item.footKeys.length > 0 && item.footKeys.length === item.feet.length
  ));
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

test("كل مربع في الشبكات الأربع ينتج سؤالًا له جواب صريح وحيد", () => {
  for (const network of Object.values(PROSODY_NETWORKS)) {
    for (const item of network.items) {
      const question = createProsodyNetworkQuestion(network.id, item.id, () => 0.37);
      const choiceIds = question.choices.map(choice => choice.id);
      assert.equal(question.networkId, network.id);
      assert.equal(choiceIds.filter(id => id === question.correctId).length, 1);
      assert.equal(new Set(choiceIds).size, choiceIds.length);
      assert.ok(question.choices.length >= 2);
      assert.ok(question.explanation.length > 0);
    }
  }
});

test("تحدي البحر يضع خانة واحدة فقط ويحتفظ بتسلسل التفعيلات كما في الفهرس", () => {
  const basit = PROSODY_NETWORKS.meters.items.find(item => item.id === "basit");
  assert.ok(basit);
  const question = createProsodyNetworkQuestion("meters", "basit", () => 0.25);
  assert.equal(question.kind, "meter-hole");
  assert.equal(question.stimulus.sequence.filter(item => item.missing).length, 1);
  assert.equal(question.stimulus.sequence.length, basit.footKeys.length);
  assert.ok(question.choices.some(item => item.id === question.correctId));
});

test("المعرّفات غير المعروفة لا تتحول إلى سؤال افتراضي مضلل", () => {
  assert.equal(getProsodyNetwork("unknown"), null);
  assert.throws(() => createProsodyNetworkQuestion("unknown"));
  assert.throws(() => createProsodyNetworkQuestion("meters", "unknown-meter"));
});

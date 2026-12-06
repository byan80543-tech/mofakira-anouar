import test from "node:test";
import assert from "node:assert/strict";
import { PROSODY_LEARNING_BOOKS } from "./anwar-prosody-learning.js";
import {
  METER_RULE_LICENSES,
  PROSODY_RULE_SOURCES,
  PROSODY_WITNESSES,
  RULE_COVERAGE,
  getMeterRuleLicense,
  getMeterRuleLocation
} from "./anwar-meter-grammar.js";

test("meter-specific grammar has entries for all sixteen meters", () => {
  assert.equal(Object.keys(METER_RULE_LICENSES).length, 16);
});

test("zihaf is licensed only for the exact meter, foot, and location tuple", () => {
  assert.ok(getMeterRuleLicense("tawil", "hashw", "faulun", "القبض"));
  assert.equal(getMeterRuleLicense("tawil", "hashw", "faulun", "الخبن"), null);
  assert.ok(getMeterRuleLicense("tawil", "arud", "mafailun", "القبض"));
  assert.ok(getMeterRuleLicense("kamil", "arud", "mutafailun", "الإضمار"));
  assert.equal(getMeterRuleLicense("wafir", "hashw", "mafaalatun", "الخبن"), null);
});

test("the long-meter final license distinguishes arud qabd from darb deletion", () => {
  assert.ok(getMeterRuleLicense("tawil", "arud", "mafailun", "القبض"));
  assert.ok(getMeterRuleLicense("tawil", "darb", "mafailun", "الحذف"));
  assert.equal(getMeterRuleLicense("tawil", "arud", "mafailun", "الحذف"), null);
  assert.equal(getMeterRuleLicense("wafir", "darb", "mafaalatun", "الحذف"), null);
});

test("final positions are not called hashw and unknown end-role is not guessed", () => {
  assert.equal(getMeterRuleLocation(0, 3, "arud"), "hashw");
  assert.equal(getMeterRuleLocation(2, 3, "arud"), "arud");
  assert.equal(getMeterRuleLocation(2, 3, "unknown"), "ending-unknown");
});

test("rule source registry contains exactly the seven approved books", () => {
  assert.deepEqual(
    Object.keys(PROSODY_RULE_SOURCES).sort(),
    PROSODY_LEARNING_BOOKS.map(book => book.id).sort()
  );
  for (const book of PROSODY_LEARNING_BOOKS) {
    assert.equal(PROSODY_RULE_SOURCES[book.id].title, book.title);
    assert.equal(PROSODY_RULE_SOURCES[book.id].author, book.author);
  }
});

test("legacy rule table never claims book verification without page-level evidence", () => {
  for (const [meterKey, locations] of Object.entries(METER_RULE_LICENSES)) {
    for (const [location, feet] of Object.entries(locations)) {
      for (const [footKey, rules] of Object.entries(feet)) {
        for (const rule of rules) {
          const record = getMeterRuleLicense(meterKey, location, footKey, rule);
          assert.ok(record, meterKey + "/" + location + "/" + footKey + "/" + rule);
          assert.equal(record.status, "provisional-pending-seven-book-verification");
          assert.deepEqual(record.sourceIds, []);
        }
      }
    }
  }
});

test("witness records are explicitly attributed and linked to source pages", () => {
  assert.ok(PROSODY_WITNESSES.length >= 3);
  for (const witness of PROSODY_WITNESSES) {
    assert.ok(witness.poet && witness.meterKey && witness.sadr && witness.ajuz);
    assert.ok(/^https:\/\//u.test(witness.sourceUrl));
    assert.equal(witness.evidenceKind, "poem-attribution-and-text");
  }
});

test("coverage does not claim full coverage of every cadence and tradition", () => {
  assert.equal(RULE_COVERAGE.status, "provisional-pending-seven-book-verification");
  assert.match(RULE_COVERAGE.note, /لم تُستكمل بعد/u);
});

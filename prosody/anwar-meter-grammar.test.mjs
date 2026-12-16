import test from "node:test";
import assert from "node:assert/strict";
import { PROSODY_LEARNING_BOOKS } from "./anwar-prosody-learning.js";
import { PROSODY_STUDY_ENTRIES } from "./anwar-prosody-study-ledger.js";
import { METER_RUNTIME as KHAFIF_RUNTIME } from "./meters/khafif.js";
import {
  METER_RULE_LICENSES,
  METER_FORM_POLICIES,
  PROSODY_RULE_SOURCES,
  PROSODY_WITNESSES,
  RULE_COVERAGE,
  getMeterRuleLicense,
  getMeterRuleLocation,
  getMeterRuleReviewNote,
  METER_RULE_REVIEW_QUEUE,
  METER_RULE_EVIDENCE,
  METER_FOOT_VARIANT_POLICIES,
  METER_REQUIRED_FOOT_RULES,
  METER_ADJACENT_FOOT_POLICIES,
  areMeterFootSequenceCompatible,
  METER_CADENCE_MATRIX,
  getMeterCadenceMatrixEntry,
  getMeterAestheticNote
} from "./anwar-meter-grammar.js";

test("meter-specific grammar has entries for all sixteen meters", () => {
  assert.equal(Object.keys(METER_RULE_LICENSES).length, 16);
});

test("segmentation policy classifies all sixteen meters without conflating shatr and nahk", () => {
  assert.equal(Object.keys(METER_FORM_POLICIES).length, 16);
  assert.equal(Object.values(METER_FORM_POLICIES).filter(item => item.tajzia === "permissible").length, 8);
  assert.equal(Object.values(METER_FORM_POLICIES).filter(item => item.tajzia === "obligatory").length, 5);
  assert.equal(Object.values(METER_FORM_POLICIES).filter(item => item.tajzia === "prohibited").length, 3);
  assert.equal(METER_FORM_POLICIES.hazaj.tajzia, "obligatory");
  assert.match(METER_FORM_POLICIES.hazaj.dispute, /الأخفش والزجاج/u);
  assert.deepEqual(METER_FORM_POLICIES.rajaz.otherForms, ["مشطور", "منهوك"]);
  assert.equal(METER_FORM_POLICIES.saree.tajzia, "prohibited");
  assert.equal(METER_FORM_POLICIES.munsarih.tajzia, "prohibited");
});



test("cadence matrix covers all sixteen meter families and every listed form has arud and darb", () => {
  assert.deepEqual(Object.keys(METER_CADENCE_MATRIX).sort(), Object.keys(METER_FORM_POLICIES).sort());
  assert.equal(Object.keys(METER_CADENCE_MATRIX).length, 16);
  for (const [meterKey, meter] of Object.entries(METER_CADENCE_MATRIX)) {
    assert.ok(meter.name, meterKey + " name");
    assert.ok(meter.evidenceIds.length > 0, meterKey + " evidence");
    assert.ok(meter.forms.length > 0, meterKey + " forms");
    for (const form of meter.forms) {
      assert.ok(form.arud.length > 0, meterKey + " " + form.form + " arud");
      assert.ok(form.darb.length > 0, meterKey + " " + form.form + " darb");
      for (const cadence of [...form.arud, ...form.darb]) {
        assert.ok(cadence.name && cadence.output, meterKey + " cadence label/output");
      }
    }
  }
});


test("every cadence matrix evidence ID resolves to an approved study-ledger entry", () => {
  const ids = new Set(PROSODY_STUDY_ENTRIES.map(entry => entry.id));
  for (const [meterKey, meter] of Object.entries(METER_CADENCE_MATRIX)) {
    for (const evidenceId of meter.evidenceIds) {
      assert.ok(ids.has(evidenceId), meterKey + " missing evidence " + evidenceId);
    }
  }
  assert.equal(METER_CADENCE_MATRIX.mutadarik.sourceStatus, "source-attested-with-cause-dispute");
});


test("cadence matrix form labels agree with the independent tajzia policy", () => {
  for (const [meterKey, policy] of Object.entries(METER_FORM_POLICIES)) {
    const forms = new Set(METER_CADENCE_MATRIX[meterKey].forms.map(item => item.form));
    if (policy.tajzia === "obligatory") assert.ok(forms.has("مجزوء"), meterKey + " obligatory majzu");
    if (policy.tajzia === "prohibited") assert.ok(forms.has("تام"), meterKey + " full form");
    if (policy.tajzia === "permissible") {
      assert.ok(forms.has("تام"), meterKey + " full form");
      assert.ok(forms.has("مجزوء"), meterKey + " majzu form");
    }
  }
  assert.ok(METER_CADENCE_MATRIX.madid.forms[0].notes.some(note => note.includes("يسمي عتيق")));
});

test("cadence matrix preserves contextual restrictions and source disputes", () => {
  const mutaqarib = getMeterCadenceMatrixEntry("mutaqarib", "تام")[0];
  assert.ok(mutaqarib);
  assert.equal(mutaqarib.darb.some(item => item.rule === "القبض"), false);
  const mutadarik = getMeterCadenceMatrixEntry("mutadarik", "تام")[0];
  assert.equal(mutadarik.arud[0].name, "صحيحة");
  assert.equal(mutadarik.darb[0].name, "صحيح");
  assert.ok(mutadarik.notes.some(note => note.includes("لا ينشئ عروضًا أو ضربًا إضافيًا")));
  assert.equal(getMeterCadenceMatrixEntry("mutadarik", "مجزوء")[0].darb.length, 3);
  assert.equal(getMeterRuleLicense("mutadarik", "hashw", "failun", "القطع"), null);
  assert.equal(getMeterCadenceMatrixEntry("mutaqarib-majzu", "مجزوء")[0].arud[0].rule, "الحذف");
  assert.equal(getMeterCadenceMatrixEntry("basit", "مجزوء").length, 2);
  assert.equal(getMeterCadenceMatrixEntry("kamil", "تام").length, 2);
});

test("khafif mu'aqaba is enforced across both documented adjacent foot pairs", () => {
  assert.equal(METER_ADJACENT_FOOT_POLICIES.khafif.length, 2);
  const feet = (a, b, c) => [
    { footKey: "failatun", rule: a },
    { footKey: "mustafeilun", rule: b },
    { footKey: "failatun", rule: c }
  ];
  assert.equal(areMeterFootSequenceCompatible("khafif", feet("الكف", "الخبن", "سالمة")), false);
  assert.equal(areMeterFootSequenceCompatible("khafif", feet("سالمة", "الكف", "الخبن")), false);
  assert.equal(areMeterFootSequenceCompatible("khafif", feet("الكف", "سالمة", "الخبن")), true);
  assert.equal(areMeterFootSequenceCompatible("khafif", feet("سالمة", "الخبن", "سالمة")), true);
});

test("Khafif middle Mustafeilun kaf has an exact vocalized display name", () => {
  assert.equal(
    KHAFIF_RUNTIME.actualName({ meterKey: "khafif", footKey: "mustafeilun", rule: "الكف" }),
    "مستفعِلُ"
  );
  assert.deepEqual(
    getMeterRuleLicense("khafif", "hashw", "mustafeilun", "الكف").evidenceIds,
    ["ahda-khafif-muaqaba-between-middle-and-final", "qistas-khafif-no-tayy-in-mustafeilun"]
  );
});

test("Khafif keeps rare but source-attested kaf and hashw tashith candidates", () => {
  assert.ok(getMeterRuleLicense("khafif", "hashw", "failatun", "التشعيث"));
  assert.ok(getMeterRuleLicense("khafif", "arud", "failatun", "الكف"));
  assert.ok(getMeterRuleLicense("khafif", "darb", "failatun", "الكف"));
  assert.match(getMeterAestheticNote({
    meterKey: "khafif", footKey: "failatun", rule: "الكف", role: "darb", footPosition: 3
  }), /القبح والشذوذ/u);
  assert.match(getMeterAestheticNote({
    meterKey: "khafif", footKey: "failatun", rule: "التشعيث", role: "arud", footPosition: 1
  }), /نادر/u);
});

test("Khafif licenses distinguish full endings from the independent majzu form", () => {
  assert.ok(getMeterRuleLicense("khafif", "arud", "failatun", "الحذف"));
  assert.ok(getMeterRuleLicense("khafif", "darb", "failatun", "الحذف"));
  assert.ok(getMeterRuleLicense("khafif", "darb", "failatun", "التشعيث"));
  assert.equal(getMeterRuleLicense("khafif", "arud", "failatun", "التشعيث").status, "source-attested-needs-half-line-context");
  assert.equal(getMeterRuleLicense("khafif", "hashw", "failatun", "الشكل"), null);

  assert.ok(getMeterRuleLicense("khafif-majzu", "hashw", "failatun", "الكف"));
  assert.ok(getMeterRuleLicense("khafif-majzu", "arud", "mustafeilun", "الخبن"));
  assert.ok(getMeterRuleLicense("khafif-majzu", "darb", "mustafeilun", "الخبن والقصر"));
  assert.equal(getMeterRuleLicense("khafif-majzu", "arud", "mustafeilun", "الكف"), null);
  assert.equal(getMeterRuleLicense("khafif-majzu", "darb", "mustafeilun", "الطي"), null);
  assert.equal(getMeterCadenceMatrixEntry("khafif-majzu", "مجزوء").length, 1);
  assert.equal(KHAFIF_RUNTIME.keys.includes("khafif-majzu"), true);
});

test("Khafif cadence compatibility binds deleted arud and majzu endings", () => {
  const parse = rule => ({ feet: [{ footKey: "failatun", rule }] });
  assert.equal(KHAFIF_RUNTIME.areCadenceParsesCompatible({
    meterKey: "khafif", arudParse: parse("الحذف"), darbParse: parse("سالمة"), options: {}
  }), false);
  assert.equal(KHAFIF_RUNTIME.areCadenceParsesCompatible({
    meterKey: "khafif", arudParse: parse("الحذف"), darbParse: parse("الحذف"), options: {}
  }), true);
  assert.equal(KHAFIF_RUNTIME.areCadenceParsesCompatible({
    meterKey: "khafif", arudParse: parse("التشعيث"), darbParse: parse("سالمة"), options: {}
  }), false);
  assert.equal(KHAFIF_RUNTIME.areCadenceParsesCompatible({
    meterKey: "khafif", arudParse: parse("التشعيث"), darbParse: parse("سالمة"),
    options: { allowKhafifTasri: true }
  }), true);

  const majzuParse = rule => ({ feet: [{ footKey: "mustafeilun", rule }] });
  assert.equal(KHAFIF_RUNTIME.areCadenceParsesCompatible({
    meterKey: "khafif-majzu", arudParse: majzuParse("سالمة"),
    darbParse: majzuParse("الخبن والقصر"), options: {}
  }), true);
  assert.equal(KHAFIF_RUNTIME.areCadenceParsesCompatible({
    meterKey: "khafif-majzu", arudParse: majzuParse("الخبن"),
    darbParse: majzuParse("الخبن"), options: {}
  }), true);
  assert.equal(KHAFIF_RUNTIME.areCadenceParsesCompatible({
    meterKey: "khafif-majzu", arudParse: majzuParse("الخبن"),
    darbParse: majzuParse("الخبن والقصر"), options: {}
  }), false);
});

test("Ramal mu'aqaba forbids kaf/shakl before explicit or compound khabn in adjacent feet", () => {
  const makeFeet = rules => rules.map(rule => ({ footKey: "failatun", rule }));
  const forbiddenPairs = [
    ["الكف", "الخبن"],
    ["الكف", "الشكل"],
    ["الكف", "الحذف والخبن"],
    ["الكف", "القصر والخبن"],
    ["الشكل", "الخبن"],
    ["الشكل", "الشكل"],
    ["الشكل", "الحذف والخبن"],
    ["الشكل", "القصر والخبن"]
  ];
  const permittedPairs = [
    ["الخبن", "الكف"],
    ["الخبن", "الشكل"],
    ["الخبن", "الحذف والخبن"],
    ["الشكل", "الكف"],
    ["سالمة", "الخبن"],
    ["سالمة", "الشكل"],
    ["الكف", "سالمة"]
  ];

  for (const meterKey of ["ramal", "ramal-majzu"]) {
    for (const [left, right] of forbiddenPairs) {
      assert.equal(
        areMeterFootSequenceCompatible(meterKey, makeFeet([left, right])),
        false,
        meterKey + ": " + left + " / " + right
      );
    }
    for (const [left, right] of permittedPairs) {
      assert.equal(
        areMeterFootSequenceCompatible(meterKey, makeFeet([left, right])),
        true,
        meterKey + ": " + left + " / " + right
      );
    }
  }

  assert.equal(
    areMeterFootSequenceCompatible("ramal", makeFeet(["سالمة", "الكف", "الخبن"])),
    false,
    "the same rule must be enforced between the second and third feet of full Ramal"
  );
  assert.equal(
    areMeterFootSequenceCompatible("ramal", makeFeet(["الكف", "سالمة", "الخبن"])),
    true
  );
  assert.equal(
    areMeterFootSequenceCompatible("ramal", makeFeet(["سالمة", "الكف", "الحذف والخبن"])),
    false,
    "compound deletion-plus-khabn in the arud must protect the preceding foot from kaf"
  );
  assert.equal(
    areMeterFootSequenceCompatible("ramal", makeFeet(["سالمة", "الكف", "القصر والخبن"])),
    false,
    "compound qasr-plus-khabn in the darb must protect the preceding foot from kaf"
  );
});

test("Ramal shakl remains a disputed hashw-only license", () => {
  const license = getMeterRuleLicense("ramal", "hashw", "failatun", "الشكل");
  assert.ok(license);
  assert.equal(license.status, "source-disputed-contextual");
  assert.ok(license.sourceIds.includes("al-qistas-fi-ilm-al-arud"));
  assert.ok(license.sourceIds.includes("ahda-sabil"));
  assert.equal(getMeterRuleLicense("ramal", "arud", "failatun", "الشكل"), null);
  assert.equal(getMeterRuleLicense("ramal", "darb", "failatun", "الشكل"), null);
});

test("explicitly prohibited changes are not licensed", () => {
  assert.equal(getMeterRuleLicense("khafif", "hashw", "mustafeilun", "الطي"), null);
  assert.equal(getMeterRuleLicense("khafif", "hashw", "mustafeilun", "الخبل"), null);
});


test("contextual and disputed rules cannot become runtime licenses without their missing conditions", () => {
  assert.equal(getMeterRuleLicense("hazaj", "hashw", "mafailun", "القبض"), null);
  assert.equal(getMeterRuleLicense("hazaj", "hashw", "mafailun", "الكف"), null);
  assert.ok(getMeterRuleLicense("basit", "hashw", "mustafilun", "الطي"));
  assert.equal(getMeterRuleReviewNote("basit", "hashw", "mustafilun", "الطي").status, "source-attested-needs-half-line-context");
  assert.ok(getMeterRuleLicense("basit-majzu", "hashw", "mustafilun", "الطي"));
  assert.equal(getMeterRuleReviewNote("basit-majzu", "hashw", "mustafilun", "الطي").status, "source-attested-needs-half-line-context");
  assert.equal(getMeterRuleLicense("mutadarik", "hashw", "failun", "القطع"), null);
});

test("Basit and Mukhalla licenses are scoped to their exact endings", () => {
  assert.ok(getMeterRuleLicense("basit", "darb", "failun", "القطع"));
  assert.ok(getMeterRuleLicense("basit-majzu", "arud", "mustafilun", "القطع"));
  assert.ok(getMeterRuleLicense("basit-majzu", "darb", "mustafilun", "القطع"));
  assert.ok(getMeterRuleLicense("basit-majzu", "darb", "mustafilun", "التذييل"));
  assert.equal(getMeterRuleLicense("basit-majzu", "arud", "mustafilun", "التذييل"), null);
  assert.equal(getMeterRuleLicense("basit-majzu", "darb", "mustafilun", "الخبن"), null);
  assert.ok(getMeterRuleLicense("basit-mukhalla", "hashw", "mustafilun", "الخبن"));
  assert.ok(getMeterRuleLicense("basit-mukhalla", "hashw", "failun", "الخبن"));
  assert.equal(getMeterRuleLicense("basit-mukhalla", "darb", "faulun", "القطع"), null);
  assert.equal(getMeterCadenceMatrixEntry("basit", "مخلع").length, 1);
  assert.equal(getMeterCadenceMatrixEntry("basit-mukhalla", "مخلع").length, 1);
  assert.equal(getMeterCadenceMatrixEntry("basit", "مجزوء").length, 2);
});

test("Basit rare first-foot tayy is historical and not generalized to the third foot", () => {
  const firstTayy = getMeterAestheticNote({
    meterKey: "basit", footKey: "mustafilun", rule: "الطي", role: "arud", footPosition: 1
  });
  assert.match(firstTayy, /نادرة/u);
  assert.match(firstTayy, /مستفعلن الثالثة/u);
  assert.equal(getMeterAestheticNote({
    meterKey: "basit", footKey: "mustafilun", rule: "الطي", role: "arud", footPosition: 3
  }), null);
  assert.match(getMeterAestheticNote({
    meterKey: "basit", footKey: "mustafilun", rule: "الخبل", role: "arud", footPosition: 1
  }), /قبيح/u);
});

test("zihaf is licensed only for the exact meter, foot, and location tuple", () => {
  assert.ok(getMeterRuleLicense("tawil", "hashw", "faulun", "القبض"));
  assert.equal(getMeterRuleLicense("tawil", "hashw", "faulun", "الخبن"), null);
  assert.ok(getMeterRuleLicense("tawil", "arud", "mafailun", "القبض"));
  assert.ok(getMeterRuleLicense("kamil", "arud", "mutafailun", "الإضمار"));
  for (const rule of ["الإضمار", "الوقص", "الخزل"]) {
    assert.ok(getMeterRuleLicense("kamil-majzu", "hashw", "mutafailun", rule), `hashw: ${rule}`);
  }
  assert.ok(getMeterRuleLicense("kamil-majzu", "arud", "mutafailun", "الإضمار"));
  assert.equal(getMeterRuleLicense("kamil-majzu", "arud", "mutafailun", "الوقص"), null);
  assert.equal(getMeterRuleLicense("kamil-majzu", "arud", "mutafailun", "الخزل"), null);
  assert.ok(getMeterRuleLicense("kamil-majzu", "darb", "mutafailun", "الإضمار"));
  assert.equal(getMeterRuleLicense("kamil-majzu", "darb", "mutafailun", "الوقص"), null);
  assert.equal(getMeterRuleLicense("kamil-majzu", "darb", "mutafailun", "الخزل"), null);
  for (const rule of ["القطع", "الإضمار والقطع", "التذييل", "الترفيل",
    "الإضمار والتذييل", "الإضمار والترفيل"]) {
    assert.ok(getMeterRuleLicense("kamil-majzu", "darb", "mutafailun", rule), rule);
  }
  for (const rule of ["الوقص والتذييل", "الخزل والتذييل", "الوقص والترفيل", "الخزل والترفيل"]) {
    assert.ok(getMeterRuleLicense("kamil-majzu", "darb", "mutafailun", rule), rule);
    assert.equal(getMeterRuleLicense("kamil-majzu", "arud", "mutafailun", rule), null, rule + " must stay darb-only");
    assert.equal(getMeterRuleLicense("kamil", "darb", "mutafailun", rule), null, rule + " must not leak into full Kamil");
  }
  assert.equal(getMeterRuleLicense("kamil", "darb", "mutafailun", "التذييل"), null);
  assert.equal(getMeterRuleLicense("kamil", "darb", "mutafailun", "الترفيل"), null);
  assert.equal(getMeterRuleLicense("kamil-majzu", "arud", "mutafailun", "التذييل"), null);
  assert.equal(getMeterRuleLicense("kamil-majzu", "darb", "mutafailun", "الوقص والقطع"), null);
  assert.ok(getMeterRuleLicense("wafir-majzu", "hashw", "mafaalatun", "العصب"));
  assert.ok(getMeterRuleLicense("wafir-majzu", "arud", "mafaalatun", "العصب"));
  assert.ok(getMeterRuleLicense("wafir-majzu", "darb", "mafaalatun", "العصب"));
  for (const rule of ["العصب", "العقل", "النقص", "العضب", "الأقصم", "الأجم", "الأعقص"]) {
    assert.ok(getMeterRuleLicense("wafir-majzu", "hashw", "mafaalatun", rule), rule);
  }
  for (const rule of ["العقل", "النقص", "العضب", "الأقصم", "الأجم", "الأعقص"]) {
    assert.equal(getMeterRuleLicense("wafir-majzu", "arud", "mafaalatun", rule), null, rule);
    assert.equal(getMeterRuleLicense("wafir-majzu", "darb", "mafaalatun", rule), null, rule);
  }
  assert.ok(getMeterRuleLicense("wafir-majzu", "darb", "mafaalatun", "القطف"));
  assert.equal(getMeterRuleReviewNote("wafir-majzu", "darb", "mafaalatun", "القطف").status, "source-attested-rare-contextual");
  assert.equal(getMeterRuleLicense("wafir-majzu", "arud", "mafaalatun", "القطف"), null);
  assert.equal(getMeterRuleLicense("wafir-majzu", "hashw", "mafaalatun", "القطف"), null);
  assert.equal(getMeterRuleLicense("wafir-majzu", "arud", "mafaalatun", "القطف"), null);
  assert.equal(getMeterRuleLicense("hazaj", "hashw", "mafailun", "القبض"), null);
  assert.equal(getMeterRuleLicense("hazaj", "hashw", "mafailun", "الكف"), null);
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
          if (record.evidenceIds?.length) {
            assert.ok(record.sourceIds.length > 0);
            assert.ok(["source-attested-pending-specialist-review", "source-attested-pending-scan-cross-check", "source-attested-needs-half-line-context", "source-disputed-contextual"].includes(record.status));
          } else {
            assert.equal(record.status, "provisional-pending-seven-book-verification");
            assert.deepEqual(record.sourceIds, []);
          }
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
  assert.match(RULE_COVERAGE.note, /لم يُطابق بعد/u);
});

test("Rajaz distinguishes the full and majzu cadence families and records the manhuk form", () => {
  const rajaz = METER_CADENCE_MATRIX.rajaz;
  assert.ok(rajaz.forms.some(item => item.form === "تام"));
  assert.ok(rajaz.forms.some(item => item.form === "مجزوء"));
  assert.ok(rajaz.forms.some(item => item.form === "مشطور"));
  assert.ok(rajaz.forms.some(item => item.form === "منهوك"));
  assert.equal(rajaz.forms.length, 4);
  const full = getMeterCadenceMatrixEntry("rajaz", "تام")[0];
  assert.ok(full.arud.some(item => item.output === "مستفعلن"));
  assert.ok(full.darb.some(item => item.output === "مستفعلن"));
  assert.ok(full.darb.some(item => item.rule === "القطع" && item.output === "مستفعلْ"));
  const majzu = getMeterCadenceMatrixEntry("rajaz-majzu", "مجزوء")[0];
  assert.equal(majzu.arud[0].output, "مستفعلن");
  assert.equal(majzu.darb[0].output, "مستفعلن");
  assert.equal(METER_CADENCE_MATRIX.rajaz.structureMetadata.mashṭur.feetPerBayt, 3);
  assert.equal(METER_CADENCE_MATRIX.rajaz.structureMetadata.mashṭur.runtimeEnabled, false);
  const shatr = getMeterCadenceMatrixEntry("rajaz", "مشطور")[0];
  assert.ok(shatr.arud.some(item => item.name === "مكبول" && item.rule === "الخبن والقطع"));
  assert.ok(shatr.darb.some(item => item.output === "متفعلْ"));
  const manhuk = getMeterCadenceMatrixEntry("rajaz-manhuk", "منهوك")[0];
  assert.ok(manhuk.arud.some(item => item.rule === "الخبن"));
  assert.ok(manhuk.arud.some(item => item.rule === "الطي"));
  assert.equal(manhuk.arud.some(item => item.rule === "الخبل"), false);
  assert.equal(getMeterCadenceMatrixEntry("rajaz-manhuk", "منهوك").length, 1);
  assert.match(METER_CADENCE_MATRIX.rajaz.sourceNotes[0], /الخبل/u);
  const qistas = PROSODY_STUDY_ENTRIES.find(item => item.id === "qistas-rajaz-four-forms");
  assert.deepEqual(qistas.scope.mashṭur.cadences, ["سالم مختلف فيه", "مخبون", "مطوي", "مخبول", "مقطوع", "مكبول"]);
  assert.deepEqual(qistas.scope.mashṭur.makbul.combination, ["الخبن", "القطع"]);
  assert.equal(qistas.scope.manhuk.cadences.includes("مخبول"), false);
  const mizan = PROSODY_STUDY_ENTRIES.find(item => item.id === "mizan-rajaz-full-and-majzu-cadences");
  assert.equal(mizan.scope.arudCount, 4);
  assert.equal(mizan.scope.darbCount, 5);
});

test("Rajaz rule licenses are position- and form-specific, and evidence is book-linked", () => {
  for (const rule of ["الخبن", "الطي", "الخبل"]) {
    assert.ok(getMeterRuleLicense("rajaz", "hashw", "mustafilun", rule), "full hashw " + rule);
    assert.ok(getMeterRuleLicense("rajaz", "arud", "mustafilun", rule), "full arud " + rule);
    assert.ok(getMeterRuleLicense("rajaz", "darb", "mustafilun", rule), "full sound darb " + rule);
    assert.ok(getMeterRuleLicense("rajaz-majzu", "arud", "mustafilun", rule), "majzu arud " + rule);
    assert.ok(getMeterRuleLicense("rajaz-majzu", "darb", "mustafilun", rule), "majzu darb " + rule);
  }
  assert.ok(getMeterRuleLicense("rajaz", "darb", "mustafilun", "القطع"));
  assert.equal(getMeterRuleLicense("rajaz", "arud", "mustafilun", "القطع"), null);
  assert.equal(getMeterRuleLicense("rajaz-majzu", "darb", "mustafilun", "القطع"), null);
  assert.equal(getMeterRuleLicense("rajaz-manhuk", "darb", "mustafilun", "الخبل"), null);
  assert.ok(getMeterRuleLicense("rajaz-manhuk", "darb", "mustafilun", "الخبن"));
  assert.ok(getMeterRuleLicense("rajaz-manhuk", "darb", "mustafilun", "الطي"));
  assert.ok(getMeterRuleLicense("rajaz-manhuk", "darb", "mustafilun", "الطي").evidenceIds.includes("qistas-rajaz-four-forms"));
  assert.equal(getMeterRuleLicense("kamil", "hashw", "mustafilun", "الخبن"), null);
  const cut = getMeterRuleLicense("rajaz", "darb", "mustafilun", "القطع");
  assert.ok(cut.evidenceIds.includes("mizan-rajaz-full-and-majzu-cadences"));
  assert.ok(cut.evidenceIds.includes("ateeq-rajaz-zihafat-and-forms-p72-73"));
});

test("page-level source evidence is attached to exact rule tuples without claiming final approval", () => {
  const tawil = getMeterRuleLicense("tawil", "arud", "mafailun", "القبض");
  assert.equal(tawil.status, "source-attested-pending-specialist-review");
  assert.deepEqual(new Set(tawil.sourceIds), new Set([
    "ilm-al-arud-wa-alqafiya", "mizan-al-dhahab", "al-qistas-fi-ilm-al-arud"
  ]));
  assert.ok(tawil.evidenceIds.includes("ateeq-tawil-base-and-arud-p28"));
  assert.ok(tawil.evidenceIds.includes("mizan-tawil-arud-paired"));
  assert.ok(tawil.evidenceIds.includes("qistas-tawil-arud-and-darb"));
});

test("Tawil hashw permissions are sourced and keep qabd separate from kaff", () => {
  for (const [foot, change] of [["faulun", "القبض"], ["mafailun", "القبض"], ["mafailun", "الكف"]]) {
    const item = getMeterRuleLicense("tawil", "hashw", foot, change);
    assert.ok(item, foot + " " + change);
    assert.ok(item.evidenceIds.includes("ateeq-tawil-hashw-zihafat-p29"));
    assert.ok(item.evidenceIds.includes("ahda-tawil-hashw-zihafat"));
    assert.equal(item.status, "source-attested-pending-specialist-review");
  }
  assert.equal(getMeterRuleLicense("tawil", "hashw", "mafailun", "الخبن"), null);
  assert.equal(getMeterRuleLicense("tawil", "hashw", "faulun", "الكف"), null);
  assert.equal(getMeterRuleLicense("tawil", "arud", "mafailun", "الكف"), null);
  assert.equal(getMeterRuleLicense("tawil", "darb", "mafailun", "الكف"), null);
  assert.equal(METER_FORM_POLICIES.tawil.tajzia, "prohibited");
  const cadence = getMeterCadenceMatrixEntry("tawil", "تام")[0];
  assert.equal(cadence.arud[0].output, "مفاعلن");
  const darbForms = Object.fromEntries(cadence.darb.map(item => [item.rule ?? "صحيح", item.output]));
  assert.deepEqual(darbForms, {
    "القبض": "مفاعلن",
    "الحذف": "مفاعي (تنقل إلى فعولن)",
    "صحيح": "مفاعيلن"
  });
});

test("source disagreements and missing context are surfaced rather than hidden", () => {
  const basitTayy = getMeterRuleLicense("basit", "hashw", "mustafilun", "الطي");
  assert.equal(basitTayy.status, "source-attested-needs-half-line-context");
  assert.match(basitTayy.reviewNote, /صدر البيت/u);
  const mujtathKaf = getMeterRuleLicense("mujtath", "hashw", "failatun", "الكف");
  assert.equal(mujtathKaf.status, "source-disputed-contextual");
  assert.match(mujtathKaf.reviewNote, /سلامة مستفع لن/u);
  const mutaqaribQabd = getMeterRuleLicense("mutaqarib", "hashw", "faulun", "القبض");
  assert.equal(mutaqaribQabd.status, "source-disputed-contextual");
  assert.match(mutaqaribQabd.reviewNote, /الخليل/u);
});

test("explicit source prohibitions remain outside the licensed variant table", () => {
  assert.equal(getMeterRuleLicense("khafif", "hashw", "mustafeilun", "الطي"), null);
  assert.equal(getMeterRuleLicense("khafif", "hashw", "mustafeilun", "الخبل"), null);
  assert.equal(getMeterRuleReviewNote("khafif", "hashw", "mustafeilun", "الطي").status, "explicitly-prohibited-by-source");
  assert.equal(getMeterRuleReviewNote("hazaj", "hashw", "mafailun", "القبض").status, "source-attested-contextual-not-enabled");
  assert.ok(METER_RULE_REVIEW_QUEUE.length >= 7);
  assert.ok(Object.keys(METER_RULE_EVIDENCE).length >= 10);
});

test("every rule evidence reference resolves to one of the seven books and a ledger entry", () => {
  const approvedBooks = new Set(Object.keys(PROSODY_RULE_SOURCES));
  const ledgerIds = new Set(PROSODY_STUDY_ENTRIES.map(entry => entry.id));
  const visit = value => {
    if (Array.isArray(value)) {
      for (const id of value) assert.ok(ledgerIds.has(id), "unknown evidence id: " + id);
      return;
    }
    if (value && typeof value === "object") {
      for (const child of Object.values(value)) visit(child);
    }
  };
  visit(METER_RULE_EVIDENCE);
  for (const item of METER_RULE_REVIEW_QUEUE) {
    for (const bookId of item.sourceIds) assert.ok(approvedBooks.has(bookId));
    for (const evidenceId of item.evidenceIds) assert.ok(ledgerIds.has(evidenceId));
  }
  for (const [meterKey, locations] of Object.entries(METER_RULE_LICENSES)) {
    for (const [location, feet] of Object.entries(locations)) {
      for (const [footKey, rules] of Object.entries(feet)) {
        for (const rule of rules) {
          const license = getMeterRuleLicense(meterKey, location, footKey, rule);
          for (const bookId of license.sourceIds) assert.ok(approvedBooks.has(bookId));
        }
      }
    }
  }
});

test("all meter keys in source evidence use the exact engine catalog identifiers", () => {
  const meterKeys = new Set(Object.keys(METER_RULE_LICENSES));
  for (const entry of PROSODY_STUDY_ENTRIES) {
    if (entry.meterKey) assert.ok(meterKeys.has(entry.meterKey), "unknown meter key: " + entry.meterKey);
  }
});

test("all seven source records expose a usable text or catalog URL for UI citations", () => {
  for (const book of PROSODY_LEARNING_BOOKS) {
    assert.match(PROSODY_RULE_SOURCES[book.id].url, /^https:\/\//u);
    assert.match(PROSODY_RULE_SOURCES[book.id].catalogUrl, /^https:\/\//u);
  }
});


test("mudari and muqtadib monitoring constraints are explicit and source-linked", () => {
  assert.deepEqual(METER_FOOT_VARIANT_POLICIES.mudari.hashw.mafailun.rules, ["القبض", "الكف"]);
  assert.deepEqual(METER_FOOT_VARIANT_POLICIES.muqtadib.hashw.mafoolatu.rules, ["الخبن", "الطي"]);
  assert.equal(METER_REQUIRED_FOOT_RULES.muqtadib.arud.mustafilun, "الطي");
  assert.equal(METER_REQUIRED_FOOT_RULES.muqtadib.darb.mustafilun, "الطي");
  for (const id of [
    "qistas-mudari-majzu-muraqaba-and-kaf",
    "qistas-muqtadib-majzu-and-muraqaba",
    "mizan-muqtadib-final-tayy"
  ]) {
    assert.ok(PROSODY_STUDY_ENTRIES.some(entry => entry.id === id), "source evidence exists: " + id);
  }
});

test("muqtadib ending tayy is licensed only in arud and darb, not hashw", () => {
  assert.ok(getMeterRuleLicense("muqtadib", "arud", "mustafilun", "الطي"));
  assert.ok(getMeterRuleLicense("muqtadib", "darb", "mustafilun", "الطي"));
  assert.equal(getMeterRuleLicense("muqtadib", "hashw", "mustafilun", "الطي"), null);
  assert.equal(getMeterRuleLicense("muqtadib", "arud", "mustafilun", "الخبن"), null);
});

test("mudari permits kaf in the farq-foot only in arud", () => {
  assert.ok(getMeterRuleLicense("mudari", "arud", "failatun_mafruq", "الكف"));
  assert.equal(getMeterRuleLicense("mudari", "darb", "failatun_mafruq", "الكف"), null);
});

test("majzu Kamil cadence matrix names all four source-attested compound endings", () => {
  const majzu = METER_CADENCE_MATRIX.kamil.forms.find(item => item.form === "مجزوء");
  assert.ok(majzu);
  const outputByRule = new Map(majzu.darb.map(item => [item.rule, item.output]));
  assert.equal(outputByRule.get("الوقص والتذييل"), "مفاعلان");
  assert.equal(outputByRule.get("الخزل والتذييل"), "مفتعلان");
  assert.equal(outputByRule.get("الوقص والترفيل"), "مفاعلاتن");
  assert.equal(outputByRule.get("الخزل والترفيل"), "مفتعلاتن");
});

test("mutaqarib kharm forms are source-linked and remain distinct from ordinary qabd", () => {
  const thalm = getMeterRuleLicense("mutaqarib", "hashw", "faulun", "الثلم");
  const tharm = getMeterRuleLicense("mutaqarib", "hashw", "faulun", "الثرم");
  assert.ok(thalm);
  assert.ok(tharm);
  assert.equal(thalm.status, "source-attested-pending-specialist-review");
  assert.equal(tharm.status, "source-attested-pending-scan-cross-check");
  assert.ok(thalm.evidenceIds.includes("ateeq-mutaqarib-kharm-opening"));
  assert.ok(tharm.evidenceIds.includes("qistas-mutaqarib-kharm-thalm-tharm"));
  assert.ok(PROSODY_STUDY_ENTRIES.some(entry => entry.id === "ateeq-mutaqarib-kharm-opening"));
  assert.ok(PROSODY_STUDY_ENTRIES.some(entry => entry.id === "qistas-mutaqarib-kharm-thalm-tharm"));
});

test("Qistas adds a contextual majzu cadence: abtar arud paired only with deleted darb", () => {
  const license = getMeterRuleLicense("mutaqarib-majzu", "arud", "faulun", "البتر");
  assert.ok(license);
  assert.equal(license.status, "source-attested-pending-scan-cross-check");
  assert.ok(license.sourceIds.includes("al-qistas-fi-ilm-al-arud"));
  assert.ok(license.evidenceIds.includes("qistas-mutaqarib-majzu-abtar-arud-mahdhuf-darb"));
  const matrix = getMeterCadenceMatrixEntry("mutaqarib-majzu", "مجزوء")[0];
  assert.ok(matrix.arud.some(item => item.rule === "البتر"));
  assert.ok(matrix.notes.some(note => note.includes("محذوف الضرب")));
  assert.ok(PROSODY_STUDY_ENTRIES.some(entry =>
    entry.id === "qistas-mutaqarib-majzu-abtar-arud-mahdhuf-darb"
  ));
});

test("Ramal cadence matrix separates full and square endings", () => {
  const full = getMeterCadenceMatrixEntry("ramal", "تام")[0];
  const majzu = getMeterCadenceMatrixEntry("ramal-majzu", "مجزوء")[0];
  assert.ok(full.arud.some(item => item.rule === "الحذف" && item.output === "فاعلن"));
  assert.ok(full.arud.some(item => item.status === "first-verse-only"));
  assert.ok(full.darb.some(item => item.rule === "القصر" && item.output === "فاعلاتْ (فاعلانْ)"));
  assert.ok(full.darb.some(item => item.rule === "القصر والخبن" && item.output === "فَعِلاتْ (فَعِلانْ)"));
  assert.ok(majzu.arud.some(item => item.rule === "الخبن"));
  assert.ok(majzu.darb.some(item => item.rule === "التسبيغ" && item.output === "فاعلاتان"));
  assert.ok(majzu.darb.some(item => item.rule === "الحذف" && item.output === "فاعلن"));
  assert.ok(METER_CADENCE_MATRIX.ramal.evidenceIds.includes("ateeq-ramal-full-and-majzu-p80-82"));
  assert.ok(getMeterRuleLicense("ramal", "arud", "failatun", "الحذف"));
  assert.ok(getMeterRuleLicense("ramal", "darb", "failatun", "القصر"));
  assert.ok(getMeterRuleLicense("ramal", "darb", "failatun", "الخبن"),
    "full Ramal darb must expose the source-attested khabn license");
  assert.ok(getMeterRuleLicense("ramal-majzu", "darb", "failatun", "التسبيغ"));
  assert.equal(getMeterRuleLicense("ramal", "arud", "failatun", "القصر"), null);
  assert.equal(getMeterRuleLicense("ramal-majzu", "arud", "failatun", "التسبيغ"), null);
});

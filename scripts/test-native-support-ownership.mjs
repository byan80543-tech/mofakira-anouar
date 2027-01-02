import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const screen = readFileSync(
  "android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt",
  "utf8"
);
const gradle = readFileSync("android/app/build.gradle.kts", "utf8");
const facebookIcon = readFileSync("android/app/src/main/res/drawable/ic_brand_facebook.xml", "utf8");
const whatsappIcon = readFileSync("android/app/src/main/res/drawable/ic_brand_whatsapp.xml", "utf8");

assert.match(screen, /دعمكم يشجع استمرار التطوير/);
assert.match(screen, /أنوار أومليلي/);
assert.match(screen, /الحسيمة – المملكة المغربية/);
assert.match(screen, /أمن البيانات والخصوصية/);
assert.match(screen, /الابتكار والتطوير المستمر/);
assert.match(screen, /التحقق من سلامة البيانات/);
assert.match(screen, /WhatsApp/);
assert.match(screen, /\+212 705 094 082/);
assert.match(screen, /tel:\+212705094082/);
assert.match(screen, /https:\/\/wa\.me\/212705094082/);
assert.match(screen, /https:\/\/www\.facebook\.com\/share\/19kXoPHSL\//);
assert.match(screen, /R\.drawable\.ic_brand_facebook/);
assert.match(screen, /R\.drawable\.ic_brand_whatsapp/);
assert.match(facebookIcon, /android:pathData=/);
assert.match(whatsappIcon, /android:pathData=/);
assert.match(screen, /الملكية الفكرية وهوية المطوّر/);
assert.match(screen, /جميع الحقوق محفوظة © 2026/);
assert.match(screen, /المكتبات الخارجية المستخدمة في المشروع/);
assert.doesNotMatch(screen, /رقم الهاتف وWhatsApp غير مضبوطين بعد/);

const supportDialogs = [...screen.matchAll(/title = \{ Text\("دعم مفكرة أنوار"/g)];
const ownershipDialogs = [...screen.matchAll(/title = \{ Text\("الملكية الفكرية وهوية المطوّر"/g)];
assert.equal(supportDialogs.length, 1, "There must be one dedicated support dialog.");
assert.equal(ownershipDialogs.length, 1, "There must be one dedicated ownership dialog.");

assert.match(gradle, /applicationId = "com\.anwar\.mofakira"/);
const versionCode = Number(gradle.match(/val officialGoldenVersionCode = (\d+)/)?.[1] ?? 0);
const versionCodeAssignment = gradle.match(/versionCode = officialGoldenVersionCode/);
const versionName = gradle.match(/versionName = "([^"]+)"/)?.[1] ?? "";
assert.ok(Number.isSafeInteger(versionCode) && versionCode >= 49 && versionCodeAssignment,
  "The signed release must use the single official Golden versionCode source above the published build.");
assert.match(versionName, /^\d+\.\d+\.\d+$/,
  "The Android release versionName must use semantic versioning.");
assert.match(gradle, /keyAlias = "anwar-release"/);

console.log("Native support, ownership identity, contact links, and release identity checks passed.");

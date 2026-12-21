import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [main, home, manifest, activity, content, icon] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeProjectInfoActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeProjectInfoContent.kt"),
  read("android/app/src/main/res/drawable/ic_project_info.xml")
]);

const has = (source, value, label = value) =>
  assert.ok(source.includes(value), "Missing native project-info contract: " + label);

has(main, "onOpenProjectInfo = { open(NativeProjectInfoActivity::class.java) }");
has(home, "onOpenProjectInfo: () -> Unit");
has(home, "Icons.Filled.Info");
has(home, 'HomeServiceItem("رسالة المشروع والدعم", Icons.Filled.Info)');
has(home, "onOpenProjectInfo()");
has(home, "Moroccan five-point star");
has(manifest, 'android:name=".NativeProjectInfoActivity"');
const activityStart = manifest.indexOf('android:name=".NativeProjectInfoActivity"');
const activityEnd = manifest.indexOf("/>", activityStart);
assert.ok(activityStart >= 0 && activityEnd > activityStart, "native project information activity is registered");
assert.match(manifest.slice(activityStart, activityEnd), /android:exported="false"/);

has(activity, "class NativeProjectInfoActivity : ComponentActivity()");
has(activity, "NativeProjectInfoScreen(");
has(activity, "ClipboardManager");
has(activity, "Intent.ACTION_VIEW");
has(activity, "Intent.ACTION_DIAL");
has(activity, "NativeProjectInfoContent.WHATSAPP_URL");
has(activity, "NativeProjectInfoContent.DIAL_URI");
has(activity, "FLAG_SECURE");
has(activity, "R.drawable.ic_project_info");

has(content, "مفكرة أنوار مشروع مستقل");
has(content, "لن أحجب عنك أي أداة أو ميزة");
has(content, "رهينة الدفع");
has(content, "Anouar Oumlili");
has(content, "Mofakira Anouar is an independent project");
has(content, "I will never withhold any tool or feature");
has(content, "WhatsApp and Phone:");
has(content, "+212 705 094 082");
has(content, "AES-256-GCM");
has(content, "Android Keystore");
has(content, "PBKDF2-HMAC-SHA256");
has(content, "600,000");
has(content, "NativeSecurityRuntimeInstrumentedTest.kt");
assert.doesNotMatch(content, /1,936|45\/45|13\/13/,
  "web-only security counters must not be presented as Android results");

has(icon, 'android:strokeColor="#006233"');
has(icon, 'android:strokeColor="#D5AF61"');
has(icon, "M12,2.2");
has(icon, "M12,21.7");
assert.ok((content.match(/NativeProjectInfoLink\(/g) || []).length >= 4,
  "the screen links to inspectable native implementation and ownership evidence");

console.log("PASS: the native home has a dedicated Moroccan star-and-book entry, a bilingual project support screen, and Android-only privacy evidence.");

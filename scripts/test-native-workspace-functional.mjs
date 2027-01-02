import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const gradle = read("android/app/build.gradle.kts");
const workspace = read("android/app/src/main/java/com/anwar/mofakira/NativePersonalWorkspaceActivity.kt");
const home = read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt");
const notebook = read("android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt");
const epub = read("android/app/src/main/java/com/anwar/mofakira/NativeEpubExporter.kt");
const automation = read("android/app/src/main/java/com/anwar/mofakira/NativeLocalAutomationActivity.kt");
const reminders = read("android/app/src/main/java/com/anwar/mofakira/NativeLocalReminder.kt");
const updater = read("android/app/src/main/java/com/anwar/mofakira/AppUpdateManager.kt");
const main = read("android/app/src/main/java/com/anwar/mofakira/MainActivity.kt");
const releaseWorkflow = read(".github/workflows/android-release.yml");
const buildWorkflow = read(".github/workflows/build-anwar-android.yml");

assert.match(gradle, /applicationId\s*=\s*"com\.anwar\.mofakira"/, "production application identity must stay fixed");
assert.match(gradle, /val officialGoldenVersionCode = \d+/);
assert.match(gradle, /versionCode\s*=\s*officialGoldenVersionCode/);
assert.match(gradle, /versionName\s*=\s*"\d+\.\d+\.\d+"/);
assert.ok(Number(gradle.match(/val officialGoldenVersionCode = (\d+)/)?.[1] ?? 0) > 0,
  "the production update must retain a positive installable versionCode");
assert.match(manifest, /NativeLocalAutomationActivity[\s\S]*?android:exported="false"/);
assert.match(manifest, /NativeLocalReminderRescheduleReceiver[\s\S]*?android:exported="false"/);
assert.match(manifest, /android\.intent\.action\.BOOT_COMPLETED/);
assert.match(manifest, /android\.intent\.action\.TIMEZONE_CHANGED/);
assert.match(manifest, /android\.permission\.POST_NOTIFICATIONS/);

assert.match(workspace, /PAGE_SYNC -> destination\.putExtra\(NativeNotebookActivity\.EXTRA_OPEN_DEVICE_TRANSFER_AFTER_AUTH/);
assert.match(workspace, /PAGE_AUTOMATION[\s\S]*?NativeLocalAutomationActivity::class\.java/);
assert.match(workspace, /متاح الآن — نقل مشفر يدوي/);
assert.match(workspace, /ليست مزامنة تلقائية ثنائية الاتجاه/);
assert.match(workspace, /متاح الآن — تذكير يومي محلي/);
assert.match(workspace, /متاح الآن — PDF و EPUB ونسخة الإنقاذ/);
assert.match(home, /النقل المشفر بين الأجهزة/);

assert.match(notebook, /private fun shareEncryptedBackupToDevice\(\)/);
assert.match(notebook, /encryptPortableBackup\(passwordForWorker, snapshotNotes\)/);
assert.match(notebook, /Anwar-Portable-Backup-Export/);
assert.match(notebook, /Anwar-Portable-Backup-Import/);
assert.match(notebook, /FileProvider\.getUriForFile/);
assert.match(notebook, /Intent\.ACTION_SEND/);
assert.match(notebook, /ClipData\.newUri/);
assert.match(notebook, /REQUEST_DEVICE_TRANSFER/);
assert.match(notebook, /private fun exportNativeBookEpub\(/);
assert.match(notebook, /NativeEpubExporter\.build/);
assert.match(notebook, /application\/epub\+zip/);
assert.match(notebook, /persistNativeBookEpub\(/);
assert.match(notebook, /NativeEpubExporter\.validate\(readBack\)/);

assert.match(epub, /ZipEntry\.STORED/);
assert.match(epub, /META-INF\/container\.xml/);
assert.match(epub, /page-progression-direction/);
assert.ok(epub.includes('dir=\\\"rtl\\\"'), "EPUB navigation and chapters must declare RTL");
assert.match(epub, /private fun xml\(/);
assert.match(epub, /UUID\.randomUUID\(\)/);
assert.match(epub, /fun validate\(/);
assert.match(epub, /dcterms:modified/);
assert.match(epub, /SimpleDateFormat\("yyyy-MM-dd/);
assert.match(epub, /TimeZone\.getTimeZone\("UTC"\)/);
assert.match(notebook, /finally \{[\s\S]*?readBack\?\.fill\(0\)[\s\S]*?bytes\.fill\(0\)/);
assert.match(notebook, /REQUEST_BOOK_PDF_EXPORT\) \{ pendingBookPdf\?\.fill\(0\); pendingBookPdf = null \}/);
const destroyBlock = notebook.slice(notebook.indexOf("override fun onDestroy()"), notebook.indexOf("private fun showEncryptedBackupMenu"));
assert.match(destroyBlock, /pendingBookPdf\?\.fill\(0\)/);
assert.match(destroyBlock, /pendingBookEpub\?\.fill\(0\)/);

assert.match(reminders, /AES\/GCM\/NoPadding/);
assert.match(reminders, /AndroidKeyStore/);
assert.match(reminders, /APPEND_OR_REPLACE/);
assert.match(reminders, /anwar-local-daily-reminder/);
assert.match(reminders, /NativeLocalReminderRescheduleReceiver/);
assert.match(automation, /TimePickerDialog/);
assert.match(automation, /POST_NOTIFICATIONS/);
assert.match(automation, /NativeLocalReminderScheduler\.saveAndSchedule/);
assert.match(automation, /إيقاف التذكير/);
assert.match(reminders, /object NativeReminderNotification/);
assert.match(reminders, /getNotificationChannel\(CHANNEL_ID\)/);
assert.match(reminders, /IMPORTANCE_NONE/);
assert.match(automation, /NativeReminderNotification\.areEnabled/);
assert.match(automation, /ACTION_APP_NOTIFICATION_SETTINGS/);
assert.match(automation, /override fun onResume\(\)/);
assert.doesNotMatch(reminders, /HttpURLConnection|OkHttpClient|Socket\(/, "local reminders must not add network behavior");

assert.match(main, /AppUpdateManager\(this\)\.also\s*\{\s*it\.start\(\)\s*\}/);
assert.match(updater, /PRODUCTION_PACKAGE/);
assert.match(updater, /LATEST_RELEASE_URL/);
assert.match(updater, /sha256/);
assert.match(updater, /showAvailableUpdateDialog/);
assert.match(releaseWorkflow, /workflow_run/);
assert.match(releaseWorkflow, /ANWAR_RELEASE_PASSWORD/);
assert.match(releaseWorkflow, /mofakira-anwar-update\.json/);
assert.match(releaseWorkflow, /--latest/);
assert.match(buildWorkflow, /node scripts\/test-native-workspace-functional\.mjs/);

console.log("Native workspace checks passed: authenticated encrypted transfer, EPUB 3 RTL export and validation, Keystore-encrypted local daily reminder, native page routes, fixed package identity, and the signed in-app update/release chain.");

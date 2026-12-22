import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(resolve(root, path), "utf8");

const [
  manifest, app, ledger, prayerVault, prayerSettings, scheduler, receiver,
  deliveryPolicy, playback, boot, worker, media, anouarX, mediaTest,
  prayerVaultTest, deliveryTest, appWindowTest, prayerMigrationTest, securityDoc,
  clockStore, clockActivity, clockStoreTest, tasbih
] = await Promise.all([
  read("android/app/src/main/AndroidManifest.xml"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeSecurityApplication.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeShadowLedger.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativePrayerSettingsVault.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/PrayerSettings.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerAlarmScheduler.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerAlarmReceiver.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerAlarmDeliveryPolicy.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/playback/AdhanPlaybackService.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/alarm/BootReceiver.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/alarm/PrayerRefreshWorker.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/playback/NativeMediaService.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeAnouarXActivity.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/NativeShadowLedgerInstrumentedTest.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/NativePrayerSettingsVaultInstrumentedTest.kt"),
  read("android/app/src/test/java/com/anwar/mofakira/alarm/PrayerAlarmDeliveryPolicyTest.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/NativeAppWideSecurityInstrumentedTest.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/NativePrayerSettingsMigrationInstrumentedTest.kt"),
  read("android/NATIVE-ANDROID-ALL-SURFACES-SECURITY.md"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockStore.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockActivity.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/NativeProsodyClockStoreInstrumentedTest.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt")
]);

const [homeActionSource, clockActionSource] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockScreen.kt")
]);
for (const callback of [
  "onLockApp", "onToggleServices", "onOpenArchive", "onOpenRadio",
  "onToggleDarkMode", "onOpenNativeWriting", "onOpenWritingTools",
  "onOpenSelfEvolution", "onOpenQuran", "onOpenLessons", "onOpenUpdates",
  "onOpenPrayer", "onOpenTasbih", "onOpenAdhkar", "onOpenLibrary",
  "onOpenProsodyClock"
]) {
  assert.ok(homeActionSource.includes(callback), "home action contract is missing " + callback);
}
for (const callback of [
  "onBack", "onSelectMeter", "onSelectStation", "onNext", "onPrevious",
  "onPlayPause", "onReset", "onToggleAutoJump", "onSelectPause",
  "showGuide", "showMeters"
]) {
  assert.ok(clockActionSource.includes(callback) || read("android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockActivity.kt").then(source => source.includes(callback)), "clock action contract is missing " + callback);
}

const [
  evolutionActivity, evolutionEngine, evolutionWorkspace, usageLedger,
  evolutionUsageTest, evolutionWorkspaceTest, evolutionUnitTest, shadowLedger
] = await Promise.all([
  read("android/app/src/main/java/com/anwar/mofakira/NativeSelfEvolutionActivity.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/SelfEvolutionEngine.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeEvolutionWorkspace.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeScreenUsageLedger.kt"),
  read("android/app/src/androidTest/java/com/anwar/mofakira/NativeEvolutionUsageEncryptionInstrumentedTest.kt"),
  read("android/app/src/test/java/com/anwar/mofakira/NativeEvolutionWorkspaceTest.kt"),
  read("android/app/src/test/java/com/anwar/mofakira/SelfEvolutionEngineTest.kt"),
  read("android/app/src/main/java/com/anwar/mofakira/NativeShadowLedger.kt")
]);

// The autonomous lab records no document content, encrypts its Activity usage
// counters in the shared AES-GCM store, and refuses plaintext fallback.
assert.match(app, /NativeScreenUsageLedger\.onActivityResumed/);
assert.match(app, /NativeScreenUsageLedger\.onActivityPaused/);
assert.match(usageLedger, /AnwarEncryptedStore\.read\(context, NAMESPACE\)/);
assert.match(usageLedger, /AnwarEncryptedStore\.write\(context, NAMESPACE, serialized\)/);
assert.match(usageLedger, /AnwarEncryptedStore\.read\(context, NAMESPACE\) != serialized/);
assert.match(usageLedger, /EVOLUTION_USAGE_STORAGE_REJECTED/);
assert.match(usageLedger, /MAX_SCREEN_IDS = 32/);
assert.doesNotMatch(usageLedger, /getSharedPreferences\(PREFS/);
assert.doesNotMatch(usageLedger, /fetch\s*\(|HttpURLConnection|WebSocket|navigator|WebView/);
assert.match(shadowLedger, /EVOLUTION_USAGE_STORAGE_REJECTED/);
assert.match(evolutionUsageTest, /legacyUsageCountersAreEncryptedBeforePlaintextCleanup/);
assert.match(evolutionUsageTest, /screenUsageSnapshotIsEncryptedAndTamperFailurePreservesOriginalEnvelope/);
assert.match(evolutionUsageTest, /damaged encrypted snapshot must remain untouched/);
assert.match(evolutionActivity, /ExperienceAuditCard/);
assert.match(evolutionActivity, /KnowledgeShelfCard/);
assert.match(evolutionActivity, /Dispatchers\.IO/);
assert.match(evolutionActivity, /NativeEvolutionKnowledgeBase\.software/);
assert.match(evolutionEngine, /NativeExperienceAuditor\.audit\(usageSignals\)/);
assert.match(evolutionEngine, /workstream = revisedCandidate\.workstream/);
assert.match(evolutionEngine, /"security" -> listOf/);
assert.match(evolutionEngine, /"clocks" -> listOf/);
assert.match(evolutionEngine, /"design" -> listOf/);
assert.match(evolutionEngine, /"engineering" -> listOf/);
assert.match(evolutionWorkspace, /val actions: List<ActionProfile>/);
assert.match(evolutionWorkspace, /48dp/);
assert.match(evolutionWorkspace, /"OpenFOAM"/);
assert.match(evolutionWorkspace, /"Blender"/);
assert.match(evolutionWorkspace, /"FreeCAD"/);
assert.match(evolutionWorkspace, /"Penpot"/);
assert.match(evolutionWorkspace, /"KiCad"/);
assert.match(evolutionWorkspace, /"OpenModelica"/);
assert.match(evolutionWorkspace, /الفيزياء|محاكاة/);
assert.match(evolutionWorkspaceTest, /sourceBackedActionCatalogIncludesHomeRoutesAndClockControls/);
assert.match(evolutionUnitTest, /userIdeasAreRoutedToSecurityClockDesignAndEngineeringWorkstreams/);

 // One application-level policy covers every native Activity, not a short list
// of manually secured screens.
assert.match(manifest, /android:name="\.NativeSecurityApplication"/);
assert.match(manifest, /android\.permission\.HIDE_OVERLAY_WINDOWS/);
assert.match(app, /registerActivityLifecycleCallbacks/);
assert.match(app, /onActivityCreated\(activity: Activity/);
assert.match(app, /onActivityStarted\(activity: Activity/);
assert.match(app, /onActivityResumed\(activity: Activity/);
assert.match(app, /FLAG_SECURE/);
assert.match(app, /setHideOverlayWindows\(true\)/);
assert.match(app, /filterTouchesWhenObscured = true/);
assert.match(app, /NativeShadowLedger\.verifyOrInitialize\(applicationContext\)/);

// Exported component review: only the launcher, the validated AnouarX content
// entry, and the trusted MediaSession service are intentionally exported.
const componentTags = [...manifest.matchAll(/<(activity|service|receiver|provider)\b([^>]*)>/g)];
assert.ok(componentTags.length >= 15, "manifest component inventory must remain comprehensive");
const exported = [];
for (const [, kind, attributes] of componentTags) {
  const name = attributes.match(/android:name="([^"]+)"/)?.[1];
  const value = attributes.match(/android:exported="(true|false)"/)?.[1];
  assert.ok(name && value, "each declared Android component needs an explicit name and exported boundary");
  if (value === "true") exported.push(kind + ":" + name);
}
assert.deepEqual(
  exported.sort(),
  [
    "activity:.NativeAnouarXActivity",
    "activity:.NativeAppGateActivity",
    "service:.playback.NativeMediaService"
  ].sort(),
  "unexpected Android entry point was exported"
);
assert.match(manifest, /android:allowBackup="false"/);
assert.match(manifest, /android:usesCleartextTraffic="false"/);
assert.match(tasbih, /setIsStrongBoxBacked\(true\)/);
assert.match(tasbih, /StrongBoxUnavailableException/);
assert.match(tasbih, /Cipher\.getInstance\("AES\/GCM\/NoPadding"\)/);
assert.doesNotMatch(tasbih, /preferences\.edit\(\)\.putString\(STATE_KEY, json\.toString\(\)\)/);
assert.doesNotMatch(manifest, /ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION|ACCESS_BACKGROUND_LOCATION/);

// The adhan has an independent, encrypted settings/calendar boundary.
assert.match(prayerVault, /AES\/GCM\/NoPadding/);
assert.match(prayerVault, /AndroidKeyStore/);
assert.match(prayerVault, /KEY_ALIAS = "anwar_prayer_settings_aes_gcm_v2"/);
assert.match(prayerVault, /PREFERENCES_NAME = "anwar_prayer_private_v2"/);
assert.match(prayerVault, /cipher\.updateAAD\(aad\(\)\)/);
assert.match(prayerVault, /setKeySize\(256\)/);
assert.match(prayerVault, /setIsStrongBoxBacked\(true\)/);
assert.match(prayerVault, /StrongBoxUnavailableException/);
assert.match(prayerVault, /read\(\) == plaintext/);
assert.match(prayerVault, /LEGACY_SNAPSHOT_FIELD/);
assert.match(prayerVault, /preferencesToJson\(legacyPreferences\.all\)/);
assert.match(prayerVault, /legacyPreferences\.edit\(\)\.clear\(\)\.commit\(\)/);
assert.match(prayerVault, /@Synchronized\s+fun read\(context: Context\)/);
assert.match(prayerVault, /@Synchronized\s+fun write\(context: Context, plaintext: String\)/);
assert.match(prayerVault, /if \(previous != null\) read\(\)/);
assert.match(prayerVault, /AnwarEncryptedStore\.remove\(context, LEGACY_NAMESPACE\)/);
assert.match(prayerSettings, /PrayerSettingsVault\.read\(context\)/);
assert.match(prayerSettings, /PrayerSettingsVault\.write\(context/);
assert.doesNotMatch(prayerSettings, /AnwarEncryptedStore|SharedPreferences/);

// Exact AlarmClock is required for the background foreground-service exemption.
// Same-day late delivery remains accepted; yesterday's events are rejected.
assert.match(scheduler, /setAlarmClock/);
assert.doesNotMatch(scheduler, /setAndAllowWhileIdle/);
assert.match(scheduler, /Precise background adhan is waiting for Android Alarms and reminders access/);
assert.match(scheduler, /canScheduleExactAlarms\(\)/);
assert.match(scheduler, /NativeShadowLedger\.record/);
assert.doesNotMatch(receiver, /MAX_LATE_MS|10 \* 60 \* 1000/);
assert.match(receiver, /PrayerAlarmDeliveryPolicy\.shouldDeliver/);
assert.match(receiver, /goAsync\(\)/);
assert.match(receiver, /pending\.finish\(\)/);
assert.match(receiver, /AnwarPrayerAlarmReceiver/);
assert.match(playback, /AnwarAdhanEventMarker/);
assert.match(playback, /prepared\.start\(\)[\s\S]*?Thread\(/);
assert.doesNotMatch(scheduler, /AlarmClock scheduled: \$\{eventId\} at \$\{selectedTime\}/);
assert.doesNotMatch(playback, /Preparing local adhan audio for \$prayerName/);
assert.match(receiver, /PRAYER_SETTINGS_REJECTED/);
assert.match(receiver, /PRAYER_PLAYBACK_REJECTED/);
assert.match(deliveryPolicy, /eventDate == today && eventDate == scheduledDay/);
assert.match(deliveryPolicy, /lastFired == eventId/);
assert.match(deliveryPolicy, /EARLY_TOLERANCE_MS/);
assert.match(playback, /VoiceCache\.cachedFile\(this, config\.voiceKey\)/);
assert.match(playback, /prepared\.start\(\)/);
assert.match(playback, /PrayerSettings\.setLastFired\(appContext, eventId\)/);
assert.doesNotMatch(playback, /https?:\/\/|HttpURLConnection|URL\(/);
assert.match(boot, /PrayerSettings\.read\(context\)/);
assert.match(boot, /PRAYER_SETTINGS_REJECTED/);
assert.match(worker, /PRAYER_SCHEDULE_REJECTED/);
assert.doesNotMatch(scheduler + receiver + boot + worker + playback, /LocationManager|ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION/);

// The trusted media service still exposes only trusted controllers, and its
// saved media queue is encrypted at rest.
assert.match(media, /controllerInfo\.isTrusted/);
assert.match(media, /AnwarEncryptedStore\.readPreferencesJson/);
assert.match(media, /AnwarEncryptedStore\.write/);
assert.match(media, /AnwarEncryptedStore\.remove/);
assert.doesNotMatch(media, /getSharedPreferences\(PREFS/);

// The externally exported AnouarX file entry validates content URI shape,
// wrapper format, envelope cryptography and payload before accepting bytes.
assert.match(anouarX, /isAllowedDocumentUri/);
assert.match(anouarX, /EXTERNAL_DOCUMENT_REJECTED/);
assert.match(anouarX, /validateWrapper/);
assert.match(anouarX, /validateEnvelope/);
assert.match(anouarX, /validatePayload/);

// Runtime tests cover app-wide windows, isolated encryption and the adhan chain.
for (const token of [
  "changedMacIsDetectedAndNeverSilentlyReinitialized",
  "missingKeystoreKeyIsNotReplacedWithANewIdentity",
  "concurrentNativeEventsKeepOneValidSequence"
]) assert.ok(mediaTest.includes(token), "missing shadow-ledger runtime test: " + token);
for (const token of [
  "localPrayerSettingsUseTheirOwnNonExportableKeystoreKey",
  "prayerEnvelopeCannotBeMovedToAnotherSettingsFile",
  "damagedPrayerEnvelopeCannotBeSilentlyOverwritten"
]) assert.ok(prayerVaultTest.includes(token), "missing adhan-vault runtime test: " + token);
for (const token of [
  "delayedAlarmStillPlaysOnItsLocalPrayerDay",
  "delayedAlarmIsRejectedAfterLocalMidnight",
  "duplicatePrayerEventIsRejected"
]) assert.ok(deliveryTest.includes(token), "missing prayer delivery policy test: " + token);
assert.match(appWindowTest, /FLAG_SECURE/);
assert.match(appWindowTest, /filterTouchesWhenObscured/);
assert.ok(prayerMigrationTest.includes("conflictingLegacyPrayerPreferencesAreEncryptedBeforePlaintextCleanup"));
assert.ok(prayerMigrationTest.includes("_legacy_shared_preferences_snapshot"));
assert.ok(prayerMigrationTest.includes("oldPrefs.all.isEmpty()"));
assert.match(securityDoc, /## 1\. نافذة التطبيق وكل الشاشات/);
assert.match(securityDoc, /## 4\. عزل الأذان/);
assert.match(securityDoc, /لا يطلب GPS/);
assert.match(securityDoc, /حدود التشغيل الواقعية/);
assert.match(clockStore, /AnwarEncryptedStore\.readPreferencesJson/);
assert.match(clockStore, /AnwarEncryptedStore\.write/);
assert.match(clockStore, /parseState/);
assert.match(clockStore, /archiveRemainingLegacyPreferences/);
assert.match(clockActivity, /NativeProsodyClockStore\.read\(this, catalog\)/);
assert.match(clockActivity, /NativeProsodyClockStore\.write\(applicationContext, catalog, latest\)/);
assert.doesNotMatch(clockActivity, /getSharedPreferences|SharedPreferences/);
assert.match(clockStoreTest, /legacyClockPreferencesAreEncryptedBeforePlaintextCleanup/);
assert.match(clockStoreTest, /damagedEncryptedClockStateCannotBeOverwritten/);

console.log("PASS: all native Activity windows, exported component allowlist, isolated adhan vault, local same-day delivery, trusted media and external AnouarX document gates.");

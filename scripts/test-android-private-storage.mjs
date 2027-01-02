import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const secure = read('android/app/src/main/java/com/anwar/mofakira/AnwarEncryptedStore.kt');
const adhkar = read('android/app/src/main/java/com/anwar/mofakira/NativeAdhkarActivity.kt');
const prayer = read('android/app/src/main/java/com/anwar/mofakira/PrayerSettings.kt');
const prayerVault = read('android/app/src/main/java/com/anwar/mofakira/NativePrayerSettingsVault.kt');
const tasbih = read('android/app/src/main/java/com/anwar/mofakira/NativeTasbihActivity.kt');
const tasbihCipher = read('android/app/src/main/java/com/anwar/mofakira/NativeTasbihStateCipher.kt');
const notebook = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt');
const notebookRepository = read('android/app/src/main/java/com/anwar/mofakira/AndroidNativeNotebookRepository.kt');
const prayerActivity = read('android/app/src/main/java/com/anwar/mofakira/NativePrayerActivity.kt');
const gradle = read('android/app/build.gradle.kts');

assert.match(secure, /KeyStore\.getInstance\("AndroidKeyStore"\)/, 'private data key is held by Android Keystore');
assert.match(secure, /Cipher\.getInstance\("AES\/GCM\/NoPadding"\)/, 'private preference values use authenticated AES-GCM');
assert.match(secure, /\.setKeySize\(256\)/, 'the Keystore key is 256 bits');
assert.match(secure, /aad = namespace\.toByteArray[\s\S]*?cipher\.updateAAD\(aad\)/, 'encrypted records are bound to their namespace');
assert.match(secure, /plaintext\.fill\(0\)/, 'decrypted temporary plaintext bytes are cleared');
assert.match(secure, /ciphertext\.fill\(0\)/, 'temporary ciphertext buffers are cleared');
assert.match(secure, /iv\.fill\(0\)/, 'temporary initialization vectors are cleared');
assert.match(secure, /aad\?\.fill\(0\)/, 'temporary authenticated-data bytes are cleared');
assert.match(secure, /if \(read\(context, namespace\) != plaintext\)/, 'writes are read back and verified');
const singleMigration = secure.slice(secure.indexOf('fun readOrMigrate'), secure.indexOf('fun readPreferencesJson'));
const firstMigrationPath = singleMigration.slice(singleMigration.indexOf('val plaintext = legacy.getString'));
assert.ok(firstMigrationPath.indexOf('write(context, namespace, plaintext)') <
  firstMigrationPath.indexOf('if (read(context, namespace) != plaintext)') &&
  firstMigrationPath.indexOf('if (read(context, namespace) != plaintext)') <
  firstMigrationPath.indexOf('legacy.edit().remove(legacyKey).commit()'),
  'legacy adhkar text is removed only after encrypted replacement verification');
const multiMigration = secure.slice(secure.indexOf('fun readPreferencesJson'), secure.indexOf('private fun preferencesToJson'));
const firstPreferencesMigrationPath = multiMigration.slice(multiMigration.indexOf('if (legacy.all.isEmpty()) return null'));
assert.ok(firstPreferencesMigrationPath.indexOf('write(context, namespace, plaintext)') <
  firstPreferencesMigrationPath.indexOf('if (read(context, namespace) != plaintext)') &&
  firstPreferencesMigrationPath.indexOf('if (read(context, namespace) != plaintext)') <
  firstPreferencesMigrationPath.indexOf('legacy.edit().clear().commit()'),
  'legacy prayer preferences are cleared only after encryption verification');

assert.match(adhkar, /AnwarEncryptedStore\.readOrMigrate/, 'personal adhkar migrate into encrypted storage');
assert.match(adhkar, /AnwarEncryptedStore\.write/, 'personal adhkar updates are encrypted');
assert.doesNotMatch(adhkar, /preferences\.edit\(\)\.putString\(KEY_ENTRIES/,
  'personal adhkar are no longer written as plaintext preferences');
assert.match(adhkar, /storageAvailable = false/, 'storage failures block further edits instead of replacing unreadable records');
assert.match(adhkar, /FLAG_SECURE/, 'personal adhkar are hidden from screenshots and recent-app previews');
assert.match(prayerActivity, /FLAG_SECURE/, 'native prayer settings and schedule are hidden from screenshots and recent-app previews');
assert.match(tasbihCipher, /Cipher\.getInstance\("AES\/GCM\/NoPadding"\)/, 'native tasbih state uses authenticated encryption');
assert.match(tasbihCipher, /setIsStrongBoxBacked\(true\)/, 'new tasbih keys prefer StrongBox when available');
assert.match(tasbihCipher, /StrongBoxUnavailableException/, 'tasbih key generation retains fallback support on devices without StrongBox');
assert.match(tasbihCipher, /cipher\.updateAAD\(aad\)/, 'Tasbih V2 binds the encrypted state to its preferences context');
assert.match(tasbihCipher, /MAGIC_V2/, 'new Tasbih writes use the authenticated V2 envelope');
assert.match(tasbih, /preferences\.getString\(NativeTasbihStateCipher\.STATE_KEY, null\)/, 'tasbih loads only its encrypted state envelope');
assert.match(tasbih, /putString\(NativeTasbihStateCipher\.STATE_KEY, encrypted\)/, 'tasbih persists only the encrypted state envelope');

assert.match(prayer, /PrayerSettingsVault\.read\(context\)/, 'prayer settings and schedules load from the dedicated encrypted adhan vault');
assert.match(prayer, /PrayerSettingsVault\.write\(context/, 'prayer settings and schedule updates use the dedicated encrypted adhan vault');
assert.doesNotMatch(prayer, /AnwarEncryptedStore|SharedPreferences/,
  'native prayer settings no longer share the general memo storage API');
assert.match(prayerVault, /TRANSFORMATION = "AES\/GCM\/NoPadding"/, 'the adhan settings use authenticated AES-GCM');
assert.match(prayerVault, /Cipher\.getInstance\(TRANSFORMATION\)/, 'the adhan vault uses its fixed AES-GCM transformation');
assert.match(prayerVault, /KEY_ALIAS = "anwar_prayer_settings_aes_gcm_v2"/, 'the adhan settings have their own Android Keystore key');
assert.match(prayerVault, /PREFERENCES_NAME = "anwar_prayer_private_v2"/, 'the adhan settings have their own private store');
assert.match(prayerVault, /setIsStrongBoxBacked\(true\)/, 'StrongBox is preferred where available for the adhan key');
assert.match(prayerVault, /_legacy_shared_preferences_snapshot/, 'conflicting legacy adhan preferences are preserved encrypted');
assert.match(prayerVault, /legacyPreferences\.edit\(\)\.clear\(\)\.commit\(\)/, 'legacy plaintext is cleared after the new encrypted migration verifies');

assert.match(notebook, /FLAG_SECURE/, 'native notebook screens are protected from screenshots and recent-app previews');
assert.match(notebook, /BIOMETRIC_STRONG[\s\S]*?DEVICE_CREDENTIAL/, 'Android 11+ accepts strong biometrics or the system device credential');
assert.match(notebook, /setAllowedAuthenticators\(authenticators\)/, 'the system authentication prompt is explicitly configured');
assert.match(notebook, /REQUEST_DEVICE_UNLOCK/, 'older Android versions use system device credential confirmation');
assert.match(notebook, /authenticationRequiredOnResume = true/, 'leaving the foreground marks the notebook as requiring authentication again');
assert.match(notebook, /notes\.clear\(\)/, 'private note models are cleared from the active screen on relock');
assert.match(notebookRepository, /private inline fun <T> withDecryptedState/);
assert.match(notebookRepository, /plain\.fill\(0\)/, 'primary notebook plaintext buffers are cleared after load and save');
assert.match(notebookRepository, /decryptedBuffers\.forEach \{ it\.fill\(0\) \}/, 'save verification buffers are cleared');
assert.match(notebookRepository, /envelope\.fill\(0\)/, 'decoded notebook envelopes are cleared');
assert.match(notebookRepository, /iv\?\.fill\(0\)/, 'notebook IV buffers are cleared');
assert.match(notebookRepository, /ciphertext\?\.fill\(0\)/, 'notebook ciphertext buffers are cleared');
assert.match(notebookRepository, /verifiedBackup\.fill\(0\)/, 'migration verification buffers are cleared');

assert.match(notebook, /externalActivityPending = true[\s\S]*?REQUEST_EXPORT/, 'the encrypted backup file picker is not mistaken for an app-background lock');
assert.match(gradle, /androidx\.biometric:biometric:1\.1\.0/, 'AndroidX Biometric is included');

console.log('Android private-storage encryption, safe migration, and device re-authentication checks passed.');

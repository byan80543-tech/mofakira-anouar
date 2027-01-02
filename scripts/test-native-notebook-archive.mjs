import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const activity = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookActivity.kt');
const portableCrypto = read('android/app/src/main/java/com/anwar/mofakira/NativePortableArchiveCrypto.kt');
const cryptoTests = read('android/app/src/androidTest/java/com/anwar/mofakira/NativePortableArchiveCryptoInstrumentedTest.kt');
const notebookViewModel = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookViewModel.kt');
const codec = read('android/app/src/main/java/com/anwar/mofakira/NativeNotebookCodec.kt');
const sharedNotebookModels = read('android/shared-core/src/commonMain/kotlin/com/anwar/shared/core/NotebookModels.kt');
const test = read('scripts/test-native-notebook.mjs');
const gradle = read('android/app/build.gradle.kts');
const workflow = read('.github/workflows/build-anwar-android.yml');

const password = 'Portable-Notebook-2026';
const plaintext = JSON.stringify({
  notes: [{
    id: 'legacy-poem-1',
    title: 'قصيدة محفوظة',
    type: 'poem',
    html: '<div>بيت أول</div><div>بيت ثانٍ</div>',
    pin: true,
    ts: 1763400000000,
    font: 'Amiri',
    size: 20,
    paper: 'poetry',
    history: [{
      title: 'مسودة سابقة',
      type: 'poem',
      html: '<div>مسودة</div>',
      ts: 1763300000000,
      font: 'Amiri',
      size: 20,
      paper: 'plain'
    }]
  }],
  customAdhkar: [],
  theme: '',
  palette: 'blue',
  wallColor: 'mist',
  paperColor: 'white',
  days: [],
  preferences: {}
});

// Pin the historical v1 AES-GCM wire contract independently of the Kotlin
// implementation. The Android instrumentation test opens this exact contract.
function legacyAad(envelope) {
  return Buffer.from([
    envelope.format,
    envelope.version,
    envelope.kdf,
    envelope.cipher,
    envelope.iterations,
    envelope.salt
  ].join('|'), 'utf8');
}
function makeLegacyEnvelope(passwordText, value) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const saltText = salt.toString('base64');
  const envelope = {
    format: 'anwar-vault',
    version: 1,
    kdf: 'PBKDF2-HMAC-SHA-256',
    iterations: 600000,
    cipher: 'AES-256-GCM',
    salt: saltText,
    iv: iv.toString('base64')
  };
  const key = pbkdf2Sync(Buffer.from(passwordText, 'utf8'), salt, envelope.iterations, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(legacyAad(envelope));
  const encrypted = Buffer.concat([
    cipher.update(value, 'utf8'),
    cipher.final(),
    cipher.getAuthTag()
  ]);
  key.fill(0);
  salt.fill(0);
  iv.fill(0);
  envelope.ciphertext = encrypted.toString('base64');
  encrypted.fill(0);
  return envelope;
}
function decryptLegacyEnvelope(passwordText, envelope) {
  assert.equal(envelope.format, 'anwar-vault');
  assert.equal(envelope.version, 1);
  assert.equal(envelope.kdf, 'PBKDF2-HMAC-SHA-256');
  assert.equal(envelope.iterations, 600000);
  assert.equal(envelope.cipher, 'AES-256-GCM');
  const encrypted = Buffer.from(envelope.ciphertext, 'base64');
  assert.ok(encrypted.length >= 16);
  const tag = encrypted.subarray(encrypted.length - 16);
  const data = encrypted.subarray(0, encrypted.length - 16);
  const salt = Buffer.from(envelope.salt, 'base64');
  const key = pbkdf2Sync(Buffer.from(passwordText, 'utf8'), salt, envelope.iterations, 32, 'sha256');
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
    decipher.setAAD(legacyAad(envelope));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } finally {
    key.fill(0);
    salt.fill(0);
    encrypted.fill(0);
  }
}
const historicalEnvelope = makeLegacyEnvelope(password, plaintext);
assert.equal(
  decryptLegacyEnvelope(password, historicalEnvelope),
  plaintext,
  'the historical PBKDF2/AES-GCM envelope retains its exact authenticated metadata contract'
);
const tamperedBytes = Buffer.from(historicalEnvelope.ciphertext, 'base64');
tamperedBytes[0] ^= 0x01;
assert.throws(
  () => decryptLegacyEnvelope(password, { ...historicalEnvelope, ciphertext: tamperedBytes.toString('base64') }),
  /authenticate|Unsupported state|unable to authenticate/i,
  'tampered historical ciphertext must fail authentication'
);
tamperedBytes.fill(0);

// The ordinary Golden portable export must use Argon2id v1.3, while its reader
// retains the old PBKDF2 envelope. KDF parameters are fixed and authenticated.
for (const feature of [
  'const val CURRENT_VERSION = 2',
  'const val CURRENT_KDF = "Argon2id-v1.3"',
  'const val ARGON2_MEMORY_KIB = 65_536',
  'const val ARGON2_PASSES = 3',
  'const val ARGON2_PARALLELISM = 4',
  'const val LEGACY_VERSION = 1',
  'const val LEGACY_KDF = "PBKDF2-HMAC-SHA-256"',
  'const val LEGACY_ITERATIONS = 600_000',
  'Argon2Parameters.ARGON2_id',
  'Argon2Parameters.ARGON2_VERSION_13',
  'Argon2BytesGenerator()',
  'private fun deriveLegacyPbkdf2(password: CharArray, salt: ByteArray)',
  'internal fun encryptLegacyCompatibility(',
  'cipher.updateAAD(aad)',
  'cipher.updateAAD(parsed.aad)',
  '@Synchronized'
]) {
  assert.ok(portableCrypto.includes(feature), 'Golden archive crypto must include ' + feature);
}
assert.match(portableCrypto, /\.put\("version", CURRENT_VERSION\)/);
assert.match(portableCrypto, /\.put\("version", LEGACY_VERSION\)/);
assert.match(portableCrypto, /CURRENT_VERSION -> deriveArgon2id/);
assert.match(portableCrypto, /LEGACY_VERSION -> deriveLegacyPbkdf2/);
assert.match(portableCrypto, /require\(envelope\.optInt\("memoryKiB", -1\) == ARGON2_MEMORY_KIB/);

// The normal archive path is Argon2id. The established rescue handoff keeps its
// existing v1 envelope so this change does not strand an already-saved rescue.
assert.match(activity, /private fun exportPortableBackup/);
assert.match(activity, /private fun encryptPortableBackup[\s\S]*?NativePortableArchiveCrypto\.encrypt\(/);
assert.match(activity, /private fun decryptPortableBackup[\s\S]*?NativePortableArchiveCrypto\.decrypt\(/);
assert.match(activity, /private fun handleImportFile[\s\S]*?Anwar-Portable-Backup-Import/);
assert.match(activity, /private fun buildSafeAnouarXDocument[\s\S]*?NativePortableArchiveCrypto\.encryptLegacyCompatibility\(/);
assert.match(activity, /private fun decryptSafeAnouarXArchive[\s\S]*?NativePortableArchiveCrypto\.decrypt\(/);
assert.match(activity, /passwordForWorker\.fill\('\\u0000'\)/);
assert.match(activity, /private fun encodePortablePassword\(password: CharArray\)/);
assert.match(activity, /CodingErrorAction\.REPLACE/);

assert.match(cryptoTests, /currentArgon2idEnvelopeRoundTripsAndAuthenticates/);
assert.match(cryptoTests, /legacyPbkdf2EnvelopeRemainsReadableWithoutRewritingIt/);
assert.match(cryptoTests, /rescueTransferCompatibilityWriterKeepsTheExistingV1WireFormat/);
assert.match(cryptoTests, /bouncyCastleArgon2idMatchesRfc9106ReferenceVector/);
assert.match(cryptoTests, /0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659/);

assert.match(sharedNotebookModels, /const val MAX_HISTORY = 15/);
assert.match(codec, /private fun decodeHistory\(/);
assert.match(codec, /private fun encodeHistory\(/);
assert.match(codec, /externalPwaPaper\(note\.paper\)/);
assert.match(codec, /plainTextToHtml\(version\.text\)/);
assert.match(codec, /PORTABLE_FORMAT = "anwar-vault"/);
assert.match(activity, /MAX_PORTABLE_FILE_BYTES = 12 \* 1024 \* 1024/);
assert.match(codec, /history = decodeHistory\(item\.optJSONArray\("history"\)\)/);
assert.match(activity, /saveEncryptedStateAsync \{ saved ->[\s\S]*?if \(!saved\) \{[\s\S]*?notes\.clear\(\)[\s\S]*?notes\.addAll\(previous\)/,
  'an unsuccessful imported write restores the previous in-memory notes');
assert.match(activity, /notebookViewModel\.save\(/, 'archive save delegates through the lifecycle ViewModel');
assert.match(notebookViewModel, /withContext\(ioDispatcher\)/, 'archive work runs on Dispatchers.IO');
assert.match(notebookViewModel, /operationMutex\.withLock/, 'archive saves cannot overlap notebook storage operations');
assert.match(activity, /setPositiveButton\("استبدال"\)/,
  'replacing existing records requires explicit confirmation');
assert.match(test, /persistent font\/size\/color\/paper formatting/);
assert.match(gradle, /val officialGoldenVersionCode = \d+/);
assert.match(gradle, /versionCode = officialGoldenVersionCode/);
assert.match(gradle, /versionName = "[0-9]+\.[0-9]+\.[0-9]+"/);
assert.match(workflow, /test-native-notebook-archive\.mjs/);

console.log('Golden Android archive checks passed: Argon2id v2 export, historical PBKDF2 v1 read, authenticated metadata, tamper detection, rescue-transfer compatibility, bounded import/export and verified rollback.');

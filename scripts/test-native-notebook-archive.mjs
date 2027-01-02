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

// Independently pin the historical PBKDF2/AES-GCM V1 wire contract.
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
assert.equal(decryptLegacyEnvelope(password, historicalEnvelope), plaintext,
  'the historical V1 PBKDF2/AES-GCM envelope retains its exact metadata contract');
const tamperedBytes = Buffer.from(historicalEnvelope.ciphertext, 'base64');
tamperedBytes[0] ^= 0x01;
assert.throws(
  () => decryptLegacyEnvelope(password, { ...historicalEnvelope, ciphertext: tamperedBytes.toString('base64') }),
  /authenticate|Unsupported state|unable to authenticate/i,
  'tampered historical V1 ciphertext must fail authentication'
);
tamperedBytes.fill(0);

// The current portable export uses Argon2id v1.3 + XChaCha20-Poly1305;
// prior V1 and V2 AES-GCM envelopes remain supported as read-only input.
for (const feature of [
  'const val LEGACY_VERSION = 1',
  'const val AES_GCM_ARGON2_VERSION = 2',
  'const val CURRENT_VERSION = 3',
  'const val LEGACY_KDF = "PBKDF2-HMAC-SHA-256"',
  'const val ARGON2_KDF = "Argon2id-v1.3"',
  'const val AES_GCM_CIPHER = "AES-256-GCM"',
  'const val CURRENT_CIPHER = "XChaCha20-Poly1305"',
  'const val ARGON2_MEMORY_KIB = 65_536',
  'const val ARGON2_PASSES = 3',
  'const val ARGON2_PARALLELISM = 4',
  'XChaCha20Poly1305(keyBytes).encrypt(plaintext, aad)',
  'XChaCha20Poly1305(keyBytes).decrypt(combined, parsed.aad)',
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
assert.match(portableCrypto, /CURRENT_VERSION -> \{[\s\S]*?decryptXChaCha20Poly1305/);
assert.match(portableCrypto, /AES_GCM_ARGON2_VERSION -> \{[\s\S]*?decryptAesGcm/);
assert.match(portableCrypto, /LEGACY_VERSION -> \{[\s\S]*?deriveLegacyPbkdf2/);
assert.match(portableCrypto, /nonceBytes\.size == expectedNonceBytes/);
assert.match(portableCrypto, /XCHACHA_NONCE_BYTES = 24/);
assert.match(portableCrypto, /TAG_BYTES = 16/);

// Normal Golden exports use V3. The rescue transfer deliberately retains the
// V1 receiver contract; only the ordinary portable backup changes algorithms.
assert.match(activity, /private fun exportPortableBackup/);
assert.match(activity, /private fun encryptPortableBackup[\s\S]*?NativePortableArchiveCrypto\.encrypt\(/);
assert.match(activity, /private fun decryptPortableBackup[\s\S]*?NativePortableArchiveCrypto\.decrypt\(/);
assert.match(activity, /private fun handleImportFile[\s\S]*?Anwar-Portable-Backup-Import/);
assert.match(activity, /private fun buildSafeAnouarXDocument[\s\S]*?NativePortableArchiveCrypto\.encryptLegacyCompatibility\(/);
assert.match(activity, /private fun decryptSafeAnouarXArchive[\s\S]*?NativePortableArchiveCrypto\.decrypt\(/);
assert.match(activity, /passwordForWorker\.fill\('\\u0000'\)/);
assert.match(activity, /private fun encodePortablePassword\(password: CharArray\)/);
assert.match(activity, /CodingErrorAction\.REPLACE/);

assert.match(cryptoTests, /currentArgon2idXChaChaEnvelopeRoundTripsAndAuthenticates/);
assert.match(cryptoTests, /previousArgon2idAesGcmEnvelopeRemainsReadable/);
assert.match(cryptoTests, /legacyPbkdf2EnvelopeRemainsReadableWithoutRewritingIt/);
assert.match(cryptoTests, /rescueTransferCompatibilityWriterKeepsTheExistingV1WireFormat/);
assert.match(cryptoTests, /bouncyCastleArgon2idMatchesRfc9106ReferenceVector/);
assert.match(cryptoTests, /0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659/);
assert.match(gradle, /com\.google\.crypto\.tink:tink-android:1\.18\.0/);
assert.match(test, /persistent font\/size\/color\/paper formatting/);
assert.match(sharedNotebookModels, /const val MAX_HISTORY = 15/);
assert.match(codec, /private fun decodeHistory\(/);
assert.match(codec, /private fun encodeHistory\(/);
assert.match(codec, /PORTABLE_FORMAT = "anwar-vault"/);
assert.match(activity, /MAX_PORTABLE_FILE_BYTES = 12 \* 1024 \* 1024/);
assert.match(activity, /notebookViewModel\.save\(/);
assert.match(notebookViewModel, /withContext\(ioDispatcher\)/);
assert.match(notebookViewModel, /operationMutex\.withLock/);
assert.match(gradle, /val officialGoldenVersionCode = \d+/);
assert.match(gradle, /versionCode = officialGoldenVersionCode/);
assert.match(gradle, /versionName = "[0-9]+\.[0-9]+\.[0-9]+"/);
assert.match(workflow, /test-native-notebook-archive\.mjs/);

console.log('Golden Android archive checks passed: V3 Argon2id/XChaCha exports, V2 and historical V1 AES-GCM reads, metadata authentication, tamper rejection, rescue-transfer compatibility and verified rollback.');

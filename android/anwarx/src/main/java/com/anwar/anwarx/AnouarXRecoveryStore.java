package com.anwar.anwarx;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Locale;
import java.util.UUID;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Keeps independent, encrypted generations of the Memo writing library.
 * The recovery snapshots are private to the AnouarX application sandbox and
 * are encrypted with an AnouarX-owned Android Keystore key.
 */
public final class AnouarXRecoveryStore {
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String KEY_ALIAS = "anouarx.recovery.generations.v1";
    private static final String AAD = "ANOUARX_LOCAL_RECOVERY_GENERATION_V1";
    private static final byte[] MAGIC = new byte[]{0x41, 0x58, 0x52, 0x31};
    private static final int IV_BYTES = 12;
    private static final int MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024;
    private static final int MAX_GENERATIONS = 32;
    private static final int MAX_WORKS = 160;
    private static final String GENERATION_PATTERN = "generation-[0-9]{12}-[a-f0-9]{32}\\.axr";

    private final File directory;

    public AnouarXRecoveryStore(Context context) {
        Context app = context.getApplicationContext();
        File files = app == null ? context.getFilesDir() : app.getFilesDir();
        directory = new File(files, "anouarx-recovery");
    }

    public synchronized JSONObject saveSnapshot(String snapshot) throws Exception {
        JSONObject source = validateSnapshot(snapshot);
        byte[] plain = snapshot.getBytes(StandardCharsets.UTF_8);
        try {
            if (plain.length > MAX_SNAPSHOT_BYTES) {
                throw new IllegalArgumentException("تجاوزت نسخة الأعمال حد التخزين الآمن.");
            }
            String digest = sha256(plain);
            ensureDirectory();

            File[] existing = generationFiles();
            long maxGeneration = 0L;
            for (File file : existing) {
                long sequence = generationOf(file);
                if (sequence > maxGeneration) maxGeneration = sequence;
                try {
                    JSONObject decoded = readEnvelope(file);
                    if (digest.equals(decoded.optString("snapshotSha256"))) {
                        JSONObject duplicate = metadata(file, decoded);
                        duplicate.put("duplicate", true);
                        return duplicate;
                    }
                } catch (Exception ignored) {
                    // Keep damaged generations for inspection; never overwrite them.
                }
            }

            long generation = maxGeneration + 1L;
            String id = String.format(Locale.ROOT, "generation-%012d-%s",
                    generation, UUID.randomUUID().toString().replace("-", ""));
            JSONObject envelope = new JSONObject()
                    .put("format", "anouarx-recovery-generation")
                    .put("version", 1)
                    .put("generation", generation)
                    .put("createdAt", System.currentTimeMillis())
                    .put("snapshotSha256", digest)
                    .put("workCount", source.getJSONArray("works").length())
                    .put("snapshot", snapshot);

            byte[] iv = null;
            byte[] encrypted = null;
            byte[] encoded = null;
            try {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                // Android Keystore enforces randomized encryption and must create
                // the GCM IV itself. Persist that generated IV beside the ciphertext.
                cipher.init(Cipher.ENCRYPT_MODE, getKey(true));
                iv = cipher.getIV();
                if (iv == null || iv.length != IV_BYTES) {
                    throw new IllegalStateException("Android Keystore returned an invalid recovery IV.");
                }
                cipher.updateAAD(AAD.getBytes(StandardCharsets.UTF_8));
                encrypted = cipher.doFinal(envelope.toString().getBytes(StandardCharsets.UTF_8));
                encoded = ByteBuffer.allocate(MAGIC.length + IV_BYTES + encrypted.length)
                        .put(MAGIC).put(iv).put(encrypted).array();

                File destination = new File(directory, id + ".axr");
                File temporary = new File(directory, id + ".tmp");
                writeSynced(temporary, encoded);
                if (!temporary.renameTo(destination)) {
                    temporary.delete();
                    throw new IllegalStateException("تعذّر تثبيت نسخة النجاة الجديدة؛ بقيت النسخ السابقة كما هي.");
                }

                JSONObject verified = readEnvelope(destination);
                if (!digest.equals(verified.optString("snapshotSha256"))
                        || !snapshot.equals(verified.optString("snapshot"))) {
                    destination.delete();
                    throw new IllegalStateException("لم تتطابق مراجعة نسخة النجاة بعد كتابتها.");
                }

                pruneVerifiedGenerations();
                JSONObject result = metadata(destination, verified);
                result.put("duplicate", false);
                return result;
            } finally {
                if (iv != null) Arrays.fill(iv, (byte) 0);
                if (encrypted != null) Arrays.fill(encrypted, (byte) 0);
                if (encoded != null) Arrays.fill(encoded, (byte) 0);
            }
        } finally {
            // Clear the plaintext backing array even when validation, directory
            // creation, de-duplication, encryption or persistence fails.
            Arrays.fill(plain, (byte) 0);
        }
    }

    public synchronized JSONObject listSnapshots() throws Exception {
        ensureDirectory();
        File[] files = generationFiles();
        Arrays.sort(files, Comparator.comparingLong(AnouarXRecoveryStore::generationOf).reversed());
        JSONArray items = new JSONArray();
        int corruptCount = 0;
        for (File file : files) {
            try {
                items.put(metadata(file, readEnvelope(file)));
            } catch (Exception error) {
                corruptCount++;
                JSONObject damaged = new JSONObject();
                damaged.put("id", idOf(file));
                damaged.put("generation", generationOf(file));
                damaged.put("valid", false);
                damaged.put("sizeBytes", file.length());
                items.put(damaged);
            }
        }
        JSONObject summary = new JSONObject()
                .put("items", items)
                .put("corruptCount", corruptCount)
                .put("maxGenerations", MAX_GENERATIONS);
        return summary;
    }

    public synchronized String readSnapshot(String id) throws Exception {
        File file = requireGenerationFile(id);
        JSONObject envelope = readEnvelope(file);
        String snapshot = envelope.getString("snapshot");
        validateSnapshot(snapshot);
        return snapshot;
    }

    private JSONObject readEnvelope(File file) throws Exception {
        byte[] encoded = readBounded(file, MAX_SNAPSHOT_BYTES + 8192);
        byte[] iv = null;
        byte[] cipherText = null;
        byte[] plain = null;
        try {
            if (encoded.length < MAGIC.length + IV_BYTES + 16) {
                throw new IllegalStateException("نسخة النجاة أقصر من المتوقع.");
            }
            for (int i = 0; i < MAGIC.length; i++) {
                if (encoded[i] != MAGIC[i]) throw new IllegalStateException("صيغة نسخة النجاة غير معروفة.");
            }
            iv = Arrays.copyOfRange(encoded, MAGIC.length, MAGIC.length + IV_BYTES);
            cipherText = Arrays.copyOfRange(encoded, MAGIC.length + IV_BYTES, encoded.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, getKey(false), new GCMParameterSpec(128, iv));
            cipher.updateAAD(AAD.getBytes(StandardCharsets.UTF_8));
            plain = cipher.doFinal(cipherText);
            JSONObject envelope = new JSONObject(new String(plain, StandardCharsets.UTF_8));
            if (!"anouarx-recovery-generation".equals(envelope.optString("format"))
                    || envelope.optInt("version", -1) != 1
                    || envelope.optLong("generation", -1L) != generationOf(file)) {
                throw new IllegalStateException("بيانات جيل نسخة النجاة غير متطابقة.");
            }
            String snapshot = envelope.getString("snapshot");
            JSONObject source = validateSnapshot(snapshot);
            byte[] snapshotBytes = snapshot.getBytes(StandardCharsets.UTF_8);
            try {
                if (!sha256(snapshotBytes).equals(envelope.optString("snapshotSha256"))
                        || source.getJSONArray("works").length() != envelope.optInt("workCount", -1)) {
                    throw new IllegalStateException("فشلت مراجعة بصمة أو عدد أعمال نسخة النجاة.");
                }
            } finally {
                Arrays.fill(snapshotBytes, (byte) 0);
            }
            return envelope;
        } finally {
            Arrays.fill(encoded, (byte) 0);
            if (iv != null) Arrays.fill(iv, (byte) 0);
            if (cipherText != null) Arrays.fill(cipherText, (byte) 0);
            if (plain != null) Arrays.fill(plain, (byte) 0);
        }
    }

    private JSONObject validateSnapshot(String snapshot) throws Exception {
        if (snapshot == null) throw new IllegalArgumentException("نسخة الأعمال غير موجودة.");
        byte[] bytes = snapshot.getBytes(StandardCharsets.UTF_8);
        try {
            if (bytes.length <= 0 || bytes.length > MAX_SNAPSHOT_BYTES) {
                throw new IllegalArgumentException("حجم نسخة الأعمال خارج الحد الآمن.");
            }
            JSONObject root = new JSONObject(snapshot);
            String sourcePackage = root.optString("sourcePackage");
            if (!"anwar-writing-recovery".equals(root.optString("format"))
                    || root.optInt("version", -1) != 1
                    || !("com.anwar.mofakira".equals(sourcePackage)
                        || "com.anwar.mofakira.preview.nativecompose.v3".equals(sourcePackage)
                        || "com.anwar.mofakira.preview.nativecompose.v4".equals(sourcePackage))
                    || root.optLong("createdAt", -1L) <= 0L
                    || !root.optBoolean("privateVaultExcluded", false)
                    || root.has("privateVault")) {
                throw new IllegalArgumentException("صيغة نسخة أعمال المفكرة أو مصدرها غير معتمد.");
            }
            JSONArray works = root.optJSONArray("works");
            if (works == null || works.length() > MAX_WORKS) {
                throw new IllegalArgumentException("قائمة الأعمال غير مكتملة أو تجاوزت الحد.");
            }
            java.util.HashSet<String> ids = new java.util.HashSet<>();
            java.util.regex.Pattern idPattern = java.util.regex.Pattern.compile(
                    "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}");
            for (int i = 0; i < works.length(); i++) {
                JSONObject item = works.optJSONObject(i);
                if (item == null) throw new IllegalArgumentException("إحدى بطاقات الأعمال غير صالحة.");
                String id = item.optString("id");
                if (!idPattern.matcher(id).matches() || !ids.add(id)) {
                    throw new IllegalArgumentException("معرّف عمل غير صالح أو مكرر.");
                }
                JSONObject draft = item.optJSONObject("draft");
                if (draft == null
                        || !"anwar-native-writing-draft".equals(draft.optString("format"))
                        || draft.optInt("version", -1) != 1
                        || !draft.has("title") || !draft.has("text") || !draft.has("updatedAt")) {
                    throw new IllegalArgumentException("محتوى إحدى بطاقات الأعمال غير مكتمل.");
                }
                String title = draft.optString("title");
                String text = draft.optString("text");
                if (title.trim().isEmpty() || title.length() > 120 || text.length() > 50000
                        || draft.optLong("updatedAt", -1L) <= 0L) {
                    throw new IllegalArgumentException("تجاوز أحد الأعمال حدود الاستعادة الآمنة.");
                }
            }
            return root;
        } finally {
            Arrays.fill(bytes, (byte) 0);
        }
    }

    private JSONObject metadata(File file, JSONObject envelope) throws Exception {
        return new JSONObject()
                .put("id", idOf(file))
                .put("generation", envelope.optLong("generation"))
                .put("createdAt", envelope.optLong("createdAt"))
                .put("workCount", envelope.optInt("workCount"))
                .put("snapshotSha256", envelope.optString("snapshotSha256"))
                .put("sizeBytes", file.length())
                .put("valid", true);
    }

    private File requireGenerationFile(String id) throws Exception {
        if (id == null || !id.matches("generation-[0-9]{12}-[a-f0-9]{32}")) {
            throw new IllegalArgumentException("معرّف نسخة النجاة غير صالح.");
        }
        File file = new File(directory, id + ".axr");
        if (!file.isFile()) throw new IllegalArgumentException("لم نعثر على نسخة النجاة المطلوبة.");
        return file;
    }

    private File[] generationFiles() {
        File[] files = directory.listFiles((dir, name) -> name.matches(GENERATION_PATTERN));
        return files == null ? new File[0] : files;
    }

    private void pruneVerifiedGenerations() {
        File[] files = generationFiles();
        Arrays.sort(files, Comparator.comparingLong(AnouarXRecoveryStore::generationOf).reversed());
        int validSeen = 0;
        for (int i = 0; i < files.length; i++) {
            try {
                readEnvelope(files[i]);
                validSeen++;
                if (validSeen > MAX_GENERATIONS) {
                    // Pruning occurs only after a newer generation was written
                    // and read back successfully. Damaged files are never pruned.
                    if (!files[i].delete()) {
                        // Retention cleanup is best-effort; it never invalidates
                        // the newly committed generation or older backups.
                    }
                }
            } catch (Exception ignored) {
                // Preserve corrupted generations for manual forensic review.
            }
        }
    }

    private SecretKey getKey(boolean create) throws Exception {
        KeyStore keyStore = KeyStore.getInstance(KEYSTORE);
        keyStore.load(null);
        java.security.Key existing = keyStore.getKey(KEY_ALIAS, null);
        if (existing instanceof SecretKey) return (SecretKey) existing;
        if (!create) throw new IllegalStateException("مفتاح نسخ AnouarX الاحتياطية غير متاح.");
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        generator.init(new KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build());
        return generator.generateKey();
    }

    private void ensureDirectory() throws Exception {
        if (!directory.exists() && !directory.mkdirs()) {
            throw new IllegalStateException("تعذّر إنشاء مساحة نسخ AnouarX المحلية.");
        }
        if (!directory.isDirectory()) throw new IllegalStateException("مساحة نسخ AnouarX غير صالحة.");
    }

    private static void writeSynced(File file, byte[] bytes) throws Exception {
        try (FileOutputStream output = new FileOutputStream(file, false)) {
            output.write(bytes);
            output.flush();
            output.getFD().sync();
        }
    }

    private static byte[] readBounded(File file, int maxBytes) throws Exception {
        if (!file.isFile() || file.length() < 1 || file.length() > maxBytes) {
            throw new IllegalStateException("ملف نسخة النجاة غير موجود أو تجاوز الحد الآمن.");
        }
        try (FileInputStream input = new FileInputStream(file);
             java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int total = 0;
            int count;
            while ((count = input.read(buffer)) != -1) {
                total += count;
                if (total > maxBytes) throw new IllegalStateException("تجاوز ملف نسخة النجاة الحد أثناء القراءة.");
                output.write(buffer, 0, count);
            }
            return output.toByteArray();
        }
    }

    private static long generationOf(File file) {
        try { return Long.parseLong(file.getName().substring(11, 23)); }
        catch (Exception ignored) { return -1L; }
    }

    private static String idOf(File file) {
        String name = file.getName();
        return name.endsWith(".axr") ? name.substring(0, name.length() - 4) : name;
    }

    private static String sha256(byte[] bytes) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
        StringBuilder output = new StringBuilder(digest.length * 2);
        for (byte value : digest) output.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        Arrays.fill(digest, (byte) 0);
        return output.toString();
    }
}

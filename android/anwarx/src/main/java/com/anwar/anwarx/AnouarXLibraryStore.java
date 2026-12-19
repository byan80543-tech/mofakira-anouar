package com.anwar.anwarx;

import android.content.Context;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.security.keystore.StrongBoxUnavailableException;

import org.json.JSONArray;
import org.json.JSONObject;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.UUID;

/**
 * Private, offline AnouarX document library.
 *
 * Document bytes remain in their original encrypted .anouarx/.anwarx format.
 * The catalogue (titles, categories, tags, favourites and short previews) is
 * separately encrypted with an Android Keystore AES-GCM key.
 */
public final class AnouarXLibraryStore {
    private static final String KEY_ALIAS = "anouarx.library.catalog.v1";
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String CATALOG_AAD = "ANOUARX_LIBRARY_CATALOG_V1";
    private static final byte[] CATALOG_MAGIC = new byte[]{0x41, 0x58, 0x4c, 0x31};
    private static final int IV_LENGTH = 12;
    private static final int MAX_DOCUMENT_BYTES = 12 * 1024 * 1024;
    private static final int MAX_CATALOG_BYTES = 3 * 1024 * 1024;
    private static final int MAX_ITEMS = 300;
    private static final long MAX_LIBRARY_BYTES = 256L * 1024L * 1024L;

    private final File libraryDirectory;
    private final File catalogueFile;
    private final File backupFile;
    private final SecureRandom secureRandom = new SecureRandom();

    private JSONObject catalogue;
    private boolean loaded;

    private static volatile AnouarXLibraryStore sharedInstance;

    public static AnouarXLibraryStore getInstance(Context context) {
        AnouarXLibraryStore current = sharedInstance;
        if (current != null) return current;
        synchronized (AnouarXLibraryStore.class) {
            current = sharedInstance;
            if (current == null) {
                Context appContext = context.getApplicationContext();
                sharedInstance = current = new AnouarXLibraryStore(
                        appContext == null ? context : appContext
                );
            }
        }
        return current;
    }

    public AnouarXLibraryStore(Context context) {
        File filesDirectory = context.getFilesDir();
        libraryDirectory = new File(filesDirectory, "anouarx-library");
        catalogueFile = new File(libraryDirectory, "catalogue.axc");
        backupFile = new File(libraryDirectory, "catalogue.axc.bak");
    }

    public synchronized JSONObject getIndex() throws Exception {
        loadCatalogue();
        JSONArray publicItems = new JSONArray();
        JSONArray sourceItems = catalogue.getJSONArray("items");
        long totalBytes = 0;
        int favourites = 0;
        JSONArray categories = new JSONArray();

        for (int i = 0; i < sourceItems.length(); i++) {
            JSONObject item = sourceItems.getJSONObject(i);
            publicItems.put(toPublicItem(item));
            totalBytes += Math.max(0L, item.optLong("sizeBytes", 0L));
            if (item.optBoolean("favorite", false)) favourites++;
            String category = item.optString("category", "أخرى");
            if (!containsString(categories, category)) categories.put(category);
        }

        JSONObject stats = new JSONObject();
        stats.put("count", sourceItems.length());
        stats.put("favorites", favourites);
        stats.put("totalBytes", totalBytes);
        stats.put("maxBytes", MAX_LIBRARY_BYTES);
        stats.put("maxItems", MAX_ITEMS);

        JSONObject result = new JSONObject();
        result.put("version", 1);
        result.put("items", publicItems);
        result.put("categories", categories);
        result.put("stats", stats);
        return result;
    }

    public synchronized JSONObject importDocument(byte[] bytes, String sourceName) throws Exception {
        validateDocument(bytes);
        loadCatalogue();

        String digest = sha256(bytes);
        JSONArray items = catalogue.getJSONArray("items");
        for (int i = 0; i < items.length(); i++) {
            JSONObject existing = items.getJSONObject(i);
            if (digest.equals(existing.optString("sha256"))) {
                File existingFile = documentFile(existing.optString("id"));
                recoverDocumentFile(existingFile);
                boolean repairNeeded = !existingFile.isFile();
                if (!repairNeeded) {
                    byte[] stored = null;
                    try {
                        stored = readBounded(existingFile, MAX_DOCUMENT_BYTES);
                        repairNeeded = !digest.equals(sha256(stored));
                    } catch (Exception damagedCopy) {
                        repairNeeded = true;
                    } finally {
                        if (stored != null) java.util.Arrays.fill(stored, (byte) 0);
                    }
                }
                if (repairNeeded) writeDocumentAtomically(existingFile, bytes);
                JSONObject result = new JSONObject();
                result.put("duplicate", true);
                result.put("repaired", repairNeeded);
                result.put("id", existing.optString("id"));
                result.put("index", getIndex());
                return result;
            }
        }

        if (items.length() >= MAX_ITEMS) {
            throw new IllegalStateException("بلغت المكتبة الحد الأقصى لعدد الوثائق المحلية.");
        }

        long currentBytes = 0;
        for (int i = 0; i < items.length(); i++) {
            currentBytes += Math.max(0L, items.getJSONObject(i).optLong("sizeBytes", 0L));
        }
        if (currentBytes + bytes.length > MAX_LIBRARY_BYTES) {
            throw new IllegalStateException("تجاوزت الوثائق حد المكتبة المحلي البالغ 256 ميغابايت.");
        }

        JSONObject wrapper = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
        String format = wrapper.optString("format");
        boolean modern = "anouarx-document".equals(format);
        String title = modern ? cleanText(wrapper.optString("title"), 200) : "";
        String kind = modern ? cleanKind(wrapper.optString("kind")) : "document";
        String fileName = cleanFileName(sourceName);
        if (title.isEmpty()) title = titleFromFileName(fileName);
        String extension = modern ? ".anouarx" : ".anwarx";
        String lowerName = fileName.toLowerCase(Locale.ROOT);
        if (lowerName.endsWith(".anouarx")) fileName = fileName.substring(0, fileName.length() - 8);
        else if (lowerName.endsWith(".anwarx")) fileName = fileName.substring(0, fileName.length() - 7);
        else fileName = title;
        fileName = cleanFileName(fileName);
        if (fileName.isEmpty()) fileName = "عمل مستورد";
        fileName += extension;

        String id = UUID.randomUUID().toString().toLowerCase(Locale.ROOT);
        File destination = documentFile(id);
        writeDocumentAtomically(destination, bytes);

        JSONObject item = new JSONObject();
        item.put("id", id);
        item.put("fileName", fileName);
        item.put("title", title);
        item.put("sourceTitle", title);
        item.put("titleOverridden", false);
        item.put("kind", kind);
        item.put("category", defaultCategory(kind));
        item.put("tags", new JSONArray());
        item.put("favorite", false);
        item.put("addedAt", nowUtc());
        item.put("lastOpenedAt", "");
        item.put("createdAt", modern ? wrapper.optString("createdAt", "") : "");
        item.put("updatedAt", modern ? wrapper.optString("updatedAt", "") : "");
        item.put("sizeBytes", bytes.length);
        item.put("sha256", digest);
        item.put("snippet", "");

        items.put(item);
        try {
            saveCatalogue();
        } catch (Exception error) {
            destination.delete();
            items.remove(items.length() - 1);
            throw error;
        }

        JSONObject result = new JSONObject();
        result.put("duplicate", false);
        result.put("id", id);
        result.put("index", getIndex());
        return result;
    }

    public synchronized byte[] readDocument(String id, boolean markOpened) throws Exception {
        loadCatalogue();
        JSONObject item = findItem(id);
        if (item == null) throw new IllegalArgumentException("لم تعد هذه الوثيقة موجودة في المكتبة.");

        File file = documentFile(id);
        recoverDocumentFile(file);
        byte[] bytes = readBounded(file, MAX_DOCUMENT_BYTES);
        boolean handedToCaller = false;
        try {
            String expected = item.optString("sha256");
            if (expected.isEmpty() || !expected.equals(sha256(bytes))) {
                throw new IllegalStateException("تعذّر التحقق من سلامة نسخة المكتبة؛ لم نفتح الملف ولم نعدّل محتواه.");
            }

            if (markOpened) {
                JSONObject previous = new JSONObject(item.toString());
                item.put("lastOpenedAt", nowUtc());
                try {
                    saveCatalogue();
                } catch (Exception error) {
                    replaceItem(id, previous);
                    throw error;
                }
            }
            handedToCaller = true;
            return bytes;
        } finally {
            // The caller owns the returned encrypted bytes; failed reads own and clear them here.
            if (!handedToCaller) java.util.Arrays.fill(bytes, (byte) 0);
        }
    }

    public synchronized JSONObject updateMetadata(
            String id, String title, String category, JSONArray tags, boolean favorite) throws Exception {
        loadCatalogue();
        JSONObject item = requireItem(id);

        String safeTitle = cleanText(title, 200);
        String safeCategory = cleanText(category, 40);
        if (safeTitle.isEmpty()) throw new IllegalArgumentException("اكتب عنوانًا صالحًا للعمل.");
        if (safeCategory.isEmpty()) throw new IllegalArgumentException("اختر تصنيفًا صالحًا.");

        JSONObject previous = new JSONObject(item.toString());
        item.put("title", safeTitle);
        item.put("titleOverridden", !safeTitle.equals(item.optString("sourceTitle", safeTitle)));
        item.put("category", safeCategory);
        item.put("tags", sanitizeTags(tags));
        item.put("favorite", favorite);
        item.put("updatedAt", nowUtc());
        try {
            saveCatalogue();
        } catch (Exception error) {
            replaceItem(id, previous);
            throw error;
        }
        return getIndex();
    }

    public synchronized JSONObject updatePreview(
            String id, String title, String kind, String snippet) throws Exception {
        loadCatalogue();
        JSONObject item = requireItem(id);

        String safeTitle = cleanText(title, 200);
        String safeSnippet = cleanText(snippet, 280);
        String safeKind = cleanKind(kind);
        JSONObject previous = new JSONObject(item.toString());
        if (!safeTitle.isEmpty()) {
            item.put("sourceTitle", safeTitle);
            if (!item.optBoolean("titleOverridden", false)) item.put("title", safeTitle);
        }
        if (!safeKind.isEmpty()) item.put("kind", safeKind);
        item.put("snippet", safeSnippet);
        item.put("lastOpenedAt", nowUtc());
        try {
            saveCatalogue();
        } catch (Exception error) {
            replaceItem(id, previous);
            throw error;
        }
        return getIndex();
    }

    public synchronized JSONObject removeDocument(String id) throws Exception {
        loadCatalogue();
        JSONObject item = requireItem(id);
        File original = documentFile(id);
        File tombstone = new File(libraryDirectory, id + ".removing");

        if (tombstone.exists() && !tombstone.delete()) {
            throw new IllegalStateException("تعذّر تجهيز حذف النسخة المحلية.");
        }
        boolean moved = original.exists() && original.renameTo(tombstone);
        if (original.exists() && !moved) {
            throw new IllegalStateException("تعذّر نقل النسخة المحلية للحذف.");
        }

        JSONArray items = catalogue.getJSONArray("items");
        int index = indexOfItem(id);
        if (index >= 0) items.remove(index);

        try {
            saveCatalogue();
        } catch (Exception error) {
            items.put(index, item);
            if (moved) tombstone.renameTo(original);
            throw error;
        }

        if (moved && tombstone.exists() && !tombstone.delete()) {
            // The catalogue no longer references the tombstone; it is safe to
            // remove on the next installation maintenance pass.
        }
        return getIndex();
    }

    public synchronized String getExportFileName(String id) throws Exception {
        loadCatalogue();
        JSONObject item = requireItem(id);
        String name = cleanFileName(item.optString("fileName"));
        if (name.isEmpty()) name = cleanText(item.optString("title"), 100);
        String lower = name.toLowerCase(Locale.ROOT);
        if (!lower.endsWith(".anouarx") && !lower.endsWith(".anwarx")) {
            name += ".anouarx";
        }
        return name;
    }

    private void loadCatalogue() throws Exception {
        if (loaded) return;
        ensureDirectory();

        if (!catalogueFile.exists() && backupFile.exists()) {
            if (!backupFile.renameTo(catalogueFile)) {
                throw new IllegalStateException("تعذّر استعادة فهرس المكتبة المحلي الاحتياطي.");
            }
        }

        if (!catalogueFile.exists()) {
            catalogue = new JSONObject();
            catalogue.put("version", 1);
            catalogue.put("items", new JSONArray());
            loaded = true;
            return;
        }

        byte[] encrypted = readBounded(catalogueFile, MAX_CATALOG_BYTES);
        byte[] iv = null;
        byte[] cipherText = null;
        byte[] plain = null;
        try {
            if (encrypted.length < CATALOG_MAGIC.length + IV_LENGTH + 16) {
                throw new IllegalStateException("فهرس المكتبة غير مكتمل؛ احتفظنا بالملفات ولم نستبدله.");
            }
            for (int i = 0; i < CATALOG_MAGIC.length; i++) {
                if (encrypted[i] != CATALOG_MAGIC[i]) {
                    throw new IllegalStateException("صيغة فهرس المكتبة غير معروفة؛ لم نغيّر أي ملف.");
                }
            }

            iv = new byte[IV_LENGTH];
            System.arraycopy(encrypted, CATALOG_MAGIC.length, iv, 0, IV_LENGTH);
            cipherText = new byte[encrypted.length - CATALOG_MAGIC.length - IV_LENGTH];
            System.arraycopy(encrypted, CATALOG_MAGIC.length + IV_LENGTH, cipherText, 0, cipherText.length);

            SecretKey key = getCatalogKey(false);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, iv));
            cipher.updateAAD(CATALOG_AAD.getBytes(StandardCharsets.UTF_8));
            plain = cipher.doFinal(cipherText);
            JSONObject parsed = new JSONObject(new String(plain, StandardCharsets.UTF_8));
            if (parsed.optInt("version", -1) != 1 || !(parsed.opt("items") instanceof JSONArray)) {
                throw new IllegalStateException("بنية فهرس المكتبة غير صالحة؛ لم نستبدلها.");
            }
            if (parsed.getJSONArray("items").length() > MAX_ITEMS) {
                throw new IllegalStateException("فهرس المكتبة يتجاوز الحدود المعتمدة؛ لم نستبدله.");
            }

            catalogue = parsed;
            loaded = true;
        } finally {
            java.util.Arrays.fill(encrypted, (byte) 0);
            if (iv != null) java.util.Arrays.fill(iv, (byte) 0);
            if (cipherText != null) java.util.Arrays.fill(cipherText, (byte) 0);
            if (plain != null) java.util.Arrays.fill(plain, (byte) 0);
        }
    }

    private void saveCatalogue() throws Exception {
        ensureDirectory();
        byte[] plain = catalogue.toString().getBytes(StandardCharsets.UTF_8);
        byte[] iv = new byte[IV_LENGTH];
        byte[] cipherText = null;
        byte[] encoded = null;
        try {
            if (plain.length > MAX_CATALOG_BYTES - 64) {
                throw new IllegalStateException("زاد حجم فهرس المكتبة عن الحد الآمن.");
            }

            SecretKey key = getCatalogKey(true);
            secureRandom.nextBytes(iv);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, iv));
            cipher.updateAAD(CATALOG_AAD.getBytes(StandardCharsets.UTF_8));
            cipherText = cipher.doFinal(plain);

            ByteBuffer buffer = ByteBuffer.allocate(CATALOG_MAGIC.length + IV_LENGTH + cipherText.length);
            buffer.put(CATALOG_MAGIC);
            buffer.put(iv);
            buffer.put(cipherText);
            encoded = buffer.array();
            writeCatalogueAtomically(encoded);
            loaded = true;
        } finally {
            java.util.Arrays.fill(plain, (byte) 0);
            java.util.Arrays.fill(iv, (byte) 0);
            if (cipherText != null) java.util.Arrays.fill(cipherText, (byte) 0);
            if (encoded != null) java.util.Arrays.fill(encoded, (byte) 0);
        }
    }

    private SecretKey getCatalogKey(boolean createIfMissing) throws Exception {
        KeyStore keyStore = KeyStore.getInstance(KEYSTORE);
        keyStore.load(null);
        java.security.Key stored = keyStore.getKey(KEY_ALIAS, null);
        if (stored instanceof SecretKey) return (SecretKey) stored;
        if (!createIfMissing) {
            throw new IllegalStateException("مفتاح فهرس المكتبة غير متاح. لم نمسح الفهرس أو الوثائق المحلية.");
        }

        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        KeyGenParameterSpec.Builder builder = new KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                builder.setIsStrongBoxBacked(true);
                generator.init(builder.build());
                return generator.generateKey();
            } catch (StrongBoxUnavailableException unavailable) {
                builder.setIsStrongBoxBacked(false);
            }
        }
        generator.init(builder.build());
        return generator.generateKey();
    }

    private void writeCatalogueAtomically(byte[] bytes) throws Exception {
        File temporary = new File(libraryDirectory, "catalogue.axc.tmp");
        if (temporary.exists() && !temporary.delete()) {
            throw new IllegalStateException("تعذّر تنظيف ملف فهرس مؤقت.");
        }
        writeSynced(temporary, bytes);

        if (backupFile.exists() && !backupFile.delete()) {
            temporary.delete();
            throw new IllegalStateException("تعذّر تجهيز فهرس المكتبة الاحتياطي.");
        }

        boolean hadOld = catalogueFile.exists();
        if (hadOld && !catalogueFile.renameTo(backupFile)) {
            temporary.delete();
            throw new IllegalStateException("تعذّر حماية فهرس المكتبة السابق قبل التحديث.");
        }

        if (!temporary.renameTo(catalogueFile)) {
            if (hadOld) backupFile.renameTo(catalogueFile);
            temporary.delete();
            throw new IllegalStateException("تعذّر تثبيت فهرس المكتبة الجديد؛ احتفظنا بالنسخة السابقة.");
        }
        if (backupFile.exists()) backupFile.delete();
    }

    private File documentBackupFile(File destination) {
        return new File(libraryDirectory, destination.getName() + ".bak");
    }

    private void recoverDocumentFile(File destination) throws Exception {
        File backup = documentBackupFile(destination);
        if (!destination.exists() && backup.exists() && !backup.renameTo(destination)) {
            throw new IllegalStateException("تعذّر استعادة نسخة الوثيقة المحلية الاحتياطية.");
        }
    }

    private void writeDocumentAtomically(File destination, byte[] bytes) throws Exception {
        File temporary = new File(libraryDirectory, destination.getName() + ".tmp");
        File backup = documentBackupFile(destination);
        if (temporary.exists() && !temporary.delete()) {
            throw new IllegalStateException("تعذّر تنظيف ملف وثيقة مؤقت.");
        }
        writeSynced(temporary, bytes);

        if (backup.exists() && !backup.delete()) {
            temporary.delete();
            throw new IllegalStateException("تعذّر تجهيز نسخة الوثيقة الاحتياطية.");
        }

        boolean hadOldDocument = destination.exists();
        if (hadOldDocument && !destination.renameTo(backup)) {
            temporary.delete();
            throw new IllegalStateException("تعذّر حماية النسخة السابقة قبل إصلاح الوثيقة.");
        }

        if (!temporary.renameTo(destination)) {
            if (hadOldDocument) backup.renameTo(destination);
            temporary.delete();
            throw new IllegalStateException("تعذّر تثبيت النسخة المحلية الجديدة؛ احتفظنا بالنسخة السابقة.");
        }
        if (backup.exists()) backup.delete();
    }

    private static void writeSynced(File file, byte[] bytes) throws Exception {
        try (FileOutputStream output = new FileOutputStream(file)) {
            output.write(bytes);
            output.flush();
            output.getFD().sync();
        }
    }

    private void ensureDirectory() throws Exception {
        if (!libraryDirectory.exists() && !libraryDirectory.mkdirs()) {
            throw new IllegalStateException("تعذّر إنشاء مساحة المكتبة المحلية.");
        }
        if (!libraryDirectory.isDirectory()) {
            throw new IllegalStateException("مساحة المكتبة المحلية غير صالحة.");
        }
    }

    private File documentFile(String id) throws Exception {
        String safe = validateId(id);
        return new File(libraryDirectory, safe + ".document");
    }

    private JSONObject findItem(String id) throws Exception {
        String safe = validateId(id);
        JSONArray items = catalogue.getJSONArray("items");
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.getJSONObject(i);
            if (safe.equals(item.optString("id"))) return item;
        }
        return null;
    }

    private JSONObject requireItem(String id) throws Exception {
        JSONObject item = findItem(id);
        if (item == null) throw new IllegalArgumentException("لم نعثر على هذا العمل في المكتبة.");
        return item;
    }

    private void replaceItem(String id, JSONObject replacement) throws Exception {
        JSONArray items = catalogue.getJSONArray("items");
        for (int i = 0; i < items.length(); i++) {
            if (id.equals(items.getJSONObject(i).optString("id"))) {
                items.put(i, replacement);
                return;
            }
        }
    }

    private int indexOfItem(String id) throws Exception {
        JSONArray items = catalogue.getJSONArray("items");
        for (int i = 0; i < items.length(); i++) {
            if (id.equals(items.getJSONObject(i).optString("id"))) return i;
        }
        return -1;
    }

    private JSONObject toPublicItem(JSONObject source) throws Exception {
        JSONObject item = new JSONObject();
        String[] fields = new String[]{
                "id", "fileName", "title", "kind", "category", "favorite",
                "addedAt", "lastOpenedAt", "createdAt", "updatedAt", "sizeBytes", "snippet"
        };
        for (String field : fields) {
            if (source.has(field)) item.put(field, source.get(field));
        }
        item.put("tags", source.optJSONArray("tags") == null ? new JSONArray() : new JSONArray(source.getJSONArray("tags").toString()));
        return item;
    }

    private static JSONArray sanitizeTags(JSONArray source) throws Exception {
        JSONArray result = new JSONArray();
        if (source == null) return result;
        for (int i = 0; i < source.length() && result.length() < 12; i++) {
            String tag = cleanText(source.optString(i), 24);
            if (tag.isEmpty() || containsString(result, tag)) continue;
            result.put(tag);
        }
        return result;
    }

    private static boolean containsString(JSONArray array, String candidate) throws Exception {
        for (int i = 0; i < array.length(); i++) {
            if (candidate.equals(array.getString(i))) return true;
        }
        return false;
    }

    private static void validateDocument(byte[] bytes) throws Exception {
        if (bytes == null || bytes.length == 0 || bytes.length > MAX_DOCUMENT_BYTES) {
            throw new IllegalArgumentException("حجم الوثيقة فارغ أو يتجاوز 12 ميغابايت.");
        }
        String json = new String(bytes, StandardCharsets.UTF_8);
        JSONObject wrapper = new JSONObject(json);
        String format = wrapper.optString("format");
        if (!("anouarx-document".equals(format) || "anwar-paper-document".equals(format))
                || wrapper.optInt("version", -1) != 1
                || !(wrapper.opt("envelope") instanceof JSONObject)) {
            throw new IllegalArgumentException("المكتبة تقبل وثائق AnouarX المشفرة فقط (.anouarx أو .anwarx).");
        }
        if ("anouarx-document".equals(format)) {
            String id = wrapper.optString("id");
            String title = cleanText(wrapper.optString("title"), 200);
            String kind = cleanKind(wrapper.optString("kind"));
            if (!id.matches("[a-fA-F0-9-]{16,64}") || title.isEmpty() || kind.isEmpty()
                    || wrapper.optString("createdAt").isEmpty()
                    || wrapper.optString("updatedAt").isEmpty()) {
                throw new IllegalArgumentException("بيانات وثيقة AnouarX غير مكتملة.");
            }
        }
    }

    private static String validateId(String id) {
        if (id == null || !id.matches("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) {
            throw new IllegalArgumentException("معرّف وثيقة المكتبة غير صالح.");
        }
        return id;
    }

    private static String cleanText(String value, int maxLength) {
        if (value == null) return "";
        String cleaned = value.replaceAll("[\\u0000-\\u001f\\u007f]", " ")
                .replaceAll("\\s+", " ").trim();
        if (cleaned.length() > maxLength) cleaned = cleaned.substring(0, maxLength).trim();
        return cleaned;
    }

    private static String cleanKind(String value) {
        if (value == null) return "document";
        String kind = value.trim().toLowerCase(Locale.ROOT);
        return kind.matches("[a-z][a-z0-9-]{0,30}") ? kind : "document";
    }

    private static String cleanFileName(String value) {
        String name = cleanText(value, 120);
        name = name.replaceAll("[\\\\/:*?\"<>|]", "-");
        if (name.startsWith(".")) name = name.substring(1);
        return name;
    }

    private static String titleFromFileName(String name) {
        String title = name == null ? "" : name.replaceFirst("(?i)\\.(anouarx|anwarx)$", "");
        title = cleanText(title, 200);
        return title.isEmpty() ? "عمل مستورد" : title;
    }

    private static String defaultCategory(String kind) {
        String value = kind == null ? "" : kind.toLowerCase(Locale.ROOT);
        if (value.contains("poem") || value.contains("poetry") || value.contains("qasida")) return "قصائد";
        if (value.contains("book") || value.contains("reference")) return "كتب ومراجع";
        if (value.contains("article") || value.contains("research") || value.contains("essay")) return "مقالات وبحوث";
        if (value.contains("story") || value.contains("literature") || value.contains("prose")) return "نصوص أدبية";
        return "أخرى";
    }

    private static String sha256(byte[] bytes) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
        StringBuilder output = new StringBuilder(digest.length * 2);
        for (byte value : digest) output.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        return output.toString();
    }

    private static byte[] readBounded(File file, int maxBytes) throws Exception {
        if (!file.isFile() || file.length() <= 0 || file.length() > maxBytes) {
            throw new IllegalStateException("ملف المكتبة غير موجود أو تجاوز الحد المسموح.");
        }
        try (FileInputStream input = new FileInputStream(file);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int total = 0;
            int count;
            while ((count = input.read(buffer)) != -1) {
                total += count;
                if (total > maxBytes) throw new IllegalStateException("ملف المكتبة تجاوز الحد المسموح أثناء القراءة.");
                output.write(buffer, 0, count);
            }
            return output.toByteArray();
        }
    }

    private static String nowUtc() {
        SimpleDateFormat formatter = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.ROOT);
        formatter.setTimeZone(TimeZone.getTimeZone("UTC"));
        return formatter.format(new Date());
    }
}

package com.anwar.mofakira

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import android.system.Os
import android.system.OsConstants
import org.json.JSONArray
import org.json.JSONObject
import java.io.DataInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.charset.CodingErrorAction
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import java.security.MessageDigest
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Generation-based encrypted storage for long native documents.
 *
 * Chunks are independently AES-GCM authenticated. The encrypted manifest
 * authenticates their order, lengths and hashes. A complete pending generation
 * is verified before the active generation is atomically rotated to backup.
 * readRange() decrypts only overlapping chunks and explicitly reports fallback
 * to the previous committed generation.
 *
 * NativeWritingStore uses this primitive for encrypted full-page draft content.
 * Android EditText still materializes the visible document for IME and rich-text
 * compatibility; lazy/virtualized IME-backed range editing remains a separate step.
 */
internal object NativeEncryptedChunkStore {
    internal const val ROOT_DIRECTORY = "anwar-native-encrypted-chunk-documents"
    internal const val ACTIVE_DIRECTORY = "active"
    internal const val PREVIOUS_DIRECTORY = "previous"
    private const val PENDING_DIRECTORY = "pending"
    internal const val KEY_ALIAS = "anwar_native_chunk_documents_aes_gcm_v1"
    private const val FORMAT = "anwar-encrypted-chunk-document"
    private const val VERSION = 1
    private const val CHUNK_UTF16_UNITS = 32 * 1024
    private const val IV_LENGTH = 12
    private const val TAG_BITS = 128
    private const val CHUNK_MAGIC = "ANWCHNK1"
    private const val MANIFEST_MAGIC = "ANWMANF1"
    private const val MANIFEST_NAME = "manifest.enc"
    private const val MAX_MANIFEST_BYTES = 64 * 1024 * 1024
    private const val MAGIC_HEADER_BYTES = 8
    private const val TAG_BYTES = 16

    internal enum class WriteStage {
        AFTER_STAGE_VERIFICATION,
        AFTER_PREVIOUS_ROTATION
    }

    internal data class Metadata(
        val generation: String,
        val utf16Length: Int,
        val chunkCount: Int,
        val recoveredFromPreviousGeneration: Boolean
    )

    internal data class RangeResult(
        val text: String,
        val generation: String,
        val recoveredFromPreviousGeneration: Boolean
    )

    private data class ChunkDescriptor(
        val index: Int,
        val utf16Length: Int,
        val byteLength: Int,
        val sha256: String
    )

    private data class Manifest(
        val generation: String,
        val utf16Length: Int,
        val chunks: List<ChunkDescriptor>
    )

    private data class Generation(val directory: File, val manifest: Manifest)

    @Synchronized
    fun save(
        context: Context,
        name: String,
        text: String,
        faultInjector: ((WriteStage) -> Unit)? = null
    ): Metadata {
        validateName(name)
        validateWellFormedUtf16(text)
        val key = getOrCreateKey(context)
        val root = documentRoot(context, name)
        if (!root.exists() && !root.mkdirs()) {
            throw IllegalStateException("تعذّر إنشاء مساحة المستند المشفر.")
        }
        require(root.isDirectory) { "مسار المستند المشفر غير صالح." }

        val active = File(root, ACTIVE_DIRECTORY)
        val previous = File(root, PREVIOUS_DIRECTORY)
        val pending = File(root, PENDING_DIRECTORY)
        recoverPendingIfOrphaned(root, name, key)
        prepareExistingGenerationForWrite(active, previous, root, name, key)
        deleteDirectoryIfPresent(pending)

        val generationId = UUID.randomUUID().toString()
        val descriptors = ArrayList<ChunkDescriptor>()
        var start = 0
        var index = 0

        try {
            if (!pending.mkdirs()) {
                throw IllegalStateException("تعذّر تجهيز جيل المستند الجديد.")
            }

            while (start < text.length) {
                var end = minOf(text.length, start + CHUNK_UTF16_UNITS)
                if (end < text.length &&
                    Character.isHighSurrogate(text[end - 1]) &&
                    Character.isLowSurrogate(text[end])
                ) end--
                check(end > start) { "تعذّر تقسيم نص المستند عند حد Unicode صالح." }

                val bytes = text.substring(start, end).toByteArray(StandardCharsets.UTF_8)
                try {
                    val descriptor = ChunkDescriptor(
                        index = index,
                        utf16Length = end - start,
                        byteLength = bytes.size,
                        sha256 = sha256(bytes)
                    )
                    val target = chunkFile(pending, index)
                    encryptFile(
                        target,
                        bytes,
                        key,
                        CHUNK_MAGIC,
                        chunkAad(name, generationId, descriptor)
                    )
                    val verified = decryptFile(
                        target,
                        key,
                        CHUNK_MAGIC,
                        chunkAad(name, generationId, descriptor),
                        maxChunkBytes()
                    )
                    try {
                        check(verified.contentEquals(bytes)) {
                            "لم تتطابق مراجعة أحد مقاطع المستند المشفر."
                        }
                    } finally {
                        verified.fill(0)
                    }
                    descriptors += descriptor
                } finally {
                    bytes.fill(0)
                }
                start = end
                index++
            }

            val manifest = Manifest(generationId, text.length, descriptors)
            val encodedManifest = encodeManifest(manifest)
            try {
                encryptFile(
                    File(pending, MANIFEST_NAME),
                    encodedManifest,
                    key,
                    MANIFEST_MAGIC,
                    manifestAad(name)
                )
            } finally {
                encodedManifest.fill(0)
            }
            syncDirectory(pending)

            val verifiedManifest = readManifest(pending, name, key)
            check(verifiedManifest.generation == generationId &&
                verifiedManifest.utf16Length == text.length &&
                verifiedManifest.chunks == descriptors
            ) { "لم تتطابق مراجعة بيان المستند قبل التثبيت." }

            faultInjector?.invoke(WriteStage.AFTER_STAGE_VERIFICATION)

            // Discard only the oldest backup after the pending generation is verified.
            deleteDirectoryIfPresent(previous)
            var activeRotated = false
            try {
                if (active.exists()) {
                    Os.rename(active.absolutePath, previous.absolutePath)
                    activeRotated = true
                    syncDirectory(root)
                }
                faultInjector?.invoke(WriteStage.AFTER_PREVIOUS_ROTATION)
                Os.rename(pending.absolutePath, active.absolutePath)
                syncDirectory(root)
            } catch (error: Exception) {
                if (activeRotated && previous.exists() && !active.exists()) {
                    runCatching {
                        Os.rename(previous.absolutePath, active.absolutePath)
                        syncDirectory(root)
                    }
                }
                throw error
            }

            return Metadata(generationId, text.length, descriptors.size, false)
        } catch (error: Exception) {
            deleteDirectoryIfPresent(pending)
            throw error
        }
    }

    @Synchronized
    fun metadata(context: Context, name: String): Metadata? {
        validateName(name)
        val root = documentRoot(context, name)
        if (!root.exists()) return null
        val activeDirectory = File(root, ACTIVE_DIRECTORY)
        val previousDirectory = File(root, PREVIOUS_DIRECTORY)
        val pendingDirectory = File(root, PENDING_DIRECTORY)
        if (!activeDirectory.exists() && !previousDirectory.exists() && !pendingDirectory.exists()) return null
        val key = getExistingKey()
        recoverPendingIfOrphaned(root, name, key)

        val active = readGenerationOrNull(activeDirectory, name, key)
        if (active != null) {
            return Metadata(
                active.manifest.generation,
                active.manifest.utf16Length,
                active.manifest.chunks.size,
                false
            )
        }
        val previous = readGenerationOrNull(previousDirectory, name, key)
            ?: throw IllegalStateException("تعذّرت قراءة بيانات الجيلين؛ احتفظنا بالملفات ولم ننشئ مستندًا فارغًا.")
        return Metadata(
            previous.manifest.generation,
            previous.manifest.utf16Length,
            previous.manifest.chunks.size,
            true
        )
    }

    /**
     * Reads a UTF-16 range without materializing the rest of the document.
     * A failed active chunk is retried against the previous committed generation.
     */
    @Synchronized
    fun readRange(context: Context, name: String, start: Int, end: Int): RangeResult? {
        validateName(name)
        val root = documentRoot(context, name)
        if (!root.exists()) return null
        val activeDirectory = File(root, ACTIVE_DIRECTORY)
        val previousDirectory = File(root, PREVIOUS_DIRECTORY)
        val pendingDirectory = File(root, PENDING_DIRECTORY)
        if (!activeDirectory.exists() && !previousDirectory.exists() && !pendingDirectory.exists()) return null
        val key = getExistingKey()
        recoverPendingIfOrphaned(root, name, key)

        val active = readGenerationOrNull(activeDirectory, name, key)
        val previous = readGenerationOrNull(previousDirectory, name, key)

        if (active != null) {
            try {
                return RangeResult(
                    readRangeFromGeneration(active, name, key, start, end),
                    active.manifest.generation,
                    false
                )
            } catch (activeError: Exception) {
                if (previous == null) throw activeError
                try {
                    return RangeResult(
                        readRangeFromGeneration(previous, name, key, start, end),
                        previous.manifest.generation,
                        true
                    )
                } catch (_: Exception) {
                    throw activeError
                }
            }
        }

        if (previous != null) {
            return RangeResult(
                readRangeFromGeneration(previous, name, key, start, end),
                previous.manifest.generation,
                true
            )
        }
        throw IllegalStateException("بيان المستند غير قابل للقراءة؛ لم نستبدل أي جيل محفوظ.")
    }

    @Synchronized
    fun readAll(context: Context, name: String): RangeResult? {
        validateName(name)
        val root = documentRoot(context, name)
        if (!root.exists()) return null
        val activeDirectory = File(root, ACTIVE_DIRECTORY)
        val previousDirectory = File(root, PREVIOUS_DIRECTORY)
        val pendingDirectory = File(root, PENDING_DIRECTORY)
        if (!activeDirectory.exists() && !previousDirectory.exists() && !pendingDirectory.exists()) return null
        val key = getExistingKey()
        recoverPendingIfOrphaned(root, name, key)

        val active = readGenerationOrNull(activeDirectory, name, key)
        val previous = readGenerationOrNull(previousDirectory, name, key)
        if (active != null) {
            try {
                return RangeResult(
                    readRangeFromGeneration(active, name, key, 0, active.manifest.utf16Length),
                    active.manifest.generation,
                    false
                )
            } catch (activeError: Exception) {
                if (previous == null) throw activeError
                try {
                    return RangeResult(
                        readRangeFromGeneration(previous, name, key, 0, previous.manifest.utf16Length),
                        previous.manifest.generation,
                        true
                    )
                } catch (_: Exception) {
                    throw activeError
                }
            }
        }
        if (previous != null) {
            return RangeResult(
                readRangeFromGeneration(previous, name, key, 0, previous.manifest.utf16Length),
                previous.manifest.generation,
                true
            )
        }
        throw IllegalStateException("تعذّرت قراءة أجيال المستند؛ لم نحذف الملفات أو ننشئ محتوى فارغًا.")
    }

    @Synchronized
    fun remove(context: Context, name: String) {
        validateName(name)
        val root = documentRoot(context, name)
        if (!root.exists()) return
        deleteDirectoryIfPresent(root)
        check(!root.exists()) { "لم يكتمل حذف أجيال المستند المشفر." }
    }

    /**
     * A process can stop after the staged generation is fully written but
     * before the first generation is promoted. If no committed generation
     * exists, verify that pending candidate completely before recovering it.
     * An incomplete pending directory is preserved and reported as an error.
     */
    private fun recoverPendingIfOrphaned(root: File, name: String, key: SecretKey) {
        val active = File(root, ACTIVE_DIRECTORY)
        val previous = File(root, PREVIOUS_DIRECTORY)
        val pending = File(root, PENDING_DIRECTORY)
        if (active.exists() || previous.exists() || !pending.exists()) return

        val candidate = Generation(pending, readManifest(pending, name, key))
        verifyGeneration(candidate, name, key)
        Os.rename(pending.absolutePath, active.absolutePath)
        syncDirectory(root)
    }

    private fun prepareExistingGenerationForWrite(
        active: File,
        previous: File,
        root: File,
        name: String,
        key: SecretKey
    ) {
        if (active.exists()) {
            val current = Generation(active, readManifest(active, name, key))
            verifyGeneration(current, name, key)
            return
        }
        if (previous.exists()) {
            val recoverable = Generation(previous, readManifest(previous, name, key))
            verifyGeneration(recoverable, name, key)
            Os.rename(previous.absolutePath, active.absolutePath)
            syncDirectory(root)
        }
    }

    /** Authenticates every chunk without materializing the complete document. */
    private fun verifyGeneration(generation: Generation, name: String, key: SecretKey) {
        generation.manifest.chunks.forEach { descriptor ->
            val bytes = decryptFile(
                chunkFile(generation.directory, descriptor.index),
                key,
                CHUNK_MAGIC,
                chunkAad(name, generation.manifest.generation, descriptor),
                maxChunkBytes()
            )
            try {
                check(bytes.size == descriptor.byteLength && sha256(bytes) == descriptor.sha256) {
                    "فشل التحقق من أحد مقاطع المستند السابق؛ أوقفنا الحفظ للحفاظ عليه."
                }
                val chunk = decodeUtf8(bytes)
                check(chunk.length == descriptor.utf16Length) {
                    "طول أحد مقاطع المستند السابق غير مطابق؛ أوقفنا الحفظ للحفاظ عليه."
                }
            } finally {
                bytes.fill(0)
            }
        }
    }

    private fun readGenerationOrNull(directory: File, name: String, key: SecretKey): Generation? {
        if (!directory.exists()) return null
        return try {
            Generation(directory, readManifest(directory, name, key))
        } catch (_: Exception) {
            null
        }
    }

    private fun readRangeFromGeneration(
        generation: Generation,
        name: String,
        key: SecretKey,
        start: Int,
        end: Int
    ): String {
        val manifest = generation.manifest
        require(start in 0..manifest.utf16Length && end in start..manifest.utf16Length) {
            "نطاق قراءة المستند خارج الحدود."
        }
        requireBoundary(generation, name, key, start)
        requireBoundary(generation, name, key, end)
        if (start == end) return ""

        val output = StringBuilder(end - start)
        var cursor = 0
        for (descriptor in manifest.chunks) {
            val chunkEnd = cursor + descriptor.utf16Length
            val from = maxOf(start, cursor)
            val to = minOf(end, chunkEnd)
            if (from < to) {
                val bytes = decryptFile(
                    chunkFile(generation.directory, descriptor.index),
                    key,
                    CHUNK_MAGIC,
                    chunkAad(name, manifest.generation, descriptor),
                    maxChunkBytes()
                )
                try {
                    check(bytes.size == descriptor.byteLength && sha256(bytes) == descriptor.sha256) {
                        "فشل التحقق من بصمة أحد مقاطع المستند."
                    }
                    val chunk = decodeUtf8(bytes)
                    check(chunk.length == descriptor.utf16Length) {
                        "طول أحد مقاطع المستند لا يطابق البيان الموثق."
                    }
                    output.append(chunk, from - cursor, to - cursor)
                } finally {
                    bytes.fill(0)
                }
            }
            cursor = chunkEnd
            if (cursor >= end) break
        }
        check(cursor >= end) { "بيان المستند لا يغطي نطاق القراءة المطلوب." }
        return output.toString()
    }

    private fun requireBoundary(
        generation: Generation,
        name: String,
        key: SecretKey,
        offset: Int
    ) {
        val total = generation.manifest.utf16Length
        require(offset in 0..total) { "إزاحة المستند خارج الحدود." }
        if (offset == 0 || offset == total) return
        val before = readCharAt(generation, name, key, offset - 1)
        val after = readCharAt(generation, name, key, offset)
        require(!(Character.isHighSurrogate(before) && Character.isLowSurrogate(after))) {
            "إزاحة المستند تقسم زوج Unicode."
        }
    }

    private fun readCharAt(
        generation: Generation,
        name: String,
        key: SecretKey,
        offset: Int
    ): Char {
        var cursor = 0
        for (descriptor in generation.manifest.chunks) {
            val next = cursor + descriptor.utf16Length
            if (offset < next) {
                val bytes = decryptFile(
                    chunkFile(generation.directory, descriptor.index),
                    key,
                    CHUNK_MAGIC,
                    chunkAad(name, generation.manifest.generation, descriptor),
                    maxChunkBytes()
                )
                try {
                    check(bytes.size == descriptor.byteLength && sha256(bytes) == descriptor.sha256) {
                        "فشل التحقق من أحد مقاطع المستند."
                    }
                    val chunk = decodeUtf8(bytes)
                    check(chunk.length == descriptor.utf16Length)
                    return chunk[offset - cursor]
                } finally {
                    bytes.fill(0)
                }
            }
            cursor = next
        }
        throw IllegalArgumentException("إزاحة المستند خارج حدود المقاطع.")
    }

    private fun readManifest(directory: File, name: String, key: SecretKey): Manifest {
        val file = File(directory, MANIFEST_NAME)
        require(file.isFile &&
            file.length() in (MAGIC_HEADER_BYTES + IV_LENGTH + TAG_BYTES).toLong()..MAX_MANIFEST_BYTES.toLong()
        ) { "بيان المستند المشفر غير موجود أو يتجاوز الحجم الآمن." }
        val plaintext = decryptFile(file, key, MANIFEST_MAGIC, manifestAad(name), MAX_MANIFEST_BYTES)
        return try {
            decodeManifest(plaintext)
        } finally {
            plaintext.fill(0)
        }
    }

    private fun encodeManifest(manifest: Manifest): ByteArray {
        val json = JSONObject()
            .put("format", FORMAT)
            .put("version", VERSION)
            .put("generation", manifest.generation)
            .put("utf16Length", manifest.utf16Length)
            .put("chunks", JSONArray().apply {
                manifest.chunks.forEach { chunk ->
                    put(JSONObject()
                        .put("index", chunk.index)
                        .put("utf16Length", chunk.utf16Length)
                        .put("byteLength", chunk.byteLength)
                        .put("sha256", chunk.sha256))
                }
            })
        return json.toString().toByteArray(StandardCharsets.UTF_8)
    }

    private fun decodeManifest(bytes: ByteArray): Manifest {
        val json = JSONObject(decodeUtf8(bytes))
        require(json.optString("format") == FORMAT && json.optInt("version", -1) == VERSION) {
            "صيغة بيان المستند غير مدعومة."
        }
        val generation = json.getString("generation")
        require(runCatching { UUID.fromString(generation) }.isSuccess) {
            "معرّف جيل المستند غير صالح."
        }
        val totalLength = json.getInt("utf16Length")
        require(totalLength >= 0) { "طول المستند في البيان غير صالح." }
        val array = json.getJSONArray("chunks")
        val chunks = ArrayList<ChunkDescriptor>(array.length())
        var summedLength = 0L
        for (i in 0 until array.length()) {
            val item = array.getJSONObject(i)
            val descriptor = ChunkDescriptor(
                item.getInt("index"),
                item.getInt("utf16Length"),
                item.getInt("byteLength"),
                item.getString("sha256")
            )
            require(descriptor.index == i &&
                descriptor.utf16Length in 1..CHUNK_UTF16_UNITS &&
                descriptor.byteLength in 1..maxChunkBytes() &&
                descriptor.sha256.matches(Regex("^[a-f0-9]{64}$"))
            ) { "أحد مراجع مقاطع المستند غير صالح." }
            summedLength += descriptor.utf16Length.toLong()
            chunks += descriptor
        }
        require(summedLength == totalLength.toLong() &&
            ((totalLength == 0 && chunks.isEmpty()) || (totalLength > 0 && chunks.isNotEmpty()))
        ) { "إجمالي أطوال مقاطع المستند لا يطابق البيان." }
        return Manifest(generation, totalLength, chunks)
    }

    private fun encryptFile(
        target: File,
        plaintext: ByteArray,
        key: SecretKey,
        magic: String,
        aad: ByteArray
    ) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key)
        cipher.updateAAD(aad)
        val iv = cipher.iv
        require(iv.size == IV_LENGTH)
        val encrypted = cipher.doFinal(plaintext)
        try {
            FileOutputStream(target).use { output ->
                output.write(magic.toByteArray(StandardCharsets.US_ASCII))
                output.write(iv)
                output.write(encrypted)
                output.fd.sync()
            }
        } finally {
            iv.fill(0)
            encrypted.fill(0)
            aad.fill(0)
        }
    }

    private fun decryptFile(
        source: File,
        key: SecretKey,
        expectedMagic: String,
        aad: ByteArray,
        maximumBytes: Int
    ): ByteArray {
        try {
            require(source.isFile &&
                source.length() in (MAGIC_HEADER_BYTES + IV_LENGTH + TAG_BYTES).toLong()..
                    (maximumBytes + MAGIC_HEADER_BYTES + IV_LENGTH + TAG_BYTES).toLong()
            ) { "ملف مقطع المستند غير موجود أو يتجاوز الحجم المتوقع." }
            DataInputStream(FileInputStream(source)).use { input ->
                val magic = ByteArray(MAGIC_HEADER_BYTES)
                input.readFully(magic)
                require(String(magic, StandardCharsets.US_ASCII) == expectedMagic) {
                    "رأس ملف مقطع المستند غير صالح."
                }
                val iv = ByteArray(IV_LENGTH)
                input.readFully(iv)
                val ciphertext = input.readBytes()
                try {
                    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                    cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, iv))
                    cipher.updateAAD(aad)
                    return cipher.doFinal(ciphertext).also {
                        require(it.size <= maximumBytes) { "مقطع المستند يتجاوز حجمه المسموح." }
                    }
                } finally {
                    iv.fill(0)
                    ciphertext.fill(0)
                }
            }
        } finally {
            aad.fill(0)
        }
    }

    private fun getOrCreateKey(context: Context): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = store.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        val root = File(context.filesDir, ROOT_DIRECTORY)
        val retainedData = root.listFiles()?.any { child ->
            child.isDirectory && child.listFiles()?.isNotEmpty() == true
        } == true
        check(!retainedData) {
            "ملفات مستندات مشفرة موجودة لكن مفتاحها المحلي غير متاح. أوقفنا الإنشاء لحماية النسخ السابقة."
        }
        return generateNewKeystoreKey(KEY_ALIAS)
    }

    /**
     * Creates a fresh non-exportable AES-256-GCM Android Keystore key.
     * The shared helper lets instrumentation verify the actual hardware
     * security level using an isolated throwaway alias, without touching the
     * production alias or any user's encrypted documents.
     */
    internal fun generateNewKeystoreKey(alias: String): SecretKey {
        require(alias.isNotBlank()) { "Android Keystore alias is required." }
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        check(!store.containsAlias(alias)) { "A fresh Android Keystore alias is required." }

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        val builder = KeyGenParameterSpec.Builder(
            alias,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)

        // The chunk store contains the actual long-form note text, not just a
        // pointer. Prefer StrongBox for new keys, while preserving every
        // existing production alias because it may protect documents on disk.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                builder.setIsStrongBoxBacked(true)
                generator.init(builder.build())
                return generator.generateKey()
            } catch (_: StrongBoxUnavailableException) {
                // StrongBox is optional. Clean up a partial alias before the
                // supported Android Keystore fallback.
                runCatching {
                    if (store.containsAlias(alias)) store.deleteEntry(alias)
                }
                builder.setIsStrongBoxBacked(false)
            }
        }

        generator.init(builder.build())
        return generator.generateKey()
    }

    private fun getExistingKey(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return store.getKey(KEY_ALIAS, null) as? SecretKey
            ?: throw IllegalStateException("مفتاح المستندات المشفرة غير متاح؛ لم ننشئ بديلاً.")
    }

    private fun documentRoot(context: Context, name: String): File =
        File(File(context.filesDir, ROOT_DIRECTORY), name)

    private fun chunkFile(directory: File, index: Int): File =
        File(directory, "chunk-" + index.toString().padStart(8, '0') + ".enc")

    private fun chunkAad(name: String, generation: String, chunk: ChunkDescriptor): ByteArray =
        ("anwar-chunk-v1|" + name + "|" + generation + "|" +
            chunk.index + "|" + chunk.utf16Length + "|" + chunk.byteLength + "|" + chunk.sha256)
            .toByteArray(StandardCharsets.UTF_8)

    private fun manifestAad(name: String): ByteArray =
        ("anwar-manifest-v1|" + name).toByteArray(StandardCharsets.UTF_8)

    private fun sha256(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes)
            .joinToString("") { "%02x".format(it) }

    private fun decodeUtf8(bytes: ByteArray): String =
        StandardCharsets.UTF_8.newDecoder()
            .onMalformedInput(CodingErrorAction.REPORT)
            .onUnmappableCharacter(CodingErrorAction.REPORT)
            .decode(ByteBuffer.wrap(bytes))
            .toString()

    private fun validateWellFormedUtf16(text: String) {
        var index = 0
        while (index < text.length) {
            val current = text[index]
            if (Character.isHighSurrogate(current)) {
                require(index + 1 < text.length && Character.isLowSurrogate(text[index + 1])) {
                    "يحتوي النص على زوج Unicode غير مكتمل."
                }
                index += 2
            } else {
                require(!Character.isLowSurrogate(current)) {
                    "يحتوي النص على وحدة Unicode منفردة."
                }
                index++
            }
        }
    }

    private fun deleteDirectoryIfPresent(directory: File) {
        if (!directory.exists()) return
        check(directory.deleteRecursively() && !directory.exists()) {
            "تعذّر تنظيف جيل المستند المؤقت أو القديم."
        }
    }

    private fun syncDirectory(directory: File) {
        val descriptor = Os.open(
            directory.absolutePath,
            OsConstants.O_RDONLY,
            0
        )
        try {
            Os.fsync(descriptor)
        } finally {
            Os.close(descriptor)
        }
    }

    private fun validateName(name: String) {
        require(name.matches(Regex("[A-Za-z0-9._-]{1,80}")) && name != "." && name != "..") {
            "اسم المستند المشفر غير صالح."
        }
    }

    private fun maxChunkBytes(): Int = CHUNK_UTF16_UNITS * 4
}

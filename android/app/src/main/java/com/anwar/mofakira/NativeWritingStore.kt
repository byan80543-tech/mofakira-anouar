package com.anwar.mofakira

import android.content.Context
import org.json.JSONObject

internal data class NativeWritingDraft(
    val title: String,
    val text: String,
    val updatedAt: Long
)

internal object NativeWritingStore {
    private const val NAMESPACE = "native-writing-draft-v1"
    private const val FORMAT = "anwar-native-writing-draft"
    private const val VERSION = 1
    const val MAX_TITLE_CHARS = 120
    const val MAX_TEXT_CHARS = 50_000

    fun load(context: Context): NativeWritingDraft {
        val stored = AnwarEncryptedStore.read(context, NAMESPACE)
            ?: return NativeWritingDraft("قصيدة جديدة", "", 0L)
        val document = JSONObject(stored)
        require(document.optString("format") == FORMAT &&
            document.optInt("version", -1) == VERSION
        ) { "صيغة مسودة الكتابة المشفرة غير مدعومة؛ احتفظنا بالبيانات كما هي." }

        require(document.has("title") && document.has("text") && document.has("updatedAt")) {
            "حقول المسودة المشفرة ناقصة؛ احتفظنا بالبيانات كما هي ولم نكتب فوقها."
        }
        val title = document.getString("title")
        val text = document.getString("text")
        val updatedAt = document.getLong("updatedAt")
        require(title.isNotBlank() && updatedAt >= 0L &&
            title.length <= MAX_TITLE_CHARS && text.length <= MAX_TEXT_CHARS) {
            "تجاوزت المسودة حدود القراءة الآمنة؛ لم نغيّر النسخة المحفوظة."
        }
        return NativeWritingDraft(title, text, updatedAt)
    }

    fun save(context: Context, title: String, text: String): NativeWritingDraft {
        val safeTitle = title.trim().ifEmpty { "قصيدة جديدة" }
        require(safeTitle.length <= MAX_TITLE_CHARS) {
            "عنوان المسودة أطول من الحد المسموح."
        }
        require(text.length <= MAX_TEXT_CHARS) {
            "نص المسودة أطول من الحد الآمن للحفظ."
        }

        // Refuse to replace an unreadable or unsupported prior envelope.
        // This keeps a damaged draft intact instead of treating it as empty.
        load(context)
        val draft = NativeWritingDraft(safeTitle, text, System.currentTimeMillis())
        val encoded = JSONObject()
            .put("format", FORMAT)
            .put("version", VERSION)
            .put("title", draft.title)
            .put("text", draft.text)
            .put("updatedAt", draft.updatedAt)
            .toString()

        // AnwarEncryptedStore performs an authenticated AES-GCM write and
        // read-back verification, rolling back the old envelope on failure.
        AnwarEncryptedStore.write(context, NAMESPACE, encoded)
        val verified = load(context)
        check(verified.title == draft.title &&
            verified.text == draft.text &&
            verified.updatedAt == draft.updatedAt
        ) { "لم تتطابق مراجعة المسودة بعد الحفظ؛ احتفظنا بالنسخة السابقة." }
        return verified
    }
}

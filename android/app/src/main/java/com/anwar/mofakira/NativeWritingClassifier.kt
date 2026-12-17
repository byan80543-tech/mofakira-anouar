package com.anwar.mofakira

/**
 * Local writing-context classifier. It never rewrites the author's text and
 * never submits it to a service. An explicit work type always takes priority;
 * automatic poem detection is deliberately conservative.
 */
internal enum class NativeWritingKind {
    FREE, POEM, PROSE, LIST, IDEA
}

internal data class NativeWritingContext(
    val kind: NativeWritingKind,
    val confidence: Double,
    val canAnalyzeProsody: Boolean,
    val explanation: String
)

internal object NativeWritingClassifier {
    private val explicitVerseSeparator = Regex("""\s*(?:\*{3}|…|\.{3,}|\|)\s*""")
    private val bulletLine = Regex("""^(?:[-–—•●▪◦*]\s+|(?:\d{1,3}|[٠-٩]{1,3})[.)،-]\s+)""")
    private val ideaOpening = Regex("""^(?:فكرة|اقتراح|مشروع|ماذا\s+لو|أقترح|اقترح)(?:\s|[:：\-–]|$)""")

    fun resolve(source: String, workType: String = "auto"): NativeWritingContext {
        val text = normalize(source)
        val type = workType.takeIf { it in WORK_TYPES } ?: "auto"
        if (text.isBlank()) {
            return NativeWritingContext(
                NativeWritingKind.FREE, 0.0, false,
                "اكتب أولاً؛ ستتعرف المفكرة إلى طبيعة العمل تلقائياً."
            )
        }

        when (type) {
            "poem" -> return poem(1.0, "اختير نوع العمل يدوياً: قصيدة.")
            "text" -> return nonPoem(NativeWritingKind.PROSE, 1.0, "نوع العمل المحدد نص.")
            "idea" -> return nonPoem(NativeWritingKind.IDEA, 1.0, "نوع العمل المحدد فكرة.")
        }

        val lines = text.lineSequence().map(String::trim).filter(String::isNotEmpty).toList()
        val first = stripArabicMarks(lines.firstOrNull().orEmpty())

        if (ideaOpening.containsMatchIn(first) && wordCount(text) >= 4) {
            return nonPoem(NativeWritingKind.IDEA, 0.94, "يبدو أن هذا العمل فكرة أو اقتراح.")
        }

        val bulletCount = lines.count { bulletLine.containsMatchIn(it) }
        if (lines.size >= 3 && bulletCount.toDouble() / lines.size >= 0.6) {
            return nonPoem(NativeWritingKind.LIST, 0.92, "يبدو أن هذا العمل قائمة أو بنود متتابعة.")
        }

        val hasExplicitCouplet = lines.any { line ->
            val parts = explicitVerseSeparator.split(line).filter(String::isNotBlank)
            parts.size == 2 && parts.all { wordCount(it) in 1..14 }
        }
        if (hasExplicitCouplet) {
            return poem(0.97, "عُثر على صدر وعجز مفصولين بعلامة واضحة.")
        }

        if (lines.size == 2) {
            val counts = lines.map(::wordCount)
            if (counts.all { it in 1..14 } && counts.sum() <= 24 &&
                lines.all { it.length <= 160 }
            ) {
                return poem(0.82, "يبدو أن السطرين يشكلان صدر بيت وعجزه.")
            }
        }

        if (lines.size >= 3) {
            val counts = lines.map(::wordCount)
            val shortRatio = counts.count { it in 1..12 }.toDouble() / counts.size
            val average = counts.average()
            val longest = lines.maxOfOrNull(String::length) ?: 0
            if (shortRatio >= 0.8 && average <= 9.0 && counts.maxOrNull()!! <= 14 && longest <= 140) {
                return poem(0.84, "تبدو الأسطر أبياتاً شعرية قصيرة.")
            }
        }

        if (text.length >= 120 && wordCount(text) >= 20) {
            return nonPoem(NativeWritingKind.PROSE, 0.80, "يبدو أن هذا العمل نص متصل.")
        }

        return NativeWritingContext(
            NativeWritingKind.FREE,
            0.35,
            false,
            "كتابة حرة؛ اختر «قصيدة» عند رغبتك في فحص بيت أو شطر."
        )
    }

    private fun poem(confidence: Double, explanation: String) =
        NativeWritingContext(NativeWritingKind.POEM, confidence, true, explanation)

    private fun nonPoem(kind: NativeWritingKind, confidence: Double, explanation: String) =
        NativeWritingContext(kind, confidence, false, explanation)

    private fun normalize(value: String): String = value
        .take(MAX_CHARS)
        .replace('\u200B'.toString(), "")
        .replace("\r\n", "\n")
        .replace('\r', '\n')
        .replace('\u00A0', ' ')
        .replace(Regex("[ \t]+\n"), "\n")
        .trim()

    private fun stripArabicMarks(value: String) =
        value.replace(Regex("[\u064B-\u065F\u0670\u0640]"), "")

    private fun wordCount(value: String) =
        Regex("\\S+").findAll(value).count()

    const val MAX_CHARS = 50_000
    val WORK_TYPES = setOf("auto", "poem", "text", "idea")
}

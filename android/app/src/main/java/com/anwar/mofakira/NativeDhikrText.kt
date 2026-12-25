package com.anwar.mofakira

import java.text.Normalizer
import java.util.Locale

/** Comparison-only Arabic text normalization; saved and displayed words are untouched. */
internal object NativeDhikrText {
    private val marks = Regex("[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]")
    private val separators = Regex("[\\p{P}\\p{Z}\\s\\u0640]+")

    fun duplicateKey(value: String): String =
        Normalizer.normalize(value, Normalizer.Form.NFD)
            .replace(marks, "")
            .replace(separators, "")
            .replace(Regex("[أإآٱ]"), "ا")
            .replace("ى", "ي")
            .lowercase(Locale.ROOT)
}

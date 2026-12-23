package com.anwar.mofakira

import java.text.BreakIterator
import java.util.Locale

internal object NativeWritingTextTransforms {
    /** Reverses user-perceived character boundaries without splitting surrogate pairs or combining marks. */
    fun reverseCharacters(source: String): String {
        if (source.isEmpty()) return source
        val iterator = BreakIterator.getCharacterInstance(Locale("ar"))
        iterator.setText(source)
        val clusters = mutableListOf<String>()
        var start = iterator.first()
        var end = iterator.next()
        while (end != BreakIterator.DONE) {
            clusters += source.substring(start, end)
            start = end
            end = iterator.next()
        }
        return clusters.asReversed().joinToString("")
    }
}

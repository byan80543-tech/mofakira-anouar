package com.anwar.mofakira

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test

class NativeWritingStoreTest {
    @Test
    fun draftParserRestoresNativeDividerFormatting() {
        val format = JSONObject()
            .put("start", 0)
            .put("end", 2)
            .put("kind", "divider")
        val snapshot = JSONObject()
            .put("format", "anwar-native-writing-draft")
            .put("version", 1)
            .put("title", "فاصل")
            .put("text", "\u2063\n")
            .put("updatedAt", 1_800_000_000_000L)
            .put("formats", JSONArray().put(format))
            .put("tables", JSONArray())
            .toString()

        val restored = NativeWritingStore.parseSnapshot(snapshot)

        assertEquals("divider", restored.formats.single().kind)
        assertEquals(0, restored.formats.single().start)
        assertEquals(2, restored.formats.single().end)
    }

    @Test
    fun draftParserAcceptsTextBeyondFormerFiftyThousandCharacterCeiling() {
        val longText = buildString {
            repeat(2_500) { append("سطر عربي طويل محفوظ بالكامل\n") }
        }
        check(longText.length > 50_000)

        val snapshot = JSONObject()
            .put("format", "anwar-native-writing-draft")
            .put("version", 1)
            .put("title", "عمل طويل")
            .put("text", longText)
            .put("updatedAt", 1_800_000_000_000L)
            .put("formats", org.json.JSONArray())
            .put("tables", org.json.JSONArray())
            .toString()

        val restored = NativeWritingStore.parseSnapshot(snapshot)

        assertEquals(longText, restored.text)
        assertEquals(longText.length, restored.text.length)
    }
}

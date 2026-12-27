package com.anwar.mofakira

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.assertThrows
import org.junit.Test
import java.nio.charset.StandardCharsets

class NativeNotebookCodecTest {
    private fun codec() = NativeNotebookCodec(
        htmlToPlainText = { html -> html.replace(Regex("<[^>]*>"), "") },
        clockNowMs = { 1_800_000_000_000L }
    )

    private fun sampleNotes(): List<NativeNotebookNote> {
        val firstId = NoteId.parse("note-first")
        val secondId = NoteId.parse("note-second")
        val history = NativeNotebookHistoryVersion(
            title = "عنوان سابق",
            type = "poem",
            text = "بيت قديم",
            updatedAt = 1_700_000_000_000L,
            font = "serif",
            sizeSp = 21,
            textColor = 0xFF334455.toInt(),
            paper = "poetry",
            pinned = true,
            richHtml = "<div><b>بيت قديم</b></div>",
            tags = listOf("شعر"),
            links = listOf(secondId)
        )
        return listOf(
            NativeNotebookNote(
                id = firstId,
                title = "قصيدة",
                type = "poem",
                text = "هذا نص القصيدة",
                pinned = true,
                updatedAt = 1_710_000_000_000L,
                font = "serif",
                sizeSp = 24,
                textColor = 0xFF23303A.toInt(),
                paper = "poetry",
                history = listOf(history),
                richHtml = "<div><b>هذا نص القصيدة</b></div>",
                tags = listOf("شعر", "قصيدة"),
                links = listOf(secondId)
            ),
            NativeNotebookNote(
                id = secondId,
                title = "فكرة",
                type = "idea",
                text = "فكرة محلية",
                pinned = false,
                updatedAt = 1_720_000_000_000L,
                font = "sans-serif",
                sizeSp = 20,
                textColor = 0xFF445566.toInt(),
                paper = "plain",
                links = listOf(firstId)
            )
        )
    }

    @Test
    fun localJsonRoundTripPreservesDomainAndLegacyWireFields() {
        val codec = codec()
        val original = sampleNotes()
        val encoded = codec.encodeNotes(original)
        val json = JSONObject(String(encoded, StandardCharsets.UTF_8))
        val records = json.getJSONArray("notes")
        val firstRecord = records.getJSONObject(0)

        assertEquals(NativeNotebookCodec.FORMAT_VERSION, json.getInt("formatVersion"))
        assertEquals("note-first", firstRecord.getString("id"))
        assertTrue(firstRecord.get("id") is String)
        assertTrue(firstRecord.getJSONArray("links").get(0) is String)
        assertEquals(14, firstRecord.length())
        listOf("title", "type", "text", "pin", "ts", "font", "size", "textColor", "paper", "html", "tags", "links", "history")
            .forEach { field -> assertTrue("missing legacy field: $field", firstRecord.has(field)) }

        val decoded = codec.decodeNotes(encoded)
        assertEquals(original, decoded)
    }

    @Test
    fun portableSnapshotRoundTripPreservesIdsLinksHistoryAndWireFormat() {
        val codec = codec()
        val original = sampleNotes()
        val snapshotText = codec.encodePortableSnapshot(original)
        val snapshot = JSONObject(snapshotText)
        val firstRecord = snapshot.getJSONArray("notes").getJSONObject(0)

        assertEquals(NativeNotebookCodec.PORTABLE_FORMAT, snapshot.getString("snapshotFormat"))
        assertEquals(NativeNotebookCodec.PORTABLE_VERSION, snapshot.getInt("snapshotVersion"))
        assertEquals("note-first", firstRecord.getString("id"))
        assertEquals(14, firstRecord.length())
        assertEquals("Amiri", firstRecord.getString("font"))
        assertEquals("poetry", firstRecord.getString("paper"))
        listOf("title", "type", "text", "pin", "ts", "font", "size", "textColor", "paper", "html", "tags", "links", "history")
            .forEach { field -> assertTrue("missing portable field: $field", firstRecord.has(field)) }
        assertTrue(firstRecord.getJSONArray("links").get(0) is String)

        val decoded = codec.decodePortableNotes(snapshotText)
        assertEquals(original, decoded)
    }

    @Test
    fun legacyRecordsWithoutTagsOrLinksRemainReadable() {
        val legacyRecord = localRecord("legacy").also {
            it.remove("tags")
            it.remove("links")
        }
        val payload = JSONObject()
            .put("formatVersion", NativeNotebookCodec.FORMAT_VERSION)
            .put("notes", JSONArray().put(legacyRecord))
            .toString()
            .toByteArray(StandardCharsets.UTF_8)

        val decoded = codec().decodeNotes(payload).single()

        assertTrue(decoded.tags.isEmpty())
        assertTrue(decoded.links.isEmpty())
    }

    @Test
    fun localDecoderRejectsUnsupportedFormatVersion() {
        val unsupported = JSONObject()
            .put("formatVersion", NativeNotebookCodec.FORMAT_VERSION + 1)
            .put("notes", JSONArray())
            .toString()
            .toByteArray(StandardCharsets.UTF_8)

        assertThrows(IllegalArgumentException::class.java) {
            codec().decodeNotes(unsupported)
        }
    }

    @Test
    fun localDecoderRejectsDuplicateIdentifiersInsteadOfMergingRecords() {
        val duplicate = JSONObject()
            .put("formatVersion", NativeNotebookCodec.FORMAT_VERSION)
            .put(
                "notes",
                JSONArray()
                    .put(localRecord("duplicate"))
                    .put(localRecord("duplicate"))
            )
            .toString()
            .toByteArray(StandardCharsets.UTF_8)

        assertThrows(IllegalArgumentException::class.java) {
            codec().decodeNotes(duplicate)
        }
    }

    @Test
    fun decoderRemovesBrokenAndSelfReferentialLinks() {
        val a = localRecord("a").put("links", JSONArray().put("a").put("missing").put("b"))
        val b = localRecord("b").put("links", JSONArray().put("a"))
        val payload = JSONObject()
            .put("formatVersion", NativeNotebookCodec.FORMAT_VERSION)
            .put("notes", JSONArray().put(a).put(b))
            .toString()
            .toByteArray(StandardCharsets.UTF_8)

        val decoded = codec().decodeNotes(payload)

        assertEquals(listOf(NoteId.parse("b")), decoded[0].links)
        assertEquals(listOf(NoteId.parse("a")), decoded[1].links)
    }

    @Test
    fun richHtmlSanitizerRemovesActiveContentAndEventHandlers() {
        val unsafe = """<div onclick="steal()">نص آمن</div><script>alert(1)</script><a href="javascript:alert(2)">رابط</a>"""
        val safe = codec().normalizeRichHtml(unsafe)

        assertTrue(safe.contains("نص آمن"))
        assertFalse(safe.contains("<script"))
        assertFalse(safe.contains("onclick"))
        assertFalse(safe.contains("javascript:"))
    }

    @Test
    fun plainTextHtmlEncodingEscapesMarkupAndAmpersands() {
        assertEquals(
            "<div>&lt;ملاحظة&gt; &amp; نص</div><div><br></div>",
            codec().plainTextToHtml("<ملاحظة> & نص\n")
        )
    }

    @Test
    fun legacyLocalFontAliasesKeepTheirOriginalMapping() {
        val local = JSONObject()
            .put("formatVersion", NativeNotebookCodec.FORMAT_VERSION)
            .put("notes", JSONArray()
                .put(localRecord("a").put("font", "Cairo"))
                .put(localRecord("b").put("font", "cairo"))
            )
            .toString()
            .toByteArray(StandardCharsets.UTF_8)

        val decoded = codec().decodeNotes(local)

        assertEquals("sans-serif", decoded[0].font)
        assertEquals("serif", decoded[1].font)
    }

    private fun localRecord(id: String): JSONObject = JSONObject()
        .put("id", id)
        .put("title", "عنوان")
        .put("type", "text")
        .put("text", "محتوى")
        .put("pin", false)
        .put("ts", 1_700_000_000_000L)
        .put("font", "serif")
        .put("size", 20)
        .put("textColor", 0xFF23303A.toInt())
        .put("paper", "plain")
        .put("html", "<div>محتوى</div>")
        .put("tags", JSONArray())
        .put("links", JSONArray())
        .put("history", JSONArray())
}

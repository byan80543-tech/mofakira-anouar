package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.nio.charset.StandardCharsets
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream

class NativeEpubExporterTest {
    @Test fun createsRtlEpubWithStoredMimetypeFirst() {
        val bytes = NativeEpubExporter.build("مختارات أنوار", "أنوار أومليلي", listOf(NativeEpubChapter("قصيدة", "بيت أول\nبيت ثانٍ", "poem")), modifiedAtMillis = 0L)
        val entries = LinkedHashMap<String, String>()
        ZipInputStream(ByteArrayInputStream(bytes), StandardCharsets.UTF_8).use { zip ->
            val first = zip.nextEntry!!; assertEquals("mimetype", first.name); assertEquals(ZipEntry.STORED, first.method)
            entries[first.name] = zip.readBytes().toString(StandardCharsets.UTF_8)
            while (true) { val entry = zip.nextEntry ?: break; entries[entry.name] = zip.readBytes().toString(StandardCharsets.UTF_8) }
        }
        assertEquals("application/epub+zip", entries["mimetype"])
        assertTrue(entries.containsKey("META-INF/container.xml")); assertTrue(entries.containsKey("EPUB/package.opf")); assertTrue(entries.containsKey("EPUB/nav.xhtml"))
        assertTrue(entries["EPUB/package.opf"]!!.contains("page-progression-direction=\"rtl\""))
        assertTrue(entries["EPUB/package.opf"]!!.contains("<meta property=\"dcterms:modified\">1970-01-01T00:00:00Z</meta>"))
        assertTrue(entries["EPUB/text/chapter-001.xhtml"]!!.contains("بيت أول"))
    }
    @Test fun escapesUntrustedMarkup() {
        val bytes = NativeEpubExporter.build("كتاب", "مؤلف", listOf(NativeEpubChapter("عنوان <script>", "<script>alert(1)</script> & نص")))
        var chapter = ""
        ZipInputStream(ByteArrayInputStream(bytes), StandardCharsets.UTF_8).use { zip -> while (true) { val entry = zip.nextEntry ?: break; val value = zip.readBytes().toString(StandardCharsets.UTF_8); if (entry.name == "EPUB/text/chapter-001.xhtml") chapter = value } }
        assertTrue(chapter.contains("&lt;script&gt;")); assertTrue(chapter.contains("&amp;")); assertTrue(!chapter.contains("<script>"))
    }
    @Test(expected = IllegalArgumentException::class) fun refusesEmptyBooks() { NativeEpubExporter.build("كتاب", "مؤلف", emptyList()) }
}

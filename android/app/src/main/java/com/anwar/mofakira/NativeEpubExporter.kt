package com.anwar.mofakira

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.nio.charset.StandardCharsets
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import java.util.zip.CRC32
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

internal data class NativeEpubChapter(val title: String, val text: String, val type: String = "text")

internal object NativeEpubExporter {
    private const val MIME = "application/epub+zip"
    private const val MAX_CHAPTERS = 500
    private const val MAX_CHARS = 800_000
    private const val MAX_BYTES = 32 * 1024 * 1024
    private val required = setOf("mimetype", "META-INF/container.xml", "EPUB/package.opf", "EPUB/nav.xhtml")

    fun build(bookTitle: String, author: String, chapters: List<NativeEpubChapter>, modifiedAtMillis: Long = System.currentTimeMillis()): ByteArray {
        require(chapters.isNotEmpty()) { "لا توجد أعمال لإنشاء كتاب EPUB." }
        require(chapters.size <= MAX_CHAPTERS) { "عدد فصول الكتاب يتجاوز الحد الآمن." }
        require(chapters.sumOf { it.title.length.toLong() + it.text.length } <= MAX_CHARS) { "حجم النصوص كبير لكتاب EPUB واحد." }
        val title = bookTitle.ifBlank { "مختارات من مفكرة أنوار" }
        val creator = author.ifBlank { "مفكرة أنوار" }
        val output = ByteArrayOutputStream()
        ZipOutputStream(output).use { zip ->
            val mimeBytes = MIME.toByteArray(StandardCharsets.US_ASCII)
            val crc = CRC32().apply { update(mimeBytes) }
            zip.putNextEntry(ZipEntry("mimetype").apply { method = ZipEntry.STORED; size = mimeBytes.size.toLong(); compressedSize = mimeBytes.size.toLong(); this.crc = crc.value; time = 0L })
            zip.write(mimeBytes); zip.closeEntry(); zip.setLevel(6)
            add(zip, "META-INF/container.xml", "<?xml version=\"1.0\" encoding=\"UTF-8\"?><container version=\"1.0\" xmlns=\"urn:oasis:names:tc:opendocument:xmlns:container\"><rootfiles><rootfile full-path=\"EPUB/package.opf\" media-type=\"application/oebps-package+xml\"/></rootfiles></container>")
            add(zip, "EPUB/package.opf", packageOpf(title, creator, chapters, modifiedAtMillis))
            add(zip, "EPUB/styles.css", "html,body{direction:rtl;text-align:right;font-family:serif;line-height:1.8}body{margin:5%}h1{text-align:center}p{white-space:pre-wrap;text-align:justify}")
            add(zip, "EPUB/nav.xhtml", navigation(title, chapters))
            chapters.forEachIndexed { index, chapter -> add(zip, chapterPath(index), chapterXhtml(chapter)) }
        }
        val bytes = output.toByteArray()
        require(bytes.size <= MAX_BYTES) { "حجم كتاب EPUB يتجاوز الحد الآمن." }
        validate(bytes)
        return bytes
    }

    fun validate(bytes: ByteArray) {
        require(bytes.isNotEmpty() && bytes.size <= MAX_BYTES) { "ملف EPUB فارغ أو يتجاوز الحد الآمن." }
        val entries = HashMap<String, String>()
        ZipInputStream(ByteArrayInputStream(bytes)).use { zip ->
            var first = true
            while (true) {
                val entry = zip.nextEntry ?: break
                require(!entry.name.startsWith("/") && entry.name.split('/').none { it == ".." }) { "يحتوي ملف EPUB على مسار غير آمن." }
                if (first) { require(entry.name == "mimetype" && entry.method == ZipEntry.STORED) { "ترتيب ملف EPUB غير صالح." }; first = false }
                if (!entry.isDirectory && entry.name in required) {
                    val data = ByteArrayOutputStream(); val buffer = ByteArray(4096); var total = 0
                    while (true) { val count = zip.read(buffer); if (count < 0) break; total += count; require(total <= 64 * 1024) { "ملف داخلي كبير بشكل غير متوقع." }; data.write(buffer, 0, count) }
                    entries[entry.name] = data.toString(StandardCharsets.UTF_8.name())
                } else { while (zip.read() != -1) Unit }
                zip.closeEntry()
            }
        }
        require(entries["mimetype"] == MIME) { "نوع ملف EPUB غير صحيح." }
        require(entries["META-INF/container.xml"]?.contains("EPUB/package.opf") == true) { "فهرس حزمة EPUB غير موجود." }
        val opf = entries["EPUB/package.opf"].orEmpty()
        require(opf.contains("application/xhtml+xml")) { "فصول EPUB غير معرفة." }
        val modifiedValues = Regex("""<meta property="dcterms:modified">([^<]+)</meta>""")
            .findAll(opf).map { it.groupValues[1] }.toList()
        require(modifiedValues.size == 1 && isValidModifiedTimestamp(modifiedValues.single())) {
            "بيانات وقت تعديل EPUB 3 مفقودة أو غير صالحة."
        }
        require(entries["EPUB/nav.xhtml"]?.contains("dir=\"rtl\"") == true) { "اتجاه الفهرس العربي غير مضبوط." }
    }

    private fun formatModifiedTimestamp(timestampMillis: Long): String {
        require(timestampMillis >= 0L) { "وقت تعديل EPUB غير صالح." }
        return SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.ROOT).apply {
            timeZone = TimeZone.getTimeZone("UTC")
            isLenient = false
        }.format(Date(timestampMillis))
    }

    private fun isValidModifiedTimestamp(value: String): Boolean {
        if (!Regex("""\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z""").matches(value)) return false
        return runCatching {
            val formatter = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.ROOT).apply {
                timeZone = TimeZone.getTimeZone("UTC")
                isLenient = false
            }
            val parsed = formatter.parse(value) ?: return false
            formatter.format(parsed) == value
        }.getOrDefault(false)
    }

    private fun chapterPath(index: Int) = "EPUB/text/chapter-" + "%03d".format(Locale.ROOT, index + 1) + ".xhtml"
    private fun add(zip: ZipOutputStream, path: String, content: String) { zip.putNextEntry(ZipEntry(path).apply { time = 0L }); zip.write(content.toByteArray(StandardCharsets.UTF_8)); zip.closeEntry() }
    private fun packageOpf(title: String, author: String, chapters: List<NativeEpubChapter>, modifiedAtMillis: Long): String {
        val manifest = StringBuilder("<item id=\"nav\" href=\"nav.xhtml\" media-type=\"application/xhtml+xml\" properties=\"nav\"/><item id=\"css\" href=\"styles.css\" media-type=\"text/css\"/>")
        chapters.indices.forEach { i -> manifest.append("<item id=\"chapter").append(i + 1).append("\" href=\"text/").append(chapterPath(i).substringAfter("text/")).append("\" media-type=\"application/xhtml+xml\"/>") }
        val spine = chapters.indices.joinToString("") { "<itemref idref=\"chapter" + (it + 1) + "\"/>" }
        val identifier = UUID.randomUUID().toString()
        val identifier = UUID.randomUUID().toString()
        val modified = formatModifiedTimestamp(modifiedAtMillis)
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?><package xmlns=\"http://www.idpf.org/2007/opf\" version=\"3.0\" unique-identifier=\"book-id\" xml:lang=\"ar\"><metadata xmlns:dc=\"http://purl.org/dc/elements/1.1/\"><dc:identifier id=\"book-id\">urn:uuid:" + identifier + "</dc:identifier><dc:title>" + xml(title) + "</dc:title><dc:creator>" + xml(author) + "</dc:creator><dc:language>ar</dc:language><meta property=\"dcterms:modified\">" + modified + "</meta></metadata><manifest>" + manifest + "</manifest><spine page-progression-direction=\"rtl\">" + spine + "</spine></package>"
    }
    private fun navigation(title: String, chapters: List<NativeEpubChapter>): String {
        val items = chapters.mapIndexed { i, chapter -> "<li><a href=\"text/" + chapterPath(i).substringAfter("text/") + "\">" + xml(chapter.title.ifBlank { "عمل " + (i + 1) }) + "</a></li>" }.joinToString("")
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?><html xmlns=\"http://www.w3.org/1999/xhtml\" xmlns:epub=\"http://www.idpf.org/2007/ops\" lang=\"ar\" xml:lang=\"ar\" dir=\"rtl\"><head><title>" + xml(title) + "</title><link rel=\"stylesheet\" type=\"text/css\" href=\"styles.css\"/></head><body><nav epub:type=\"toc\" id=\"toc\"><h1>فهرس الكتاب</h1><ol>" + items + "</ol></nav></body></html>"
    }
    private fun chapterXhtml(chapter: NativeEpubChapter): String {
        val title = xml(chapter.title.ifBlank { "بلا عنوان" })
        val paragraphs = chapter.text.replace("\r\n", "\n").replace('\r', '\n').split('\n').joinToString("") { "<p>" + xml(it) + "</p>" }
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?><html xmlns=\"http://www.w3.org/1999/xhtml\" lang=\"ar\" xml:lang=\"ar\" dir=\"rtl\"><head><title>" + title + "</title><link rel=\"stylesheet\" type=\"text/css\" href=\"../styles.css\"/></head><body><main><h1>" + title + "</h1>" + paragraphs + "</main></body></html>"
    }
    private fun xml(value: String): String = buildString(value.length) { value.forEach { ch -> append(when (ch) { '&' -> "&amp;"; '<' -> "&lt;"; '>' -> "&gt;"; '"' -> "&quot;"; '\'' -> "&apos;"; else -> ch.toString() }) } }
}

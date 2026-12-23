package com.anwar.mofakira

/**
 * Strict local CSV parsing and encoding for the native writing tools.
 * Supports RFC-4180 quoting, escaped quotes, commas and line breaks in cells.
 */
internal object NativeWritingCsv {
    fun csvToJson(source: String): String {
        val rows = parse(source)
        require(rows.size >= 2) { "أدخل صف عناوين وصف بيانات واحداً على الأقل." }
        val headers = rows.first()
        require(headers.isNotEmpty() && headers.all { it.isNotBlank() }) {
            "يجب أن يحتوي صف العناوين على أسماء أعمدة غير فارغة."
        }
        require(headers.distinct().size == headers.size) {
            "توجد أسماء أعمدة مكررة؛ اجعل أسماء العناوين فريدة."
        }
        val objects = rows.drop(1).filterNot { row -> row.size == 1 && row[0].isEmpty() }
        return objects.joinToString(prefix = "[", postfix = "]", separator = ",") { row ->
            require(row.size <= headers.size) {
                "يوجد صف بيانات يحتوي أعمدة أكثر من صف العناوين."
            }
            headers.indices.joinToString(prefix = "{", postfix = "}", separator = ",") { index ->
                jsonString(headers[index]) + ":" + jsonString(row.getOrElse(index) { "" })
            }
        }
    }

    fun encodeRows(rows: List<List<String>>): String =
        rows.joinToString("\n") { row -> row.joinToString(",") { encodeField(it) } }

    fun parse(source: String): List<List<String>> {
        require(source.isNotEmpty()) { "أدخل بيانات CSV أولاً." }
        val rows = mutableListOf<List<String>>()
        var row = mutableListOf<String>()
        val field = StringBuilder()
        var index = 0
        var quoted = false
        var closedQuote = false

        while (index < source.length) {
            val char = source[index]
            if (quoted) {
                when (char) {
                    '"' -> {
                        if (index + 1 < source.length && source[index + 1] == '"') {
                            field.append('"')
                            index += 1
                        } else {
                            quoted = false
                            closedQuote = true
                        }
                    }
                    else -> field.append(char)
                }
            } else {
                when (char) {
                    ',' -> {
                        row.add(field.toString())
                        field.setLength(0)
                        closedQuote = false
                    }
                    '\n', '\r' -> {
                        row.add(field.toString())
                        field.setLength(0)
                        rows.add(row)
                        row = mutableListOf()
                        closedQuote = false
                        if (char == '\r' && index + 1 < source.length && source[index + 1] == '\n') {
                            index += 1
                        }
                    }
                    '"' -> {
                        require(field.isEmpty() && !closedQuote) {
                            "موضع علامة اقتباس غير صالح في بيانات CSV."
                        }
                        quoted = true
                    }
                    else -> {
                        require(!closedQuote) {
                            "توجد أحرف بعد إغلاق حقل CSV المقتبس."
                        }
                        field.append(char)
                    }
                }
            }
            index += 1
        }

        require(!quoted) { "يوجد حقل CSV لم تُغلق علامة اقتباسه." }
        if (field.isNotEmpty() || row.isNotEmpty() || closedQuote || source.lastOrNull() !in listOf('\n', '\r')) {
            row.add(field.toString())
            rows.add(row)
        }
        return rows
    }

    private fun encodeField(value: String): String {
        val needsQuotes = value.any { it == ',' || it == '"' || it == '\n' || it == '\r' } ||
            value.firstOrNull()?.isWhitespace() == true ||
            value.lastOrNull()?.isWhitespace() == true
        if (!needsQuotes) return value
        return "\"" + value.replace("\"", "\"\"") + "\""
    }

    private fun jsonString(value: String): String = buildString {
        append('"')
        value.forEach { char ->
            when (char) {
                '"' -> append("\\\"")
                '\\' -> append("\\\\")
                '\b' -> append("\\b")
                '\u000C' -> append("\\f")
                '\n' -> append("\\n")
                '\r' -> append("\\r")
                '\t' -> append("\\t")
                else -> if (char.code < 0x20) append("\\u%04x".format(char.code)) else append(char)
            }
        }
        append('"')
    }
}

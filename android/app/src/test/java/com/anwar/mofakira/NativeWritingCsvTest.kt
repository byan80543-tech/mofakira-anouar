package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class NativeWritingCsvTest {
    @Test
    fun parsesQuotedCommasAndEscapedQuotes() {
        val json = NativeWritingCsv.csvToJson(
            "العنوان,الوصف\r\n\"قصيدة, قصيرة\",\"قال \"\"أهلاً\"\"\""
        )
        assertEquals(
            "[{\"العنوان\":\"قصيدة, قصيرة\",\"الوصف\":\"قال \\\"أهلاً\\\"\"}]",
            json
        )
    }

    @Test
    fun preservesLineBreaksInsideQuotedCells() {
        val rows = NativeWritingCsv.parse("name,body\nأنوار,\"السطر الأول\nالسطر الثاني\"")
        assertEquals(listOf("أنوار", "السطر الأول\nالسطر الثاني"), rows[1])
    }

    @Test
    fun padsShortRowsButRejectsMoreColumnsThanHeader() {
        assertEquals(
            "[{\"a\":\"1\",\"b\":\"\"}]",
            NativeWritingCsv.csvToJson("a,b\n1")
        )
        assertThrows(IllegalArgumentException::class.java) {
            NativeWritingCsv.csvToJson("a\n1,2")
        }
    }

    @Test
    fun rejectsDuplicateHeadersAndUnclosedQuotes() {
        assertThrows(IllegalArgumentException::class.java) {
            NativeWritingCsv.csvToJson("a,a\n1,2")
        }
        assertThrows(IllegalArgumentException::class.java) {
            NativeWritingCsv.parse("a,b\n1,\"unfinished")
        }
    }

    @Test
    fun encodesCsvCellsContainingCommasQuotesAndNewlines() {
        assertEquals(
            "name,body\nأنوار,\"سطر،\n\"\"مقتبس\"\"\"",
            NativeWritingCsv.encodeRows(
                listOf(
                    listOf("name", "body"),
                    listOf("أنوار", "سطر،\n\"مقتبس\"")
                )
            )
        )
    }
}

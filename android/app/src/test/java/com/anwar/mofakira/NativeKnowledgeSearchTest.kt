package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeKnowledgeSearchTest {
    @Test
    fun arabicDiacriticsAndAlefFormsAreNormalized() {
        assertEquals("السلام عليكم", NativeKnowledgeSearch.normalize("السَّلَامُ عَلَيْكُم"))
        assertEquals("الي", NativeKnowledgeSearch.normalize("إلى"))
    }

    @Test
    fun queryRequiresEveryTermAcrossTheLocalDocument() {
        assertTrue(
            NativeKnowledgeSearch.matches(
                query = "القصيدة بحر",
                title = "قصيدة المساء",
                body = "على البحر سار القلم",
                tags = listOf("شعر")
            )
        )
        assertFalse(
            NativeKnowledgeSearch.matches(
                query = "القصيدة غائب",
                title = "قصيدة المساء",
                body = "على البحر سار القلم"
            )
        )
    }

    @Test
    fun arabicDefiniteArticleDoesNotBlockAWordMatch() {
        assertTrue(
            NativeKnowledgeSearch.matches(
                query = "كتاب",
                title = "الكتاب الجديد",
                body = "ملاحظات حول القراءة"
            )
        )
        assertTrue(
            NativeKnowledgeSearch.matches(
                query = "المدرسة",
                title = "مدرسة الحي",
                body = "خطة تعليمية"
            )
        )
    }

    @Test
    fun punctuationAndDiacriticsDoNotBreakArabicSearchTerms() {
        assertTrue(
            NativeKnowledgeSearch.matches(
                query = "السَّلَام، عليكم",
                title = "تحية",
                body = "السلام عليكم ورحمة الله"
            )
        )
    }

    @Test
    fun linkedTitlesAndTagsAreSearchable() {
        assertTrue(
            NativeKnowledgeSearch.matches(
                query = "مشروع anouarx",
                title = "ملاحظات",
                body = "فكرة عامة",
                tags = listOf("مشروع"),
                linkedTitles = listOf("AnouarX")
            )
        )
    }

    @Test
    fun tagParsingDeduplicatesAndAcceptsArabicSeparators() {
        assertEquals(
            listOf("شعر", "نثر", "مشروع"),
            NativeKnowledgeSearch.parseTags("شعر، نثر; شعر\nمشروع")
        )
    }

    @Test(expected = IllegalArgumentException::class)
    fun tagCountIsBounded() {
        NativeKnowledgeSearch.parseTags((1..13).joinToString(",") { "وسم$it" })
    } 
    @Test
    fun sharedTagsOfferRelatedNotesWithoutCreatingLinksAutomatically() {
        val suggestions = NativeKnowledgeSearch.suggestedRelatedIds(
            sourceId = NoteId.parse("source"),
            sourceTags = listOf("شِعر", "أدب"),
            candidates = listOf(
                NoteId.parse("source") to listOf("شعر"),
                NoteId.parse("poem") to listOf("شعر"),
                NoteId.parse("project") to listOf("مشروع")
            )
        )
        assertEquals(setOf(NoteId.parse("poem")), suggestions)
    }

}

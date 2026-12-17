package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeWritingClassifierTest {
    @Test
    fun explicitCoupletIsRecognizedAsPoetry() {
        val result = NativeWritingClassifier.resolve(
            "قفا نبك من ذكرى حبيب ومنزل … بسقط اللوى بين الدخول فحومل"
        )
        assertEquals(NativeWritingKind.POEM, result.kind)
        assertTrue(result.canAnalyzeProsody)
    }

    @Test
    fun twoShortHemistichLinesAreRecognizedAsOneVerse() {
        val result = NativeWritingClassifier.resolve(
            "ألا ليت الشباب يعود يوماً\nفأخبره بما فعل المشيب"
        )
        assertEquals(NativeWritingKind.POEM, result.kind)
        assertTrue(result.canAnalyzeProsody)
    }

    @Test
    fun proseIsNotSentToProsodyAutomatically() {
        val result = NativeWritingClassifier.resolve(
            "هذا نص طويل يشرح فكرة الكاتب ويعرض تفاصيلها بصورة متصلة. " +
                "ويتابع الكاتب الحديث عن أسبابها ونتائجها ويضيف أمثلة متعددة حتى تكتمل الفقرة."
        )
        assertEquals(NativeWritingKind.PROSE, result.kind)
        assertFalse(result.canAnalyzeProsody)
    }

    @Test
    fun listsAndIdeasAreNotTreatedAsPoetry() {
        val list = NativeWritingClassifier.resolve(
            "- البند الأول\n- البند الثاني\n- البند الثالث"
        )
        val idea = NativeWritingClassifier.resolve(
            "فكرة مشروع جديد\nهذه ملاحظة أولية لتطوير المفكرة."
        )
        assertEquals(NativeWritingKind.LIST, list.kind)
        assertFalse(list.canAnalyzeProsody)
        assertEquals(NativeWritingKind.IDEA, idea.kind)
        assertFalse(idea.canAnalyzeProsody)
    }

    @Test
    fun aSingleUnmarkedLineNeedsExplicitPoemSelection() {
        val line = "ألا أيها الليل الطويل ألا انجلي"
        val automatic = NativeWritingClassifier.resolve(line)
        val selectedPoem = NativeWritingClassifier.resolve(line, "poem")
        assertEquals(NativeWritingKind.FREE, automatic.kind)
        assertFalse(automatic.canAnalyzeProsody)
        assertEquals(NativeWritingKind.POEM, selectedPoem.kind)
        assertTrue(selectedPoem.canAnalyzeProsody)
    }

    @Test
    fun explicitTextAndIdeaTypesOverridePoemLookingContent() {
        val poemLooking = "ألا ليت الشباب يعود يوماً\nفأخبره بما فعل المشيب"
        assertFalse(NativeWritingClassifier.resolve(poemLooking, "text").canAnalyzeProsody)
        assertFalse(NativeWritingClassifier.resolve(poemLooking, "idea").canAnalyzeProsody)
        assertTrue(NativeWritingClassifier.resolve(poemLooking, "poem").canAnalyzeProsody)
    }
}

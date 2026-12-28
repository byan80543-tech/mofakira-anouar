package com.anwar.shared.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class NotebookModelsTest {
    @Test
    fun noteRelationsUseTypedIdentifiersAndKeepStableValues() {
        val source = NoteId.parse("note-a")
        val related = NoteId.parse("note-b")
        val note = NativeNotebookNote(
            id = source,
            title = "قصيدة",
            type = "poem",
            text = "صدر وعجز",
            pinned = true,
            updatedAt = 42L,
            font = "naskh",
            sizeSp = 18,
            textColor = 0xff112233.toInt(),
            paper = "cream",
            links = listOf(related)
        )

        assertEquals(source, note.id)
        assertEquals(listOf(related), note.links)
        assertEquals("قصيدة", note.copy(title = "نص").title)
        assertEquals(note.id, note.copy(title = "نص").id)
    }

    @Test
    fun historyAndArchiveDefaultsRemainPlatformIndependent() {
        val id = NoteId.parse("note-history")
        val history = NativeNotebookHistoryVersion(
            title = "نسخة",
            type = "text",
            text = "المحتوى",
            updatedAt = 7L,
            font = "naskh",
            sizeSp = 16,
            textColor = 0xff000000.toInt(),
            paper = "plain",
            pinned = false
        )
        val note = NativeNotebookNote(
            id = id,
            title = "عمل",
            type = "text",
            text = "المحتوى",
            pinned = false,
            updatedAt = 8L,
            font = "naskh",
            sizeSp = 16,
            textColor = 0xff000000.toInt(),
            paper = "plain",
            history = listOf(history)
        )
        val archive = VerifiedNativeArchive(
            notes = listOf(note),
            notebookSnapshot = "snapshot",
            writingDraftSnapshot = null,
            totalWorkCount = 1
        )

        assertEquals(listOf(history), archive.notes.single().history)
        assertNull(archive.writingDraftSnapshot)
        assertEquals(1, archive.totalWorkCount)
        assertTrue(note.tags.isEmpty())
        assertTrue(note.links.isEmpty())
        assertTrue(history.tags.isEmpty())
    }

    @Test
    fun sharedLimitsMatchTheExistingAndroidNotebookContract() {
        assertEquals(2500, NativeNotebookLimits.MAX_NOTES)
        assertEquals(300, NativeNotebookLimits.MAX_TITLE_LENGTH)
        assertEquals(15, NativeNotebookLimits.MAX_HISTORY)
        assertEquals(12, NativeNotebookLimits.MAX_TAGS)
        assertEquals(48, NativeNotebookLimits.MAX_TAG_LENGTH)
        assertTrue(NativeNotebookLimits.MAX_CONTENT_LENGTH >= 50_000)
    }

    @Test
    fun differentDocumentIdsRemainDistinct() {
        assertNotEquals(NoteId.parse("note-one"), NoteId.parse("note-two"))
    }
}

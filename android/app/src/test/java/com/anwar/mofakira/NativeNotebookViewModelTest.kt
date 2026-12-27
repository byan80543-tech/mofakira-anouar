package com.anwar.mofakira

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class NativeNotebookViewModelTest {
    private val mainDispatcher = StandardTestDispatcher()

    @Before
    fun setUp() {
        Dispatchers.setMain(mainDispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun loadRunsThroughTheInjectedDispatcherAndPublishesReadyState() = runTest(mainDispatcher) {
        val expected = listOf(sampleNote())
        val source = FakeNotebookDataSource(loadedNotes = expected)
        val viewModel = NativeNotebookViewModel(source, StandardTestDispatcher(testScheduler))

        val loaded = viewModel.load()
        advanceUntilIdle()

        assertEquals(expected, loaded.notes)
        assertTrue(loaded.writable)
        assertEquals(NativeNotebookStorageState.Ready(writable = true), viewModel.storageState.value)
        assertTrue(source.loadCalled)
    }

    @Test
    fun saveReceivesAnImmutableSnapshotAndReturnsTheVerifiedRepositoryResult() = runTest(mainDispatcher) {
        val source = FakeNotebookDataSource()
        val viewModel = NativeNotebookViewModel(source, StandardTestDispatcher(testScheduler))
        val mutableNotes = mutableListOf(sampleNote())

        val saving = async(UnconfinedTestDispatcher(testScheduler)) {
            viewModel.save(mutableNotes, storageWritable = true, notebookOpened = true)
        }
        mutableNotes.clear()
        advanceUntilIdle()

        val result = saving.await()
        assertTrue(result.saved)
        assertEquals(1, source.savedNotes.size)
        assertEquals("دفتر", source.savedNotes.single().title)
        assertEquals(true, source.lastStorageWritable)
        assertEquals(true, source.lastNotebookOpened)
        assertEquals(NativeNotebookStorageState.Ready(writable = true), viewModel.storageState.value)
    }

    @Test
    fun failedSaveLeavesFailureStateAndNeverReportsSuccess() = runTest(mainDispatcher) {
        val source = FakeNotebookDataSource(
            saveResult = NativeNotebookSaveResult(
                saved = false,
                message = "تعذّر تثبيت السجل المشفر."
            )
        )
        val viewModel = NativeNotebookViewModel(source, StandardTestDispatcher(testScheduler))

        val result = viewModel.save(listOf(sampleNote()), storageWritable = true, notebookOpened = true)
        advanceUntilIdle()

        assertFalse(result.saved)
        assertEquals("تعذّر تثبيت السجل المشفر.", result.message)
        assertEquals(
            NativeNotebookStorageState.Failed("تعذّر تثبيت السجل المشفر."),
            viewModel.storageState.value
        )
    }

    @Test
    fun keyPreparationAndCleanupUseTheSameSerializedRepositoryBoundary() = runTest(mainDispatcher) {
        val source = FakeNotebookDataSource()
        val viewModel = NativeNotebookViewModel(source, StandardTestDispatcher(testScheduler))

        viewModel.ensureAuthBoundKeystoreKey()
        viewModel.clearLocalRecords()
        val keysRemoved = viewModel.deleteNotebookKeystoreKeys()
        advanceUntilIdle()

        assertTrue(source.keyPrepared)
        assertTrue(source.recordsCleared)
        assertTrue(keysRemoved)
        assertEquals(NativeNotebookStorageState.Ready(writable = true), viewModel.storageState.value)
    }

    private fun sampleNote() = NativeNotebookNote(
        id = NoteId.parse("view-model-note"),
        title = "دفتر",
        type = "text",
        text = "نص محفوظ",
        pinned = false,
        updatedAt = 1_800_000_000_000L,
        font = "serif",
        sizeSp = 20,
        textColor = 0xFF23303A.toInt(),
        paper = "plain"
    )

    private class FakeNotebookDataSource(
        private val loadedNotes: List<NativeNotebookNote> = emptyList(),
        private val saveResult: NativeNotebookSaveResult =
            NativeNotebookSaveResult(saved = true, message = "")
    ) : NativeNotebookDataSource {
        var keyPrepared = false
        var loadCalled = false
        var savedNotes: List<NativeNotebookNote> = emptyList()
            private set
        var lastStorageWritable = false
            private set
        var lastNotebookOpened = false
            private set
        var recordsCleared = false
            private set

        override fun ensureAuthBoundKeystoreKey() {
            keyPrepared = true
        }

        override fun load(): NativeNotebookLoadResult {
            loadCalled = true
            return NativeNotebookLoadResult(loadedNotes, writable = true)
        }

        override fun save(
            notes: List<NativeNotebookNote>,
            storageWritable: Boolean,
            notebookOpened: Boolean
        ): NativeNotebookSaveResult {
            savedNotes = notes
            lastStorageWritable = storageWritable
            lastNotebookOpened = notebookOpened
            return saveResult
        }

        override fun clearLocalRecords() {
            recordsCleared = true
        }

        override fun deleteNotebookKeystoreKeys(): Boolean = true
    }
}

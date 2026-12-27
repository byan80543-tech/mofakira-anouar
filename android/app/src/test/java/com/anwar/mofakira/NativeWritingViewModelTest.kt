package com.anwar.mofakira

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class NativeWritingViewModelTest {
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
    fun viewModelRevisionCounterContinuesAcrossActivityRecreation() {
        val viewModel = NativeWritingViewModel(FakeRepository(sampleDraft()))

        val firstEdit = viewModel.nextRevision()
        val savedRevision = viewModel.nextRevision()
        // A recreated Activity gets its next number from the same ViewModel;
        // it cannot restart at zero while an older save is still completing.
        val editAfterRecreation = viewModel.nextRevision()

        assertTrue(firstEdit < savedRevision)
        assertTrue(savedRevision < editAfterRecreation)
        assertFalse(viewModel.hasUnsavedChangesSince(editAfterRecreation))
        assertFalse(viewModel.hasUnsavedChangesSince(savedRevision - 1))
        assertTrue(viewModel.hasUnsavedChangesSince(savedRevision))
    }

    @Test
    fun loadPublishesTheValidatedDraftAsReadyState() = runTest(mainDispatcher) {
        val draft = sampleDraft()
        val viewModel = NativeWritingViewModel(FakeRepository(draft))

        viewModel.loadDraft()
        advanceUntilIdle()

        assertEquals(NativeWritingUiState.Ready(draft), viewModel.uiState.value)
    }

    @Test
    fun failedSaveKeepsTheLastKnownDraftAndEmitsOneFailureEffect() = runTest(mainDispatcher) {
        val draft = sampleDraft()
        val repository = FakeRepository(draft, failSave = true)
        val viewModel = NativeWritingViewModel(repository)
        viewModel.loadDraft()
        advanceUntilIdle()
        val effect = async(UnconfinedTestDispatcher(testScheduler)) {
            viewModel.effects.first()
        }

        viewModel.saveDraft(draft.copy(text = "تعديل غير مكتمل"), revision = 7L)
        advanceUntilIdle()

        assertEquals(NativeWritingUiState.Ready(draft), viewModel.uiState.value)
        assertEquals(
            NativeWritingEffect.SaveFailed(7L, "تعذّر الحفظ."),
            effect.await()
        )
    }

    @Test
    fun successfulSavePublishesThePersistedDraftAndRevision() = runTest(mainDispatcher) {
        val draft = sampleDraft()
        val saved = draft.copy(updatedAt = 1234L)
        val repository = FakeRepository(draft, savedDraft = saved)
        val viewModel = NativeWritingViewModel(repository)
        viewModel.loadDraft()
        advanceUntilIdle()
        val effect = async(UnconfinedTestDispatcher(testScheduler)) {
            viewModel.effects.first()
        }

        viewModel.saveDraft(draft, revision = 11L)
        advanceUntilIdle()

        assertEquals(NativeWritingUiState.Ready(saved), viewModel.uiState.value)
        assertEquals(NativeWritingEffect.SaveCompleted(11L), effect.await())
    }

    @Test
    fun restoreEmitsCompletionOnlyAfterRepositoryReturns() = runTest(mainDispatcher) {
        val draft = sampleDraft()
        val repository = FakeRepository(draft)
        val viewModel = NativeWritingViewModel(repository)
        val effect = async(UnconfinedTestDispatcher(testScheduler)) {
            viewModel.effects.first()
        }

        viewModel.restoreDraft(draft)
        advanceUntilIdle()

        assertTrue(repository.restoreCalled)
        assertEquals(NativeWritingUiState.Ready(draft), viewModel.uiState.value)
        assertEquals(NativeWritingEffect.RestoreCompleted, effect.await())
    }

    private fun sampleDraft() = NativeWritingDraft(
        title = "اختبار",
        text = "نص محلي",
        updatedAt = 42L,
        fontSizeSp = 22,
        fontFamily = "serif",
        paperStyle = "plain",
        workType = "auto"
    )

    private class FakeRepository(
        private val loadedDraft: NativeWritingDraft,
        private val failSave: Boolean = false,
        private val savedDraft: NativeWritingDraft = loadedDraft
    ) : NativeWritingRepository {
        var restoreCalled: Boolean = false
            private set

        override suspend fun loadDraft(): NativeWritingDraft = loadedDraft

        override suspend fun saveDraft(draft: NativeWritingDraft): NativeWritingDraft {
            if (failSave) throw IllegalStateException("تعذّر الحفظ.")
            return savedDraft
        }

        override suspend fun restoreDraft(draft: NativeWritingDraft) {
            restoreCalled = true
        }
    }
}

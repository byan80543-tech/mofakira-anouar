package com.anwar.mofakira

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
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
        val effects = mutableListOf<NativeWritingEffect>()
        val collector = backgroundScope.launch {
            viewModel.effects.collect { effect -> effects.add(effect) }
        }

        viewModel.loadDraft()
        advanceUntilIdle()
        viewModel.saveDraft(draft.copy(text = "تعديل غير مكتمل"), revision = 7)
        advanceUntilIdle()

        assertEquals(NativeWritingUiState.Ready(draft), viewModel.uiState.value)
        assertEquals(1, effects.size)
        assertTrue(effects.single() is NativeWritingEffect.SaveFailed)
        assertEquals(7, (effects.single() as NativeWritingEffect.SaveFailed).revision)
        collector.cancel()
    }

    @Test
    fun successfulSavePublishesThePersistedDraftAndRevision() = runTest(mainDispatcher) {
        val draft = sampleDraft()
        val saved = draft.copy(updatedAt = 1234L)
        val repository = FakeRepository(draft, savedDraft = saved)
        val viewModel = NativeWritingViewModel(repository)
        val effects = mutableListOf<NativeWritingEffect>()
        val collector = backgroundScope.launch {
            viewModel.effects.collect(effects::add)
        }

        viewModel.loadDraft()
        advanceUntilIdle()
        viewModel.saveDraft(draft, revision = 11)
        advanceUntilIdle()

        assertEquals(NativeWritingUiState.Ready(saved), viewModel.uiState.value)
        assertEquals(
            listOf(NativeWritingEffect.SaveCompleted(11)),
            effects
        )
        collector.cancel()
    }

    @Test
    fun restoreEmitsCompletionOnlyAfterRepositoryReturns() = runTest(mainDispatcher) {
        val draft = sampleDraft()
        val repository = FakeRepository(draft)
        val viewModel = NativeWritingViewModel(repository)
        val effects = mutableListOf<NativeWritingEffect>()
        val collector = backgroundScope.launch {
            viewModel.effects.collect(effects::add)
        }

        viewModel.restoreDraft(draft)
        advanceUntilIdle()

        assertTrue(repository.restoreCalled)
        assertEquals(NativeWritingUiState.Ready(draft), viewModel.uiState.value)
        assertEquals(listOf(NativeWritingEffect.RestoreCompleted), effects)
        collector.cancel()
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

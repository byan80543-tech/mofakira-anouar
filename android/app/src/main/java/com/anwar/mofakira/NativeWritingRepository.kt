package com.anwar.mofakira

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

/**
 * Persistence boundary for the native writing draft.
 *
 * The contract deliberately exposes domain values, not Android preferences,
 * Context, cryptographic primitives, or UI objects.
 */
internal interface NativeWritingRepository {
    suspend fun loadDraft(): NativeWritingDraft
    suspend fun saveDraft(draft: NativeWritingDraft): NativeWritingDraft
    suspend fun restoreDraft(draft: NativeWritingDraft)
}

/**
 * Android implementation of the writing repository.
 *
 * Disk access and encryption are always dispatched away from the main thread.
 * A mutex preserves the order of load/save/restore operations for this draft.
 */
internal class AndroidNativeWritingRepository(
    context: Context,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO
) : NativeWritingRepository {
    private val appContext = context.applicationContext
    private val operationMutex = Mutex()

    override suspend fun loadDraft(): NativeWritingDraft =
        operationMutex.withLock {
            withContext(ioDispatcher) {
                NativeWritingStore.load(appContext)
            }
        }

    override suspend fun saveDraft(draft: NativeWritingDraft): NativeWritingDraft =
        operationMutex.withLock {
            withContext(ioDispatcher) {
                NativeWritingStore.save(
                    context = appContext,
                    title = draft.title,
                    text = draft.text,
                    formats = draft.formats,
                    fontSizeSp = draft.fontSizeSp,
                    fontFamily = draft.fontFamily,
                    paperStyle = draft.paperStyle,
                    workType = draft.workType,
                    tables = draft.tables
                )
            }
        }

    override suspend fun restoreDraft(draft: NativeWritingDraft) {
        operationMutex.withLock {
            withContext(ioDispatcher) {
                NativeWritingStore.restore(appContext, draft)
            }
        }
    }
}

/** State that remains observable for the lifetime of the editor ViewModel. */
/**
 * A saved revision may be acknowledged by a newly recreated Activity whose
 * local counter restarted at zero. Only a strictly newer local revision means
 * edits happened after the save began.
 */
internal object NativeWritingRevision {
    fun hasUnsavedChanges(currentRevision: Int, savedRevision: Int): Boolean =
        currentRevision > savedRevision
}

internal sealed interface NativeWritingUiState {
    data object Idle : NativeWritingUiState
    data object Loading : NativeWritingUiState
    data class Ready(val draft: NativeWritingDraft) : NativeWritingUiState
    data class Saving(val revision: Int) : NativeWritingUiState
    data object Restoring : NativeWritingUiState
    data class LoadFailed(val message: String) : NativeWritingUiState
}

/** One-time outcomes; consumers collect these separately from persistent UI state. */
internal sealed interface NativeWritingEffect {
    data class SaveCompleted(val revision: Int) : NativeWritingEffect
    data class SaveFailed(val revision: Int, val message: String) : NativeWritingEffect
    data object RestoreCompleted : NativeWritingEffect
    data class RestoreFailed(val message: String) : NativeWritingEffect
}

/**
 * Lifecycle-bound coordinator for the native writing draft.
 *
 * StateFlow describes the current screen state. A buffered Channel carries
 * one-time operation outcomes so an Activity recreation does not replay an old
 * toast, finish action, or lock request.
 */
internal class NativeWritingViewModel(
    private val repository: NativeWritingRepository
) : ViewModel() {
    private val operationMutex = Mutex()

    private val _uiState = MutableStateFlow<NativeWritingUiState>(NativeWritingUiState.Idle)
    val uiState = _uiState.asStateFlow()

    private val _effects = Channel<NativeWritingEffect>(capacity = Channel.BUFFERED)
    val effects = _effects.receiveAsFlow()

    fun loadDraft(handoffDraft: NativeWritingDraft? = null) {
        viewModelScope.launch {
            operationMutex.withLock {
                _uiState.value = NativeWritingUiState.Loading
                try {
                    val draft = handoffDraft ?: repository.loadDraft()
                    _uiState.value = NativeWritingUiState.Ready(draft)
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (error: Exception) {
                    _uiState.value = NativeWritingUiState.LoadFailed(safeMessage(error))
                }
            }
        }
    }

    fun saveDraft(draft: NativeWritingDraft, revision: Int) {
        viewModelScope.launch {
            operationMutex.withLock {
                val lastKnownDraft = (_uiState.value as? NativeWritingUiState.Ready)?.draft
                _uiState.value = NativeWritingUiState.Saving(revision)
                try {
                    val savedDraft = repository.saveDraft(draft)
                    _uiState.value = NativeWritingUiState.Ready(savedDraft)
                    _effects.send(NativeWritingEffect.SaveCompleted(revision))
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (error: Exception) {
                    // A failed write must not promote the unsaved edit to the
                    // last known persisted state. The Activity still retains
                    // the user's text; this state records the last verified copy.
                    _uiState.value = NativeWritingUiState.Ready(lastKnownDraft ?: draft)
                    _effects.send(
                        NativeWritingEffect.SaveFailed(revision, safeMessage(error))
                    )
                }
            }
        }
    }

    fun restoreDraft(draft: NativeWritingDraft) {
        viewModelScope.launch {
            operationMutex.withLock {
                _uiState.value = NativeWritingUiState.Restoring
                try {
                    repository.restoreDraft(draft)
                    _uiState.value = NativeWritingUiState.Ready(draft)
                    _effects.send(NativeWritingEffect.RestoreCompleted)
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (error: Exception) {
                    _uiState.value = NativeWritingUiState.Ready(draft)
                    _effects.send(NativeWritingEffect.RestoreFailed(safeMessage(error)))
                }
            }
        }
    }

    private fun safeMessage(error: Exception): String = when (error) {
        is IllegalArgumentException, is IllegalStateException ->
            error.message ?: "تعذّرت معالجة مسودة الكتابة بأمان."
        else -> "تعذّرت عملية التخزين المشفر. بقيت النسخة السابقة دون تغيير."
    }
}

internal class NativeWritingViewModelFactory(
    private val repository: NativeWritingRepository
) : ViewModelProvider.Factory {
    @Suppress("UNCHECKED_CAST")
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        require(modelClass.isAssignableFrom(NativeWritingViewModel::class.java)) {
            "Unsupported ViewModel type: ${modelClass.name}"
        }
        return NativeWritingViewModel(repository) as T
    }
}

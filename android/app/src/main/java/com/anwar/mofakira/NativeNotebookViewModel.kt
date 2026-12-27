package com.anwar.mofakira

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

/**
 * Synchronous boundary implemented by AndroidNativeNotebookRepository.
 * The ViewModel is the only UI-facing owner of this boundary.
 */
internal interface NativeNotebookDataSource {
    fun ensureAuthBoundKeystoreKey()
    fun load(): NativeNotebookLoadResult
    fun save(
        notes: List<NativeNotebookNote>,
        storageWritable: Boolean,
        notebookOpened: Boolean
    ): NativeNotebookSaveResult
    fun clearLocalRecords()
    fun deleteNotebookKeystoreKeys(): Boolean
}

internal sealed interface NativeNotebookStorageState {
    data object Idle : NativeNotebookStorageState
    data object PreparingKey : NativeNotebookStorageState
    data object Loading : NativeNotebookStorageState
    data object Saving : NativeNotebookStorageState
    data object Clearing : NativeNotebookStorageState
    data class Ready(val writable: Boolean) : NativeNotebookStorageState
    data class Failed(val message: String) : NativeNotebookStorageState
}

/**
 * Lifecycle-retained coordinator for notebook storage.
 *
 * Keystore, AES-GCM and SharedPreferences commit/read-back operations run on
 * Dispatchers.IO. A single mutex serializes key preparation, load, save and
 * cleanup so they cannot race one another. Methods are suspending: the caller
 * receives the real persisted result and can roll the in-memory model back
 * before presenting completion to the user.
 */
internal class NativeNotebookViewModel(
    private val dataSource: NativeNotebookDataSource,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO
) : ViewModel() {
    private val operationMutex = Mutex()

    private val _storageState =
        MutableStateFlow<NativeNotebookStorageState>(NativeNotebookStorageState.Idle)
    val storageState = _storageState.asStateFlow()

    suspend fun ensureAuthBoundKeystoreKey() = operationMutex.withLock {
        _storageState.value = NativeNotebookStorageState.PreparingKey
        try {
            withContext(ioDispatcher) {
                dataSource.ensureAuthBoundKeystoreKey()
            }
            _storageState.value = NativeNotebookStorageState.Idle
        } catch (cancelled: CancellationException) {
            _storageState.value = NativeNotebookStorageState.Idle
            throw cancelled
        } catch (error: Exception) {
            _storageState.value = NativeNotebookStorageState.Failed(safeMessage(error))
            throw error
        }
    }

    suspend fun load(): NativeNotebookLoadResult = operationMutex.withLock {
        _storageState.value = NativeNotebookStorageState.Loading
        try {
            val loaded = withContext(ioDispatcher) {
                dataSource.load()
            }
            _storageState.value = NativeNotebookStorageState.Ready(loaded.writable)
            loaded
        } catch (cancelled: CancellationException) {
            _storageState.value = NativeNotebookStorageState.Idle
            throw cancelled
        } catch (error: Exception) {
            _storageState.value = NativeNotebookStorageState.Failed(safeMessage(error))
            throw error
        }
    }

    suspend fun save(
        notes: List<NativeNotebookNote>,
        storageWritable: Boolean,
        notebookOpened: Boolean
    ): NativeNotebookSaveResult = operationMutex.withLock {
        _storageState.value = NativeNotebookStorageState.Saving
        try {
            // Snapshot the collection before switching dispatchers. The domain
            // values are immutable, so the repository receives one stable view.
            val snapshot = notes.toList()
            val result = withContext(ioDispatcher) {
                dataSource.save(snapshot, storageWritable, notebookOpened)
            }
            _storageState.value = if (result.saved) {
                NativeNotebookStorageState.Ready(storageWritable)
            } else {
                NativeNotebookStorageState.Failed(result.message)
            }
            result
        } catch (cancelled: CancellationException) {
            _storageState.value = NativeNotebookStorageState.Idle
            throw cancelled
        } catch (error: Exception) {
            val message = safeMessage(error)
            _storageState.value = NativeNotebookStorageState.Failed(message)
            NativeNotebookSaveResult(saved = false, message = message)
        }
    }

    suspend fun clearLocalRecords() = operationMutex.withLock {
        _storageState.value = NativeNotebookStorageState.Clearing
        try {
            withContext(ioDispatcher) {
                dataSource.clearLocalRecords()
            }
            _storageState.value = NativeNotebookStorageState.Ready(writable = true)
        } catch (cancelled: CancellationException) {
            _storageState.value = NativeNotebookStorageState.Idle
            throw cancelled
        } catch (error: Exception) {
            _storageState.value = NativeNotebookStorageState.Failed(safeMessage(error))
            throw error
        }
    }

    suspend fun deleteNotebookKeystoreKeys(): Boolean = operationMutex.withLock {
        withContext(ioDispatcher) {
            dataSource.deleteNotebookKeystoreKeys()
        }
    }

    private fun safeMessage(error: Exception): String =
        error.message?.takeIf(String::isNotBlank)
            ?: "تعذّرت معالجة دفتر الملاحظات المشفر بأمان."

    internal class Factory(
        private val dataSource: NativeNotebookDataSource
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            require(modelClass.isAssignableFrom(NativeNotebookViewModel::class.java)) {
                "Unsupported ViewModel type: ${modelClass.name}"
            }
            return NativeNotebookViewModel(dataSource) as T
        }
    }
}

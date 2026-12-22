package com.anwar.mofakira

import android.content.Context
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.UUID
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import javax.crypto.SecretKey

@RunWith(AndroidJUnit4::class)
class NativeShadowLedgerInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test
    fun keystoreBackedChainContainsOnlyFixedSecurityMetadata() {
        withLedger { prefsName, alias, ledger ->
            assertEquals(NativeShadowLedgerStatus.INITIALIZED, ledger.verifyOrInitialize())
            val keyStore = java.security.KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val key = keyStore.getKey(alias, null) as? SecretKey
            assertTrue("A native HMAC key must exist in Android Keystore.", key != null)
            assertNull("The HMAC key must not be exportable.", key?.encoded)
            assertEquals(NativeShadowLedgerStatus.HEALTHY, ledger.verifyOrInitialize())

            assertEquals(
                NativeShadowLedgerStatus.RECORDED,
                ledger.record(NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
            )
            assertEquals(
                NativeShadowLedgerStatus.RECORDED,
                ledger.record(NativeShadowSignal.IMPORT_FORMAT_REJECTED)
            )
            assertEquals(
                NativeShadowLedgerStatus.RECORDED,
                ledger.record(NativeShadowSignal.EVOLUTION_USAGE_STORAGE_REJECTED)
            )
            assertEquals(NativeShadowLedgerStatus.HEALTHY, ledger.verifyOrInitialize())

            val snapshot = requireNotNull(
                context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
                    .getString(NativeShadowLedgerStore.KEY_SNAPSHOT, null)
            )
            assertTrue(snapshot.contains("vault-integrity-rejected"))
            assertTrue(snapshot.contains("import-format-rejected"))
            assertTrue(snapshot.contains("evolution-usage-storage-rejected"))
            assertFalse(snapshot.contains("قصيدة-خاصة-Canary"))
            assertFalse(snapshot.contains("عنوان-خاص-Canary"))
            assertFalse(snapshot.contains("password"))
            assertFalse(snapshot.contains("timestamp"))
            assertEquals(
                3L,
                context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
                    .getLong(NativeShadowLedgerStore.KEY_SEQUENCE, -1L)
            )
        }
    }

    @Test
    fun changedMacIsDetectedAndNeverSilentlyReinitialized() {
        withLedger { prefsName, _, ledger ->
            assertEquals(NativeShadowLedgerStatus.INITIALIZED, ledger.verifyOrInitialize())
            assertEquals(
                NativeShadowLedgerStatus.RECORDED,
                ledger.record(NativeShadowSignal.VAULT_INTEGRITY_REJECTED)
            )
            val prefs = context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
            val original = requireNotNull(prefs.getString(NativeShadowLedgerStore.KEY_SNAPSHOT, null))
            val changed = JSONObject(original)
            val entries = changed.getJSONArray("entries")
            val first = entries.getJSONObject(0)
            first.put("mac", "0".repeat(64))
            val tampered = changed.toString()
            assertTrue(prefs.edit().putString(NativeShadowLedgerStore.KEY_SNAPSHOT, tampered).commit())

            assertEquals(NativeShadowLedgerStatus.INTEGRITY_FAILURE, ledger.verifyOrInitialize())
            assertEquals(NativeShadowLedgerStatus.INTEGRITY_FAILURE, ledger.record(NativeShadowSignal.IMPORT_FORMAT_REJECTED))
            assertEquals(
                "A failed verification must preserve the exact damaged ledger for diagnosis.",
                tampered,
                prefs.getString(NativeShadowLedgerStore.KEY_SNAPSHOT, null)
            )
            assertFalse(original == tampered)
        }
    }

    @Test
    fun missingKeystoreKeyIsNotReplacedWithANewIdentity() {
        withLedger { prefsName, alias, ledger ->
            assertEquals(NativeShadowLedgerStatus.INITIALIZED, ledger.verifyOrInitialize())
            val prefs = context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
            val original = prefs.getString(NativeShadowLedgerStore.KEY_SNAPSHOT, null)
            val keyStore = java.security.KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            keyStore.deleteEntry(alias)

            assertEquals(NativeShadowLedgerStatus.KEY_UNAVAILABLE, ledger.verifyOrInitialize())
            assertEquals(original, prefs.getString(NativeShadowLedgerStore.KEY_SNAPSHOT, null))
            assertEquals(NativeShadowLedgerStatus.KEY_UNAVAILABLE, ledger.record(NativeShadowSignal.VAULT_INTEGRITY_REJECTED))
        }
    }

    @Test
    fun anchorMismatchIsDetected() {
        withLedger { prefsName, _, ledger ->
            assertEquals(NativeShadowLedgerStatus.INITIALIZED, ledger.verifyOrInitialize())
            assertEquals(
                NativeShadowLedgerStatus.RECORDED,
                ledger.record(NativeShadowSignal.RESTORE_VERIFICATION_REJECTED)
            )
            val prefs = context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
            val original = prefs.getString(NativeShadowLedgerStore.KEY_SNAPSHOT, null)
            assertTrue(
                prefs.edit()
                    .putLong(NativeShadowLedgerStore.KEY_SEQUENCE, 99L)
                    .commit()
            )
            assertEquals(NativeShadowLedgerStatus.INTEGRITY_FAILURE, ledger.verifyOrInitialize())
            assertEquals(original, prefs.getString(NativeShadowLedgerStore.KEY_SNAPSHOT, null))
        }
    }

    @Test
    fun concurrentNativeEventsKeepOneValidSequence() {
        withLedger { prefsName, _, ledger ->
            assertEquals(NativeShadowLedgerStatus.INITIALIZED, ledger.verifyOrInitialize())
            val workers = 4
            val writesPerWorker = 8
            val ready = CountDownLatch(workers)
            val start = CountDownLatch(1)
            val finished = CountDownLatch(workers)
            val failure = AtomicReference<Throwable?>(null)

            repeat(workers) {
                Thread {
                    ready.countDown()
                    try {
                        start.await()
                        repeat(writesPerWorker) {
                            val result = ledger.record(NativeShadowSignal.IMPORT_FORMAT_REJECTED)
                            check(result == NativeShadowLedgerStatus.RECORDED) {
                                "Concurrent ledger append failed: $result"
                            }
                        }
                    } catch (error: Throwable) {
                        failure.compareAndSet(null, error)
                    } finally {
                        finished.countDown()
                    }
                }.start()
            }

            assertTrue("Workers did not become ready.", ready.await(10, TimeUnit.SECONDS))
            start.countDown()
            assertTrue("Concurrent ledger writes did not finish.", finished.await(30, TimeUnit.SECONDS))
            failure.get()?.let { throw AssertionError("Concurrent ledger writer failed.", it) }
            assertEquals(NativeShadowLedgerStatus.HEALTHY, ledger.verifyOrInitialize())
            assertEquals(
                (workers * writesPerWorker).toLong(),
                context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
                    .getLong(NativeShadowLedgerStore.KEY_SEQUENCE, -1L)
            )
        }
    }

    private fun withLedger(test: (String, String, NativeShadowLedgerStore) -> Unit) {
        val suffix = UUID.randomUUID().toString().replace("-", "")
        val preferencesName = "anwar_shadow_test_$suffix"
        val keyAlias = "anwar_shadow_test_$suffix"
        val ledger = NativeShadowLedgerStore(context, preferencesName, keyAlias)
        try {
            test(preferencesName, keyAlias, ledger)
        } finally {
            context.getSharedPreferences(preferencesName, Context.MODE_PRIVATE)
                .edit().clear().commit()
            runCatching {
                java.security.KeyStore.getInstance("AndroidKeyStore").apply {
                    load(null)
                    deleteEntry(keyAlias)
                }
            }
        }
    }
}

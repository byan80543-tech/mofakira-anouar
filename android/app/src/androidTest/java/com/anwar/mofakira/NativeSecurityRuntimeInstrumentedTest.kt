package com.anwar.mofakira

import com.anwar.anwarx.AnwarShadowLedger
import android.content.Context
import android.net.Uri
import android.content.ClipDescription
import android.os.Build
import android.os.SystemClock
import android.security.keystore.KeyInfo
import android.content.Intent
import android.graphics.Point
import android.util.Base64
import android.view.ViewGroup
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.security.KeyStore
import java.security.SecureRandom
import java.nio.ByteBuffer
import java.nio.charset.StandardCharsets
import java.util.UUID
import java.io.ByteArrayInputStream
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.roundToInt
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import javax.crypto.SecretKey
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

@RunWith(AndroidJUnit4::class)
class NativeSecurityRuntimeInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Before
    fun authenticateWithDeviceCredentialAndInnerPattern() {
        val newPreferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        newPreferences.edit().remove(WRITING_NAMESPACE).commit()
        context.getSharedPreferences(LEGACY_STORE_FILE, Context.MODE_PRIVATE)
            .edit().remove(WRITING_NAMESPACE).commit()
        AnwarEncryptedStore.remove(context, NativeInnerPatternStore.ATTEMPTS_NAMESPACE)
        synchronized(PATTERN_FIXTURE_LOCK) {
            if (!patternFixtureInitialized) {
                // Never erase or replace an already-enrolled encrypted pattern.
                // On a clean, wiped CI emulator create one deterministic fixture;
                // otherwise verify that the existing pattern is the fixture.
                if (NativeInnerPatternStore.isConfigured(context)) {
                    assertTrue(
                        "An encrypted writing pattern already exists and does not match the isolated test fixture; refusing to replace it.",
                        NativeInnerPatternStore.verify(context, TEST_PATTERN)
                    )
                } else {
                    NativeInnerPatternStore.create(context, TEST_PATTERN)
                }
                patternFixtureInitialized = true
            }
        }

        val keyguard = context.getSystemService(Context.KEYGUARD_SERVICE) as android.app.KeyguardManager
        assertTrue("The API 35 emulator must have a real device credential configured.", keyguard.isDeviceSecure)
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val device = UiDevice.getInstance(instrumentation)
        NativeInnerLockSession.lockWritingSpace()

        var authenticated = false
        var credentialUiFound = false
        var systemUiFound = false
        var pinEntryFound = false
        var keypadFound = false
        var pinKeyEventsSent = false
        var patternGateFound = false
        var patternViewFound = false
        var patternSwipeAttempted = false
        var patternSwipeSucceeded: Boolean? = null
        var patternViewBounds = "unavailable"
        repeat(2) {
            if (NativeInnerLockSession.isUnlocked()) {
                authenticated = true
                return@repeat
            }
            val scenario = ActivityScenario.launch(NativeInnerLockActivity::class.java)
            try {
                device.waitForIdle()

                // Click the credential selector when this Android image exposes it.
                val systemUi = device.wait(
                    Until.findObject(By.pkg("com.android.systemui")),
                    2_000
                )
                systemUiFound = systemUiFound || systemUi != null

                // UiAutomator By.res(String) matches one literal resource ID;
                // it does not interpret regular expressions. Address the
                // Android 15 Keyguard credential field by its exact package
                // and resource name so the PIN reaches the system prompt.
                val useCredential = device.wait(
                    Until.findObject(By.res("com.android.systemui", "button_use_credential")),
                    1_000
                )
                if (useCredential != null) {
                    credentialUiFound = true
                    useCredential.click()
                    device.waitForIdle()
                }

                val pinEntry = device.wait(
                    Until.findObject(By.res("com.android.systemui", "lockPassword")),
                    5_000
                )
                val keypadTwo = device.wait(
                    Until.findObject(By.res("com.android.systemui", "key2")),
                    500
                )
                pinEntryFound = pinEntryFound || pinEntry != null
                keypadFound = keypadFound || keypadTwo != null
                credentialUiFound = credentialUiFound ||
                    pinEntry != null || keypadTwo != null || systemUi != null

                // Prefer the real Keyguard EditText when the Android image exposes it.
                // Some Android 15 PIN bouncers expose only clickable numeric keys;
                // tap those actual SystemUI controls instead of sending hardware
                // key events that may not be routed to the credential view.
                if (pinEntry != null) {
                    pinEntry.click()
                    pinEntry.setText(TEST_DEVICE_PIN)
                    pinKeyEventsSent = true
                } else if (keypadTwo != null) {
                    TEST_DEVICE_PIN.forEach { digit ->
                        val key = device.wait(
                            Until.findObject(By.res("com.android.systemui", "key$digit")),
                            2_000
                        )
                        requireNotNull(key) {
                            "Android Keyguard did not expose keypad digit $digit."
                        }.click()
                        device.waitForIdle()
                    }
                    pinKeyEventsSent = true
                } else {
                    throw AssertionError(
                        "Android Keyguard exposed neither an editable PIN field nor its numeric keypad."
                    )
                }
                val enterKey = device.wait(
                    Until.findObject(By.res("com.android.systemui", "key_enter")),
                    750
                )
                if (enterKey != null) enterKey.click() else device.pressEnter()
                device.waitForIdle()

                // Keyguard dismissal is not enough: wait for the app's own
                // native pattern gate before injecting the pattern gesture.
                patternGateFound = patternGateFound || device.wait(
                    Until.hasObject(By.text("تحقق نمط مساحة الكتابة")),
                    10_000
                )

                val deadline = SystemClock.elapsedRealtime() + 12_000L
                var submittedPattern = false
                while (!NativeInnerLockSession.isUnlocked() &&
                    SystemClock.elapsedRealtime() < deadline
                ) {
                    val target = AtomicReference<FloatArray?>()
                    scenario.onActivity { activity ->
                        val view = activity.window.decorView.findViewWithTag<NativeInnerPatternView>(
                            NativeInnerLockActivity.PATTERN_VIEW_TAG
                        )
                        if (!submittedPattern && view != null && view.isShown &&
                            view.isEnabled && view.width > 0 && view.height > 0
                        ) {
                            patternViewFound = true
                            val location = IntArray(2)
                            view.getLocationOnScreen(location)
                            target.set(
                                floatArrayOf(
                                    location[0].toFloat(),
                                    location[1].toFloat(),
                                    view.width.toFloat(),
                                    view.height.toFloat()
                                )
                            )
                        }
                    }
                    var bounds = target.get()
                    if (bounds == null && !submittedPattern) {
                        val accessiblePattern = device.wait(
                            Until.findObject(
                                By.desc("شبكة نمط داخلية من تسع نقاط؛ اربط ست نقاط مختلفة على الأقل")
                            ),
                            500
                        )
                        if (accessiblePattern != null) {
                            val visible = accessiblePattern.visibleBounds
                            patternViewFound = true
                            bounds = floatArrayOf(
                                visible.left.toFloat(),
                                visible.top.toFloat(),
                                visible.width().toFloat(),
                                visible.height().toFloat()
                            )
                        }
                    }
                    if (!submittedPattern && bounds != null) {
                        patternViewBounds = bounds.joinToString(",")
                        patternSwipeAttempted = true
                        patternSwipeSucceeded = dispatchTestPattern(device, bounds)
                        device.waitForIdle()
                        submittedPattern = true
                    }
                    SystemClock.sleep(120)
                }
                authenticated = NativeInnerLockSession.isUnlocked()
            } finally {
                scenario.close()
            }
            if (authenticated) return@repeat
            NativeInnerLockSession.closeGateWithoutAuthentication()
            device.waitForIdle()
            SystemClock.sleep(300)
        }
        val gateDiagnostics = buildString {
            append("credentialUiFound=").append(credentialUiFound)
            append(", systemUiFound=").append(systemUiFound)
            append(", pinEntryFound=").append(pinEntryFound)
            append(", keypadFound=").append(keypadFound)
            append(", pinKeyEventsSent=").append(pinKeyEventsSent)
            append(", patternGateFound=").append(patternGateFound)
            append(", patternViewFound=").append(patternViewFound)
            append(", patternSwipeAttempted=").append(patternSwipeAttempted)
            append(", patternSwipeSucceeded=").append(patternSwipeSucceeded)
            append(", patternViewBounds=").append(patternViewBounds)
            append(", authenticated=").append(authenticated)
            append(", sessionUnlocked=").append(NativeInnerLockSession.isUnlocked())
            runCatching {
                val dump = File(context.cacheDir, "anwar-inner-lock-window.xml")
                device.dumpWindowHierarchy(dump)
                append(", window=").append(dump.readText().take(6000))
            }.onFailure { append(", hierarchyError=").append(it.javaClass.simpleName) }
        }
        assertTrue(
            "Could not complete the native Android credential prompt and inner pattern gate. $gateDiagnostics",
            authenticated && NativeInnerLockSession.isUnlocked()
        )
    }

    /**
     * Use UiAutomator's multi-segment swipe so the gesture passes through
     * Android's input dispatcher exactly like a finger tracing the native grid.
     */
    private fun dispatchTestPattern(device: UiDevice, bounds: FloatArray): Boolean {
        val viewLeft = bounds[0]
        val viewTop = bounds[1]
        val width = bounds[2]
        val height = bounds[3]
        val side = minOf(width, height)
        val left = (width - side) / 2f
        val top = (height - side) / 2f
        val margin = side * 0.19f
        val step = (side - 2f * margin) / 2f
        val points = TEST_PATTERN.map { index ->
            Point(
                (viewLeft + left + margin + (index % 3) * step).roundToInt(),
                (viewTop + top + margin + (index / 3) * step).roundToInt()
            )
        }.toTypedArray()
        return device.swipe(points, 18)
    }

    @Test
    fun nativeNetworkEgressPolicyAllowsOnlyReviewedHttpsDestinationsAndBoundsBodies() {
        assertTrue(
            NativeNetworkPolicy.isAllowedUpdateMetadata(
                NativeNetworkPolicy.UPDATE_METADATA_URL
            )
        )
        assertFalse(
            NativeNetworkPolicy.isAllowedUpdateMetadata(
                "https://api.github.com.evil.example/repos/byan80543-tech/mofakira-anouar/releases/latest"
            )
        )
        assertFalse(
            NativeNetworkPolicy.isAllowedUpdateMetadata(
                "http://api.github.com/repos/byan80543-tech/mofakira-anouar/releases/latest"
            )
        )
        assertTrue(
            NativeNetworkPolicy.isAllowedReleaseAsset(
                "https://github.com/byan80543-tech/mofakira-anouar/releases/download/v4/anwar.apk"
            )
        )
        assertFalse(
            NativeNetworkPolicy.isAllowedReleaseAsset(
                "https://evil.example/byan80543-tech/mofakira-anouar/releases/download/v4/anwar.apk"
            )
        )
        assertTrue(
            NativeNetworkPolicy.isAllowedAudioCatalog(
                "https://www.mp3quran.net/api/v3/reciters?language=ar"
            )
        )
        assertFalse(
            NativeNetworkPolicy.isAllowedAudioCatalog(
                "https://evil.example/api/v3/reciters?language=ar"
            )
        )
        assertTrue(
            NativeNetworkPolicy.isAllowedAudioMedia("https://server9.mp3quran.net/reciter/001.mp3")
        )
        assertTrue(
            NativeNetworkPolicy.isAllowedAudioMedia("https://archive.org/download/series/001.mp3")
        )
        assertTrue(
            NativeNetworkPolicy.isAllowedAudioMedia("https://asmaki.ma:8000/radio.mp3")
        )
        assertFalse(
            NativeNetworkPolicy.isAllowedAudioMedia("http://archive.org/download/series/001.mp3")
        )
        assertFalse(
            NativeNetworkPolicy.isAllowedAudioMedia("https://archive.org.evil.example/track.mp3")
        )
        assertFalse(
            NativeNetworkPolicy.isAllowedAudioMedia("https://user@archive.org/track.mp3")
        )
        assertEquals(
            "safe",
            NativeNetworkPolicy.readUtf8Bounded(ByteArrayInputStream("safe".toByteArray()), 4)
        )
        assertThrows(IllegalArgumentException::class.java) {
            NativeNetworkPolicy.readUtf8Bounded(ByteArrayInputStream("oversized".toByteArray()), 4)
        }
    }

    @Test
    fun nativePrivateClipboardSuppressesSensitivePreviewsOnAndroid13AndNewer() {
        val label = "مفكرة أنوار"
        val copiedText = "نص خاص لا ينبغي عرضه في معاينة الحافظة"
        val clip = NativeClipboardPrivacy.createClip(label, copiedText)

        assertEquals(label, clip.description.label)
        assertEquals(copiedText, clip.getItemAt(0).text.toString())
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val sensitiveKey = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ClipDescription.EXTRA_IS_SENSITIVE
            } else {
                "android.content.extra.IS_SENSITIVE"
            }
            assertTrue(clip.description.extras?.getBoolean(sensitiveKey, false) == true)
        }
    }

    @Test
    fun anouarxRelocksWhenAuthenticatedActivityLeavesForeground() {
        assertTrue(
            NativeAnouarXPrivacyPolicy.shouldRelockOnStop(
                authenticated = true,
                promptingCredential = false,
                externalActivityPending = false,
                isChangingConfigurations = false,
                isFinishing = false
            )
        )
        assertFalse(
            NativeAnouarXPrivacyPolicy.shouldRelockOnStop(
                authenticated = false,
                promptingCredential = false,
                externalActivityPending = false,
                isChangingConfigurations = false,
                isFinishing = false
            )
        )
        assertFalse(
            NativeAnouarXPrivacyPolicy.shouldRelockOnStop(
                authenticated = true,
                promptingCredential = true,
                externalActivityPending = false,
                isChangingConfigurations = false,
                isFinishing = false
            )
        )
        assertFalse(
            NativeAnouarXPrivacyPolicy.shouldRelockOnStop(
                authenticated = true,
                promptingCredential = false,
                externalActivityPending = true,
                isChangingConfigurations = false,
                isFinishing = false
            )
        )
        assertFalse(
            NativeAnouarXPrivacyPolicy.shouldRelockOnStop(
                authenticated = true,
                promptingCredential = false,
                externalActivityPending = false,
                isChangingConfigurations = true,
                isFinishing = false
            )
        )
        assertFalse(
            NativeAnouarXPrivacyPolicy.shouldRelockOnStop(
                authenticated = true,
                promptingCredential = false,
                externalActivityPending = false,
                isChangingConfigurations = false,
                isFinishing = true
            )
        )
    }

    @Test
    fun anouarxExternalDocumentBoundaryAcceptsOnlyGrantedContentUris() {
        assertTrue(
            NativeAnouarXIntentPolicy.isSupportedDocumentUri(
                Uri.parse("content://com.android.providers.downloads.documents/document/42")
            )
        )
        assertTrue(
            NativeAnouarXIntentPolicy.isSupportedDocumentUri(
                Uri.parse("CONTENT://com.example.documents/item/1")
            )
        )
        assertFalse(NativeAnouarXIntentPolicy.isSupportedDocumentUri(null))
        assertFalse(NativeAnouarXIntentPolicy.isSupportedDocumentUri(Uri.parse("file:///sdcard/private.anouarx")))
        assertFalse(NativeAnouarXIntentPolicy.isSupportedDocumentUri(Uri.parse("https://example.test/private.anouarx")))
        assertFalse(NativeAnouarXIntentPolicy.isSupportedDocumentUri(Uri.parse("content:/missing-authority")))
    }

    @Test
    fun anouarxStoreRejectsTraversalIdentifiersAndOversizedDocuments() {
        val store = com.anwar.anwarx.AnouarXLibraryStore(context)
        assertThrows(IllegalArgumentException::class.java) {
            store.readDocument("../outside", false)
        }

        val oversized = ByteArray(12 * 1024 * 1024 + 1)
        try {
            assertThrows(IllegalArgumentException::class.java) {
                store.importDocument(oversized, "oversized.anouarx")
            }
        } finally {
            oversized.fill(0)
        }
    }

    @Test
    fun shadowLedgerUsesNonExportableHmacAndRejectsTamperedRecords() {
        val namespace = "test-" + UUID.randomUUID().toString().replace("-", "").take(20)
        val directory = File(context.filesDir, "anwar-shadow-ledger-" + namespace)
        val journal = File(directory, "ledger.asl")
        val alias = "anwar.shadow.ledger." + namespace + ".v1"
        clearShadowLedgerFixture(namespace)

        try {
            val ledger = AnwarShadowLedger(context, namespace)
            assertEquals(AnwarShadowLedger.Status.EMPTY, ledger.verify().status)

            val first = ledger.record(
                AnwarShadowLedger.Event.DOCUMENT_IMPORT_REJECTED,
                AnwarShadowLedger.Component.ANOUARX_LIBRARY,
                AnwarShadowLedger.Outcome.REJECTED
            )
            assertEquals(AnwarShadowLedger.Status.HEALTHY, first.status)
            assertEquals(1, first.entryCount)
            assertEquals(1L, first.lastSequence)

            val second = ledger.record(
                AnwarShadowLedger.Event.DOCUMENT_INTEGRITY_FAILURE,
                AnwarShadowLedger.Component.ANOUARX_LIBRARY,
                AnwarShadowLedger.Outcome.INTEGRITY_FAILED
            )
            assertEquals(AnwarShadowLedger.Status.HEALTHY, second.status)
            assertEquals(2, second.entryCount)
            assertEquals(2L, second.lastSequence)
            assertTrue(journal.isFile())
            assertEquals(8 + (2 * 92), journal.length().toInt())

            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val hmacKey = keyStore.getKey(alias, null) as SecretKey
            assertNull("The HMAC key must not be exportable.", hmacKey.encoded)

            val original = journal.readBytes()
            val tampered = original.clone()
            val secondRecordLastMacByte = 8 + 92 + 92 - 1
            tampered[secondRecordLastMacByte] = (tampered[secondRecordLastMacByte].toInt() xor 0x01).toByte()
            journal.writeBytes(tampered)

            assertEquals(AnwarShadowLedger.Status.CORRUPT, ledger.verify().status)
            assertThrows(Exception::class.java) {
                ledger.record(
                    AnwarShadowLedger.Event.URI_POLICY_REJECTED,
                    AnwarShadowLedger.Component.NATIVE_READER,
                    AnwarShadowLedger.Outcome.BLOCKED
                )
            }
            assertTrue(
                "A corrupt journal must not be overwritten or silently reset.",
                tampered.contentEquals(journal.readBytes())
            )
        } finally {
            clearShadowLedgerFixture(namespace)
        }
    }

    @Test
    fun shadowLedgerDetectsTruncatedTailAndMissingJournalWithoutReinitializing() {
        val truncatedNamespace = "test-" + UUID.randomUUID().toString().replace("-", "").take(20)
        val truncatedDirectory = File(context.filesDir, "anwar-shadow-ledger-" + truncatedNamespace)
        val truncatedJournal = File(truncatedDirectory, "ledger.asl")
        clearShadowLedgerFixture(truncatedNamespace)

        try {
            val ledger = AnwarShadowLedger(context, truncatedNamespace)
            ledger.record(
                AnwarShadowLedger.Event.RECOVERY_AUTH_REJECTED,
                AnwarShadowLedger.Component.RECOVERY_PROVIDER,
                AnwarShadowLedger.Outcome.AUTH_DENIED
            )
            val full = truncatedJournal.readBytes()
            val truncated = full.copyOf(full.size - 1)
            truncatedJournal.writeBytes(truncated)

            assertEquals(AnwarShadowLedger.Status.CORRUPT, ledger.verify().status)
            assertThrows(Exception::class.java) {
                ledger.record(
                    AnwarShadowLedger.Event.RECOVERY_RESTORE_REJECTED,
                    AnwarShadowLedger.Component.RECOVERY_PROVIDER,
                    AnwarShadowLedger.Outcome.REJECTED
                )
            }
            assertTrue(truncated.contentEquals(truncatedJournal.readBytes()))
        } finally {
            clearShadowLedgerFixture(truncatedNamespace)
        }

        val missingNamespace = "test-" + UUID.randomUUID().toString().replace("-", "").take(20)
        val missingDirectory = File(context.filesDir, "anwar-shadow-ledger-" + missingNamespace)
        val missingJournal = File(missingDirectory, "ledger.asl")
        clearShadowLedgerFixture(missingNamespace)

        try {
            val ledger = AnwarShadowLedger(context, missingNamespace)
            ledger.record(
                AnwarShadowLedger.Event.DOCUMENT_INTEGRITY_FAILURE,
                AnwarShadowLedger.Component.ANOUARX_LIBRARY,
                AnwarShadowLedger.Outcome.INTEGRITY_FAILED
            )
            assertTrue(missingJournal.delete())
            assertEquals(AnwarShadowLedger.Status.JOURNAL_MISSING, ledger.verify().status)
            assertThrows(Exception::class.java) {
                ledger.record(
                    AnwarShadowLedger.Event.URI_POLICY_REJECTED,
                    AnwarShadowLedger.Component.NATIVE_READER,
                    AnwarShadowLedger.Outcome.BLOCKED
                )
            }
            assertFalse(
                "A missing journal with its Keystore key must not be recreated as a new ledger.",
                missingJournal.exists()
            )
        } finally {
            clearShadowLedgerFixture(missingNamespace)
        }
    }

    private fun clearShadowLedgerFixture(namespace: String) {
        File(context.filesDir, "anwar-shadow-ledger-" + namespace).deleteRecursively()
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val alias = "anwar.shadow.ledger." + namespace + ".v1"
        if (keyStore.containsAlias(alias)) keyStore.deleteEntry(alias)
    }

    @Test
    fun encryptedWritingDraftIsOpaqueAndTamperEvident() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        preferences.edit().remove(WRITING_NAMESPACE).commit()

        try {
            val formats = listOf(
                NativeWritingFormatSpan(0, 5, "bold"),
                NativeWritingFormatSpan(6, 11, "underline"),
                NativeWritingFormatSpan(12, 17, "strike"),
                NativeWritingFormatSpan(18, 23, "superscript"),
                NativeWritingFormatSpan(24, 29, "subscript"),
                NativeWritingFormatSpan(30, 34, "foreground", "#1F5AA6"),
                NativeWritingFormatSpan(35, 39, "background", "#FFF2A8"),
                NativeWritingFormatSpan(40, 44, "relative-size", "1.25")
            )
            val saved = NativeWritingStore.save(
                context,
                "اختبار سلامة التخزين",
                "هذا نص خاص لا ينبغي أن يظهر في ملف التفضيلات.",
                formats,
                fontSizeSp = 26,
                fontFamily = "serif",
                paperStyle = "cream",
                workType = "poem"
            )

            assertEquals("اختبار سلامة التخزين", saved.title)
            assertEquals("هذا نص خاص لا ينبغي أن يظهر في ملف التفضيلات.", saved.text)
            val restored = NativeWritingStore.load(context)
            assertEquals(formats, restored.formats)
            assertEquals(26, restored.fontSizeSp)
            assertEquals("serif", restored.fontFamily)
            assertEquals("cream", restored.paperStyle)
            assertEquals("poem", restored.workType)

            val envelope = requireNotNull(preferences.getString(WRITING_NAMESPACE, null))
            assertFalse("Plaintext title must not be stored in the envelope.", envelope.contains(saved.title))
            assertFalse("Plaintext content must not be stored in the envelope.", envelope.contains(saved.text))

            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val key = keyStore.getKey(WRITING_KEY_ALIAS, null) as? SecretKey
            assertNotNull("The Android Keystore key must exist after the first encrypted write.", key)
            val authenticatedKey = requireNotNull(key)
            assertNull("The AES key must not be exportable as encoded key bytes.", authenticatedKey.encoded)
            val keyInfo = javax.crypto.SecretKeyFactory.getInstance("AES", "AndroidKeyStore")
                .getKeySpec(authenticatedKey, KeyInfo::class.java) as KeyInfo
            assertTrue("Native writing key must require Android user authentication.", keyInfo.isUserAuthenticationRequired)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                assertTrue(
                    "The writing key must accept device credential authentication.",
                    keyInfo.userAuthenticationType and
                        android.security.keystore.KeyProperties.AUTH_DEVICE_CREDENTIAL != 0
                )
                assertEquals(300, keyInfo.userAuthenticationValidityDurationSeconds)
            }

            val tamperedEnvelope = JSONObject(envelope)
            val ciphertext = Base64.decode(
                tamperedEnvelope.getString("ciphertext"),
                Base64.NO_WRAP
            )
            assertTrue(ciphertext.size > 16)
            ciphertext[ciphertext.lastIndex] = (ciphertext.last().toInt() xor 1).toByte()
            tamperedEnvelope.put(
                "ciphertext",
                Base64.encodeToString(ciphertext, Base64.NO_WRAP)
            )
            val tamperedValue = tamperedEnvelope.toString()

            assertTrue(preferences.edit().putString(WRITING_NAMESPACE, tamperedValue).commit())
            assertThrows(Exception::class.java) {
                NativeWritingStore.load(context)
            }
            assertEquals(
                "A failed authenticated read must not erase or replace the damaged source envelope.",
                tamperedValue,
                preferences.getString(WRITING_NAMESPACE, null)
            )
            assertThrows(Exception::class.java) {
                NativeWritingStore.save(context, "محاولة استبدال", "بيانات جديدة")
            }
            assertEquals(
                "Saving over an unreadable draft must remain blocked.",
                tamperedValue,
                preferences.getString(WRITING_NAMESPACE, null)
            )
        } finally {
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }


    @Test
    fun writingLibraryKeepsIndependentEncryptedCards() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        preferences.edit().remove(WRITING_NAMESPACE).commit()
        val firstId = UUID.randomUUID().toString()
        val secondId = UUID.randomUUID().toString()

        try {
            NativeWritingLibraryStore.saveWork(
                context, firstId, "القصيدة الأولى", "على درب الحياة نمضي",
                workType = "poem"
            )
            NativeWritingLibraryStore.saveWork(
                context, secondId, "النص الثاني", "هذه فقرة مستقلة عن القصيدة الأولى.",
                workType = "text"
            )

            val cards = NativeWritingLibraryStore.listWorks(context)
            assertEquals(2, cards.size)
            assertTrue(cards.any { it.id == firstId && it.title == "القصيدة الأولى" })
            assertTrue(cards.any { it.id == secondId && it.title == "النص الثاني" })
            assertEquals(
                "على درب الحياة نمضي",
                NativeWritingLibraryStore.loadWork(context, firstId).text
            )
            assertEquals(
                "هذه فقرة مستقلة عن القصيدة الأولى.",
                NativeWritingLibraryStore.loadWork(context, secondId).text
            )

            val snapshot = requireNotNull(NativeWritingStore.exportSnapshot(context))
            assertEquals(2, NativeWritingLibraryStore.countSnapshot(snapshot))
            assertEquals(2, NativeWritingLibraryStore.cardsFromSnapshot(snapshot).size)
            NativeWritingStore.restoreSnapshot(context, snapshot)
            assertEquals(2, NativeWritingLibraryStore.listWorks(context).size)

            val envelope = requireNotNull(preferences.getString(WRITING_NAMESPACE, null))
            assertFalse(envelope.contains("القصيدة الأولى"))
            assertFalse(envelope.contains("النص الثاني"))

            NativeWritingLibraryStore.saveWork(
                context, firstId, "القصيدة الأولى بعد التعديل", "تغير نص القصيدة وحده.",
                workType = "poem"
            )
            assertEquals(2, NativeWritingLibraryStore.listWorks(context).size)
            assertEquals(
                "هذه فقرة مستقلة عن القصيدة الأولى.",
                NativeWritingLibraryStore.loadWork(context, secondId).text
            )
        } finally {
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }


    @Test
    fun concurrentWritingSavesCannotOverwriteAnotherCard() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        preferences.edit().remove(WRITING_NAMESPACE).commit()
        val firstId = UUID.randomUUID().toString()
        val secondId = UUID.randomUUID().toString()
        val ready = CountDownLatch(2)
        val start = CountDownLatch(1)
        val executor = Executors.newFixedThreadPool(2)

        try {
            val first = executor.submit<NativeWritingDraft> {
                ready.countDown()
                assertTrue(start.await(5, TimeUnit.SECONDS))
                NativeWritingLibraryStore.saveWork(
                    context, firstId, "عمل متزامن أول", "محتوى العمل الأول."
                )
            }
            val second = executor.submit<NativeWritingDraft> {
                ready.countDown()
                assertTrue(start.await(5, TimeUnit.SECONDS))
                NativeWritingLibraryStore.saveWork(
                    context, secondId, "عمل متزامن ثانٍ", "محتوى العمل الثاني."
                )
            }
            assertTrue("Both save operations must be ready before release.", ready.await(5, TimeUnit.SECONDS))
            start.countDown()
            first.get(15, TimeUnit.SECONDS)
            second.get(15, TimeUnit.SECONDS)

            val cards = NativeWritingLibraryStore.listWorks(context)
            assertEquals(2, cards.size)
            assertTrue(cards.any { it.id == firstId })
            assertTrue(cards.any { it.id == secondId })
        } finally {
            start.countDown()
            executor.shutdownNow()
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }

    @Test
    fun writingLibraryMigratesThePreviousSingleDraftWithoutLosingItsContent() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        preferences.edit().remove(WRITING_NAMESPACE).commit()

        try {
            NativeWritingStore.save(
                context,
                "مسودة ما قبل البطاقات",
                "هذا النص يجب أن يتحول إلى بطاقة مستقلة بعد التحديث.",
                workType = "text"
            )

            val migrated = NativeWritingLibraryStore.listWorks(context)
            assertEquals(1, migrated.size)
            assertEquals("مسودة ما قبل البطاقات", migrated.single().title)
            assertEquals(
                "هذا النص يجب أن يتحول إلى بطاقة مستقلة بعد التحديث.",
                NativeWritingLibraryStore.loadWork(context, migrated.single().id).text
            )

            NativeWritingLibraryStore.saveWork(
                context,
                UUID.randomUUID().toString(),
                "عمل جديد",
                "لا يستبدل المسودة القديمة."
            )
            assertEquals(2, NativeWritingLibraryStore.listWorks(context).size)
        } finally {
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }

    @Test
    fun legacyWritingEnvelopeMigratesToAuthBoundKeyWithoutDeletingOtherNamespaces() {
        val legacyPreferences = context.getSharedPreferences(LEGACY_STORE_FILE, Context.MODE_PRIVATE)
        val unrelatedNamespace = "instrumentation-unrelated-" + UUID.randomUUID()
        val oldDraft = NativeWritingStore.encodeDraftSnapshot(
            NativeWritingDraft(
                title = "مسودة قبل مفتاح المصادقة",
                text = "نص الترحيل يجب أن يبقى كما هو بعد ربط المفتاح بقفل الجهاز.",
                updatedAt = System.currentTimeMillis(),
                workType = "text"
            )
        )
        try {
            AnwarEncryptedStore.write(context, WRITING_NAMESPACE, oldDraft)
            AnwarEncryptedStore.write(context, unrelatedNamespace, "إعداد مستقل خارج مساحة الكتابة")

            val migrated = NativeWritingStore.load(context)
            assertEquals("مسودة قبل مفتاح المصادقة", migrated.title)
            assertEquals(
                "نص الترحيل يجب أن يبقى كما هو بعد ربط المفتاح بقفل الجهاز.",
                migrated.text
            )
            val migratedEnvelope = requireNotNull(
                context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
                    .getString(WRITING_NAMESPACE, null)
            )
            assertFalse(migratedEnvelope.contains(migrated.title))
            assertFalse(migratedEnvelope.contains(migrated.text))
            assertNull(
                "Only the migrated legacy writing namespace is removed after verified replacement.",
                legacyPreferences.getString(WRITING_NAMESPACE, null)
            )
            assertEquals(
                "Unrelated encrypted namespaces must not be removed during writer migration.",
                "إعداد مستقل خارج مساحة الكتابة",
                AnwarEncryptedStore.read(context, unrelatedNamespace)
            )
        } finally {
            legacyPreferences.edit().remove(WRITING_NAMESPACE).remove(unrelatedNamespace).commit()
        }
    }

    @Test
    fun innerPatternRequiresSixDistinctPointsAndThrottlesRepeatedFailures() {
        assertThrows(IllegalArgumentException::class.java) {
            NativeInnerPatternStore.verify(context, listOf(0, 1, 2, 3, 4))
        }
        val wrongPattern = listOf(0, 1, 2, 3, 4, 5)
        repeat(5) {
            assertFalse(NativeInnerPatternStore.verify(context, wrongPattern))
        }
        assertThrows(IllegalArgumentException::class.java) {
            NativeInnerPatternStore.verify(context, TEST_PATTERN)
        }
    }

    @Test
    fun encryptedEnvelopeCannotBeMovedAcrossNamespaces() {
        // AnwarEncryptedStore uses its own encrypted-preferences file, not the
        // separate auth-bound native-writing store.
        val preferences = context.getSharedPreferences("anwar_encrypted_preferences_v1", Context.MODE_PRIVATE)
        val sourceNamespace = "instrumentation-source-" + UUID.randomUUID()
        val targetNamespace = "instrumentation-target-" + UUID.randomUUID()

        try {
            AnwarEncryptedStore.write(context, sourceNamespace, "بيانات مرتبطة بمساحتها الأصلية")
            val sourceEnvelope = requireNotNull(preferences.getString(sourceNamespace, null))
            assertTrue(preferences.edit().putString(targetNamespace, sourceEnvelope).commit())

            assertThrows(Exception::class.java) {
                AnwarEncryptedStore.read(context, targetNamespace)
            }
        } finally {
            preferences.edit()
                .remove(sourceNamespace)
                .remove(targetNamespace)
                .commit()
        }
    }

    @Test
    fun packagedIsolatedProsodyEngineExecutesTheCanonicalModules() {
        val scenario = ActivityScenario.launch(NativeProsodyBridgeTestHostActivity::class.java)
        val runtimeRef = AtomicReference<NativeProsodyRuntime?>()
        val resultRef = AtomicReference<NativeProsodyResult?>()
        val resultLatch = CountDownLatch(1)

        try {
            scenario.onActivity { activity ->
                val runtime = NativeProsodyRuntime(activity)
                runtimeRef.set(runtime)
                runtime.attach()
                runtime.analyze("كَتَبَ") { result ->
                    resultRef.set(result)
                    resultLatch.countDown()
                }
            }

            assertTrue(
                "The isolated prosody engine did not return before the test deadline.",
                resultLatch.await(100, TimeUnit.SECONDS)
            )
            val result = resultRef.get()
            assertNotNull("The runtime callback must return a structured result.", result)
            assertTrue("The packaged canonical prosody engine failed: " + result?.error, result?.success == true)
            assertTrue("A single input hemistich must retain its explicit result type.", result?.isSingleHemistich == true)
            assertEquals(
                "A single hemistich must not produce a poem-level rhyme verdict.",
                "insufficient-evidence",
                result?.qafiyaStatus
            )
            assertFalse("The analysis response should include a useful meter explanation.", result?.meterMessage.isNullOrBlank())
        } finally {
            runCatching {
                scenario.onActivity { runtimeRef.get()?.destroy() }
            }
            scenario.close()
        }
    }

    @Test
    fun packagedProsodyClockUsesNativeDialAndCanonicalClockData() {
        val catalog = NativeProsodyClockCatalog.load(context)
        assertEquals("The Android clock must expose the original sixteen meters.", 16, catalog.meters.size)
        assertEquals("The Android dial must expose twelve stations.", 12, catalog.stationCount)
        assertTrue("The canonical clock sequence must contain letters.", catalog.sequence.isNotEmpty())
        assertEquals(catalog.meters.first().key, catalog.tick(0).meterKey)
        catalog.meters.forEach { meter ->
            meter.feet.forEach { foot ->
                assertEquals(
                    "Every canonical foot must keep one binary symbol per letter.",
                    foot.letters.size,
                    foot.pattern.length
                )
            }
        }

        val launchIntent = Intent(context, NativeProsodyClockActivity::class.java)
            .putExtra(NativeProsodyClockActivity.EXTRA_PAUSE_AUTO_ADVANCE_FOR_TEST, true)
        val scenario = ActivityScenario.launch<NativeProsodyClockActivity>(launchIntent)
        try {
            scenario.onActivity { activity ->
                val content = activity.findViewById<ViewGroup>(android.R.id.content)
                assertTrue(
                    "The native Activity must attach its platform View hierarchy.",
                    content.childCount > 0
                )
                val clock = content.getChildAt(0)
                assertTrue(
                    "The clock must use its native Android View hierarchy.",
                    clock is NativeProsodyClockUi
                )
                val nativeClock = clock as NativeProsodyClockUi
                assertEquals(
                    "The custom dial view must be attached directly to the native clock.",
                    "NativeProsodyDialView",
                    nativeClock.dialView.javaClass.simpleName
                )
                assertTrue(
                    "The native dial must expose an accessible description.",
                    nativeClock.dialView.contentDescription.toString().contains("ساعة العروض")
                )
            }
        } finally {
            scenario.close()
        }
    }


    @Test
    fun privateVaultUsesAnIndependentPassphraseAndMovesWorksAtomically() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        preferences.edit().remove(WRITING_NAMESPACE).commit()
        val workId = UUID.randomUUID().toString()
        val title = "عمل خاص لا يظهر في القائمة العامة"
        val body = "هذا النص محفوظ داخل الخزنة المستقلة بالتنسيقات الأصلية."
        val password = "أنوار-خزنة-مستقلة-2026"
        val formats = listOf(NativeWritingFormatSpan(0, 4, "bold"))
        var createdSession: NativePrivateVaultSession? = null
        var unlockedSession: NativePrivateVaultSession? = null

        try {
            NativeWritingLibraryStore.saveWork(
                context, workId, title, body, formats = formats, fontSizeSp = 25,
                fontFamily = "serif", paperStyle = "cream", workType = "poem"
            )
            val originalSnapshot = requireNotNull(
                NativeWritingLibraryStore.getWorkSnapshot(context, workId)
            )
            createdSession = NativePrivateVaultStore.create(context, password.toCharArray())
            val newlyCreatedVault = JSONObject(
                requireNotNull(NativeWritingEncryptedStore.read(context, WRITING_NAMESPACE) { JSONObject(it); Unit })
            ).getJSONObject("privateVault")
            assertEquals(600_000, newlyCreatedVault.getInt("iterations"))
            NativePrivateVaultStore.moveWorkToVault(context, workId, createdSession!!)
            assertTrue(
                "Moved work must disappear from the ordinary card list.",
                NativeWritingLibraryStore.listWorks(context).none { it.id == workId }
            )
            assertEquals(1, NativePrivateVaultStore.listWorks(context, createdSession!!).size)

            assertThrows(IllegalArgumentException::class.java) {
                NativePrivateVaultStore.unlock(context, "كلمة-مرور-خاطئة-تماما".toCharArray())
            }

            createdSession!!.close()
            createdSession = null
            unlockedSession = NativePrivateVaultStore.unlock(context, password.toCharArray())
            val restoredDraft = NativePrivateVaultStore.loadWork(context, workId, unlockedSession!!)
            assertEquals(body, restoredDraft.text)
            assertEquals(formats, restoredDraft.formats)
            assertEquals(25, restoredDraft.fontSizeSp)
            assertEquals("cream", restoredDraft.paperStyle)
            assertEquals(NativeWritingStore.parseSnapshot(originalSnapshot), restoredDraft)

            val outerPlaintext = requireNotNull(
                NativeWritingEncryptedStore.read(context, WRITING_NAMESPACE) { JSONObject(it); Unit }
            )
            assertFalse(outerPlaintext.contains(title))
            assertFalse(outerPlaintext.contains(body))

            NativePrivateVaultStore.restoreWork(context, workId, unlockedSession!!)
            assertEquals(1, NativeWritingLibraryStore.listWorks(context).size)
            assertEquals(body, NativeWritingLibraryStore.loadWork(context, workId).text)
            assertTrue(NativePrivateVaultStore.listWorks(context, unlockedSession!!).isEmpty())
        } finally {
            createdSession?.close()
            unlockedSession?.close()
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }

    @Test
    fun privateVaultMigratesLegacy310kKdfTo600kWithoutLosingWorks() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        preferences.edit().remove(WRITING_NAMESPACE).commit()
        val workId = UUID.randomUUID().toString()
        val title = "عمل يُرحّل دون فقدان"
        val body = "يبقى هذا النص محفوظًا بعد تقوية مفتاح الخزنة."
        val password = "أنوار-ترقية-الخزنة-بأمان-2026"
        var session: NativePrivateVaultSession? = null

        try {
            NativeWritingLibraryStore.saveWork(context, workId, title, body)
            session = NativePrivateVaultStore.create(context, password.toCharArray())
            NativePrivateVaultStore.moveWorkToVault(context, workId, session!!)

            val root = JSONObject(requireNotNull(
                NativeWritingEncryptedStore.read(context, WRITING_NAMESPACE) { JSONObject(it); Unit }
            ))
            val currentEnvelope = JSONObject(root.getJSONObject("privateVault").toString())
            assertEquals(600_000, currentEnvelope.getInt("iterations"))

            // Re-encode a real authenticated payload with the former 310k KDF
            // to model an installed pre-hardening vault, not a forged metadata flag.
            val payload = decryptVaultForMigrationTest(currentEnvelope, password)
            val oldSalt = ByteArray(16).also { SecureRandom().nextBytes(it) }
            val oldIv = ByteArray(12).also { SecureRandom().nextBytes(it) }
            val oldKey = deriveVaultKeyForMigrationTest(password, oldSalt, 310_000)
            val oldCiphertext = try {
                Cipher.getInstance("AES/GCM/NoPadding").run {
                    init(Cipher.ENCRYPT_MODE, SecretKeySpec(oldKey, "AES"), GCMParameterSpec(128, oldIv))
                    updateAAD("ANWAR_PRIVATE_WRITING_VAULT_V1".toByteArray(StandardCharsets.UTF_8))
                    doFinal(payload.toByteArray(StandardCharsets.UTF_8))
                }
            } finally {
                oldKey.fill(0)
            }
            val legacyEnvelope = JSONObject(currentEnvelope.toString())
                .put("iterations", 310_000)
                .put("salt", Base64.encodeToString(oldSalt, Base64.NO_WRAP))
                .put("iv", Base64.encodeToString(oldIv, Base64.NO_WRAP))
                .put("ciphertext", Base64.encodeToString(oldCiphertext, Base64.NO_WRAP))
            val legacyRevision = legacyEnvelope.getLong("revision")
            root.put("privateVault", legacyEnvelope)
            NativeWritingEncryptedStore.write(context, WRITING_NAMESPACE, root.toString()) { JSONObject(it); Unit }

            session!!.close()
            session = null
            val upgraded = NativePrivateVaultStore.unlock(context, password.toCharArray())
            session = upgraded

            val persisted = JSONObject(requireNotNull(
                NativeWritingEncryptedStore.read(context, WRITING_NAMESPACE) { JSONObject(it); Unit }
            )).getJSONObject("privateVault")
            assertEquals(600_000, persisted.getInt("iterations"))
            assertEquals(legacyRevision + 1L, persisted.getLong("revision"))
            assertFalse(
                "KDF migration must generate a fresh random salt.",
                persisted.getString("salt") == legacyEnvelope.getString("salt")
            )
            assertEquals(title, NativePrivateVaultStore.listWorks(context, upgraded).single().title)
            assertEquals(body, NativePrivateVaultStore.loadWork(context, workId, upgraded).text)
        } finally {
            session?.close()
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }

    private fun decryptVaultForMigrationTest(envelope: JSONObject, password: String): String {
        val salt = Base64.decode(envelope.getString("salt"), Base64.NO_WRAP)
        val key = deriveVaultKeyForMigrationTest(password, salt, envelope.getInt("iterations"))
        return try {
            val plaintext = Cipher.getInstance("AES/GCM/NoPadding").run {
                init(
                    Cipher.DECRYPT_MODE,
                    SecretKeySpec(key, "AES"),
                    GCMParameterSpec(128, Base64.decode(envelope.getString("iv"), Base64.NO_WRAP))
                )
                updateAAD("ANWAR_PRIVATE_WRITING_VAULT_V1".toByteArray(StandardCharsets.UTF_8))
                doFinal(Base64.decode(envelope.getString("ciphertext"), Base64.NO_WRAP))
            }
            try {
                String(plaintext, StandardCharsets.UTF_8)
            } finally {
                plaintext.fill(0)
            }
        } finally {
            key.fill(0)
        }
    }

    private fun deriveVaultKeyForMigrationTest(
        password: String,
        salt: ByteArray,
        iterations: Int
    ): ByteArray {
        val passwordBytes = password.toByteArray(StandardCharsets.UTF_8)
        var u = ByteArray(0)
        var output = ByteArray(0)
        try {
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(passwordBytes, "HmacSHA256"))
            u = mac.doFinal(ByteBuffer.allocate(salt.size + 4).put(salt).putInt(1).array())
            output = u.copyOf()
            repeat(iterations - 1) {
                val next = mac.doFinal(u)
                u.fill(0)
                u = next
                for (index in output.indices) {
                    output[index] = (output[index].toInt() xor u[index].toInt()).toByte()
                }
            }
            return output.copyOf(32)
        } finally {
            passwordBytes.fill(0)
            u.fill(0)
            output.fill(0)
        }
    }

    @Test
    fun privateVaultDoesNotOverwriteTamperedCiphertextOnUnlockFailure() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        preferences.edit().remove(WRITING_NAMESPACE).commit()
        val workId = UUID.randomUUID().toString()
        val password = "مفتاح-الخزنة-المحلية-آمن"
        var session: NativePrivateVaultSession? = null

        try {
            NativeWritingLibraryStore.saveWork(context, workId, "عنوان مخفي", "محتوى يبقى محفوظا عند فشل التحقق.")
            session = NativePrivateVaultStore.create(context, password.toCharArray())
            NativePrivateVaultStore.moveWorkToVault(context, workId, session!!)

            val stored = JSONObject(requireNotNull(NativeWritingEncryptedStore.read(context, WRITING_NAMESPACE) { JSONObject(it); Unit }))
            val vault = stored.getJSONObject("privateVault")
            val ciphertext = Base64.decode(vault.getString("ciphertext"), Base64.NO_WRAP)
            ciphertext[ciphertext.lastIndex] = (ciphertext.last().toInt() xor 1).toByte()
            vault.put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
            val tamperedSnapshot = stored.toString()
            NativeWritingEncryptedStore.write(context, WRITING_NAMESPACE, tamperedSnapshot) { JSONObject(it); Unit }

            assertThrows(IllegalArgumentException::class.java) {
                NativePrivateVaultStore.unlock(context, password.toCharArray())
            }
            assertEquals(tamperedSnapshot, NativeWritingEncryptedStore.read(context, WRITING_NAMESPACE) { JSONObject(it); Unit })
            assertTrue(NativeWritingLibraryStore.listWorks(context).none { it.id == workId })
        } finally {
            session?.close()
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }

    @Test
    fun standaloneAnouarXStoresAndReturnsVerifiedLocalRecoveryGenerations() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        preferences.edit().remove(WRITING_NAMESPACE).commit()
        val workId = UUID.randomUUID().toString()
        val content = "قصيدة محفوظة في نسخة النجاة المحلية المستقلة."
        val authority = "content://com.anwar.anouarx.recovery"

        try {
            NativeWritingLibraryStore.saveWork(
                context,
                workId,
                "اختبار نسخة AnouarX المستقلة",
                content,
                workType = "poem"
            )
            val snapshot = requireNotNull(
                NativeWritingLibraryStore.createRecoverySnapshot(context)
            )
            val requestId = UUID.randomUUID().toString()
            val backupUri = Uri.parse("$authority/backup/$requestId")
            val payload = snapshot.toByteArray(Charsets.UTF_8)
            try {
                val output = requireNotNull(context.contentResolver.openOutputStream(backupUri, "w"))
                output.use {
                    it.write(payload)
                    it.flush()
                }
            } finally {
                payload.fill(0)
            }

            val committed = requireNotNull(
                context.contentResolver.call(
                    Uri.parse(authority),
                    "backupResult",
                    requestId,
                    null
                )
            )
            val metadata = JSONObject(requireNotNull(committed.getString("metadata")))
            assertTrue(metadata.optBoolean("valid"))
            assertEquals(1, metadata.optInt("workCount"))
            assertEquals("اختبار نسخة AnouarX المستقلة", NativeWritingLibraryStore.loadWork(context, workId).title)

            val listed = requireNotNull(
                context.contentResolver.call(Uri.parse(authority), "list", null, null)
            )
            val catalogue = JSONObject(requireNotNull(listed.getString("catalogue")))
            val items = catalogue.getJSONArray("items")
            val generation = (0 until items.length())
                .map { items.getJSONObject(it) }
                .first { it.optString("id") == metadata.optString("id") }
            assertTrue(generation.optBoolean("valid"))

            val restoredStream = requireNotNull(
                context.contentResolver.openInputStream(
                    Uri.parse("$authority/read/${metadata.getString("id")}")
                )
            )
            val returnedSnapshot = restoredStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            assertEquals(snapshot, returnedSnapshot)

            // Simulate loss of the Memo writing namespace while preserving the
            // separately installed AnouarX application and its generation.
            preferences.edit().remove(WRITING_NAMESPACE).commit()
            val restoredCount = NativeWritingLibraryStore.restoreRecoverySnapshot(context, returnedSnapshot)
            assertEquals(1, restoredCount)
            assertEquals(content, NativeWritingLibraryStore.loadWork(context, workId).text)

            // Repeating recovery is idempotent and never overwrites existing work.
            assertEquals(
                0,
                NativeWritingLibraryStore.restoreRecoverySnapshot(context, returnedSnapshot)
            )
            assertEquals(1, NativeWritingLibraryStore.listWorks(context).size)
        } finally {
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }

    @Test
    fun recoverySnapshotDoesNotRewriteLegacyDraft() {
        val preferences = context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
        preferences.edit().remove(WRITING_NAMESPACE).commit()
        try {
            NativeWritingStore.save(
                context,
                "مسودة قديمة",
                "يجب أن تبقى نسخة المصدر دون أي تعديل أثناء النسخ الاحتياطي."
            )
            val originalEnvelope = requireNotNull(preferences.getString(WRITING_NAMESPACE, null))
            val recoverySnapshot = requireNotNull(
                NativeWritingLibraryStore.createRecoverySnapshot(context)
            )
            assertEquals(
                "Creating a recovery generation must never migrate or rewrite the Memo source.",
                originalEnvelope,
                preferences.getString(WRITING_NAMESPACE, null)
            )
            val works = JSONObject(recoverySnapshot).getJSONArray("works")
            assertEquals(1, works.length())
            assertEquals(
                "يجب أن تبقى نسخة المصدر دون أي تعديل أثناء النسخ الاحتياطي.",
                works.getJSONObject(0).getJSONObject("draft").getString("text")
            )
        } finally {
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }

    companion object {
        private const val STORE_FILE = NativeWritingEncryptedStore.PREFERENCES_FILE
        private const val LEGACY_STORE_FILE = "anwar_encrypted_preferences_v1"
        private const val WRITING_NAMESPACE = "native-writing-draft-v1"
        private const val WRITING_KEY_ALIAS = NativeWritingEncryptedStore.KEY_ALIAS
        private const val TEST_DEVICE_PIN = "2468"
        private val PATTERN_FIXTURE_LOCK = Any()
        @Volatile private var patternFixtureInitialized = false
        private val TEST_PATTERN = listOf(0, 1, 2, 5, 8, 7)
    }
}

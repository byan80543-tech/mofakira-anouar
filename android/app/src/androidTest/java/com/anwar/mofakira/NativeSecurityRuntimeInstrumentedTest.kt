package com.anwar.mofakira

import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.security.keystore.KeyInfo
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
import java.security.KeyStore
import java.util.UUID
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import javax.crypto.SecretKey

@RunWith(AndroidJUnit4::class)
class NativeSecurityRuntimeInstrumentedTest {
    private val context: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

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

    @Before
    fun authenticateDeviceCredentialForProtectedWritingTests() {
        context.getSharedPreferences(STORE_FILE, Context.MODE_PRIVATE)
            .edit().remove(WRITING_NAMESPACE).commit()
        context.getSharedPreferences(LEGACY_STORE_FILE, Context.MODE_PRIVATE)
            .edit().remove(WRITING_NAMESPACE).commit()
        val keyguard = context.getSystemService(Context.KEYGUARD_SERVICE) as android.app.KeyguardManager
        assertTrue(
            "The emulator must have its disposable device credential configured.",
            keyguard.isDeviceSecure
        )
        if (NativeInnerLockSession.isUnlocked()) return

        NativeInnerLockSession.lockWritingSpace()
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val device = androidx.test.uiautomator.UiDevice.getInstance(instrumentation)
        device.wakeUp()
        val intent = Intent(context, NativeInnerLockActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            putExtra(NativeInnerLockActivity.EXTRA_RETURN_TO_EXISTING, true)
        }
        var authenticated = NativeInnerLockSession.isUnlocked()
        repeat(3) { attempt ->
            if (authenticated) return@repeat
            val scenario = ActivityScenario.launch<NativeInnerLockActivity>(intent)
            try {
                // The Android 15 credential prompt is owned by SystemUI. Its
                // accessibility resource package varies across emulator images
                // ("app" vs "com.android.systemui"), so prefer the native PIN
                // editor class and fall back to hardware key events delivered
                // to the focused system credential field. Never draw an app PIN UI.
                device.waitForIdle()
                val credentialField = device.wait(
                    androidx.test.uiautomator.Until.findObject(
                        androidx.test.uiautomator.By.clazz("android.widget.ImeAwareEditText")
                    ),
                    5_000
                ) ?: device.wait(
                    androidx.test.uiautomator.Until.findObject(
                        androidx.test.uiautomator.By.clazz("android.widget.EditText")
                    ),
                    5_000
                )

                if (credentialField != null) {
                    credentialField.click()
                    credentialField.setText("2468")
                } else {
                    // AOSP may hide the credential EditText from accessibility.
                    // Send the emulator-only PIN as real key events to SystemUI's
                    // focused device-credential control.
                    listOf(
                        android.view.KeyEvent.KEYCODE_2,
                        android.view.KeyEvent.KEYCODE_4,
                        android.view.KeyEvent.KEYCODE_6,
                        android.view.KeyEvent.KEYCODE_8
                    ).forEach { keyCode ->
                        device.pressKeyCode(keyCode)
                        SystemClock.sleep(120)
                    }
                }
                device.pressEnter()
                val deadline = SystemClock.elapsedRealtime() + 15_000L
                while (!NativeInnerLockSession.isUnlocked() &&
                    SystemClock.elapsedRealtime() < deadline
                ) {
                    SystemClock.sleep(100)
                }
                authenticated = NativeInnerLockSession.isUnlocked()
            } finally {
                runCatching { scenario.close() }
            }
            if (!authenticated && attempt < 2) {
                NativeInnerLockSession.closeGateWithoutAuthentication()
                SystemClock.sleep(700)
                device.waitForIdle()
            }
        }
        assertTrue(
            "The instrumented run must authenticate using the Android device credential.",
            authenticated || NativeInnerLockSession.isUnlocked()
        )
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
            val verifiedKey = requireNotNull(key)
            assertNull("The AES key must not be exportable as encoded key bytes.", verifiedKey.encoded)
            val keyInfo = javax.crypto.SecretKeyFactory.getInstance("AES", "AndroidKeyStore")
                .getKeySpec(verifiedKey, KeyInfo::class.java) as KeyInfo
            assertTrue(
                "The native writing key must require a fresh Android user-authentication token.",
                keyInfo.isUserAuthenticationRequired
            )
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) {
                assertTrue(
                    "The auth-bound key must accept the Android device credential.",
                    keyInfo.userAuthenticationType and
                        android.security.keystore.KeyProperties.AUTH_DEVICE_CREDENTIAL != 0
                )
                assertEquals(
                    "The authenticated writing key must expire after the configured five-minute window.",
                    300,
                    keyInfo.userAuthenticationValidityDurationSeconds
                )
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
    fun encryptedEnvelopeCannotBeMovedAcrossNamespaces() {
        val preferences = context.getSharedPreferences(LEGACY_STORE_FILE, Context.MODE_PRIVATE)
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
                NativeWritingEncryptedStore.read(context, WRITING_NAMESPACE) { NativeWritingStore.parseSnapshot(it) }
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

            val stored = JSONObject(requireNotNull(
                NativeWritingEncryptedStore.read(context, WRITING_NAMESPACE) {
                    NativeWritingStore.parseSnapshot(it)
                }
            ))
            val vault = stored.getJSONObject("privateVault")
            val ciphertext = Base64.decode(vault.getString("ciphertext"), Base64.NO_WRAP)
            ciphertext[ciphertext.lastIndex] = (ciphertext.last().toInt() xor 1).toByte()
            vault.put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))
            val tamperedSnapshot = stored.toString()
            NativeWritingEncryptedStore.write(context, WRITING_NAMESPACE, tamperedSnapshot) {
                NativeWritingStore.parseSnapshot(it)
            }

            assertThrows(IllegalArgumentException::class.java) {
                NativePrivateVaultStore.unlock(context, password.toCharArray())
            }
            assertEquals(
                tamperedSnapshot,
                NativeWritingEncryptedStore.read(context, WRITING_NAMESPACE) {
                    NativeWritingStore.parseSnapshot(it)
                }
            )
            assertTrue(NativeWritingLibraryStore.listWorks(context).none { it.id == workId })
        } finally {
            session?.close()
            preferences.edit().remove(WRITING_NAMESPACE).commit()
        }
    }

    companion object {
        private const val STORE_FILE = "anwar_native_writing_authenticated_store_v1"
        private const val LEGACY_STORE_FILE = "anwar_encrypted_preferences_v1"
        private const val WRITING_NAMESPACE = "native-writing-draft-v1"
        private const val WRITING_KEY_ALIAS = "anwar_native_writing_authenticated_aes_gcm_v1"
    }
}

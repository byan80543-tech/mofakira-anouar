package com.anwar.mofakira

import android.content.Context
import android.util.Base64
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.nio.ByteBuffer
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

@RunWith(AndroidJUnit4::class)
class NativeTasbihStateCipherInstrumentedTest {
    @Test
    fun legacyV1RemainsReadableAndV2BindsThePreferencesContext() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val legacyPlain = "حالة تسبيح قديمة يجب أن تبقى قابلة للقراءة.".toByteArray(StandardCharsets.UTF_8)
        val currentPlain = "حالة التسبيح الجديدة مرتبطة بملف الإعدادات ومفتاحها.".toByteArray(StandardCharsets.UTF_8)

        try {
            // Ensure the existing dedicated Android Keystore alias exists.
            NativeTasbihStateCipher.encrypt(legacyPlain)
            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            val key = keyStore.getKey(NativeTasbihStateCipher.KEY_ALIAS, null) as SecretKey

            // Construct the pre-V2 envelope exactly as older releases wrote it:
            // one IV-length byte, the IV, then AES-GCM ciphertext and tag without AAD.
            val legacyCipher = Cipher.getInstance("AES/GCM/NoPadding")
            legacyCipher.init(Cipher.ENCRYPT_MODE, key)
            val legacyIv = legacyCipher.iv
            val legacyCiphertext = legacyCipher.doFinal(legacyPlain)
            val legacyEnvelope = ByteBuffer.allocate(1 + legacyIv.size + legacyCiphertext.size)
                .put(legacyIv.size.toByte())
                .put(legacyIv)
                .put(legacyCiphertext)
                .array()
            val legacyEncoded = Base64.encodeToString(legacyEnvelope, Base64.NO_WRAP)
            try {
                val decodedLegacy = NativeTasbihStateCipher.decrypt(legacyEncoded)
                try {
                    assertArrayEquals(legacyPlain, decodedLegacy)
                } finally {
                    decodedLegacy.fill(0)
                }
            } finally {
                legacyIv.fill(0)
                legacyCiphertext.fill(0)
                legacyEnvelope.fill(0)
            }

            val v2Encoded = NativeTasbihStateCipher.encrypt(currentPlain)
            val v2Envelope = Base64.decode(v2Encoded, Base64.NO_WRAP)
            try {
                assertTrue(
                    v2Envelope.copyOfRange(0, 8)
                        .contentEquals("ANWTASB2".toByteArray(StandardCharsets.US_ASCII))
                )

                val decodedV2 = NativeTasbihStateCipher.decrypt(v2Encoded)
                try {
                    assertArrayEquals(currentPlain, decodedV2)
                } finally {
                    decodedV2.fill(0)
                }

                assertTrue(
                    "V2 ciphertext must not decrypt under a different preferences context.",
                    runCatching {
                        NativeTasbihStateCipher.decrypt(
                            v2Encoded,
                            preferencesName = "different_preferences",
                            stateKey = NativeTasbihStateCipher.STATE_KEY
                        )
                    }.isFailure
                )

                // Strip the V2 marker and present its remaining bytes as a legacy
                // envelope. AAD authentication must still reject this downgrade.
                val downgraded = ByteBuffer.allocate(v2Envelope.size - 8 + 1)
                    .put(12.toByte())
                    .put(v2Envelope, 8, v2Envelope.size - 8)
                    .array()
                try {
                    val downgradedEncoded = Base64.encodeToString(downgraded, Base64.NO_WRAP)
                    assertTrue(
                        "The V2 GCM tag must reject removal of its authenticated format marker.",
                        runCatching { NativeTasbihStateCipher.decrypt(downgradedEncoded) }.isFailure
                    )
                } finally {
                    downgraded.fill(0)
                }
            } finally {
                v2Envelope.fill(0)
            }
        } finally {
            legacyPlain.fill(0)
            currentPlain.fill(0)
        }
    }

    @Test
    fun bitFlippedV2CiphertextFailsAuthentication() {
        val plaintext = "حالة محلية لا يجوز قبولها بعد تغيير النص المشفر.".toByteArray(StandardCharsets.UTF_8)
        try {
            val encoded = NativeTasbihStateCipher.encrypt(plaintext)
            val damaged = Base64.decode(encoded, Base64.NO_WRAP)
            try {
                val ciphertextStart = 8 + 1 + 12
                assertTrue(damaged.size > ciphertextStart + 16)
                damaged[ciphertextStart + 2] = (damaged[ciphertextStart + 2].toInt() xor 0x20).toByte()
                val damagedEncoded = Base64.encodeToString(damaged, Base64.NO_WRAP)
                assertTrue(runCatching { NativeTasbihStateCipher.decrypt(damagedEncoded) }.isFailure)
            } finally {
                damaged.fill(0)
            }
        } finally {
            plaintext.fill(0)
        }
    }
}

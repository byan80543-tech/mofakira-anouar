package com.anwar.mofakira

import android.util.Base64
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.bouncycastle.crypto.modes.XChaCha20Poly1305
import org.bouncycastle.crypto.params.AEADParameters
import org.bouncycastle.crypto.params.KeyParameter
import org.bouncycastle.crypto.generators.Argon2BytesGenerator
import org.bouncycastle.crypto.params.Argon2Parameters
import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test
import org.junit.runner.RunWith
import java.nio.charset.StandardCharsets
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

@RunWith(AndroidJUnit4::class)
class NativePortableArchiveCryptoInstrumentedTest {
    @Test
    fun currentArgon2idXChaChaEnvelopeRoundTripsAndAuthenticates() {
        val password = "Anwar-Portable-Archive-2027!".toCharArray()
        val plaintext = """{"format":"anwar-native-notebook-archive","notes":[{"text":"قصيدة خاصة"}]}"""
            .toByteArray(StandardCharsets.UTF_8)
        try {
            val envelope = NativePortableArchiveCrypto.encrypt(
                password,
                plaintext,
                maxPlaintextBytes = 1024 * 1024,
                maxCiphertextBytes = 1024 * 1024
            )

            assertEquals(3, envelope.getInt("version"))
            assertEquals("Argon2id-v1.3", envelope.getString("kdf"))
            assertEquals("XChaCha20-Poly1305", envelope.getString("cipher"))
            assertEquals(65_536, envelope.getInt("memoryKiB"))
            assertEquals(3, envelope.getInt("passes"))
            assertEquals(4, envelope.getInt("parallelism"))
            assertEquals(24, Base64.decode(envelope.getString("nonce"), Base64.NO_WRAP).size)
            assertEquals(
                plaintext.size + 16,
                Base64.decode(envelope.getString("ciphertext"), Base64.NO_WRAP).size
            )

            val opened = NativePortableArchiveCrypto.decrypt(
                password,
                envelope,
                maxPlaintextBytes = 1024 * 1024,
                maxCiphertextBytes = 1024 * 1024
            )
            try {
                assertArrayEquals(plaintext, opened)
            } finally {
                opened.fill(0)
            }

            val corruptedCiphertext = JSONObject(envelope.toString()).apply {
                val encoded = Base64.decode(getString("ciphertext"), Base64.NO_WRAP)
                encoded[0] = (encoded[0].toInt() xor 0x01).toByte()
                put("ciphertext", Base64.encodeToString(encoded, Base64.NO_WRAP))
                encoded.fill(0)
            }
            assertThrows(Exception::class.java) {
                NativePortableArchiveCrypto.decrypt(
                    password,
                    corruptedCiphertext,
                    maxPlaintextBytes = 1024 * 1024,
                    maxCiphertextBytes = 1024 * 1024
                )
            }

            val corruptedNonce = JSONObject(envelope.toString()).apply {
                val encoded = Base64.decode(getString("nonce"), Base64.NO_WRAP)
                encoded[0] = (encoded[0].toInt() xor 0x01).toByte()
                put("nonce", Base64.encodeToString(encoded, Base64.NO_WRAP))
                encoded.fill(0)
            }
            assertThrows(Exception::class.java) {
                NativePortableArchiveCrypto.decrypt(
                    password,
                    corruptedNonce,
                    maxPlaintextBytes = 1024 * 1024,
                    maxCiphertextBytes = 1024 * 1024
                )
            }

            val unsupportedCost = JSONObject(envelope.toString()).put("memoryKiB", 1)
            assertThrows(IllegalArgumentException::class.java) {
                NativePortableArchiveCrypto.validateEnvelope(unsupportedCost, 1024 * 1024)
            }
        } finally {
            password.fill('\u0000')
            plaintext.fill(0)
        }
    }

    @Test
    fun bouncyCastleXChaChaMatchesPublishedIetfReferenceVector() {
        val key = hex("808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9f")
        val nonce = hex("404142434445464748494a4b4c4d4e4f5051525354555657")
        val plaintext = hex(
            "4c616469657320616e642047656e746c656d656e206f662074686520636c617373206f66202739393a20496620" +
                "4920636f756c64206f6666657220796f75206f6e6c79206f6e652074697020666f722074686520667574" +
                "7572652c2073756e73637265656e20776f756c642062652069742e"
        )
        val aad = hex("50515253c0c1c2c3c4c5c6c7")
        val expectedCiphertextAndTag = hex(
            "bd6d179d3e83d43b9576579493c0e939572a1700252bfaccbed2902c21396cbb731c7f1b0b4aa6440bf3a82f4e" +
                "da7e39ae64c6708c54c216cb96b72e1213b4522f8c9ba40db5d945b11b69b982c1bb9e3f3fac2bc36948" +
                "8f76b2383565d3fff921f9664c97637da9768812f615c68b13b52e" +
                "c0875924c1c7987947deafd8780acf49"
        )
        val keyParameter = KeyParameter(key)
        val encryptor = XChaCha20Poly1305()
        var output: ByteArray? = null
        try {
            encryptor.init(true, AEADParameters(keyParameter, 128, nonce, aad))
            val encryptedOutput = ByteArray(encryptor.getOutputSize(plaintext.size))
            output = encryptedOutput
            var written = encryptor.processBytes(plaintext, 0, plaintext.size, encryptedOutput, 0)
            written += encryptor.doFinal(encryptedOutput, written)
            assertEquals(expectedCiphertextAndTag.size, written)
            assertArrayEquals(expectedCiphertextAndTag, encryptedOutput.copyOf(written))

            val decryptKey = KeyParameter(key)
            val decryptor = XChaCha20Poly1305()
            var recovered: ByteArray? = null
            try {
                decryptor.init(false, AEADParameters(decryptKey, 128, nonce, aad))
                val recoveredOutput = ByteArray(decryptor.getOutputSize(expectedCiphertextAndTag.size))
                recovered = recoveredOutput
                var recoveredLength = decryptor.processBytes(
                    expectedCiphertextAndTag,
                    0,
                    expectedCiphertextAndTag.size,
                    recoveredOutput,
                    0
                )
                recoveredLength += decryptor.doFinal(recoveredOutput, recoveredLength)
                assertArrayEquals(plaintext, recoveredOutput.copyOf(recoveredLength))
            } finally {
                decryptKey.key.fill(0)
                recovered?.fill(0)
            }
        } finally {
            keyParameter.key.fill(0)
            key.fill(0)
            nonce.fill(0)
            plaintext.fill(0)
            aad.fill(0)
            expectedCiphertextAndTag.fill(0)
            output?.fill(0)
        }
    }

    @Test
    fun previousArgon2idAesGcmEnvelopeRemainsReadable() {
        val password = "Anwar-Portable-Archive-2027!".toCharArray()
        val plaintext = """{"notes":[{"id":"v2","text":"نسخة مرحلية سابقة"}]}"""
            .toByteArray(StandardCharsets.UTF_8)
        val salt = ByteArray(16) { (it + 1).toByte() }
        val iv = ByteArray(12) { (it + 21).toByte() }
        val saltText = Base64.encodeToString(salt, Base64.NO_WRAP)
        val key = ByteArray(32)
        val builder = Argon2Parameters.Builder(Argon2Parameters.ARGON2_id)
            .withVersion(Argon2Parameters.ARGON2_VERSION_13)
            .withSalt(salt)
            .withIterations(3)
            .withMemoryAsKB(65_536)
            .withParallelism(4)
        val parameters = builder.build()
        try {
            Argon2BytesGenerator().apply { init(parameters) }
                .generateBytes(password.concatToString().toByteArray(StandardCharsets.UTF_8), key)

            val aad = listOf(
                "anwar-vault", 2, "Argon2id-v1.3", "AES-256-GCM", 65_536, 3, 4, saltText
            ).joinToString("|").toByteArray(StandardCharsets.UTF_8)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.ENCRYPT_MODE,
                SecretKeySpec(key, "AES"),
                GCMParameterSpec(128, iv)
            )
            cipher.updateAAD(aad)
            val ciphertext = cipher.doFinal(plaintext)
            val envelope = JSONObject()
                .put("format", "anwar-vault")
                .put("version", 2)
                .put("kdf", "Argon2id-v1.3")
                .put("cipher", "AES-256-GCM")
                .put("memoryKiB", 65_536)
                .put("passes", 3)
                .put("parallelism", 4)
                .put("salt", saltText)
                .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
                .put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP))

            val opened = NativePortableArchiveCrypto.decrypt(
                password,
                envelope,
                maxPlaintextBytes = 1024 * 1024,
                maxCiphertextBytes = 1024 * 1024
            )
            try {
                assertArrayEquals(plaintext, opened)
            } finally {
                opened.fill(0)
                ciphertext.fill(0)
                aad.fill(0)
            }
        } finally {
            password.fill('\u0000')
            plaintext.fill(0)
            salt.fill(0)
            iv.fill(0)
            key.fill(0)
            parameters.clear()
            builder.clear()
        }
    }

    @Test
    fun rescueTransferCompatibilityWriterKeepsTheExistingV1WireFormat() {
        val password = "Anwar-Rescue-Compatibility-2027!".toCharArray()
        val plaintext = """{"format":"anouarx-document-content","text":"نص إنقاذ"}"""
            .toByteArray(StandardCharsets.UTF_8)
        try {
            val envelope = NativePortableArchiveCrypto.encryptLegacyCompatibility(
                password,
                plaintext,
                maxPlaintextBytes = 1024 * 1024,
                maxCiphertextBytes = 1024 * 1024
            )
            assertEquals(1, envelope.getInt("version"))
            assertEquals("PBKDF2-HMAC-SHA-256", envelope.getString("kdf"))
            assertEquals(600_000, envelope.getInt("iterations"))
            assertEquals("AES-256-GCM", envelope.getString("cipher"))

            val opened = NativePortableArchiveCrypto.decrypt(
                password,
                envelope,
                maxPlaintextBytes = 1024 * 1024,
                maxCiphertextBytes = 1024 * 1024
            )
            try {
                assertArrayEquals(plaintext, opened)
            } finally {
                opened.fill(0)
            }
        } finally {
            password.fill('\u0000')
            plaintext.fill(0)
        }
    }

    @Test
    fun legacyPbkdf2EnvelopeRemainsReadableWithoutRewritingIt() {
        val password = "Anwar-Legacy-Backup-2026!".toCharArray()
        val envelope = JSONObject(
            """{
                "format":"anwar-vault",
                "version":1,
                "kdf":"PBKDF2-HMAC-SHA-256",
                "iterations":600000,
                "cipher":"AES-256-GCM",
                "salt":"AQIDBAUGBwgJCgsMDQ4PEA==",
                "iv":"FBUWFxgZGhscHR4f",
                "ciphertext":"LLMKFIDsz/UnnXe2Zn6D8Qik7wBWOXzcihqEKk6iKqPknH54KmtMwxZhkCl7DiMjkSN/4T9RXziDKGcIN4LdCX9OHUwA2rsA"
            }"""
        )
        val expectedPlaintext = """{"notes":[{"id":"legacy","text":"نسخة قديمة"}]}"""
            .toByteArray(StandardCharsets.UTF_8)

        assertEquals(1, envelope.getInt("version"))
        assertEquals("PBKDF2-HMAC-SHA-256", envelope.getString("kdf"))

        val opened = NativePortableArchiveCrypto.decrypt(
            password,
            envelope,
            maxPlaintextBytes = 1024 * 1024,
            maxCiphertextBytes = 1024 * 1024
        )
        try {
            assertArrayEquals(expectedPlaintext, opened)
        } finally {
            opened.fill(0)
            password.fill('\u0000')
            expectedPlaintext.fill(0)
        }
    }

    @Test
    fun wrongPassphraseCannotDecryptV3Envelope() {
        val correctPassword = "Anwar-Portable-Archive-2027!".toCharArray()
        val wrongPassword = "Anwar-Portable-Archive-2028!".toCharArray()
        val plaintext = "A wrong passphrase must never reveal the archive contents."
            .toByteArray(StandardCharsets.UTF_8)
        try {
            val envelope = NativePortableArchiveCrypto.encrypt(
                correctPassword,
                plaintext,
                maxPlaintextBytes = 1024 * 1024,
                maxCiphertextBytes = 1024 * 1024
            )

            assertThrows(Exception::class.java) {
                NativePortableArchiveCrypto.decrypt(
                    wrongPassword,
                    envelope,
                    maxPlaintextBytes = 1024 * 1024,
                    maxCiphertextBytes = 1024 * 1024
                )
            }
        } finally {
            correctPassword.fill('\\u0000')
            wrongPassword.fill('\\u0000')
            plaintext.fill(0)
        }
    }

    @Test
    fun bouncyCastleArgon2idMatchesRfc9106ReferenceVector() {
        val password = ByteArray(32) { 0x01 }
        val salt = ByteArray(16) { 0x02 }
        val secret = ByteArray(8) { 0x03 }
        val additional = ByteArray(12) { 0x04 }
        val builder = Argon2Parameters.Builder(Argon2Parameters.ARGON2_id)
            .withVersion(Argon2Parameters.ARGON2_VERSION_13)
            .withSalt(salt)
            .withSecret(secret)
            .withAdditional(additional)
            .withIterations(3)
            .withMemoryAsKB(32)
            .withParallelism(4)
        val parameters = builder.build()
        val output = ByteArray(32)
        try {
            Argon2BytesGenerator().apply { init(parameters) }.generateBytes(password, output)
            val expected = hex("0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659")
            assertArrayEquals(expected, output)
        } finally {
            password.fill(0)
            salt.fill(0)
            secret.fill(0)
            additional.fill(0)
            output.fill(0)
            parameters.clear()
            builder.clear()
        }
    }


    private fun hex(value: String): ByteArray =
        value.chunked(2).map { it.toInt(16).toByte() }.toByteArray()
}

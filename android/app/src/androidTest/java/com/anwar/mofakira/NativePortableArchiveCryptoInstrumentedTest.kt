package com.anwar.mofakira

import androidx.test.ext.junit.runners.AndroidJUnit4
import org.bouncycastle.crypto.generators.Argon2BytesGenerator
import org.bouncycastle.crypto.params.Argon2Parameters
import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test
import org.junit.runner.RunWith
import java.nio.charset.StandardCharsets

@RunWith(AndroidJUnit4::class)
class NativePortableArchiveCryptoInstrumentedTest {
    @Test
    fun currentArgon2idEnvelopeRoundTripsAndAuthenticates() {
        val password = "Anwar-Portable-Archive-2027!".toCharArray()
        val plaintext = """{"format":"anwar-native-notebook-archive","notes":[{"text":"قصيدة خاصة"}]}"""
            .toByteArray(StandardCharsets.UTF_8)

        val envelope = NativePortableArchiveCrypto.encrypt(
            password,
            plaintext,
            maxPlaintextBytes = 1024 * 1024,
            maxCiphertextBytes = 1024 * 1024
        )

        assertEquals(2, envelope.getInt("version"))
        assertEquals("Argon2id-v1.3", envelope.getString("kdf"))
        assertEquals(65_536, envelope.getInt("memoryKiB"))
        assertEquals(3, envelope.getInt("passes"))
        assertEquals(4, envelope.getInt("parallelism"))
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

        val corrupted = JSONObject(envelope.toString()).apply {
            val encoded = getString("ciphertext")
            put("ciphertext", (if (encoded[0] == 'A') "B" else "A") + encoded.substring(1))
        }
        assertThrows(Exception::class.java) {
            NativePortableArchiveCrypto.decrypt(
                password,
                corrupted,
                maxPlaintextBytes = 1024 * 1024,
                maxCiphertextBytes = 1024 * 1024
            )
        }

        val unsupportedCost = JSONObject(envelope.toString()).put("memoryKiB", 1)
        assertThrows(IllegalArgumentException::class.java) {
            NativePortableArchiveCrypto.validateEnvelope(unsupportedCost, 1024 * 1024)
        }
        password.fill('\u0000')
        plaintext.fill(0)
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

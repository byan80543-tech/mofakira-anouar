package com.anwar.mofakira

import java.io.ByteArrayOutputStream
import java.io.InputStream
import javax.crypto.Cipher

/**
 * Authenticated streaming decryption for AES-GCM files.
 *
 * Cipher.update() output is held privately until doFinal() verifies the GCM
 * tag. If authentication fails, the temporary plaintext buffer is wiped and
 * the caller receives the original exception instead of partial plaintext.
 *
 * The caller owns and closes [input]. The returned byte array is produced only
 * after successful authentication and must be cleared by its caller.
 */
internal object AuthenticatedAesGcmInput {
    fun decrypt(input: InputStream, cipher: Cipher): ByteArray {
        val output = WipingByteArrayOutputStream()
        val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
        try {
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                if (count == 0) continue

                val chunk = cipher.update(buffer, 0, count)
                if (chunk != null) {
                    try {
                        output.write(chunk)
                    } finally {
                        chunk.fill(0)
                    }
                }
            }

            // AES-GCM authenticates only when doFinal() completes. Nothing is
            // returned to the repository until this operation succeeds.
            val finalChunk = cipher.doFinal()
            try {
                output.write(finalChunk)
            } finally {
                finalChunk.fill(0)
            }

            return output.toByteArray()
        } finally {
            buffer.fill(0)
            output.erase()
        }
    }

    private class WipingByteArrayOutputStream : ByteArrayOutputStream() {
        fun erase() {
            buf.fill(0)
            reset()
        }
    }
}

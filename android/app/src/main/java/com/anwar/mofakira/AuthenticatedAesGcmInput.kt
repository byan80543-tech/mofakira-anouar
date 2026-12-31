package com.anwar.mofakira

import java.io.InputStream
import java.io.OutputStream
import javax.crypto.Cipher

/**
 * Authenticated streaming decryption for AES-GCM files.
 *
 * Cipher.update() output is held privately until doFinal() verifies the GCM
 * tag. If authentication fails, every temporary plaintext buffer is wiped and
 * the caller receives the original exception instead of partial plaintext.
 *
 * The caller owns and closes [input]. The returned byte array is produced only
 * after successful authentication and must be cleared by its caller.
 */
internal object AuthenticatedAesGcmInput {
    fun decrypt(input: InputStream, cipher: Cipher): ByteArray {
        val output = WipingBuffer()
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

    /**
     * A growable plaintext buffer that wipes its old allocation immediately
     * after copying into a larger one. ByteArrayOutputStream cannot provide
     * that guarantee when it reallocates its internal array.
     */
    private class WipingBuffer : OutputStream() {
        private var buffer = ByteArray(32)
        private var count = 0

        override fun write(value: Int) {
            if (count == Int.MAX_VALUE) throw OutOfMemoryError("Plaintext buffer is too large")
            ensureCapacity(count + 1)
            buffer[count] = value.toByte()
            count += 1
        }

        override fun write(source: ByteArray, offset: Int, length: Int) {
            if (offset < 0 || length < 0 || offset > source.size - length) {
                throw IndexOutOfBoundsException("Invalid plaintext buffer range")
            }
            if (length == 0) return
            if (length > Int.MAX_VALUE - count) {
                throw OutOfMemoryError("Plaintext buffer is too large")
            }

            ensureCapacity(count + length)
            System.arraycopy(source, offset, buffer, count, length)
            count += length
        }

        fun toByteArray(): ByteArray = buffer.copyOf(count)

        fun erase() {
            buffer.fill(0)
            buffer = ByteArray(0)
            count = 0
        }

        private fun ensureCapacity(required: Int) {
            if (required <= buffer.size) return

            val doubled = buffer.size.toLong() * 2L
            val newCapacity = maxOf(required.toLong(), maxOf(32L, doubled))
            if (newCapacity > Int.MAX_VALUE.toLong()) {
                throw OutOfMemoryError("Plaintext buffer is too large")
            }

            val expanded = buffer.copyOf(newCapacity.toInt())
            buffer.fill(0)
            buffer = expanded
        }
    }
}

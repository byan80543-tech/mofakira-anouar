package com.anouar.r8witness

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.nio.charset.StandardCharsets
import java.util.UUID
import java.util.concurrent.atomic.AtomicLong

/**
 * Captures requests at the app's reflection / serialization / JNI choke points.
 *
 * The log contains identifiers and JVM descriptors only; never pass payload values,
 * secrets, or user-authored content to this API.
 */
object RuntimeWitness {
    private const val DIRECTORY = "r8-witness"
    private const val FILE_NAME = "witness.jsonl"
    private val lock = Any()
    private val sequence = AtomicLong(0)
    private val sessionId = UUID.randomUUID().toString().replace("-", "").take(12)

    fun record(
        context: Context,
        mechanism: String,
        target: String,
        descriptor: String,
        scenario: String,
        member: String? = null
    ): String {
        require(mechanism.isNotBlank()) { "mechanism must not be blank" }
        require(target.isNotBlank()) { "target must not be blank" }
        require(descriptor.isNotBlank()) { "descriptor must not be blank" }
        require(scenario.isNotBlank()) { "scenario must not be blank" }

        val json = JSONObject()
            .put("id", "$sessionId-${sequence.incrementAndGet()}")
            .put("mechanism", mechanism)
            .put("target", target)
            .put("descriptor", descriptor)
            .put("scenario", scenario)
            .put("status", "OBSERVED")
        if (!member.isNullOrBlank()) json.put("member", member)

        val output = logFile(context)
        synchronized(lock) {
            output.parentFile?.mkdirs()
            FileOutputStream(output, true).use { stream ->
                stream.write((json.toString() + "\n").toByteArray(StandardCharsets.UTF_8))
                stream.fd.sync()
            }
        }
        return output.absolutePath
    }

    fun logFile(context: Context): File =
        File(File(context.noBackupFilesDir, DIRECTORY), FILE_NAME)

    internal fun clearForTest(context: Context) {
        synchronized(lock) {
            logFile(context).delete()
            sequence.set(0)
        }
    }

    internal fun readLinesForTest(context: Context): List<String> {
        val file = logFile(context)
        if (!file.isFile) return emptyList()
        return file.readLines(StandardCharsets.UTF_8).filter { it.isNotBlank() }
    }
}

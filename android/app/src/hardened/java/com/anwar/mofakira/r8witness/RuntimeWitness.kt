package com.anwar.mofakira.r8witness

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.nio.charset.StandardCharsets
import java.util.UUID
import java.util.concurrent.atomic.AtomicLong

/**
 * Hardened-variant-only runtime recorder.
 *
 * The witness accepts technical identifiers only. It never accepts payloads,
 * document text, titles, secrets, timestamps, or arbitrary user strings.
 */
object RuntimeWitness {
    private const val DIRECTORY = "r8-witness"
    private const val FILE_NAME = "witness.jsonl"
    private const val MAX_LOG_BYTES = 1_048_576L
    private const val MAX_LINE_BYTES = 8_192

    private val lock = Any()
    private val sequence = AtomicLong(0)
    private val sessionId = UUID.randomUUID().toString().replace("-", "").take(12)

    private const val ACCEPTED_SCENARIO = "golden-r8-hardened"
    private val allowedRequests = setOf(
        "reflection|com.anwar.mofakira.r8witness.ReflectiveOnlyFixture|()V|run",
        "serialization|org.json.JSONObject|(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;|put",
        "jni|com.anwar.mofakira.NativeCoreBridge|()I|nativeAbiVersion",
        "jni|com.anwar.mofakira.NativeCoreBridge|()I|nativeSelfTest"
    )

    fun record(
        context: Context,
        mechanism: String,
        target: String,
        descriptor: String,
        scenario: String,
        member: String
    ) {
        require(scenario == ACCEPTED_SCENARIO) { "Unapproved witness scenario" }
        require("$mechanism|$target|$descriptor|$member" in allowedRequests) {
            "Witness request is not part of the fixed Golden acceptance corpus"
        }

        val json = JSONObject()
            .put("id", "$sessionId-${sequence.incrementAndGet()}")
            .put("mechanism", mechanism)
            .put("target", target)
            .put("descriptor", descriptor)
            .put("scenario", scenario)
            .put("status", "OBSERVED")
            .put("member", member)

        val line = (json.toString() + "\n").toByteArray(StandardCharsets.UTF_8)
        require(line.size <= MAX_LINE_BYTES) { "Witness record exceeds its size limit" }

        val output = logFile(context)
        try {
            synchronized(lock) {
                val parent = output.parentFile ?: throw IOException("Witness directory is unavailable")
                if (!parent.exists() && !parent.mkdirs()) {
                    throw IOException("Could not create the private witness directory")
                }
                if (output.exists() && output.length() + line.size > MAX_LOG_BYTES) {
                    throw IOException("Witness log reached its fixed safety limit; existing evidence was not replaced")
                }
                FileOutputStream(output, true).use { stream ->
                    stream.write(line)
                    stream.fd.sync()
                }
            }
        } finally {
            // The serialized record contains only technical identifiers; still wipe
            // the temporary byte buffer on both successful and failed writes.
            line.fill(0)
        }
    }

    fun logFile(context: Context): File =
        File(File(context.applicationContext.noBackupFilesDir, DIRECTORY), FILE_NAME)

    fun readLines(context: Context): List<String> = synchronized(lock) {
        val file = logFile(context)
        if (!file.isFile) return@synchronized emptyList()
        if (file.length() > MAX_LOG_BYTES) {
            throw IOException("Witness log exceeds its fixed safety limit")
        }
        val lines = file.readLines(StandardCharsets.UTF_8)
        if (lines.any { it.toByteArray(StandardCharsets.UTF_8).size > MAX_LINE_BYTES }) {
            throw IOException("Witness log contains a line beyond its fixed safety limit")
        }
        lines.filter { it.isNotBlank() }
    }

    internal fun clearForTest(context: Context) {
        synchronized(lock) {
            val file = logFile(context)
            if (file.exists() && !file.delete()) {
                throw IOException("Could not clear the previous private witness log")
            }
            if (file.exists()) {
                throw IOException("Previous private witness log remains after deletion")
            }
            sequence.set(0)
        }
    }
}

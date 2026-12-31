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

    private val allowedMechanisms = setOf("reflection", "serialization", "jni")
    private val classNamePattern =
        Regex("^[A-Za-z_$][A-Za-z0-9_$]*(\\.[A-Za-z_$][A-Za-z0-9_$]*)*$")
    private val memberPattern = Regex("^[A-Za-z_$<>][A-Za-z0-9_$<>]{0,127}$")
    private val descriptorPattern = Regex("^[()A-Za-z0-9_/$;\\[\\]]{1,512}$")
    private val scenarioPattern = Regex("^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$")

    fun record(
        context: Context,
        mechanism: String,
        target: String,
        descriptor: String,
        scenario: String,
        member: String
    ): String {
        require(mechanism in allowedMechanisms) { "Unsupported witness mechanism" }
        require(classNamePattern.matches(target)) { "Invalid witness class name" }
        require(descriptorPattern.matches(descriptor)) { "Invalid JVM descriptor" }
        require(memberPattern.matches(member)) { "Invalid witness member name" }
        require(scenarioPattern.matches(scenario)) { "Scenario must be a bounded technical token" }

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
        line.fill(0)
        return output.absolutePath
    }

    fun logFile(context: Context): File =
        File(File(context.applicationContext.noBackupFilesDir, DIRECTORY), FILE_NAME)

    fun readLines(context: Context): List<String> {
        val file = logFile(context)
        if (!file.isFile) return emptyList()
        if (file.length() > MAX_LOG_BYTES) {
            throw IOException("Witness log exceeds its fixed safety limit")
        }
        return file.readLines(StandardCharsets.UTF_8).filter { it.isNotBlank() }
    }

    internal fun clearForTest(context: Context) {
        synchronized(lock) {
            logFile(context).delete()
            sequence.set(0)
        }
    }
}

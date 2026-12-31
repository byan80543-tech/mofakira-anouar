package com.anwar.mofakira.r8witness

import android.content.Context
import androidx.annotation.Keep
import com.anwar.mofakira.NativeCoreBridge
import com.anwar.mofakira.NativeNotebookCodec
import com.anwar.mofakira.NativeNotebookNote
import com.anwar.mofakira.NoteId
import org.json.JSONArray
import org.json.JSONObject

/**
 * Stable test-only API for the separately minified Golden hardened variant.
 * It exercises real notebook serialization and the app's packaged Rust JNI bridge.
 */
@Keep
object NativeR8WitnessProbe {
    @JvmStatic
    fun execute(context: Context, scenario: String): String {
        require(scenario.matches(Regex("^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$"))) {
            "scenario must be a bounded technical token"
        }

        RuntimeWitness.clearForTest(context)

        // The target name is read from a resource. There is deliberately no
        // class literal or direct reference to ReflectiveOnlyFixture here.
        val reflectiveTarget = context.getString(
            com.anwar.mofakira.R.string.r8_witness_reflective_target
        )
        RuntimeWitness.record(
            context = context,
            mechanism = "reflection",
            target = reflectiveTarget,
            descriptor = "()V",
            scenario = scenario,
            member = "run"
        )
        val reflectionOutcome = try {
            Class.forName(reflectiveTarget)
                .getDeclaredMethod("run")
                .invoke(null)
            "FOUND"
        } catch (_: ClassNotFoundException) {
            "CLASS_NOT_FOUND"
        }

        // Exercise the actual Golden notebook JSON codec, not a lab fixture.
        val note = NativeNotebookNote(
            id = NoteId.generate(),
            title = "R8 hardened smoke",
            type = "text",
            text = "local-codec-sample",
            pinned = false,
            updatedAt = 1_700_000_000_000L,
            font = "serif",
            sizeSp = 20,
            textColor = 0xff222222.toInt(),
            paper = "plain"
        )
        val codec = NativeNotebookCodec(htmlToPlainText = { value -> value })
        val encoded = codec.encodeNotes(listOf(note))
        val decoded = codec.decodeNotes(encoded)
        val serializationRoundTrip = decoded.single().text == note.text
        check(serializationRoundTrip) { "Golden notebook codec round-trip failed" }
        RuntimeWitness.record(
            context = context,
            mechanism = "serialization",
            target = "org.json.JSONObject",
            descriptor = "(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;",
            scenario = scenario,
            member = "put"
        )

        // Exercise the exact JNI bridge already packaged by the Golden hardened build.
        val bridge = NativeCoreBridge.loadIfAvailable()
            ?: error("Golden hardened APK did not load its Rust JNI library")
        RuntimeWitness.record(
            context = context,
            mechanism = "jni",
            target = "com.anwar.mofakira.NativeCoreBridge",
            descriptor = "()I",
            scenario = scenario,
            member = "nativeAbiVersion"
        )
        val abiVersion = bridge.nativeAbiVersion()
        RuntimeWitness.record(
            context = context,
            mechanism = "jni",
            target = "com.anwar.mofakira.NativeCoreBridge",
            descriptor = "()I",
            scenario = scenario,
            member = "nativeSelfTest"
        )
        val nativeSelfTest = bridge.nativeSelfTest()

        val lines = RuntimeWitness.readLines(context).filter { line ->
            JSONObject(line).optString("scenario") == scenario
        }
        require(lines.size == 4) {
            "Expected four Golden runtime observations for '$scenario', found ${lines.size}"
        }

        // The catalog is generated from the Golden hardened variant's own
        // compiled .class files immediately before R8 runs.
        val reduction = WitnessPipeline.inspect(context, scenario)
        val proposal = reduction.reduction.proposedRules.singleOrNull()
            ?: error("Expected one exact proposal for the resource-only reflection target")

        val recordsJson = JSONArray()
        lines.forEach { recordsJson.put(JSONObject(it)) }
        val classificationsJson = JSONArray()
        reduction.reduction.records.forEach { record ->
            classificationsJson.put(
                JSONObject()
                    .put("id", record.id)
                    .put("mechanism", record.mechanism)
                    .put("target", record.target)
                    .put("member", record.member.orEmpty())
                    .put("status", record.status)
                    .put("reason", record.reason.orEmpty())
            )
        }

        encoded.fill(0)
        return JSONObject()
            .put("reflectionOutcome", reflectionOutcome)
            .put("serializationRoundTrip", serializationRoundTrip)
            .put("jniAbiVersion", abiVersion)
            .put("jniSelfTest", nativeSelfTest)
            .put("records", recordsJson)
            .put("classifications", classificationsJson)
            .put("uncoveredCount", reduction.reduction.uncoveredCount)
            .put("proposal", proposal)
            .put("reviewGateBlocked", !reduction.gate.passed)
            .put("gateBlockers", JSONArray(reduction.gate.blockers))
            .toString()
    }
    /**
     * Test-only privacy probe. The AndroidTest APK calls this stable @Keep API
     * rather than linking directly to internal R8-renamable witness classes.
     */
    @JvmStatic
    fun rejectsUnapprovedInputs(context: Context): Boolean {
        RuntimeWitness.clearForTest(context)

        val arbitraryTargetRejected = runCatching {
            RuntimeWitness.record(
                context = context,
                mechanism = "reflection",
                target = "com.example.UserSuppliedTitle",
                descriptor = "()V",
                scenario = "golden-r8-hardened",
                member = "run"
            )
        }.isFailure

        val freeFormScenarioRejected = runCatching {
            RuntimeWitness.record(
                context = context,
                mechanism = "reflection",
                target = "com.anwar.mofakira.r8witness.ReflectiveOnlyFixture",
                descriptor = "()V",
                scenario = "user-supplied-title",
                member = "run"
            )
        }.isFailure

        return arbitraryTargetRejected &&
            freeFormScenarioRejected &&
            RuntimeWitness.readLines(context).isEmpty()
    }

}

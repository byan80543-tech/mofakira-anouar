package com.anouar.r8witness

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RuntimeWitnessInstrumentedTest {
    @Test
    fun capturesRealRequestsAcrossReflectionSerializationAndJni() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        RuntimeWitness.clearForTest(context)

        // R8 deliberately removed this class because its only entrypoint is a
        // resource string. The runtime observer must still record the attempted request.
        assertEquals("CLASS_NOT_FOUND", ReflectionGateway.attempt(context, "r8-release-seed"))

        val json = SerializationGateway.encode(
            context,
            WitnessPayload("instrumentation-sample"),
            "r8-release-seed"
        )
        assertTrue(json.contains("instrumentation-sample"))

        assertEquals(
            "jni-ok",
            JniGateway.echo(context, "jni-ok", "r8-release-seed")
        )

        val lines = RuntimeWitness.readLinesForTest(context)
        assertEquals(3, lines.size)
        val records = lines.map(::JSONObject)
        assertEquals(
            setOf("reflection", "serialization", "jni"),
            records.map { it.getString("mechanism") }.toSet()
        )
        records.forEach { record ->
            assertTrue(record.getString("id").isNotBlank())
            assertTrue(record.getString("target").isNotBlank())
            assertTrue(record.getString("descriptor").isNotBlank())
            assertTrue(record.getString("member").isNotBlank())
            assertEquals("r8-release-seed", record.getString("scenario"))
            assertEquals("OBSERVED", record.getString("status"))
            assertEquals(
                setOf("id", "mechanism", "target", "descriptor", "scenario", "status", "member"),
                record.keys().asSequence().toSet()
            )
        }

        // Feed the actual on-device JSONL into the Reducer. Serialization and JNI
        // have direct bytecode call sites; the resource-named reflection has none.
        val serializationKey = SymbolKey(
            "org.json.JSONObject",
            "put",
            "(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;"
        )
        val jniKey = SymbolKey(
            "com.anouar.r8witness.NativeBridge",
            "echo",
            "(Ljava/lang/String;)Ljava/lang/String;"
        )
        val directEvidence = setOf(serializationKey, jniKey)
        val firstPass = WitnessReducer.reduce(
            lines.joinToString("\n"),
            CoverageCatalog(directBytecodeReferences = directEvidence)
        )

        assertEquals(1, firstPass.uncoveredCount)
        val uncovered = firstPass.records.single { it.mechanism == "reflection" }
        assertEquals("UNCOVERED", uncovered.status)
        val proposal = firstPass.proposedRules.single()
        assertEquals(
            "-keep,allowoptimization class com.anouar.r8witness.fixture.ReflectiveFixture { java.lang.String echo(java.lang.String); }",
            proposal
        )

        // A missing human approval blocks the candidate; a specific named review,
        // followed by a new reduction using that approved rule, clears the gate.
        assertFalse(ReviewGate.evaluate(firstPass, listOf(proposal), emptyList()).passed)
        val approvedReview = RuleReview(
            rule = proposal,
            approved = true,
            reviewer = "runtime-witness-test-reviewer",
            justification = "The class name is loaded from a resource string and R8 removed it; this exact rule retains only the reflected class and echo signature without renaming the externally addressed class."
        )
        val approvedPass = WitnessReducer.reduce(
            lines.joinToString("\n"),
            CoverageCatalog(
                approvedRules = setOf(SymbolKey.from(uncovered)),
                directBytecodeReferences = directEvidence
            )
        )
        assertEquals(0, approvedPass.uncoveredCount)
        assertTrue(
            ReviewGate.evaluate(approvedPass, listOf(proposal), listOf(approvedReview)).passed
        )
    }
}

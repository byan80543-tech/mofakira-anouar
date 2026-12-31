package com.anwar.mofakira.r8witness

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class WitnessReducerTest {
    @Test
    fun approvedEvidenceAndVerifiedBytecodeBoundaryProofCoverAnObservedRequest() {
        val records = listOf(
            observed("one", "com.example.RuleTarget", "run", "()V"),
            observed("two", "com.example.AnnotationTarget", "run", "()V"),
            observed("three", "com.example.LibraryTarget", "run", "()V"),
            observed("four", "com.example.DirectTarget", "run", "()V")
        )
        val catalog = CoverageCatalog(
            approvedRules = setOf(key(records[0])),
            approvedKeepAnnotations = setOf(key(records[1])),
            libraryBaseline = setOf(key(records[2])),
            verifiedOutsideR8Surface = setOf(key(records[3]))
        )

        val result = WitnessReducer.reduce(WitnessJsonlCodec.encode(records), catalog)

        assertEquals(listOf("COVERED", "COVERED", "COVERED", "COVERED"), result.records.map { it.status })
        assertEquals(0, result.uncoveredCount)
        assertTrue(result.proposedRules.isEmpty())
    }

    @Test
    fun missingCoverageBecomesUncoveredAndOnlySuggestsAnExactKeepClassMembersRule() {
        val record = observed(
            id = "dynamic-001",
            target = "com.example.DynamicTarget",
            member = "echo",
            descriptor = "(Ljava/lang/String;)Ljava/lang/String;"
        )

        val result = WitnessReducer.reduce(WitnessJsonlCodec.encode(listOf(record)), CoverageCatalog())

        assertEquals("UNCOVERED", result.records.single().status)
        assertEquals(1, result.uncoveredCount)
        assertEquals(
            listOf("-keep,allowoptimization class com.example.DynamicTarget { java.lang.String echo(java.lang.String); }"),
            result.proposedRules
        )
        assertEquals("OBSERVED", record.status)
    }

    @Test
    fun directBytecodeCallSiteAloneDoesNotProveR8Preservation() {
        val record = observed(
            id = "direct-call-001",
            target = "com.example.DirectTarget",
            member = "run",
            descriptor = "()V"
        )
        val catalog = CoverageCatalog(
            directBytecodeReferences = setOf(key(record))
        )

        val result = WitnessReducer.reduce(WitnessJsonlCodec.encode(listOf(record)), catalog)

        assertEquals("UNCOVERED", result.records.single().status)
        assertEquals(1, result.uncoveredCount)
        assertTrue(result.records.single().reason!!.contains("outside the relevant R8 transformation surface"))
    }

    @Test
    fun malformedOrExtendedJsonlFailsClosed() {
        val unknownField = """{"id":"x","mechanism":"reflection","target":"a.B","descriptor":"()V","scenario":"s","status":"OBSERVED","extra":"no"}"""
        assertThrows(IllegalArgumentException::class.java) {
            WitnessJsonlCodec.parse(unknownField)
        }
        assertThrows(IllegalArgumentException::class.java) {
            WitnessJsonlCodec.parse("""{"id":"x","mechanism":"reflection","target":"a.B","descriptor":"()V","scenario":"s","status":"COVERED"}""")
        }
        assertThrows(IllegalArgumentException::class.java) {
            WitnessJsonlCodec.parse("""{"id":"x","mechanism":7,"target":"a.B","descriptor":"()V","scenario":"s","status":"OBSERVED"}""")
        }
    }

    @Test
    fun nonMethodDescriptorsNeverGenerateRuleText() {
        val record = observed(
            id = "field-001",
            target = "com.example.FieldTarget",
            member = "payload",
            descriptor = "Ljava/lang/String;"
        )
        val result = WitnessReducer.reduce(WitnessJsonlCodec.encode(listOf(record)), CoverageCatalog())
        assertEquals("UNCOVERED", result.records.single().status)
        assertTrue(result.proposedRules.isEmpty())
    }

    private fun observed(
        id: String,
        target: String,
        member: String,
        descriptor: String
    ) = WitnessRecord(
        id = id,
        mechanism = "reflection",
        target = target,
        descriptor = descriptor,
        scenario = "reducer-test",
        status = "OBSERVED",
        member = member
    )

    private fun key(record: WitnessRecord) = SymbolKey.from(record)
}

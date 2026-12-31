package com.anwar.mofakira.r8witness

import org.json.JSONObject

data class WitnessRecord(
    val id: String,
    val mechanism: String,
    val target: String,
    val descriptor: String,
    val scenario: String,
    val status: String,
    val member: String? = null,
    val reason: String? = null,
    val contract: String? = null,
    val source: String? = null
)

data class SymbolKey(
    val target: String,
    val member: String,
    val descriptor: String
) {
    companion object {
        fun from(record: WitnessRecord) =
            SymbolKey(record.target, record.member.orEmpty(), record.descriptor)
    }
}

/**
 * Coverage inputs are independently approved evidence. Runtime observations alone
 * can never mark themselves covered.
 */
data class CoverageCatalog(
    val approvedRules: Set<SymbolKey> = emptySet(),
    val approvedKeepAnnotations: Set<SymbolKey> = emptySet(),
    val libraryBaseline: Set<SymbolKey> = emptySet(),
    // Raw call-sites are observations only; they do not prove R8 preservation.
    val directBytecodeReferences: Set<SymbolKey> = emptySet(),
    // Populated only by analysis proving the target is outside the relevant R8 transformation surface.
    val verifiedOutsideR8Surface: Set<SymbolKey> = emptySet()
)

data class ReductionResult(
    val records: List<WitnessRecord>,
    val proposedRules: List<String>
) {
    val uncoveredCount: Int get() = records.count { it.status == "UNCOVERED" }
}

object WitnessJsonlCodec {
    private val required = setOf(
        "id", "mechanism", "target", "descriptor", "scenario", "status"
    )
    private val optional = setOf("member", "reason", "contract", "source")
    private val allowed = required + optional
    private val statuses = setOf("OBSERVED", "COVERED", "UNCOVERED")

    fun parse(content: String): List<WitnessRecord> {
        val seenIds = HashSet<String>()
        return content.lineSequence()
            .filter { it.isNotBlank() }
            .mapIndexed { index, line ->
                val json = try {
                    JSONObject(line)
                } catch (error: Exception) {
                    throw IllegalArgumentException("Invalid JSON on witness line ${index + 1}", error)
                }
                val keys = json.keys().asSequence().toSet()
                val missing = required - keys
                val unknown = keys - allowed
                require(missing.isEmpty()) {
                    "Missing required fields on witness line ${index + 1}: ${missing.sorted()}"
                }
                require(unknown.isEmpty()) {
                    "Unknown v1 fields on witness line ${index + 1}: ${unknown.sorted()}"
                }

                fun stringField(name: String, requiredField: Boolean = false): String? {
                    if (!json.has(name)) return null
                    val value = json.opt(name)
                    require(value is String) {
                        "Field '$name' must be a string on witness line ${index + 1}"
                    }
                    require(!requiredField || value.isNotBlank()) {
                        "Field '$name' must not be blank on witness line ${index + 1}"
                    }
                    return value
                }

                val record = WitnessRecord(
                    id = stringField("id", true)!!,
                    mechanism = stringField("mechanism", true)!!,
                    target = stringField("target", true)!!,
                    descriptor = stringField("descriptor", true)!!,
                    scenario = stringField("scenario", true)!!,
                    status = stringField("status", true)!!,
                    member = stringField("member"),
                    reason = stringField("reason"),
                    contract = stringField("contract"),
                    source = stringField("source")
                )
                require(record.status in statuses) {
                    "Unsupported status '${record.status}' on witness line ${index + 1}"
                }
                require(record.status == "OBSERVED") {
                    "Reducer input must contain runtime OBSERVED records only; line ${index + 1} is ${record.status}"
                }
                require(seenIds.add(record.id)) {
                    "Duplicate witness id '${record.id}' on line ${index + 1}"
                }
                record
            }
            .toList()
    }

    fun encode(records: List<WitnessRecord>): String {
        return records.joinToString(separator = "\n", postfix = if (records.isEmpty()) "" else "\n") { record ->
            val json = JSONObject()
                .put("id", record.id)
                .put("mechanism", record.mechanism)
                .put("target", record.target)
                .put("descriptor", record.descriptor)
                .put("scenario", record.scenario)
                .put("status", record.status)
            record.member?.let { json.put("member", it) }
            record.reason?.let { json.put("reason", it) }
            record.contract?.let { json.put("contract", it) }
            record.source?.let { json.put("source", it) }
            json.toString()
        }
    }
}

object WitnessReducer {
    private const val UNCOVERED_REASON =
        "No approved rule, Keep Annotation, library baseline, or proof outside the relevant R8 transformation surface"

    fun reduce(content: String, catalog: CoverageCatalog): ReductionResult {
        val observed = WitnessJsonlCodec.parse(content)
        val reduced = observed.map { record ->
            val key = SymbolKey.from(record)
            val coverageReason = when {
                key in catalog.approvedRules -> "covered-by-approved-rule"
                key in catalog.approvedKeepAnnotations -> "covered-by-approved-keep-annotation"
                key in catalog.libraryBaseline -> "covered-by-approved-library-baseline"
                key in catalog.verifiedOutsideR8Surface -> "covered-by-bytecode-r8-boundary-proof"
                else -> null
            }
            if (coverageReason == null) {
                record.copy(status = "UNCOVERED", reason = UNCOVERED_REASON)
            } else {
                record.copy(status = "COVERED", reason = coverageReason)
            }
        }
        val proposals = reduced.asSequence()
            .filter { it.status == "UNCOVERED" }
            .mapNotNull(::proposeNarrowRule)
            .distinct()
            .sorted()
            .toList()
        return ReductionResult(reduced, proposals)
    }

    /**
     * Produces a proposal only. It never modifies a ProGuard/R8 configuration.
     * The proposal is restricted to one named class member and exact JVM signature.
     */
    private fun proposeNarrowRule(record: WitnessRecord): String? {
        val member = record.member ?: return null
        if (!validClassName(record.target) || !validMemberName(member)) return null
        val method = parseMethodDescriptor(record.descriptor) ?: return null
        val directive = if (record.mechanism == "reflection") "-keep,allowoptimization class" else "-keepclassmembers class"
        return "$directive ${record.target} { ${method.first} $member(${method.second.joinToString(", ")}); }"
    }

    private fun validClassName(value: String): Boolean =
        value.matches(Regex("^[A-Za-z_$][A-Za-z0-9_$]*(\\.[A-Za-z_$][A-Za-z0-9_$]*)*$"))

    private fun validMemberName(value: String): Boolean =
        value == "<init>" || value == "<clinit>" ||
            value.matches(Regex("^[A-Za-z_$][A-Za-z0-9_$]*$"))

    private fun parseMethodDescriptor(descriptor: String): Pair<String, List<String>>? {
        if (!descriptor.startsWith("(")) return null
        var index = 1
        val parameters = mutableListOf<String>()
        while (index < descriptor.length && descriptor[index] != ')') {
            val parsed = parseType(descriptor, index, allowVoid = false) ?: return null
            parameters += parsed.first
            index = parsed.second
        }
        if (index >= descriptor.length || descriptor[index] != ')') return null
        val returnType = parseType(descriptor, index + 1, allowVoid = true) ?: return null
        if (returnType.second != descriptor.length) return null
        return returnType.first to parameters
    }

    private fun parseType(
        descriptor: String,
        start: Int,
        allowVoid: Boolean
    ): Pair<String, Int>? {
        if (start >= descriptor.length) return null
        return when (descriptor[start]) {
            'V' -> if (allowVoid) "void" to start + 1 else null
            'Z' -> "boolean" to start + 1
            'B' -> "byte" to start + 1
            'C' -> "char" to start + 1
            'S' -> "short" to start + 1
            'I' -> "int" to start + 1
            'J' -> "long" to start + 1
            'F' -> "float" to start + 1
            'D' -> "double" to start + 1
            'L' -> {
                val end = descriptor.indexOf(';', start)
                if (end <= start + 1) null
                else descriptor.substring(start + 1, end).replace('/', '.') to end + 1
            }
            '[' -> {
                val component = parseType(descriptor, start + 1, allowVoid = false) ?: return null
                (component.first + "[]") to component.second
            }
            else -> null
        }
    }
}

package com.anwar.mofakira.r8witness

import android.content.Context
import org.json.JSONObject

/**
 * Reads method-call facts and independently verified R8 coverage from the
 * compiled Release .class scan. Raw call-sites alone never grant coverage.
 */
object BytecodeEvidenceReader {
    private const val ASSET = "witness-bytecode-evidence.json"
    private const val FORMAT = "r8-witness-bytecode-calls"

    fun read(context: Context): CoverageCatalog {
        val json = context.assets.open(ASSET).bufferedReader(Charsets.UTF_8).use { it.readText() }
        val document = JSONObject(json)
        require(document.getString("format") == FORMAT) { "Unexpected bytecode evidence format" }
        require(document.getInt("version") == 1) { "Unsupported bytecode evidence version" }
        require(document.getInt("classCount") > 0) { "No compiled classes in bytecode evidence" }

        val calls = readSymbols(document, "calls")
        val approvedRules = readSymbols(document, "approvedRules")
        val keepAnnotations = readSymbols(document, "approvedKeepAnnotations")
        val libraryBaseline = readSymbols(document, "libraryBaseline")
        val directBytecode = readSymbols(document, "directBytecodeReferences")
        val verifiedOutsideR8Surface = readSymbols(document, "verifiedOutsideR8Surface")

        // Refuse an empty scan; a successful app build must not silently get an
        // empty catalog and pretend that the proof inputs were present.
        require(calls.isNotEmpty()) { "Bytecode scan contains no direct method-call facts" }

        return CoverageCatalog(
            approvedRules = approvedRules,
            approvedKeepAnnotations = keepAnnotations,
            libraryBaseline = libraryBaseline,
            directBytecodeReferences = directBytecode,
            verifiedOutsideR8Surface = verifiedOutsideR8Surface
        )
    }

    private fun readSymbols(document: JSONObject, field: String): Set<SymbolKey> {
        val values = document.getJSONArray(field)
        val result = LinkedHashSet<SymbolKey>()
        for (index in 0 until values.length()) {
            val item = values.getJSONObject(index)
            val target = item.getString("target")
            val member = item.getString("member")
            val descriptor = item.getString("descriptor")
            require(target.isNotBlank() && member.isNotBlank() && descriptor.startsWith("(")) {
                "Invalid bytecode symbol in '$field' at index $index"
            }
            result += SymbolKey(target, member, descriptor)
        }
        return result
    }
}

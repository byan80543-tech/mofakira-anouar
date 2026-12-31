package com.anouar.r8witness

import android.content.Context
import org.json.JSONObject

/**
 * Reads call-site facts generated from the compiled Release .class files.
 * Missing or malformed evidence fails closed: no direct-bytecode coverage is granted.
 */
object BytecodeEvidenceReader {
    private const val ASSET = "witness-bytecode-evidence.json"
    private const val FORMAT = "r8-witness-bytecode-calls"

    fun read(context: Context): Set<SymbolKey> {
        val json = context.assets.open(ASSET).bufferedReader(Charsets.UTF_8).use { it.readText() }
        val document = JSONObject(json)
        require(document.getString("format") == FORMAT) { "Unexpected bytecode evidence format" }
        require(document.getInt("version") == 1) { "Unsupported bytecode evidence version" }
        require(document.getInt("classCount") > 0) { "No compiled classes in bytecode evidence" }

        val calls = document.getJSONArray("calls")
        val keys = LinkedHashSet<SymbolKey>()
        for (index in 0 until calls.length()) {
            val call = calls.getJSONObject(index)
            val target = call.getString("target")
            val member = call.getString("member")
            val descriptor = call.getString("descriptor")
            require(target.isNotBlank() && member.isNotBlank() && descriptor.startsWith("(")) {
                "Invalid bytecode call entry at index $index"
            }
            keys += SymbolKey(target, member, descriptor)
        }
        require(keys.isNotEmpty()) { "Bytecode evidence contains no method references" }
        return keys
    }
}

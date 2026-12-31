package com.anouar.r8witness

import android.app.Activity
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
    private val directCallEvidence = setOf(
        SymbolKey(
            "org.json.JSONObject",
            "put",
            "(Ljava/lang/String;Ljava/lang/Object;)Lorg/json/JSONObject;"
        ),
        SymbolKey(
            "com.anouar.r8witness.NativeBridge",
            "echo",
            "(Ljava/lang/String;)Ljava/lang/String;"
        )
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val status = TextView(this).apply {
            text = "The lab records actual reflection, serialization, and JNI requests."
            textSize = 16f
            gravity = Gravity.CENTER
            setPadding(24, 32, 24, 24)
        }
        val run = Button(this).apply {
            text = "Run capture and reduction"
            setOnClickListener {
                val scenario = "manual-smoke"
                val reflection = ReflectionGateway.attempt(this@MainActivity, scenario)
                val serialized = SerializationGateway.encode(
                    this@MainActivity,
                    WitnessPayload("sample-only"),
                    scenario
                )
                val native = JniGateway.echo(this@MainActivity, "native-ok", scenario)

                val pipeline = WitnessPipeline.inspect(
                    context = this@MainActivity,
                    scenario = scenario,
                    catalog = CoverageCatalog(directBytecodeReferences = directCallEvidence)
                )
                val proposals = pipeline.reduction.proposedRules.joinToString("\n")
                    .ifBlank { "No rule proposals." }
                status.text = buildString {
                    appendLine("Reflection: $reflection")
                    appendLine("Serialization: $serialized")
                    appendLine("JNI: $native")
                    appendLine("Observed: ${pipeline.reduction.records.size}")
                    appendLine("Uncovered: ${pipeline.reduction.uncoveredCount}")
                    appendLine("Review gate: ${if (pipeline.gate.passed) "PASS" else "BLOCKED"}")
                    appendLine(proposals)
                    appendLine()
                    append("Local log: ${RuntimeWitness.logFile(this@MainActivity).absolutePath}")
                }
            }
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(20, 20, 20, 20)
            addView(status)
            addView(run)
        })
    }
}

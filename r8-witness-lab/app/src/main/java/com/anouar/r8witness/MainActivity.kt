package com.anouar.r8witness

import android.app.Activity
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONObject

class MainActivity : Activity() {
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
                val result = JSONObject(
                    LabRuntimeApi.execute(this@MainActivity, "manual-smoke")
                )
                val records = result.getJSONArray("records")
                status.text = buildString {
                    appendLine("Reflection: ${result.getString("reflectionOutcome")}")
                    appendLine("Serialization: ${result.getString("serializationOutput")}")
                    appendLine("JNI: ${result.getString("jniOutput")}")
                    appendLine("Observed: ${records.length()}")
                    appendLine("Uncovered: ${result.getInt("uncoveredCount")}")
                    appendLine("Gate without review: ${if (result.getBoolean("blockedWithoutReview")) "BLOCKED" else "PASS"}")
                    appendLine("Gate status: ${if (result.getBoolean("blockedWithoutReview")) "BLOCKED — human review required" else "PASS"}")
                    appendLine("Proposal: ${result.getString("proposal")}")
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

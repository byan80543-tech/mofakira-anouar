package com.anouar.r8witness

import android.app.Activity
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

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
            text = "Run capture scenario"
            setOnClickListener {
                val scenario = "manual-smoke"
                val reflection = ReflectionGateway.attempt(this@MainActivity, scenario)
                val serialized = SerializationGateway.encode(
                    this@MainActivity,
                    WitnessPayload("sample-only"),
                    scenario
                )
                val native = JniGateway.echo(this@MainActivity, "native-ok", scenario)
                status.text = "Reflection: $reflection\nSerialization: $serialized\nJNI: $native\n\nLog: ${RuntimeWitness.logFile(this@MainActivity).absolutePath}"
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

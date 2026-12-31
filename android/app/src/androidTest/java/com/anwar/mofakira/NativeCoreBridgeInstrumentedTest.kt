package com.anwar.mofakira

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.json.JSONObject

@RunWith(AndroidJUnit4::class)
class NativeCoreBridgeInstrumentedTest {
    @Test
    fun packagedNativeLibraryLoadsAndReportsExpectedAbi() {
        val bridge = NativeCoreBridge.loadIfAvailable()
        assertNotNull(
            "The Debug APK must package the Rust core for the emulator ABI.",
            bridge
        )
        assertEquals(1, bridge!!.nativeAbiVersion())
    }

    @Test
    fun nativeBoundarySelfTestSucceedsWithoutUserData() {
        val bridge = NativeCoreBridge.loadIfAvailable()
        assertNotNull(bridge)
        assertEquals(0, bridge!!.nativeSelfTest())
    }
    @Test
    fun goldenHardenedWitnessUsesRealNotebookCodecAndRustJniWhileDetectingRemovedReflection() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val result = JSONObject(
            com.anwar.mofakira.r8witness.NativeR8WitnessProbe.execute(
                context,
                "golden-r8-hardened"
            )
        )

        assertEquals("CLASS_NOT_FOUND", result.getString("reflectionOutcome"))
        assertEquals(true, result.getBoolean("serializationRoundTrip"))
        assertEquals(1, result.getInt("jniAbiVersion"))
        assertEquals(0, result.getInt("jniSelfTest"))

        val records = result.getJSONArray("records")
        assertEquals(4, records.length())
        val classifications = result.getJSONArray("classifications")
        assertEquals(4, classifications.length())

        val observedMechanisms = (0 until records.length()).map { index ->
            val record = records.getJSONObject(index)
            assertEquals("OBSERVED", record.getString("status"))
            assertEquals("golden-r8-hardened", record.getString("scenario"))
            record.getString("mechanism")
        }
        assertEquals(1, observedMechanisms.count { it == "reflection" })
        assertEquals(1, observedMechanisms.count { it == "serialization" })
        assertEquals(2, observedMechanisms.count { it == "jni" })

        val classified = (0 until classifications.length()).map { index ->
            classifications.getJSONObject(index)
        }
        val reflection = classified.single { it.getString("mechanism") == "reflection" }
        val serialization = classified.single { it.getString("mechanism") == "serialization" }
        val jni = classified.filter { it.getString("mechanism") == "jni" }

        assertEquals("UNCOVERED", reflection.getString("status"))
        assertEquals("COVERED", serialization.getString("status"))
        assertEquals(
            "covered-by-approved-library-baseline",
            serialization.getString("reason")
        )
        assertEquals(2, jni.size)
        jni.forEach { record ->
            assertEquals("COVERED", record.getString("status"))
            assertEquals(
                "covered-by-approved-keep-annotation",
                record.getString("reason")
            )
        }

        assertEquals(1, result.getInt("uncoveredCount"))
        assertEquals(
            "-keep,allowoptimization class com.anwar.mofakira.r8witness.ReflectiveOnlyFixture { void run(); }",
            result.getString("proposal")
        )
        assertEquals(true, result.getBoolean("reviewGateBlocked"))
        assertTrue(result.getJSONArray("gateBlockers").length() > 0)
    }

}

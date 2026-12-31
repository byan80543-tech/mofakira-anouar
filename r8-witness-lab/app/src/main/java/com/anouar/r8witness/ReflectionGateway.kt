package com.anouar.r8witness

import android.content.Context

object ReflectionGateway {
    const val DESCRIPTOR = "(Ljava/lang/String;)Ljava/lang/String;"

    /**
     * The class name comes from an Android resource at runtime on purpose.
     * R8 cannot safely infer the reflective edge from this opaque resource value.
     */
    fun attempt(context: Context, scenario: String): String {
        val className = context.getString(R.string.reflection_target)
        RuntimeWitness.record(
            context = context,
            mechanism = "reflection",
            target = className,
            descriptor = DESCRIPTOR,
            scenario = scenario,
            member = "echo"
        )

        return try {
            val target = Class.forName(className)
            val method = target.getDeclaredMethod("echo", String::class.java)
            method.isAccessible = true
            method.invoke(null, "witness") as String
        } catch (_: ClassNotFoundException) {
            "CLASS_NOT_FOUND"
        } catch (_: NoSuchMethodException) {
            "METHOD_NOT_FOUND"
        } catch (_: ReflectiveOperationException) {
            "INVOCATION_FAILED"
        }
    }
}

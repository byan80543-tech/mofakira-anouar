package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.pm.PackageManager
import android.os.Build
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.TextView
import android.widget.Toast
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicLong

/**
 * Runtime defence for the in-app keyboard.
 *
 * It verifies the compiled key map, seals each rendered key-panel tree, checks
 * that every key action still belongs to the trusted panel and focused protected
 * field, and rejects touches delivered through obscured windows. It records
 * counters only; it never records key presses, text, cursor positions or content.
 */
internal object AnwarKeyboardDefense {
    private const val EXPECTED_LAYOUT_SHA256 =
        "0c86bd55f42198e7668295428eebdc9b0f6505f5941ee66858f882ffd7db6d5f"
    private const val EXPECTED_RELEASE_CERTIFICATE_SHA256 =
        "3bf770e6d5d366b2cbacbb23d2378825fbe1f93610305aa884b61d7da19b9cb4"

    @Volatile private var cachedSignerVerification: Boolean? = null
    private val rejectedEvents = AtomicLong(0L)
    @Volatile private var lastNoticeAt = 0L

    fun isLayoutIntact(): Boolean {
        val parts = buildList {
            add("anwar-keyboard-layout-v1")
            add("diacritics:" + AnwarKeyboardLayout.arabicDiacritics.joinToString(" "))
            AnwarKeyboardLayout.arabicRows.forEachIndexed { index, row ->
                add("arabic:$index:" + row.joinToString(" "))
            }
            add("arabic-hamza:" + AnwarKeyboardLayout.arabicHamzaLetters.joinToString(" "))
            AnwarKeyboardLayout.englishRows.forEachIndexed { index, row ->
                add("english:$index:" + row.joinToString(" "))
            }
            add("arabic-numbers:" + AnwarKeyboardLayout.arabicNumberRow.joinToString(" "))
            add("latin-numbers:" + AnwarKeyboardLayout.latinNumberRow.joinToString(" "))
            add("punctuation:" + AnwarKeyboardLayout.punctuationRow.joinToString(" "))
        }
        val actual = sha256(parts.joinToString("\u001f"))
        return actual == EXPECTED_LAYOUT_SHA256
    }

    fun isTrustedKeyboardEnvironment(context: Context): Boolean {
        var current: Context? = context
        val visited = HashSet<Context>()
        while (current != null && visited.add(current)) {
            if (current is Activity) {
                if (current.isFinishing || current.isDestroyed) return false
                if (!hasTrustedPackageSigner(current)) return false
                if (current.window.attributes.flags and android.view.WindowManager.LayoutParams.FLAG_SECURE == 0) return false
                if (!current.window.decorView.filterTouchesWhenObscured) return false
                return isLayoutIntact()
            }
            current = (current as? ContextWrapper)?.baseContext
        }
        return false
    }

    fun isTrustedField(activity: Activity, field: android.widget.EditText): Boolean {
        if (!isTrustedKeyboardEnvironment(activity)) return false
        if (field !is AnwarLockedEditText) return false
        if (!field.isAttachedToWindow || !field.hasFocus()) return false
        if (!field.isEnabled || !field.isFocusable || !field.showSoftInputOnFocus) return false
        if (!field.onCheckIsTextEditor()) return false
        if (field.onCreateInputConnection(android.view.inputmethod.EditorInfo()) == null) return false

        var context: Context? = field.context
        val visited = HashSet<Context>()
        while (context != null && visited.add(context)) {
            if (context === activity) return true
            context = (context as? ContextWrapper)?.baseContext
        }
        return false
    }

    /**
     * Production builds must be signed by the long-lived Golden release key.
     * Debug previews bypass this production-only pin so emulator tests remain
     * installable with Android's debug certificate.
     */
    private fun hasTrustedPackageSigner(activity: Activity): Boolean {
        if (BuildConfig.DEBUG) return true
        cachedSignerVerification?.let { return it }
        val verified = runCatching {
            if (activity.packageName != "com.anwar.mofakira") return@runCatching false
            @Suppress("DEPRECATION")
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageManager.GET_SIGNING_CERTIFICATES
            } else {
                PackageManager.GET_SIGNATURES
            }
            @Suppress("DEPRECATION")
            val packageInfo = activity.packageManager.getPackageInfo(activity.packageName, flags)
            val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                packageInfo.signingInfo?.apkContentsSigners
            } else {
                packageInfo.signatures
            }
            signatures?.any { signature ->
                sha256(signature.toByteArray()) == EXPECTED_RELEASE_CERTIFICATE_SHA256
            } == true
        }.getOrDefault(false)
        synchronized(this) {
            if (cachedSignerVerification == null) cachedSignerVerification = verified
        }
        return cachedSignerVerification == true
    }

    /** Creates a per-render seal. Null means the panel is malformed and must not open. */
    fun sealPanel(panel: View): String? {
        val keys = collectKeys(panel)
        if (keys.size < 20) return null
        if (keys.any { !hasDefensiveKeyProperties(it) || it.text.isNullOrBlank() }) return null
        return sha256(describeTree(panel))
    }

    /**
     * Checks only the immutable keyboard panel structure. It deliberately does
     * not inspect editor focus: Android may deliver ordinary focus/layout
     * transitions while the non-focusable PopupWindow is being attached.
     */
    fun verifyPanelStructure(panel: View?, expectedSeal: String?): Boolean {
        if (!isLayoutIntact()) return false
        val root = panel ?: return false
        val seal = expectedSeal ?: return false
        if (!root.isAttachedToWindow) return false
        val keys = collectKeys(root)
        if (keys.size < 20 || keys.any { !hasDefensiveKeyProperties(it) || it.text.isNullOrBlank() }) return false
        return seal == sha256(describeTree(root))
    }

    /** Full trust check remains mandatory before every actual key action. */
    fun verifyPanelIntegrity(
        activity: Activity,
        field: android.widget.EditText,
        activeField: android.widget.EditText?,
        panel: View?,
        expectedSeal: String?
    ): Boolean {
        if (activeField !== field || !isTrustedField(activity, field)) return false
        return verifyPanelStructure(panel, expectedSeal)
    }

    fun verifyKeyAction(
        activity: Activity,
        field: android.widget.EditText,
        activeField: android.widget.EditText?,
        panel: View?,
        expectedSeal: String?,
        key: AnwarKeyboardKeyView
    ): Boolean {
        if (!verifyPanelIntegrity(activity, field, activeField, panel, expectedSeal)) return false
        val root = panel ?: return false
        return isDescendantOf(key, root) && hasDefensiveKeyProperties(key)
    }

    fun rejectedEventCount(): Long = rejectedEvents.get()

    internal fun noteObscuredTouch() {
        rejectedEvents.incrementAndGet()
    }

    @Synchronized
    fun reportIntegrityFailure(activity: Activity) {
        rejectedEvents.incrementAndGet()
        val now = SystemClock.elapsedRealtime()
        if (now - lastNoticeAt < 3_000L) return
        lastNoticeAt = now
        if (activity.isFinishing || activity.isDestroyed) return
        Toast.makeText(
            activity.applicationContext,
            "أوقفت لوحة أنوار الإدخال مؤقتًا بعد رصد تغير غير موثوق.",
            Toast.LENGTH_LONG
        ).show()
    }

    private fun hasDefensiveKeyProperties(key: AnwarKeyboardKeyView): Boolean =
        key.isClickable &&
            key.isLongClickable &&
            key.filterTouchesWhenObscured &&
            !key.isSaveEnabled &&
            !key.isTextSelectable &&
            key.importantForAccessibility == View.IMPORTANT_FOR_ACCESSIBILITY_YES

    private fun collectKeys(view: View): List<AnwarKeyboardKeyView> {
        val result = ArrayList<AnwarKeyboardKeyView>()
        fun visit(node: View) {
            if (node is AnwarKeyboardKeyView) result += node
            if (node is ViewGroup) {
                for (index in 0 until node.childCount) visit(node.getChildAt(index))
            }
        }
        visit(view)
        return result
    }

    private fun isDescendantOf(view: View, ancestor: View): Boolean {
        var current: View? = view
        while (current != null) {
            if (current === ancestor) return true
            current = current.parent as? View
        }
        return false
    }

    private fun describeTree(view: View): String = buildString {
        fun appendNode(node: View) {
            append(node.javaClass.name)
            append('#')
            if (node is TextView) append(node.text?.toString().orEmpty())
            if (node is AnwarKeyboardKeyView) {
                append(':').append(node.isClickable)
                    .append(':').append(node.isLongClickable)
                    .append(':').append(node.filterTouchesWhenObscured)
                    .append(':').append(node.isSaveEnabled)
                    .append(':').append(node.isTextSelectable)
                    .append(':').append(node.importantForAccessibility)
            }
            if (node is ViewGroup) {
                append('[').append(node.childCount).append(':')
                for (index in 0 until node.childCount) appendNode(node.getChildAt(index))
                append(']')
            } else {
                append(';')
            }
        }
        appendNode(view)
    }

    private fun sha256(value: String): String =
        sha256(value.toByteArray(Charsets.UTF_8))

    private fun sha256(value: ByteArray): String =
        MessageDigest.getInstance("SHA-256")
            .digest(value)
            .joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }
}

/**
 * A keyboard key rejects full and partial overlay-obscured touches itself.
 * Accessibility click remains available, while attempts to rewrite key labels
 * through accessibility text actions are denied.
 */
internal class AnwarKeyboardKeyView(context: Context) : TextView(context) {
    init {
        filterTouchesWhenObscured = true
        isSaveEnabled = false
        setTextIsSelectable(false)
        isFocusable = false
        isClickable = true
        isLongClickable = true
        setOnLongClickListener { true }
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
    }

    override fun onFilterTouchEventForSecurity(event: MotionEvent): Boolean {
        if (NativeObscuredTouchPolicy.isObscured(event.flags, android.os.Build.VERSION.SDK_INT)) {
            AnwarKeyboardDefense.noteObscuredTouch()
            return false
        }
        return super.onFilterTouchEventForSecurity(event)
    }

    override fun performAccessibilityAction(action: Int, arguments: android.os.Bundle?): Boolean {
        if (action == AccessibilityNodeInfo.ACTION_SET_TEXT ||
            action == AccessibilityNodeInfo.ACTION_PASTE
        ) {
            AnwarKeyboardDefense.noteObscuredTouch()
            return true
        }
        return super.performAccessibilityAction(action, arguments)
    }
}

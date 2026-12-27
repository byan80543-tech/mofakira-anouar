package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import java.util.Collections
import java.util.WeakHashMap

/** Shared Arabic/English layout metadata retained for the launcher search surface. */
internal object AnwarKeyboardLayout {
    val arabicDiacritics = listOf("َ", "ً", "ُ", "ٌ", "ِ", "ٍ", "ْ", "ّ", "ٰ", "ٓ")
    val arabicRows = listOf(
        "ض ص ث ق ف غ ع ه خ ح ج د".split(" "),
        "ش س ي ب ل ا ت ن م ك ط".split(" "),
        "ئ ء ؤ ر لا ى ة و ز ظ".split(" ")
    )
    val arabicHamzaLetters = listOf("أ", "إ", "آ")
    val englishRows = listOf(
        "q w e r t y u i o p".split(" "),
        "a s d f g h j k l".split(" "),
        "z x c v b n m".split(" ")
    )
    val arabicNumberRow = "١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ ٠".split(" ")
    val latinNumberRow = "1 2 3 4 5 6 7 8 9 0".split(" ")
    val punctuationRow = "، ؛ ؟ ! . : - ( )".split(" ")
}

/**
 * Compatibility facade for existing native screens.
 *
 * Text entry is delegated to Android's configured system IME. This class no
 * longer draws a keyboard, intercepts text, maintains an undo log, or handles
 * clipboard operations. Android owns composition, selection, paste and input.
 */
internal class AnwarInAppKeyboard(private val activity: Activity) {
    private var activeField: EditText? = null
    private val attached = Collections.newSetFromMap(WeakHashMap<EditText, Boolean>())

    /** Kept for source compatibility with old instrumentation helpers. */
    internal val panelForInstrumentation: View? get() = null
    internal val toolsExpandedForInstrumentation: Boolean get() = false
    internal val isPanelShowing: Boolean get() = activeField?.hasFocus() == true

    fun attach(vararg fields: EditText) {
        fields.forEach { attachField(it, null, showOnFocus = true) }
    }

    fun attachManually(vararg fields: EditText) {
        fields.forEach { attachField(it, null, showOnFocus = false) }
    }

    fun attachCompact(vararg fields: EditText) {
        // Compact input fields use the user's system keyboard too. The IME
        // chooses its own layout from the field's inputType and imeOptions.
        fields.forEach { attachField(it, null, showOnFocus = true) }
    }

    fun attachCompactManually(vararg fields: EditText) {
        fields.forEach { attachField(it, null, showOnFocus = false) }
    }

    fun attach(field: EditText, onFocusChanged: (Boolean) -> Unit) {
        attachField(field, onFocusChanged, showOnFocus = true)
    }

    private fun attachField(
        field: EditText,
        onFocusChanged: ((Boolean) -> Unit)?,
        showOnFocus: Boolean
    ) {
        if (!attached.add(field)) return
        field.showSoftInputOnFocus = true
        field.onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
            onFocusChanged?.invoke(focused)
            if (focused) {
                activeField = view as EditText
                if (showOnFocus) showSystemKeyboard(activeField!!)
            } else if (activeField === view) {
                activeField = null
            }
        }
    }

    fun showFor(field: EditText) {
        if (field !in attached) attachField(field, null, showOnFocus = false)
        activeField = field
        if (!field.hasFocus()) field.requestFocus()
        showSystemKeyboard(field)
    }

    /** Existing editor buttons now request the Android IME; they never hide it. */
    fun toggleFor(field: EditText) = showFor(field)

    fun showForActiveField(): Boolean {
        val field = activeField ?: attached.firstOrNull { it.hasFocus() } ?: return false
        showFor(field)
        return true
    }

    fun toggleForActiveField(): Boolean = showForActiveField()

    fun hide() {
        val field = activeField ?: return
        val manager = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        manager?.hideSoftInputFromWindow(field.windowToken, 0)
    }

    fun dismiss() {
        hide()
        activeField = null
    }

    fun dispose() {
        dismiss()
        attached.clear()
    }

    private fun showSystemKeyboard(field: EditText) {
        if (activity.isFinishing || activity.isDestroyed || !field.isEnabled) return
        field.showSoftInputOnFocus = true
        field.post {
            if (field.isAttachedToWindow && field.hasFocus()) {
                val manager = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
                manager?.showSoftInput(field, InputMethodManager.SHOW_IMPLICIT)
            }
        }
    }
}

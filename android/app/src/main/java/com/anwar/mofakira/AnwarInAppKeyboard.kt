package com.anwar.mofakira

import android.app.Activity
import android.content.Context
import android.content.ClipboardManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.drawable.GradientDrawable
import android.text.InputType
import android.text.TextWatcher
import android.text.Editable
import android.text.method.PasswordTransformationMethod
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.WindowManager
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.HorizontalScrollView
import android.widget.PopupWindow
import android.widget.TextView
import java.util.ArrayDeque
import java.util.WeakHashMap

/**
 * One local-only keyboard shared by the native writing, notebook and adhkar
 * fields. It writes directly to the focused EditText and never registers as
 * an Android IME, observes unrelated input, or sends text outside the app.
 */
internal fun normalizedAnwarSelectionBounds(
    selectionStart: Int,
    selectionEnd: Int,
    textLength: Int
): Pair<Int, Int> {
    val first = selectionStart.coerceIn(0, textLength)
    val second = selectionEnd.coerceIn(0, textLength)
    return minOf(first, second) to maxOf(first, second)
}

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

internal class AnwarInAppKeyboard(private val activity: Activity) {
    private var popup: PopupWindow? = null
    private var activeField: EditText? = null
    private var panelField: EditText? = null
    private var english = false
    private var numeric = false
    private val attached = mutableSetOf<EditText>()
    private val compactFields = mutableSetOf<EditText>()
    private var activePanel: View? = null
    private var panelSeal: String? = null
    private var panelMonitor: Pair<ViewTreeObserver, ViewTreeObserver.OnGlobalLayoutListener>? = null
    private var toolsExpanded = false
    private val editHistories = WeakHashMap<EditText, AnwarKeyboardEditHistory>()

    /** Read-only instrumentation hooks; no text or key history is exposed. */
    internal val panelForInstrumentation: View?
        get() = activePanel
    internal val toolsExpandedForInstrumentation: Boolean
        get() = toolsExpanded

    /** Read-only state exposed for deterministic native instrumentation tests. */
    internal val isPanelShowing: Boolean
        get() = popup?.isShowing == true

    fun attach(vararg fields: EditText) {
        fields.forEach { attach(it) }
    }

    /** Attach fields without opening the panel automatically when they gain focus. */
    fun attachManually(vararg fields: EditText) {
        fields.forEach { attachField(it, null, showOnFocus = false) }
    }

    /** Attach short utility fields to the compact keyboard, without changing the writing keyboard. */
    fun attachCompact(vararg fields: EditText) {
        fields.forEach {
            compactFields.add(it)
            attachField(it, null, showOnFocus = true)
        }
    }

    /** Compact variant for fields whose click handler controls panel visibility. */
    fun attachCompactManually(vararg fields: EditText) {
        fields.forEach {
            compactFields.add(it)
            attachField(it, null, showOnFocus = false)
        }
    }

    fun attach(field: EditText, onFocusChanged: (Boolean) -> Unit) {
        attachField(field, onFocusChanged)
    }

    private fun attach(field: EditText) {
        attachField(field, null)
    }

    private fun attachField(
        field: EditText,
        onFocusChanged: ((Boolean) -> Unit)?,
        showOnFocus: Boolean = true
    ) {
        if (field !is AnwarLockedEditText) {
            field.clearFocus()
            AnwarKeyboardDefense.reportIntegrityFailure(activity)
            return
        }
        if (!attached.add(field)) return
        field.showSoftInputOnFocus = false
        field.onFocusChangeListener = View.OnFocusChangeListener { view, focused ->
            onFocusChanged?.invoke(focused)
            if (focused) {
                val target = view as EditText
                if (target !is AnwarLockedEditText) {
                    target.clearFocus()
                    failClosed(target)
                    return@OnFocusChangeListener
                }
                activeField = target
                if (showOnFocus) show(target)
            }
        }
    }

    /** Open the local panel for a selected field, preserving its cursor/selection. */
    fun showFor(field: EditText) {
        if (field !in attached) attachField(field, null, showOnFocus = false)
        if (field !in attached) return
        activeField = field
        if (!field.hasFocus()) field.requestFocus()
        if (!field.hasFocus()) {
            failClosed(field)
            return
        }
        if (popup?.isShowing != true || panelField !== field) show(field)
    }

    /** Toggle the local keyboard for this field without losing its cursor. */
    fun toggleFor(field: EditText) {
        if (panelField === field && isPanelShowing) hide() else showFor(field)
    }

    fun showForActiveField(): Boolean {
        val field = activeField ?: attached.firstOrNull { it.hasFocus() } ?: return false
        showFor(field)
        return true
    }

    fun toggleForActiveField(): Boolean {
        val field = activeField ?: attached.firstOrNull { it.hasFocus() } ?: return false
        toggleFor(field)
        return true
    }

    /** Hide only the panel; retain the editing target and cursor for reopening. */
    fun hide() {
        removePanelMonitor()
        val window = popup
        popup = null
        window?.setOnDismissListener(null)
        window?.dismiss()
        activePanel = null
        panelSeal = null
    }

    fun dismiss() {
        hide()
        activeField = null
    }

    fun dispose() {
        dismiss()
        editHistories.forEach { (field, history) ->
            field.removeTextChangedListener(history.watcher)
        }
        editHistories.clear()
        attached.clear()
        compactFields.clear()
    }

    private fun show(field: EditText) {
        if (activity.isFinishing || activity.isDestroyed) return
        if (!AnwarKeyboardDefense.isLayoutIntact() ||
            !AnwarKeyboardDefense.isTrustedField(activity, field)
        ) {
            failClosed(field)
            return
        }
        bindTextHistory(field)
        activeField = field
        numeric = (field.inputType and InputType.TYPE_MASK_CLASS) == InputType.TYPE_CLASS_NUMBER
        english = (field.inputType and InputType.TYPE_MASK_VARIATION) == InputType.TYPE_TEXT_VARIATION_URI
        render(field)
    }

    private fun refresh(field: EditText) {
        if (activeField === field) render(field)
    }

    private fun render(field: EditText) {
        val content = buildKeyboard(field)
        val seal = AnwarKeyboardDefense.sealPanel(content)
        if (seal == null || !AnwarKeyboardDefense.isLayoutIntact()) {
            failClosed(field)
            return
        }
        removePanelMonitor()
        activePanel = content
        panelSeal = seal
        panelField = field
        val window = PopupWindow(
            content,
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            false
        ).apply {
            isTouchable = true
            isFocusable = false
            // Outside taps reach the focused editor, whose click handler owns
            // the show/hide toggle. This avoids a dismiss-then-reopen race.
            isOutsideTouchable = false
            inputMethodMode = PopupWindow.INPUT_METHOD_NOT_NEEDED
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING
            setBackgroundDrawable(GradientDrawable().apply {
                setColor(Color.rgb(235, 239, 244))
                cornerRadius = dp(14).toFloat()
            })
            elevation = dp(12).toFloat()
        }
        val previousWindow = popup
        popup = null
        previousWindow?.setOnDismissListener(null)
        previousWindow?.dismiss()
        popup = window
        window.setOnDismissListener {
            // A tap in the empty workspace hides the keyboard without clearing
            // focus, so the toolbar icon can reopen it at the same cursor.
            removePanelMonitor()
            if (popup === window) {
                popup = null
                activePanel = null
                panelSeal = null
            }
        }
        window.showAtLocation(activity.window.decorView, Gravity.BOTTOM, 0, 0)
        installPanelMonitor(window, field, content, seal)
    }

    private fun buildKeyboard(field: EditText): View {
        val compact = field in compactFields
        val panel = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(if (compact) 5 else 6), dp(if (compact) 4 else 6), dp(if (compact) 5 else 6), dp(if (compact) 5 else 8))
            filterTouchesWhenObscured = true
            isSaveEnabled = false
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
            background = GradientDrawable().apply {
                setColor(Color.rgb(235, 239, 244))
                cornerRadius = dp(14).toFloat()
            }
        }
        val controls = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        val controlHeight = if (compact) 32 else 40
        controls.addView(key(field, if (english) "العربية" else "English", compact = compact) {
            english = !english
            refresh(field)
        }, weighted(1f, controlHeight))
        controls.addView(key(field, if (numeric) "أبجدية" else "١٢٣", compact = compact) {
            numeric = !numeric
            refresh(field)
        }, weighted(0.72f, controlHeight))
        if (!compact) {
            controls.addView(key(field, if (toolsExpanded) "إغلاق" else "أدوات") {
                toolsExpanded = !toolsExpanded
                refresh(field)
            }, weighted(0.86f))
        }
        controls.addView(key(field, if (compact) "إخفاء" else "إخفاء") { hide() }, weighted(0.72f, controlHeight))
        panel.addView(controls, rowParams())
        if (!compact && toolsExpanded) panel.addView(buildQuickTools(field), rowParams())

        if (!compact && !numeric && !english) {
            AnwarKeyboardLayout.arabicDiacritics.chunked(5).forEach { marks ->
                panel.addView(keyRow(field, marks, emphasized = true) { insert(field, it) }, rowParams())
            }
        }
        val rows = when {
            numeric -> listOf(
                AnwarKeyboardLayout.arabicNumberRow,
                AnwarKeyboardLayout.latinNumberRow,
                AnwarKeyboardLayout.punctuationRow
            )
            english -> AnwarKeyboardLayout.englishRows
            else -> AnwarKeyboardLayout.arabicRows
        }
        rows.forEach { labels ->
            panel.addView(keyRow(field, labels, compact = compact) { insert(field, it) }, rowParams())
        }
        if (!numeric && !english) {
            if (!compact) {
                panel.addView(
                    keyRow(field, AnwarKeyboardLayout.arabicHamzaLetters) { insert(field, it) },
                    rowParams()
                )
            } else {
                panel.addView(
                    keyRow(field, AnwarKeyboardLayout.arabicHamzaLetters, compact = true) { insert(field, it) },
                    rowParams()
                )
                panel.addView(
                    keyRow(field, AnwarKeyboardLayout.punctuationRow, compact = true) { insert(field, it) },
                    rowParams()
                )
            }
        } else if (compact && !numeric) {
            panel.addView(
                keyRow(field, AnwarKeyboardLayout.punctuationRow, compact = true) { insert(field, it) },
                rowParams()
            )
        }

        val actions = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        val multiline = field.maxLines > 1 ||
            (field.inputType and InputType.TYPE_TEXT_FLAG_MULTI_LINE) != 0
        val actionHeight = if (compact) 34 else 40
        actions.addView(key(field, "،", compact = compact) { insert(field, "،") }, weighted(0.48f, actionHeight))
        actions.addView(key(field, "؟", compact = compact) { insert(field, "؟") }, weighted(0.48f, actionHeight))
        actions.addView(key(field, "مسافة", compact = compact) { insert(field, " ") }, weighted(1.45f, actionHeight))
        actions.addView(key(field, "⌫", compact = compact) { delete(field) }, weighted(0.62f, actionHeight))
        if (multiline) {
            actions.addView(key(field, "↵", compact = compact) { insert(field, "\n") }, weighted(0.58f, actionHeight))
        }
        actions.addView(key(field, "تم", compact = compact) { hide() }, weighted(0.72f, actionHeight))
        panel.addView(actions, rowParams())
        return panel
    }

    /**
     * A compact, horizontally scrollable command strip. Every command is a
     * normal sealed Anwar key, so the same signer, field, panel and touch checks
     * apply before it can edit text.
     */
    private fun buildQuickTools(field: EditText): View {
        val secure = isSecureField(field)
        val row = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        fun addTool(label: String, action: () -> Unit) {
            val button = key(field, label, action = action).apply {
                minWidth = dp(52)
                contentDescription = label
            }
            row.addView(
                button,
                LinearLayout.LayoutParams(dp(60), dp(42)).apply {
                    marginStart = dp(2)
                    marginEnd = dp(2)
                }
            )
        }

        if (!secure && editHistories.containsKey(field)) {
            addTool("تراجع") { editHistories[field]?.undo() }
            addTool("إعادة") { editHistories[field]?.redo() }
        }
        addTool("تحديد") { selectAll(field) }
        if (!secure) {
            addTool("نسخ") { copySelection(field) }
            addTool("قص") { cutSelection(field) }
            addTool("لصق") { pasteClipboard(field) }
        }
        addTool("←") { moveCursor(field, -1) }
        addTool("→") { moveCursor(field, 1) }

        if (!numeric && (field.inputType and InputType.TYPE_MASK_CLASS) != InputType.TYPE_CLASS_NUMBER) {
            addTool("،") { insert(field, "،") }
            addTool("؛") { insert(field, "؛") }
            addTool("؟") { insert(field, "؟") }
            addTool("…") { insert(field, "…") }
            addTool("«»") { insertPair(field, "«", "»") }
            addTool("ـ") { insert(field, "ـ") }
        }

        return HorizontalScrollView(activity).apply {
            isHorizontalScrollBarEnabled = false
            isFillViewport = false
            clipToPadding = false
            overScrollMode = View.OVER_SCROLL_NEVER
            filterTouchesWhenObscured = true
            addView(
                row,
                ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
        }
    }

    private fun bindTextHistory(field: EditText) {
        if (isSecureField(field) || editHistories.containsKey(field) ||
            (field.text?.length ?: 0) > 64_000
        ) return
        val history = AnwarKeyboardEditHistory(field)
        editHistories[field] = history
        field.addTextChangedListener(history.watcher)
    }

    private fun isSecureField(field: EditText): Boolean {
        if (field.transformationMethod is PasswordTransformationMethod) return true
        val inputClass = field.inputType and InputType.TYPE_MASK_CLASS
        val variation = field.inputType and InputType.TYPE_MASK_VARIATION
        return when (inputClass) {
            InputType.TYPE_CLASS_TEXT -> variation == InputType.TYPE_TEXT_VARIATION_PASSWORD ||
                variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD ||
                variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD
            InputType.TYPE_CLASS_NUMBER ->
                variation == InputType.TYPE_NUMBER_VARIATION_PASSWORD
            else -> false
        }
    }

    private fun selectAll(field: EditText) {
        val length = field.text?.length ?: return
        field.setSelection(0, length)
    }

    private fun copySelection(field: EditText) {
        if (isSecureField(field)) return
        val editable = field.text ?: return
        val (start, end) = selectionBounds(field, editable.length)
        if (start == end) return
        val selected = editable.subSequence(start, end).toString()
        val clipboard = activity.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
        AnwarClipboardGuard.copy(activity, selected)
    }

    private fun cutSelection(field: EditText) {
        if (isSecureField(field)) return
        val editable = field.text ?: return
        val (start, end) = selectionBounds(field, editable.length)
        if (start == end) return
        copySelection(field)
        editable.delete(start, end)
        field.setSelection(start.coerceAtMost(editable.length))
    }

    private fun pasteClipboard(field: EditText) {
        if (isSecureField(field)) return
        val clipboard = activity.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
        val clip = clipboard.primaryClip ?: return
        if (clip.itemCount == 0) return
        val pasted = runCatching {
            clip.getItemAt(0).coerceToText(activity)?.toString()
        }.getOrNull() ?: return
        if (pasted.isEmpty() || pasted.length > 50_000) return
        insert(field, pasted)
    }

    private fun moveCursor(field: EditText, direction: Int) {
        val editable = field.text ?: return
        val length = editable.length
        val rawStart = field.selectionStart.takeIf { it >= 0 } ?: length
        val rawEnd = field.selectionEnd.takeIf { it >= 0 } ?: rawStart
        val cursor = if (rawStart != rawEnd) {
            if (direction < 0) minOf(rawStart, rawEnd) else maxOf(rawStart, rawEnd)
        } else rawStart.coerceIn(0, length)
        val next = when {
            direction < 0 && cursor > 0 -> Character.offsetByCodePoints(editable, cursor, -1)
            direction > 0 && cursor < length -> Character.offsetByCodePoints(editable, cursor, 1)
            else -> cursor
        }
        field.setSelection(next.coerceIn(0, length))
    }

    private fun insertPair(field: EditText, opening: String, closing: String) {
        val editable = field.text ?: return
        val (start, end) = selectionBounds(field, editable.length)
        editable.replace(start, end, opening + closing)
        field.setSelection((start + opening.length).coerceIn(0, editable.length))
        field.requestFocus()
    }

    private fun keyRow(
        field: EditText,
        labels: List<String>,
        emphasized: Boolean = false,
        compact: Boolean = false,
        onKey: (String) -> Unit
    ): View {
        val row = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            // The Arabic letter strings are authored in their familiar physical
            // left-to-right display order; do not reverse the row in this LTR view.
            layoutDirection = View.LAYOUT_DIRECTION_LTR
        }
        labels.forEach { label ->
            row.addView(
                key(field, label, emphasized, compact) { onKey(label) },
                weighted(1f, if (compact) 32 else if (emphasized) 54 else 40)
            )
        }
        return row
    }

    private fun key(
        field: EditText,
        label: String,
        emphasized: Boolean = false,
        compact: Boolean = false,
        action: () -> Unit
    ): TextView = AnwarKeyboardKeyView(activity).apply {
        text = label
        gravity = Gravity.CENTER
        textSize = if (emphasized) 24f else if (label.length > 2) if (compact) 10f else 11f else if (compact) 14f else 16f
        typeface = android.graphics.Typeface.create(
            "sans-serif",
            if (emphasized) android.graphics.Typeface.BOLD else android.graphics.Typeface.NORMAL
        )
        setTextColor(if (emphasized) Color.rgb(17, 24, 39) else Color.rgb(29, 42, 56))
        isClickable = true
        isFocusable = false
        minHeight = dp(if (compact) 30 else if (emphasized) 46 else 40)
        setPadding(dp(if (compact) 1 else 2), dp(if (compact) 1 else 3), dp(if (compact) 1 else 2), dp(if (compact) 1 else 3))
        background = GradientDrawable().apply {
            setColor(if (emphasized) Color.rgb(211, 221, 234) else Color.WHITE)
            cornerRadius = dp(7).toFloat()
            setStroke(
                dp(if (emphasized) 2 else 1),
                if (emphasized) Color.rgb(103, 119, 140) else Color.rgb(218, 224, 231)
            )
        }
        setOnClickListener { performProtectedKeyAction(field, this, action) }
    }

    private fun selectionBounds(field: EditText, length: Int): Pair<Int, Int> =
        normalizedAnwarSelectionBounds(field.selectionStart, field.selectionEnd, length)

    private fun insert(field: EditText, value: String) {
        val editable = field.text ?: return
        val (start, end) = selectionBounds(field, editable.length)
        editable.replace(start, end, value)
        val cursor = (start + value.length).coerceIn(0, editable.length)
        field.setSelection(cursor)
        field.requestFocus()
    }

    private fun delete(field: EditText) {
        val editable = field.text ?: return
        val (start, end) = selectionBounds(field, editable.length)
        if (start != end) {
            editable.delete(start, end)
            field.setSelection(start.coerceAtMost(editable.length))
            return
        }
        if (start <= 0) return
        val previous = Character.offsetByCodePoints(editable, start, -1)
        editable.delete(previous, start)
        field.setSelection(previous.coerceAtMost(editable.length))
    }

    private fun installPanelMonitor(
        window: PopupWindow,
        field: EditText,
        panel: View,
        seal: String,
        attemptsRemaining: Int = 10
    ) {
        // PopupWindow.showAtLocation() schedules attachment through Android's
        // window manager. Do not interpret the expected pre-attachment frame
        // as tampering; install the monitor only after the panel is attached.
        panel.post {
            if (popup !== window || !window.isShowing ||
                activePanel !== panel || panelSeal != seal
            ) return@post

            if (!panel.isAttachedToWindow || !panel.viewTreeObserver.isAlive) {
                if (attemptsRemaining > 0) {
                    panel.postDelayed(
                        { installPanelMonitor(window, field, panel, seal, attemptsRemaining - 1) },
                        16L
                    )
                } else {
                    failClosed(field)
                }
                return@post
            }

            val observer = panel.viewTreeObserver
            val listener = object : ViewTreeObserver.OnGlobalLayoutListener {
                override fun onGlobalLayout() {
                    if (popup !== window || !window.isShowing || activePanel !== panel) return

                    // Global-layout callbacks are not proof that the editor's
                    // focus changed maliciously. Only the sealed key tree is
                    // monitored here; focus, signer and field trust are checked
                    // synchronously again before any key can modify text.
                    if (!AnwarKeyboardDefense.verifyPanelStructure(activePanel, panelSeal)) {
                        failClosed(field)
                    }
                }
            }
            panelMonitor = observer to listener
            observer.addOnGlobalLayoutListener(listener)

            if (!AnwarKeyboardDefense.verifyPanelStructure(panel, seal)) {
                failClosed(field)
            }
        }
    }

    private fun removePanelMonitor() {
        val monitor = panelMonitor ?: return
        if (monitor.first.isAlive) monitor.first.removeOnGlobalLayoutListener(monitor.second)
        panelMonitor = null
    }

    private fun performProtectedKeyAction(
        field: EditText,
        key: AnwarKeyboardKeyView,
        action: () -> Unit
    ) {
        val panel = activePanel
        if (!AnwarKeyboardDefense.verifyKeyAction(
                activity, field, activeField, panel, panelSeal, key
            )
        ) {
            failClosed(field)
            return
        }
        action()
    }

    private fun failClosed(field: EditText? = null) {
        hide()
        activeField = null
        field?.clearFocus()
        AnwarKeyboardDefense.reportIntegrityFailure(activity)
    }

    private fun weighted(weight: Float, heightDp: Int = 40) =
        LinearLayout.LayoutParams(0, dp(heightDp), weight).apply {
            marginStart = dp(2)
            marginEnd = dp(2)
        }

    private fun rowParams() = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT
    ).apply {
        topMargin = dp(3)
        bottomMargin = dp(3)
    }

    private fun dp(value: Int): Int =
        (value * activity.resources.displayMetrics.density + 0.5f).toInt()
}


/**
 * Bounded, in-memory editing history. It stores only ordinary text fields,
 * never password inputs, and never writes snapshots to disk or diagnostics.
 */
private class AnwarKeyboardEditHistory(private val field: EditText) {
    private data class Snapshot(
        val text: String,
        val selectionStart: Int,
        val selectionEnd: Int
    )

    private val undoStack = ArrayDeque<Snapshot>()
    private val redoStack = ArrayDeque<Snapshot>()
    private var restoring = false
    private var pendingBefore: Snapshot? = null
    private var lastSnapshot = capture()

    val watcher = object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {
            if (!restoring) pendingBefore = capture()
        }

        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit

        override fun afterTextChanged(s: Editable?) {
            if (restoring) return
            val before = pendingBefore ?: lastSnapshot
            val after = capture()
            if (before.text != after.text) {
                if (before.text.length <= MAX_SNAPSHOT_CHARS &&
                    after.text.length <= MAX_SNAPSHOT_CHARS
                ) {
                    addBounded(undoStack, before)
                    redoStack.clear()
                } else {
                    undoStack.clear()
                    redoStack.clear()
                }
            }
            lastSnapshot = after
            pendingBefore = null
        }
    }

    fun undo(): Boolean {
        if (undoStack.isEmpty()) return false
        addBounded(redoStack, capture())
        restore(undoStack.removeLast())
        return true
    }

    fun redo(): Boolean {
        if (redoStack.isEmpty()) return false
        addBounded(undoStack, capture())
        restore(redoStack.removeLast())
        return true
    }

    private fun capture(): Snapshot {
        val text = field.text?.toString().orEmpty()
        val (start, end) = normalizedAnwarSelectionBounds(
            field.selectionStart,
            field.selectionEnd,
            text.length
        )
        return Snapshot(text, start, end)
    }

    private fun restore(snapshot: Snapshot) {
        restoring = true
        try {
            field.setText(snapshot.text)
            val start = snapshot.selectionStart.coerceIn(0, field.text.length)
            val end = snapshot.selectionEnd.coerceIn(0, field.text.length)
            field.setSelection(minOf(start, end), maxOf(start, end))
        } finally {
            restoring = false
        }
        lastSnapshot = capture()
        pendingBefore = null
    }

    private fun addBounded(stack: ArrayDeque<Snapshot>, snapshot: Snapshot) {
        stack.addLast(snapshot)
        while (stack.size > MAX_HISTORY_STEPS) stack.removeFirst()
    }

    private companion object {
        const val MAX_HISTORY_STEPS = 16
        const val MAX_SNAPSHOT_CHARS = 64_000
    }
}

/** Compact native keyboard glyph used by the editor and adhkar toolbars. */
internal class AnwarKeyboardGlyphView(
    context: Context,
    private val tint: Int
) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = tint
        style = Paint.Style.STROKE
        strokeWidth = 1.8f
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val unit = minOf(width, height).toFloat() * 0.82f / 24f
        if (unit <= 0f) return
        canvas.save()
        canvas.translate((width - 24f * unit) / 2f, (height - 24f * unit) / 2f)
        canvas.scale(unit, unit)
        canvas.drawRoundRect(RectF(2.5f, 5f, 21.5f, 19f), 2.3f, 2.3f, paint)
        for (y in listOf(9f, 12.5f)) {
            for (x in listOf(6f, 10f, 14f, 18f)) {
                canvas.drawCircle(x, y, 0.65f, paint)
            }
        }
        canvas.drawLine(8f, 16.5f, 16f, 16.5f, paint)
        canvas.restore()
    }
}

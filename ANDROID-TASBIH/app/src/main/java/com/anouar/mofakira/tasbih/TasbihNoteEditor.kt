package com.anouar.mofakira.tasbih

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.weight
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.FormatBold
import androidx.compose.material.icons.filled.FormatListBulleted
import androidx.compose.material.icons.filled.Keyboard
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Redo
import androidx.compose.material.icons.filled.Undo
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.input.TextRange
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** A focused white writing surface; the draft is encrypted locally with Android Keystore. */
private class TasbihNoteStore(context: Context) {
    private val preferences = context.applicationContext.getSharedPreferences(
        "tasbihatak_private_note",
        Context.MODE_PRIVATE
    )

    fun load(): String {
        val ivText = preferences.getString("iv", null) ?: return ""
        val payloadText = preferences.getString("payload", null) ?: return ""
        return runCatching {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                Cipher.DECRYPT_MODE,
                getOrCreateKey(),
                GCMParameterSpec(128, Base64.decode(ivText, Base64.NO_WRAP))
            )
            String(cipher.doFinal(Base64.decode(payloadText, Base64.NO_WRAP)), Charsets.UTF_8)
        }.getOrDefault("")
    }

    fun save(value: String) {
        runCatching {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
            val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
            preferences.edit()
                .putString("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
                .putString("payload", Base64.encodeToString(encrypted, Base64.NO_WRAP))
                .apply()
        }
    }

    private fun getOrCreateKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (keyStore.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build()
        )
        return generator.generateKey()
    }

    private companion object {
        const val KEY_ALIAS = "tasbihatak.note.aes"
    }
}

@Composable
internal fun TasbihNoteEditor(onClose: () -> Unit) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val store = remember(context) { TasbihNoteStore(context) }
    var value by remember(store) { mutableStateOf(TextFieldValue(store.load())) }
    var history by remember(store) { mutableStateOf(listOf(value)) }
    var historyIndex by remember(store) { mutableIntStateOf(0) }
    var bold by remember { mutableStateOf(false) }
    var textColor by remember { mutableStateOf(Color(0xFF202522)) }
    var paletteExpanded by remember { mutableStateOf(false) }
    val focusRequester = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current

    fun updateValue(next: TextFieldValue) {
        if (next.text != value.text) {
            history = history.take(historyIndex + 1) + next
            historyIndex = history.lastIndex
        }
        value = next
    }

    fun closeAndSave() {
        store.save(value.text)
        keyboard?.hide()
        onClose()
    }

    LaunchedEffect(value.text) {
        delay(250L)
        store.save(value.text)
    }
    LaunchedEffect(Unit) {
        delay(180L)
        focusRequester.requestFocus()
        keyboard?.show()
    }
    BackHandler(onBack = { closeAndSave() })

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.White)
            .statusBarsPadding()
            .navigationBarsPadding(),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(54.dp)
                .background(Color(0xFFFCFCFC))
                .border(0.5.dp, Color(0xFFE8EAE8), androidx.compose.foundation.shape.RoundedCornerShape(0.dp))
                .padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = { closeAndSave() }, modifier = Modifier.size(48.dp)) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "رجوع", tint = Color(0xFF174F3B))
            }
            Spacer(Modifier.weight(1f))
            IconButton(
                onClick = {
                    if (historyIndex > 0) {
                        historyIndex -= 1
                        value = history[historyIndex]
                    }
                },
                enabled = historyIndex > 0,
                modifier = Modifier.size(44.dp)
            ) {
                Icon(Icons.Default.Undo, contentDescription = "تراجع", tint = if (historyIndex > 0) Color(0xFF174F3B) else Color.LightGray)
            }
            IconButton(
                onClick = {
                    if (historyIndex < history.lastIndex) {
                        historyIndex += 1
                        value = history[historyIndex]
                    }
                },
                enabled = historyIndex < history.lastIndex,
                modifier = Modifier.size(44.dp)
            ) {
                Icon(Icons.Default.Redo, contentDescription = "إعادة", tint = if (historyIndex < history.lastIndex) Color(0xFF174F3B) else Color.LightGray)
            }
            IconButton(onClick = { closeAndSave() }, modifier = Modifier.size(48.dp)) {
                Icon(Icons.Default.Check, contentDescription = "حفظ وإغلاق", tint = Color(0xFF17634D))
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .background(Color.White)
                .padding(horizontal = 20.dp, vertical = 18.dp),
            contentAlignment = Alignment.TopStart
        ) {
            BasicTextField(
                value = value,
                onValueChange = ::updateValue,
                modifier = Modifier
                    .fillMaxSize()
                    .focusRequester(focusRequester),
                textStyle = TextStyle(
                    color = textColor,
                    fontSize = 19.sp,
                    lineHeight = 32.sp,
                    fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal,
                    fontFamily = FontFamily.SansSerif,
                    textAlign = TextAlign.Start
                ),
                cursorBrush = SolidColor(Color(0xFF17634D)),
                decorationBox = { innerTextField -> innerTextField() }
            )
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(58.dp)
                .background(Color(0xFFFAFAFA))
                .border(0.5.dp, Color(0xFFE8EAE8), androidx.compose.foundation.shape.RoundedCornerShape(0.dp))
                .padding(horizontal = 8.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(
                onClick = {
                    focusRequester.requestFocus()
                    keyboard?.show()
                },
                modifier = Modifier.size(48.dp)
            ) {
                Icon(Icons.Default.Keyboard, contentDescription = "إظهار لوحة المفاتيح", tint = Color(0xFF174F3B))
            }
            IconButton(onClick = { bold = !bold }, modifier = Modifier.size(48.dp)) {
                Icon(Icons.Default.FormatBold, contentDescription = "خط عريض", tint = if (bold) Color(0xFFB58A43) else Color(0xFF174F3B))
            }
            Box {
                IconButton(onClick = { paletteExpanded = true }, modifier = Modifier.size(48.dp)) {
                    Icon(Icons.Default.Palette, contentDescription = "لون الكتابة", tint = Color(0xFF174F3B))
                }
                DropdownMenu(expanded = paletteExpanded, onDismissRequest = { paletteExpanded = false }) {
                    listOf(
                        Color(0xFF202522),
                        Color(0xFF17634D),
                        Color(0xFF244B78),
                        Color(0xFF8A3542),
                        Color(0xFF805D2A)
                    ).forEach { color ->
                        DropdownMenuItem(
                            text = {
                                Box(
                                    modifier = Modifier
                                        .size(24.dp)
                                        .background(color, CircleShape)
                                        .border(1.dp, Color(0xFFB7B7B7), CircleShape)
                                )
                            },
                            onClick = {
                                textColor = color
                                paletteExpanded = false
                            }
                        )
                    }
                }
            }
            IconButton(
                onClick = {
                    val cursor = value.selection.start.coerceIn(0, value.text.length)
                    val lineStart = value.text.lastIndexOf('\n', (cursor - 1).coerceAtLeast(0)) + 1
                    val updated = value.text.substring(0, lineStart) + "• " + value.text.substring(lineStart)
                    updateValue(TextFieldValue(updated, TextRange(cursor + 2)))
                    focusRequester.requestFocus()
                    keyboard?.show()
                },
                modifier = Modifier.size(48.dp)
            ) {
                Icon(Icons.Default.FormatListBulleted, contentDescription = "قائمة نقطية", tint = Color(0xFF174F3B))
            }
        }
    }
}

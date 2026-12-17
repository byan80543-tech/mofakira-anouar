package com.anwar.mofakira

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.anwar.anwarx.MainActivity as AnouarXReaderActivity

/**
 * Native Android is the primary application experience in every build variant.
 *
 * The packaged web experience remains available only as an explicit compatibility
 * destination while individual features continue moving to native screens.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.rgb(9, 38, 77)
        window.navigationBarColor = Color.rgb(9, 38, 77)
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL

        setContent {
            AnwarNativeTheme {
                NativeHomeScreen(
                    onOpenNotebook = { open(NativeNotebookActivity::class.java) },
                    onOpenPrayer = { open(NativePrayerActivity::class.java) },
                    onOpenAudio = {
                        startActivity(
                            Intent(this, NativeAudioActivity::class.java)
                                .putExtra(
                                    NativeAudioActivity.EXTRA_MODE,
                                    NativeAudioActivity.MODE_QURAN
                                )
                        )
                    },
                    onOpenTasbih = { open(NativeTasbihActivity::class.java) },
                    onOpenAdhkar = { open(NativeAdhkarActivity::class.java) },
                    onOpenPdfLibrary = { open(NativePdfLibraryActivity::class.java) },
                    onOpenAnouarX = { open(AnouarXReaderActivity::class.java) },
                    onOpenNativeWriting = {
                        startActivity(
                            Intent(this, NativeNotebookActivity::class.java)
                                .putExtra(NativeNotebookActivity.EXTRA_OPEN_NEW_POEM, true)
                        )
                    },
                    onOpenProsodyClock = { open(NativeProsodyClockActivity::class.java) },
                    onOpenFullExperience = { open(LegacyWebActivity::class.java) }
                )
            }
        }
    }

    private fun open(destination: Class<out Activity>) {
        startActivity(Intent(this, destination))
    }
}

package com.anwar.mofakira

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
internal fun NativeBuildFingerprintCard(
    fingerprint: NativeBuildFingerprint?,
    onCopy: (String, String) -> Unit,
    onOpenLink: (String) -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = AnwarPalette.Surface,
        border = androidx.compose.foundation.BorderStroke(1.dp, AnwarPalette.Border),
        shadowElevation = 1.dp
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                FingerprintSealMark()
                Column(
                    modifier = Modifier.padding(start = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Text(
                        text = "ختم أنوار الرقمي",
                        color = AnwarPalette.PrimaryDark,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "هوية أصلية وبصمة محسوبة من الحزمة المثبتة",
                        color = AnwarPalette.Muted,
                        fontSize = 11.sp
                    )
                }
                Spacer(Modifier.weight(1f))
                Text(
                    text = "SHA-256",
                    color = AnwarPalette.Primary,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            }

            if (fingerprint == null) {
                Text(
                    text = "بصمة الإصدار الرقمية",
                    color = AnwarPalette.PrimaryDark,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp
                )
                Text(
                    text = "تُحسب هوية الحزمة المثبتة عند فتح هذه الصفحة.",
                    color = AnwarPalette.Muted,
                    fontSize = 12.sp
                )
            } else {
                FingerprintValue("بصمة ملف APK المثبت", fingerprint.apkSha256)
                FingerprintValue("بصمة شهادة توقيع APK", fingerprint.signingCertificateSha256)
                FingerprintValue("التزام المصدر", fingerprint.sourceRevision)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ProjectInfoAction(
                        label = "نسخ بصمة الإصدار",
                        onClick = { onCopy("بصمة مفكرة أنوار الرقمية", fingerprint.asCopyText()) },
                        emphasized = true
                    )
                    fingerprint.workflowRunUrl?.let { runUrl ->
                        ProjectInfoAction(
                            label = "سجل البناء",
                            onClick = { onOpenLink(runUrl) }
                        )
                    }
                }
                Text(
                    text = "يرتبط هذا الختم بملف التطبيق المثبت وشهادة توقيعه والتزام مصدره وسجل البناء المحدد.",
                    color = AnwarPalette.Muted,
                    fontSize = 11.sp,
                    lineHeight = 17.sp
                )
            }
        }
    }
}

@Composable
private fun FingerprintValue(label: String, value: String) {
    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Text(
            text = label,
            color = AnwarPalette.PrimaryDark,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold
        )
        Text(
            text = value,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(AnwarPalette.SurfaceVariant)
                .padding(8.dp),
            color = AnwarPalette.Ink,
            fontFamily = FontFamily.Monospace,
            fontSize = 9.sp,
            lineHeight = 14.sp
        )
    }
}

@Composable
private fun FingerprintSealMark() {
    Canvas(Modifier.size(48.dp)) {
        val w = size.width
        val h = size.height
        val ink = Color(0xFF006233)
        val gold = Color(0xFFD5AF61)
        val lineWidth = 1.65.dp.toPx()
        val curves = listOf(
            Path().apply {
                moveTo(w * 0.50f, h * 0.08f)
                cubicTo(w * 0.25f, h * 0.08f, w * 0.10f, h * 0.26f, w * 0.10f, h * 0.48f)
                cubicTo(w * 0.10f, h * 0.72f, w * 0.26f, h * 0.91f, w * 0.43f, h * 0.93f)
            },
            Path().apply {
                moveTo(w * 0.50f, h * 0.17f)
                cubicTo(w * 0.31f, h * 0.17f, w * 0.19f, h * 0.31f, w * 0.19f, h * 0.49f)
                cubicTo(w * 0.19f, h * 0.68f, w * 0.32f, h * 0.81f, w * 0.46f, h * 0.84f)
            },
            Path().apply {
                moveTo(w * 0.50f, h * 0.25f)
                cubicTo(w * 0.36f, h * 0.25f, w * 0.27f, h * 0.36f, w * 0.27f, h * 0.50f)
                cubicTo(w * 0.27f, h * 0.63f, w * 0.36f, h * 0.73f, w * 0.49f, h * 0.75f)
            },
            Path().apply {
                moveTo(w * 0.50f, h * 0.33f)
                cubicTo(w * 0.41f, h * 0.33f, w * 0.35f, h * 0.40f, w * 0.35f, h * 0.50f)
                cubicTo(w * 0.35f, h * 0.60f, w * 0.42f, h * 0.66f, w * 0.52f, h * 0.67f)
            },
            Path().apply {
                moveTo(w * 0.50f, h * 0.08f)
                cubicTo(w * 0.75f, h * 0.08f, w * 0.90f, h * 0.26f, w * 0.90f, h * 0.48f)
                cubicTo(w * 0.90f, h * 0.58f, w * 0.84f, h * 0.66f, w * 0.79f, h * 0.70f)
            },
            Path().apply {
                moveTo(w * 0.50f, h * 0.17f)
                cubicTo(w * 0.69f, h * 0.17f, w * 0.81f, h * 0.31f, w * 0.81f, h * 0.49f)
                cubicTo(w * 0.81f, h * 0.55f, w * 0.78f, h * 0.60f, w * 0.75f, h * 0.63f)
            },
            Path().apply {
                moveTo(w * 0.50f, h * 0.25f)
                cubicTo(w * 0.64f, h * 0.25f, w * 0.73f, h * 0.36f, w * 0.73f, h * 0.50f)
                cubicTo(w * 0.73f, h * 0.53f, w * 0.72f, h * 0.56f, w * 0.69f, h * 0.59f)
            }
        )
        curves.forEachIndexed { index, path ->
            drawPath(
                path = path,
                color = if (index == 3) gold else ink,
                style = Stroke(width = lineWidth, cap = StrokeCap.Round)
            )
        }
    }
}

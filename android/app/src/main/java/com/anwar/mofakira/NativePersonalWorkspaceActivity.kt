package com.anwar.mofakira

import android.content.Intent
import android.os.Bundle
import android.view.View
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

class NativePersonalWorkspaceActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val page = intent.getStringExtra(EXTRA_PAGE) ?: PAGE_KNOWLEDGE
        window.statusBarColor = AnwarAndroidPalette.PrimaryDark
        window.navigationBarColor = AnwarAndroidPalette.Background
        window.decorView.layoutDirection = View.LAYOUT_DIRECTION_RTL
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR

        setContent {
            AnwarNativeTheme {
                NativePersonalWorkspaceScreen(
                    page = page,
                    onBack = { finish() },
                    onPrimaryAction = { openNotebookFor(page) }
                )
            }
        }
    }

    private fun openNotebookFor(page: String) {
        if (page == PAGE_AUTOMATION) {
            startActivity(Intent(this, NativeLocalAutomationActivity::class.java))
            finish()
            return
        }
        val destination = Intent(this, NativeNotebookActivity::class.java)
        when (page) {
            PAGE_KNOWLEDGE -> destination.putExtra(NativeNotebookActivity.EXTRA_OPEN_SEARCH_AFTER_AUTH, true)
            PAGE_BACKUP -> destination.putExtra(NativeNotebookActivity.EXTRA_OPEN_ENCRYPTED_BACKUP_MENU, true)
            PAGE_SYNC -> destination.putExtra(NativeNotebookActivity.EXTRA_OPEN_DEVICE_TRANSFER_AFTER_AUTH, true)
            PAGE_PUBLISHING -> destination.putExtra(NativeNotebookActivity.EXTRA_OPEN_BOOK_EXPORT_OPTIONS, true)
            else -> return
        }
        startActivity(destination)
        finish()
    }

    companion object {
        const val EXTRA_PAGE = "com.anwar.mofakira.extra.PERSONAL_WORKSPACE_PAGE"
        const val PAGE_KNOWLEDGE = "knowledge"
        const val PAGE_BACKUP = "backup"
        const val PAGE_SYNC = "sync"
        const val PAGE_AUTOMATION = "automation"
        const val PAGE_PUBLISHING = "publishing"
    }
}

private data class PersonalWorkspaceSection(
    val title: String,
    val detail: String
)

private data class PersonalWorkspaceCopy(
    val title: String,
    val subtitle: String,
    val status: String,
    val actionLabel: String?,
    val sections: List<PersonalWorkspaceSection>,
    val implementationNote: String
)

private fun workspaceCopy(page: String): PersonalWorkspaceCopy = when (page) {
    NativePersonalWorkspaceActivity.PAGE_BACKUP -> PersonalWorkspaceCopy(
        title = "الحماية والنسخ المشفر",
        subtitle = "إدارة النسخ الاحتياطية واستعادة الأعمال مع الحفاظ على الأصل.",
        status = "متاح الآن",
        actionLabel = "إدارة النسخ المشفرة",
        sections = listOf(
            PersonalWorkspaceSection(
                "نسخة إنقاذ مشفرة",
                "تُنشأ على الجهاز بعبارة مرور مستقلة، ثم تُفك وتُراجع بصماتها قبل استيراد أي عمل."
            ),
            PersonalWorkspaceSection(
                "حماية قبل الاستبدال",
                "يحفظ التطبيق النسخة المشفرة السابقة ويتحقق منها قبل تثبيت التغيير الجديد."
            ),
            PersonalWorkspaceSection(
                "استعادة آمنة",
                "يمكن دمج الأعمال أو استبدالها بعد التحقق، مع إبقاء النسخة الأصلية عند إلغاء العملية."
            )
        ),
        implementationNote = "هذه الصفحة تفتح مسار النسخ والاستعادة الموجود داخل الخزنة الأصلية بعد تحقق قفل Android."
    )
    NativePersonalWorkspaceActivity.PAGE_SYNC -> PersonalWorkspaceCopy(
        title = "المزامنة المباشرة بين الأجهزة",
        subtitle = "نقل مشفر اختياري بين أجهزتك دون حساب أو خادم وسيط.",
        status = "متاح الآن — نقل مشفر يدوي",
        actionLabel = "إرسال نسخة مشفرة إلى جهاز آخر",
        sections = listOf(
            PersonalWorkspaceSection(
                "مشاركة مشفرة بموافقتك",
                "أنشئ أرشيفاً مشفراً وشاركه عبر أداة المشاركة في Android إلى جهازك الآخر؛ لا يوجد اتصال تلقائي."
            ),
            PersonalWorkspaceSection(
                "تشفير قبل المشاركة",
                "تُحمى النسخة بعبارة مرور مستقلة باستخدام AES-256-GCM، ولا تُشارك كلمة المرور داخل الملف."
            ),
            PersonalWorkspaceSection(
                "استيراد ومراجعة",
                "على الجهاز الآخر اختر استيراد نسخة مشفرة من قسم الحماية، وأدخل عبارة المرور ثم قرر الدمج أو الاستبدال."
            ),
            PersonalWorkspaceSection(
                "نقل يختاره المستخدم",
                "لا خادم ولا حساب ولا مزامنة خلفية أو اكتشاف تلقائي للأجهزة؛ المشاركة تبدأ وتنتهي بقرارك."
            )
        ),
        implementationNote = "المنفذ حالياً هو نقل نسخة إنقاذ مشفرة يدوياً عبر Sharesheet الخاص بـ Android. هذه ليست مزامنة تلقائية ثنائية الاتجاه؛ يحتفظ كل جهاز بسجله إلى أن تستورد النسخة وتراجع الدمج بنفسك."
    )
    NativePersonalWorkspaceActivity.PAGE_AUTOMATION -> PersonalWorkspaceCopy(
        title = "الأتمتة والمهام المحلية",
        subtitle = "قواعد واضحة وحتمية تنفّذها المنظومة على الجهاز دون ذكاء اصطناعي.",
        status = "متاح الآن — تذكير يومي محلي",
        actionLabel = "ضبط التذكير اليومي",
        sections = listOf(
            PersonalWorkspaceSection(
                "موعد يومي",
                "حدد ساعة ودقيقة واحدة لتذكير يومي، ويُعاد احتساب موعده وفق المنطقة الزمنية المحلية."
            ),
            PersonalWorkspaceSection(
                "حفظ محمي",
                "يُحفظ وقت التذكير مشفراً بمفتاح Android Keystore؛ لا يحتاج إلى قراءة عناوين أعمالك أو محتواها."
            ),
            PersonalWorkspaceSection(
                "إشعار Android",
                "يظهر إشعار محلي عام عند موعد التذكير، ويفتح التطبيق عند الضغط عليه."
            ),
            PersonalWorkspaceSection(
                "تحكم كامل",
                "يمكنك إيقاف التذكير من الصفحة نفسها؛ يعاد ضبط الجدولة بعد إعادة التشغيل وتغيير الوقت والمنطقة الزمنية."
            )
        ),
        implementationNote = "هذه الدفعة تنفذ تذكيراً يومياً محلياً واحداً، لا محرك قواعد عامة أو أوامر متسلسلة. يعتمد توقيت الإشعار على قيود Android وتوفير الطاقة وإذن الإشعارات."
    )
    NativePersonalWorkspaceActivity.PAGE_PUBLISHING -> PersonalWorkspaceCopy(
        title = "التصدير والنشر",
        subtitle = "حوّل الأعمال إلى مخرجات قابلة للطباعة أو النقل مع فصلها عن نسخة الإنقاذ المشفرة.",
        status = "متاح الآن — PDF و EPUB ونسخة الإنقاذ",
        actionLabel = "فتح أدوات الكتب والتصدير",
        sections = listOf(
            PersonalWorkspaceSection(
                "كتاب PDF",
                "إنشاء كتاب من الأعمال المحفوظة مع إعدادات الصفحات والهوامش والطباعة."
            ),
            PersonalWorkspaceSection(
                "نسخة مشفرة محمولة",
                "تصدير واستيراد الأرشيف المحمي للتحويل بين الأجهزة مع التحقق من سلامته."
            ),
            PersonalWorkspaceSection(
                "كتاب EPUB عربي",
                "تصدير EPUB 3 بفهرس قابل للتنقل، واتجاه RTL، وتهريب آمن للنصوص العربية."
            ),
            PersonalWorkspaceSection(
                "مشاركة واعية",
                "تظل ملفات النشر المقروءة منفصلة عن الأرشيف المشفر، ويظهر تنبيه واضح قبل إخراج محتوى خاص."
            )
        ),
        implementationNote = "تتوفر الآن صيغتا PDF وEPUB، إضافة إلى نسخة الإنقاذ المشفرة. يُصدر EPUB النصوص العادية فقط ولا يضمّن HTML المحرر."
    )
    else -> PersonalWorkspaceCopy(
        title = "العقل الثاني",
        subtitle = "ابحث في أعمالك واربط الأفكار والوسوم داخل الخزنة المحلية.",
        status = "متاح الآن",
        actionLabel = "فتح العقل الثاني والبحث",
        sections = listOf(
            PersonalWorkspaceSection(
                "بحث محلي شامل",
                "يبحث في العنوان والنص والوسوم وعناوين الأعمال المرتبطة، ويدعم تطبيع أشكال الألف والتشكيل العربي."
            ),
            PersonalWorkspaceSection(
                "وسوم لكل عمل",
                "أضف حتى 12 وسمًا؛ تُحفظ مع العمل داخل السجل المشفر وتُستخدم مباشرة في البحث."
            ),
            PersonalWorkspaceSection(
                "روابط بين الأعمال",
                "اربط عملاً بأعمال أخرى وافتح الروابط المتبادلة يدوياً، مع إزالة الروابط اليتيمة عند حذف العمل."
            ),
            PersonalWorkspaceSection(
                "لا فهرس مكشوف",
                "لا يُنشأ ملف بحث نصي منفصل؛ البحث يجري على الأعمال بعد فتح الخزنة ويُمسح الاستعلام عند القفل."
            )
        ),
        implementationNote = "يفتح هذا القسم سجل الكتابة المحمي. البحث والوسوم والروابط تعمل على البيانات المحلية بعد تحقق Android."
    )
}

@Composable
private fun NativePersonalWorkspaceScreen(
    page: String,
    onBack: () -> Unit,
    onPrimaryAction: () -> Unit
) {
    val copy = workspaceCopy(page)
    val primary = Color(AnwarAndroidPalette.Primary)
    val surface = Color(AnwarAndroidPalette.Surface)
    val background = Color(AnwarAndroidPalette.Background)
    val text = Color(AnwarAndroidPalette.OnSurface)
    val muted = Color(AnwarAndroidPalette.Muted)
    val outline = Color(AnwarAndroidPalette.Outline)
    var detailsOpen by rememberSaveable { mutableStateOf(false) }

    Surface(modifier = Modifier.fillMaxSize(), color = background) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 17.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .clickable(onClick = onBack),
                    color = primary
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text("رجوع", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
                Spacer(Modifier.weight(1f))
                Text("مساحة أنوار الشخصية", color = text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            }

            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = surface,
                shape = RoundedCornerShape(22.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, outline)
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    horizontalAlignment = Alignment.Start
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        WorkspaceIcon(page, primary, Modifier.size(42.dp))
                        Spacer(Modifier.size(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(copy.title, color = text, fontSize = 21.sp, fontWeight = FontWeight.Bold)
                            Text(copy.subtitle, color = muted, fontSize = 13.sp, lineHeight = 19.sp)
                        }
                    }
                    StatusLabel(copy.status, primary, text)
                }
            }

            copy.sections.forEachIndexed { index, section ->
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = surface,
                    shape = RoundedCornerShape(16.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, outline)
                ) {
                    Row(
                        modifier = Modifier.padding(15.dp),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(11.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(28.dp)
                                .clip(CircleShape)
                                .background(Color(AnwarAndroidPalette.PrimaryContainer)),
                            contentAlignment = Alignment.Center
                        ) {
                            Text((index + 1).toString(), color = primary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(section.title, color = text, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                            Text(section.detail, color = muted, fontSize = 13.sp, lineHeight = 19.sp)
                        }
                    }
                }
            }

            Text(
                copy.implementationNote,
                color = muted,
                fontSize = 12.sp,
                lineHeight = 18.sp,
                modifier = Modifier.padding(horizontal = 4.dp)
            )

            if (copy.actionLabel != null) {
                Button(
                    onClick = onPrimaryAction,
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = primary)
                ) {
                    Text(copy.actionLabel, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                }
            } else {
                Button(
                    onClick = { detailsOpen = true },
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = primary)
                ) {
                    Text("عرض ضوابط التنفيذ والاختبار", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                }
            }
            Spacer(Modifier.height(8.dp))
        }
    }

    if (detailsOpen) {
        AlertDialog(
            onDismissRequest = { detailsOpen = false },
            title = { Text(copy.title, fontWeight = FontWeight.Bold) },
            text = { Text(copy.implementationNote, textAlign = TextAlign.Start, lineHeight = 21.sp) },
            confirmButton = {
                TextButton(onClick = { detailsOpen = false }) { Text("إغلاق") }
            }
        )
    }
}

@Composable
private fun StatusLabel(status: String, primary: Color, text: Color) {
    Surface(
        color = Color(AnwarAndroidPalette.PrimaryContainer),
        shape = RoundedCornerShape(50)
    ) {
        Text(
            status,
            color = primary,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp)
        )
    }
}

@Composable
private fun WorkspaceIcon(page: String, tint: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val stroke = Stroke(width = 1.8f)
        val w = size.width
        val h = size.height
        when (page) {
            NativePersonalWorkspaceActivity.PAGE_BACKUP -> {
                val shield = Path().apply {
                    moveTo(w * .5f, h * .08f)
                    lineTo(w * .86f, h * .22f)
                    lineTo(w * .82f, h * .58f)
                    cubicTo(w * .78f, h * .78f, w * .63f, h * .9f, w * .5f, h * .95f)
                    cubicTo(w * .37f, h * .9f, w * .22f, h * .78f, w * .18f, h * .58f)
                    lineTo(w * .14f, h * .22f)
                    close()
                }
                drawPath(shield, tint, style = stroke)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .32f, h * .52f), androidx.compose.ui.geometry.Offset(w * .45f, h * .65f), 2f)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .45f, h * .65f), androidx.compose.ui.geometry.Offset(w * .7f, h * .37f), 2f)
            }
            NativePersonalWorkspaceActivity.PAGE_SYNC -> {
                drawArc(tint, 35f, 285f, false, androidx.compose.ui.geometry.Offset(w * .12f, h * .12f), androidx.compose.ui.geometry.Size(w * .76f, h * .76f), style = stroke)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .74f, h * .15f), androidx.compose.ui.geometry.Offset(w * .89f, h * .17f), 2f)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .89f, h * .17f), androidx.compose.ui.geometry.Offset(w * .85f, h * .32f), 2f)
                drawArc(tint, 215f, 285f, false, androidx.compose.ui.geometry.Offset(w * .12f, h * .12f), androidx.compose.ui.geometry.Size(w * .76f, h * .76f), style = stroke)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .26f, h * .85f), androidx.compose.ui.geometry.Offset(w * .11f, h * .83f), 2f)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .11f, h * .83f), androidx.compose.ui.geometry.Offset(w * .15f, h * .68f), 2f)
            }
            NativePersonalWorkspaceActivity.PAGE_AUTOMATION -> {
                drawCircle(tint, w * .38f, style = stroke)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .5f, h * .22f), androidx.compose.ui.geometry.Offset(w * .5f, h * .5f), 2f)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .5f, h * .5f), androidx.compose.ui.geometry.Offset(w * .68f, h * .62f), 2f)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .5f, h * .03f), androidx.compose.ui.geometry.Offset(w * .5f, h * .13f), 2f)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .5f, h * .87f), androidx.compose.ui.geometry.Offset(w * .5f, h * .97f), 2f)
            }
            NativePersonalWorkspaceActivity.PAGE_PUBLISHING -> {
                val doc = Path().apply {
                    moveTo(w * .23f, h * .1f)
                    lineTo(w * .64f, h * .1f)
                    lineTo(w * .82f, h * .29f)
                    lineTo(w * .82f, h * .9f)
                    lineTo(w * .23f, h * .9f)
                    close()
                    moveTo(w * .64f, h * .1f)
                    lineTo(w * .64f, h * .29f)
                    lineTo(w * .82f, h * .29f)
                }
                drawPath(doc, tint, style = stroke)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .34f, h * .48f), androidx.compose.ui.geometry.Offset(w * .7f, h * .48f), 1.8f)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .34f, h * .63f), androidx.compose.ui.geometry.Offset(w * .7f, h * .63f), 1.8f)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .34f, h * .77f), androidx.compose.ui.geometry.Offset(w * .59f, h * .77f), 1.8f)
            }
            else -> {
                val page = Path().apply {
                    moveTo(w * .16f, h * .16f)
                    lineTo(w * .43f, h * .16f)
                    cubicTo(w * .57f, h * .16f, w * .66f, h * .22f, w * .68f, h * .28f)
                    lineTo(w * .68f, h * .86f)
                    cubicTo(w * .5f, h * .76f, w * .33f, h * .76f, w * .16f, h * .86f)
                    close()
                    moveTo(w * .68f, h * .28f)
                    cubicTo(w * .72f, h * .18f, w * .84f, h * .15f, w * .91f, h * .17f)
                    lineTo(w * .91f, h * .86f)
                    cubicTo(w * .82f, h * .79f, w * .74f, h * .78f, w * .68f, h * .86f)
                }
                drawPath(page, tint, style = stroke)
                drawLine(tint, androidx.compose.ui.geometry.Offset(w * .42f, h * .43f), androidx.compose.ui.geometry.Offset(w * .56f, h * .43f), 1.6f)
            }
        }
    }
}

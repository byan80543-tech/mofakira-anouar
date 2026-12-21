package com.anwar.mofakira

internal data class NativeProjectInfoLink(
    val label: String,
    val url: String
)

internal object NativeProjectInfoContent {
    const val PHONE_NUMBER = "+212 705 094 082"
    const val WHATSAPP_URL = "https://wa.me/212705094082"
    const val DIAL_URI = "tel:+212705094082"

    val arabicMessage = """
        مفكرة أنوار مشروع مستقل، صُمّم ليكون من بين الخيارات القوية في الخصوصية والتحصين، مع الاعتماد على العمل المحلي دون الحاجة إلى خادم خارجي لحفظ أعمالك. وتبقى أي مشاركة لخصوصيتك خارج الجهاز خاضعة لاختيارك أنت.

        يمكنك مساندة مفكرة أنوار ماديًا، ولو بالقليل؛ فما قد يبدو قليلًا عندك يعني لي الكثير ويساعدني على مواصلة التطوير.

        وإن لم تستطع، فلك كامل الحرية في استخدام المفكرة، ولن أحجب عنك أي أداة أو ميزة بسبب عدم مساهمتك، ولن أجعل حقوقك أو خصوصيتك رهينة الدفع.

        شكرًا لأنك اخترت مفكرة أنوار، وشكرًا أكبر لكل من يساند هذا الجهد ويمنحه فرصة للاستمرار.

        أنوار أومليلي
        صاحب ومطوّر مفكرة أنوار

        للاستفسار أو التواصل أو تقديم الدعم:
        واتساب واتصال: $PHONE_NUMBER
    """.trimIndent()

    val englishMessage = """
        Mofakira Anouar is an independent project, designed to be a strong option for privacy and security, relying on local operation without requiring an external server to store your work. Any sharing of your private information beyond your device remains entirely under your control.

        You can support Mofakira Anouar financially, even with a small contribution. What may seem like a little to you means a great deal to me and helps me continue developing the project.

        If you are unable to contribute, you are completely free to use the notebook. I will never withhold any tool or feature because you have not contributed, and I will never make your rights or privacy conditional on payment.

        Thank you for choosing Mofakira Anouar, and special thanks to everyone who supports this effort and gives it a chance to continue.

        Anouar Oumlili
        Founder and Developer of Mofakira Anouar

        For inquiries, contact, or support:
        WhatsApp and Phone: $PHONE_NUMBER
    """.trimIndent()

    val androidEvidence = listOf(
        "حفظ الأعمال الكتابية في تطبيق Android الأصلي يتم محليًا بصيغة مشفّرة باستخدام AES-256-GCM، ويحمي مفتاح AES-256 مخزن Android Keystore بوصفه مفتاحًا غير قابل للتصدير.",
        "يرتبط التحقق باسم مساحة التخزين، ويعيد التطبيق قراءة البيانات بعد الكتابة للتأكد من تطابقها؛ وعند فشل التحقق يحاول الرجوع إلى النسخة السابقة.",
        "الخزنة الخاصة تستخدم AES-GCM وPBKDF2-HMAC-SHA256 بعدد 600,000 دورة لاشتقاق مفتاح عبارة المرور.",
        "نقل نسخة الاستعادة إلى تطبيق AnouarX عملية منفصلة عن الحفظ المحلي؛ وتعذّر التطبيق المرافق أو فشل النقل لا يحوّل الحفظ المحلي المتحقق إلى فشل.",
        "اختبارات Android الآلية تتحقق من عدم ظهور عنوان العمل ونصه بصيغتهما المقروءة داخل سجل التخزين، ومن عدم قابلية تصدير مفتاح AES، ومن اكتشاف العبث بالبيانات المشفّرة.",
        "الاستخدام الأساسي للكتابة لا يحتاج إلى إنشاء حساب. وقد تتطلب خدمات المحتوى الصوتي والتحديثات اتصالًا بالإنترنت عند اختيار استخدامها.",
        "توثيق التطبيق الأصلي واختباراته منفصلان عن توثيق نسخة الويب وTWA؛ ولا تُنسب نتائج اختبار الويب إلى تطبيق Android."
    )

    val links = listOf(
        NativeProjectInfoLink(
            "شيفرة مخزن Android المشفّر",
            "https://github.com/byan80543-tech/mofakira-anouar/blob/main/android/app/src/main/java/com/anwar/mofakira/AnwarEncryptedStore.kt"
        ),
        NativeProjectInfoLink(
            "شيفرة الخزنة الخاصة",
            "https://github.com/byan80543-tech/mofakira-anouar/blob/main/android/app/src/main/java/com/anwar/mofakira/NativePrivateVaultStore.kt"
        ),
        NativeProjectInfoLink(
            "اختبارات أمان Android الأصلية",
            "https://github.com/byan80543-tech/mofakira-anouar/blob/main/android/app/src/androidTest/java/com/anwar/mofakira/NativeSecurityRuntimeInstrumentedTest.kt"
        ),
        NativeProjectInfoLink(
            "وثيقة ملكية المشروع",
            "https://github.com/byan80543-tech/mofakira-anouar/blob/main/OWNERSHIP-DECLARATION.md"
        )
    )
}

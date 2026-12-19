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
        "تشفير الأعمال المحلية باستخدام AES-256-GCM، مع حماية مفتاح AES-256 داخل Android Keystore كمفتاح غير قابل للتصدير.",
        "تحقق حفظ متكامل يعيد قراءة البيانات بعد الكتابة، ويربط سلامة السجل بمساحة التخزين، مع إدارة أجيال الاستعادة.",
        "خزنة خاصة تستخدم AES-GCM وPBKDF2-HMAC-SHA256 بعدد 600,000 دورة لاشتقاق مفتاح عبارة المرور.",
        "تكامل أصلي مع AnouarX لحفظ الوثائق واستعادتها عبر مسار Android مخصص، مع بقاء إدارة البيانات ومفاتيحها محلية.",
        "اختبارات أجهزة فعلية على Android API 35 تشمل التشفير، وسلامة البيانات، والاستعادة بين المفكرة وAnouarX، ومحرك العروض المعزول.",
        "تجربة الكتابة الأساسية محلية ولا تتطلب إنشاء حساب، وتبقى إدارة الأعمال الخاصة على جهاز المستخدم."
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
        ),
        NativeProjectInfoLink(
            "سجل الأدلة الرقمية وبصمات الإصدارات",
            "https://github.com/byan80543-tech/mofakira-anouar/blob/main/EVIDENCE.md"
        ),
        NativeProjectInfoLink(
            "الخصوصية والتحصين الرقمي",
            "https://mofakira-anouar.pages.dev/privacy-security.html"
        ),
        NativeProjectInfoLink(
            "سجلات بناء Android واختباراته",
            "https://github.com/byan80543-tech/mofakira-anouar/actions/workflows/build-anwar-android.yml"
        ),
        NativeProjectInfoLink(
            "سجل الأدلة الرقمية وبصمات الإصدارات",
            "https://github.com/byan80543-tech/mofakira-anouar/blob/main/EVIDENCE.md"
        ),
        NativeProjectInfoLink(
            "الخصوصية والتحصين الرقمي",
            "https://mofakira-anouar.pages.dev/privacy-security.html"
        ),
        NativeProjectInfoLink(
            "سجلات بناء Android واختباراته",
            "https://github.com/byan80543-tech/mofakira-anouar/actions/workflows/build-anwar-android.yml"
        )
    )
}

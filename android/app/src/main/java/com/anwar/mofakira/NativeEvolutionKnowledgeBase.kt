package com.anwar.mofakira

/**
 * Curated official learning references for the local evolution workspace.
 * These are study references, not bundled desktop executables.
 */
internal object NativeEvolutionKnowledgeBase {
    data class SoftwareReference(
        val name: String,
        val field: String,
        val lesson: String,
        val transferToAnouar: String,
        val officialUrl: String
    )
    data class LearningPath(
        val title: String,
        val sequence: List<String>,
        val outcome: String
    )
    data class Principle(val area: String, val title: String, val rule: String)

    val software = listOf(
        SoftwareReference("Android Developers — Jetpack Compose", "بناء الواجهات الأصلية", "تعلم تركيب الواجهة التصريحي والحالة ودورة الحياة وإدارة التفاعل.", "بناء النوافذ والبطاقات والأزرار بمكونات Android أصلية بدل واجهات الويب.", "https://developer.android.com/develop/ui/compose"),
        SoftwareReference("Material Design 3", "النظام البصري والتفاعلي", "مراجعة التسلسل البصري والألوان والحركة ومكونات الإدخال وإمكانية الوصول.", "توحيد الأزرار والحوار والمسافات والتباين مع الحفاظ على هوية مفكرة أنوار.", "https://m3.material.io/"),
        SoftwareReference("Android Security Best Practices", "أمن تطبيقات Android", "تقليل سطح الهجوم وحماية المكونات واستخدام واجهات المنصة الأمنية.", "مراجعة حدود التطبيق والصلاحيات والتخزين المحلي والتعامل مع الملفات.", "https://developer.android.com/privacy-and-security/security-best-practices"),
        SoftwareReference("OWASP MASVS", "اختبار أمن تطبيقات الهاتف", "استخدام متطلبات تحقق منظمة للتخزين والتشفير والمصادقة والشبكة والمنصة.", "تحويل التحصين إلى قائمة اختبارات قابلة للإعادة بدل الاكتفاء بتقييم نظري.", "https://mas.owasp.org/MASVS/"),
        SoftwareReference("NIST SP 800-38D", "التشفير الموثق AES-GCM", "فهم متطلبات GCM والوسم الموثق وإدارة IV وعدم إعادة استخدامه.", "مراجعة مخازن AnwarEncryptedStore واختبارات العبث وفشل فك التشفير.", "https://csrc.nist.gov/pubs/sp/800/38/d/final"),
        SoftwareReference("Android SystemClock", "هندسة الوقت والمؤقتات", "اختيار مصدر الزمن الصحيح للمدة المنقضية وعدم خلطه بوقت الحائط.", "تثبيت دقة المؤقتات والسبحة والساعات عند تغيير وقت الجهاز أو المنطقة.", "https://developer.android.com/reference/android/os/SystemClock"),
        SoftwareReference("Kotlin Coroutines", "التزامن والاستجابة", "فصل العمل الخلفي عن واجهة المستخدم وإلغاء المهام وإدارة الأخطاء.", "إبقاء الواجهة مستجيبة عند الفحص والحفظ والعمليات طويلة المدة.", "https://kotlinlang.org/docs/coroutines-overview.html"),
        SoftwareReference("Compose UI Testing", "اختبار التفاعل والواجهات", "اختبار ظهور العناصر والنقر والتنقل والحالة وإمكانية الوصول.", "التحقق من كل وجهة وأيقونة وحوار بدل الاكتفاء بنجاح الترجمة البرمجية.", "https://developer.android.com/develop/ui/compose/testing"),
        SoftwareReference("NIST SI Units", "الهندسة والقياس", "اعتماد وحدات محددة ومتسقة ومراجعة التحويلات والأبعاد.", "منع التباس وحدات الوقت والمسافة والقياسات في الأدوات والحسابات.", "https://www.nist.gov/pml/owm/metric-si/si-units"),
        SoftwareReference("NASA Glenn Research Center", "النمذجة والفيزياء التطبيقية", "صياغة الفرضيات والمتغيرات والنماذج ومقارنة النتائج بحدودها.", "تنظيم أفكار الابتكار في صورة نموذج قابل للاختبار لا نتيجة غير مثبتة.", "https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/")
    )

    val learningPaths = listOf(
        LearningPath("مسار الواجهة الأصلية", listOf("Compose", "Material 3", "الحالة ودورة الحياة", "اختبارات الواجهة", "اختبار RTL والأجهزة الصغيرة"), "واجهات Android متناسقة وقابلة للاستخدام والاختبار دون إدخال WebView."),
        LearningPath("مسار التحصين المحلي", listOf("حدود البيانات", "Android Keystore", "AES-GCM وAAD", "اختبارات العبث", "الترحيل والاستعادة"), "حفظ محلي موثق يرفض البيانات غير السليمة ولا يستبدلها عند فشل التحقق."),
        LearningPath("مسار الساعات", listOf("مصدر الزمن", "وقت الحائط مقابل الزمن المنقضي", "تغير المنطقة", "الحركة والرسم", "اختبارات إعادة التشغيل"), "ساعات واضحة ودقيقة لا يعتمد حسابها على سرعة الرسوم أو عدد الإطارات."),
        LearningPath("مسار الهندسة والابتكار", listOf("تعريف المسألة", "الوحدات والفرضيات", "النموذج", "الشروط الحدية", "التحقق المستقل"), "أفكار تتحول إلى تجارب قابلة للتكرار مع بيان التقريب وعدم اليقين.")
    )

    val principles = listOf(
        Principle("Security", "لا استبدال عند فشل التحقق", "احتفظ بالمصدر كما هو، واعزل النسخة المتضررة، ولا تكتب فوقها قبل نجاح فك التشفير والتحقق."),
        Principle("Security", "مفتاح غير قابل للتصدير", "احفظ مفاتيح التشفير داخل Android Keystore ولا تضعها في السجلات أو ملفات النسخ."),
        Principle("Security", "اختبار العبث", "عدّل ciphertext أو الوسم عمدًا وتأكد من رفض القراءة مع بقاء البيانات الأصلية."),
        Principle("Clocks", "اختيار ساعة القياس", "استخدم monotonic elapsed time للمدد، ووقت النظام لعرض التاريخ والوقت المدني."),
        Principle("Clocks", "فصل الحركة عن الحساب", "تظل القيمة الزمنية صحيحة حتى عند إيقاف الرسوم أو تقليل معدل الإطارات."),
        Principle("Design", "وضوح الفعل", "كل عنصر تفاعلي له اسم دلالي وأثر متوقع وحالة تركيز ونتيجة قابلة للاختبار."),
        Principle("Design", "هدف لمس مناسب", "اجعل أهداف اللمس مريحة، مع مراعاة الحد الإرشادي 48dp وإمكانات الوصول."),
        Principle("Engineering", "اتساق الأبعاد", "تحقق من الوحدات والأبعاد قبل قبول معادلة أو نتيجة عددية."),
        Principle("Engineering", "الفرضيات وحدود النموذج", "سجل ما يفترضه النموذج وما لا يستطيع تمثيله، ولا تعرض محاكاة على أنها قياس واقعي.")
    )
}

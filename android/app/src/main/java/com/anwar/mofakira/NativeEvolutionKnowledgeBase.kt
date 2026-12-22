package com.anwar.mofakira

/** Curated official learning references; links are opened only on user action. */
internal object NativeEvolutionKnowledgeBase {
    data class Reference(
        val name: String,
        val field: String,
        val lesson: String,
        val transferToAnouar: String,
        val officialUrl: String
    )
    data class LearningPath(val title: String, val sequence: List<String>, val outcome: String)
    data class Principle(val area: String, val title: String, val rule: String)

    val software = listOf(
        Reference("Android Developers", "هندسة Android الأصلية", "دورة حياة الأنشطة وواجهات Compose ومبادئ Material 3.", "بناء واجهات أصلية واختبار التنقل والحالات.", "https://developer.android.com/"),
        Reference("Material Design 3", "التصميم والتفاعل", "التدرج البصري والحركة والألوان وإمكانية الوصول.", "توحيد الأزرار والنوافذ والبطاقات مع نظام Android.", "https://m3.material.io/"),
        Reference("Jetpack Compose", "هندسة الواجهات", "الحالة وإعادة التركيب والاختبارات الدلالية.", "واجهات تفاعلية قابلة للفحص والاختبار.", "https://developer.android.com/compose"),
        Reference("Android Security", "الأمن والتشفير", "حدود الثقة وAndroid Keystore والتخزين الخاص.", "حماية المفكرة محليًا وتقليل البيانات المكشوفة.", "https://developer.android.com/privacy-and-security"),
        Reference("OWASP MASVS", "اختبار أمن تطبيقات الهاتف", "متطلبات التحقق والتخزين والتشفير والخصوصية.", "تحويل التحصين إلى اختبارات قابلة للتكرار.", "https://mas.owasp.org/MASVS/"),
        Reference("Kotlin", "لغة وهندسة البرمجيات", "سلامة الأنواع والتزامن ومعالجة الأخطاء.", "كتابة وحدات أصلية أوضح وأكثر أمانًا.", "https://kotlinlang.org/docs/home.html"),
        Reference("NASA Systems Engineering", "الهندسة والتحقق", "تحليل المتطلبات والمخاطر والتحقق والتصديق.", "ربط كل تطوير بهدف واختبار وقياس أثر.", "https://www.nasa.gov/reference/systems-engineering-handbook/"),
        Reference("NIST Cryptographic Standards", "علم التشفير", "المعايير والخوارزميات وإدارة المفاتيح.", "مراجعة الاختيارات التشفيرية وعدم ابتكار تشفير خاص.", "https://csrc.nist.gov/projects/cryptographic-standards-and-guidelines"),
        Reference("PhET Interactive Simulations", "الفيزياء والنمذجة", "التجريب وفهم المتغيرات والعلاقات الفيزيائية.", "بناء أدوات تعليمية أو محاكاة موثقة الفرضيات.", "https://phet.colorado.edu/"),
        Reference("Wolfram Demonstrations", "الرياضيات والهندسة", "استكشاف النماذج والمعادلات بصريًا.", "اختبار أفكار حسابية مع توثيق الوحدات والحدود.", "https://demonstrations.wolfram.com/")
    )

    val learningPaths = listOf(
        LearningPath("واجهة Android", listOf("Android Developers", "Material Design 3", "Jetpack Compose"), "مكونات أصلية واختبارات تفاعل وتوافق RTL."),
        LearningPath("الأمن المحلي", listOf("Android Security", "OWASP MASVS", "NIST"), "اختبارات تخزين وتشفير واستعادة دون كشف المحتوى."),
        LearningPath("الهندسة والابتكار", listOf("NASA Systems Engineering", "Kotlin", "PhET"), "متطلبات قابلة للقياس ونماذج واختبارات قابلة للتكرار.")
    )
    val principles = listOf(
        Principle("Security", "عدم تصدير المفاتيح", "استخدم Android Keystore ولا تضع الأسرار في السجلات أو الحزم التجريبية."),
        Principle("Security", "التحقق قبل الاستبدال", "لا تستبدل بيانات مشفرة لم ينجح فك تشفيرها والتحقق منها."),
        Principle("Clocks", "فصل الزمن عن الرسم", "احسب الوقت من مصدر مناسب ولا تجعل حركة الواجهة مصدرًا للحقيقة."),
        Principle("Clocks", "اختبار تغيّر الوقت", "اختبر المنطقة الزمنية وإعادة التشغيل والخلفية والاستئناف.")
    )
}

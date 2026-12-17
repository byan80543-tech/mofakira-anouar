package com.anwar.mofakira

internal data class NativeWritingToolCategory(
    val id: String,
    val title: String
)

internal data class NativeWritingTool(
    val id: String,
    val title: String,
    val category: String,
    val icon: String,
    val description: String,
    val mode: String,
    val command: String? = null,
    val value: String? = null,
    val href: String? = null
)

/**
 * Android counterpart of the web's reviewed internal tool catalogue.
 * The icon paths are copied from the canonical catalogue so the Android
 * renderer can draw the same glyphs as native Canvas paths.
 */
internal object NativeWritingToolCatalog {
    val categories = listOf(
        NativeWritingToolCategory("all", "كل الأدوات"),
        NativeWritingToolCategory("writing", "الكتابة والتحرير"),
        NativeWritingToolCategory("documents", "المستندات والصفحات"),
        NativeWritingToolCategory("arabic", "العربية واللغة"),
        NativeWritingToolCategory("poetry", "الأدب والشعر"),
        NativeWritingToolCategory("planning", "التنظيم والتخطيط"),
        NativeWritingToolCategory("math", "الحساب والعلوم"),
        NativeWritingToolCategory("convert", "التحويل والوحدات"),
        NativeWritingToolCategory("design", "التصميم والألوان"),
        NativeWritingToolCategory("developer", "البرمجة والويب"),
        NativeWritingToolCategory("privacy", "الأمن والخصوصية"),
        NativeWritingToolCategory("files", "الملفات والمستندات")
    )

    val tools = listOf(
        NativeWritingTool("date", "إدراج التاريخ", "writing", "calendar", "أدخل تاريخ اليوم بصيغة عربية.", "insert", null, null, null),
        NativeWritingTool("time", "إدراج الوقت", "writing", "clock", "أدخل الوقت المحلي الحالي.", "insert", null, null, null),
        NativeWritingTool("divider", "فاصل نصي", "writing", "separator", "أضف فاصلًا مرتبًا بين المقاطع.", "insert", null, null, null),
        NativeWritingTool("quote", "كتلة اقتباس", "writing", "quote", "أنشئ مساحة مستقلة للاقتباس.", "insert", null, null, null),
        NativeWritingTool("heading", "عنوان فرعي", "writing", "heading", "حوّل الفقرة الحالية إلى عنوان منسق داخل المستند.", "command", "formatBlock", "H2", null),
        NativeWritingTool("checklist", "قائمة تحقق", "planning", "checklist", "أضف بنودًا قابلة للمراجعة.", "insert", null, null, null),
        NativeWritingTool("bullets", "قائمة نقطية", "writing", "list", "حوّل الفقرة أو التحديد إلى قائمة نقطية أصلية قابلة للتحرير.", "command", "insertUnorderedList", null, null),
        NativeWritingTool("numbered", "قائمة مرقمة", "writing", "numbered", "حوّل الفقرة أو التحديد إلى قائمة مرقمة تلقائيًا.", "command", "insertOrderedList", null, null),
        NativeWritingTool("table", "جدول قابل للتحرير", "documents", "table", "أنشئ جدولًا بعدد صفوف وأعمدة تختاره، ثم حرر خلاياه داخل الورقة.", "custom", null, null, null),
        NativeWritingTool("footnote", "ملاحظة هامشية", "writing", "note", "أضف موضعًا لمصدر أو تعليق هامشي.", "insert", null, null, null),
        NativeWritingTool("pagebreak", "فاصل صفحة", "writing", "page", "افصل بين أجزاء العمل.", "insert", null, null, null),
        NativeWritingTool("poem-couplet", "بيت شعري", "poetry", "columns", "أدرج قالب صدر وعجز قابلًا للكتابة.", "insert", null, null, null),
        NativeWritingTool("prosody-meter", "الميزان العروضي", "poetry", "scale", "افحص الشطر والبيت والقصيدة في مختبر أنوار المحلي؛ لا تُرسل الأبيات إلى خادم.", "page", null, null, "./prosody/"),
        NativeWritingTool("clean-spacing", "تنظيف المسافات", "arabic", "text", "أزل الفراغات الزائدة مع حفظ فواصل الأسطر.", "text", null, null, null),
        NativeWritingTool("punctuation", "ضبط علامات الترقيم", "arabic", "punctuation", "حوّل العلامات الشائعة إلى نظائرها العربية.", "text", null, null, null),
        NativeWritingTool("digits-ar", "تحويل الأرقام إلى عربية", "arabic", "numbers", "حوّل الأرقام الغربية إلى الأرقام العربية الهندية.", "text", null, null, null),
        NativeWritingTool("digits-latin", "تحويل الأرقام إلى غربية", "arabic", "numbers", "حوّل الأرقام العربية والفارسية إلى 0–9.", "text", null, null, null),
        NativeWritingTool("strip-diacritics", "إزالة التشكيل", "arabic", "type", "أزل الحركات من النص عند الحاجة.", "text", null, null, null),
        NativeWritingTool("strip-tatweel", "إزالة التطويل", "arabic", "type", "احذف كشيدة التطويل دون حذف الحروف.", "text", null, null, null),
        NativeWritingTool("normalize-alif", "توحيد أشكال الألف", "arabic", "language", "حوّل أ، إ، آ، ٱ إلى ا؛ راجع النتيجة قبل اعتمادها.", "text", null, null, null),
        NativeWritingTool("unique-lines", "حذف الأسطر المكررة", "writing", "dedupe", "احتفظ بأول ظهور لكل سطر.", "text", null, null, null),
        NativeWritingTool("sort-lines", "ترتيب الأسطر", "writing", "sort", "رتّب الأسطر أبجديًا مع مراعاة العربية.", "text", null, null, null),
        NativeWritingTool("reverse-lines", "عكس ترتيب الأسطر", "writing", "reverse", "اعكس ترتيب الأسطر دون تغيير محتواها.", "text", null, null, null),
        NativeWritingTool("remove-empty-lines", "حذف الأسطر الفارغة", "writing", "remove-lines", "أزل الأسطر الخالية من النص.", "text", null, null, null),
        NativeWritingTool("split-sentences", "فصل الجمل", "writing", "sentences", "ضع كل جملة في سطر مستقل بعد علامات الوقف.", "text", null, null, null),
        NativeWritingTool("extract-links", "استخراج الروابط", "writing", "link", "استخرج الروابط والبريد الإلكتروني من النص.", "text", null, null, null),
        NativeWritingTool("symbols", "الرموز وعلامات الترقيم", "writing", "punctuation", "اختر علامات الترقيم والرموز الطباعية لإدراجها في النص.", "custom", null, null, null),
        NativeWritingTool("link", "إدراج رابط آمن", "writing", "link", "أدرج رابط HTTPS أو بريدًا إلكترونيًا بعنوان واضح.", "custom", null, null, null),
        NativeWritingTool("slug", "إنشاء رابط نصي", "developer", "link", "حوّل العنوان إلى صيغة مناسبة للرابط.", "text", null, null, null),
        NativeWritingTool("reverse-text", "عكس النص", "writing", "reverse", "اعكس ترتيب المحارف مع المحافظة على المحارف المركبة قدر الإمكان.", "text", null, null, null),
        NativeWritingTool("calculator", "آلة حاسبة علمية أساسية", "math", "calculator", "عمليات الجمع والطرح والضرب والقسمة والأقواس.", "custom", null, null, null),
        NativeWritingTool("percentage", "حاسبة النسبة المئوية", "math", "percent", "احسب نسبة من قيمة أو نسبة التغيّر.", "custom", null, null, null),
        NativeWritingTool("proportion", "حاسبة التناسب", "math", "ratio", "حل التناسب A:B = C:X.", "custom", null, null, null),
        NativeWritingTool("average", "حساب المتوسط", "math", "chart", "احسب المتوسط لأرقام مفصولة بفواصل أو أسطر.", "custom", null, null, null),
        NativeWritingTool("unit-converter", "محول الوحدات", "convert", "ruler", "حوّل الطول والكتلة ودرجة الحرارة.", "custom", null, null, null),
        NativeWritingTool("date-difference", "الفرق بين تاريخين", "math", "calendar", "احسب الأيام والأسابيع بين تاريخين.", "custom", null, null, null),
        NativeWritingTool("age-calculator", "حاسبة العمر", "math", "birthday", "احسب العمر بالسنوات والأشهر والأيام.", "custom", null, null, null),
        NativeWritingTool("json-format", "تنسيق JSON والتحقق منه", "developer", "code", "تحقق من بنية JSON واعرضه بتنسيق مقروء.", "text", null, null, null),
        NativeWritingTool("json-minify", "ضغط JSON", "developer", "code", "أزل الفراغات غير اللازمة من JSON الصحيح.", "text", null, null, null),
        NativeWritingTool("url-encode", "ترميز URL", "developer", "link", "حوّل النص إلى ترميز صالح داخل عنوان URL.", "text", null, null, null),
        NativeWritingTool("url-decode", "فك ترميز URL", "developer", "link", "استعد النص من ترميز النسب المئوية.", "text", null, null, null),
        NativeWritingTool("base64-encode", "ترميز Base64", "developer", "code", "حوّل النص إلى Base64 بترميز UTF-8.", "text", null, null, null),
        NativeWritingTool("base64-decode", "فك Base64", "developer", "code", "استعد النص من Base64 باستخدام UTF-8.", "text", null, null, null),
        NativeWritingTool("html-escape", "ترميز كيانات HTML", "developer", "code", "حوّل الرموز الخاصة إلى كيانات HTML.", "text", null, null, null),
        NativeWritingTool("html-unescape", "فك كيانات HTML", "developer", "code", "استعد النص من كيانات HTML.", "text", null, null, null),
        NativeWritingTool("csv-to-json", "تحويل CSV إلى JSON", "developer", "table", "حوّل صفوف CSV إلى مصفوفة كائنات JSON.", "text", null, null, null),
        NativeWritingTool("json-to-csv", "تحويل JSON إلى CSV", "developer", "table", "حوّل مصفوفة الكائنات إلى CSV.", "text", null, null, null),
        NativeWritingTool("uuid", "مولّد معرّفات UUID", "developer", "fingerprint", "أنشئ معرّفًا عشوائيًا محليًا.", "custom", null, null, null),
        NativeWritingTool("sha256", "بصمة SHA-256", "privacy", "hash", "احسب بصمة النص محليًا في المتصفح.", "custom", null, null, null),
        NativeWritingTool("password", "مولّد كلمات مرور", "privacy", "lock", "أنشئ كلمة مرور عشوائية بمصدر عشوائية آمن من الجهاز.", "custom", null, null, null),
        NativeWritingTool("gradient", "منشئ تدرج لوني CSS", "design", "palette", "أنشئ تدرجًا لونيًا وانسخ كود CSS.", "custom", null, null, null),
        NativeWritingTool("contrast", "فاحص تباين الألوان", "design", "contrast", "احسب نسبة التباين بين لون النص والخلفية.", "custom", null, null, null),
        NativeWritingTool("palette", "مولّد لوحة ألوان", "design", "palette", "أنشئ لوحة ألوان متناسقة قابلة للنسخ.", "custom", null, null, null),
        NativeWritingTool("draw", "لوحة رسم", "design", "image", "ارسم باللمس أو الفأرة واحفظ PNG.", "custom", null, null, null),
        NativeWritingTool("export-text", "تصدير النص TXT", "files", "download", "نزّل نص العمل الحالي في ملف مستقل.", "custom", null, null, null),
        NativeWritingTool("export-anwarx", "تنزيل جميع الأعمال إلى AnouarX", "files", "download", "اجمع القصائد والنصوص والأفكار المحفوظة في ملف AnouarX واحد لقراءتها أو حفظها PDF.", "custom", null, null, null),
        NativeWritingTool("normal-paragraph", "نص عادي", "writing", "text", "أعد الفقرة إلى نمط النص الأساسي.", "command", "formatBlock", "P", null),
        NativeWritingTool("heading-one", "عنوان رئيسي", "documents", "heading", "طبّق مستوى العنوان الرئيسي على الفقرة المحددة.", "command", "formatBlock", "H1", null),
        NativeWritingTool("heading-three", "عنوان فرعي صغير", "documents", "heading", "طبّق مستوى عنوان ثالث على الفقرة المحددة.", "command", "formatBlock", "H3", null),
        NativeWritingTool("bold-text", "تغليظ النص", "writing", "text", "طبّق الخط العريض على التحديد الحالي.", "command", "bold", null, null),
        NativeWritingTool("italic-text", "إمالة النص", "writing", "text", "طبّق الخط المائل على التحديد الحالي.", "command", "italic", null, null),
        NativeWritingTool("underline-text", "تسطير النص", "writing", "text", "ضع خطًا تحت النص المحدد.", "command", "underline", null, null),
        NativeWritingTool("strike-text", "يتوسطه خط", "writing", "text", "ضع خطًا في وسط النص المحدد.", "command", "strikeThrough", null, null),
        NativeWritingTool("align-right", "محاذاة لليمين", "documents", "text", "اضبط محاذاة الفقرة إلى اليمين.", "command", "justifyRight", null, null),
        NativeWritingTool("align-center", "توسيط الفقرة", "documents", "text", "وسّط الفقرة داخل الصفحة.", "command", "justifyCenter", null, null),
        NativeWritingTool("align-left", "محاذاة لليسار", "documents", "text", "اضبط محاذاة الفقرة إلى اليسار.", "command", "justifyLeft", null, null),
        NativeWritingTool("align-justify", "ضبط جانبي الفقرة", "documents", "text", "اضبط النص على جانبي الفقرة.", "command", "justifyFull", null, null),
        NativeWritingTool("indent-text", "زيادة المسافة البادئة", "documents", "indent", "أزح الفقرة إلى الداخل مع الحفاظ على نصها.", "command", "indent", null, null),
        NativeWritingTool("outdent-text", "تقليل المسافة البادئة", "documents", "indent", "أعد الفقرة إلى موضعها السابق.", "command", "outdent", null, null),
        NativeWritingTool("superscript-text", "نص مرتفع", "writing", "text", "حوّل النص المحدد إلى كتابة مرتفعة مثل الحواشي.", "command", "superscript", null, null),
        NativeWritingTool("subscript-text", "نص منخفض", "writing", "text", "حوّل النص المحدد إلى كتابة منخفضة.", "command", "subscript", null, null),
        NativeWritingTool("clear-formatting", "إزالة تنسيق التحديد", "writing", "text", "أزل تنسيقات التحديد مع الإبقاء على الكلمات.", "command", "removeFormat", null, null),
        NativeWritingTool("format-panel", "لوحة تنسيق المستند", "documents", "design", "اضبط العناوين والمحاذاة وتباعد الأسطر وألوان النص.", "custom", null, null, null),
        NativeWritingTool("table-add-row", "إضافة صف للجدول", "documents", "table", "أضف صفًا جديدًا إلى الجدول الذي يقف داخله المؤشر.", "custom", null, null, null),
        NativeWritingTool("table-add-column", "إضافة عمود للجدول", "documents", "table", "أضف عمودًا إلى جميع صفوف الجدول المحدد.", "custom", null, null, null),
        NativeWritingTool("table-delete", "حذف الجدول المحدد", "documents", "table", "احذف الجدول الذي يقف داخله المؤشر فقط.", "custom", null, null, null),
        NativeWritingTool("search-replace", "بحث واستبدال داخل المستند", "writing", "research", "ابحث عن عبارة واستبدلها مع إبقاء تنسيقات الفقرات.", "custom", null, null, null),
        NativeWritingTool("document-statistics", "إحصاءات المستند", "documents", "chart", "اعرض الكلمات والأحرف والفقرات والأسطر ومدة القراءة.", "custom", null, null, null)
    )

    val iconPaths: Map<String, List<String>> = mapOf(

    )
}

# 10 — تدقيق تراخيص المكونات الخارجية

## النطاق والنتيجة

هذا تقرير فحص أولي لمخرجات SBOM وشجرة تبعيات Release وAPK Debug المتاح من تشغيل ما بعد الدمج. لا يمثل رأيًا قانونيًا نهائيًا، ولا يثبت بمفرده حالة APK Release المنشور.

- SBOM CycloneDX 1.6: 146 مكونًا؛ 145 مصنفًا Apache-2.0 ومكون واحد MIT.
- المكون MIT الوحيد في SBOM: `org.checkerframework:checker-qual:3.43.0`.
- فحص SBOM أظهر نص MIT عامًا يحوي `<year>` و`<copyright holders>`. هذا النص المولد لا يطابق إشعار المصدر الرسمي.
- المصدر الرسمي عند الوسم `checker-framework-3.43.0`، الملف `checker-qual/LICENSE.txt`، يذكر: `Copyright 2004-present by the Checker Framework developers` ويورد نص MIT كاملًا.
- شجرة `release-runtime-classpath.txt` تُظهر `checker-qual:3.43.0` ضمن runtime graph عبر `androidx.javascriptengine:javascriptengine:1.1.1` ثم Guava `33.3.1-android`.
- APK Debug المفحوص يحتوي descriptors لأصناف `org.checkerframework` في `classes6.dex` و`classes7.dex`. لم يظهر في أرشيف APK أي ملف `META-INF/LICENSE` أو `META-INF/NOTICE` أو ملف ترخيص واضح.

## الأدلة القابلة لإعادة الفحص

| الدليل | القيمة |
|---|---|
| SBOM post-merge artifact | `18019835359` |
| SBOM ZIP SHA-256 | `12e8c73dbb62a34793d25df106a358350dd06b784df872f917384adbe539ea90` |
| Dependency graph artifact | `18018867751` |
| Dependency graph ZIP SHA-256 | `73a94b544667f05b79405258d553b2dcc282e2d66b740ff0ef3c293a4ad71e3c` |
| APK Debug artifact | `18018289621` |
| APK Debug ZIP SHA-256 | `7e746fc0b8145a40e67f662c06ab5454ce124ebeaab6a65a55aaff9f4b210e4a` |
| APK Debug extracted SHA-256 | `83113828233b8d5910f52c352f59e317141d5a60712548a9cb73eaabe80d7810` |
| APK Release GitHub asset ID | `955728259` |
| APK Release GitHub SHA-256 digest | `e3528fc340809606a9f979da5799f18ff8d40bbb806d5094d63aefd225599e0b` |
| APK Release source commit (tag target) | `bc054f90e46c10c53e687bad1b2fe27db6e6e6da` |
| Source license tag | `typetools/checker-framework@checker-framework-3.43.0` |
| Source license file | `checker-qual/LICENSE.txt` |

## التفسير وحدود الإثبات

1. وجود حقول القالب داخل نص SBOM لا يثبت أن صاحب المشروع الأصلي لم يحدد إشعار حقوق النشر؛ ملف المصدر الرسمي يحدده صراحة.
2. ظهور أصناف Checker Framework داخل APK Debug يثبت أن هذه الأصناف دخلت ذلك البناء، لكنه لا يغني عن فحص APK Release الفعلي.
3. عدم ظهور ملف ترخيص في أرشيف APK Debug يحدد فجوة تستحق المعالجة والتحقق. لا نستنتج وحده أن جميع التزامات التوزيع غير مستوفاة؛ فقد توجد آلية إشعارات منفصلة لم يثبتها هذا الفحص.
4. لم تتم بعد مراجعة LICENSE/NOTICE لكل المكونات الـ146، ولا مطابقة جميع الإشعارات مع محتوى APK Release.
5. لم يُجر أي تغيير في Kotlin أو Manifest أو Gradle أو workflows أو هوية التطبيق أو مفاتيح التوقيع في هذه الدفعة.

## الإجراءات التالية

- فحص APK Release المنشور واستخراج محتوياته وبصمته ومقارنة مكونات runtime الفعلية مع SBOM.
- جرد LICENSE وNOTICE الأصليين للمكونات الـ146، مع توثيق اسم كل مكوّن وإصداره والترخيص وصاحب الإشعار ومصدر النص.
- تحديد آلية واضحة داخل التطبيق أو ضمن حزمة التوزيع لإتاحة إشعارات التراخيص المطلوبة.
- أي تعديل Android مطلوب لإضافة شاشة/موارد إشعارات يُعرض في طلب مستقل قبل تنفيذه؛ هذا التقرير لا يغيّر التطبيق.
- إبقاء حالة التدقيق «أولي/غير مكتمل» إلى أن تتوافر أدلة Release وإشعارات التوزيع ومراجعة بقية المكونات.

## حالة APK Release المنشور

GitHub Release `android-v0.10.56-b75` منشور بتاريخ `2026-12-28 02:29:06 UTC` ويعرض أصلًا باسم `mofakira-anwar-release.apk` وحجم `14,871,142` bytes، asset ID `955728259`، وبصمة SHA-256 التي يعلنها GitHub: `e3528fc340809606a9f979da5799f18ff8d40bbb806d5094d63aefd225599e0b`. يشير tag إلى source commit `bc054f90e46c10c53e687bad1b2fe27db6e6e6da`. جرى التحقق من بيانات الإصدار الوصفية والبصمة المعلنة، لكن لم تتوافر في هذه الدفعة بايتات ملف APK نفسه لفحص ZIP/Dex ومطابقة البصمة محليًا. لذلك تظل جميع نتائج فحص APK Debug أدلة خاصة ببناء Debug فقط، ولا تُنسب إلى APK Release. يلزم تنزيل الأصل المنشور وفحصه مباشرة قبل تقرير حالة إشعارات التراخيص في الإصدار العام.

## تحقق إضافي من ملفات المصدر الرسمية — عينة لا جرد كامل

تمت قراءة ملفات ترخيص من مستودعات المصدر الرسمية، وربطها بإصدارات المكونات حيث أمكن:

| المصدر | المرجع | الملف | نتيجة التحقق |
|---|---|---|---|
| Google Guava | `google/guava@v33.3.1` | `LICENSE` | نص Apache-2.0 موجود في المصدر؛ لا تُعمم النتيجة تلقائيًا على artifacts الشقيقة ذات الإصدارات المستقلة |
| JetBrains Java Annotations | `23.0.0` | `LICENSE.txt` | نص Apache-2.0 موجود في المصدر |
| JetBrains Kotlin | `v2.3.21` | `license/README.md` | يوضح انطباق Apache-2.0 على كود JetBrains مع استثناءات موضحة في الملف |
| kotlinx.coroutines | `1.11.0` | `LICENSE.txt` | نص Apache-2.0 موجود في المصدر |
| kotlinx.serialization | `v1.7.3` | `LICENSE.txt` | نص Apache-2.0 موجود في المصدر |
| Checker Framework | `checker-framework-3.43.0` | `checker-qual/LICENSE.txt` | MIT مع إشعار `Copyright 2004-present by the Checker Framework developers` |
| JSpecify | `jspecify/jspecify@v1.0.0` | `LICENSE` | نص Apache-2.0 موجود عند الوسم المطابق لإصدار SBOM |

### فجوات جرد ظهرت في SBOM

- 146 مكونًا إجمالًا: 145 مصنفة `Apache-2.0` ومكون واحد `MIT`.
- 86 مكونًا يسجل الناشر `The Android Open Source Project`، و60 مكونًا لا يتضمن حقل ناشر في SBOM.
- خمسة مكونات لا تحتوي على مرجع VCS في SBOM.
- هذه البيانات لا تكفي وحدها لتحديد كل ملفات `NOTICE` الخاصة بكل artifact. كما أن مستودع AndroidX يستخدم مصدرًا مرجعيًا مختلفًا عن GitHub، ولم يكتمل بعد استخراج ملفات الترخيص/NOTICE لكل إصداراته.

لذلك تبقى مراجعة الـ146 مكونًا بندًا مفتوحًا. العينة أعلاه تثبت فحص مصادر محددة فقط، ولا تعمم نتائجها على جميع الإصدارات أو جميع المكونات. ولا تُعد غيابات الحقول في SBOM دليلًا على غياب الترخيص في المصدر.


## توسيع العينة ذات الإصدارات المثبتة — تحقق مصدر إضافي

في مراجعة لاحقة بعد دمج PR #832، أُعيد فحص ملفات المصدر عند refs محددة بدل الاكتفاء باسم الترخيص في SBOM. النتائج المؤكدة في هذه الدفعة:

| مجموعة المكونات في SBOM | المستودع والمرجع | ملف المصدر | ما أثبته الفحص |
|---|---|---|---|
| `com.google.guava:guava:33.3.1-android` | `google/guava@v33.3.1` | `LICENSE` | نص Apache License 2.0 في مصدر Guava عند الإصدار الأساسي 33.3.1؛ لا يثبت وحده تطابق كل artifact شقيق في المجموعة. |
| `org.jetbrains:annotations:23.0.0` | `JetBrains/java-annotations@23.0.0` | `LICENSE.txt` | نص Apache License 2.0 عند الوسم المطابق. |
| `org.jetbrains.kotlin:kotlin-stdlib:2.3.21` | `JetBrains/kotlin@v2.3.21` | `license/README.md` | يقرر الملف انطباق Apache-2.0 على كود JetBrains، ويذكر صراحة وجود أجزاء طرف ثالث بتراخيص مختلفة؛ لذلك لا يُعامل README وحده كجرد لكل استثناءات المستودع. |
| `org.jetbrains.kotlinx:kotlinx-coroutines-*:1.11.0` | `Kotlin/kotlinx.coroutines@1.11.0` | `LICENSE.txt` | نص Apache License 2.0 عند الوسم المطابق. |
| `org.jetbrains.kotlinx:kotlinx-serialization-*:1.7.3` | `Kotlin/kotlinx.serialization@v1.7.3` | `LICENSE.txt` | نص Apache License 2.0 عند الوسم المطابق. |
| `org.jspecify:jspecify:1.0.0` | `jspecify/jspecify@v1.0.0` | `LICENSE` | نص Apache License 2.0 عند الوسم المطابق. |
| `org.checkerframework:checker-qual:3.43.0` | `typetools/checker-framework@checker-framework-3.43.0` | `checker-qual/LICENSE.txt` | نص MIT وإشعار حقوق النشر المحدد أعلاه. |

هذه المطابقة تثبت قراءة ملفات المصدر عند refs المذكورة فقط. ولا تثبت أن كل الملفات/المكونات الفرعية في المستودعات نفسها تحمل الترخيص ذاته، ولا تغطي حتى الآن كامل مكونات AndroidX البالغ عددها الأكبر في SBOM، أو artifacts Google التي لا يحدد SBOM لها مرجع VCS. بقيت مراجعة كل 146 مكونًا ومطابقة إشعارات التوزيع مع APK Release مفتوحة.


## فحص مصدر AndroidX ومجموعة Media3 — 2026-12-28

أُعيد تجميع المكونات من SBOM المحفوظ محليًا (CycloneDX 1.6، 146 مكونًا) حسب مجموعة Maven ومراجع المصدر:

- عدد مكونات `androidx.*`: **127 مكونًا** ضمن 47 مجموعة Maven؛ كلّها موسومة `Apache-2.0` في SBOM.
- 100 مكون تشير إلى `https://cs.android.com/androidx/platform/frameworks/support`، و18 مكونًا إلى `http://source.android.com`، و8 مكونات Media3 إلى `https://github.com/androidx/media`، ومكوّن AndroidX واحد لا يتضمن VCS ref في SBOM.
- ملف `LICENSE.txt` في مستودع `androidx/androidx` عند المرجع `androidx-main` يورد Apache License 2.0. هذا إثبات لمصدر المستودع الحالي، وليس tag مطابقًا لكل إصدارات AndroidX الـ127؛ لذا لا أصفه بأنه تحقق إصدار بإصدار.
- ملف `LICENSE.txt` في مرآة AOSP `aosp-mirror/platform_frameworks_support` عند `master` يورد Apache License 2.0. وهو مرجع عام غير مثبت الإصدار لمكونات SBOM القديمة ذات `source.android.com`.
- ملف `LICENSE` في `androidx/media` عند الوسم `1.11.1` يورد Apache License 2.0، وهو ref مطابق لمكونات Media3 ذات الإصدار 1.11.1 في SBOM.
- فحص جذر المستودعات الثلاثة لم يُظهر ملف `NOTICE` في الجذر. هذا لا يثبت غياب ملفات NOTICE داخل المجلدات أو داخل artifacts المنشورة؛ يلزم استخراجها من كل AAR/JAR أو من ملفات الإصدار المطابقة.

### تفسير النتيجة

تقلصت فجوة معرفة مصدر AndroidX: أصبح لدينا مصدر رسمي واضح لترخيص Apache-2.0 على مستوى المستودع، وتحقق إصدار محدد لمجموعة Media3. لكن لا يزال التحقق الكامل لكل 127 مكونًا غير مكتمل بسبب عدم تثبيت refs تاريخية مطابقة لكل إصدار، وبسبب عدم استخراج LICENSE/NOTICE من artifacts نفسها. تبقى هذه النتائج إثباتات مصدرية جزئية ولا تكفي وحدها لإغلاق بند امتثال التوزيع.

### أدلة المصدر المقروءة

| المستودع | المرجع | الملف | ما ثبت |
|---|---|---|---|
| `androidx/androidx` | `androidx-main` | `LICENSE.txt` | نص Apache License 2.0 على مستوى المستودع الحالي |
| `aosp-mirror/platform_frameworks_support` | `master` | `LICENSE.txt` | نص Apache License 2.0 على مستوى المرآة الحالية |
| `androidx/media` | `1.11.1` | `LICENSE` | نص Apache License 2.0 عند إصدار Media3 المطابق |


## تحديث حالة Release بعد PR #834 — 2026-12-28

أُعيد فحص سجل الإصدار وسير النشر المرتبط به:

- GitHub Release `android-v0.10.56-b75` يعرض APK بحجم 14,871,142 bytes، asset ID `955728259`، وبصمة metadata المعلنة `sha256:e3528fc340809606a9f979da5799f18ff8d40bbb806d5094d63aefd225599e0b`. tag الهدف هو commit `bc054f90e46c10c53e687bad1b2fe27db6e6e6da`، وتوقيع commit موصوف من GitHub بأنه verified.
- تشغيل النشر اللاحق `52217967166` نجح في تحديد نطاق التغيير، لكنه تخطى وظيفتي التوقيع والنشر لأن ملفات Android وأصول التطبيق المشتركة لم تتغير منذ الإصدار الحالي. لذلك لا يُعد هذا التشغيل إعادة بناء أو تحققًا من APK الموجود.
- تشغيل سير النشر `52210842881` انتهى بالفشل دون وظائف مسجلة؛ لا تسمح هذه النتيجة بتحديد السبب ولا تثبت شيئًا عن محتوى APK.
- تعذر تنزيل بايتات أصل Release عبر قدرات GitHub المتاحة في هذه المراجعة. لم يتم التحقق محليًا من digest، أو بنية ZIP/Dex، أو شهادة توقيع APK، أو ملفات LICENSE/NOTICE داخله.

**الحالة:** بيانات أصل Release وdigest المعلن موثقة، لكن فحص الملف نفسه ما زال غير منجز. لا يجوز اعتبار APK Debug بديلًا عن APK Release، ولا إغلاق تدقيق التراخيص أو شهادة التوقيع استنادًا إلى metadata وحدها. يلزم توفير مسار تنزيل ثنائي موثوق ثم مطابقة SHA-256 وفحص محتويات APK وشهادته ومرفقات التراخيص.


## جرد CI ومسار الوصول إلى APK المنشور — 2026-12-28

أُعيد جرد GitHub Actions artifacts بعد PR #835:

- ظهرت artifacts لنسخ Debug، وSBOM، وشجرة تبعيات Release، وتقارير instrumentation.
- لم يظهر ضمن القائمة الحالية artifact مستقل باسم APK Release. وجود SBOM أو dependency graph لا يثبت محتوى APK المنشور، كما أن APK Debug لا يُستخدم بديلًا عنه.
- سير `.github/workflows/android-release.yml` يتضمن خطوة تتحقق من توقيع APK الجديد، ثم تنزّل APK الإصدار السابق وتقارن بصمة شهادة التوقيع قبل السماح بالنشر. هذه خطوة حماية أثناء نشر إصدار جديد، وليست مسار تدقيق مستقلًا للأصل الحالي.
- تشغيل النشر `52217967166` لم ينفذ التحقق من التوقيع أو النشر، لأن خطوة تحديد النطاق وجدت عدم وجود تغييرات Android منذ الإصدار المنشور.

**النتيجة:** ما زال APK Release غير مفحوص محليًا. المسار الأكثر وضوحًا هو إضافة workflow تدقيق منفصل ومحدود الصلاحيات، بعد مراجعة مستقلة، لتنزيل tag موجود فقط دون بناء أو توقيع أو نشر أي إصدار، وإخراج SHA-256 الفعلي ونتيجة apksigner وقائمة LICENSE/NOTICE وملخص الملفات إلى artifact قابل للتنزيل. لا يثبت هذا التقرير الامتثال القانوني قبل تنفيذ ذلك الفحص ومراجعة نتائجه.

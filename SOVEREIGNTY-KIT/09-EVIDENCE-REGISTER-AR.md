# 09 — سجل الأدلة والحالة التشغيلية

## 1. خط الأساس الذي جرى فحصه

| العنصر | القيمة |
|---|---|
| المستودع | `byan80543-tech/mofakira-anouar` |
| الفرع الذهبي | `stable/native-golden` |
| الالتزام الحالي وقت التحديث | `2c8114b054c76202d0d6793e19dd97214f30f417` (دمج PR #835؛ تحديث توثيقي فقط) |
| Git tree | غير مستخرج في هذه الدفعة |
| دمج حزمة الوثائق الأولى | PR #821 |
| دمج حزمة الوثائق الثانية | PR #822 |
| دمج جرد البيانات وتحديث الأدلة | PR #823 |
| التزام دمج PR #823 | `2a3c3d6d86f0cb20699d31a99473a198eeaf7d63` |
| دمج إصلاح سير النشر اليدوي | PR #824 |
| التزام دمج PR #824 | `4099964bfdd8171a83c9e3974a9b668101eb07ac` |
| وقت دمج PR #824 | 2026-12-28 03:02:12 UTC |
| دمج تقرير شجرتَي تبعيات Release | PR #825 |
| التزام دمج PR #825 | `47386fbbba6e2ddb67ee7e985fe8aac035bd95ce` |
| وقت دمج PR #825 | 2026-12-28 03:10:55 UTC |
| دمج CycloneDX SBOM وتحديث دليل التسليم | PR #826 |
| تحديث خط الأساس التوثيقي بعد PR #826 | PR #827 |
| التزام دمج PR #827 | `06ecca48dc5de9d6a804181914b681d3fbb5384f` |
| وقت دمج PR #827 | 2026-12-28 03:47:07 UTC |
| تحديث سجل الأدلة بعد PR #827 | PR #828 |
| التزام دمج PR #828 | `0b0d971a7c058f150248da4657e90776934a436f` |
| وقت دمج PR #828 | 2026-12-28 03:57:14 UTC |
| تقرير تدقيق التراخيص الأولي | PR #829 |
| التزام دمج PR #829 | `d7966f85cbbbfa9cdc4469e1322708219cf53289` |
| تحديث خط الأساس بعد PR #829 | PR #830 |
| التزام دمج PR #830 | `40b57e73c510ad1d004174de6bd2549e8c6ee679` |
| وقت دمج PR #830 | 2026-12-28 04:05:57 UTC |
| وقت دمج PR #829 | 2026-12-28 04:01:56 UTC |
| التزام دمج PR #826 | `e035b146e8564aa2e6ff420767d9931b2e2347e7` |
| وقت دمج PR #826 | 2026-12-28 03:30:24 UTC |
| الالتزام الناتج عن PR #822 | `8d1b3efb8945dce47133becc7dd32d7bb428b155` |
| وقت الدمج | 2026-12-28 02:41:37 UTC |
| إصدار Android في المصدر | 0.10.56 |
| versionCode | 75 |
| applicationId | `com.anwar.mofakira` |

PR #821 وPR #822 وPR #823 وPR #824 وPR #825 وPR #826 وPR #827 وPR #828 وPR #829 وPR #830 مدمجة في الفرع الذهبي. أصلح PR #824 موضع `workflow_dispatch.inputs.publish` في سير إصدار Android. أضاف PR #825 استخراج شجرتَي تبعيات Release، وأضاف PR #826 توليد SBOM عبر init script مستقل وتحققًا من بنية المخرجات. لم يغيّر PR #826 Kotlin أو Manifest أو `android/app/build.gradle.kts` أو `android/build.gradle.kts` أو هوية التطبيق أو أرقام الإصدار أو أسرار التوقيع؛ ولم يضف اعتماديات إلى APK.

## 2. بصمات ملفات المصدر المرجعية

هذه SHA هي Git blob SHA للملفات عند الالتزام أعلاه، وتساعد على إعادة التحقق من أن الوثيقة تستند إلى المصدر نفسه.

| الملف | Blob SHA |
|---|---|
| `android/app/src/main/AndroidManifest.xml` | `34246246ff87e8783e45ab7235e4bafb332d496a` |
| `android/app/build.gradle.kts` | `aa163496592791c1f9741b93cfcec9fea6b6595c` |
| `android/build.gradle.kts` | `bdec9686b824a0f150486a9517d9f41539706c81` |
| `android/settings.gradle.kts` | `1538b1052fe1b5325f73bdb4317d55ccf7a62612` |
| `AndroidNativeNotebookRepository.kt` | `ef031c18abaeea82bbe28a5e5756cb49e74411ad` |
| `NativeNotebookCodec.kt` | `c7e8d10e7a63f03700302adb7c20e8286c098c80` |
| `NativeNotebookDomain.kt` | `ab28fee450ddfe63c421b867f14a5313b3c356ad` |
| `AnwarEncryptedStore.kt` | `ff4ab509b08d794a4c3a57cc793d6cc1a608cc1b` |
| `NativeWritingStore.kt` | `ac1081197b3eb39e52d4a47495e8ce557cf66dd2` |
| `NativePrayerSettingsVault.kt` | `4d5ef3f99dc9f322479ef985eb0ebd06f25a4003` |
| `NativeProsodyClockStore.kt` | `b9a9246877ed41b05046b25be1883bc130c7d976` |
| `NativeShadowLedger.kt` | `d930c1e1882ce18b0e291abd364bbef0960ec1ff` |
| `AppUpdateManager.kt` | `4b07ba8e3c46da6fe06324e03fb7d3ce1ad15947` |
| `NativeProsodyRuntime.kt` | `947ef11ce00bc9aec6b668fc35325fe34b305a8b` |
| `AnwarAndroidPalette.kt` | `b432d9401c886206411a3603563347b2740c6779` |
| `build-anwar-android.yml` | `2ff4f7f0f6a0d034fb6ecd3e253a75f8ae88e3a3` (بعد PR #826) |
| `android-release.yml` | `b72821e7c4ace844c4cd7d6e15fcd9c3359857b7` (بعد PR #824) |

## 3. حقائق ثبتت من المصدر

- Manifest يحدد `NativeAppGateActivity` بوصفه مدخل Launcher.
- هوية الإنتاج `com.anwar.mofakira`، ونسخة المصدر 0.10.56 / 75.
- Gradle يبني واجهات Compose، ويستخدم Java 17، ويولّد أصول العروض والأذكار والأذان.
- `NativeProsodyRuntime` يستخدم `androidx.javascriptengine.JavaScriptSandbox`؛ لم يظهر استدعاء WebView في ملف runtime الذي فُحص.
- دفتر الكتابة يستخدم سجلًا رئيسيًا ونسخة احتياطية مشفرين، مع Android Keystore وAES-GCM ومراجعة قراءة بعد الحفظ.
- مخزن المحرر يستخدم namespace مشفرًا وAAD مرتبطًا باسم namespace.
- اسم ملف تفضيلات الدفتر المشترك `anwar_native_notebook_v1`، والمفتاح الوحيد الذي ظهر في مواضع القراءة/الكتابة المفحوصة هو `night_mode`؛ يقرأ بقيمة افتراضية `false`.
- مخطط السبحة المشفر يتضمن العداد والذكر المختار والأذكار المخصصة والمخفية وسرعة العد.
- إعدادات الصلاة والأذكار والسبحة والتذكير وساعة العروض لها مخازن محلية محددة موثقة في ملف خزنة البيانات.
- Manifest يمنع Android Auto Backup، وملفات قواعد النسخ تستبعد بيانات التطبيق من cloud backup وdevice transfer.
- لا توجد Room أو SQLite كاعتمادية مباشرة في ملف Gradle الذي جرى فحصه.
- يملك التطبيق INTERNET وACCESS_NETWORK_STATE وصلاحيات تشغيل وتحديث؛ لذلك لا تصف التطبيق كله بأنه بلا شبكة. يجب ربط كل اتصال بغرضه ومصدره.

## 4. حالة CI والنشر

- Workflow البناء: `.github/workflows/build-anwar-android.yml`، workflow ID: 425136865.
- Workflow النشر: `.github/workflows/android-release.yml`، workflow ID: 427129099.
- PR #820 الأصلي بقي منفصلًا عن الفرع الذهبي؛ نُقل الإصلاح المطلوب إلى الفرع المعتمد ودُمج عبر PR #824، merge commit `4099964bfdd8171a83c9e3974a9b668101eb07ac`.
- فحوص PR #820 على رأسه انتهت بنجاح: Quality checks run `52209387799`، وبناء Android run `52209387818` (#3265) انتهى `success`. سجل الوظائف يؤكد نجاح `assembleDebug testDebugUnitTest` وإقلاع محاكي API 35 وتشغيل `connectedDebugAndroidTest` ورفع تقارير الاختبار وAPK Debug. هذا دليل على ذلك الالتزام، وليس إثباتًا لبناء Release موقع أو تحديث إنتاجي.
- تشغيل Android release workflow رقم `52212460626` (#555) على الالتزام `8d1b3efb8945dce47133becc7dd32d7bb428b155` انتهى `failure` مع قائمة وظائف فارغة؛ لا نستنتج منه فشل بناء Android أو توقيع APK، ولا نعده دليل نجاح للنشر.
- PR #822 دُمج عبر commit `8d1b3efb8945dce47133becc7dd32d7bb428b155`، وفحص الجودة نجح (run `52212121836`).
- PR #823 دُمج عبر commit `2a3c3d6d86f0cb20699d31a99473a198eeaf7d63`. فحص الجودة run `52212696548` نجح؛ وظائف `editor-dom-sanitizer` و`generate-pwa-icons` و`static-validation` نجحت. كان PR توثيقيًا فقط.
- PR #824: فحص الجودة run `52213196062` نجح؛ وفحص Android run `52213196085` نجح. سجل الوظائف يؤكد `assembleDebug testDebugUnitTest` وإقلاع محاكي API 35 وتشغيل `connectedDebugAndroidTest` ورفع تقارير الاختبار وAPK Debug.
- بعد دمج PR #824، انتهى تشغيل الفرع الذهبي رقم `52213821192` على commit `4099964bfdd8171a83c9e3974a9b668101eb07ac` بنتيجة `success`.
- PR #825: فحص الجودة run `52214327184` انتهى `success`، وفحص Android run `52214327158` انتهى `success`. اكتملت خطوة استخراج `releaseCompileClasspath` و`releaseRuntimeClasspath` ورفعت الأثر.
- بعد دمج PR #825، انتهى تشغيل الفرع الذهبي رقم `52214911906` على commit `47386fbbba6e2ddb67ee7e985fe8aac035bd95ce` بنتيجة `success` في 2026-12-28 03:15:11 UTC. اكتملت جميع خطوات الوظيفة `android-debug-apk`، بما فيها `assembleDebug testDebugUnitTest` وإقلاع محاكي Android API 35 وتشغيل `connectedDebugAndroidTest` ورفع APK وتقارير الاختبار وشجرتَي التبعيات.
- PR #826: فحص الجودة رقم `52216590625` انتهى `success`، وبناء Android رقم `52216590729` انتهى `success` على رأس الطلب `2ab54fd6acd3d2aa90bf7be427a03bc235ee389c` قبل الدمج. اكتملت كل الخطوات بما فيها `assembleDebug testDebugUnitTest` ومحاكي API 35 واختبارات `connectedDebugAndroidTest` وتوليد SBOM والتحقق منه ورفعه.
- SBOM artifact `anwar-android-release-sbom` (artifact ID `18018303591`) حجمه 168,597 bytes وبصمة ZIP SHA-256 `396293155501ab1bd8bfeb569d3b39c0818e8e49da51148d84ba91dcede2fcb6`؛ ينتهي احتفاظ GitHub به في `2027-03-28 03:24:14 UTC`. يحتوي `bom.json` و`bom.xml`، وصيغة JSON CycloneDX 1.6، وعدد 146 component فريدًا، مع license metadata لـ146/146 (145 Apache-2.0 وواحد MIT). توقيت توليد BOM `2026-12-28T03:25:47Z`.
- artifact الفحص الآلي لتكامل Android في تشغيل PR #826: `anwar-android-instrumentation-report` (117,375 bytes؛ SHA-256 `4c01002d13b627c54a55c4148121202f1bf0d0769024719ccb29cda5621af901`).
- بعد دمج PR #826، انتهى تشغيل الفرع الذهبي رقم `52217344884` على commit `e035b146e8564aa2e6ff420767d9931b2e2347e7` بنتيجة `success` في 2026-12-28 03:35:24 UTC. اكتملت جميع خطوات الوظيفة `android-debug-apk` (54/54)، بما فيها `assembleDebug testDebugUnitTest` وإقلاع محاكي Android API 35 وتشغيل `connectedDebugAndroidTest` وتوليد SBOM والتحقق من JSON ورفع جميع artifacts.
- artifact SBOM ما بعد الدمج `anwar-android-release-sbom` (ID `18019835359`) حجمه 168,598 bytes وبصمة SHA-256 `12e8c73dbb62a34793d25df106a358350dd06b784df872f917384adbe539ea90`؛ ينتهي احتفاظ GitHub به في `2027-03-28 03:30:27 UTC`. يتضمن `bom.json` و`bom.xml`، CycloneDX 1.6، timestamp `2026-12-28T03:31:36Z`، 146 component، وlicense metadata لـ146/146 (145 Apache-2.0 وواحد MIT).
- جرى تنزيل artifact ID `18019835359` وفحص ZIP فعليًا؛ SHA-256 المحسوب `12e8c73dbb62a34793d25df106a358350dd06b784df872f917384adbe539ea90` يطابق السجل. يحتوي `bom.json` و`bom.xml`؛ JSON يعلن CycloneDX 1.6 و146 مكوّنًا و147 علاقة dependency، وXML يحتوي 146 مكوّنًا مباشرًا في قائمة components.
- فحص JSON يثبت وجود `purl` وversion وlicense metadata ونص ترخيص مضمّن لكل مكوّن من الـ146؛ التصنيف 145 Apache-2.0 وواحد MIT. نص MIT المضمّن لـ`checker-qual` 3.43.0 في SBOM يحتوي حقلي قالب (`<year>` و`<copyright holders>`)، لكن مراجعة الملف الرسمي عند الوسم `checker-framework-3.43.0` في `checker-qual/LICENSE.txt` أثبتت إشعار حقوق النشر الفعلي: `Copyright 2004-present by the Checker Framework developers` ونص MIT كاملًا. لا يُعد اختلاف قالب SBOM وحده دليلًا على نقص ترخيص المصدر.
- أظهر `release-runtime-classpath.txt` من artifact شجرة التبعيات `18018867751` أن `checker-qual:3.43.0` يدخل مسار Release runtime تبعيًا عبر `androidx.javascriptengine:javascriptengine:1.1.1` و`guava:33.3.1-android`. وفُحص APK Debug المرفوع في artifact `18018289621`؛ ظهرت داخله descriptors لأصناف `org.checkerframework` في `classes6.dex` و`classes7.dex`. لم يظهر في قائمة ملفات APK أي `META-INF/LICENSE` أو `META-INF/NOTICE` أو ملف ترخيص واضح. هذا دليل على نسخة Debug المفحوصة فقط، وليس إثباتًا نهائيًا لحالة APK Release المنشور. يلزم استكمال مطابقة كل تراخيص المكونات مع محتوى APK Release وتحديد آلية إظهار/إرفاق الإشعارات المطلوبة قبل اعتبار مراجعة التراخيص مكتملة.
- artifacts الأخرى في تشغيل ما بعد الدمج: تقرير instrumentation ID `18017844501` (117,646 bytes؛ SHA-256 `a429bf408bda15df156bc58be1b85c3f702dd59eecfe6af1b0832cf7da677d45`)، وشجرة التبعيات ID `18018867751` (10,132 bytes؛ SHA-256 `73a94b544667f05b79405258d553b2dcc282e2d66b740ff0ef3c293a4ad71e3c`)، وAPK Debug ID `18018289621` (18,391,799 bytes؛ SHA-256 `7e746fc0b8145a40e67f662c06ab5454ce124ebeaab6a65a55aaff9f4b210e4a`). لا يعد APK Debug إصدارًا إنتاجيًا.
- artifacts في تشغيل ما بعد الدمج: `anwar-android-instrumentation-report` (114,031 bytes؛ SHA-256 `0644de53920e200057df55c59cf0e3b1c076a10b80ee18d66540f8ff771c46fb`)، و`anwar-android-release-dependency-graph` (10,135 bytes؛ SHA-256 `19bee6e92c8616bca8cd271dcb1d8b6744dac5eebe3ab0d2334601c072d1d4a3`)، و`anwar-android-debug-apk` (18,391,794 bytes؛ SHA-256 `a36d1859814675e8d22f2a65eec4ad9e0377b32d38ed96bd5c12f47cb9aea294`). هذه artifacts CI مؤقتة بانتهاء صلاحياتها المبينة في GitHub.
- شجرة التبعيات في artifact ما بعد الدمج تتضمن ملفي compile/runtime مع metadata؛ هي تقرير حلّ Gradle وليست SBOM أو إقرار ترخيص.
- الإصدار العام الأحدث الظاهر في GitHub Releases هو `android-v0.10.56-b75`، نُشر في `2026-12-28 02:29:06 UTC`، ويضم `mofakira-anwar-release.apk` و`mofakira-anwar-update.json` و`anwar-release-keystore.jks.gpg`. رقم التطبيق في المصدر لا يزال 0.10.56 / 75.
- المقارنة من tag `android-v0.10.56-b75` إلى merge commit #826 أظهرت تقدم 15 التزامًا عن merge #825، والملفات المتغيرة ثمانية فقط: سير CI وملفات حزمة السيادة وinit script. لم تتغير مصادر التطبيق أو Manifest أو ملفات Gradle الخاصة ببناء التطبيق أو هوية APK، ولذلك لم ينتج عن PR #826 إصدار APK إنتاجي جديد.

## 5. حالة إعدادات حماية المستودع

آخر قراءة مباشرة ناجحة مسجلة أظهرت `protected=false` لفرع `stable/native-golden`. وقراءة Rulesets الحالية أظهرت قاعدة نشطة واحدة رقم `27608771` تستهدف `~DEFAULT_BRANCH` باسم `main` فقط، ولا تذكر الفرع الذهبي. تعذرت قراءة إعداد Branch Protection الكلاسيكي بسبب صلاحيات تكامل GitHub، لذلك تبقى الحالة الكلاسيكية الحالية غير مؤكدة؛ يجب على المالك إضافة قاعدة صريحة تستهدف `refs/heads/stable/native-golden` والتحقق منها يدويًا.

## 6. اختلافات ووثائق أقدم

ملف `android/README.md` يحتوي في مقدمته أرقام إصدار تاريخية 0.10.11 / 30، وهي لا تطابق ملفات Gradle الحالية 0.10.56 / 75. عند الاختلاف، اعتمد `android/app/build.gradle.kts` وسير CI في الالتزام المرجعي، ثم حدّث README الأصلي في طلب منفصل بعد مراجعة كامل تاريخه.

## 7. ما لم يثبت بعد

- [x] دمج PR #824 وإعادة إصلاح `workflow_dispatch.inputs.publish` فوق الفرع الذهبي الحالي.
- [x] قراءة النتيجة النهائية لبناء Android post-merge run `52213821192` على commit #824؛ انتهى `success`. كما نجح التشغيل بعد PR #825 رقم `52214911906`، وبعد PR #826 رقم `52217344884` بنتيجة `success` و54/54 خطوة.
- [ ] إجراء تشغيل نشر مضبوط على تغيير فعلي في مصدر Android بعد رفع versionCode؛ لا يُطلب إصدار APK جديد لمجرد تعديل workflow أو الوثائق.
- [ ] نجاح التحديث داخل التطبيق من إصدار إنتاجي سابق إلى إصدار جديد على هاتف فعلي.
- [ ] حفظ نسختين احتياطيتين خارجيتين مستقلتين عن بعضهما وعن GitHub Releases، وإجراء استعادة اختبارية لكل منهما. وجود ملف `anwar-release-keystore.jks.gpg` ضمن أصول الإصدارات لا يثبت وجود نسختين مستقلتين.
- [ ] مطابقة شهادة keystore بعد استعادة مستقلة مع شهادة APK رسمي سبق نشره.
- [ ] تفعيل Branch Protection/Ruleset للفرع الذهبي.
- [x] إنتاج SBOM بصيغة CycloneDX 1.6 للتبعيات الفعلية لنطاق Release، والتحقق من بنية JSON ورفع JSON/XML في artifact `anwar-android-release-sbom` عبر تشغيل PR #826 رقم `52216590729`.
- [x] تنزيل artifact ما بعد الدمج وفحص ZIP ومطابقة SHA-256 مع سجل الأدلة؛ لا يُعد ذلك أرشفة دائمة خارج مدة CI أو مراجعة قانونية للتراخيص.
- [x] تحديث خط الأساس التوثيقي بعد PR #827 عبر PR #828؛ اقتصر الطلب على ملفي Markdown داخل `SOVEREIGNTY-KIT/` ولم يغيّر مصدر Android أو هوية APK.
- [ ] اختبار استعادة بيانات كامل من نسخة خارجية على جهاز منفصل.
- [ ] استكمال تدقيق LICENSE/NOTICE لجميع المكونات الـ146 ومطابقة ملفات الإشعارات مع APK Release الفعلي. أصل الإصدار المنشور مدرج في GitHub Release `android-v0.10.56-b75` (APK بحجم 14,871,142 bytes؛ SHA-256 المعلن من GitHub: `e3528fc340809606a9f979da5799f18ff8d40bbb806d5094d63aefd225599e0b`)، لكن لم تُفحص بايتات APK Release في هذه الدفعة؛ لا تُنقل هذه الحالة إلى «مؤكد» قبل فحص الملف نفسه.
- [ ] اعتماد طريقة لتضمين/إتاحة إشعارات التراخيص للمكتبات التي تصل إلى التطبيق؛ لم يُجر أي تعديل Android في هذه الدفعة.

## 8. قاعدة تحديث سجل الأدلة

عند كل إصدار جديد:
1. حدّث الالتزام المرجعي ورقم التطبيق.
2. حدّث بصمات الملفات التي تغيرت فقط.
3. اربط كل نتيجة CI برقم التشغيل وcommit SHA.
4. افصل بين نتائج JVM والمحاكي والجهاز الحقيقي.
5. لا تنقل بندًا من «غير مثبت» إلى «مؤكد» دون دليل قابل لإعادة الفحص.

## 9. فحص أولي لتراخيص مكونات Release — 2026-12-28

- مصدر التحقق: `checker-qual/LICENSE.txt` عند الوسم الرسمي `checker-framework-3.43.0` في مستودع `typetools/checker-framework`. يحدد الملف بوضوح صاحب إشعار حقوق النشر ونص MIT.
- أثر شجرة التبعيات `anwar-android-release-dependency-graph`، artifact ID `18018867751`، ZIP SHA-256: `73a94b544667f05b79405258d553b2dcc282e2d66b740ff0ef3c293a4ad71e3c`. يظهر `checker-qual:3.43.0` في compile وruntime classpaths؛ وفي runtime يظهر تابعًا لـGuava 33.3.1-android ضمن AndroidX JavaScriptEngine.
- أثر APK Debug `anwar-android-debug-apk`، artifact ID `18018289621`، ZIP SHA-256: `7e746fc0b8145a40e67f662c06ab5454ce124ebeaab6a65a55aaff9f4b210e4a`. SHA-256 للـAPK المستخرج: `83113828233b8d5910f52c352f59e317141d5a60712548a9cb73eaabe80d7810`. ظهرت descriptors لأصناف Checker Framework في `classes6.dex` و`classes7.dex`، ولم يظهر ملف LICENSE/NOTICE في أرشيف APK المفحوص.
- النتيجة: ثبت وجود مكونات Checker Framework في APK Debug، وثبت نص MIT الصحيح في المصدر. لا يُحسم الامتثال القانوني من هذا الفحص وحده؛ يجب فحص APK Release المنشور، وتحديد هل إشعارات التراخيص متاحة ضمن الحزمة أو وسيلة توزيعها، ثم إكمال المراجعة لبقية المكونات. لم يتغير كود التطبيق أو ملفات البناء أو التوقيع.

## 10. تحديث خط الأساس بعد PR #829

- دُمج PR #829 في `stable/native-golden` عبر `d7966f85cbbbfa9cdc4469e1322708219cf53289` بتاريخ `2026-12-28 04:01:56 UTC`.
- نطاق PR #829: ثلاثة ملفات Markdown داخل `SOVEREIGNTY-KIT/` فقط؛ لم يتغير Kotlin أو Manifest أو Gradle أو workflow أو هوية التطبيق.
- GitHub Release الحالي المسجل هو `android-v0.10.56-b75`، منشور `2026-12-28 02:29:06 UTC`، ويحتوي `mofakira-anwar-release.apk` بحجم 14,871,142 bytes. بيانات وجود الأصل واسمه وحجمه لا تثبت محتواه؛ فحص APK Release وبصمته ومطابقة إشعاراته ما زالت خطوة مفتوحة.

- بصمة GitHub الأصلية لملف APK في Release `android-v0.10.56-b75`: `sha256:e3528fc340809606a9f979da5799f18ff8d40bbb806d5094d63aefd225599e0b`، asset ID `955728259`. يشير tag إلى source commit `bc054f90e46c10c53e687bad1b2fe27db6e6e6da`. البصمة metadata من GitHub وليست ناتج فحص محلي لبايتات الملف.

## 11. تحديث خط الأساس بعد PR #830

- دُمج PR #830 في `stable/native-golden` عبر `40b57e73c510ad1d004174de6bd2549e8c6ee679` بتاريخ `2026-12-28 04:05:57 UTC`.
- اقتصر PR #830 على تحديث ثلاثة ملفات Markdown داخل `SOVEREIGNTY-KIT/`؛ لم يتغير Kotlin أو Manifest أو Gradle أو workflows أو هوية التطبيق أو رقم الإصدار أو التوقيع.
- يظل تدقيق LICENSE/NOTICE للمكونات الـ146 وفحص بايتات APK Release المنشور بندين مفتوحين؛ لم تُضف أدلة جديدة على فحص APK Release في PR #830.

## 12. تحديث خط الأساس بعد PR #831

- دُمج PR #831 بتاريخ `2026-12-28 04:08:43 UTC` عبر الالتزام `c96ad7628f4675cbc49e48f99e64ff2ec9c240dd`.
- PR #831 حدّث ملفين توثيقيين فقط داخل `SOVEREIGNTY-KIT/`، دون تغييرات في مصدر التطبيق أو إعدادات البناء.
- لم تُسجل GitHub Actions runs مرتبطة بدفع هذا الالتزام وقت التحقق؛ لا يُستنتج من ذلك نجاح اختبارات البناء أو فشلها.


## 13. تحديث خط الأساس بعد PR #832

- دُمج PR #832 بتاريخ `2026-12-28 04:11:30 UTC` عبر الالتزام `e1bb35fd8739b3a6c23355d66cb6af8b1be4f407`.
- اقتصر PR #832 على ثلاثة ملفات Markdown داخل `SOVEREIGNTY-KIT/`، ولم يغيّر ملفات التطبيق أو إعدادات البناء أو سير العمل.
- فحص الجودة المرتبط برأس PR #832، run `52222126050`، انتهى `success`. لا توجد workflow runs من نوع push مرتبطة بالتزام الدمج نفسه؛ وهذا متوقع لكون الدفعة توثيقية، ولا يُنسب إليها نجاح بناء Android جديد.
- أُعيد التحقق من الفرع `stable/native-golden` بعد الدمج، وأصبح عند الالتزام نفسه `e1bb35fd8739b3a6c23355d66cb6af8b1be4f407`؛ المقارنة مع هذا الالتزام أظهرت `identical`.
- أُضيفت أدلة مصدرية ذات refs محددة لـGuava وJetBrains Annotations وKotlin وkotlinx.coroutines وkotlinx.serialization وJSpecify وChecker Framework. هذه عينة موسعة وليست جردًا مكتملًا للمكونات الـ146.
- لم يتغير Android/Kotlin أو Manifest أو Gradle أو workflow أو هوية التطبيق أو أرقام الإصدار أو التوقيع.


## 14. تحديث خط الأساس بعد PR #833

- دُمج PR #833 بتاريخ `2026-12-28 04:14:33 UTC` عبر الالتزام `7cb4f0c4c0d6b4080b210c099fe5e02cf23aa756`.
- اقتصر PR #833 على ثلاثة ملفات Markdown؛ فحص Quality checks المرتبط برأس الطلب run `52222527992` انتهى `success`.
- أُعيد التحقق من الفرع `stable/native-golden`، وأصبح عند التزام الدمج نفسه؛ المقارنة أعادت `identical`.
- أُعيد تحليل SBOM: 127 مكون AndroidX ضمن 47 مجموعة، كلها مصنفة Apache-2.0؛ 100 تربطها SBOM بمصدر AndroidX Support، و18 بمصدر AOSP القديم، و8 بمستودع AndroidX Media، وواحد دون VCS ref.
- قُرئت ملفات LICENSE على مستوى المستودعات الرسمية؛ التحقق الإصْداري المباشر متاح لمجموعة Media3 1.11.1 فقط في هذه الدفعة. لا يُدّعى اكتمال جرد 127 مكونًا أو كل NOTICE.
- لم يُجر بناء Android جديد بسبب هذا التحديث التوثيقي، ولم تتغير ملفات التطبيق أو إعدادات البناء أو هوية الحزمة أو الإصدار أو التوقيع.


## 15. تحديث خط الأساس بعد PR #834 والتحقق من سجل APK Release

- دُمج PR #834 بتاريخ `2026-12-28 04:18:11 UTC` عبر الالتزام `706debfb1b3b8f3a11529f3622c3bb938bc5f339`. اقتصر على ثلاثة ملفات Markdown داخل `SOVEREIGNTY-KIT/`؛ لم تتغير ملفات Android أو Kotlin أو Manifest أو Gradle أو workflows أو هوية التطبيق أو رقم الإصدار أو التوقيع.
- فحص Quality checks المرتبط برأس PR #834، run `52222945013`، انتهى `success`. الفرع `stable/native-golden` يشير إلى commit الدمج نفسه.
- إعادة قراءة GitHub Release `android-v0.10.56-b75` أكدت وجود APK باسم `mofakira-anwar-release.apk` بحجم 14,871,142 bytes، asset ID `955728259`، وبصمة GitHub المعلنة `e3528fc340809606a9f979da5799f18ff8d40bbb806d5094d63aefd225599e0b`. كما يضم الإصدار ملف metadata ونسخة keystore مشفرة. هذه بيانات وصفية من GitHub وليست فحصًا محليًا لبايتات APK.
- tag الإصدار يشير إلى commit `bc054f90e46c10c53e687bad1b2fe27db6e6e6da`، ورسالة commit تصف إصدار المصدر 0.10.56 / 75؛ تحقق GitHub من توقيع commit وأظهر `verified=true`. صحة توقيع commit لا تثبت توقيع APK ولا تطابق محتوى الأصل.
- تشغيل النشر اللاحق `52217967166` انتهى `success` في وظيفة `detect-release-changes`، لكن وظيفتي `verify-android-signing` و`publish-android-release` كانتا `skipped`. السبب المسجل في سير العمل هو عدم وجود تغييرات Android أو أصول تطبيق مشتركة منذ tag الإصدار؛ لذلك لا يمثل هذا التشغيل إعادة بناء أو تحققًا من APK المنشور.
- تشغيل سير النشر رقم `52210842881` المرتبط بcommit الإصدار انتهى `failure` مع قائمة وظائف فارغة. لا تكفي هذه البيانات لتحديد سبب الفشل، ولا نستخدمها كدليل على فشل بناء APK أو نجاحه.
- لم توفر واجهة GitHub المتاحة في هذه الدفعة وسيلة لتنزيل أصل Release الثنائي مباشرة؛ لذلك لم نحسب SHA-256 محليًا ولم نفحص ZIP/Dex أو شهادة APK أو ملفات LICENSE/NOTICE داخله. تبقى هذه النقطة مفتوحة، ولا تُنقل نتائج Debug إلى Release.


## 16. جرد أرشيفات CI ومسار فحص APK Release — 2026-12-28

- دُمج PR #835 في `stable/native-golden` بتاريخ `2026-12-28 04:20:58 UTC` عبر commit `2c8114b054c76202d0d6793e19dd97214f30f417`. فحص Quality checks رقم `52223334592` انتهى `success`.
- جرد قائمة GitHub Actions artifacts الحالية لم يُظهر artifact باسم APK Release. ظهرت أرشيفات `anwar-android-debug-apk` وتقارير `anwar-android-release-sbom` و`anwar-android-release-dependency-graph` وتقارير instrumentation؛ لا يُخلط أي منها مع APK الإنتاجي المنشور.
- artifact Debug المرتبط بتشغيل ما بعد دمج PR #826 هو `18018289621`، من تشغيل `52217344884` على commit `e035b146e8564aa2e6ff420767d9931b2e2347e7`. هذا ليس commit tag الإصدار `bc054f90e46c10c53e687bad1b2fe27db6e6e6da`، ولا يثبت محتوى APK Release.
- سير `.github/workflows/android-release.yml` يحتوي خطوة `Verify APK signature and preserve the published signing identity`: عند إنشاء إصدار جديد، ينزّل APK السابق بواسطة `gh release download` ويقارن SHA-256 لشهادة التوقيع مع APK الجديد قبل النشر. هذا يوفر مسارًا تشغيليًا داخل Runner للوصول إلى بايتات الإصدار السابق في عملية نشر مستقبلية، لكنه لا ينتج artifact تدقيق مستقلًا ولا يثبت أن هذه الخطوة عملت على الإصدار الحالي.
- تشغيل النشر `52217967166` تخطّى `verify-android-signing` و`publish-android-release` لأن كشف النطاق قرر عدم وجود تغييرات Android منذ الإصدار؛ لذلك لم تُنفذ خطوة مقارنة الشهادات.
- تكامل GitHub المتاح هنا يدعم تنزيل أرشيفات Actions، لكنه لا يدعم تنزيل أصول Release الثنائية مباشرة. لم نحاول إطلاق نشر جديد أو تغيير رقم الإصدار لمجرد التدقيق، ولم نغير سير النشر.
- الخطوة التشغيلية المقترحة لاحقًا: إنشاء مسار تدقيق منفصل ومراجعته كطلب مستقل، يُنزّل Release محددًا دون إعادة بناء أو إعادة نشر، ثم يسجل SHA-256 الفعلي ونتيجة `apksigner verify` وبصمة الشهادة وقائمة LICENSE/NOTICE وملخص manifest/Dex في artifact تدقيق. لا يُنفذ ذلك إلا بعد مراجعة مستقلة لصلاحيات workflow وحدوده.


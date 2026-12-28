# 09 — سجل الأدلة والحالة التشغيلية

## 1. خط الأساس الذي جرى فحصه

| العنصر | القيمة |
|---|---|
| المستودع | `byan80543-tech/mofakira-anouar` |
| الفرع الذهبي | `stable/native-golden` |
| الالتزام الحالي وقت التحديث | `47386fbbba6e2ddb67ee7e985fe8aac035bd95ce` (دمج PR #825) |
| Git tree | `b9d879fa3cdb878275881bc1707fc99fdb315690` |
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
| الالتزام الناتج عن PR #822 | `8d1b3efb8945dce47133becc7dd32d7bb428b155` |
| وقت الدمج | 2026-12-28 02:41:37 UTC |
| إصدار Android في المصدر | 0.10.56 |
| versionCode | 75 |
| applicationId | `com.anwar.mofakira` |

PR #821 وPR #822 وPR #823 وPR #824 وPR #825 مدمجة في الفرع الذهبي. أصلح PR #824 موضع `workflow_dispatch.inputs.publish` في سير إصدار Android. أضاف PR #825 استخراج شجرتَي تبعيات Release إلى CI. لم يغيّر أي منهما Kotlin أو Manifest أو هوية التطبيق أو رقم الإصدار أو أسرار التوقيع؛ ولم يضف PR #825 اعتماديات إلى ملفات بناء التطبيق.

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
| `build-anwar-android.yml` | `90349090aaa949bd96ccf2db27e4a41d7f7271a2` |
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
- artifacts في تشغيل ما بعد الدمج: `anwar-android-instrumentation-report` (114,031 bytes؛ SHA-256 `0644de53920e200057df55c59cf0e3b1c076a10b80ee18d66540f8ff771c46fb`)، و`anwar-android-release-dependency-graph` (10,135 bytes؛ SHA-256 `19bee6e92c8616bca8cd271dcb1d8b6744dac5eebe3ab0d2334601c072d1d4a3`)، و`anwar-android-debug-apk` (18,391,794 bytes؛ SHA-256 `a36d1859814675e8d22f2a65eec4ad9e0377b32d38ed96bd5c12f47cb9aea294`). هذه artifacts CI مؤقتة بانتهاء صلاحياتها المبينة في GitHub.
- شجرة التبعيات في artifact ما بعد الدمج تتضمن ملفي compile/runtime مع metadata؛ هي تقرير حلّ Gradle وليست SBOM أو إقرار ترخيص.
- الإصدار العام الأحدث الظاهر في GitHub Releases هو `android-v0.10.56-b75`، نُشر في `2026-12-28 02:29:06 UTC`، ويضم `mofakira-anwar-release.apk` و`mofakira-anwar-update.json` و`anwar-release-keystore.jks.gpg`. رقم التطبيق في المصدر لا يزال 0.10.56 / 75.
- المقارنة من tag `android-v0.10.56-b75` إلى merge commit #825 أظهرت 37 التزامًا متقدمًا، والملفات المتغيرة اقتصرت على `.github/workflows/android-release.yml` و`.github/workflows/build-anwar-android.yml` وملفات `SOVEREIGNTY-KIT/` العشرة؛ لم تتغير ملفات التطبيق أو هوية APK. لذلك لا تستلزم هذه الدفعات الوثائقية وCI إصدار APK جديدًا أو إعادة استخدام versionCode الحالي.

## 5. حالة إعدادات حماية المستودع

آخر قراءة مباشرة ناجحة مسجلة أظهرت `protected=false` لفرع `stable/native-golden`. وقراءة Rulesets الحالية أظهرت قاعدة نشطة واحدة رقم `27608771` تستهدف `~DEFAULT_BRANCH` باسم `main` فقط، ولا تذكر الفرع الذهبي. تعذرت قراءة إعداد Branch Protection الكلاسيكي بسبب صلاحيات تكامل GitHub، لذلك تبقى الحالة الكلاسيكية الحالية غير مؤكدة؛ يجب على المالك إضافة قاعدة صريحة تستهدف `refs/heads/stable/native-golden` والتحقق منها يدويًا.

## 6. اختلافات ووثائق أقدم

ملف `android/README.md` يحتوي في مقدمته أرقام إصدار تاريخية 0.10.11 / 30، وهي لا تطابق ملفات Gradle الحالية 0.10.56 / 75. عند الاختلاف، اعتمد `android/app/build.gradle.kts` وسير CI في الالتزام المرجعي، ثم حدّث README الأصلي في طلب منفصل بعد مراجعة كامل تاريخه.

## 7. ما لم يثبت بعد

- [x] دمج PR #824 وإعادة إصلاح `workflow_dispatch.inputs.publish` فوق الفرع الذهبي الحالي.
- [x] قراءة النتيجة النهائية لبناء Android post-merge run `52213821192` على commit #824؛ انتهى `success`. كما نجح التشغيل الأحدث بعد PR #825 رقم `52214911906`.
- [ ] إجراء تشغيل نشر مضبوط على تغيير فعلي في مصدر Android بعد رفع versionCode؛ لا يُطلب إصدار APK جديد لمجرد تعديل workflow أو الوثائق.
- [ ] نجاح التحديث داخل التطبيق من إصدار إنتاجي سابق إلى إصدار جديد على هاتف فعلي.
- [ ] حفظ نسختين احتياطيتين خارجيتين مستقلتين عن بعضهما وعن GitHub Releases، وإجراء استعادة اختبارية لكل منهما. وجود ملف `anwar-release-keystore.jks.gpg` ضمن أصول الإصدارات لا يثبت وجود نسختين مستقلتين.
- [ ] مطابقة شهادة keystore بعد استعادة مستقلة مع شهادة APK رسمي سبق نشره.
- [ ] تفعيل Branch Protection/Ruleset للفرع الذهبي.
- [ ] إنتاج SBOM بصيغة CycloneDX للتبعيات الفعلية لنطاق Release. محاولة PR #826 الأولى فشلت لأن مسار init script النسبي حُسب من مجلد `android/`؛ صُحح إلى مسار مطلق في CI، وينتظر إعادة التشغيل وartifact صالحًا غير فارغ.
- [ ] اختبار استعادة بيانات كامل من نسخة خارجية على جهاز منفصل.

## 8. قاعدة تحديث سجل الأدلة

عند كل إصدار جديد:
1. حدّث الالتزام المرجعي ورقم التطبيق.
2. حدّث بصمات الملفات التي تغيرت فقط.
3. اربط كل نتيجة CI برقم التشغيل وcommit SHA.
4. افصل بين نتائج JVM والمحاكي والجهاز الحقيقي.
5. لا تنقل بندًا من «غير مثبت» إلى «مؤكد» دون دليل قابل لإعادة الفحص.

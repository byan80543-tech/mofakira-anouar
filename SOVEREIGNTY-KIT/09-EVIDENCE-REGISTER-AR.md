# 09 — سجل الأدلة والحالة التشغيلية

## 1. خط الأساس الذي جرى فحصه

| العنصر | القيمة |
|---|---|
| المستودع | `byan80543-tech/mofakira-anouar` |
| الفرع الذهبي | `stable/native-golden` |
| الالتزام الحالي وقت الجرد | `8d1b3efb8945dce47133becc7dd32d7bb428b155` |
| Git tree | غير مسجل في هذه المراجعة؛ يمكن استخراجه من Git عند الحاجة |
| دمج حزمة الوثائق الأولى | PR #821 |
| دمج حزمة الوثائق الثانية | PR #822 |
| الالتزام الناتج عن PR #822 | `8d1b3efb8945dce47133becc7dd32d7bb428b155` |
| وقت الدمج | 2026-12-28 02:41:37 UTC |
| إصدار Android في المصدر | 0.10.56 |
| versionCode | 75 |
| applicationId | `com.anwar.mofakira` |

PR #821 وPR #822 مدمجان في الفرع الذهبي. كلاهما أضاف وثائق فقط؛ لم يغيّرا ملفات Kotlin أو Gradle أو Manifest.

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
| `build-anwar-android.yml` | `cee9cd5acfedf7826dab19967e6e3fef19036629` |
| `android-release.yml` | `1354e94f95c61fa1711095ad5bfc296ecccc91fe` |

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
- PR #820 لإصلاح موضع `workflow_dispatch.inputs.publish` ما زال مفتوحًا، ورأسه `1aa534aa94b0fe0e9e72943d02318968eafda022` وقاعدة PR القديمة `bc054f90e46c10c53e687bad1b2fe27db6e6e6da`؛ لا نعلن أن الإصلاح مدمج، كما أن حالة الدمج تحتاج إعادة فحص بسبب تغيّر الفرع الذهبي بعد ذلك.
- فحوص PR #820 على رأسه انتهت بنجاح: Quality checks run `52209387799`، وبناء Android run `52209387818` (#3265) انتهى `success`. سجل الوظائف يؤكد نجاح `assembleDebug testDebugUnitTest` وإقلاع محاكي API 35 وتشغيل `connectedDebugAndroidTest` ورفع تقارير الاختبار وAPK Debug. هذا دليل على ذلك الالتزام، وليس إثباتًا لبناء Release موقع أو تحديث إنتاجي.
- تشغيل Android release workflow رقم `52212460626` (#555) على الالتزام `8d1b3efb8945dce47133becc7dd32d7bb428b155` انتهى `failure` مع قائمة وظائف فارغة؛ لا نستنتج منه فشل بناء Android أو توقيع APK، ولا نعده دليل نجاح للنشر.
- PR #822 نفسه دُمج عبر commit `8d1b3efb8945dce47133becc7dd32d7bb428b155`، وفحص Quality checks على رأسه انتهى `success` (run `52212121836`). كان PR توثيقيًا فقط ولم يطلق بناء Android.
- بناء Android ومحاكي API 35 اللذان ثبت نجاحهما أعلاه حدثا على رأس PR #820 القديم، وليس على رأس الفرع الذهبي الحالي بعد PR #822؛ يلزم تشغيل بناء مستقل على رأس الفرع الحالي لإثباته.

## 5. حالة إعدادات حماية المستودع

قراءة GitHub Branch API أظهرت `protected=false` لفرع `stable/native-golden` في وقت الفحص. هذه ملاحظة تشغيلية مهمة: حماية الفرع غير مفعلة في الإعدادات المقروءة. فعّل قواعد الحماية يدويًا من إعدادات GitHub كما هو موضح في `07-LEGAL-AND-KEYS-AR.md`.

## 6. اختلافات ووثائق أقدم

ملف `android/README.md` يحتوي في مقدمته أرقام إصدار تاريخية 0.10.11 / 30، وهي لا تطابق ملفات Gradle الحالية 0.10.56 / 75. عند الاختلاف، اعتمد `android/app/build.gradle.kts` وسير CI في الالتزام المرجعي، ثم حدّث README الأصلي في طلب منفصل بعد مراجعة كامل تاريخه.

## 7. ما لم يثبت بعد

- [ ] مراجعة ودمج إصلاح PR #820 بعد إعادة التحقق من توافقه مع رأس الفرع الذهبي الحالي.
- [ ] نجاح بناء Release موقع من الفرع الذهبي بعد إصلاح سير النشر.
- [ ] نجاح التحديث داخل التطبيق من إصدار إنتاجي سابق إلى إصدار جديد على هاتف فعلي.
- [ ] وجود نسختين خارجيتين مستقلتين من keystore المشفر وإمكانية استعادتهما.
- [ ] مطابقة شهادة keystore المستعاد مع APK رسمي سبق نشره.
- [ ] تفعيل Branch Protection/Ruleset للفرع الذهبي.
- [ ] SBOM كامل للتبعيات العابرة ونصوص تراخيصها.
- [ ] اختبار استعادة بيانات كامل من نسخة خارجية على جهاز منفصل.

## 8. قاعدة تحديث سجل الأدلة

عند كل إصدار جديد:
1. حدّث الالتزام المرجعي ورقم التطبيق.
2. حدّث بصمات الملفات التي تغيرت فقط.
3. اربط كل نتيجة CI برقم التشغيل وcommit SHA.
4. افصل بين نتائج JVM والمحاكي والجهاز الحقيقي.
5. لا تنقل بندًا من «غير مثبت» إلى «مؤكد» دون دليل قابل لإعادة الفحص.

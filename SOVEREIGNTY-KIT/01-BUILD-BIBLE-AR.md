# 01 — إنجيل بناء مفكرة أنوار الذهبية (Android Native)

## 1. هوية البناء

| العنصر | القيمة عند خط الأساس |
|---|---|
| المستودع | `byan80543-tech/mofakira-anouar` |
| الفرع المرجعي | `stable/native-golden` |
| الالتزام المرجعي | `47386fbbba6e2ddb67ee7e985fe8aac035bd95ce` |
| Android source | `android/` |
| applicationId الإنتاجي | `com.anwar.mofakira` |
| versionName | `0.10.56` |
| versionCode | `75` |
| namespace | `com.anwar.mofakira` |
| minSdk / targetSdk / compileSdk | 23 / 35 / 36 |

**تنبيه:** لا تعتمد على أرقام النسخ في `android/README.md`؛ رأس ذلك الملف يحتوي أرقامًا تاريخية أقدم (0.10.11 / 30). ملفات البناء الفعلية `android/app/build.gradle.kts` هي المرجع.

## 2. الأدوات والإصدارات

- JDK: Java 17 (Temurin في CI).
- Node.js: 22.
- Gradle: 8.13 في CI.
- CycloneDX Gradle plugin: 3.6.1 عبر init script مستقل لتوليد SBOM فقط؛ لا يضاف إلى اعتماديات تطبيق Android.
- Android Gradle Plugin: 8.13.2.
- Kotlin Android وCompose plugins: 2.3.21.
- Android SDK Platform: 36.
- Android Build Tools: 36.0.0.
- محاكي CI: Android API 35، صورة x86_64.
- مستودعات Gradle: Google Maven وMaven Central وGradle Plugin Portal للإضافات.

لا يوجد Gradle Wrapper ظاهر في مجلد `android/` عند خط الأساس؛ سير CI يثبت Gradle 8.13 ويستعمل `gradle -p android`. لا تكتب تعليمات `./gradlew` قبل إضافة Wrapper رسمي واختباره.

## 3. إعداد البيئة

1. استنسخ المستودع كاملًا مع سجل Git، لا مجلد `android/` وحده؛ لأن بناء Android يقرأ ملفات من جذر المستودع.
2. ثبّت JDK 17 وNode.js 22.
3. ثبّت Gradle 8.13.
4. ثبّت Android SDK Platform 36 وBuild Tools 36.0.0 وPlatform Tools.
5. اقبل تراخيص Android SDK.
6. افتح المشروع من مجلد `android/` في Android Studio عند الحاجة، مع استخدام إصدارات Gradle وAGP وKotlin أعلاه.
7. شغّل الاختبارات قبل البناء وبعده.

## 4. بناء Debug محليًا

من جذر المستودع:

```sh
gradle -p android :app:bundleNativeProsodyEngine
gradle -p android assembleDebug testDebugUnitTest
```

ناتج APK المعتاد:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

بناء Debug ليس إصدارًا إنتاجيًا. يضيف Gradle اللاحقة `.preview.nativecompose.v3` إلى معرّف الحزمة؛ لذلك لا يحدّث تثبيت الإنتاج `com.anwar.mofakira` ولا يجوز وصفه بأنه APK رسمي.

## 5. اختبارات CI قبل البناء

سير العمل المرجعي: `.github/workflows/build-anwar-android.yml`. ينفذ الاختبارات التالية:

```sh
node scripts/test-android-full-surface-security.mjs
node scripts/test-native-support-ownership.mjs
node scripts/test-native-adhan.mjs
node scripts/test-android-permissions-and-icon.mjs
node scripts/test-android-updater.mjs
node scripts/test-native-workspace-functional.mjs
node scripts/test-native-audio.mjs
node scripts/test-native-audio-controls.mjs
node scripts/test-native-audio-play-mode.mjs
node scripts/test-native-book-export.mjs
node scripts/test-native-pdf-library-reader.mjs
node scripts/test-native-library-manager.mjs
node scripts/test-native-adhkar.mjs
node scripts/generate-native-adhkar-catalog.mjs
node scripts/test-native-tasbih.mjs
node scripts/test-native-notebook.mjs
node scripts/test-android-physical-security.mjs
node scripts/test-android-obscured-touch-shield.mjs
node scripts/test-android-shadow-ledger.mjs
node scripts/test-native-writing-editor.mjs
node scripts/test-native-in-app-keyboard.mjs
node scripts/test-native-compose-entry.mjs
node --test scripts/test-native-prosody-clock-catalog.mjs
node --test scripts/test-native-prosody-clock-navigation.mjs
node scripts/test-native-notebook-archive.mjs
node scripts/test-native-gateway.mjs
node scripts/test-native-web-audio.mjs
node scripts/test-android-native-separation.mjs
```

ثم:

```sh
gradle -p android :app:bundleNativeProsodyEngine
gradle -p android assembleDebug testDebugUnitTest
gradle -p android :app:connectedDebugAndroidTest
```

الخطوات الأخيرة تُشغّل اختبارات الجهاز على محاكي Android API 35 بعد إقلاعه. المرجع النهائي لترتيب CI هو ملف Workflow نفسه، فقد تتغير القائمة مع كل تحديث.

لتوليد قائمة مكونات CycloneDX لتبعيات Release فقط، بعد تهيئة Java وGradle والاتصال بمستودعات Gradle:

```sh
gradle -p android :app:cyclonedxDirectBom --init-script SOVEREIGNTY-KIT/tools/cyclonedx-sbom.init.gradle --console=plain
```

المخرجات JSON وXML في `android/app/build/reports/cyclonedx-direct/`. يستخدم الملف الإصدارات المثبتة في init script، ويضم `releaseCompileClasspath` و`releaseRuntimeClasspath` فقط، ويُفشل التوليد عند وجود تبعية غير محلولة. لا تُعد أسماء التراخيص المستخرجة بديلًا عن المراجعة القانونية لملفات LICENSE/NOTICE.

## 6. أصول تُولّد أثناء البناء

تُنتج مهام Gradle الأصول التالية من مصادرها المعتمدة:
- صوت الأذان: `assets/adhan/beautiful-adhan.ogg` إلى أصول APK المحلية.
- محرك العروض: ملفات `prosody/*.js` و`prosody/meters/*.js` عبر `scripts/build-native-prosody-bundle.mjs`.
- كتالوج ساعة العروض: عبر `scripts/export-native-prosody-clock-catalog.mjs`.
- كتالوج الأذكار: `official-adhkar.js` عبر `scripts/generate-native-adhkar-catalog.mjs`.

لا تعدّل ملفات الناتج داخل `build/`؛ عدّل المصدر المعتمد فقط.

## 7. الإصدار الإنتاجي والتوقيع

- معرّف الإنتاج الثابت: `com.anwar.mofakira`.
- اسم alias: `anwar-release`.
- متغيرات البناء: `ANWAR_RELEASE_KEYSTORE_PATH` و`ANWAR_RELEASE_PASSWORD`.
- سر GitHub Actions: `ANWAR_RELEASE_PASSWORD` (يجب أن يطابق شرط الطول المحدد في Workflow).
- يجب أن يحتفظ كل إصدار بشهادة التوقيع نفسها. لا تنشئ مفتاحًا بديلًا عند غياب الأصل.
- يرفع `versionCode` في كل إصدار منشور، ولا يعاد استخدام رقم سابق.
- سير النشر يستعيد ملف التوقيع المشفر من أصول الإصدار الرسمي وفق تعليماته، ثم يبني ويوقع APK.
- لا تحفظ ملف JKS أو كلمة مروره في Git أو داخل هذه الحزمة.

## 8. حالة مسار النشر عند هذا التوثيق

- Workflow النشر: `.github/workflows/android-release.yml`.
- بقي PR #820 الأصلي مسارًا منفصلًا؛ نُقل إصلاح مدخل النشر اليدوي إلى الفرع الذهبي عبر PR #824 (merge commit `4099964bfdd8171a83c9e3974a9b668101eb07ac`).
- فحوص PR #824 (quality `52213196062` وAndroid `52213196085`) نجحت، كما انتهى بناء ما بعد الدمج #824 رقم `52213821192` بنتيجة `success`.
- الإصدار المنشور الظاهر عند المراجعة لا يزال `0.10.56 / 75`؛ لا تُنشئ إصدارًا جديدًا بسبب تغييرات الوثائق أو تقارير CI فقط.
- دمج وثائق فقط لا يشغّل بالضرورة بناء Android؛ مسارات CI محددة بملفات Android ومصادرها.

## 9. تشغيل التطبيق على جهاز حقيقي

قبل قبول إصدار:
1. ثبّت نسخة اختبار ذات هوية معاينة منفصلة.
2. تحقق من فتح بوابة الدخول والصفحة الرئيسية الأصلية.
3. أنشئ عملًا واحفظه وأغلق التطبيق وافتحه.
4. اختبر قفل الدفتر والتشفير والاستعادة في بيانات اختبار.
5. اختبر خدمات الصوت والأذان والتنبيهات وفق خطة القبول.
6. تحقق من تحديث إنتاجي موقع فوق إصدار إنتاجي سابق، مع بقاء البيانات.
7. سجّل الجهاز وإصدار Android ورقم التطبيق والالتزام ونتائج كل اختبار.

## 10. تشخيص الأعطال

| العَرَض | أول ما يجب فحصه |
|---|---|
| فشل Gradle في حل الإضافات | Gradle 8.13 وAGP 8.13.2 ومستودعات Google/Maven |
| فشل توليد الأصول | Node.js 22، ومصادر `prosody/` و`scripts/` و`assets/adhan/` |
| فشل SDK | Platform 36 وBuild Tools 36.0.0 والتراخيص |
| فشل اختبار المحاكي | إقلاع API 35 وسجلات adb ومهمة CI التي فشلت |
| رفض تثبيت تحديث | applicationId وversionCode وشهادة التوقيع وبصمة APK |
| فشل التوقيع | السر الصحيح، مسار keystore، alias؛ لا تُنشئ مفتاحًا جديدًا |
| غياب بيانات Chrome/PWA | بيانات Android منفصلة؛ استخدم مسار النسخ المشفرة المدعوم بدل افتراض النقل التلقائي |

## 11. قاعدة منع فقدان الهوية

لا تغيّر package ID أو مفتاح التوقيع أو قناة التحديث أو المسارات الأساسية دون تحليل أثر وموافقة المالك. لا تخلط تطبيق Android الأصلي مع TWA أو APK الويب. أي تعديل يجب أن يثبت أنه لا يقطع تحديث النسخة الذهبية المثبتة.

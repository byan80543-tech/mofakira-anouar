# 01 — إنجيل بناء مفكرة أنوار الذهبية (Android Native)

## 1. ما الذي نبنيه؟

نبني تطبيق Android أصليًا بمعرّف حزمة إنتاجي ثابت `com.anwar.mofakira`. مصدر Android في `android/`، وليس ملف APK ولا نسخة ويب مغلفة. لا تستبدل هذا المصدر بمجلد الويب أو بملف APK مفكوك.

## 2. خط الأساس من ملفات المصدر

| العنصر | القيمة الموثقة |
|---|---|
| Android Gradle Plugin | 8.13.2 |
| Kotlin Gradle plugins | 2.3.21 |
| Java/JDK المستخدم في CI | Eclipse Temurin 17 |
| Gradle المستخدم في CI | 8.13 |
| Node.js المستخدم في CI | 22 |
| compileSdk | 36 |
| targetSdk | 35 |
| minSdk | 23 |
| Android Build Tools في CI | 36.0.0 |
| محاكي CI | Android API 35، صورة x86_64 |
| applicationId | `com.anwar.mofakira` |
| versionName عند الالتزام المرجعي | `0.10.56` |
| versionCode عند الالتزام المرجعي | `75` |

مصادر هذه القيم: `android/build.gradle.kts`، `android/app/build.gradle.kts`، و`.github/workflows/build-anwar-android.yml` عند الالتزام المرجعي المسجل في الصفحة الرئيسية للحزمة.

## 3. إعداد بيئة البناء

يلزم جهاز تطوير أو عامل CI يدعم Android SDK، مع:
- JDK 17.
- Node.js 22 لأن بعض أصول Android تُولّد من ملفات JavaScript وأدوات Node الموجودة في جذر المستودع.
- Gradle 8.13.
- Android SDK Platform 36 وBuild Tools 36.0.0.
- Android Platform Tools لتثبيت التطبيق وتشغيل اختبارات الجهاز.

لا تفترض وجود Gradle Wrapper؛ سير CI الموثق يثبت Gradle 8.13 ويشغله عبر الأمر `gradle -p android`. يجب التحقق من وجود ملفات wrapper في الالتزام المراد بناؤه قبل إعطاء تعليمات تعتمد عليها.

## 4. خطوات البناء والاختبار

من جذر المستودع:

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
node scripts/test-native-tasbih.mjs
node scripts/test-native-notebook.mjs
node scripts/test-android-physical-security.mjs
node scripts/test-android-obscured-touch-shield.mjs
node scripts/test-android-shadow-ledger.mjs
node scripts/test-native-writing-editor.mjs
node scripts/test-native-in-app-keyboard.mjs
node scripts/test-native-compose-entry.mjs
node scripts/test-native-notebook-archive.mjs
node scripts/test-native-gateway.mjs
node scripts/test-native-web-audio.mjs
node scripts/test-android-native-separation.mjs

gradle -p android :app:bundleNativeProsodyEngine
gradle -p android assembleDebug testDebugUnitTest
```

هذه قائمة تمثيلية للأوامر الموجودة في سير البناء عند خط الأساس؛ ملف `.github/workflows/build-anwar-android.yml` هو المرجع الكامل لقائمة الاختبارات وترتيبها. لا تعتبر تشغيل مجموعة جزئية بديلًا عن تشغيل CI الكامل.

بعد نجاح اختبارات الوحدة، يشغّل CI محاكي Android API 35 ويثبت APK وينفذ اختبارات Android Instrumentation. يجب الرجوع إلى ملف سير العمل وسجل التشغيل لمعرفة الأوامر الكاملة ونتائج كل مهمة.

## 5. مكان ناتج APK

ناتج البناء المحلي المعتاد:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

هذا APK من نوع Debug للاختبار، وليس تحديثًا إنتاجيًا موقعًا بالمفتاح الرسمي. لا توزعه على أنه إصدار رسمي، ولا تتوقع أن يحدّث تثبيت الإنتاج ذي التوقيع الدائم.

## 6. البناء الإنتاجي والتوقيع والتحديث

- قناة الذهبية الرسمية مرتبطة بالفرع `stable/native-golden`.
- يجب الحفاظ على `applicationId = com.anwar.mofakira` وعدم تغيير مفتاح التوقيع.
- يستخدم بناء Release متغير البيئة `ANWAR_RELEASE_KEYSTORE_PATH` ومسـر GitHub Actions `ANWAR_RELEASE_PASSWORD`، واسم alias هو `anwar-release`.
- يحتفظ سير النشر بنسخة مشفرة من ملف التوقيع ضمن أصول إصدار Android الرسمي، ويستعيدها داخل عامل CI المؤقت للتحقق والتوقيع.
- لا ترفع keystore مكشوفًا إلى Git أو ترسله في المحادثات.
- قبل كل إصدار يجب زيادة `versionCode` وعدم إعادة استخدام رقم سبق نشره.
- لا يُقبل النشر إلا من المصدر الذهبي الموثق وبعد نجاح فحوص المصدر والهوية والبناء.
- لا يعني نجاح Debug أو نجاح بناء محلي أن الإصدار الرسمي نُشر أو أن قناة التحديث داخل التطبيق استلمته.

**حالة سير النشر عند إعداد هذه الوثيقة:** يوجد PR رقم 820 مفتوح لإصلاح موضع `workflow_dispatch.inputs.publish` في `.github/workflows/android-release.yml`. لا تعتبر تشغيل النشر اليدوي متاحًا أو الإصلاح مدمجًا حتى يُراجع PR ويُدمج وتنجح اختبارات سير العمل. مسار `workflow_run` وشروط التوقيع يجب أن تبقى محفوظة.

## 7. اختبار التطبيق على جهاز فعلي

قبل قبول أي إصدار:
1. تثبيت نسخة الاختبار المناسبة دون المساس بتثبيت الإنتاج أو بياناته.
2. تشغيل التطبيق والتحقق من بوابة الدخول والواجهة الأصلية.
3. تجربة إنشاء عمل وحفظه وإغلاق التطبيق وإعادة فتحه.
4. اختبار القفل والتشفير والاستعادة وفق خطة القبول.
5. اختبار الصوت والخدمات الخلفية عند الحاجة.
6. اختبار تحديث إصدار إنتاجي فوق الإصدار السابق مع الحفاظ على هوية الحزمة والتوقيع.
7. تسجيل نوع الجهاز وإصدار Android ونسخة التطبيق ونتائج الاختبار.

## 8. تشخيص الأعطال

| العَرَض | أول ما يجب فحصه |
|---|---|
| فشل Gradle في حل الإضافات | إصدارات Gradle وAGP وKotlin واتصال مستودعات Google/Maven Central |
| فشل مهام توليد الأصول | Node.js 22، ملفات `scripts/`، وملفات المصدر المشتركة |
| فشل SDK | تثبيت Platform 36 وBuild Tools 36.0.0 وقبول التراخيص |
| فشل اختبار المحاكي | سجل مهمة CI، إقلاع API 35، ونتائج adb |
| رفض Android تثبيت تحديث | applicationId، versionCode، شهادة التوقيع، وسلامة APK |
| فشل توقيع Release | وجود السر بالاسم الصحيح، استعادة keystore المشفر، وصحة alias؛ لا تنشئ مفتاحًا بديلًا |
| التطبيق لا يرى بيانات الويب | هذا متوقع؛ تخزين Android الأصلي منفصل عن بيانات Chrome/PWA ولا يحدث انتقال تلقائي |

## 9. قاعدة منع فقدان الهوية

أي مبرمج يستلم المشروع ممنوع عليه تغيير package ID أو مفتاح التوقيع أو قناة التحديث أو مسار `android/` قبل توثيق أثر التغيير والحصول على موافقة صاحب المشروع. لا يُقبل «إصلاح» يخلق تطبيقًا جديدًا لا يستطيع تحديث النسخة الذهبية المثبتة.

# 04 — سجل التبعيات والمكونات

## 1. قواعد هذا السجل

الإصدارات أدناه أعيدت مطابقتها مع `android/app/build.gradle.kts` و`android/build.gradle.kts` في خط الأساس `e035b146e8564aa2e6ff420767d9931b2e2347e7`. ملف التطبيق هو مصدر الإصدارات المباشرة، وملف `android/build.gradle.kts` مصدر إصدارات إضافات Gradle؛ لا يوجد Version Catalog في مجلد `android/` الحالي. ترخيص المشروع upstream لا يُعد متحققًا نهائيًا إلا بعد حفظ ملف LICENSE/NOTICE المطابق للإصدار المستخدم. لا تستبدل مكتبة لمجرد وجود بديل؛ يجب اختبار توافقها وأثرها على بيانات التطبيق وسلوكه.

## 2. أدوات البناء

| المكوّن | الإصدار | الاستخدام | حالة الترخيص |
|---|---:|---|---|
| Android Gradle Plugin | 8.13.2 | مهام بناء Android | راجع ترخيص توزيع Google Maven |
| Kotlin Android Plugin | 2.3.21 | تجميع Kotlin | راجع Apache-2.0 من الإصدار |
| Kotlin Compose Plugin | 2.3.21 | تكامل Compose | راجع Apache-2.0 من الإصدار |
| Gradle | 8.13 في CI | تشغيل البناء | Apache-2.0؛ احفظ النص |
| CycloneDX Gradle plugin | 3.6.1 عبر init script فقط | توليد SBOM لتبعيات Release، ولا يُحزم داخل APK | Apache-2.0؛ راجع `SOVEREIGNTY-KIT/tools/cyclonedx-sbom.init.gradle` |
| Eclipse Temurin JDK | 17 | بيئة Java | احفظ ترخيص توزيع Temurin |
| Node.js | 22 | توليد الموارد والاختبارات | MIT؛ احفظ النص |
| Android SDK Platform | 36 | واجهات البناء | شروط Android SDK |
| Android Build Tools | 36.0.0 | أدوات APK | شروط Android SDK |
| GitHub Actions | مراجع commit مثبتة | CI والنشر | راجع شروط كل Action |

## 3. مكتبات Android المباشرة

| المكتبة | الإصدار/المصدر | الغرض | الترخيص المتوقع* |
|---|---:|---|---|
| androidx.compose:compose-bom | 2026.06.01 | توحيد نسخ Compose | Apache-2.0 |
| androidx.activity:activity-compose | 1.13.0 | ربط Compose بالـ Activity | Apache-2.0 |
| androidx.lifecycle:lifecycle-viewmodel-ktx | 2.10.0 | ViewModel | Apache-2.0 |
| androidx.lifecycle:lifecycle-runtime-ktx | 2.10.0 | دورة الحياة | Apache-2.0 |
| kotlinx-coroutines-android | 1.11.0 | العمليات غير المتزامنة | Apache-2.0 |
| androidx.compose.ui:ui | عبر BOM | واجهة Compose | Apache-2.0 |
| androidx.compose.ui:ui-tooling-preview | عبر BOM | أدوات المعاينة | Apache-2.0 |
| androidx.compose.material3:material3 | عبر BOM | Material 3 | Apache-2.0 |
| androidx.compose.ui:ui-tooling | عبر BOM، Debug | أدوات تطوير | Apache-2.0 |
| androidx.core:core-ktx | 1.16.0 | واجهات Android الأساسية | Apache-2.0 |
| androidx.biometric:biometric | 1.1.0 | التحقق الحيوي | Apache-2.0 |
| androidx.javascriptengine:javascriptengine | 1.1.1 | تشغيل محرك العروض داخل sandbox | Apache-2.0 |
| androidx.work:work-runtime-ktx | 2.10.1 | الجدولة المحلية | Apache-2.0 |
| androidx.media3:media3-exoplayer | 1.11.1 | تشغيل الصوت | Apache-2.0 |
| androidx.media3:media3-session | 1.11.1 | جلسة الوسائط والتحكم | Apache-2.0 |

## 4. مكتبات الاختبار المباشرة

| المكتبة | الإصدار | الاستخدام | الترخيص المتوقع* |
|---|---:|---|---|
| JUnit | 4.13.2 | اختبارات JVM | EPL-1.0 أو ترخيص الإصدار المنشور؛ تحقق |
| kotlinx-coroutines-test | 1.11.0 | اختبار Coroutines | Apache-2.0 |
| org.json | 20240303 | JSON في اختبارات JVM | JSON License؛ تحقق واحفظ |
| androidx.test:core | 1.7.0 | أدوات اختبار Android | Apache-2.0 |
| androidx.test.ext:junit | 1.3.0 | JUnit على Android | Apache-2.0 |
| androidx.test:runner | 1.7.0 | تشغيل اختبارات الجهاز | Apache-2.0 |

*الترخيص المتوقع تصنيف أولي وليس إقرارًا قانونيًا نهائيًا. يجب مطابقة النص مع artifact الفعلي.

## 5. مصادر خارجية وأدوات CI

- Gradle plugin repositories: Google، Maven Central، Gradle Plugin Portal.
- GitHub Actions في سير Android: checkout، setup-node، setup-java، setup-android، setup-gradle؛ المراجع مثبتة على commit SHA داخل workflow.
- بيئة البناء الموثقة: Gradle 8.13، JDK 17، Node.js 22، Android SDK Platform 36.
- أوامر استخراج الشجرة المحلولة لإصدار الإنتاج: `gradle -p android :app:dependencies --configuration releaseCompileClasspath --console=plain` و`gradle -p android :app:dependencies --configuration releaseRuntimeClasspath --console=plain`.
- أمر SBOM لنطاق إصدار Android: `gradle -p android :app:cyclonedxDirectBom --init-script "$PWD/SOVEREIGNTY-KIT/tools/cyclonedx-sbom.init.gradle" --console=plain`. ينتج JSON وXML في `android/app/build/reports/cyclonedx-direct/`، ويضم فقط `releaseCompileClasspath` و`releaseRuntimeClasspath`، مع إيقاف المهمة عند تعذر حل تبعية.
- أدوات Node في `scripts/` لتجميع محرك العروض وتوليد كتالوج العروض والأذكار وتشغيل اختبارات القبول.

## 6. بدائل يمكن تقييمها عند الضرورة

| الحاجة | البديل المرشح | ما يجب الحفاظ عليه |
|---|---|---|
| التخزين المحلي | Android SharedPreferences أو SQLite/Room إذا تقرر إدخاله مستقبلًا | التوافق مع مخططات البيانات والترحيل والتشفير |
| تشفير القيم | Android Keystore مع AES-GCM | المصادقة والتحقق ورفض الكتابة عند فشل القراءة |
| جدولة المهام | WorkManager وAlarmManager | دقة المنبهات وسياسات Android |
| تشغيل الوسائط | Media3 أو Android Media APIs | MediaSession وAudio Focus والتشغيل الخلفي |
| تشغيل محرك العروض | JavaScriptSandbox أو محرك محلي بديل | عدم إدخال WebView أو واجهة ويب، وتطابق نتائج المحرك |

## 7. حالة الاكتمال

- [x] استخراج الاعتماديات المباشرة من `android/app/build.gradle.kts`.
- [x] استخراج إضافات البناء من `android/build.gradle.kts`.
- [x] توثيق مستودعات Gradle وإصدارات CI.
- [x] استخراج شجرة الاعتماديات العابرة للإصدار Release والتحقق من تقرير Gradle المحلول في CI بعد PR #825.
- [x] إنتاج SBOM بصيغة CycloneDX 1.6 لنطاقَي `releaseCompileClasspath` و`releaseRuntimeClasspath` في CI؛ فحص PR #826 نجح ورفع artifact باسم `anwar-android-release-sbom`.
- [x] فحص اكتمال حقول بيانات الترخيص داخل SBOM: ظهرت metadata لكل المكوّنات الـ146 (145 Apache-2.0 وواحد MIT).
- [ ] مطابقة نصوص الترخيص والإشعارات LICENSE/NOTICE يدويًا مع النسخ الفعلية لكل dependency؛ وجود metadata في SBOM لا يكفي لإقرار قانوني.
- [ ] حفظ نسخة دائمة مع كل إصدار إنتاجي خارج مدة احتفاظ GitHub Actions، وتسجيل بصمتها في سجل الأدلة.
- [ ] تسجيل رابط المصدر الأصلي وآخر إصدار معروف وحالة الصيانة لكل dependency.
- [ ] فحص الثغرات وتسجيل تاريخ الفحص ونتيجته.
- [ ] حفظ ملفات LICENSE وNOTICE المطابقة لكل اعتماد مباشر وعابر.
- [ ] تسجيل رابط المصدر الأصلي وآخر إصدار معروف وحالة الصيانة.
- [ ] فحص الثغرات وتسجيل تاريخ الفحص ونتيجته.

**لا توجد Room أو SQLite كاعتمادية مباشرة معلنة في ملف Gradle عند هذا الخط الأساس؛ لا تكتب أنها مستخدمة فعليًا دون إضافة موثقة.**

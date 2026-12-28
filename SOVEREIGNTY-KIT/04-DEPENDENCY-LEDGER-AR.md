# 04 — سجل التبعيات والمكونات

## 1. الغرض

يبيّن هذا السجل ما يحتاجه بناء Android، ولماذا يُستخدم، وأين يُراجع ترخيصه، وما البديل الذي يمكن تقييمه إذا توقف المشروع أو تغير الترخيص. لا يعني ذكر بديل أن استبداله آمن أو متوافق دون اختبارات.

## 2. إضافات البناء

| المكوّن | الإصدار عند خط الأساس | الاستخدام | الترخيص/التحقق |
|---|---:|---|---|
| Android Gradle Plugin | 8.13.2 | بناء حزمة Android | يلزم حفظ/مراجعة ترخيص Google Maven |
| Kotlin Android Plugin | 2.3.21 | لغة التطبيق وبناء Kotlin | Apache-2.0؛ تحقق من نص الإصدار |
| Kotlin Compose Plugin | 2.3.21 | تكامل Compose مع Kotlin | Apache-2.0؛ تحقق من نص الإصدار |
| Gradle | 8.13 في CI | تشغيل مهام البناء | Apache-2.0 |
| JDK Temurin | 17 في CI | بيئة تشغيل Gradle وتجميع Java/Kotlin | راجع ترخيص توزيع Temurin |
| Node.js | 22 في CI | توليد حزم وكتالوجات واختبارات JavaScript | MIT |
| Android SDK Platform | 36 | واجهات Android المستهدفة للبناء | شروط Android SDK |
| Android Build Tools | 36.0.0 | أدوات تجهيز APK | شروط Android SDK |

## 3. مكتبات Android المباشرة

الإصدارات التالية مأخوذة من `android/app/build.gradle.kts` عند الالتزام المرجعي:

| المكتبة | الإصدار/المصدر | الغرض | الترخيص المرجح للمكوّن |
|---|---|---|---|
| androidx.compose:compose-bom | 2026.06.01 | توحيد إصدارات Compose | Apache-2.0 |
| androidx.activity:activity-compose | 1.13.0 | تكامل Activity مع Compose | Apache-2.0 |
| androidx.lifecycle:lifecycle-viewmodel-ktx | 2.10.0 | ViewModel ودورة الحياة | Apache-2.0 |
| androidx.lifecycle:lifecycle-runtime-ktx | 2.10.0 | مراقبة دورة الحياة | Apache-2.0 |
| kotlinx-coroutines-android | 1.11.0 | مهام غير متزامنة على Android | Apache-2.0 |
| androidx.compose.ui:ui | BOM | واجهة Compose | Apache-2.0 |
| androidx.compose.ui:ui-tooling-preview | BOM | معاينة Compose | Apache-2.0 |
| androidx.compose.material3:material3 | BOM | عناصر Material 3 | Apache-2.0 |
| androidx.core:core-ktx | 1.16.0 | توافق وواجهات Android الأساسية | Apache-2.0 |
| androidx.biometric:biometric | 1.1.0 | واجهات التحقق الحيوي | Apache-2.0 |
| androidx.javascriptengine:javascriptengine | 1.1.1 | تشغيل JavaScript محدود | Apache-2.0 |
| androidx.work:work-runtime-ktx | 2.10.1 | أعمال مجدولة | Apache-2.0 |
| androidx.media3:media3-exoplayer | 1.11.1 | تشغيل الوسائط | Apache-2.0 |
| androidx.media3:media3-session | 1.11.1 | جلسات الوسائط والتحكم | Apache-2.0 |

## 4. مكتبات الاختبار

| المكتبة | الإصدار | الاستخدام |
|---|---:|---|
| JUnit | 4.13.2 | اختبارات الوحدة |
| kotlinx-coroutines-test | 1.11.0 | اختبار coroutines |
| org.json | 20240303 | تنفيذ JSON في اختبارات JVM |
| androidx.test:core | 1.7.0 | أدوات اختبار Android |
| androidx.test.ext:junit | 1.3.0 | تكامل JUnit مع Android |
| androidx.test:runner | 1.7.0 | تشغيل اختبارات الجهاز |

## 5. التبعيات الخارجية وأدوات CI

يجب إكمال الجرد من ملفات workflow وملفات المصدر:
- GitHub Actions: checkout، setup-node، setup-java، setup-android، setup-gradle؛ جميعها مثبتة في سير CI على مراجع commit محددة.
- مصادر Gradle: Google Maven وMaven Central وGradle Plugin Portal.
- أدوات بناء محرك العروض وكتالوج الساعة وكتالوج الأذكار ضمن `scripts/`.

## 6. بدائل التقييم

| الحاجة | البديل الذي يمكن دراسته | شرط الاستبدال |
|---|---|---|
| قاعدة بيانات محلية | SQLite مباشرة أو Room إذا أُدخلت لاحقًا | لا تفترض أن Room مستخدمة الآن؛ افحص مخطط التخزين أولًا |
| جدولة المهام | WorkManager أو AlarmManager وفق الحاجة | الحفاظ على دقة التنبيه وسياسات Android |
| تشغيل الوسائط | Media3/ExoPlayer أو واجهات Android الأصلية | الحفاظ على MediaSession والصوت الخلفي وAudio Focus |
| التشفير | Android Keystore مع AES-GCM ومكتبات Android القياسية | لا تستبدل التشفير بخوارزمية منزلية أو مكتبة غير مدققة |
| واجهة المستخدم | Android Views أو Jetpack Compose | الحفاظ على متطلبات Native Golden واختبارات الواجهة |

## 7. حالة التحقق

- **الإصدارات المباشرة أعلاه:** مستخرجة من ملفات المصدر.
- **التراخيص:** تصنيف أولي وفق تراخيص المشاريع المعروفة؛ يجب حفظ نصوص LICENSE الفعلية من كل إصدار والتحقق منها قبل اعتماد سجل قانوني نهائي.
- **التبعيات العابرة:** لم يُستخرج SBOM كامل بعد.
- **الثغرات:** يجب فحصها دوريًا عبر Dependabot/CodeQL أو أداة تدقيق تبعيات مناسبة، وتسجيل تاريخ الفحص ونتيجته.
- **بدائل المكتبات:** مقترحات تقييم وليست قرارات تغيير.

## 8. مهام الإكمال

- [ ] استخراج dependency tree كامل لإصدار Release.
- [ ] إنشاء SBOM بصيغة SPDX أو CycloneDX وحفظه مع كل إصدار.
- [ ] جمع ملفات LICENSE وNOTICE للإصدارات المباشرة والعابرة.
- [ ] تسجيل رابط المشروع الأصلي وآخر إصدار معروف وحالة الصيانة لكل مكتبة.
- [ ] تسجيل سياسة التحديث والإصدار الأدنى المتوافق.

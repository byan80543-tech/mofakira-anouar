# 06 — اختبارات القبول: معيار النجاح لصاحب المشروع

## 1. درجات الدليل

ميّز بين:
- **اختبار مصدر:** فحص كود أو إعداد دون تشغيل.
- **اختبار JVM:** تشغيل `testDebugUnitTest`.
- **اختبار جهاز/محاكي:** تشغيل `connectedDebugAndroidTest`.
- **اختبار جهاز حقيقي:** تثبيت وتشغيل على هاتف فعلي.
- **اختبار تسليم:** مبرمج جديد يبني ويختبر من نسخة نظيفة.

لا تكتب «ناجح» إلا إذا نُفّذ الاختبار على commit وإصدار محددين.

## 2. اختبارات المنتج بلغة بسيطة

### أ. الهوية والدخول
- [ ] افتح التطبيق من أيقونته وتأكد من ظهور بوابة الدخول.
- [ ] تحقق من أن معرّف Release هو `com.anwar.mofakira`.
- [ ] تحقق من أن APK Debug يحمل لاحقة المعاينة ولا يلتبس بإصدار الإنتاج.
- [ ] تحقق من أن الشاشات الرئيسية أصلية Android؛ محرك العروض يستخدم JavaScriptSandbox محليًا وليس واجهة WebView.
- [ ] تحقق من تحديث إصدار إنتاجي فوق الإصدار السابق دون إزالة البيانات.

### ب. الكتابة والحفظ
- [ ] أنشئ عملًا جديدًا بعنوان ونص عربي.
- [ ] اكتب أسطرًا متعددة ونصًا طويلًا وتنسيقات وجداول.
- [ ] أغلق المحرر ثم افتحه؛ تحقق من بقاء المسودة.
- [ ] أغلق التطبيق وأعد تشغيله؛ تحقق من بقاء الأعمال.
- [ ] أنشئ عملين منفصلين وتأكد من عدم دمجهما.
- [ ] اختبر لوحة المفاتيح النظامية وإدخال العربية والأرقام والرموز.

### ج. القفل والتشفير
- [ ] اقفل الدفتر ثم أعد فتحه بمصادقة الجهاز.
- [ ] اختبر إلغاء المصادقة وتأكد من بقاء المحتوى محميًا.
- [ ] اختبر انتهاء مهلة المصادقة وإعادة التحقق.
- [ ] اختبر غياب مفتاح Keystore أو إبطاله على نسخة اختبار فقط؛ يجب عدم إنشاء مفتاح بديل فوق بيانات موجودة.
- [ ] اختبر تلف السجل الرئيسي ووجود نسخة احتياطية؛ يجب عرضها للقراءة فقط أو رفض الفتح دون كتابة فوق الأصل.

### د. النسخ والاستعادة
- [ ] صدّر نسخة `anwar-vault` محمية بكلمة مرور اختبار قوية.
- [ ] تحقق من أن الملف غير فارغ وأن SHA-256 مسجل.
- [ ] استعد النسخة في تثبيت منفصل.
- [ ] قارن عدد الأعمال والعناوين والنصوص والوسوم والروابط والتاريخ والتنسيقات.
- [ ] اختبر كلمة مرور خاطئة وملفًا تالفًا وإصدار صيغة غير مدعوم.
- [ ] تأكد أن فشل الاستعادة لا يغيّر البيانات الأصلية.

### هـ. الصلاة والأذان والتذكيرات
- [ ] غيّر المدينة وطريقة الحساب والمنطقة الزمنية واحفظ الإعدادات.
- [ ] أعد فتح الشاشة وتحقق من بقاء الإعدادات.
- [ ] اختبر الجدولة وإعادة الجدولة بعد الإقلاع وتغيير الوقت والمنطقة الزمنية.
- [ ] اختبر تشغيل الأذان المحلي وAudio Focus وإيقافه.
- [ ] اختبر التذكير اليومي المحلي بعد إعادة تشغيل الهاتف.

### و. الصوت والقرآن
- [ ] شغّل مادة من الكتالوج المعتمد.
- [ ] انتقل إلى شاشة أخرى ثم اقفل الشاشة؛ تحقق من استمرار الخدمة حسب سياسة التشغيل.
- [ ] اختبر أزرار التحكم من إشعار Android.
- [ ] اختبر Audio Focus عند وصول مصدر صوت آخر.
- [ ] تحقق من أن محتوى الأذان المستخدم هو الأصل المحلي المضمّن.

### ز. العروض والمكتبة وAnouarX
- [ ] حلّل بيتًا معروف البحر وتحقق من النتيجة.
- [ ] افتح ساعة العروض وتحقق من كتالوج البحور الستة عشر.
- [ ] افتح كتاب PDF وانتقل بين الصفحات.
- [ ] أنشئ أرشيف AnouarX وافتحه في التطبيق المستقل المتوافق.
- [ ] تأكد أن أرشيف AnouarX ليس نسخة استعادة لخزنة المفكرة.

## 3. اختبارات المصدر الآلية التي يشغّلها CI

من جذر المستودع، يجب أن تشمل مجموعة Android على الأقل:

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
gradle -p android :app:bundleNativeProsodyEngine
gradle -p android assembleDebug testDebugUnitTest
gradle -p android :app:connectedDebugAndroidTest
```

قائمة CI الحقيقية في `.github/workflows/build-anwar-android.yml` هي المرجع إذا تغيرت الاختبارات أو ترتيبها.

## 4. مجموعات الاختبارات الموجودة

- اختبارات JVM في `android/app/src/test/java/com/anwar/mofakira/` تشمل دفتر الكتابة وCodec والمجال وViewModel، تصنيف المحرر، تحويل النص، لوحة المفاتيح، القفل، سياسة التحديث، البحث، EPUB، والتنبيهات.
- اختبارات الجهاز في `android/app/src/androidTest/java/com/anwar/mofakira/` تشمل الحافظة، لوحة المفاتيح، صوت الأذان، أمان التطبيق، الحماية من اللمس المغطى، كتالوج الوسائط، جدولة الصلاة، مخزن إعدادات الصلاة، ساعة العروض، وسجل الحماية.

## 5. اختبار التحديث الرسمي

- [ ] تأكد أن الإصدار المنشور أحدث من المثبت.
- [ ] تحقق من ظهور نافذة التحديث داخل التطبيق.
- [ ] وافق على التنزيل.
- [ ] تحقق من SHA-256 وpackageName وversionCode قبل فتح المثبت.
- [ ] وافق على مثبت Android.
- [ ] افتح التطبيق بعد التحديث وتأكد من بقاء البيانات.
- [ ] تحقق أن شهادة التوقيع مطابقة للإصدار السابق.

## 6. نموذج تسجيل نتيجة

لكل اختبار سجّل: التاريخ UTC، اسم الاختبار، إصدار التطبيق وversionCode، commit SHA، الجهاز وإصدار Android، النتيجة (ناجح/فاشل/غير منفذ)، خطوات إعادة الإنتاج، السجل أو الصورة، ومن نفذه.

## 7. حالة الأدلة عند إنشاء هذه المراجعة

- فُحصت ملفات المصدر وقائمة CI والاختبارات الموجودة.
- دمج PR #821 كان تغييرًا وثائقيًا فقط؛ لم يشغّل هذا التوثيق اختبار Android كاملًا.
- لا توجد نتيجة جهاز حقيقي جديدة مرتبطة بهذه الدفعة.
- لا تعتبر run النشر رقم 52211354215 اختبار بناء Android؛ تفاصيل الحالة في [سجل الأدلة](09-EVIDENCE-REGISTER-AR.md).

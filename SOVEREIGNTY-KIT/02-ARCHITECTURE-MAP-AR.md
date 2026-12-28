# 02 — خريطة معمار مفكرة أنوار الذهبية

## 1. حدود المشروع ومجلداته

المستودع يحتوي مسارات متعددة؛ هذا الدليل يشرح التطبيق الأصلي فقط وما يحتاجه للبناء:

| المسار | المسؤولية |
|---|---|
| `android/app/src/main/java/com/anwar/mofakira/` | كود Kotlin للشاشات والتخزين والحماية |
| `android/app/src/main/java/com/anwar/mofakira/alarm/` | حساب مواقيت الصلاة والجدولة والاستقبال |
| `android/app/src/main/java/com/anwar/mofakira/playback/` | مشغل Media3 وفهرس الصوت والأذان |
| `android/app/src/main/AndroidManifest.xml` | نقطة الدخول والأنشطة والخدمات والصلاحيات |
| `android/app/src/main/res/` | الأيقونات والموارد وقواعد الاستبعاد من النسخ |
| `android/app/src/main/assets/` | كتالوجات وخطوط وصوت وموارد محلية |
| `android/app/src/test/` | اختبارات JVM |
| `android/app/src/androidTest/` | اختبارات Android على جهاز/محاكي |
| `prosody/` | مصدر محرك العروض المشترك |
| `scripts/` | توليد الأصول واختبارات التحقق |
| `assets/adhan/` | المصدر المعتمد لتسجيل الأذان المحلي |
| `official-adhkar.js` | مصدر كتالوج الأذكار |

عند خط الأساس، يوجد 71 ملف Kotlin ضمن مصدر Android الرئيسي، إضافة إلى ملفات الموارد والاختبارات.

## 2. نقطة الدخول ومسار الواجهة

من Manifest:
- `NativeAppGateActivity`: مدخل Launcher المعلن، مع استبعاد من Recents وnoHistory.
- `MainActivity`: يفتح `NativeHomeScreen` ويوجه المستخدم إلى الأنشطة الأصلية.
- `NativePersonalWorkspaceActivity`: مساحة المستخدم.
- `NativeNotebookActivity`: الدفتر والأعمال والنسخ المشفرة والأرشفة.
- `NativeWritingActivity`: محرر الكتابة ومسودته المنفصلة.
- `NativeLibraryActivity` و`NativePdfLibraryActivity`: المكتبة وقارئ PDF.
- `NativePrayerActivity` و`NativeAdhkarActivity` و`NativeTasbihActivity`: الصلاة والأذكار والسبحة.
- `NativeAudioActivity` و`NativeRadioQuickLaunchActivity`: واجهة الصوت والتشغيل السريع.
- `NativeProsodyClockActivity`: ساعة العروض.
- `ReligiousGateActivity`: بوابة الخدمات الدينية.

كل الأنشطة الداخلية في Manifest غير exported، عدا مدخل Launcher والخدمة الإعلامية المعلنة وفق احتياج Media3.

## 3. الخدمات ومستقبلات النظام

| المكوّن | الوظيفة |
|---|---|
| `playback.NativeMediaService` | خدمة Media3 وجلسة الوسائط والتشغيل الخلفي |
| `playback.AdhanPlaybackService` | تشغيل الأذان المحلي في خدمة مستقلة |
| `alarm.PrayerAlarmReceiver` | استقبال حدث منبه الصلاة |
| `alarm.BootReceiver` | إعادة الجدولة بعد الإقلاع أو تغيير الوقت/المنطقة أو تحديث التطبيق |
| `NativeLocalReminderRescheduleReceiver` | إعادة جدولة التذكير المحلي |

يجب مراجعة Manifest وخدمة النظام قبل تغيير `exported` أو الصلاحيات أو أنواع foreground service.

## 4. طبقات منطق التطبيق

- **واجهة Android:** Activities وCompose وViews، مثل `MainActivity` و`NativeHomeScreen` و`NativeNotebookActivity`.
- **منطق المجال:** `NativeNotebookDomain` و`NativeWritingClassifier` و`NativeUpdateNoticePolicy` وسياسات الحماية.
- **طبقة الحالة:** `NativeNotebookViewModel` و`NativeWritingViewModel`.
- **المستودعات:** `AndroidNativeNotebookRepository` و`NativeWritingRepository`.
- **التخزين:** `NativeNotebookCodec` و`NativeWritingStore` و`AnwarEncryptedStore` ومخازن الخصائص المشفرة المتخصصة.
- **خدمات النظام:** Android Keystore وDownloadManager وFileProvider وMedia3 وWorkManager وAlarmManager.

## 5. مسار دفتر الكتابة

1. تفتح `NativeNotebookActivity` الدفتر.
2. `NativeNotebookViewModel` ينسق التحميل والحفظ.
3. `AndroidNativeNotebookRepository` يقرأ السجل الرئيسي والنسخة الاحتياطية من SharedPreferences.
4. `NativeNotebookCodec` يتحقق من JSON ويحوّله إلى نماذج مجال.
5. تُفك البيانات بواسطة مفتاح Android Keystore وتُمحى مصفوفات البايتات المؤقتة بعد الاستخدام.
6. قبل استبدال السجل، يثبت النظام نسخة احتياطية مشفرة ويتحقق من قراءتها؛ ثم يكتب الرئيسي ويعيد فكّه للتحقق.
7. إذا تعذر التحقق من الرئيسي، يمكن عرض النسخة الاحتياطية بوضع القراءة فقط، دون الكتابة فوق البيانات.

## 6. مسار محرر الكتابة

- `NativeWritingActivity` واجهة التحرير.
- `NativeWritingRepository` ينسق عمليات التحميل والحفظ.
- `NativeWritingStore` يتحقق من المسودة ويحوّلها إلى JSON.
- `AnwarEncryptedStore` يشفر كل مساحة باسم namespace مستقل، ويربط اسمها ببيانات المصادقة AAD، ثم يتحقق من القراءة بعد الكتابة.
- `NativeWritingClassifier` يصنف نوع العمل.
- `NativeWritingCsv` و`NativeEpubExporter` يدعمان التصدير.
- `NativeProsodyRuntime` يستخدم `androidx.javascriptengine.JavaScriptSandbox` لتشغيل محرك العروض المحلي. هذا ليس WebView ولا صفحة موقع معروضة. مصدر المحرك في `prosody/` ويُضمّن كأصل محلي بواسطة Gradle.

## 7. مسار الصلاة والأذان

- `PrayerSettings` يقرأ ويكتب إعدادات الصلاة عبر `PrayerSettingsVault`.
- `NativePrayerSettingsVault` يخزن JSON مشفرًا في SharedPreferences مع Android Keystore.
- `alarm.LocalPrayerCalculator` و`PrayerCalendarRepository` و`PrayerAlarmScheduler` و`PrayerAlarmReceiver` تنفذ الحساب والجدولة والتسليم.
- `playback.AdhanPlaybackService` يشغّل التسجيل المحلي من موارد التطبيق؛ راجع `assets/adhan/beautiful-adhan.ogg`.
- لا تخلط بين منبه الصلاة وخدمة الوسائط العامة؛ لكل منهما دورة حياة واختبارات.

## 8. مسار الصوت والقرآن

- `NativeMediaService` يستخدم Media3 ExoPlayer وMediaSession.
- `NativeMediaCatalog` و`VoiceCatalog` يقدمان فهارس المحتوى.
- `OfflineQuranCatalog` يحدد الأصول الصوتية المضمّنة ومساراتها المحلية.
- `ApprovedRedirectHttpDataSource` و`OfflineQuranPlaybackPolicy` يطبقان ضوابط المصدر/التشغيل؛ افحص السياسة قبل تغيير مصادر الصوت.
- خدمة الأذان المنفصلة تعتمد على تسجيل محلي موثّق داخل APK.

## 9. بيانات المستخدم ومخازنها

التطبيق لا يعلن Room أو SQLite كاعتمادية مباشرة في `android/app/build.gradle.kts` عند خط الأساس. تخزين الميزات التي جرى جردها يستخدم SharedPreferences محلية، مع تشفير Android Keystore في المخازن الحساسة. التفاصيل والأسماء والحقول في [خزنة البيانات](03-DATA-VAULT-AR.md).

## 10. نقاط يجب أن تبقى مرتبطة بالمصدر

- لا تنقل مسؤولية ميزة اعتمادًا على اسم الشاشة فقط؛ تتبع الاستدعاءات والمستودع والاختبار.
- لا تعدّل ملفات الأصول المولّدة بدل المصدر المعتمد.
- لا تفترض أن وجود INTERNET permission يعني أن كل بيانات المستخدم تُرسل؛ راجع المستهلك الفعلي للشبكة.
- لا تفترض أن التطبيق كله بلا اتصال؛ التحديث وبعض كتالوجات/مصادر الصوت قد تستخدم الشبكة، بينما بيانات الكتابة والتخزين المحلية مستقلة.
- لا تخلط تخزين الويب وAndroid أو أرشيف AnouarX مع نسخة إنقاذ خزنة المفكرة.
- يجب تحديث الخريطة عند إضافة Activity أو Service أو مخزن أو migration جديد.

# 03 — خزنة البيانات: مخازن Android الفعلية ومخططاتها

## 1. قاعدة مهمة

بيانات المستخدم ليست داخل APK؛ APK يحتوي كود التطبيق والأصول الثابتة. بيانات Android تحفظ داخل مساحة التطبيق الخاصة، ولا تنتقل تلقائيًا إلى Chrome/PWA أو إلى جهاز آخر.

في Manifest:
- `android:allowBackup="false"`.
- `backup_rules.xml` يستبعد root وfile وdatabase وsharedpref وexternal.
- `data_extraction_rules.xml` يستبعد المجالات نفسها من cloud backup وdevice transfer.

**النتيجة:** لا تعتمد على Android Auto Backup أو نقل الجهاز لنسخ بيانات المفكرة. استخدم التصدير/الاستعادة المشفرة التي يوفرها التطبيق، واختبرها بصورة مستقلة.

## 2. دفتر الكتابة — السجل الرئيسي والنسخة الاحتياطية

**المصدر:** `AndroidNativeNotebookRepository.kt` و`NativeNotebookCodec.kt` و`NativeNotebookDomain.kt`.

- ملف SharedPreferences: `anwar_native_notebook_v1` (الثابت `AnwarUiPreferences.PREFERENCES_NAME` في `AnwarAndroidPalette.kt`).
- جرد مفاتيح الواجهة المكتمل عند هذا الالتزام: `night_mode` فقط، ويُقرأ في `NativeNotebookActivity` عبر `getBoolean(..., false)`؛ أي إن الوضع الليلي معطل افتراضيًا. لم يظهر أي مفتاح آخر يُقرأ أو يُكتب من هذا الملف في مصدر Android الذي جرى فحصه. مصدر الاسم: `AnwarAndroidPalette.kt`، ومصدر الاستخدام: `NativeNotebookActivity.kt`.
- السجل الرئيسي: `notes_primary_v1`.
- النسخة الاحتياطية: `notes_backup_v1`.
- مفاتيح ترحيل مؤقتة: `notes_key_migration_old_primary_v2` و`notes_key_migration_old_backup_v2`.
- مفتاح Android Keystore الحالي: alias `anwar_mofakira_notebook_aes_gcm_v2`.
- مفتاح الترحيل القديم: `anwar_mofakira_notebook_aes_gcm_v1`.
- خوارزمية التشفير: `AES/GCM/NoPadding`، مفتاح AES-256، IV بطول 12 بايت، ووسم مصادقة 128 بت.
- المفتاح الحالي مرتبط بمصادقة المستخدم على الجهاز، ومهلة الصلاحية المحددة 300 ثانية؛ يستخدم StrongBox إن توفر، وإلا ينتقل إلى Android Keystore دون StrongBox.
- غلاف الحالة الحالي يبدأ بالنسخة `0xA2` ثم طول IV ثم IV ثم النص المشفر، ويُحفظ Base64.

### مخطط JSON الداخلي

الجذر:
- `formatVersion`: رقم الصيغة (1).
- `notes`: مصفوفة الأعمال.

كل عمل:
- `id`: معرّف العمل.
- `title`: العنوان.
- `type`: نوع العمل (poem/text/idea).
- `text`: النص.
- `pin`: التثبيت.
- `ts`: وقت آخر تعديل.
- `font`: الخط.
- `size`: حجم الخط.
- `textColor`: لون النص.
- `paper`: نمط الورقة.
- `html`: المحتوى الغني.
- `tags`: الوسوم.
- `links`: معرّفات أعمال مرتبطة.
- `history`: سجل النسخ السابقة.

كل عنصر في `history` يحمل: `title` و`type` و`text` و`ts` و`font` و`size` و`textColor` و`paper` و`pin` و`html` و`tags` و`links`.

حدود المجال الحالية: 2500 عمل، عنوان 300 محرف، محتوى 450,000 محرف، HTML غني 1,350,000 محرف، حمولة مفكوكة حتى 6 MiB، 15 نسخة تاريخية لكل عمل، و12 وسمًا كحد أقصى.

### التصدير المحمول

- format: `anwar-vault`.
- version: 1.
- KDF: `PBKDF2-HMAC-SHA-256`.
- عدد الدورات: 600,000.
- التشفير: `AES-256-GCM`.
- كلمة مرور التصدير: 12 إلى 2048 محرفًا وفق الثوابت الحالية.
- أقصى plaintext: 8 MiB.
- هذه صيغة تصدير محمولة مستقلة عن تشفير Android Keystore الداخلي؛ لا تخلط بين كلمة مرور التصدير ومفتاح الجهاز.

## 3. محرر الكتابة — مسودة مستقلة مشفرة

**المصدر:** `NativeWritingStore.kt` و`NativeWritingRepository.kt`.

- مخزن التشفير العام: SharedPreferences باسم `anwar_encrypted_preferences_v1`.
- alias: `anwar_private_preferences_aes_gcm_v1`.
- namespace: `native-writing-draft-v1`.
- format: `anwar-native-writing-draft`.
- version: 1.
- خوارزمية التشفير: `AES/GCM/NoPadding`، واسم namespace يدخل في AAD.
- JSON fields: `format`, `version`, `title`, `text`, `updatedAt`, `formats`, `fontSizeSp`, `fontFamily`, `paperStyle`, `workType`, `tables`.
- كل format span: `start`, `end`, `kind`, `value`.
- كل جدول: `id`, `rows`, `columns`, `cells`.
- الحدود: عنوان 120 محرفًا، نص 50,000 محرف، 5000 span، 48 جدولًا، و2048 خلية إجمالًا، و1200 محرف للخلية.

يقرأ المخزن النسخة السابقة ويتحقق من صلاحيتها قبل الكتابة، ثم يعيد قراءة النص المشفر وفكّه ومقارنة جميع الحقول؛ وعند فشل التحقق يحاول الرجوع إلى النسخة السابقة.

## 4. مخزن الخصائص المشفر المشترك

**المصدر:** `AnwarEncryptedStore.kt`.

- SharedPreferences file: `anwar_encrypted_preferences_v1`.
- Android Keystore alias: `anwar_private_preferences_aes_gcm_v1`.
- format: `anwar-private-preferences`, version 1.
- كل namespace مستقل، ويُستخدم اسمه كـ AAD.
- envelope JSON fields: `format`, `version`, `iv`, `ciphertext`.
- IV: 12 بايت؛ tag: 128 بت؛ أقصى plaintext للnamespace: 2 MiB.
- الكتابة تتضمن commit ثم read-back verification، مع rollback عند الفشل.
- فك التشفير المعتمد على AES-GCM يستخدم `Cipher.update()` ثم `Cipher.doFinal()` صراحة؛ لا تُستخدم `CipherInputStream` لأن فشل وسم المصادقة يجب أن يصل إلى المستدعي قبل إرجاع أي plaintext.
- ترحيل القيم القديمة يزيل النص الصريح فقط بعد نجاح التشفير والتحقق من القيمة الجديدة.

## 5. إعدادات الصلاة والأذان

**المصدر:** `NativePrayerSettingsVault.kt` و`PrayerSettings.kt`.

- SharedPreferences: `anwar_prayer_private_v2`.
- key alias: `anwar_prayer_settings_aes_gcm_v2`.
- المفتاح داخل preferences: `sealed_prayer_state`.
- format: `anwar-prayer-private-state`, version 2.
- AES/GCM/NoPadding، IV 12 بايت، tag 128 بت، أقصى plaintext 2 MiB.
- الحقول المنطقية: `enabled`, `city`, `country`, `method`, `school`, `time_zone`, `voice`, `volume`, `schedule_events`, `last_fired`, `schedule_signature`.
- ترحيل قديم من `anwar_native_adhan` وnamespace `prayer.settings.v1`؛ تحفظ القيم المتعارضة داخل snapshot مشفر قبل تنظيف المصدر القديم.

## 6. الأذكار الشخصية

**المصدر:** `NativeAdhkarActivity.kt`.

- legacy preferences file: `anwar_personal_adhkar`.
- legacy key: `entries_v1`.
- encrypted namespace: `personal.adhkar.entries.v1`.
- يستخدم `AnwarEncryptedStore.readOrMigrate` للترحيل.
- البيانات مصفوفة JSON من سجلات: `id`, `text`, `updatedAt`.
- الحد: 100 ذكر شخصي، 3000 محرف للنص.

## 7. السبحة

**المصدر:** `NativeTasbihActivity.kt`.

- SharedPreferences: `anwar_tasbih_secure_v1`.
- key: `tasbih_envelope_v1`.
- Android Keystore alias: `anwar_mofakira_tasbih_aes_gcm_v1`.
- خوارزمية التشفير: `AES/GCM/NoPadding` مع IV ووسم مصادقة 128 بت، وتتم مراجعة القيمة بعد الحفظ.
- حدود معلنة: العداد حتى 1,000,000,000؛ 30 ذكرًا مخصصًا؛ 200 محرف للذكر المخصص؛ 4000 محرف للنص المختار.
- يجب استكمال جدول الحقول الداخلية للغلاف المشفر من دوال encode/decode عند تغيير صيغة السبحة؛ لا تفترض أن اسم SharedPreferences يكشف المخطط.

## 8. التذكير المحلي

**المصدر:** `NativeLocalReminder.kt`.

- SharedPreferences: `anwar_local_reminder_ciphertext`.
- key: `rule`.
- Android Keystore alias: `anwar_local_reminder_keystore_aes_gcm_v1`.
- القيمة المفكوكة هي وقت `HH:mm`، وتستخدم WorkManager لجدولة التذكير التالي.
- لا تحفظ وقت التذكير كنص صريح في مستندات أو نسخ عامة.

## 9. ساعة العروض العروضية

**المصدر:** `NativeProsodyClockStore.kt`.

- encrypted namespace: `native-prosody-clock-v1`.
- format: `anwar-native-prosody-clock`, version 1.
- الحقول: `meterKey`, `stepOffset`, `motionStep`, `completedCycles`, `stepPauseMs`, `autoJumpMeters`.
- ترحيل قديم من preferences `anwar_prosody_clock_preferences_v3`.
- يستخدم `AnwarEncryptedStore` مع تحقق القراءة بعد الكتابة.

## 10. سجل الحماية ومحدّث التطبيق

**سجل الحماية — `NativeShadowLedger.kt`:**
- preferences: `anwar_native_shadow_ledger_v1`.
- alias: `anwar_native_shadow_hmac_v1`.
- المفاتيح: `initialized`, `snapshot`, `sequence`, `head_mac`.
- يستخدم HMAC-SHA256 وسلسلة أحداث مرتبطة ببصمة الحدث السابق؛ لا ينبغي أن يحتوي نصوص المستخدم أو محتوى كتاباته.

**محدّث التطبيق — `AppUpdateManager.kt`:**
- preferences: `anwar_app_updates_v1`.
- مفاتيح الحالة تشمل وقت الفحص، الإصدار الذي أُبلغ عنه، download ID، الإصدار المستهدف، SHA-256، اسم APK، ومسار APK الذي اجتاز التحقق.
- يتحقق المحدّث من SHA-256 وهوية الحزمة `com.anwar.mofakira` ورقم الإصدار قبل فتح مثبت Android.

## 11. الأصول والملفات المحلية

- كتالوج الأذكار: `android/app/src/main/assets/official-adhkar.json` مولّد من `official-adhkar.js`.
- صوت الأذان: يضمّن من `assets/adhan/beautiful-adhan.ogg`.
- مكتبة القرآن المحلية: ضمن `android/app/src/main/assets/quran-library/`؛ وتستخدم بعض الملفات المجمّعة مساحة `filesDir/quran-library/bundled`.
- أصوات الأذان المجمعة تُدار في مساحة التطبيق الخاصة ضمن مجلد `filesDir/adhan`.

## 12. سياسة النسخ والاستعادة

1. لا تُنشئ نسخة فوق النسخة الوحيدة.
2. لا ترفع بيانات المستخدم أو ملف keystore أو مفاتيح التشفير إلى المستودع العام.
3. أنشئ نسخة إنقاذ من داخل التطبيق وفق الصيغة المعتمدة.
4. احتفظ بنسختين مشفرتين في وسيطين منفصلين، وكلمة مرور التصدير في مدير أسرار منفصل.
5. اختبر الاستعادة على تثبيت/جهاز منفصل، وقارن عدد الأعمال وعناوينها ونصوصها وتنسيقاتها.
6. جرّب ملفًا تالفًا وكلمة مرور خاطئة وتأكد أن الاستعادة ترفضهما دون تغيير الأصل.
7. احتفظ ببصمة SHA-256 للملف المصدر والملف المستعاد.
8. لا تعتبر APK نسخة من بيانات المستخدم.

## 13. فجوات الجرد

- [x] جرد مفاتيح تفضيلات الواجهة داخل `anwar_native_notebook_v1`: المفتاح الوحيد الظاهر في المصدر المفحوص هو `night_mode`، وقيمته الافتراضية `false`.
- [ ] جرد جميع الملفات الخاصة في `filesDir` وcache والكتب المستوردة.
- [ ] توثيق كل migration تاريخي وإصدار المصدر والهدف.
- [ ] تنفيذ اختبار استعادة كامل من نسخة خارجية على جهاز مستقل.

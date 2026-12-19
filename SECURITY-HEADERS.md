# سياسة CSP ورؤوس HTTP الأمنية — مفكرة أنوار

تعتمد مفكرة أنوار سياسة محتوى متعددة الطبقات، وتستخدم رؤوس HTTP مخصصة على Cloudflare Pages لتحديد مصادر التنفيذ والموارد والاتصالات، وحماية العرض وإدارة الأذونات.

## بيئة النشر

- **الموقع:** https://mofakira-anouar.pages.dev/mofakira-anouar/
- **منصة النشر:** Cloudflare Pages.
- **ملف الرؤوس:** `_headers` في جذر مخرجات النشر.
- **سير النشر:** `.github/workflows/deploy-cloudflare-pages.yml`.
- ينسخ سير النشر ملف `_headers` إلى `dist/_headers`، وتُحفظ ملفات التطبيق ضمن `dist/mofakira-anouar/`.

## رؤوس الاستجابة

تتضمن الاستجابة المنشورة:

- **Content-Security-Policy:** سياسة مصادر مضبوطة، تتضمن `frame-ancestors 'none'`.
- **X-Frame-Options: DENY:** حماية عرض مستقلة تمنع التأطير.
- **X-Content-Type-Options: nosniff:** تثبيت نوع المحتوى كما يعلنه الخادم.
- **Referrer-Policy: strict-origin-when-cross-origin:** سياسة إحالة محافظة.
- **Permissions-Policy:** ضبط صلاحيات الكاميرا والموقع الجغرافي والميكروفون والتشغيل الصوتي وملء الشاشة.
- **X-DNS-Prefetch-Control: off:** ضبط الاستباق الخاص بطلبات DNS.
- **Strict-Transport-Security: max-age=31536000:** فرض HTTPS للاتصالات اللاحقة على المضيف المعتمد.

وتعمل سياسة CSP في رأس HTTP مع سياسة meta داخل `index.html` لتكوين طبقتي حماية متكاملتين.

## سياسة المحتوى CSP

- `default-src 'none'` لضبط قائمة المصادر من قاعدة مغلقة.
- `script-src` يقصر JavaScript على ملفات الأصل نفسه ومكتبتين ببصمات SHA-512 مثبتة، ويتيح تحميل موارد WebAssembly المثبتة عبر Blob مع التحقق من بصمات SHA-256.
- `style-src` يتيح الأنماط المضمنة اللازمة لتنسيق الواجهة مع تقييد بقية المصادر.
- `connect-src` يقصر الاتصالات على أصل المفكرة والفهارس العامة وبوابة أنوار ومصادر تشغيل محرك التشكيل.
- `media-src` يحدد مزودي الصوت المستخدمين في فهارس المفكرة.
- `img-src` و`font-src` و`frame-src` و`worker-src` و`manifest-src` تحدد مصادر العرض والموارد وفق وظائف التطبيق.
- `upgrade-insecure-requests` يرفع طلبات الموارد إلى HTTPS.

## بصمات الموارد وسلامة التنفيذ

- تُحمّل مكتبتا html2canvas 1.4.1 وqrcodejs 1.0.0 ببصمتي SRI ثابتتين.
- تُحمّل المكتبات الديناميكية مع `integrity` و`crossOrigin=anonymous` و`referrerPolicy=no-referrer`.
- تُثبّت بصمات SHA-256 لملفات ONNX Runtime Web وWASM والنموذج والإعدادات.
- يتحقق التطبيق من بصمات موارد محرك التشكيل قبل التخزين والتشغيل، ويعيد التحقق من النسخ المخزنة.
- يجري اختبار CSP مقارنة بين سياسة HTML وسياسة Cloudflare HTTP لضمان تطابق مصادر الاتصال والسكريبتات والوسائط.

## نتائج التحقق الحي

في 16 ديسمبر 2026 اجتازت نسخة الإنتاج 45/45 فحصاً لمحيط الإنتاج، شملت رؤوس HTTP وCSP ونطاق PWA ومسارات الملفات وCORS. سجل التشغيل:

[Live production security verification #49701842435](https://github.com/byan80543-tech/mofakira-anouar/actions/runs/49701842435)

كما تتضمن حزمة اختبارات المستودع:
- `scripts/test-csp.mjs` للتحقق من سياسة المحتوى وتطابق الرؤوس.
- `scripts/test-workflow-supply-chain.mjs` للتحقق من تثبيت إجراءات CI وصلاحياتها.
- `scripts/validate.mjs` للتحقق من قواعد النشر وحماية ملفات المصدر.

## المراجع

- Cloudflare Pages custom headers: https://developers.cloudflare.com/pages/configuration/headers/
- W3C CSP Level 3: https://www.w3.org/TR/CSP3/
- MDN CSP implementation: https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/CSP
- [نتائج الخصوصية والتحصين](https://mofakira-anouar.pages.dev/privacy-security.html)

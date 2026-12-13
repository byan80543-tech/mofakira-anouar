/* Anwar Tool Center — internal-only, Word-style editor tools for WEB-PWA. */
(function installAnwarToolCenter(root){
 'use strict';
 const doc=root.document;
 if(!doc)return;
 const CATEGORIES=[
  {id:'all',label:'كل الأدوات'},
  {id:'writing',label:'الكتابة والتحرير'},
  {id:'documents',label:'المستندات والصفحات'},
  {id:'arabic',label:'العربية واللغة'},
  {id:'poetry',label:'الأدب والشعر'},
  {id:'planning',label:'التنظيم والتخطيط'},
  {id:'math',label:'الحساب والعلوم'},
  {id:'convert',label:'التحويل والوحدات'},
  {id:'design',label:'التصميم والألوان'},
  {id:'developer',label:'البرمجة والويب'},
  {id:'privacy',label:'الأمن والخصوصية'},
  {id:'files',label:'الملفات والمستندات'},
 ];
 const TOOLS=[
  {id:'date',name:'إدراج التاريخ',category:'writing',icon:'calendar',description:'أدخل تاريخ اليوم بصيغة عربية.',mode:'insert'},
  {id:'time',name:'إدراج الوقت',category:'writing',icon:'clock',description:'أدخل الوقت المحلي الحالي.',mode:'insert'},
  {id:'divider',name:'فاصل نصي',category:'writing',icon:'separator',description:'أضف فاصلًا مرتبًا بين المقاطع.',mode:'insert'},
  {id:'quote',name:'كتلة اقتباس',category:'writing',icon:'quote',description:'أنشئ مساحة مستقلة للاقتباس.',mode:'insert'},
  {id:'heading',name:'عنوان فرعي',category:'writing',icon:'heading',description:'حوّل الفقرة الحالية إلى عنوان منسق داخل المستند.',mode:'command',command:'formatBlock',value:'H2'},
  {id:'checklist',name:'قائمة تحقق',category:'planning',icon:'checklist',description:'أضف بنودًا قابلة للمراجعة.',mode:'insert'},
  {id:'bullets',name:'قائمة نقطية',category:'writing',icon:'list',description:'حوّل الفقرة أو التحديد إلى قائمة نقطية أصلية قابلة للتحرير.',mode:'command',command:'insertUnorderedList'},
  {id:'numbered',name:'قائمة مرقمة',category:'writing',icon:'numbered',description:'حوّل الفقرة أو التحديد إلى قائمة مرقمة تلقائيًا.',mode:'command',command:'insertOrderedList'},
  {id:'table',name:'جدول قابل للتحرير',category:'documents',icon:'table',description:'أنشئ جدولًا بعدد صفوف وأعمدة تختاره، ثم حرر خلاياه داخل الورقة.',mode:'custom'},
  {id:'footnote',name:'ملاحظة هامشية',category:'writing',icon:'note',description:'أضف موضعًا لمصدر أو تعليق هامشي.',mode:'insert'},
  {id:'pagebreak',name:'فاصل صفحة',category:'writing',icon:'page',description:'افصل بين أجزاء العمل.',mode:'insert'},
  {id:'poem-couplet',name:'بيت شعري',category:'poetry',icon:'columns',description:'أدرج قالب صدر وعجز قابلًا للكتابة.',mode:'insert'},
  {id:'prosody-meter',name:'الميزان العروضي',category:'poetry',icon:'scale',description:'افحص الشطر والبيت والقصيدة في مختبر أنوار المحلي؛ لا تُرسل الأبيات إلى خادم.',mode:'page',href:'./prosody/'},

  {id:'clean-spacing',name:'تنظيف المسافات',category:'arabic',icon:'text',description:'أزل الفراغات الزائدة مع حفظ فواصل الأسطر.',mode:'text'},
  {id:'punctuation',name:'ضبط علامات الترقيم',category:'arabic',icon:'punctuation',description:'حوّل العلامات الشائعة إلى نظائرها العربية.',mode:'text'},
  {id:'digits-ar',name:'تحويل الأرقام إلى عربية',category:'arabic',icon:'numbers',description:'حوّل الأرقام الغربية إلى الأرقام العربية الهندية.',mode:'text'},
  {id:'digits-latin',name:'تحويل الأرقام إلى غربية',category:'arabic',icon:'numbers',description:'حوّل الأرقام العربية والفارسية إلى 0–9.',mode:'text'},
  {id:'strip-diacritics',name:'إزالة التشكيل',category:'arabic',icon:'type',description:'أزل الحركات من النص عند الحاجة.',mode:'text'},
  {id:'strip-tatweel',name:'إزالة التطويل',category:'arabic',icon:'type',description:'احذف كشيدة التطويل دون حذف الحروف.',mode:'text'},
  {id:'normalize-alif',name:'توحيد أشكال الألف',category:'arabic',icon:'language',description:'حوّل أ، إ، آ، ٱ إلى ا؛ راجع النتيجة قبل اعتمادها.',mode:'text'},
  {id:'unique-lines',name:'حذف الأسطر المكررة',category:'writing',icon:'dedupe',description:'احتفظ بأول ظهور لكل سطر.',mode:'text'},
  {id:'sort-lines',name:'ترتيب الأسطر',category:'writing',icon:'sort',description:'رتّب الأسطر أبجديًا مع مراعاة العربية.',mode:'text'},
  {id:'reverse-lines',name:'عكس ترتيب الأسطر',category:'writing',icon:'reverse',description:'اعكس ترتيب الأسطر دون تغيير محتواها.',mode:'text'},
  {id:'remove-empty-lines',name:'حذف الأسطر الفارغة',category:'writing',icon:'remove-lines',description:'أزل الأسطر الخالية من النص.',mode:'text'},
  {id:'split-sentences',name:'فصل الجمل',category:'writing',icon:'sentences',description:'ضع كل جملة في سطر مستقل بعد علامات الوقف.',mode:'text'},
  {id:'extract-links',name:'استخراج الروابط',category:'writing',icon:'link',description:'استخرج الروابط والبريد الإلكتروني من النص.',mode:'text'},
  {id:'symbols',name:'الرموز وعلامات الترقيم',category:'writing',icon:'punctuation',description:'اختر علامات الترقيم والرموز الطباعية لإدراجها في النص.',mode:'custom'},
  {id:'link',name:'إدراج رابط آمن',category:'writing',icon:'link',description:'أدرج رابط HTTPS أو بريدًا إلكترونيًا بعنوان واضح.',mode:'custom'},
  {id:'slug',name:'إنشاء رابط نصي',category:'developer',icon:'link',description:'حوّل العنوان إلى صيغة مناسبة للرابط.',mode:'text'},
  {id:'reverse-text',name:'عكس النص',category:'writing',icon:'reverse',description:'اعكس ترتيب المحارف مع المحافظة على المحارف المركبة قدر الإمكان.',mode:'text'},

  {id:'calculator',name:'آلة حاسبة علمية أساسية',category:'math',icon:'calculator',description:'عمليات الجمع والطرح والضرب والقسمة والأقواس.',mode:'custom'},
  {id:'percentage',name:'حاسبة النسبة المئوية',category:'math',icon:'percent',description:'احسب نسبة من قيمة أو نسبة التغيّر.',mode:'custom'},
  {id:'proportion',name:'حاسبة التناسب',category:'math',icon:'ratio',description:'حل التناسب A:B = C:X.',mode:'custom'},
  {id:'average',name:'حساب المتوسط',category:'math',icon:'chart',description:'احسب المتوسط لأرقام مفصولة بفواصل أو أسطر.',mode:'custom'},
  {id:'unit-converter',name:'محول الوحدات',category:'convert',icon:'ruler',description:'حوّل الطول والكتلة ودرجة الحرارة.',mode:'custom'},
  {id:'date-difference',name:'الفرق بين تاريخين',category:'math',icon:'calendar',description:'احسب الأيام والأسابيع بين تاريخين.',mode:'custom'},
  {id:'age-calculator',name:'حاسبة العمر',category:'math',icon:'birthday',description:'احسب العمر بالسنوات والأشهر والأيام.',mode:'custom'},

  {id:'json-format',name:'تنسيق JSON والتحقق منه',category:'developer',icon:'code',description:'تحقق من بنية JSON واعرضه بتنسيق مقروء.',mode:'text'},
  {id:'json-minify',name:'ضغط JSON',category:'developer',icon:'code',description:'أزل الفراغات غير اللازمة من JSON الصحيح.',mode:'text'},
  {id:'url-encode',name:'ترميز URL',category:'developer',icon:'link',description:'حوّل النص إلى ترميز صالح داخل عنوان URL.',mode:'text'},
  {id:'url-decode',name:'فك ترميز URL',category:'developer',icon:'link',description:'استعد النص من ترميز النسب المئوية.',mode:'text'},
  {id:'base64-encode',name:'ترميز Base64',category:'developer',icon:'code',description:'حوّل النص إلى Base64 بترميز UTF-8.',mode:'text'},
  {id:'base64-decode',name:'فك Base64',category:'developer',icon:'code',description:'استعد النص من Base64 باستخدام UTF-8.',mode:'text'},
  {id:'html-escape',name:'ترميز كيانات HTML',category:'developer',icon:'code',description:'حوّل الرموز الخاصة إلى كيانات HTML.',mode:'text'},
  {id:'html-unescape',name:'فك كيانات HTML',category:'developer',icon:'code',description:'استعد النص من كيانات HTML.',mode:'text'},
  {id:'csv-to-json',name:'تحويل CSV إلى JSON',category:'developer',icon:'table',description:'حوّل صفوف CSV إلى مصفوفة كائنات JSON.',mode:'text'},
  {id:'json-to-csv',name:'تحويل JSON إلى CSV',category:'developer',icon:'table',description:'حوّل مصفوفة الكائنات إلى CSV.',mode:'text'},
  {id:'uuid',name:'مولّد معرّفات UUID',category:'developer',icon:'fingerprint',description:'أنشئ معرّفًا عشوائيًا محليًا.',mode:'custom'},
  {id:'sha256',name:'بصمة SHA-256',category:'privacy',icon:'hash',description:'احسب بصمة النص محليًا في المتصفح.',mode:'custom'},
  {id:'password',name:'مولّد كلمات مرور',category:'privacy',icon:'lock',description:'أنشئ كلمة مرور عشوائية بمصدر عشوائية آمن من الجهاز.',mode:'custom'},
  {id:'gradient',name:'منشئ تدرج لوني CSS',category:'design',icon:'palette',description:'أنشئ تدرجًا لونيًا وانسخ كود CSS.',mode:'custom'},
  {id:'contrast',name:'فاحص تباين الألوان',category:'design',icon:'contrast',description:'احسب نسبة التباين بين لون النص والخلفية.',mode:'custom'},
  {id:'palette',name:'مولّد لوحة ألوان',category:'design',icon:'palette',description:'أنشئ لوحة ألوان متناسقة قابلة للنسخ.',mode:'custom'},
  {id:'draw',name:'لوحة رسم',category:'design',icon:'image',description:'ارسم باللمس أو الفأرة واحفظ PNG.',mode:'custom'},
  {id:'export-text',name:'تصدير النص TXT',category:'files',icon:'download',description:'نزّل نص العمل الحالي في ملف مستقل.',mode:'custom'},
  {id:'export-anouarx',name:'تنزيل الأعمال إلى AnouarX',category:'files',icon:'download',description:'اجمع القصائد والنصوص والأفكار المحفوظة في ملف AnouarX واحد، وافتحه للقراءة أو الحفظ PDF.',mode:'custom'},

  {id:'normal-paragraph',name:'نص عادي',category:'writing',icon:'text',description:'أعد الفقرة إلى نمط النص الأساسي.',mode:'command',command:'formatBlock',value:'P'},
  {id:'heading-one',name:'عنوان رئيسي',category:'documents',icon:'heading',description:'طبّق مستوى العنوان الرئيسي على الفقرة المحددة.',mode:'command',command:'formatBlock',value:'H1'},
  {id:'heading-three',name:'عنوان فرعي صغير',category:'documents',icon:'heading',description:'طبّق مستوى عنوان ثالث على الفقرة المحددة.',mode:'command',command:'formatBlock',value:'H3'},
  {id:'bold-text',name:'تغليظ النص',category:'writing',icon:'text',description:'طبّق الخط العريض على التحديد الحالي.',mode:'command',command:'bold'},
  {id:'italic-text',name:'إمالة النص',category:'writing',icon:'text',description:'طبّق الخط المائل على التحديد الحالي.',mode:'command',command:'italic'},
  {id:'underline-text',name:'تسطير النص',category:'writing',icon:'text',description:'ضع خطًا تحت النص المحدد.',mode:'command',command:'underline'},
  {id:'strike-text',name:'يتوسطه خط',category:'writing',icon:'text',description:'ضع خطًا في وسط النص المحدد.',mode:'command',command:'strikeThrough'},
  {id:'align-right',name:'محاذاة لليمين',category:'documents',icon:'text',description:'اضبط محاذاة الفقرة إلى اليمين.',mode:'command',command:'justifyRight'},
  {id:'align-center',name:'توسيط الفقرة',category:'documents',icon:'text',description:'وسّط الفقرة داخل الصفحة.',mode:'command',command:'justifyCenter'},
  {id:'align-left',name:'محاذاة لليسار',category:'documents',icon:'text',description:'اضبط محاذاة الفقرة إلى اليسار.',mode:'command',command:'justifyLeft'},
  {id:'align-justify',name:'ضبط جانبي الفقرة',category:'documents',icon:'text',description:'اضبط النص على جانبي الفقرة.',mode:'command',command:'justifyFull'},
  {id:'indent-text',name:'زيادة المسافة البادئة',category:'documents',icon:'indent',description:'أزح الفقرة إلى الداخل مع الحفاظ على نصها.',mode:'command',command:'indent'},
  {id:'outdent-text',name:'تقليل المسافة البادئة',category:'documents',icon:'indent',description:'أعد الفقرة إلى موضعها السابق.',mode:'command',command:'outdent'},
  {id:'superscript-text',name:'نص مرتفع',category:'writing',icon:'text',description:'حوّل النص المحدد إلى كتابة مرتفعة مثل الحواشي.',mode:'command',command:'superscript'},
  {id:'subscript-text',name:'نص منخفض',category:'writing',icon:'text',description:'حوّل النص المحدد إلى كتابة منخفضة.',mode:'command',command:'subscript'},
  {id:'clear-formatting',name:'إزالة تنسيق التحديد',category:'writing',icon:'text',description:'أزل تنسيقات التحديد مع الإبقاء على الكلمات.',mode:'command',command:'removeFormat'},
  {id:'format-panel',name:'لوحة تنسيق المستند',category:'documents',icon:'design',description:'اضبط العناوين والمحاذاة وتباعد الأسطر وألوان النص.',mode:'custom'},
  {id:'table-add-row',name:'إضافة صف للجدول',category:'documents',icon:'table',description:'أضف صفًا جديدًا إلى الجدول الذي يقف داخله المؤشر.',mode:'custom'},
  {id:'table-add-column',name:'إضافة عمود للجدول',category:'documents',icon:'table',description:'أضف عمودًا إلى جميع صفوف الجدول المحدد.',mode:'custom'},
  {id:'table-delete',name:'حذف الجدول المحدد',category:'documents',icon:'table',description:'احذف الجدول الذي يقف داخله المؤشر فقط.',mode:'custom'},
  {id:'search-replace',name:'بحث واستبدال داخل المستند',category:'writing',icon:'research',description:'ابحث عن عبارة واستبدلها مع إبقاء تنسيقات الفقرات.',mode:'custom'},
  {id:'document-statistics',name:'إحصاءات المستند',category:'documents',icon:'chart',description:'اعرض الكلمات والأحرف والفقرات والأسطر ومدة القراءة.',mode:'custom'}
 ];
 const ICON_PATHS={
  calendar:['M5 4h14v16H5z','M8 2.8v3.5M16 2.8v3.5M5 8h14','M8 12h3M13 12h3M8 16h3'],
  clock:['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18Z','M12 7v5l3.5 2'],
  separator:['M4 8h16M4 16h16','M8 5v6M16 13v6'],
  quote:['M5 7h6v6H6v4H4v-6a4 4 0 0 1 1-4ZM15 7h6v6h-5v4h-2v-6a4 4 0 0 1 1-4Z'],
  heading:['M5 5v14M19 5v14M5 12h14'],
  checklist:['M4 6l2 2 3-3M11 7h9M4 14l2 2 3-3M11 15h9'],
  list:['M8 6h12M8 12h12M8 18h12','M4 6h.1M4 12h.1M4 18h.1'],
  numbered:['M4 6h1v3M4 9h2M4 13c0-1 2-1 2 0s-2 2-2 3h2M9 7h11M9 14h11'],
  table:['M4 4h16v16H4z','M4 10h16M10 4v16M16 4v16'],
  note:['M6 4h12v16H6z','M9 8h6M9 12h6M9 16h3'],
  page:['M6 3h8l4 4v14H6z','M14 3v5h4M9 12h6M9 16h6'],
  book:['M4 5.5c4-2 6-1 8 0v14c-2-1-4-2-8 0z','M20 5.5c-4-2-6-1-8 0v14c2-1 4-2 8 0z'],
  columns:['M4 6h7v12H4zM13 6h7v12h-7z'],
  scale:['M3 6h18M12 3v18M5 6l-3 8h6L5 6ZM19 6l-3 8h6l-3-8ZM8 21h8'],
  outline:['M5 5h4M5 11h4M5 17h4M12 5h7M12 11h7M12 17h7'],
  clipboard:['M8 5h8M9 3h6v4H9zM6 5H4v16h16V5h-2','M8 12h8M8 16h8'],
  'calendar-check':['M5 4h14v16H5z','M8 2.8v3.5M16 2.8v3.5M5 8h14','M8 14l2 2 4-4'],
  graduation:['M2.5 9l9.5-5 9.5 5-9.5 5z','M6 11v5c4 3 8 3 12 0v-5','M21.5 9v6'],
  project:['M4 5h6v5H4zM14 14h6v5h-6zM14 4h6v5h-6z','M10 7h4M17 9v5M7 10v6h7'],
  research:['M4 4h16v16H4z','M8 8h8M8 12h5M8 16h8'],
  text:['M4 6h16M4 12h10M4 18h13'],
  punctuation:['M6 5v5M4 8h4M14 7a2 2 0 1 1 4 0c0 2-2 2-2 4M16 16h.1'],
  numbers:['M5 7h14M5 12h14M5 17h14','M9 4v16M15 4v16'],
  type:['M4 6h16M12 6v13M8 19h8'],
  language:['M4 5h10M9 3v2M6 8c2 4 5 6 8 7M13 8c-2 4-5 6-8 7M16 15h5M18.5 10l-3 9'],
  dedupe:['M5 5h14M5 10h14M5 15h8M16 14l3 3 3-3'],
  sort:['M7 5v14M4 8l3-3 3 3M17 19V5M14 16l3 3 3-3'],
  reverse:['M4 7h11M12 4l3 3-3 3M20 17H9M12 14l-3 3 3 3'],
  'remove-lines':['M5 6h14M5 12h14M5 18h6M15 18h4'],
  sentences:['M4 6h16M4 12h10M4 18h7M18 11v8'],
  link:['M9 15l-2 2a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0M15 9l2-2a3 3 0 0 1 4 4l-4 4a3 3 0 0 1-4 0M8 12h8'],
  calculator:['M5 3h14v18H5z','M8 7h8v3H8z','M8 14h2M14 14h2M8 18h2M14 18h2'],
  percent:['M6 18L18 6M7 7h.1M17 17h.1','M7 4a3 3 0 1 0 0 6a3 3 0 0 0 0-6ZM17 14a3 3 0 1 0 0 6a3 3 0 0 0 0-6Z'],
  ratio:['M5 6h5M14 6h5M5 18h5M14 18h5M12 4l-2 16'],
  chart:['M4 19V5M4 19h16M8 15l3-4 3 2 5-7'],
  ruler:['M3 8l13-5 5 13-13 5z','M7 8l2 3M11 6l2 3M15 5l2 3'],
  birthday:['M4 10h16v10H4z','M7 10V7M12 10V4M17 10V7','M4 14h16'],
  code:['M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16'],
  fingerprint:['M12 4a7 7 0 0 0-7 7M12 7a4 4 0 0 0-4 4M12 10a1 1 0 0 0-1 1c0 3-1 6-2 8M15 11c0 4-.5 7-2 10M18 9c1 4 .5 8-1 11'],
  hash:['M8 3L6 21M18 3l-2 18M3 9h18M2 16h18'],
  lock:['M5 10h14v11H5z','M8 10V7a4 4 0 0 1 8 0v3'],
  palette:['M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.3-3.5 1.8 1.8 0 0 1 1.3-3.1H19a3 3 0 0 0 3-3c0-4.6-4.5-8.4-10-8.4Z','M7 10h.1M10 7h.1M15 7h.1'],
  contrast:['M12 3a9 9 0 1 0 0 18z','M12 3a9 9 0 0 1 0 18'],
  image:['M4 4h16v16H4z','M6 16l4-4 3 3 3-5 3 6','M8 8h.1'],
  download:['M12 3v12M7 10l5 5 5-5M4 20h16'],
  draw:['M4 17l-1 4 4-1L20 7l-3-3z','M15 6l3 3'],
  design:['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
  convert:['M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4'],
  file:['M6 3h8l4 4v14H6z','M14 3v5h4','M9 13h6M9 17h6'],
  audio:['M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4']
 };
 let selected=[],category='all',savedRange=null,lastFocus=null,selectedCategory='all';
 const $=id=>doc.getElementById(id);
 const center=$('anwarToolCenter'),grid=$('anwarToolGrid'),search=$('anwarToolSearch'),cats=$('anwarToolCategories'),view=$('anwarToolView'),editor=$('pg'),openButton=$('anwarToolCenterOpen');
 if(!center||!grid||!editor||!openButton)return;
 const prefs=root.AnwarPrivatePreferences;
 function readSelected(){
  const raw=prefs?.get?.().toolCenter,value=Array.isArray(raw)?raw:[];
  const clean=[...new Set(value.filter(id=>TOOLS.some(tool=>tool.id===id&&tool.mode!=='external')))];
  if(clean.length!==value.length&&prefs&&typeof prefs.set==='function')prefs.set('toolCenter',clean);
  return clean;
 }
 function saveSelected(next){
  selected=[...new Set(next)].filter(id=>TOOLS.some(tool=>tool.id===id)).slice(0,500);
  if(prefs&&typeof prefs.set==='function')prefs.set('toolCenter',selected);
  renderLibrary();renderMyTools();
 }
 function svgIcon(name){
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  (ICON_PATHS[name]||ICON_PATHS.page).forEach(d=>{
   const path=doc.createElementNS('http://www.w3.org/2000/svg','path');
   path.setAttribute('d',d);svg.appendChild(path);
  });
  return svg;
 }
 function captureSelection(){
  const selection=root.getSelection?.();
  if(selection&&selection.rangeCount){
   const range=selection.getRangeAt(0);
   if(editor.contains(range.commonAncestorContainer))savedRange=range.cloneRange();
  }
 }
 function insertNodes(nodes){
  editor.focus({preventScroll:true});
  const selection=root.getSelection?.();
  let range=null;
  if(savedRange&&editor.contains(savedRange.commonAncestorContainer))range=savedRange.cloneRange();
  else if(selection&&selection.rangeCount&&editor.contains(selection.getRangeAt(0).commonAncestorContainer))range=selection.getRangeAt(0).cloneRange();
  else{range=doc.createRange();range.selectNodeContents(editor);range.collapse(false)}
  range.deleteContents();
  const fragment=doc.createDocumentFragment();
  nodes.filter(Boolean).forEach(node=>fragment.appendChild(node));
  const last=fragment.lastChild;
  if(!last)return;
  range.insertNode(fragment);
  range.setStartAfter(last);range.collapse(true);
  if(selection){selection.removeAllRanges();selection.addRange(range)}
  savedRange=range.cloneRange();
  editor.dispatchEvent(new root.Event('input',{bubbles:true}));
  captureSelection();
 }
 function insertText(value){
  const fragment=doc.createDocumentFragment();
  String(value).split('\n').forEach((line,index)=>{
   if(index)fragment.appendChild(doc.createElement('br'));
   fragment.appendChild(doc.createTextNode(line));
  });
  insertNodes([fragment]);
 }
 function emptyParagraph(){const p=doc.createElement('p');p.appendChild(doc.createElement('br'));return p}
 function openCenter(){
  captureSelection();lastFocus=doc.activeElement;
  center.hidden=false;center.setAttribute('aria-hidden','false');
  doc.body.classList.add('anwar-tool-center-open');
  renderLibrary();renderMyTools();
  root.setTimeout(()=>search?.focus(),40);
 }
 function closeCenter(){
  center.hidden=true;center.setAttribute('aria-hidden','true');
  doc.body.classList.remove('anwar-tool-center-open');
  view.hidden=true;$('anwarToolCenterLibrary').hidden=false;
  if(lastFocus&&typeof lastFocus.focus==='function')lastFocus.focus({preventScroll:true});
 }
 function renderCategories(){
  cats.replaceChildren();
  CATEGORIES.forEach(item=>{
   const button=doc.createElement('button');button.type='button';
   button.className='anwar-tool-category';button.textContent=item.label;
   button.setAttribute('aria-pressed',String(category===item.id));
   button.addEventListener('click',()=>{category=item.id;renderLibrary()});
   cats.appendChild(button);
  });
 }
 function renderLibrary(){
  if(!grid)return;
  renderCategories();grid.replaceChildren();
  const term=(search?.value||'').trim().toLocaleLowerCase('ar');
  const matches=TOOLS.filter(tool=>(category==='all'||tool.category===category)&&(!term||(tool.name+' '+tool.description+' '+tool.category+' '+(tool.keywords||'')).toLocaleLowerCase('ar').includes(term)));
  matches.forEach(tool=>{
   const card=doc.createElement('article');card.className='anwar-tool-card';
   const icon=doc.createElement('span');icon.className='anwar-tool-card-icon';icon.appendChild(svgIcon(tool.icon));
   const name=doc.createElement('strong');name.textContent=tool.name;
   const description=doc.createElement('small');description.textContent=tool.description;
   const kind=doc.createElement('span');kind.className='anwar-tool-kind';kind.textContent='أداة محلية';
   const button=doc.createElement('button');button.type='button';
   const active=selected.includes(tool.id);
   button.textContent=active?'إزالة من أدواتي':'إضافة إلى أدواتي';
   button.setAttribute('aria-pressed',String(active));
   button.addEventListener('click',()=>saveSelected(active?selected.filter(id=>id!==tool.id):[...selected,tool.id]));
   card.append(icon,name,description,kind,button);grid.appendChild(card);
  });
  const count=$('anwarToolCatalogCount');
  if(count)count.textContent='يعرض '+matches.length+' من '+TOOLS.length+' أداة داخلية';
  if(!matches.length){const empty=doc.createElement('p');empty.className='anwar-tool-center-note';empty.textContent='لا توجد نتائج مطابقة. جرّب كلمة أخرى أو اختر تصنيفًا مختلفًا.';grid.appendChild(empty)}
 }
 function ensureMyToolsPanel(){
  const tabs=doc.querySelector('#rib .rib-tabs');if(!tabs)return null;
  let panel=$('anwarMyToolsPanel');if(panel)return panel;
  panel=doc.createElement('details');panel.id='anwarMyToolsPanel';panel.className='rib-menu';panel.setAttribute('name','anwar-ribbon-menu');
  const summary=doc.createElement('summary');summary.className='rib-trigger';summary.title='أدواتك المختارة';summary.setAttribute('aria-label','أدواتي');
  const glyph=svgIcon('design');glyph.classList.add('anwar-my-tools-icon');
  const label=doc.createElement('small');label.textContent='أدواتي';summary.append(glyph,label);
  const pop=doc.createElement('div');pop.className='rib-pop';
  const heading=doc.createElement('div');heading.className='rib-pop-title';heading.textContent='أدواتك المختارة';pop.appendChild(heading);
  const list=doc.createElement('div');list.className='anwar-my-tools-list';list.id='anwarMyToolsList';pop.appendChild(list);
  panel.append(summary,pop);tabs.appendChild(panel);return panel;
 }
 function renderMyTools(){
  const panel=ensureMyToolsPanel();if(!panel)return;
  const list=$('anwarMyToolsList');if(!list)return;
  list.replaceChildren();panel.hidden=selected.length===0;
  selected.map(id=>TOOLS.find(tool=>tool.id===id)).filter(Boolean).forEach(tool=>{
   const button=doc.createElement('button');button.type='button';button.className='anwar-my-tool';
   const icon=svgIcon(tool.icon);icon.setAttribute('width','14');icon.setAttribute('height','14');icon.classList.add('anwar-my-tool-icon');button.appendChild(icon);
   const label=doc.createElement('span');label.textContent=tool.name;button.appendChild(label);
   if(tool.mode==='external')button.setAttribute('aria-label','فتح الخدمة الخارجية: '+tool.name);
   else button.setAttribute('aria-label','تشغيل الأداة: '+tool.name);
   button.title=tool.description;
   button.addEventListener('pointerdown',captureSelection);
   button.addEventListener('click',()=>runTool(tool.id));list.appendChild(button);
  });
 }

 function restoreEditorSelection(){
  editor.focus({preventScroll:true});
  const selection=root.getSelection?.();if(!selection)return null;
  if(savedRange&&editor.contains(savedRange.commonAncestorContainer)){selection.removeAllRanges();selection.addRange(savedRange.cloneRange())}
  else if(selection.rangeCount&&editor.contains(selection.getRangeAt(0).commonAncestorContainer)){savedRange=selection.getRangeAt(0).cloneRange()}
  else{const range=doc.createRange();range.selectNodeContents(editor);range.collapse(false);selection.removeAllRanges();selection.addRange(range);savedRange=range.cloneRange()}
  return selection;
 }
 function applyEditorCommand(command,value){
  const selection=restoreEditorSelection();if(!selection)return false;let applied=false;
  try{applied=doc.execCommand(command,false,value==null?null:String(value))!==false}catch(error){applied=false}
  editor.dispatchEvent(new root.Event('input',{bubbles:true}));captureSelection();return applied;
 }
 function selectedBlock(){
  const selection=restoreEditorSelection();let node=selection&&selection.rangeCount?selection.getRangeAt(0).startContainer:null;
  if(node&&node.nodeType===3)node=node.parentElement;
  while(node&&node!==editor){if(/^(P|DIV|H1|H2|H3|H4|BLOCKQUOTE|LI)$/.test(node.tagName))return node;node=node.parentElement}
  return null;
 }
 function applyLineSpacing(value){
  applyEditorCommand('formatBlock','P');const block=selectedBlock();if(!block)return false;
  block.style.lineHeight=value;editor.dispatchEvent(new root.Event('input',{bubbles:true}));captureSelection();return true;
 }
 function showFormatPanel(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const help=doc.createElement('p');help.className='anwar-tool-help';help.textContent='تُطبق الأوامر على الفقرة أو النص المحدد داخل الورقة، وتبقى قابلة للتحرير بعد إغلاق المركز.';
  const headingLabel=doc.createElement('label');headingLabel.textContent='بنية الفقرة';const heading=doc.createElement('select');
  [['P','نص عادي'],['H1','عنوان رئيسي'],['H2','عنوان متوسط'],['H3','عنوان فرعي'],['BLOCKQUOTE','اقتباس']].forEach(([v,l])=>{const o=doc.createElement('option');o.value=v;o.textContent=l;heading.appendChild(o)});headingLabel.appendChild(heading);
  const alignLabel=doc.createElement('label');alignLabel.textContent='محاذاة النص';const align=doc.createElement('select');
  [['justifyRight','يمين'],['justifyCenter','توسيط'],['justifyLeft','يسار'],['justifyFull','ضبط جانبي']].forEach(([v,l])=>{const o=doc.createElement('option');o.value=v;o.textContent=l;align.appendChild(o)});alignLabel.appendChild(align);
  const spacingLabel=doc.createElement('label');spacingLabel.textContent='تباعد الأسطر';const spacing=doc.createElement('select');
  [['1.4','متقارب'],['1.7','مريح'],['1.9','واسع'],['2.2','واسع جدًا']].forEach(([v,l])=>{const o=doc.createElement('option');o.value=v;o.textContent=l;spacing.appendChild(o)});spacingLabel.appendChild(spacing);
  const colorLabel=doc.createElement('label');colorLabel.textContent='لون النص';const color=doc.createElement('input');color.type='color';color.value='#243746';colorLabel.appendChild(color);
  const hiLabel=doc.createElement('label');hiLabel.textContent='لون التمييز';const hi=doc.createElement('input');hi.type='color';hi.value='#fff1a8';hiLabel.appendChild(hi);
  const status=doc.createElement('p');status.className='anwar-tool-status';status.setAttribute('role','status');const actions=makeActions();
  actions.append(
   makeButton('تطبيق بنية الفقرة',()=>{applyEditorCommand('formatBlock',heading.value);status.textContent='تم تطبيق بنية الفقرة.'},true),
   makeButton('تطبيق المحاذاة',()=>{applyEditorCommand(align.value);status.textContent='تم ضبط المحاذاة.'}),
   makeButton('تطبيق تباعد الأسطر',()=>{applyLineSpacing(spacing.value);status.textContent='تم ضبط تباعد الأسطر.'}),
   makeButton('تطبيق لون النص',()=>{applyEditorCommand('foreColor',color.value);status.textContent='تم تطبيق لون النص.'}),
   makeButton('تمييز النص',()=>{const ok=applyEditorCommand('hiliteColor',hi.value);if(!ok)applyEditorCommand('backColor',hi.value);status.textContent='تم تطبيق التمييز.'})
  );
  wrap.append(help,headingLabel,alignLabel,spacingLabel,colorLabel,hiLabel,status,actions);showView('لوحة تنسيق المستند',wrap);
 }
 function createTable(rows,columns){
  const table=doc.createElement('table');table.className='anwar-tool-table';
  const thead=doc.createElement('thead'),header=doc.createElement('tr');
  for(let i=0;i<columns;i++){const cell=doc.createElement('th');cell.appendChild(doc.createElement('br'));header.appendChild(cell)}
  thead.appendChild(header);table.appendChild(thead);const body=doc.createElement('tbody');
  for(let r=1;r<rows;r++){const row=doc.createElement('tr');for(let c=0;c<columns;c++){const cell=doc.createElement('td');cell.appendChild(doc.createElement('br'));row.appendChild(cell)}body.appendChild(row)}
  table.appendChild(body);return table;
 }
 function showTableBuilder(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';const help=doc.createElement('p');help.className='anwar-tool-help';help.textContent='أنشئ جدولًا حقيقيًا بخلايا مستقلة. اكتب داخله ثم أضف صفوفًا أو أعمدة من أدوات الجدول.';
  const rl=doc.createElement('label');rl.textContent='عدد الصفوف';const rows=doc.createElement('input');rows.type='number';rows.min='2';rows.max='20';rows.value='3';rl.appendChild(rows);
  const cl=doc.createElement('label');cl.textContent='عدد الأعمدة';const cols=doc.createElement('input');cols.type='number';cols.min='2';cols.max='10';cols.value='3';cl.appendChild(cols);
  const status=doc.createElement('p');status.className='anwar-tool-status';status.setAttribute('role','status');const actions=makeActions();
  actions.append(makeButton('إدراج الجدول في الورقة',()=>{const r=Number(rows.value),c=Number(cols.value);if(!Number.isInteger(r)||r<2||r>20||!Number.isInteger(c)||c<2||c>10){status.textContent='اختر من صفين إلى 20 صفًا ومن عمودين إلى 10 أعمدة.';return}insertNodes([createTable(r,c),emptyParagraph()]);closeCenter()},true));
  wrap.append(help,rl,cl,status,actions);showView('إنشاء جدول',wrap);
 }
 function tableAtSelection(){
  const selection=restoreEditorSelection();if(!selection||!selection.rangeCount)return null;
  let node=selection.getRangeAt(0).startContainer;if(node.nodeType===3)node=node.parentElement;
  const table=node&&node.closest?node.closest('table'):null;return table&&editor.contains(table)?table:null;
 }
 function manageSelectedTable(action){
  const table=tableAtSelection();
  if(!table){const notice=doc.createElement('div');notice.className='anwar-tool-form';const message=doc.createElement('p');message.className='anwar-tool-status';message.textContent='ضع المؤشر داخل خلية الجدول أولًا، ثم أعد اختيار الأداة.';const actions=makeActions();actions.append(makeButton('إنشاء جدول جديد',showTableBuilder,true));notice.append(message,actions);showView('أدوات الجدول',notice);return}
  if(action==='table-delete'){table.remove();editor.dispatchEvent(new root.Event('input',{bubbles:true}));closeCenter();return}
  if(action==='table-add-row'){const body=table.tBodies[0]||table.createTBody(),count=table.rows[0]?table.rows[0].cells.length:2,row=doc.createElement('tr');for(let i=0;i<count;i++){const cell=doc.createElement('td');cell.appendChild(doc.createElement('br'));row.appendChild(cell)}body.appendChild(row)}
  else if(action==='table-add-column'){Array.from(table.rows).forEach(row=>{const cell=doc.createElement(row.parentElement&&row.parentElement.tagName==='THEAD'?'th':'td');cell.appendChild(doc.createElement('br'));row.appendChild(cell)})}
  editor.dispatchEvent(new root.Event('input',{bubbles:true}));captureSelection();closeCenter();
 }
 function showSearchReplace(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const fl=doc.createElement('label');fl.textContent='النص المطلوب البحث عنه';const find=doc.createElement('input');find.type='text';find.maxLength=200;fl.appendChild(find);
  const rl=doc.createElement('label');rl.textContent='النص البديل';const replacement=doc.createElement('input');replacement.type='text';replacement.maxLength=500;rl.appendChild(replacement);
  const status=doc.createElement('p');status.className='anwar-tool-status';status.setAttribute('role','status');const actions=makeActions();
  actions.append(makeButton('معاينة عدد المطابقات',()=>{if(!find.value){status.textContent='اكتب العبارة التي تريد البحث عنها.';return}const walker=doc.createTreeWalker(editor,root.NodeFilter.SHOW_TEXT);let count=0,node;while((node=walker.nextNode()))if(node.nodeValue)count+=(node.nodeValue.split(find.value).length-1);status.textContent='عدد المطابقات: '+count}),
   makeButton('استبدال جميع المطابقات',()=>{if(!find.value){status.textContent='اكتب العبارة التي تريد البحث عنها.';return}const walker=doc.createTreeWalker(editor,root.NodeFilter.SHOW_TEXT),nodes=[];let node;while((node=walker.nextNode()))nodes.push(node);let count=0;nodes.forEach(item=>{const old=item.nodeValue,next=old.split(find.value).join(replacement.value);if(next!==old){count+=(old.split(find.value).length-1);item.nodeValue=next}});editor.dispatchEvent(new root.Event('input',{bubbles:true}));status.textContent='تم استبدال '+count+' موضعًا مع الإبقاء على تنسيقات العناصر.'},true));
  wrap.append(fl,rl,status,actions);showView('بحث واستبدال',wrap);
 }
 function showDocumentStatistics(){
  const value=editor.innerText||'',words=value.trim()?value.trim().split(/\s+/u).length:0,characters=Array.from(value).length;
  const withoutSpaces=Array.from(value.replace(/\s/gu,'')).length,paragraphs=value.split(/\n+/u).filter(x=>x.trim()).length;
  const lines=value?value.split(/\n/u).length:0,minutes=Math.max(1,Math.ceil(words/200));
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';const metrics=doc.createElement('div');metrics.className='anwar-tool-stat-grid';
  [[words,'كلمة'],[characters,'حرف مع المسافات'],[withoutSpaces,'حرف دون المسافات'],[paragraphs,'فقرة'],[lines,'سطر'],[minutes+' د','قراءة مقدرة']].forEach(([n,l])=>{const item=doc.createElement('div');item.className='anwar-tool-stat';const v=doc.createElement('strong');v.textContent=String(n);const t=doc.createElement('small');t.textContent=l;item.append(v,t);metrics.appendChild(item)});
  const help=doc.createElement('p');help.className='anwar-tool-help';help.textContent='تظهر الإحصاءات عند فتح الأداة فقط ولا تشغل مساحة فوق الورقة.';wrap.append(metrics,help);showView('إحصاءات المستند',wrap);
 }

 function showView(title,content){
  $('anwarToolCenterLibrary').hidden=true;view.hidden=false;view.replaceChildren();
  const head=doc.createElement('div');head.className='anwar-tool-view-head';
  const back=doc.createElement('button');back.type='button';back.textContent='رجوع';
  back.addEventListener('click',()=>{view.hidden=true;$('anwarToolCenterLibrary').hidden=false});
  const name=doc.createElement('strong');name.textContent=title;head.append(back,name);
  view.appendChild(head);view.appendChild(content);
 }
 function makeButton(label,handler,primary){
  const button=doc.createElement('button');button.type='button';button.textContent=label;
  if(primary)button.className='primary';button.addEventListener('click',handler);return button;
 }
 async function copyText(value){
  try{await root.navigator.clipboard.writeText(value);return true}
  catch(error){return false}
 }
 function makeActions(){
  const actions=doc.createElement('div');actions.className='anwar-tool-view-actions';return actions;
 }
 function makeTextarea(value,label){
  const area=doc.createElement('textarea');area.className='anwar-tool-textarea';
  area.rows=8;area.maxLength=100000;area.value=value;
  area.setAttribute('aria-label',label);return area;
 }
 function showTextTool(tool){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const help=doc.createElement('p');help.className='anwar-tool-help';help.textContent='تُعالج البيانات داخل هذا المتصفح فقط. راجع النتيجة قبل إدراجها في الورقة.';
  const inputLabel=doc.createElement('label');inputLabel.textContent='النص المدخل';
  const input=makeTextarea(editor.innerText||'','النص المدخل');inputLabel.appendChild(input);
  const outputLabel=doc.createElement('label');outputLabel.textContent='النتيجة';
  const output=makeTextarea('','النتيجة');output.readOnly=true;outputLabel.appendChild(output);
  const status=doc.createElement('p');status.className='anwar-tool-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const actions=makeActions();
  actions.append(
   makeButton('تنفيذ',()=>{
    try{output.value=processText(tool.id,input.value);status.textContent='اكتملت المعالجة محليًا.'}
    catch(error){output.value='';status.textContent=error.message||'تعذرت معالجة النص.'}
   },true),
   makeButton('نسخ النتيجة',async()=>{if(!output.value)return;status.textContent=await copyText(output.value)?'نُسخت النتيجة.':'تعذّر النسخ التلقائي؛ حدّد النتيجة وانسخها يدويًا.'}),
   makeButton('إدراج في الورقة',()=>{if(output.value){insertText(output.value);closeCenter()}})
  );
  wrap.append(help,inputLabel,outputLabel,status,actions);showView(tool.name,wrap);
 }
 function processText(id,value){
  const text=String(value);
  if(text.length>100000)throw new Error('النص أطول من الحد الآمن لهذه الأداة.');
  switch(id){
   case 'clean-spacing':return text.replace(/\u00a0/g,' ').split('\n').map(line=>line.replace(/[ \t]+/g,' ').trim()).join('\n').replace(/\n{3,}/g,'\n\n');
   case 'punctuation':return text.replace(/\.{3,}/g,'…').replace(/,\s*/g,'، ').replace(/;\s*/g,'؛ ').replace(/\?\s*/g,'؟ ').replace(/!{2,}/g,'!').replace(/؟{2,}/g,'؟').replace(/[ \t]+([،؛؟!…])/g,'$1');
   case 'digits-ar':return text.replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[Number(d)]);
   case 'digits-latin':return text.replace(/[٠-٩۰-۹]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)>=0?'٠١٢٣٤٥٦٧٨٩'.indexOf(d):'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
   case 'strip-diacritics':return text.replace(/[\u064b-\u065f\u0670]/g,'');
   case 'strip-tatweel':return text.replace(/\u0640/g,'');
   case 'normalize-alif':return text.replace(/[أإآٱ]/g,'ا');
   case 'unique-lines':{const seen=new Set();return text.split('\n').filter(line=>{const key=line.trim();if(seen.has(key))return false;seen.add(key);return true}).join('\n')}
   case 'sort-lines':return text.split('\n').sort((a,b)=>a.localeCompare(b,'ar')).join('\n');
   case 'reverse-lines':return text.split('\n').reverse().join('\n');
   case 'remove-empty-lines':return text.split('\n').filter(line=>line.trim()).join('\n');
   case 'split-sentences':return text.replace(/([.!؟?؛…])\s*/g,'$1\n').split('\n').map(x=>x.trim()).filter(Boolean).join('\n');
   case 'extract-links':return [...new Set(text.match(/(?:https?:\/\/|www\.)[^\s<>()]+|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[])].join('\n');
   case 'slug':return text.normalize('NFKC').trim().toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'');
   case 'reverse-text':return Array.from(text).reverse().join('');
   case 'json-format':return JSON.stringify(JSON.parse(text),null,2);
   case 'json-minify':return JSON.stringify(JSON.parse(text));
   case 'url-encode':return encodeURIComponent(text);
   case 'url-decode':return decodeURIComponent(text.replace(/\+/g,' '));
   case 'base64-encode':return encodeBase64(text);
   case 'base64-decode':return decodeBase64(text);
   case 'html-escape':return text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
   case 'html-unescape':return decodeHtmlEntities(text)
   case 'csv-to-json':return JSON.stringify(csvToObjects(text),null,2);
   case 'json-to-csv':return objectsToCsv(JSON.parse(text));
   default:throw new Error('هذه الأداة غير متاحة في هذه النسخة.');
  }
 }
 function encodeBase64(text){
  const bytes=new TextEncoder().encode(text);let binary='';
  for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return root.btoa(binary);
 }
 function decodeBase64(text){
  const binary=root.atob(text.replace(/\s+/g,'')),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 }
 function decodeHtmlEntities(value){
  const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0',copy:'©',reg:'®',trade:'™',hellip:'…',mdash:'—',ndash:'–',laquo:'«',raquo:'»'};
  return String(value).replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z][a-z0-9]{1,31});/gi,(match,entity)=>{
   if(entity[0]!=='#')return Object.prototype.hasOwnProperty.call(named,entity.toLowerCase())?named[entity.toLowerCase()]:match;
   const hex=entity[1]?.toLowerCase()==='x';
   const code=Number.parseInt(entity.slice(hex?2:1),hex?16:10);
   if(!Number.isFinite(code)||code<0||code>0x10ffff||(code>=0xd800&&code<=0xdfff))return '\uFFFD';
   return String.fromCodePoint(code);
  });
 }
 function csvRows(text){
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){
   const ch=text[i];
   if(ch==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++}
   else if(ch==='"')quoted=!quoted;
   else if(ch===','&&!quoted){row.push(cell);cell=''}
   else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}
   else cell+=ch;
  }
  row.push(cell);if(row.some(item=>item!==''))rows.push(row);
  if(quoted)throw new Error('يوجد اقتباس CSV غير مغلق.');
  return rows;
 }
 function csvToObjects(text){
  const rows=csvRows(text);if(!rows.length)return [];
  const headers=rows.shift().map((v,i)=>v.trim()||('column_'+(i+1)));
  return rows.map(row=>Object.fromEntries(headers.map((key,i)=>[key,row[i]??''])));
 }
 function objectsToCsv(value){
  if(!Array.isArray(value)||value.some(item=>!item||typeof item!=='object'||Array.isArray(item)))throw new Error('أدخل مصفوفة JSON من الكائنات.');
  const headers=[...new Set(value.flatMap(item=>Object.keys(item)))];
  const cell=value=>{const text=String(value??'');return /[",\r\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text};
  return [headers.map(cell).join(','),...value.map(item=>headers.map(key=>cell(item[key])).join(','))].join('\r\n');
 }
 function evaluateExpression(input){
  const tokens=input.match(/\d+(?:\.\d+)?|[()+\-*/]/g)||[];
  if(tokens.join('')!==input.replace(/\s+/g,''))throw new Error('استخدم الأرقام والعمليات الأساسية فقط.');
  let index=0;
  function factor(){const token=tokens[index++];if(token==='+')return factor();if(token==='-')return -factor();if(token==='('){const value=expression();if(tokens[index++]!==')')throw new Error('قوس غير مغلق.');return value}const n=Number(token);if(!Number.isFinite(n))throw new Error('عدد غير صالح.');return n}
  function term(){let value=factor();while(tokens[index]==='*'||tokens[index]==='/'){const op=tokens[index++],right=factor();if(op==='/'&&right===0)throw new Error('لا يمكن القسمة على صفر.');value=op==='*'?value*right:value/right}return value}
  function expression(){let value=term();while(tokens[index]==='+'||tokens[index]==='-'){const op=tokens[index++],right=term();value=op==='+'?value+right:value-right}return value}
  if(!tokens.length)throw new Error('أدخل عملية حسابية.');
  const result=expression();if(index!==tokens.length||!Number.isFinite(result))throw new Error('العملية غير مكتملة.');
  return result;
 }
 function showCalculator(){
  const wrap=doc.createElement('div');wrap.className='anwar-calc';
  const input=doc.createElement('input');input.inputMode='decimal';input.placeholder='مثال: (12 + 8) × 3';input.setAttribute('aria-label','العملية الحسابية');
  const result=doc.createElement('div');result.className='anwar-calc-result';result.textContent='أدخل العملية ثم احسب.';
  const actions=makeActions();let answer=null;
  actions.append(makeButton('احسب',()=>{try{answer=evaluateExpression(input.value.replace(/×/g,'*').replace(/÷/g,'/'));result.textContent=String(answer);insert.disabled=false}catch(error){answer=null;result.textContent=error.message;insert.disabled=true}},true));
  const insert=makeButton('إدراج النتيجة',()=>{if(answer!==null){insertText(String(answer));closeCenter()}});insert.disabled=true;actions.appendChild(insert);
  wrap.append(input,result,actions);showView('آلة حاسبة',wrap);input.focus();
 }
 function showPercentage(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const amount=numberField('القيمة الأساسية','100'),percent=numberField('النسبة المئوية','15');
  const output=doc.createElement('p');output.className='anwar-tool-status';output.textContent='أدخل القيم ثم احسب.';
  const actions=makeActions();actions.append(makeButton('احسب',()=>{const a=Number(amount.value),p=Number(percent.value);if(!Number.isFinite(a)||!Number.isFinite(p)){output.textContent='أدخل أرقامًا صحيحة.';return}output.textContent='الناتج: '+(a*p/100)},true),makeButton('إدراج الناتج',()=>{const m=output.textContent.match(/الناتج: (.+)$/);if(m){insertText(m[1]);closeCenter()}}));
  wrap.append(amount.parentElement,percent.parentElement,output,actions);showView('حاسبة النسبة المئوية',wrap);
 }
 function numberField(label,value){
  const wrap=doc.createElement('label');wrap.className='anwar-tool-field';wrap.textContent=label;
  const input=doc.createElement('input');input.type='number';input.step='any';input.value=value;wrap.appendChild(input);return input;
 }
 function showAverage(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const label=doc.createElement('label');label.textContent='الأرقام — افصل بينها بفاصلة أو مسافة أو سطر';
  const input=makeTextarea('10, 15, 20','الأرقام');label.appendChild(input);
  const result=doc.createElement('p');result.className='anwar-tool-status';result.textContent='سيظهر المتوسط هنا.';
  const actions=makeActions();actions.append(makeButton('احسب المتوسط',()=>{const values=input.value.split(/[\s,،;؛]+/).filter(Boolean).map(Number);if(!values.length||values.some(v=>!Number.isFinite(v))){result.textContent='راجع الأرقام المدخلة.';return}result.textContent='المتوسط: '+(values.reduce((a,b)=>a+b,0)/values.length)},true),makeButton('إدراج الناتج',()=>{const m=result.textContent.match(/المتوسط: (.+)$/);if(m){insertText(m[1]);closeCenter()}}));
  wrap.append(label,result,actions);showView('حساب المتوسط',wrap);
 }
 function showProportion(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const a=numberField('القيمة A','2'),b=numberField('القيمة B','3'),c=numberField('القيمة C','8');
  const result=doc.createElement('p');result.className='anwar-tool-status';result.textContent='A : B = C : X';
  const actions=makeActions();actions.append(makeButton('احسب X',()=>{const av=Number(a.value),bv=Number(b.value),cv=Number(c.value);if(!av||![av,bv,cv].every(Number.isFinite)){result.textContent='أدخل قيمًا صحيحة، ويجب ألا تكون A صفرًا.';return}result.textContent='X = '+(bv*cv/av)},true),makeButton('إدراج X',()=>{const m=result.textContent.match(/X = (.+)$/);if(m){insertText(m[1]);closeCenter()}}));
  wrap.append(a.parentElement,b.parentElement,c.parentElement,result,actions);showView('حاسبة التناسب',wrap);
 }
 const UNIT_GROUPS={
  length:{m:1,km:1000,cm:.01,mm:.001,mi:1609.344,ft:.3048,in:.0254},
  mass:{kg:1,g:.001,mg:.000001,lb:.45359237,oz:.028349523125},
  time:{s:1,min:60,h:3600,day:86400}
 };
 function showUnitConverter(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const group=selectField('نوع التحويل',[['length','الطول'],['mass','الكتلة'],['time','الزمن'],['temperature','الحرارة']],'length');
  const value=numberField('القيمة','1');
  const from=selectField('من وحدة',[['m','متر'],['km','كيلومتر'],['cm','سنتيمتر'],['mm','مليمتر'],['mi','ميل'],['ft','قدم'],['in','بوصة']],'m');
  const to=selectField('إلى وحدة',[['m','متر'],['km','كيلومتر'],['cm','سنتيمتر'],['mm','مليمتر'],['mi','ميل'],['ft','قدم'],['in','بوصة']],'km');
  const result=doc.createElement('p');result.className='anwar-tool-status';result.textContent='اختر الوحدات ثم حوّل.';
  function refresh(){const options=group.value==='length'?[['m','متر'],['km','كيلومتر'],['cm','سنتيمتر'],['mm','مليمتر'],['mi','ميل'],['ft','قدم'],['in','بوصة']]:group.value==='mass'?[['kg','كيلوغرام'],['g','غرام'],['mg','ميليغرام'],['lb','رطل'],['oz','أونصة']]:group.value==='time'?[['s','ثانية'],['min','دقيقة'],['h','ساعة'],['day','يوم']]:[['C','مئوية'],['F','فهرنهايت'],['K','كلفن']];fillSelect(from,options);fillSelect(to,options);to.value=options[1]?.[0]||options[0][0]}
  group.addEventListener('change',refresh);refresh();
  const actions=makeActions();actions.append(makeButton('حوّل',()=>{const n=Number(value.value);if(!Number.isFinite(n)){result.textContent='أدخل قيمة صحيحة.';return}let answer;if(group.value==='temperature'){const c=from.value==='C'?n:from.value==='F'?(n-32)*5/9:n-273.15;answer=to.value==='C'?c:to.value==='F'?c*9/5+32:c+273.15}else{const unit=UNIT_GROUPS[group.value];answer=n*unit[from.value]/unit[to.value]}result.textContent='النتيجة: '+Number(answer.toFixed(8))+' '+to.value},true),makeButton('إدراج النتيجة',()=>{const m=result.textContent.match(/النتيجة: (.+)$/);if(m){insertText(m[1]);closeCenter()}}));
  wrap.append(group.parentElement,value.parentElement,from.parentElement,to.parentElement,result,actions);showView('محول الوحدات',wrap);
 }
 function selectField(label,options,value){
  const wrap=doc.createElement('label');wrap.className='anwar-tool-field';wrap.textContent=label;
  const select=doc.createElement('select');fillSelect(select,options);select.value=value;wrap.appendChild(select);return select;
 }
 function fillSelect(select,options){
  select.replaceChildren();options.forEach(([value,label])=>{const option=doc.createElement('option');option.value=value;option.textContent=label;select.appendChild(option)});
 }
 function showDateDifference(ageMode){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const start=doc.createElement('input');start.type='date';start.value='2000-01-01';
  const end=doc.createElement('input');end.type='date';end.value=new Date().toISOString().slice(0,10);
  const l1=doc.createElement('label');l1.className='anwar-tool-field';l1.textContent=ageMode?'تاريخ الميلاد':'التاريخ الأول';l1.appendChild(start);
  const l2=doc.createElement('label');l2.className='anwar-tool-field';l2.textContent=ageMode?'التاريخ المرجعي':'التاريخ الثاني';l2.appendChild(end);
  const result=doc.createElement('p');result.className='anwar-tool-status';result.textContent='اختر التاريخين.';
  const actions=makeActions();actions.append(makeButton('احسب',()=>{if(!start.value||!end.value){result.textContent='أدخل التاريخين.';return}const a=new Date(start.value+'T00:00:00Z'),b=new Date(end.value+'T00:00:00Z');if(b<a){result.textContent='يجب أن يكون التاريخ الثاني بعد الأول.';return}const days=Math.round((b-a)/86400000);if(ageMode){let years=b.getUTCFullYear()-a.getUTCFullYear(),months=b.getUTCMonth()-a.getUTCMonth(),d=b.getUTCDate()-a.getUTCDate();if(d<0){months--;d+=new Date(Date.UTC(b.getUTCFullYear(),b.getUTCMonth(),0)).getUTCDate()}if(months<0){years--;months+=12}result.textContent=years+' سنة، '+months+' شهر، '+d+' يوم'}else result.textContent=days+' يومًا، أي '+(days/7).toFixed(2)+' أسبوع'},true),makeButton('إدراج النتيجة',()=>{if(result.textContent&&!result.textContent.includes('اختر')&&!result.textContent.includes('أدخل')&&!result.textContent.includes('يجب')){insertText(result.textContent);closeCenter()}}));
  wrap.append(l1,l2,result,actions);showView(ageMode?'حاسبة العمر':'الفرق بين تاريخين',wrap);
 }
 function showSymbols(){
  const symbols=['،','؛','؟','!','…','ـ','«','»','(',')','[',']','{','}','—','–','•','→','←','✓','☐','§','©','®','™'];
  const wrap=doc.createElement('div');wrap.className='anwar-symbol-grid';
  symbols.forEach(symbol=>{const button=doc.createElement('button');button.type='button';button.textContent=symbol;button.setAttribute('aria-label','إدراج '+symbol);button.addEventListener('click',()=>{insertText(symbol);closeCenter()});wrap.appendChild(button)});
  showView('الرموز وعلامات الترقيم',wrap);
 }
 function showLinkTool(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const url=doc.createElement('input');url.type='url';url.placeholder='https://example.com';url.inputMode='url';
  const label=doc.createElement('input');label.type='text';label.placeholder='النص الظاهر للرابط';
  const a=doc.createElement('label');a.className='anwar-tool-field';a.textContent='عنوان الرابط';a.appendChild(url);
  const b=doc.createElement('label');b.className='anwar-tool-field';b.textContent='النص المعروض';b.appendChild(label);
  const status=doc.createElement('p');status.className='anwar-tool-status';status.textContent='يسمح فقط بروابط HTTPS أو البريد الإلكتروني.';
  const actions=makeActions();actions.append(makeButton('إدراج الرابط',()=>{let parsed;try{parsed=new URL(url.value)}catch(error){status.textContent='الرابط غير صالح.';return}if(!['https:','mailto:'].includes(parsed.protocol)){status.textContent='يسمح فقط بروابط HTTPS أو البريد الإلكتروني.';return}const anchor=doc.createElement('a');anchor.href=parsed.href;anchor.textContent=label.value.trim()||parsed.href;anchor.rel='noopener noreferrer';insertNodes([anchor,emptyParagraph()]);closeCenter()},true));
  wrap.append(a,b,status,actions);showView('إدراج رابط',wrap);
 }
 function randomPassword(length){
  const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*-_';
  const max=Math.floor(256/alphabet.length)*alphabet.length,bytes=new Uint8Array(length*2);let output='';
  while(output.length<length){root.crypto.getRandomValues(bytes);for(const byte of bytes){if(byte>=max)continue;output+=alphabet[byte%alphabet.length];if(output.length===length)break}}
  return output;
 }
 function showPassword(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const length=numberField('طول كلمة المرور (12–64)','24');length.min='12';length.max='64';length.step='1';
  const output=doc.createElement('input');output.type='text';output.readOnly=true;output.autocomplete='off';output.className='anwar-tool-secret-output';
  const status=doc.createElement('p');status.className='anwar-tool-status';status.textContent='تُنشأ الكلمة محليًا ولا تحفظها المفكرة.';
  const actions=makeActions();actions.append(makeButton('إنشاء كلمة مرور',()=>{const n=Math.max(12,Math.min(64,Math.floor(Number(length.value))));if(!root.crypto?.getRandomValues){status.textContent='مولّد العشوائية الآمن غير متاح في هذا المتصفح.';return}output.value=randomPassword(n)},true),makeButton('نسخ',async()=>{status.textContent=await copyText(output.value)?'نُسخت كلمة المرور.':'تعذّر النسخ التلقائي.'}));
  wrap.append(length.parentElement,output,status,actions);showView('مولّد كلمات المرور',wrap);
 }
 async function showHash(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const input=makeTextarea(editor.innerText||'','النص المراد حساب بصمته');
  const label=doc.createElement('label');label.textContent='النص';label.appendChild(input);
  const output=doc.createElement('textarea');output.readOnly=true;output.rows=3;output.className='anwar-tool-textarea';output.setAttribute('aria-label','بصمة SHA-256');
  const resultLabel=doc.createElement('label');resultLabel.textContent='بصمة SHA-256';resultLabel.appendChild(output);
  const status=doc.createElement('p');status.className='anwar-tool-status';status.textContent='الحساب محلي داخل المتصفح.';
  const actions=makeActions();actions.append(makeButton('احسب البصمة',async()=>{try{const digest=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(input.value));output.value=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');status.textContent='اكتملت البصمة محليًا.'}catch(error){status.textContent='تعذّر حساب البصمة في هذا المتصفح.'}},true),makeButton('نسخ البصمة',async()=>{status.textContent=await copyText(output.value)?'نُسخت البصمة.':'تعذّر النسخ التلقائي.'}));
  wrap.append(label,resultLabel,status,actions);showView('بصمة SHA-256',wrap);
 }
 function showUUID(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const output=doc.createElement('input');output.readOnly=true;output.className='anwar-tool-secret-output';
  const status=doc.createElement('p');status.className='anwar-tool-status';status.textContent='ينشأ المعرّف داخل الجهاز.';
  const actions=makeActions();actions.append(makeButton('إنشاء UUID',()=>{if(root.crypto?.randomUUID)output.value=root.crypto.randomUUID();else{const bytes=new Uint8Array(16);root.crypto.getRandomValues(bytes);bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');output.value=hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20)}},true),makeButton('نسخ',async()=>{status.textContent=await copyText(output.value)?'نُسخ المعرّف.':'تعذّر النسخ التلقائي.'}));
  wrap.append(output,status,actions);showView('مولّد UUID',wrap);
 }
 function hexRgb(hex){const clean=hex.replace('#','');return [0,2,4].map(index=>parseInt(clean.slice(index,index+2),16))}
 function luminance(rgb){const channel=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*channel(rgb[0])+.7152*channel(rgb[1])+.0722*channel(rgb[2])}
 function contrastRatio(a,b){const x=luminance(hexRgb(a)),y=luminance(hexRgb(b));return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
 function showContrast(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const fg=doc.createElement('input');fg.type='color';fg.value='#17364b';
  const bg=doc.createElement('input');bg.type='color';bg.value='#ffffff';
  const f=doc.createElement('label');f.className='anwar-tool-field';f.textContent='لون النص';f.appendChild(fg);
  const b=doc.createElement('label');b.className='anwar-tool-field';b.textContent='لون الخلفية';b.appendChild(bg);
  const preview=doc.createElement('div');preview.className='anwar-contrast-preview';preview.textContent='مثال على وضوح النص';
  const result=doc.createElement('p');result.className='anwar-tool-status';
  function update(){preview.style.color=fg.value;preview.style.background=bg.value;const ratio=contrastRatio(fg.value,bg.value);result.textContent='نسبة التباين: '+ratio.toFixed(2)+':1 — '+(ratio>=7?'مطابق لمستوى AAA للنص العادي':ratio>=4.5?'مطابق لمستوى AA للنص العادي':'يحتاج إلى تحسين التباين');}
  fg.addEventListener('input',update);bg.addEventListener('input',update);update();
  wrap.append(f,b,preview,result);showView('فاحص تباين الألوان',wrap);
 }
 function showGradient(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const first=doc.createElement('input');first.type='color';first.value='#09264d';
  const second=doc.createElement('input');second.type='color';second.value='#c9a96a';
  const angle=numberField('زاوية التدرج','135');angle.min='0';angle.max='360';
  const preview=doc.createElement('div');preview.className='anwar-gradient-preview';
  const output=doc.createElement('textarea');output.readOnly=true;output.rows=2;output.className='anwar-tool-textarea';
  const a=doc.createElement('label');a.className='anwar-tool-field';a.textContent='اللون الأول';a.appendChild(first);
  const b=doc.createElement('label');b.className='anwar-tool-field';b.textContent='اللون الثاني';b.appendChild(second);
  const label=doc.createElement('label');label.className='anwar-tool-field';label.textContent='كود CSS';label.appendChild(output);
  function update(){const css='linear-gradient('+Math.max(0,Math.min(360,Number(angle.value)||0))+'deg, '+first.value+', '+second.value+')';preview.style.background=css;output.value='background: '+css+';'}
  first.addEventListener('input',update);second.addEventListener('input',update);angle.addEventListener('input',update);update();
  const actions=makeActions();actions.append(makeButton('نسخ CSS',async()=>{await copyText(output.value)}),makeButton('إدراج CSS في الورقة',()=>{insertText(output.value);closeCenter()}));
  wrap.append(a,b,angle.parentElement,preview,label,actions);showView('منشئ تدرج CSS',wrap);
 }
 function showPalette(){
  const wrap=doc.createElement('div');wrap.className='anwar-tool-form';
  const grid=doc.createElement('div');grid.className='anwar-palette-grid';
  const status=doc.createElement('p');status.className='anwar-tool-status';status.textContent='أنشئ لوحة من خمسة ألوان.';
  const actions=makeActions();actions.append(makeButton('إنشاء لوحة جديدة',()=>{
   grid.replaceChildren();const hue=Math.floor(Math.random()*360);const colors=[0,1,2,3,4].map((n)=>'hsl('+((hue+n*31)%360)+', '+(48+n*5)+'%, '+(35+n*9)+'%)');
   colors.forEach(color=>{const chip=doc.createElement('button');chip.type='button';chip.className='anwar-palette-chip';chip.style.background=color;chip.title=color;chip.textContent=color;chip.addEventListener('click',async()=>{await copyText(color);status.textContent='نُسخ اللون '+color});grid.appendChild(chip)});status.textContent='اضغط على أي لون لنسخه.';
  },true));
  wrap.append(grid,status,actions);showView('مولّد لوحة ألوان',wrap);
 }
 function showDrawing(){
  const wrap=doc.createElement('div');wrap.style.cssText='display:flex;flex-direction:column;flex:1;min-height:0';
  const area=doc.createElement('div');area.className='anwar-draw-wrap';
  const canvas=doc.createElement('canvas');canvas.id='anwarDrawCanvas';area.appendChild(canvas);
  const controls=doc.createElement('div');controls.className='anwar-tool-draw-controls';
  const color=doc.createElement('input');color.type='color';color.value='#17364b';color.setAttribute('aria-label','لون القلم');
  const width=doc.createElement('input');width.type='range';width.min='1';width.max='12';width.value='3';width.setAttribute('aria-label','سمك القلم');
  const clear=makeButton('مسح اللوحة',()=>{const box=area.getBoundingClientRect();ctx.clearRect(0,0,box.width,box.height);ctx.fillStyle='#fff';ctx.fillRect(0,0,box.width,box.height)});
  const save=makeButton('حفظ الرسم PNG',()=>{const link=doc.createElement('a');link.download='رسم-من-مفكرة-أنوار.png';link.href=canvas.toDataURL('image/png');link.click()},true);
  controls.append(color,width,clear,save);wrap.append(area,controls);showView('لوحة الرسم',wrap);
  const rect=()=>area.getBoundingClientRect(),ctx=canvas.getContext('2d');let drawing=false,ratio=root.devicePixelRatio||1;
  function resize(){const box=rect();if(!box.width||!box.height)return;canvas.width=Math.round(box.width*ratio);canvas.height=Math.round(box.height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,box.width,box.height)}
  function point(event){const box=rect();return{x:event.clientX-box.left,y:event.clientY-box.top}}
  canvas.addEventListener('pointerdown',event=>{drawing=true;canvas.setPointerCapture(event.pointerId);const p=point(event);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.strokeStyle=color.value;ctx.lineWidth=Number(width.value);ctx.lineCap='round';ctx.lineJoin='round'});
  canvas.addEventListener('pointermove',event=>{if(!drawing)return;const p=point(event);ctx.lineTo(p.x,p.y);ctx.stroke()});
  ['pointerup','pointercancel','lostpointercapture'].forEach(name=>canvas.addEventListener(name,()=>{drawing=false}));
  root.requestAnimationFrame(resize);
 }
 function insertTemplate(id){
  const today=new Intl.DateTimeFormat('ar-MA',{dateStyle:'long'}).format(new Date()),time=new Intl.DateTimeFormat('ar-MA',{timeStyle:'short'}).format(new Date());
  if(id==='date'){insertText(today);closeCenter();return}
  if(id==='time'){insertText(time);closeCenter();return}
  if(id==='divider'||id==='pagebreak'){const hr=doc.createElement('hr');if(id==='pagebreak')hr.className='anwar-tool-page-break';insertNodes([hr,emptyParagraph()]);closeCenter();return}
  if(id==='heading'){const h=doc.createElement('h2');h.appendChild(doc.createElement('br'));insertNodes([h,emptyParagraph()]);closeCenter();return}
  if(id==='quote'){const q=doc.createElement('blockquote'),p=doc.createElement('p');p.appendChild(doc.createElement('br'));q.appendChild(p);insertNodes([q,emptyParagraph()]);closeCenter();return}
  if(id==='footnote'){const sup=doc.createElement('sup');sup.textContent='1';insertNodes([sup]);closeCenter();return}
  if(id==='checklist'||id==='bullets'||id==='numbered'){const list=doc.createElement(id==='numbered'?'ol':'ul');if(id==='checklist')list.className='anwar-tool-checklist';for(let n=0;n<3;n++){const li=doc.createElement('li');li.appendChild(doc.createElement('br'));list.appendChild(li)}insertNodes([list,emptyParagraph()]);closeCenter();return}
  if(id==='poem-couplet'){const verse=doc.createElement('div');verse.className='v';const first=doc.createElement('span'),second=doc.createElement('span');first.appendChild(doc.createElement('br'));second.appendChild(doc.createElement('br'));verse.append(first,second);insertNodes([verse,emptyParagraph()]);closeCenter()}
 }
 function saveTextFile(){
  const blob=new Blob([editor.innerText||''],{type:'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(blob);const link=doc.createElement('a');
  link.href=url;link.download='نص-من-مفكرة-أنوار.txt';link.click();root.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function runTool(id){
  const tool=TOOLS.find(item=>item.id===id);if(!tool)return;
  if(tool.mode==='extension'){
   if(center.hidden)openCenter();
   try{tool.run({editor,insertText,insertNodes,close:closeCenter,document:doc})}
   catch(error){const status=doc.createElement('p');status.className='anwar-tool-status';status.textContent='تعذّر تشغيل الإضافة: '+(error&&error.message?error.message:'خطأ غير معروف');showView(tool.name,status)}
   return;
  }
  if(tool.mode==='page'){
   const target=resolveToolPageUrl(tool);
   if(!target||new URL(target).origin!==root.location.origin)return;
   root.location.assign(target);return;
  }
  if(tool.mode==='command'){applyEditorCommand(tool.command,tool.value);closeCenter();return}
  if(tool.mode==='insert'){insertTemplate(id);return}
  if(tool.mode==='text'){if(center.hidden)openCenter();showTextTool(tool);return}
  if(id==='export-text'){saveTextFile();return}
  if(id==='export-anouarx'){
   closeCenter();
   const exporter=root.AnouarXExport;
   if(exporter&&typeof exporter.exportAllSavedWorks==='function')exporter.exportAllSavedWorks();
   else toast('أداة تصدير AnouarX غير متاحة الآن. حدّث المفكرة ثم أعد المحاولة.',5000);
   return;
  }
  if(tool.mode==='custom'&&center.hidden)openCenter();
  switch(id){
   case 'format-panel':showFormatPanel();break;
   case 'table':showTableBuilder();break;
   case 'table-add-row':manageSelectedTable(id);break;
   case 'table-add-column':manageSelectedTable(id);break;
   case 'table-delete':manageSelectedTable(id);break;
   case 'search-replace':showSearchReplace();break;
   case 'document-statistics':showDocumentStatistics();break;
   case 'symbols':showSymbols();break;
   case 'link':showLinkTool();break;
   case 'calculator':showCalculator();break;
   case 'percentage':showPercentage();break;
   case 'proportion':showProportion();break;
   case 'average':showAverage();break;
   case 'unit-converter':showUnitConverter();break;
   case 'date-difference':showDateDifference(false);break;
   case 'age-calculator':showDateDifference(true);break;
   case 'uuid':showUUID();break;
   case 'sha256':showHash();break;
   case 'password':showPassword();break;
   case 'gradient':showGradient();break;
   case 'contrast':showContrast();break;
   case 'palette':showPalette();break;
   case 'draw':showDrawing();break;
   case 'export-text':saveTextFile();break;
  }
 }
 function onOpen(event){if(event)event.preventDefault();openCenter()}
 openButton.addEventListener('click',onOpen);
 $('anwarToolCenterClose')?.addEventListener('click',closeCenter);
 center.addEventListener('click',event=>{if(event.target===center)closeCenter()});
 doc.addEventListener('keydown',event=>{if(!center.hidden&&event.key==='Escape')closeCenter()});
 search?.addEventListener('input',renderLibrary);
 editor.addEventListener('keyup',captureSelection);editor.addEventListener('mouseup',captureSelection);editor.addEventListener('input',captureSelection);
 doc.addEventListener('selectionchange',captureSelection);
 doc.addEventListener('pointerdown',event=>{const button=event.target.closest?.('#anwarToolCenterOpen,#anwarMyToolsPanel button');if(button)captureSelection()},true);
 selected=readSelected();renderLibrary();renderMyTools();
 if(prefs?.subscribe)prefs.subscribe(value=>{const next=Array.isArray(value.toolCenter)?[...new Set(value.toolCenter.filter(id=>TOOLS.some(tool=>tool.id===id)))]:[];if(next.join('|')!==selected.join('|')){selected=next;renderLibrary();renderMyTools()}});
 function registerPack(pack){
  if(!pack||!Array.isArray(pack.tools))throw new TypeError('A tool pack must contain a tools array.');
  const added=[];
  pack.tools.forEach(item=>{
   if(!item||typeof item!=='object'||!/^([a-z][a-z0-9-]{1,39})$/.test(item.id||'')||TOOLS.some(tool=>tool.id===item.id))return;
   if(typeof item.name!=='string'||typeof item.description!=='string'||typeof item.run!=='function')return;
   if(!CATEGORIES.some(entry=>entry.id===item.category))return;
   const icon=Object.prototype.hasOwnProperty.call(ICON_PATHS,item.icon)?item.icon:'page';
   const tool={id:item.id,name:item.name.slice(0,80),description:item.description.slice(0,180),category:item.category,icon,mode:'extension',run:item.run};
   TOOLS.push(tool);added.push(tool.id);
  });
  if(added.length)renderLibrary();
  return added;
 }
 function resolveToolPageUrl(tool){
  if(!tool||tool.mode!=='page'||typeof tool.href!=='string')return null;
  try{return new URL(tool.href,doc.baseURI).href}catch(error){return null}
 }
 root.AnwarToolCenter=Object.freeze({
  open:openCenter,close:closeCenter,
  getToolPageUrl:id=>resolveToolPageUrl(TOOLS.find(tool=>tool.id===id)),
  getCatalog:()=>TOOLS.map(({id,name,category,description,mode})=>({id,name,category,description,mode})),
  registerPack
 });
})(globalThis);

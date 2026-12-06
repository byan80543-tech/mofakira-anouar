/* Anouar Notebook local interface localization. Note content is never translated. */
(function(root){
 'use strict';
 const STORAGE_KEY='anwar_ui_locale_v1';
 const COUNTRY_CODES=["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW"];
 const LANGUAGES=[
  {code:'ar',name:'العربية',dir:'rtl',available:true},
  {code:'en',name:'English',dir:'ltr',available:true},
  {code:'fr',name:'Français',dir:'ltr',available:true},
  {code:'es',name:'Español',dir:'ltr',available:true},
  {code:'pt',name:'Português',dir:'ltr',available:true},
  {code:'de',name:'Deutsch',dir:'ltr',available:false},
  {code:'tr',name:'Türkçe',dir:'ltr',available:false},
  {code:'ur',name:'اردو',dir:'rtl',available:false},
  {code:'fa',name:'فارسی',dir:'rtl',available:false},
  {code:'zh',name:'中文',dir:'ltr',available:false},
  {code:'ja',name:'日本語',dir:'ltr',available:false},
  {code:'hi',name:'हिन्दी',dir:'ltr',available:false},
  {code:'id',name:'Bahasa Indonesia',dir:'ltr',available:false},
  {code:'ko',name:'한국어',dir:'ltr',available:false},
  {code:'ru',name:'Русский',dir:'ltr',available:false},
  {code:'nl',name:'Nederlands',dir:'ltr',available:false},
  {code:'it',name:'Italiano',dir:'ltr',available:false},
  {code:'bn',name:'বাংলা',dir:'ltr',available:false},
  {code:'sw',name:'Kiswahili',dir:'ltr',available:false}
 ];
 const DICTIONARIES={
  en:{
   'مفكرة أنوار':'Anouar Notebook','عنوان الملاحظة':'Note title','ابحث…':'Search…',
   '+ عمل جديد':'+ New note','عرض المزيد':'Show more','رجوع':'Back','أرشيف أنوار':'Anouar Archive',
   'تشغيل إذاعة القرآن':'Play Quran radio','تشغيل أو إيقاف إذاعة القرآن':'Play or pause Quran radio',
   'تبديل الوضع الليلي والنهاري':'Toggle light and dark mode','تغيير ألوان المفكرة':'Change notebook colors',
   'ابدأ الكتابة هنا… استخدم زر «بيت» لكتابة الصدر والعجز':'Start writing here… Use “Verse” to write both hemistichs',
   'اختر عملًا أو أنشئ عملًا جديدًا':'Select a note or create a new one','أدوات مفكرة أنوار':'Anouar Notebook tools',
   'فتح مركز أدوات أنوار':'Open Anouar Tools Center','مركز أدوات أنوار':'Anouar Tools Center','مركز الأدوات':'Tools',
   'إدراج':'Insert','تنسيق':'Format','فقرة':'Paragraph','أدواتي':'My tools','بيت':'Verse',
   'إدراج محتوى في النص':'Insert content into text','إدراج عناصر داخل الكتابة':'Insert elements into writing',
   'إدراج داخل النص':'Insert into text','إدراج بيت شعري من شطرين':'Insert a two-part verse',
   'إدراج بيت شعري':'Insert a verse','إدراج بيت':'Insert verse','قائمة نقطية':'Bulleted list',
   'قائمة مرقمة':'Numbered list','الخط وشكل الصفحة':'Font and page layout','الخط والتنسيق':'Font and formatting',
   'نوع الخط':'Font','نوع الخط ▾':'Font ▾','حجم الخط':'Font size','شكل الورقة':'Page style',
   'شكل الورقة ▾':'Page style ▾','لون الخط':'Text color','تمييز النص':'Highlight text',
   'محاذاة الفقرة':'Paragraph alignment','محاذاة الفقرات والقوائم':'Align paragraphs and lists',
   'يمين':'Right','توسيط':'Center','يسار':'Left','ضبط':'Justify','الخروج من وضع التركيز':'Exit focus mode',
   'ابحث عن خط…':'Find a font…','ابحث عن خط...':'Find a font...','اختر خطًا':'Choose a font',
   'لغة المفكرة':'Notebook language','اللغة والمنطقة':'Language and region','لغة الواجهة':'Interface language',
   'البلد أو المنطقة':'Country or region','اختر لغة الواجهة والبلد':'Choose the interface language and country',
   'التغييرات تحفظ على هذا الجهاز فقط. لا تُترجم ملاحظاتك ولا تُرسل إلى أي خدمة.':'Changes are saved on this device only. Your notes are never translated or sent to a service.',
   'الترجمات المتاحة الآن: العربية والإنجليزية والفرنسية والإسبانية والبرتغالية.':'Available now: Arabic, English, French and Spanish and Portuguese.',
   'ستضاف لغات أخرى لاحقًا.':'More languages will be added later.','حفظ الاختيار':'Save selection','إلغاء':'Cancel',
   'إغلاق':'Close','تحديث جديد متاح':'A new update is available',
   'أصبح إصدار أحدث من مفكرة أنوار جاهزاً. احفظ عملك ثم حدّث بأمان.':'A newer version of Anouar Notebook is ready. Save your work, then update safely.',
   'تحديث الآن':'Update now','لاحقاً':'Later','الكل':'All','قصائد':'Poems','نصوص':'Texts','أفكار':'Ideas',
   'المثبّتة':'Pinned','⭐ المثبّتة':'⭐ Pinned','بلا عنوان':'Untitled','عمل':'Note','اعمال':'Notes',
   'ابحث':'Search','أرشيف':'Archive','حفظ':'Save','فتح':'Open','حذف':'Delete','إغلاق النافذة أو الرجوع إلى قائمة الأعمال':'Close the window or return to the notes list',
   'اختر ألوان المفكرة':'Choose notebook colors','تخصيص ألوان المفكرة':'Customize notebook colors',
   'لون واجهة المفكرة':'Interface color','لون الجدار (المساحة حول الورقة)':'Workspace background color',
   'أزرق هادئ':'Soft blue','أخضر مريح':'Calm green','بنفسجي':'Purple','وردي ناعم':'Soft rose',
   'عنبر دافئ':'Warm amber','رمادي أنيق':'Elegant gray','شكل صفحة الكتابة':'Writing page style',
   'بيضاء':'White','مخططة':'Lined','الشعر العمودي':'Vertical poetry','مؤطرة':'Framed',
   'كتابة حرة':'Free writing','سطور هادئة':'Quiet lines','صدر وعجز بإطارين':'Two hemistichs in separate panels',
   'إطار أدبي رقيق':'Subtle literary frame','ابحث عن عمل':'Search notes'
  },
  fr:{
   'مفكرة أنوار':'Carnet Anouar','عنوان الملاحظة':'Titre de la note','ابحث…':'Rechercher…',
   '+ عمل جديد':'+ Nouvelle note','عرض المزيد':'Afficher plus','رجوع':'Retour','أرشيف أنوار':'Archives Anouar',
   'تشغيل إذاعة القرآن':'Écouter la radio du Coran','تشغيل أو إيقاف إذاعة القرآن':'Lire ou mettre en pause la radio du Coran',
   'تبديل الوضع الليلي والنهاري':'Basculer le thème clair/sombre','تغيير ألوان المفكرة':'Changer les couleurs du carnet',
   'ابدأ الكتابة هنا… استخدم زر «بيت» لكتابة الصدر والعجز':'Commencez à écrire… Utilisez « Vers » pour saisir les deux hémistiches',
   'اختر عملًا أو أنشئ عملًا جديدًا':'Choisissez une note ou créez-en une','أدوات مفكرة أنوار':'Outils du carnet Anouar',
   'فتح مركز أدوات أنوار':'Ouvrir le centre d’outils Anouar','مركز أدوات أنوار':'Centre d’outils Anouar','مركز الأدوات':'Outils',
   'إدراج':'Insérer','تنسيق':'Format','فقرة':'Paragraphe','أدواتي':'Mes outils','بيت':'Vers',
   'إدراج محتوى في النص':'Insérer du contenu dans le texte','إدراج عناصر داخل الكتابة':'Insérer des éléments dans le texte',
   'إدراج داخل النص':'Insérer dans le texte','إدراج بيت شعري من شطرين':'Insérer un vers en deux hémistiches',
   'إدراج بيت شعري':'Insérer un vers','إدراج بيت':'Insérer un vers','قائمة نقطية':'Liste à puces',
   'قائمة مرقمة':'Liste numérotée','الخط وشكل الصفحة':'Police et mise en page','الخط والتنسيق':'Police et formatage',
   'نوع الخط':'Police','نوع الخط ▾':'Police ▾','حجم الخط':'Taille du texte','شكل الورقة':'Style de page',
   'شكل الورقة ▾':'Style de page ▾','لون الخط':'Couleur du texte','تمييز النص':'Surligner le texte',
   'محاذاة الفقرة':'Alignement du paragraphe','محاذاة الفقرات والقوائم':'Aligner les paragraphes et les listes',
   'يمين':'Droite','توسيط':'Centrer','يسار':'Gauche','ضبط':'Justifier','الخروج من وضع التركيز':'Quitter le mode concentration',
   'ابحث عن خط…':'Rechercher une police…','ابحث عن خط...':'Rechercher une police...','اختر خطًا':'Choisir une police',
   'لغة المفكرة':'Langue du carnet','اللغة والمنطقة':'Langue et région','لغة الواجهة':'Langue de l’interface',
   'البلد أو المنطقة':'Pays ou région','اختر لغة الواجهة والبلد':'Choisissez la langue de l’interface et le pays',
   'التغييرات تحفظ على هذا الجهاز فقط. لا تُترجم ملاحظاتك ولا تُرسل إلى أي خدمة.':'Les changements sont enregistrés sur cet appareil. Vos notes ne sont jamais traduites ni envoyées à un service.',
   'الترجمات المتاحة الآن: العربية والإنجليزية والفرنسية والإسبانية والبرتغالية.':'Langues disponibles : arabe, anglais, français, espagnol et portugais.',
   'ستضاف لغات أخرى لاحقًا.':'D’autres langues seront ajoutées ultérieurement.','حفظ الاختيار':'Enregistrer','إلغاء':'Annuler',
   'إغلاق':'Fermer','تحديث جديد متاح':'Une mise à jour est disponible',
   'أصبح إصدار أحدث من مفكرة أنوار جاهزاً. احفظ عملك ثم حدّث بأمان.':'Une nouvelle version du carnet Anouar est prête. Enregistrez votre travail avant la mise à jour.',
   'تحديث الآن':'Mettre à jour','لاحقاً':'Plus tard','الكل':'Tout','قصائد':'Poèmes','نصوص':'Textes','أفكار':'Idées',
   'المثبّتة':'Épinglées','⭐ المثبّتة':'⭐ Épinglées','بلا عنوان':'Sans titre','عمل':'Note',
   'إغلاق النافذة أو الرجوع إلى قائمة الأعمال':'Fermer la fenêtre ou revenir à la liste des notes',
   'اختر ألوان المفكرة':'Choisir les couleurs du carnet','تخصيص ألوان المفكرة':'Personnaliser les couleurs',
   'لون واجهة المفكرة':'Couleur de l’interface','لون الجدار (المساحة حول الورقة)':'Couleur de l’espace autour de la page',
   'أزرق هادئ':'Bleu doux','أخضر مريح':'Vert apaisant','بنفسجي':'Violet','وردي ناعم':'Rose doux',
   'عنبر دافئ':'Ambre chaleureux','رمادي أنيق':'Gris élégant','شكل صفحة الكتابة':'Style de la page d’écriture',
   'بيضاء':'Blanche','مخططة':'Lignée','الشعر العمودي':'Poésie classique','مؤطرة':'Encadrée',
   'كتابة حرة':'Écriture libre','سطور هادئة':'Lignes discrètes','صدر وعجز بإطارين':'Deux hémistiches séparés',
   'إطار أدبي رقيق':'Cadre littéraire discret'
  },
  es:{
   'مفكرة أنوار':'Cuaderno Anouar','عنوان الملاحظة':'Título de la nota','ابحث…':'Buscar…',
   '+ عمل جديد':'+ Nota nueva','عرض المزيد':'Mostrar más','رجوع':'Volver','أرشيف أنوار':'Archivo Anouar',
   'تشغيل إذاعة القرآن':'Reproducir radio del Corán','تشغيل أو إيقاف إذاعة القرآن':'Reproducir o pausar la radio del Corán',
   'تبديل الوضع الليلي والنهاري':'Cambiar tema claro/oscuro','تغيير ألوان المفكرة':'Cambiar colores del cuaderno',
   'ابدأ الكتابة هنا… استخدم زر «بيت» لكتابة الصدر والعجز':'Empieza a escribir… Usa «Verso» para escribir los dos hemistiquios',
   'اختر عملًا أو أنشئ عملًا جديدًا':'Selecciona una nota o crea una nueva','أدوات مفكرة أنوار':'Herramientas del cuaderno Anouar',
   'فتح مركز أدوات أنوار':'Abrir el centro de herramientas Anouar','مركز أدوات أنوار':'Centro de herramientas Anouar','مركز الأدوات':'Herramientas',
   'إدراج':'Insertar','تنسيق':'Formato','فقرة':'Párrafo','أدواتي':'Mis herramientas','بيت':'Verso',
   'إدراج محتوى في النص':'Insertar contenido en el texto','إدراج عناصر داخل الكتابة':'Insertar elementos en el texto',
   'إدراج داخل النص':'Insertar en el texto','إدراج بيت شعري من شطرين':'Insertar un verso de dos hemistiquios',
   'إدراج بيت شعري':'Insertar un verso','إدراج بيت':'Insertar verso','قائمة نقطية':'Lista con viñetas',
   'قائمة مرقمة':'Lista numerada','الخط وشكل الصفحة':'Fuente y diseño de página','الخط والتنسيق':'Fuente y formato',
   'نوع الخط':'Fuente','نوع الخط ▾':'Fuente ▾','حجم الخط':'Tamaño de fuente','شكل الورقة':'Estilo de página',
   'شكل الورقة ▾':'Estilo de página ▾','لون الخط':'Color del texto','تمييز النص':'Resaltar texto',
   'محاذاة الفقرة':'Alineación del párrafo','محاذاة الفقرات والقوائم':'Alinear párrafos y listas',
   'يمين':'Derecha','توسيط':'Centrar','يسار':'Izquierda','ضبط':'Justificar','الخروج من وضع التركيز':'Salir del modo de concentración',
   'ابحث عن خط…':'Buscar una fuente…','ابحث عن خط...':'Buscar una fuente...','اختر خطًا':'Elegir fuente',
   'لغة المفكرة':'Idioma del cuaderno','اللغة والمنطقة':'Idioma y región','لغة الواجهة':'Idioma de la interfaz',
   'البلد أو المنطقة':'País o región','اختر لغة الواجهة والبلد':'Elige el idioma de la interfaz y el país',
   'التغييرات تحفظ على هذا الجهاز فقط. لا تُترجم ملاحظاتك ولا تُرسل إلى أي خدمة.':'Los cambios se guardan solo en este dispositivo. Tus notas nunca se traducen ni se envían a ningún servicio.',
   'الترجمات المتاحة الآن: العربية والإنجليزية والفرنسية والإسبانية والبرتغالية.':'Idiomas disponibles: árabe, inglés, francés, español y portugués.',
   'ستضاف لغات أخرى لاحقًا.':'Se añadirán más idiomas próximamente.','حفظ الاختيار':'Guardar selección','إلغاء':'Cancelar',
   'إغلاق':'Cerrar','تحديث جديد متاح':'Hay una nueva actualización disponible',
   'أصبح إصدار أحدث من مفكرة أنوار جاهزاً. احفظ عملك ثم حدّث بأمان.':'Hay una nueva versión de Cuaderno Anouar. Guarda tu trabajo antes de actualizar.',
   'تحديث الآن':'Actualizar ahora','لاحقاً':'Más tarde','الكل':'Todo','قصائد':'Poemas','نصوص':'Textos','أفكار':'Ideas',
   'المثبّتة':'Fijadas','⭐ المثبّتة':'⭐ Fijadas','بلا عنوان':'Sin título','عمل':'Nota',
   'إغلاق النافذة أو الرجوع إلى قائمة الأعمال':'Cerrar la ventana o volver a la lista de notas',
   'اختر ألوان المفكرة':'Elegir colores del cuaderno','تخصيص ألوان المفكرة':'Personalizar colores',
   'لون واجهة المفكرة':'Color de la interfaz','لون الجدار (المساحة حول الورقة)':'Color del espacio de trabajo',
   'أزرق هادئ':'Azul suave','أخضر مريح':'Verde tranquilo','بنفسجي':'Morado','وردي ناعم':'Rosa suave',
   'عنبر دافئ':'Ámbar cálido','رمادي أنيق':'Gris elegante','شكل صفحة الكتابة':'Estilo de la página',
   'بيضاء':'Blanca','مخططة':'Rayada','الشعر العمودي':'Poesía clásica','مؤطرة':'Enmarcada',
   'كتابة حرة':'Escritura libre','سطور هادئة':'Líneas suaves','صدر وعجز بإطارين':'Dos hemistiquios en paneles separados',
   'إطار أدبي رقيق':'Marco literario sutil'
  },
  pt:{
   'مفكرة أنوار':'Caderno Anouar','عنوان الملاحظة':'Título da nota','ابحث…':'Pesquisar…',
   '+ عمل جديد':'+ Nova nota','عرض المزيد':'Mostrar mais','رجوع':'Voltar','أرشيف أنوار':'Arquivo Anouar',
   'تشغيل إذاعة القرآن':'Reproduzir rádio do Alcorão','تشغيل أو إيقاف إذاعة القرآن':'Reproduzir ou pausar rádio do Alcorão',
   'تبديل الوضع الليلي والنهاري':'Alternar tema claro/escuro','تغيير ألوان المفكرة':'Alterar cores do caderno',
   'ابدأ الكتابة هنا… استخدم زر «بيت» لكتابة الصدر والعجز':'Comece a escrever… Use «Verso» para escrever os dois hemistíquios',
   'اختر عملًا أو أنشئ عملًا جديدًا':'Selecione uma nota ou crie uma nova','أدوات مفكرة أنوار':'Ferramentas do Caderno Anouar',
   'فتح مركز أدوات أنوار':'Abrir o Centro de Ferramentas Anouar','مركز أدوات أنوار':'Centro de Ferramentas Anouar','مركز الأدوات':'Ferramentas',
   'إدراج':'Inserir','تنسيق':'Formatar','فقرة':'Parágrafo','أدواتي':'Minhas ferramentas','بيت':'Verso',
   'إدراج محتوى في النص':'Inserir conteúdo no texto','إدراج عناصر داخل الكتابة':'Inserir elementos no texto',
   'إدراج داخل النص':'Inserir no texto','إدراج بيت شعري من شطرين':'Inserir um verso de dois hemistíquios',
   'إدراج بيت شعري':'Inserir um verso','إدراج بيت':'Inserir verso','قائمة نقطية':'Lista com marcadores',
   'قائمة مرقمة':'Lista numerada','الخط وشكل الصفحة':'Fonte e layout da página','الخط والتنسيق':'Fonte e formatação',
   'نوع الخط':'Fonte','نوع الخط ▾':'Fonte ▾','حجم الخط':'Tamanho da fonte','شكل الورقة':'Estilo da página',
   'شكل الورقة ▾':'Estilo da página ▾','لون الخط':'Cor do texto','تمييز النص':'Realçar texto',
   'محاذاة الفقرة':'Alinhamento do parágrafo','محاذاة الفقرات والقوائم':'Alinhar parágrafos e listas',
   'يمين':'Direita','توسيط':'Centralizar','يسار':'Esquerda','ضبط':'Justificar','الخروج من وضع التركيز':'Sair do modo de foco',
   'ابحث عن خط…':'Procurar uma fonte…','ابحث عن خط...':'Procurar uma fonte...','اختر خطًا':'Escolher fonte',
   'لغة المفكرة':'Idioma do caderno','اللغة والمنطقة':'Idioma e região','لغة الواجهة':'Idioma da interface',
   'البلد أو المنطقة':'País ou região','اختر لغة الواجهة والبلد':'Escolha o idioma da interface e o país',
   'التغييرات تحفظ على هذا الجهاز فقط. لا تُترجم ملاحظاتك ولا تُرسل إلى أي خدمة.':'As alterações ficam apenas neste dispositivo. Suas notas nunca são traduzidas nem enviadas a qualquer serviço.',
   'الترجمات المتاحة الآن: العربية والإنجليزية والفرنسية والإسبانية والبرتغالية.':'Idiomas disponíveis: árabe, inglês, francês, espanhol e português.',
   'ستضاف لغات أخرى لاحقًا.':'Mais idiomas serão adicionados em breve.','حفظ الاختيار':'Guardar seleção','إلغاء':'Cancelar',
   'إغلاق':'Fechar','تحديث جديد متاح':'Há uma nova atualização disponível',
   'أصبح إصدار أحدث من مفكرة أنوار جاهزاً. احفظ عملك ثم حدّث بأمان.':'Uma nova versão do Caderno Anouar está pronta. Salve seu trabalho antes de atualizar.',
   'تحديث الآن':'Atualizar agora','لاحقاً':'Mais tarde','الكل':'Todos','قصائد':'Poemas','نصوص':'Textos','أفكار':'Ideias',
   'المثبّتة':'Fixadas','⭐ المثبّتة':'⭐ Fixadas','بلا عنوان':'Sem título','عمل':'Nota',
   'إغلاق النافذة أو الرجوع إلى قائمة الأعمال':'Fechar a janela ou voltar à lista de notas',
   'اختر ألوان المفكرة':'Escolher cores do caderno','تخصيص ألوان المفكرة':'Personalizar cores',
   'لون واجهة المفكرة':'Cor da interface','لون الجدار (المساحة حول الورقة)':'Cor do espaço de trabalho',
   'أزرق هادئ':'Azul suave','أخضر مريح':'Verde tranquilo','بنفسجي':'Roxo','وردي ناعم':'Rosa suave',
   'عنبر دافئ':'Âmbar quente','رمادي أنيق':'Cinza elegante','شكل صفحة الكتابة':'Estilo da página de escrita',
   'بيضاء':'Branca','مخططة':'Pautada','الشعر العمودي':'Poesia clássica','مؤطرة':'Emoldurada',
   'كتابة حرة':'Escrita livre','سطور هادئة':'Linhas suaves','صدر وعجز بإطارين':'Dois hemistíquios em painéis separados',
   'إطار أدبي رقيق':'Moldura literária discreta'
  }
 };
 const textOriginals=new WeakMap();
 const attrOriginals=new WeakMap();
 const SKIP='script,style,noscript,template,input,textarea,select,option,svg,[contenteditable="true"],[contenteditable="plaintext-only"],[data-user-content],#pg,#cards,#archiveItems,#toast,.adhkar-list';
 let current={language:'ar',country:'MA'};
 function readSaved(){
  try{
   const value=JSON.parse(root.localStorage.getItem(STORAGE_KEY)||'null');
   if(value&&LANGUAGES.some(item=>item.code===value.language&&item.available)&&COUNTRY_CODES.includes(value.country)){
    return {language:value.language,country:value.country};
   }
  }catch(error){}
  return {language:'ar',country:'MA'};
 }
 function direction(language){const item=LANGUAGES.find(value=>value.code===language);return item?item.dir:'ltr'}
 function localeTag(){return current.language+'-'+current.country}
 function dictionary(){return DICTIONARIES[current.language]||{}}
 function preserveEdges(original,translated){
  const leading=(original.match(/^\s*/)||[''])[0],trailing=(original.match(/\s*$/)||[''])[0];
  return leading+translated+trailing;
 }
 function translateText(node){
  if(!node||node.nodeType!==3)return;
  const parent=node.parentElement;
  if(!parent||parent.closest(SKIP))return;
  let source=textOriginals.get(node);
  if(source===undefined){source=node.nodeValue;textOriginals.set(node,source);}
  const trimmed=source.trim();
  const translated=current.language==='ar'?source:dictionary()[trimmed]?preserveEdges(source,dictionary()[trimmed]):source;
  if(node.nodeValue!==translated)node.nodeValue=translated;
 }
 function translateAttributes(element){
  if(!element||element.nodeType!==1)return;
  let originals=attrOriginals.get(element);
  if(!originals){originals=new Map();attrOriginals.set(element,originals);}
  for(const attr of ['title','aria-label','placeholder','data-ph','aria-description']){
   if(!element.hasAttribute(attr))continue;
   let source=originals.get(attr);
   if(source===undefined){source=element.getAttribute(attr);originals.set(attr,source);}
   const translated=current.language==='ar'?source:(dictionary()[source]||source);
   if(element.getAttribute(attr)!==translated)element.setAttribute(attr,translated);
  }
 }
 function translateTree(node){
  if(!node)return;
  if(node.nodeType===3){translateText(node);return;}
  if(node.nodeType!==1&&node!==root.document.body)return;
  if(node.nodeType===1){
   translateAttributes(node);
   if(node.matches(SKIP))return;
  }
  const children=node.childNodes;
  for(let i=0;i<children.length;i++)translateTree(children[i]);
 }
 function setDialogLabels(){
  const languageSelect=root.document.getElementById('anwarLocaleLanguage');
  const countrySelect=root.document.getElementById('anwarLocaleCountry');
  if(languageSelect)languageSelect.value=current.language;
  if(countrySelect)countrySelect.value=current.country;
 }
 function buildCountries(){
  const select=root.document.getElementById('anwarLocaleCountry');
  if(!select||select.dataset.ready==='true')return;
  const displayNames=typeof Intl!=='undefined'&&Intl.DisplayNames?new Intl.DisplayNames([current.language],{type:'region'}):null;
  const fragment=root.document.createDocumentFragment();
  for(const code of COUNTRY_CODES){
   let name=code;
   try{name=displayNames?displayNames.of(code)||code:code}catch(error){}
   const option=root.document.createElement('option');
   option.value=code;
   option.textContent=name+' ('+code+')';
   fragment.appendChild(option);
  }
  select.replaceChildren(fragment);
  select.dataset.ready='true';
 }
 function refreshCountryNames(){
  const select=root.document.getElementById('anwarLocaleCountry');
  if(!select)return;
  const previous=current.country;
  select.dataset.ready='false';
  buildCountries();
  select.value=previous;
 }
 function apply(){
  const html=root.document.documentElement;
  html.lang=localeTag();
  html.dir=direction(current.language);
  html.dataset.uiLanguage=current.language;
  html.dataset.uiCountry=current.country;
  root.document.title=(dictionary()['مفكرة أنوار']||'مفكرة أنوار');
  translateTree(root.document.body);
  root.dispatchEvent(new root.CustomEvent('anwar-locale-change',{detail:{language:current.language,country:current.country,locale:localeTag(),direction:direction(current.language)}}));
  setDialogLabels();
 }
 function saveAndApply(language,country){
  if(!LANGUAGES.some(item=>item.code===language&&item.available)||!COUNTRY_CODES.includes(country))return false;
  current={language,country};
  try{root.localStorage.setItem(STORAGE_KEY,JSON.stringify(current))}catch(error){}
  apply();
  return true;
 }
 function init(){
  if(!root.document||!root.document.body)return;
  current=readSaved();
  const button=root.document.getElementById('localeBtn');
  const dialog=root.document.getElementById('localeDialog');
  const languageSelect=root.document.getElementById('anwarLocaleLanguage');
  const countrySelect=root.document.getElementById('anwarLocaleCountry');
  const applyButton=root.document.getElementById('anwarLocaleApply');
  const cancelButton=root.document.getElementById('anwarLocaleCancel');
  if(!button||!dialog||!languageSelect||!countrySelect||!applyButton||!cancelButton)return;
  languageSelect.addEventListener('change',()=>{
   const selected=LANGUAGES.find(item=>item.code===languageSelect.value&&item.available);
   if(selected){
    const currentCountry=countrySelect.value||current.country;
    const names=typeof Intl!=='undefined'&&Intl.DisplayNames?new Intl.DisplayNames([selected.code],{type:'region'}):null;
    Array.from(countrySelect.options).forEach(option=>{
     if(!option.value)return;
     let name=option.value;
     try{name=names?names.of(option.value)||option.value:option.value}catch(error){}
     option.textContent=name+' ('+option.value+')';
    });
    countrySelect.value=currentCountry;
   }
  });
  button.addEventListener('click',()=>{
   buildCountries();
   setDialogLabels();
   if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  });
  applyButton.addEventListener('click',()=>{
   if(saveAndApply(languageSelect.value,countrySelect.value)){
    if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');
   }
  });
  cancelButton.addEventListener('click',()=>{
   if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');
  });
  dialog.addEventListener('click',event=>{if(event.target===dialog&&typeof dialog.close==='function')dialog.close()});
  apply();
  const observer=new root.MutationObserver(records=>{
   for(const record of records){
    for(const node of record.addedNodes)translateTree(node);
   }
  });
  observer.observe(root.document.body,{childList:true,subtree:true});
 }
 const api=Object.freeze({
  version:'1.0.0',
  getLocale:()=>({language:current.language,country:current.country,locale:localeTag(),direction:direction(current.language)}),
  setLocale:saveAndApply,
  languages:()=>LANGUAGES.filter(item=>item.available).map(item=>({...item})),
  countries:()=>COUNTRY_CODES.slice()
 });
 root.AnwarI18n=api;
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(globalThis);

/* Anwar Notebook i18n: local-only language and country preferences. */
(function(root){
 'use strict';
 const rtlLanguages=new Set(['ar','fa','ur','he']);
 const catalog={
  ar:{dialogTitle:'لغة المفكرة والمنطقة',languageLabel:'لغة الواجهة',countryLabel:'الدولة أو المنطقة',countryHint:'اختيار الدولة يضبط المنطقة والتنسيق فقط؛ اللغة مستقلة عنها.',apply:'تطبيق',close:'إغلاق',titlePlaceholder:'عنوان الملاحظة',searchPlaceholder:'ابحث…',newWork:'+ عمل جديد',listMore:'عرض المزيد',archiveTitle:'أرشيف أنوار',archiveDesc:'أعمالك المحفوظة في مكان واحد',archiveSearch:'ابحث في العناوين والنصوص…',all:'الكل',poems:'القصائد',texts:'النصوص',ideas:'الأفكار',pinned:'المثبتة',archiveMore:'عرض المزيد',editorPlaceholder:'ابدأ الكتابة هنا… استخدم زر «بيت» لكتابة الصدر والعجز',emptyState:'اختر عملًا أو أنشئ عملًا جديدًا',insert:'إدراج',format:'تنسيق',paragraph:'فقرة',tools:'أدواتي',file:'الملف',print:'طباعة',pdf:'تنزيل PDF',word:'تنزيل Word'},
  en:{dialogTitle:'Notebook language and region',languageLabel:'Interface language',countryLabel:'Country or region',countryHint:'The country sets regional formatting only; language is selected separately.',apply:'Apply',close:'Close',titlePlaceholder:'Note title',searchPlaceholder:'Search…',newWork:'+ New note',listMore:'Show more',archiveTitle:'Anouar Archive',archiveDesc:'Your saved work in one place',archiveSearch:'Search titles and text…',all:'All',poems:'Poems',texts:'Texts',ideas:'Ideas',pinned:'Pinned',archiveMore:'Show more',editorPlaceholder:'Start writing here… use “Verse” to create two hemistichs',emptyState:'Choose a note or create a new one',insert:'Insert',format:'Format',paragraph:'Paragraph',tools:'My tools',file:'File',print:'Print',pdf:'Export PDF',word:'Export Word'},
  fr:{dialogTitle:'Langue et région du carnet',languageLabel:'Langue de l’interface',countryLabel:'Pays ou région',countryHint:'Le pays règle les formats régionaux ; la langue se choisit séparément.',apply:'Appliquer',close:'Fermer',titlePlaceholder:'Titre de la note',searchPlaceholder:'Rechercher…',newWork:'+ Nouvelle note',listMore:'Afficher plus',archiveTitle:'Archives Anouar',archiveDesc:'Vos travaux enregistrés au même endroit',archiveSearch:'Rechercher dans les titres et les textes…',all:'Tout',poems:'Poèmes',texts:'Textes',ideas:'Idées',pinned:'Épinglés',archiveMore:'Afficher plus',editorPlaceholder:'Commencez à écrire ici…',emptyState:'Choisissez une note ou créez-en une nouvelle',insert:'Insérer',format:'Format',paragraph:'Paragraphe',tools:'Mes outils',file:'Fichier',print:'Imprimer',pdf:'Exporter en PDF',word:'Exporter en Word'},
  es:{dialogTitle:'Idioma y región del cuaderno',languageLabel:'Idioma de la interfaz',countryLabel:'País o región',countryHint:'El país solo establece formatos regionales; el idioma se elige por separado.',apply:'Aplicar',close:'Cerrar',titlePlaceholder:'Título de la nota',searchPlaceholder:'Buscar…',newWork:'+ Nueva nota',listMore:'Mostrar más',archiveTitle:'Archivo Anouar',archiveDesc:'Tus trabajos guardados en un solo lugar',archiveSearch:'Buscar en títulos y textos…',all:'Todo',poems:'Poemas',texts:'Textos',ideas:'Ideas',pinned:'Fijados',archiveMore:'Mostrar más',editorPlaceholder:'Empieza a escribir aquí…',emptyState:'Elige una nota o crea una nueva',insert:'Insertar',format:'Formato',paragraph:'Párrafo',tools:'Mis herramientas',file:'Archivo',print:'Imprimir',pdf:'Exportar PDF',word:'Exportar Word'},
  pt:{dialogTitle:'Idioma e região do caderno',languageLabel:'Idioma da interface',countryLabel:'País ou região',countryHint:'O país define apenas os formatos regionais; o idioma é escolhido separadamente.',apply:'Aplicar',close:'Fechar',titlePlaceholder:'Título da nota',searchPlaceholder:'Pesquisar…',newWork:'+ Nova nota',listMore:'Mostrar mais',archiveTitle:'Arquivo Anouar',archiveDesc:'Seus trabalhos salvos em um só lugar',archiveSearch:'Pesquisar títulos e textos…',all:'Tudo',poems:'Poemas',texts:'Textos',ideas:'Ideias',pinned:'Fixados',archiveMore:'Mostrar mais',editorPlaceholder:'Comece a escrever aqui…',emptyState:'Escolha uma nota ou crie uma nova',insert:'Inserir',format:'Formato',paragraph:'Parágrafo',tools:'Minhas ferramentas',file:'Arquivo',print:'Imprimir',pdf:'Exportar PDF',word:'Exportar Word'},
  de:{dialogTitle:'Notizbuchsprache und Region',languageLabel:'Oberflächensprache',countryLabel:'Land oder Region',countryHint:'Das Land legt nur regionale Formate fest; die Sprache wird separat gewählt.',apply:'Anwenden',close:'Schließen',titlePlaceholder:'Notiztitel',searchPlaceholder:'Suchen…',newWork:'+ Neue Notiz',listMore:'Mehr anzeigen',archiveTitle:'Anouar-Archiv',archiveDesc:'Alle gespeicherten Arbeiten an einem Ort',archiveSearch:'Titel und Texte durchsuchen…',all:'Alle',poems:'Gedichte',texts:'Texte',ideas:'Ideen',pinned:'Angeheftet',archiveMore:'Mehr anzeigen',editorPlaceholder:'Hier schreiben…',emptyState:'Notiz auswählen oder neue erstellen',insert:'Einfügen',format:'Format',paragraph:'Absatz',tools:'Meine Werkzeuge',file:'Datei',print:'Drucken',pdf:'PDF exportieren',word:'Word exportieren'},
  tr:{dialogTitle:'Defter dili ve bölgesi',languageLabel:'Arayüz dili',countryLabel:'Ülke veya bölge',countryHint:'Ülke yalnızca bölgesel biçimleri belirler; dil ayrı seçilir.',apply:'Uygula',close:'Kapat',titlePlaceholder:'Not başlığı',searchPlaceholder:'Ara…',newWork:'+ Yeni not',listMore:'Daha fazla göster',archiveTitle:'Anouar Arşivi',archiveDesc:'Kaydedilen çalışmalarınız tek yerde',archiveSearch:'Başlıklarda ve metinlerde ara…',all:'Tümü',poems:'Şiirler',texts:'Metinler',ideas:'Fikirler',pinned:'Sabitlenenler',archiveMore:'Daha fazla göster',editorPlaceholder:'Buraya yazmaya başlayın…',emptyState:'Bir not seçin veya yeni bir not oluşturun',insert:'Ekle',format:'Biçim',paragraph:'Paragraf',tools:'Araçlarım',file:'Dosya',print:'Yazdır',pdf:'PDF dışa aktar',word:'Word dışa aktar'},
  ur:{dialogTitle:'نوٹ بک کی زبان اور علاقہ',languageLabel:'انٹرفیس کی زبان',countryLabel:'ملک یا خطہ',countryHint:'ملک صرف علاقائی فارمیٹ طے کرتا ہے؛ زبان الگ منتخب کریں۔',apply:'لاگو کریں',close:'بند کریں',titlePlaceholder:'نوٹ کا عنوان',searchPlaceholder:'تلاش کریں…',newWork:'+ نیا نوٹ',listMore:'مزید دکھائیں',archiveTitle:'انوار محفوظات',archiveDesc:'آپ کے محفوظ کام ایک جگہ',archiveSearch:'عنوانات اور متن میں تلاش کریں…',all:'سب',poems:'اشعار',texts:'متون',ideas:'خیالات',pinned:'نمایاں',archiveMore:'مزید دکھائیں',editorPlaceholder:'یہاں لکھنا شروع کریں…',emptyState:'نوٹ منتخب کریں یا نیا نوٹ بنائیں',insert:'شامل کریں',format:'ترتیب',paragraph:'پیراگراف',tools:'میرے اوزار',file:'فائل',print:'پرنٹ',pdf:'PDF برآمد کریں',word:'Word برآمد کریں'},
  fa:{dialogTitle:'زبان و منطقه دفترچه',languageLabel:'زبان رابط کاربری',countryLabel:'کشور یا منطقه',countryHint:'کشور فقط قالب‌های منطقه‌ای را تنظیم می‌کند؛ زبان جداگانه انتخاب می‌شود.',apply:'اعمال',close:'بستن',titlePlaceholder:'عنوان یادداشت',searchPlaceholder:'جستجو…',newWork:'+ یادداشت جدید',listMore:'نمایش بیشتر',archiveTitle:'بایگانی انوار',archiveDesc:'همه نوشته‌های ذخیره‌شده در یک مکان',archiveSearch:'جستجو در عنوان‌ها و متن‌ها…',all:'همه',poems:'شعرها',texts:'متن‌ها',ideas:'ایده‌ها',pinned:'سنجاق‌شده',archiveMore:'نمایش بیشتر',editorPlaceholder:'نوشتن را از اینجا آغاز کنید…',emptyState:'یادداشتی انتخاب کنید یا یادداشت تازه‌ای بسازید',insert:'درج',format:'قالب‌بندی',paragraph:'پاراگراف',tools:'ابزارهای من',file:'پرونده',print:'چاپ',pdf:'خروجی PDF',word:'خروجی Word'},
  zh:{dialogTitle:'笔记本语言和地区',languageLabel:'界面语言',countryLabel:'国家或地区',countryHint:'国家仅设置地区格式；语言需单独选择。',apply:'应用',close:'关闭',titlePlaceholder:'笔记标题',searchPlaceholder:'搜索…',newWork:'+ 新建笔记',listMore:'显示更多',archiveTitle:'Anouar 归档',archiveDesc:'将保存的作品集中在一处',archiveSearch:'搜索标题和正文…',all:'全部',poems:'诗歌',texts:'文本',ideas:'想法',pinned:'已固定',archiveMore:'显示更多',editorPlaceholder:'从这里开始写作…',emptyState:'选择一条笔记或创建新笔记',insert:'插入',format:'格式',paragraph:'段落',tools:'我的工具',file:'文件',print:'打印',pdf:'导出 PDF',word:'导出 Word'},
  ja:{dialogTitle:'ノートの言語と地域',languageLabel:'表示言語',countryLabel:'国または地域',countryHint:'国は地域形式のみを設定します。言語は別に選択します。',apply:'適用',close:'閉じる',titlePlaceholder:'ノートのタイトル',searchPlaceholder:'検索…',newWork:'+ 新しいノート',listMore:'もっと見る',archiveTitle:'Anouar アーカイブ',archiveDesc:'保存した作品を一か所にまとめます',archiveSearch:'タイトルと本文を検索…',all:'すべて',poems:'詩',texts:'文章',ideas:'アイデア',pinned:'固定済み',archiveMore:'もっと見る',editorPlaceholder:'ここから書き始めます…',emptyState:'ノートを選択するか新規作成してください',insert:'挿入',format:'書式',paragraph:'段落',tools:'マイツール',file:'ファイル',print:'印刷',pdf:'PDF 書き出し',word:'Word 書き出し'},
  hi:{dialogTitle:'नोटबुक की भाषा और क्षेत्र',languageLabel:'इंटरफ़ेस भाषा',countryLabel:'देश या क्षेत्र',countryHint:'देश केवल क्षेत्रीय प्रारूप तय करता है; भाषा अलग से चुनें।',apply:'लागू करें',close:'बंद करें',titlePlaceholder:'नोट का शीर्षक',searchPlaceholder:'खोजें…',newWork:'+ नया नोट',listMore:'और दिखाएँ',archiveTitle:'अनवर संग्रह',archiveDesc:'आपके सहेजे गए काम एक जगह',archiveSearch:'शीर्षक और पाठ खोजें…',all:'सभी',poems:'कविताएँ',texts:'पाठ',ideas:'विचार',pinned:'पिन किए गए',archiveMore:'और दिखाएँ',editorPlaceholder:'यहाँ लिखना शुरू करें…',emptyState:'नोट चुनें या नया नोट बनाएँ',insert:'डालें',format:'प्रारूप',paragraph:'अनुच्छेद',tools:'मेरे उपकरण',file:'फ़ाइल',print:'प्रिंट',pdf:'PDF निर्यात',word:'Word निर्यात'},
  ru:{dialogTitle:'Язык блокнота и регион',languageLabel:'Язык интерфейса',countryLabel:'Страна или регион',countryHint:'Страна задаёт только региональные форматы; язык выбирается отдельно.',apply:'Применить',close:'Закрыть',titlePlaceholder:'Название заметки',searchPlaceholder:'Поиск…',newWork:'+ Новая заметка',listMore:'Показать ещё',archiveTitle:'Архив Anouar',archiveDesc:'Все сохранённые работы в одном месте',archiveSearch:'Поиск по заголовкам и текстам…',all:'Все',poems:'Стихи',texts:'Тексты',ideas:'Идеи',pinned:'Закреплённые',archiveMore:'Показать ещё',editorPlaceholder:'Начните писать здесь…',emptyState:'Выберите заметку или создайте новую',insert:'Вставка',format:'Формат',paragraph:'Абзац',tools:'Мои инструменты',file:'Файл',print:'Печать',pdf:'Экспорт PDF',word:'Экспорт Word'},
  id:{dialogTitle:'Bahasa dan wilayah buku catatan',languageLabel:'Bahasa antarmuka',countryLabel:'Negara atau wilayah',countryHint:'Negara hanya mengatur format wilayah; bahasa dipilih secara terpisah.',apply:'Terapkan',close:'Tutup',titlePlaceholder:'Judul catatan',searchPlaceholder:'Cari…',newWork:'+ Catatan baru',listMore:'Tampilkan lainnya',archiveTitle:'Arsip Anouar',archiveDesc:'Semua karya tersimpan di satu tempat',archiveSearch:'Cari judul dan teks…',all:'Semua',poems:'Puisi',texts:'Teks',ideas:'Ide',pinned:'Disematkan',archiveMore:'Tampilkan lainnya',editorPlaceholder:'Mulai menulis di sini…',emptyState:'Pilih catatan atau buat yang baru',insert:'Sisipkan',format:'Format',paragraph:'Paragraf',tools:'Alat saya',file:'Berkas',print:'Cetak',pdf:'Ekspor PDF',word:'Ekspor Word'},
  it:{dialogTitle:'Lingua e area geografica del taccuino',languageLabel:'Lingua dell’interfaccia',countryLabel:'Paese o area geografica',countryHint:'Il paese imposta solo i formati regionali; la lingua si sceglie separatamente.',apply:'Applica',close:'Chiudi',titlePlaceholder:'Titolo della nota',searchPlaceholder:'Cerca…',newWork:'+ Nuova nota',listMore:'Mostra altro',archiveTitle:'Archivio Anouar',archiveDesc:'Tutti i lavori salvati in un unico posto',archiveSearch:'Cerca nei titoli e nei testi…',all:'Tutti',poems:'Poesie',texts:'Testi',ideas:'Idee',pinned:'Fissati',archiveMore:'Mostra altro',editorPlaceholder:'Inizia a scrivere qui…',emptyState:'Scegli una nota o creane una nuova',insert:'Inserisci',format:'Formato',paragraph:'Paragrafo',tools:'I miei strumenti',file:'File',print:'Stampa',pdf:'Esporta PDF',word:'Esporta Word'},
  ko:{dialogTitle:'노트 언어 및 지역',languageLabel:'인터페이스 언어',countryLabel:'국가 또는 지역',countryHint:'국가는 지역 형식만 설정하며 언어는 별도로 선택합니다.',apply:'적용',close:'닫기',titlePlaceholder:'노트 제목',searchPlaceholder:'검색…',newWork:'+ 새 노트',listMore:'더 보기',archiveTitle:'Anouar 보관함',archiveDesc:'저장한 작업을 한곳에서 관리합니다',archiveSearch:'제목 및 본문 검색…',all:'전체',poems:'시',texts:'텍스트',ideas:'아이디어',pinned:'고정됨',archiveMore:'더 보기',editorPlaceholder:'여기에서 쓰기를 시작하세요…',emptyState:'노트를 선택하거나 새 노트를 만드세요',insert:'삽입',format:'서식',paragraph:'문단',tools:'내 도구',file:'파일',print:'인쇄',pdf:'PDF 내보내기',word:'Word 내보내기'}
 };
 const languageNames={ar:'العربية',en:'English',fr:'Français',es:'Español',pt:'Português',de:'Deutsch',tr:'Türkçe',ur:'اردو',fa:'فارسی',zh:'中文',ja:'日本語',hi:'हिन्दी',ru:'Русский',id:'Bahasa Indonesia',it:'Italiano',ko:'한국어'};
 const supportedLanguages=Object.keys(catalog);
 let locale='ar',region='MA',countryRows=[{code:'MA',name:'Morocco'},{code:'US',name:'United States'},{code:'GB',name:'United Kingdom'},{code:'FR',name:'France'},{code:'ES',name:'Spain'},{code:'DE',name:'Germany'},{code:'JP',name:'Japan'},{code:'CN',name:'China'}];
 const storageKey='anwar.notebook.locale.v1';
 const doc=root.document;
 function safeGet(){try{return JSON.parse(root.localStorage.getItem(storageKey)||'null')||{};}catch(_){return{};}}
 function safeSet(value){try{root.localStorage.setItem(storageKey,JSON.stringify(value));}catch(_){}}
 function direction(language){return rtlLanguages.has(language)?'rtl':'ltr';}
 function t(key){return (catalog[locale]||catalog.ar)[key]||catalog.ar[key]||key;}
 function setAttr(selector,name,value){const node=doc.querySelector(selector);if(node)node.setAttribute(name,value);}
 function setText(selector,value){const node=doc.querySelector(selector);if(node)node.textContent=value;}
 function applyTranslations(){
  const d=catalog[locale]||catalog.ar;
  doc.documentElement.lang=region?locale+'-'+region:locale;
  doc.documentElement.dir=direction(locale);
  doc.documentElement.dataset.locale=locale;
  ['#t','#q','#pg'].forEach(selector=>{const n=doc.querySelector(selector);if(n)n.setAttribute('dir','auto');});
  setAttr('#t','placeholder',d.titlePlaceholder);
  setAttr('#q','placeholder',d.searchPlaceholder);
  setAttr('#pg','data-ph',d.editorPlaceholder);
  setText('#new',d.newWork);
  setText('#listMore',d.listMore);
  setText('#archiveTitle',d.archiveTitle);
  setText('.archive-heading p',d.archiveDesc);
  setAttr('#archiveSearch','placeholder',d.archiveSearch);
  setAttr('#archiveDialog','aria-label',d.archiveTitle);
  setAttr('#closeArchive','aria-label',d.close);
  setAttr('#closeArchive','title',d.close);
  setText('#archiveMore',d.archiveMore);
  const filters=doc.querySelectorAll('[data-archive-filter]');
  filters.forEach(button=>{const value=button.getAttribute('data-archive-filter');const key={all:'all',poem:'poems',text:'texts',idea:'ideas',pin:'pinned'}[value];if(key)button.textContent=d[key];});
  setText('#em',d.emptyState);
  const printButton=doc.querySelector('#prn'),pdfButton=doc.querySelector('#pdf'),wordButton=doc.querySelector('#word');
  if(printButton){printButton.textContent='🖨️ '+d.print;printButton.title=d.print;printButton.setAttribute('aria-label',d.print);}
  if(pdfButton){pdfButton.textContent='📄 '+d.pdf;pdfButton.title=d.pdf;pdfButton.setAttribute('aria-label',d.pdf);}
  if(wordButton){wordButton.textContent='W '+d.word;wordButton.title=d.word;wordButton.setAttribute('aria-label',d.word);}
  setAttr('#rib','aria-label',locale==='ar'?'أدوات مفكرة أنوار':'Notebook writing tools');
  const smalls=doc.querySelectorAll('#rib .rib-trigger small');
  ['insert','format','paragraph','tools','file'].forEach((key,index)=>{if(smalls[index])smalls[index].textContent=d[key];});
  setAttr('#archiveBtn','aria-label',d.archiveTitle);
  setAttr('#archiveBtn','title',d.archiveTitle);
  const languageButton=doc.getElementById('anwarLanguageButton');
  if(languageButton){languageButton.title=d.languageLabel;languageButton.setAttribute('aria-label',d.languageLabel);}
 }
 function regionName(code,language){
  try{return new Intl.DisplayNames([language],{type:'region'}).of(code)||code;}catch(_){return countryRows.find(row=>row.code===code)?.name||code;}
 }
 function buildCountryOptions(select,language,selected){
  if(!select)return;
  const current=selected||region||'MA';
  select.replaceChildren();
  for(const row of countryRows){
   const option=doc.createElement('option');option.value=row.code;option.textContent=regionName(row.code,language);select.appendChild(option);
  }
  select.value=current;
 }
 function buildDialog(){
  if(!doc||!doc.body||doc.getElementById('anwarLanguageDialog'))return;
  const button=doc.createElement('button');
  button.type='button';button.id='anwarLanguageButton';button.className='language-toolbar-button';
  button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls','anwarLanguageDialog');
  button.title='لغة الواجهة';button.setAttribute('aria-label','لغة الواجهة');
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const circle=doc.createElementNS('http://www.w3.org/2000/svg','circle');circle.setAttribute('cx','12');circle.setAttribute('cy','12');circle.setAttribute('r','9');
  const path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18M4.9 6.5h14.2M4.9 17.5h14.2');
  svg.append(circle,path);button.appendChild(svg);
  const theme=doc.getElementById('th');if(theme&&theme.parentNode)theme.parentNode.insertBefore(button,theme.nextSibling);
  const dialog=doc.createElement('dialog');dialog.id='anwarLanguageDialog';dialog.className='anwar-language-dialog';dialog.setAttribute('aria-labelledby','anwarLanguageTitle');
  const title=doc.createElement('h2');title.id='anwarLanguageTitle';
  const languageLabel=doc.createElement('label');languageLabel.htmlFor='anwarLanguageSelect';
  const languageSelect=doc.createElement('select');languageSelect.id='anwarLanguageSelect';
  for(const code of supportedLanguages){const option=doc.createElement('option');option.value=code;option.textContent=languageNames[code];languageSelect.appendChild(option);}
  const countryLabel=doc.createElement('label');countryLabel.htmlFor='anwarCountrySelect';
  const countrySelect=doc.createElement('select');countrySelect.id='anwarCountrySelect';
  const hint=doc.createElement('p');hint.className='anwar-language-hint';
  const actions=doc.createElement('div');actions.className='anwar-language-actions';
  const apply=doc.createElement('button');apply.type='button';apply.className='anwar-language-apply';
  const close=doc.createElement('button');close.type='button';close.className='anwar-language-close';
  actions.append(apply,close);dialog.append(title,languageLabel,languageSelect,countryLabel,countrySelect,hint,actions);doc.body.appendChild(dialog);
  const closeDialog=()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');};
  const refreshDialog=()=>{const d=catalog[languageSelect.value]||catalog.ar;title.textContent=d.dialogTitle;languageLabel.textContent=d.languageLabel;countryLabel.textContent=d.countryLabel;hint.textContent=d.countryHint;apply.textContent=d.apply;close.textContent=d.close;buildCountryOptions(countrySelect,languageSelect.value,countrySelect.value||region);};
  languageSelect.value=locale;buildCountryOptions(countrySelect,locale,region);refreshDialog();
  languageSelect.addEventListener('change',refreshDialog);
  button.addEventListener('click',()=>{languageSelect.value=locale;buildCountryOptions(countrySelect,locale,region);refreshDialog();if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');});
  close.addEventListener('click',closeDialog);
  dialog.addEventListener('click',event=>{if(event.target===dialog)closeDialog();});
  apply.addEventListener('click',()=>{locale=languageSelect.value;region=countrySelect.value||'MA';safeSet({language:locale,region});applyTranslations();closeDialog();});
 }
 async function loadCountries(){
  try{
   const response=await root.fetch('./ANWAR-SHIELD-ISO3166-1.tsv',{cache:'force-cache'});
   if(!response.ok)throw new Error('country data unavailable');
   const lines=(await response.text()).trim().split(/\r?\n/);
   countryRows=lines.slice(1).map(line=>{const fields=line.split('\t');return{code:fields[0],name:fields[3]};}).filter(row=>/^[A-Z]{2}$/.test(row.code));
  }catch(_){countryRows=[{code:'MA',name:'Morocco'},{code:'US',name:'United States'},{code:'GB',name:'United Kingdom'},{code:'FR',name:'France'},{code:'ES',name:'Spain'},{code:'DE',name:'Germany'},{code:'JP',name:'Japan'},{code:'CN',name:'China'}];}
  const countrySelect=doc&&doc.getElementById('anwarCountrySelect');
  if(countrySelect)buildCountryOptions(countrySelect,locale,region);
 }
 function init(){
  if(!doc||!doc.body)return;
  const saved=safeGet();
  const browserLocale=String(root.navigator&&root.navigator.language||'ar').split('-');
  locale=supportedLanguages.includes(saved.language)?saved.language:(supportedLanguages.includes(browserLocale[0])?browserLocale[0]:'ar');
  region=/^[A-Z]{2}$/.test(saved.region||'')?saved.region:(/^[A-Za-z]{2}$/.test(browserLocale[1]||'')?browserLocale[1].toUpperCase():'MA');
  buildDialog();applyTranslations();loadCountries();
 }
 const api=Object.freeze({supportedLanguages:Object.freeze([...supportedLanguages]),languageNames:Object.freeze({...languageNames}),getLocale:()=>({language:locale,region,dir:direction(locale)}),translations:catalog});
 root.AnwarI18n=api;
 if(doc){if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});else init();}
})(globalThis);

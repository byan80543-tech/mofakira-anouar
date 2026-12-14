import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";

export const PROSODY_GAME_MODES = Object.freeze([
  Object.freeze({id:"meter-identify",title:"تحدي البحور",subtitle:"استخرج البحر من التقطيع ثم ركّب تفعيلاته",kind:"meter-identify",questionIds:Object.freeze([])}),
  Object.freeze({id:"meter-changes",title:"تغييرات البحور",subtitle:"أكمل الرمز الجائز في البحر وتفعيلته وموضعه",kind:"meter-changes",questionIds:Object.freeze([])}),
  Object.freeze({id:"foundation",title:"نبض الحرف",subtitle:"ميّز الحركة والسكون في مقاطع قصيرة",kind:"choice",questionIds:Object.freeze([1,2,3,4,5])}),
  Object.freeze({id:"prosody-clock",title:"الساعة العروضية",subtitle:"تتبّع المتحرك والساكن على قرص هادئ كل ثانيتين",kind:"clock",questionIds:Object.freeze([])}),
  Object.freeze({id:"structures",title:"الأوتاد والفواصل والزحافات",subtitle:"جولة سريعة من ستة أسئلة مع وقت محدد لكل إجابة",kind:"timed-choice",questionIds:Object.freeze(Array.from({length:65},(_,i)=>i+1))}),
  Object.freeze({id:"structure-classify",title:"تصنيف البنية",subtitle:"صنّف السبب والوتد والفاصلة من شكلها الصوتي",kind:"classify",questionIds:Object.freeze([])}),
  Object.freeze({id:"feet",title:"مطابقة التفعيلات",subtitle:"صل الاسم بالتتابع الصحيح للحركات والسكنات",kind:"match",questionIds:Object.freeze([])}),
  Object.freeze({id:"comprehensive",title:"المسار الشامل",subtitle:"تدرّج في أسئلة العلم من الرمز إلى التفعيلة",kind:"choice",questionIds:Object.freeze(Array.from({length:20},(_,i)=>i+1))}),
  Object.freeze({id:"true-false",title:"ميزان الأحكام",subtitle:"احكم على عبارة عروضية ثم راجع تعليلها",kind:"true-false",questionIds:Object.freeze(Array.from({length:10},(_,i)=>i+1))}),
  Object.freeze({id:"composition",title:"تركيب التفعيلات",subtitle:"ابنِ التفعيلة من وحداتها بالترتيب",kind:"composition",questionIds:Object.freeze([])}),
  Object.freeze({id:"verse-grid",title:"شبكة الشواهد",subtitle:"أعد بناء الوزن رمزًا بعد رمز في بيت شعري",kind:"verse-grid",questionIds:Object.freeze([])}),
  Object.freeze({id:"jigsaw",title:"أحجية البحور",subtitle:"رتّب تفعيلات الصدر والعجز وأصلح القطع المبعثرة",kind:"jigsaw",questionIds:Object.freeze([])}),
  Object.freeze({id:"matrix",title:"مصفوفة التقطيع",subtitle:"ميّز الحركة والسكون، ثم ابنِ التفعيلات والبحور",kind:"matrix",questionIds:Object.freeze([])}),
  Object.freeze({id:"dictionary",title:"المعجم التطبيقي",subtitle:"تعرّف المصطلحات والتفعيلات والبحور ثم اختبر فهمك",kind:"glossary",questionIds:Object.freeze([])})
]);

export const PROSODY_GAME_TRUE_FALSE = Object.freeze([
  Object.freeze({id:1,stage:1,statement:"الحرف المفتوح حرف متحرك، ويرمز إليه بالشرطة المائلة (/).",correct:"true",rhythm:Object.freeze(["/"]),explanation:"الحرف المفتوح متحرك؛ فالفتحة حركة قصيرة، ويرمز إلى الحرف المتحرك بالشرطة المائلة."}),
  Object.freeze({id:2,stage:1,statement:"الحرف الساكن يرمز إليه بالشرطة المائلة (/).",correct:"false",rhythm:Object.freeze(["0"]),explanation:"يرمز إلى الساكن بالدائرة (0)، أما الشرطة المائلة (/) فللمتحرك."}),
  Object.freeze({id:3,stage:2,statement:"السبب الخفيف يتكون من متحرك يتلوه ساكن.",correct:"true",rhythm:Object.freeze(["/","0"]),explanation:"بنية السبب الخفيف متحرك ثم ساكن: (/ 0)."}),
  Object.freeze({id:4,stage:2,statement:"السبب الثقيل يتكون من متحرك ثم ساكن.",correct:"false",rhythm:Object.freeze(["/","/"]),explanation:"السبب الثقيل متحركان متتابعان: (/ /)، أما متحرك يتلوه ساكن فهو السبب الخفيف."}),
  Object.freeze({id:5,stage:2,statement:"الوتد المجموع متحركان يتلوهما ساكن.",correct:"true",rhythm:Object.freeze(["/","/","0"]),explanation:"الوتد المجموع يتألف من متحركين يعقبهما ساكن: (/ / 0)."}),
  Object.freeze({id:6,stage:2,statement:"الوتد المفروق متحرك ثم ساكن ثم متحرك.",correct:"true",rhythm:Object.freeze(["/","0","/"]),explanation:"ترتيبه: متحرك، فساكن، فمتحرك: (/ 0 /)."}),
  Object.freeze({id:7,stage:3,statement:"الفاصلة الصغرى ثلاثة متحركات يليها ساكن.",correct:"true",rhythm:Object.freeze(["/","/","/","0"]),explanation:"الفاصلة الصغرى أربعة أحرف: ثلاثة متحركة يعقبها ساكن."}),
  Object.freeze({id:8,stage:3,statement:"الفاصلة الكبرى ثلاثة متحركات يليها ساكن.",correct:"false",rhythm:Object.freeze(["/","/","/","/","0"]),explanation:"الفاصلة الكبرى خمسة أحرف: أربعة متحركة يعقبها ساكن، لا ثلاثة."}),
  Object.freeze({id:9,stage:4,statement:"فعولن تتكون من وتد مجموع يتبعه سبب خفيف.",correct:"true",rhythm:Object.freeze(["/","/","0","/","0"]),explanation:"تتألف فعولن من الوتد المجموع (/ / 0) ثم السبب الخفيف (/ 0)."}),
  Object.freeze({id:10,stage:4,statement:"مستفعلن تتكون من سبب ثقيل وسبب خفيف.",correct:"false",rhythm:Object.freeze(["/","0","/","0","/","/","0"]),explanation:"في هذا التحليل التعليمي تتكون مستفعلن من سببين خفيفين يتلوهما وتد مجموع."})
]);

export const PROSODY_GAME_SOURCES = Object.freeze([
  Object.freeze({id:"mizan-al-dhahab",title:"ميزان الذهب في صناعة شعر العرب",status:"دراسة جزئية",note:"استُخدمت المواضع المثبتة في سجل الدراسة فقط."}),
  Object.freeze({id:"ilm-al-arud-wa-alqafiya",title:"علم العروض والقافية — عبد العزيز عتيق",status:"دراسة جزئية",note:"تُربط المسائل بالشواهد والصفحات المسجلة."}),
  Object.freeze({id:"ahda-sabil",title:"أهدى سبيل إلى علمي الخليل",status:"دراسة جزئية",note:"بعض أبواب البحور والصور موثقة في سجل الدراسة."}),
  Object.freeze({id:"musiqat-al-shiir",title:"موسيقى الشعر بين الاتباع والابتداع — شعبان صلاح",status:"بانتظار الإدخال",note:"لم تُستخرج مواضعه بعد؛ لا تُنسب إليه قاعدة قبل توثيق النص والصفحة."}),
  Object.freeze({id:"fann-al-taqti-al-shiri",title:"فن التقطيع الشعري والقافية — صفاء خلوصي",status:"بانتظار الإدخال",note:"لم تُستخرج مواضعه بعد؛ لا تُنسب إليه قاعدة قبل توثيق النص والصفحة."}),
  Object.freeze({id:"al-kafi-fi-al-arud-wa-alqawafi",title:"الكافي في العروض والقوافي",status:"النص متاح — الدراسة لم تبدأ",note:"يلزم فحص النص ومقابلته بالنسخة المصورة."}),
  Object.freeze({id:"al-qistas-fi-ilm-al-arud",title:"القسطاس في علم العروض",status:"تفريغ مقابل جزئيًا",note:"تُحفظ المواضع غير المقابلة للصور كشواهد دراسة لا كترخيص آلي."})
]);

export function getProsodyGameMode(id) {
  return PROSODY_GAME_MODES.find(mode => mode.id === id) || PROSODY_GAME_MODES[0];
}


/**
 * Visual building blocks are teaching aids. They do not modify or license
 * the meter engine's rules; each foot is decomposed into its classical units.
 */
export const PROSODY_GAME_COMPONENTS = Object.freeze([
  Object.freeze({id:"sabab-khafif",title:"سبب خفيف",family:"سبب",pattern:Object.freeze(["/","0"]),description:"متحرك يتلوه ساكن."}),
  Object.freeze({id:"sabab-thaqil",title:"سبب ثقيل",family:"سبب",pattern:Object.freeze(["/","/"]),description:"متحركان متتابعان."}),
  Object.freeze({id:"watad-majmu",title:"وتد مجموع",family:"وتد",pattern:Object.freeze(["/","/","0"]),description:"متحركان يتلوهما ساكن."}),
  Object.freeze({id:"watad-mafruq",title:"وتد مفروق",family:"وتد",pattern:Object.freeze(["/","0","/"]),description:"متحرك، فساكن، فمتحرك."}),
  Object.freeze({id:"fasila-sughra",title:"فاصلة صغرى",family:"فاصلة",pattern:Object.freeze(["/","/","/","0"]),description:"ثلاثة متحركات يليها ساكن."}),
  Object.freeze({id:"fasila-kubra",title:"فاصلة كبرى",family:"فاصلة",pattern:Object.freeze(["/","/","/","/","0"]),description:"أربعة متحركات يليها ساكن."})
]);

const part = (id, componentId) => Object.freeze({id,componentId});
const buildChallenge = (id, foot, pattern, parts, explanation) => Object.freeze({
  id,foot,pattern:Object.freeze(pattern),parts:Object.freeze(parts),
  order:Object.freeze(parts.map(item=>item.id)),explanation
});

export const PROSODY_GAME_BUILD_CHALLENGES = Object.freeze([
  buildChallenge("faulun","فَعُولُنْ",["/","/","0","/","0"],[
    part("a","watad-majmu"),part("b","sabab-khafif")
  ],"فعولن = وتد مجموع يتبعه سبب خفيف."),
  buildChallenge("failatun","فَاعِلَاتُنْ",["/","0","/","/","0","/","0"],[
    part("a","sabab-khafif"),part("b","watad-majmu"),part("c","sabab-khafif")
  ],"فاعلاتن = سبب خفيف، ثم وتد مجموع، ثم سبب خفيف."),
  buildChallenge("mustafilun","مُسْتَفْعِلُنْ",["/","0","/","0","/","/","0"],[
    part("a","sabab-khafif"),part("b","sabab-khafif"),part("c","watad-majmu")
  ],"مستفعلن = سببان خفيفان يتلوهما وتد مجموع."),
  buildChallenge("mutafailun","مُتَفَاعِلُنْ",["/","/","/","0","/","/","0"],[
    part("a","sabab-thaqil"),part("b","sabab-khafif"),part("c","watad-majmu")
  ],"متفاعلن = سبب ثقيل، ثم سبب خفيف، ثم وتد مجموع."),
  buildChallenge("mufaalatun","مُفَاعَلَتُنْ",["/","/","0","/","/","/","0"],[
    part("a","watad-majmu"),part("b","sabab-thaqil"),part("c","sabab-khafif")
  ],"مفاعلتن = وتد مجموع، ثم سبب ثقيل، ثم سبب خفيف."),
  buildChallenge("mafailun","مَفَاعِيلُنْ",["/","/","0","/","0","/","0"],[
    part("a","watad-majmu"),part("b","sabab-khafif"),part("c","sabab-khafif")
  ],"مفاعيلن = وتد مجموع يتبعه سببان خفيفان.")
]);

/**
 * Original sixteen meters only. Variant labels and sub-index entries are
 * never promoted to separate meters in the witness grid.
 */
export const ORIGINAL_PROSODY_METER_KEYS = Object.freeze([
  "tawil", "madid", "basit", "wafir", "kamil", "hazaj", "rajaz", "ramal",
  "saree", "munsarih", "khafif", "mudari", "muqtadib", "mujtath",
  "mutaqarib", "mutadarik"
]);

/**
 * One sourced couplet by a pre-modern poet for each original meter.
 * The game teaches the canonical foot template; it does not claim a literal
 * phonetic scansion of the displayed poem.
 */
export const PROSODY_GAME_WITNESS_CATALOG = Object.freeze([
  {
    "id": "tawil-imru-alqays",
    "meterKey": "tawil",
    "poet": "امرؤ القيس",
    "title": "قفا نبك من ذكرى حبيب ومنزل",
    "sadr": "قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ",
    "ajuz": "بِسِقْطِ اللِّوَى بَيْنَ الدَّخُولِ فَحَوْمَلِ",
    "sourceTitle": "معلقة امرئ القيس — الديوان",
    "sourceUrl": "https://www.aldiwan.net/poem050.html"
  },
  {
    "id": "madid-almuhalhil",
    "meterKey": "madid",
    "poet": "المهلهل بن ربيعة",
    "title": "يا لبكر أنشروا لي كليبا",
    "sadr": "يَا لِبَكْرٍ أَنْشِرُوا لِي كُلَيْبًا",
    "ajuz": "يَا لِبَكْرٍ أَيْنَ أَيْنَ الْفِرَارُ",
    "sourceTitle": "ويكي مصدر — شعر المهلهل بن ربيعة",
    "sourceUrl": "https://ar.wikisource.org/wiki/يا_لبكر_أنشروا_لي_كليبا"
  },
  {
    "id": "basit-abu-tammam",
    "meterKey": "basit",
    "poet": "أبو تمام",
    "title": "السيف أصدق أنباء من الكتب",
    "sadr": "السَّيْفُ أَصْدَقُ أَنْبَاءً مِنَ الْكُتُبِ",
    "ajuz": "فِي حَدِّهِ الْحَدُّ بَيْنَ الْجِدِّ وَاللَّعِبِ",
    "sourceTitle": "الموسوعة الشعرية — دائرة الثقافة والسياحة",
    "sourceUrl": "https://poetry.dct.gov.ae/poems/1118-%D8%A7%D9%84%D8%B3%D9%8A%D9%81-%D8%A3%D8%B5%D8%AF%D9%82-%D8%A3%D9%86%D8%A8%D8%A7%D8%A1-%D9%85%D9%86-%D8%A7%D9%84%D9%83%D8%AA%D8%A8"
  },
  {
    "id": "wafir-almutanabbi",
    "meterKey": "wafir",
    "poet": "المتنبي",
    "title": "إذا غامرت في شرف مروم",
    "sadr": "إِذَا غَامَرْتَ فِي شَرَفٍ مَرُومٍ",
    "ajuz": "فَلَا تَقْنَعْ بِمَا دُونَ النُّجُومِ",
    "sourceTitle": "الموسوعة الشعرية — دائرة الثقافة والسياحة",
    "sourceUrl": "https://poetry.dct.gov.ae/poems/309-%D8%A5%D8%B0%D8%A7-%D8%BA%D8%A7%D9%85%D8%B1%D8%AA-%D9%81%D9%8A-%D8%B4%D8%B1%D9%81-%D9%85%D8%B1%D9%88%D9%85"
  },
  {
    "id": "kamil-sinan",
    "meterKey": "kamil",
    "poet": "سنان بن أبي حارثة",
    "title": "قل للمثلم وابن هند بعده",
    "sadr": "قُلْ لِلْمُثَلَّمِ وَابْنِ هِنْدٍ بَعْدَهُ",
    "ajuz": "إِنْ كُنْتَ رَائِمَ عِزِّنَا فَاسْتَقْدِمِ",
    "sourceTitle": "الأصمعيات — موسوعة جامعة أم القرى",
    "sourceUrl": "https://uqu.edu.sa/App/Poetry/Poems/7349"
  },
  {
    "id": "hazaj-alabbas",
    "meterKey": "hazaj",
    "poet": "العباس بن الأحنف",
    "title": "إذا ما شئت أن تصنع",
    "sadr": "إِذَا مَا شِئْتَ أَنْ تَصْنَعَ شَيْئًا يُعْجِبُ النَّاسَا",
    "ajuz": "فَصَوِّرْهَا هُنَا فَوْزًا وَصَوِّرْ ثُمَّ عَبَّاسَا",
    "sourceTitle": "خبر إنشاد العباس بن الأحنف من مجزوء الهزج — مكتبة نيويورك الرقمية",
    "sourceUrl": "https://mc.dlib.nyu.edu/files/books/cornell_aco000739/cornell_aco000739_hi.pdf#page=199"
  },
  {
    "id": "rajaz-ibn-malik",
    "meterKey": "rajaz",
    "poet": "ابن مالك",
    "title": "ألفية ابن مالك",
    "sadr": "قَالَ مُحَمَّدٌ هُوَ ابْنُ مَالِكِ",
    "ajuz": "أَحْمَدُ رَبِّي اللَّهَ خَيْرَ مَالِكِ",
    "sourceTitle": "ألفية ابن مالك — ويكي مصدر",
    "sourceUrl": "https://ar.wikisource.org/wiki/ألفية_ابن_مالك"
  },
  {
    "id": "ramal-ibn-alwardi",
    "meterKey": "ramal",
    "poet": "ابن الوردي",
    "title": "اعتزل ذكر الأغاني والغزل",
    "sadr": "اعْتَزِلْ ذِكْرَ الْأَغَانِي وَالْغَزَلْ",
    "ajuz": "وَقُلِ الْفَصْلَ وَجَانِبْ مَنْ هَزَلْ",
    "sourceTitle": "لامية ابن الوردي — ميزان العرب",
    "sourceUrl": "https://mizanalarab.com/poem/52246"
  },
  {
    "id": "saree-albusti",
    "meterKey": "saree",
    "poet": "أبو الفتح البستي",
    "title": "إذا توسلت إلى حاجة",
    "sadr": "إِذَا تَوَسَّلْتَ إِلَى حَاجَةٍ",
    "ajuz": "فَبِالرُّشَا فَهِيَ رِشَاءُ النَّجَاحْ",
    "sourceTitle": "ديوان أبي الفتح البستي — ميزان العرب",
    "sourceUrl": "https://mizanalarab.com/poem/41425"
  },
  {
    "id": "munsarih-alauqayli",
    "meterKey": "munsarih",
    "poet": "الشريف العقيلي",
    "title": "قد فضض الجو بالغيوم وقد",
    "sadr": "قَدْ فُضِّضَ الْجَوُّ بِالْغُيُومِ وَقَدْ",
    "ajuz": "أُذْهِبَتِ الْأَرْضُ بِالْأَزَاهِيرِ",
    "sourceTitle": "ديوان الشريف العقيلي — قافية",
    "sourceUrl": "https://qafiyah.com/poems/sZiI"
  },
  {
    "id": "khafif-abuduad",
    "meterKey": "khafif",
    "poet": "أبو دؤاد الإيادي",
    "title": "من لعين بدمعها موليه",
    "sadr": "مَنْ لِعَيْنٍ بِدَمْعِهَا مُولِيَّهْ",
    "ajuz": "وَلِنَفْسٍ مِمَّا عَنَاهَا شَجِيَّهْ",
    "sourceTitle": "ديوان أبي دؤاد الإيادي — قافية",
    "sourceUrl": "https://qafiyah.com/poems/CQvG"
  },
  {
    "id": "mudari-alabiwardi",
    "meterKey": "mudari",
    "poet": "الأبيوردي",
    "title": "بدا لي على الكثيب بنعمان",
    "sadr": "بَدَا لِي عَلَى الْكَثِيبِ",
    "ajuz": "بِنَعْمَانَ مَا يَرُوعُ",
    "sourceTitle": "ديوان الأبيوردي — شبكة المدارس",
    "sourceUrl": "https://madarisweb.com/ar/deewan/poem/58030"
  },
  {
    "id": "muqtadab-abu-nuwas",
    "meterKey": "muqtadib",
    "poet": "أبو نواس",
    "title": "حامل الهوى تعب",
    "sadr": "حَامِلُ الْهَوَى تَعِبُ",
    "ajuz": "يَسْتَخِفُّهُ الطَّرَبُ",
    "sourceTitle": "الموسوعة الشعرية — دائرة الثقافة والسياحة",
    "sourceUrl": "https://poetry.dct.gov.ae/poems/3383-%D8%AD%D8%A7%D9%85%D9%84-%D8%A7%D9%84%D9%87%D9%88%D9%89-%D8%AA%D8%B9%D8%A8",
    "note": "الشاهد منسوب إلى أبي نواس في الموسوعة الشعرية. ناقش بعض الباحثين نسبة بعض الشواهد المقتضبية؛ لذلك لا يُعتمد وحده لتقرير قاعدة عروضية."
  },
  {
    "id": "mujtath-ibn-layun",
    "meterKey": "mujtath",
    "poet": "ابن ليون التجيبي",
    "title": "ذو النقص يصحب مثله",
    "sadr": "ذُو النَّقْصِ يَصْحَبُ مِثْلَهُ",
    "ajuz": "فَالشَّكْلُ يَأْلَفُ شَكْلَهُ",
    "sourceTitle": "ديوان ابن ليون التجيبي — ميزان العرب",
    "sourceUrl": "https://mizanalarab.com/poem/155664"
  },
  {
    "id": "mutaqarib-alsanawbari",
    "meterKey": "mutaqarib",
    "poet": "الصنوبري",
    "title": "مضيت وخلّفتني للأسى",
    "sadr": "مَضَيْتَ وَخَلَّفْتَنِي لِلْأَسَى",
    "ajuz": "عَدِيمَ الْعَزَاءِ فَقِيدَ الْأُسَى",
    "sourceTitle": "ديوان الصنوبري — الديوان",
    "sourceUrl": "https://www.aldiwan.net/poem73203.html"
  },
  {
    "id": "mutadarik-alhusri",
    "meterKey": "mutadarik",
    "poet": "الحصري القيرواني",
    "title": "يا ليل الصب متى غده",
    "sadr": "يَا لَيْلَ الصَّبِّ مَتَى غَدُهُ",
    "ajuz": "أَقِيَامُ السَّاعَةِ مَوْعِدُهُ",
    "sourceTitle": "ديوان الحصري القيرواني — الموسوعة الشعرية",
    "sourceUrl": "https://poetry.dct.gov.ae/poems/43920-%D9%8A%D8%A7-%D9%84%D9%8A%D9%84-%D8%A7%D9%84%D8%B5%D8%A8-%D9%85%D8%AA%D9%89-%D8%BA%D8%AF%D9%87",
    "note": "شاهد مشهور في المتدارك المخْبون، وتذكره بعض المراجع في باب الخبب؛ يظل هنا شاهدًا تعليميًا ولا يغيّر قواعد البحر."
  }
].map(item => Object.freeze(item)));

function repeatedFoot(name, pattern, footKey = null, rule = "سالمة") {
  return Object.freeze({ name, pattern: Object.freeze(pattern), footKey, rule });
}

function binaryPatternToWitnessSymbols(pattern) {
  const symbols = Array.from(String(pattern || ""), bit => bit === "1" ? "/" : bit === "0" ? "0" : null);
  if (!symbols.length || symbols.some(symbol => symbol === null)) {
    throw new Error("Invalid canonical foot pattern in the prosody catalog.");
  }
  return Object.freeze(symbols);
}

const originalMeterMap = new Map(METER_CATALOG.map(item => [item.key, item]));

export const PROSODY_GAME_VERSES = Object.freeze(
  ORIGINAL_PROSODY_METER_KEYS.map(meterKey => {
    const witness = PROSODY_GAME_WITNESS_CATALOG.find(item => item.meterKey === meterKey);
    const meter = originalMeterMap.get(meterKey);
    if (!witness || !meter || !Array.isArray(meter.feet) || !meter.feet.length) {
      throw new Error("A witness or original meter template is missing: " + meterKey);
    }
    const feet = Object.freeze(meter.feet.map((footKey, index) => {
      const sourceFoot = FOOT_CATALOG[footKey];
      if (!sourceFoot) throw new Error("Unknown canonical foot: " + footKey);
      const isBasitFinal = meterKey === "basit" && index === meter.feet.length - 1;
      const name = isBasitFinal ? "فَعِلُنْ" : sourceFoot.name;
      const pattern = isBasitFinal
        ? binaryPatternToWitnessSymbols("1110")
        : binaryPatternToWitnessSymbols(sourceFoot.pattern);
      return repeatedFoot(name, pattern, footKey, isBasitFinal ? "الخبن" : "سالمة");
    }));
    const defaultNote = "قالب البحر الأصلي للتدريب، وليس تقطيعًا صوتيًا حرفيًا لنص الشاهد. لا تُحوَّل صور البحر أو فهارسه إلى بحور مستقلة.";
    return Object.freeze({
      id: witness.id,
      title: witness.title,
      poet: witness.poet,
      meter: meter.name,
      meterKey,
      sourceTitle: witness.sourceTitle,
      sourceUrl: witness.sourceUrl,
      note: witness.note || defaultNote,
      hemistichs: Object.freeze([
        Object.freeze({ label: "الصدر", text: witness.sadr, feet }),
        Object.freeze({ label: "العجز", text: witness.ajuz, feet })
      ])
    });
  })
);

if (PROSODY_GAME_WITNESS_CATALOG.length !== ORIGINAL_PROSODY_METER_KEYS.length
    || new Set(PROSODY_GAME_WITNESS_CATALOG.map(item => item.meterKey)).size !== ORIGINAL_PROSODY_METER_KEYS.length
    || PROSODY_GAME_VERSES.some(item => !item.sourceUrl || !item.sourceTitle || /الشابي/u.test(item.poet))) {
  throw new Error("The witness grid must contain one sourced classical witness for each original meter.");
}

export function getProsodyGameBuildChallenge(id) {
  return PROSODY_GAME_BUILD_CHALLENGES.find(item => item.id === id) || PROSODY_GAME_BUILD_CHALLENGES[0];
}

export const PROSODY_GAME_MODES = Object.freeze([
  Object.freeze({id:"foundation",title:"تمييز الصوت",subtitle:"الحركة والسكون في مقاطع قصيرة",kind:"choice",questionIds:Object.freeze([1,2,3,4,5])}),
  Object.freeze({id:"structures",title:"بناء الأسباب والأوتاد",subtitle:"حلّل البنية الصوتية قبل تسمية التفعيلة",kind:"choice",questionIds:Object.freeze([6,7,8,9,10,11,12,13,14,15])}),
  Object.freeze({id:"feet",title:"مختبر التفعيلات",subtitle:"اكتشف مم تتكون التفعيلة",kind:"choice",questionIds:Object.freeze([16,17,18,19,20])}),
  Object.freeze({id:"comprehensive",title:"المسار الشامل",subtitle:"تدرّج من الحرف إلى التفعيلة",kind:"choice",questionIds:Object.freeze(Array.from({length:20},(_,i)=>i+1))}),
  Object.freeze({id:"true-false",title:"تحدي صح أم خطأ",subtitle:"اختبر فهم القاعدة بصيغة حكم سريع",kind:"true-false",questionIds:Object.freeze(Array.from({length:20},(_,i)=>i+1))}),
  Object.freeze({id:"composition",title:"لعبة تركيب التفعيلات",subtitle:"ابنِ التفعيلة من الأسباب والأوتاد في ترتيبها الصحيح",kind:"composition",questionIds:Object.freeze([])}),
  Object.freeze({id:"verse-grid",title:"شبكة تقطيع الشواهد",subtitle:"أعد بناء الوزن رمزًا بعد رمز في بيت شعري كامل",kind:"verse-grid",questionIds:Object.freeze([])})
]);

export const PROSODY_GAME_SOURCES = Object.freeze([
  Object.freeze({id:"mizan-al-dhahab",title:"ميزان الذهب في صناعة شعر العرب",status:"دراسة جزئية",note:"استُخدمت المواضع المثبتة في سجل الدراسة فقط."}),
  Object.freeze({id:"ilm-al-arud-wa-alqafiya",title:"علم العروض والقافية — عبد العزيز عتيق",status:"دراسة جزئية",note:"تُربط المسائل بالشواهد والصفحات المسجلة."}),
  Object.freeze({id:"ahda-sabil",title:"أهدى سبيل إلى علمي الخليل",status:"دراسة جزئية",note:"بعض أبواب البحور والصور موثقة في سجل الدراسة."}),
  Object.freeze({id:"musiqat-al-shiir",title:"موسيقى الشعر — إبراهيم أنيس",status:"بانتظار الإدخال",note:"لا تُنسب إليه قاعدة في اللعبة قبل استخراج النص ومراجعته."}),
  Object.freeze({id:"fann-al-taqti-al-shiri",title:"فن التقطيع الشعري",status:"بانتظار الإدخال",note:"بيانات المؤلف والطبعة تحتاج إلى تثبيت قبل إسناد القواعد."}),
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
  Object.freeze({id:"sabab-khafif",title:"سبب خفيف",family:"سبب",pattern:Object.freeze(["/","o"]),description:"متحرك يتلوه ساكن."}),
  Object.freeze({id:"sabab-thaqil",title:"سبب ثقيل",family:"سبب",pattern:Object.freeze(["/","/"]),description:"متحركان متتابعان."}),
  Object.freeze({id:"watad-majmu",title:"وتد مجموع",family:"وتد",pattern:Object.freeze(["/","/","o"]),description:"متحركان يتلوهما ساكن."}),
  Object.freeze({id:"watad-mafruq",title:"وتد مفروق",family:"وتد",pattern:Object.freeze(["/","o","/"]),description:"متحرك، فساكن، فمتحرك."})
]);

const part = (id, componentId) => Object.freeze({id,componentId});
const buildChallenge = (id, foot, pattern, parts, explanation) => Object.freeze({
  id,foot,pattern:Object.freeze(pattern),parts:Object.freeze(parts),
  order:Object.freeze(parts.map(item=>item.id)),explanation
});

export const PROSODY_GAME_BUILD_CHALLENGES = Object.freeze([
  buildChallenge("faulun","فَعُولُنْ",["/","/","o","/","o"],[
    part("a","watad-majmu"),part("b","sabab-khafif")
  ],"فعولن = وتد مجموع يتبعه سبب خفيف."),
  buildChallenge("failatun","فَاعِلَاتُنْ",["/","o","/","/","o","/","o"],[
    part("a","sabab-khafif"),part("b","watad-majmu"),part("c","sabab-khafif")
  ],"فاعلاتن = سبب خفيف، ثم وتد مجموع، ثم سبب خفيف."),
  buildChallenge("mustafilun","مُسْتَفْعِلُنْ",["/","o","/","o","/","/","o"],[
    part("a","sabab-khafif"),part("b","sabab-khafif"),part("c","watad-majmu")
  ],"مستفعلن = سببان خفيفان يتلوهما وتد مجموع."),
  buildChallenge("mutafailun","مُتَفَاعِلُنْ",["/","/","/","o","/","/","o"],[
    part("a","sabab-thaqil"),part("b","sabab-khafif"),part("c","watad-majmu")
  ],"متفاعلن = سبب ثقيل، ثم سبب خفيف، ثم وتد مجموع."),
  buildChallenge("mufaalatun","مُفَاعَلَتُنْ",["/","/","o","/","/","/","o"],[
    part("a","watad-majmu"),part("b","sabab-thaqil"),part("c","sabab-khafif")
  ],"مفاعلتن = وتد مجموع، ثم سبب ثقيل، ثم سبب خفيف."),
  buildChallenge("mafailun","مَفَاعِيلُنْ",["/","/","o","/","o","/","o"],[
    part("a","watad-majmu"),part("b","sabab-khafif"),part("c","sabab-khafif")
  ],"مفاعيلن = وتد مجموع يتبعه سببان خفيفان.")
]);

const repeatedFoot = (name, pattern) => Object.freeze({
  name,pattern:Object.freeze(pattern)
});
const faulunPattern = ["/","/","o","/","o"];

/**
 * The model grid is deliberately separate from the learner's answer grid.
 * It teaches the metrical template by feet, without pretending to be a
 * character-by-character phonetic trace from the production scanner.
 */
export const PROSODY_GAME_VERSES = Object.freeze([
  Object.freeze({
    id:"irada-alhayat",
    title:"إرادة الحياة",
    poet:"أبو القاسم الشابي",
    meter:"المتقارب",
    note:"شبكة هذا التدريب تعرض قالب المتقارب: فعولن أربع مرات في كل شطر. النموذج الوزني مرجع تعليمي، وليس تقريرًا آليًا عن نطق كل حرف.",
    hemistichs:Object.freeze([
      Object.freeze({
        label:"الصدر",
        text:"إِذَا الشَّعْبُ يَوْمًا أَرَادَ الْحَيَاةَ",
        feet:Object.freeze(Array.from({length:4},()=>repeatedFoot("فَعُولُنْ",faulunPattern)))
      }),
      Object.freeze({
        label:"العجز",
        text:"فَلَا بُدَّ أَنْ يَسْتَجِيبَ الْقَدَرْ",
        feet:Object.freeze(Array.from({length:4},()=>repeatedFoot("فَعُولُنْ",faulunPattern)))
      })
    ])
  })
]);

export function getProsodyGameBuildChallenge(id) {
  return PROSODY_GAME_BUILD_CHALLENGES.find(item => item.id === id) || PROSODY_GAME_BUILD_CHALLENGES[0];
}

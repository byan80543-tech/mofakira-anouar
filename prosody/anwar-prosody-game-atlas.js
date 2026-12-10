export const PROSODY_GAME_MODES = Object.freeze([
  Object.freeze({id:"foundation",title:"نبض الحرف",subtitle:"ميّز الحركة والسكون في مقاطع قصيرة",kind:"choice",questionIds:Object.freeze([1,2,3,4,5])}),
  Object.freeze({id:"structures",title:"تصنيف البنية",subtitle:"صنّف السبب والوتد والفاصلة من شكلها الصوتي",kind:"classify",questionIds:Object.freeze([])}),
  Object.freeze({id:"feet",title:"مطابقة التفعيلات",subtitle:"صل الاسم بالتتابع الصحيح للحركات والسكنات",kind:"match",questionIds:Object.freeze([])}),
  Object.freeze({id:"comprehensive",title:"المسار الشامل",subtitle:"تدرّج في أسئلة العلم من الرمز إلى التفعيلة",kind:"choice",questionIds:Object.freeze(Array.from({length:20},(_,i)=>i+1))}),
  Object.freeze({id:"true-false",title:"ميزان الأحكام",subtitle:"احكم على عبارة عروضية ثم راجع تعليلها",kind:"true-false",questionIds:Object.freeze(Array.from({length:10},(_,i)=>i+1))}),
  Object.freeze({id:"composition",title:"تركيب التفعيلات",subtitle:"ابنِ التفعيلة من وحداتها بالترتيب",kind:"composition",questionIds:Object.freeze([])}),
  Object.freeze({id:"verse-grid",title:"شبكة الشواهد",subtitle:"أعد بناء الوزن رمزًا بعد رمز في بيت شعري",kind:"verse-grid",questionIds:Object.freeze([])}),
  Object.freeze({id:"jigsaw",title:"أحجية البحور",subtitle:"رتّب تفعيلات الصدر والعجز وأصلح القطع المبعثرة",kind:"jigsaw",questionIds:Object.freeze([])}),
  Object.freeze({id:"matrix",title:"مصفوفة التقطيع",subtitle:"ميّز الحركة والسكون، ثم ابنِ التفعيلات والبحور",kind:"matrix",questionIds:Object.freeze([])})
]);

export const PROSODY_GAME_TRUE_FALSE = Object.freeze([
  Object.freeze({id:1,stage:1,statement:"الحرف المفتوح حرف متحرك، ويرمز إليه بالشرطة المائلة (/).",correct:"true",rhythm:Object.freeze(["/"]),explanation:"الحرف المفتوح متحرك؛ فالفتحة حركة قصيرة، ويرمز إلى الحرف المتحرك بالشرطة المائلة."}),
  Object.freeze({id:2,stage:1,statement:"الحرف الساكن يرمز إليه بالشرطة المائلة (/).",correct:"false",rhythm:Object.freeze(["o"]),explanation:"يرمز إلى الساكن بالدائرة (o)، أما الشرطة المائلة (/) فللمتحرك."}),
  Object.freeze({id:3,stage:2,statement:"السبب الخفيف يتكون من متحرك يتلوه ساكن.",correct:"true",rhythm:Object.freeze(["/","o"]),explanation:"بنية السبب الخفيف متحرك ثم ساكن: (/ o)."}),
  Object.freeze({id:4,stage:2,statement:"السبب الثقيل يتكون من متحرك ثم ساكن.",correct:"false",rhythm:Object.freeze(["/","/"]),explanation:"السبب الثقيل متحركان متتابعان: (/ /)، أما متحرك يتلوه ساكن فهو السبب الخفيف."}),
  Object.freeze({id:5,stage:2,statement:"الوتد المجموع متحركان يتلوهما ساكن.",correct:"true",rhythm:Object.freeze(["/","/","o"]),explanation:"الوتد المجموع يتألف من متحركين يعقبهما ساكن: (/ / o)."}),
  Object.freeze({id:6,stage:2,statement:"الوتد المفروق متحرك ثم ساكن ثم متحرك.",correct:"true",rhythm:Object.freeze(["/","o","/"]),explanation:"ترتيبه: متحرك، فساكن، فمتحرك: (/ o /)."}),
  Object.freeze({id:7,stage:3,statement:"الفاصلة الصغرى ثلاثة متحركات يليها ساكن.",correct:"true",rhythm:Object.freeze(["/","/","/","o"]),explanation:"الفاصلة الصغرى أربعة أحرف: ثلاثة متحركة يعقبها ساكن."}),
  Object.freeze({id:8,stage:3,statement:"الفاصلة الكبرى ثلاثة متحركات يليها ساكن.",correct:"false",rhythm:Object.freeze(["/","/","/","/","o"]),explanation:"الفاصلة الكبرى خمسة أحرف: أربعة متحركة يعقبها ساكن، لا ثلاثة."}),
  Object.freeze({id:9,stage:4,statement:"فعولن تتكون من وتد مجموع يتبعه سبب خفيف.",correct:"true",rhythm:Object.freeze(["/","/","o","/","o"]),explanation:"تتألف فعولن من الوتد المجموع (/ / o) ثم السبب الخفيف (/ o)."}),
  Object.freeze({id:10,stage:4,statement:"مستفعلن تتكون من سبب ثقيل وسبب خفيف.",correct:"false",rhythm:Object.freeze(["/","o","/","o","/","/","o"]),explanation:"في هذا التحليل التعليمي تتكون مستفعلن من سببين خفيفين يتلوهما وتد مجموع."})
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
  Object.freeze({id:"sabab-khafif",title:"سبب خفيف",family:"سبب",pattern:Object.freeze(["/","o"]),description:"متحرك يتلوه ساكن."}),
  Object.freeze({id:"sabab-thaqil",title:"سبب ثقيل",family:"سبب",pattern:Object.freeze(["/","/"]),description:"متحركان متتابعان."}),
  Object.freeze({id:"watad-majmu",title:"وتد مجموع",family:"وتد",pattern:Object.freeze(["/","/","o"]),description:"متحركان يتلوهما ساكن."}),
  Object.freeze({id:"watad-mafruq",title:"وتد مفروق",family:"وتد",pattern:Object.freeze(["/","o","/"]),description:"متحرك، فساكن، فمتحرك."}),
  Object.freeze({id:"fasila-sughra",title:"فاصلة صغرى",family:"فاصلة",pattern:Object.freeze(["/","/","/","o"]),description:"ثلاثة متحركات يليها ساكن."}),
  Object.freeze({id:"fasila-kubra",title:"فاصلة كبرى",family:"فاصلة",pattern:Object.freeze(["/","/","/","/","o"]),description:"أربعة متحركات يليها ساكن."})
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

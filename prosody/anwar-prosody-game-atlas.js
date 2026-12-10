export const PROSODY_GAME_MODES = Object.freeze([
  Object.freeze({id:"foundation",title:"تمييز الصوت",subtitle:"الحركة والسكون في مقاطع قصيرة",kind:"choice",questionIds:Object.freeze([1,2,3,4,5])}),
  Object.freeze({id:"structures",title:"بناء الأسباب والأوتاد",subtitle:"حلّل البنية الصوتية قبل تسمية التفعيلة",kind:"choice",questionIds:Object.freeze([6,7,8,9,10,11,12,13,14,15])}),
  Object.freeze({id:"feet",title:"مختبر التفعيلات",subtitle:"اكتشف مم تتكون التفعيلة",kind:"choice",questionIds:Object.freeze([16,17,18,19,20])}),
  Object.freeze({id:"comprehensive",title:"المسار الشامل",subtitle:"تدرّج من الحرف إلى التفعيلة",kind:"choice",questionIds:Object.freeze(Array.from({length:20},(_,i)=>i+1))}),
  Object.freeze({id:"true-false",title:"تحدي صح أم خطأ",subtitle:"اختبر فهم القاعدة بصيغة حكم سريع",kind:"true-false",questionIds:Object.freeze(Array.from({length:20},(_,i)=>i+1))})
]);

export const PROSODY_GAME_SOURCES = Object.freeze([
  Object.freeze({id:"mizan-al-dhahab",title:"ميزان الذهب في صناعة شعر العرب",status:"دراسة جزئية",note:"استُخدمت المواضع المثبتة في سجل الدراسة فقط."}),
  Object.freeze({id:"ilm-al-arud-wa-alqafiya",title:"علم العروض والقافية — عبد العزيز عتيق",status:"دراسة جزئية",note:"تُربط المسائل بالشواهد والصفحات المسجلة."}),
  Object.freeze({id:"ahda-sabil",title:"أهدى سبيل إلى علمي الخليل",status:"دراسة جزئية",note:"بعض أبواب البحور والصور موثقة في سجل الدراسة."}),
  Object.freeze({id:"musiqat-al-shiir",title:"موسيقى الشعر",status:"بانتظار الإدخال",note:"لا تُنسب إليه قاعدة في اللعبة قبل استخراج النص ومراجعته."}),
  Object.freeze({id:"fann-al-taqti-al-shiri",title:"فن التقطيع الشعري",status:"بانتظار الإدخال",note:"لا تُنسب إليه قاعدة في اللعبة قبل استخراج النص ومراجعته."}),
  Object.freeze({id:"al-kafi-fi-al-arud-wa-alqawafi",title:"الكافي في العروض والقوافي",status:"النص متاح — الدراسة لم تبدأ",note:"يلزم فحص النص ومقابلته بالنسخة المصورة."}),
  Object.freeze({id:"al-qistas-fi-ilm-al-arud",title:"القسطاس في علم العروض",status:"تفريغ مقابل جزئيًا",note:"تُحفظ المواضع غير المقابلة للصور كشواهد دراسة لا كترخيص آلي."})
]);

export function getProsodyGameMode(id) {
  return PROSODY_GAME_MODES.find(mode => mode.id === id) || PROSODY_GAME_MODES[0];
}

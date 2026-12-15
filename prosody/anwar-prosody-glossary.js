import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";
import { ORIGINAL_PROSODY_METER_KEYS } from "./anwar-prosody-game-atlas.js";
import { getProsodyMeterFootTemplate } from "./anwar-prosody-foot-vocalization.js?v=20261215-basit-default-cadence-1";

/*
 * Anwar's in-game prosody glossary.
 * Definitions are independently worded for teaching; meter/foot patterns are
 * read from the engine's catalog so this learning layer cannot drift from it.
 * This file is educational only and does not license or alter engine rules.
 */

export const PROSODY_GLOSSARY_SOURCES = Object.freeze([
  Object.freeze({
    title: "معجم ميزان العرب",
    url: "https://mizanalarab.com/glossary",
    role: "مرجع استئناسي لتعريف المصطلحات العروضية"
  }),
  Object.freeze({
    title: "دليل البحور الستة عشر",
    url: "https://mizanalarab.com/meters",
    role: "مراجعة أسماء البحور وترتيب تفعيلاتها الأساس"
  })
]);

const TERM_DEFINITIONS = Object.freeze([
  { key: "bayt", title: "البيت", definition: "وحدة شعرية تامة في القصيدة العمودية، تتكون في أصل بنائها من شطرين متقابلين: الصدر والعجز.", related: "الصدر، العجز، القافية" },
  { key: "shatr", title: "الشطر", definition: "نصف البيت؛ يسمى نصفه الأول صدرًا، ونصفه الثاني عجزًا.", related: "الصدر، العجز" },
  { key: "sadr", title: "الصدر", definition: "النصف الأول من البيت، وتنتهي صورته العروضية بالتفعيلة المسماة العَروض.", related: "العَروض" },
  { key: "ajuz", title: "العجز", definition: "النصف الثاني من البيت، وتكون تفعيلته الأخيرة هي الضرب.", related: "الضرب" },
  { key: "bahr", title: "البحر", definition: "نسق إيقاعي تنتظم فيه تفعيلات محددة وفق ترتيب وصور عروضية معروفة؛ وليس مجرد اسم يطلق على أي إيقاع متشابه.", related: "التفعيلة، الزحاف، العلة" },
  { key: "tafila", title: "التفعيلة", definition: "وحدة الوزن التي يتكرر ترتيبها داخل البحر، مثل فعولن وفاعلاتن ومستفعلن.", related: "السبب، الوتد، الفاصلة" },
  { key: "arud", title: "العَروض", definition: "اسم التفعيلة الأخيرة في الشطر الأول، وتُدرس أحكامها بحسب البحر وصورة البيت.", related: "الصدر، الضرب" },
  { key: "darb", title: "الضرب", definition: "اسم التفعيلة الأخيرة في الشطر الثاني، وله أحكام قد تختلف عن تفعيلات الحشو وعن العَروض.", related: "العجز، العَروض" },
  { key: "hashw", title: "الحشو", definition: "التفعيلات الواقعة بين بداية الشطر وتفعيلته الأخيرة؛ أي ما ليس عَروضًا ولا ضربًا.", related: "الزحاف، العَروض، الضرب" },
  { key: "taqti", title: "التقطيع العروضي", definition: "تحليل المنطوق إلى متحركات وسواكن، ثم تجميعها في مقاطع وتفعيلات لمقارنة البيت بوزنه.", related: "المتحرك، الساكن، الكتابة العروضية" },
  { key: "kitaba", title: "الكتابة العروضية", definition: "تمثيل الكلام بحسب ما يُنطق في السياق، فتُراعى الأصوات المنطوقة ولا يُكتفى بصورة الكلمة الإملائية.", related: "التقطيع، التشكيل" },
  { key: "mutaharrik", title: "المتحرك", definition: "حرف تُنطق معه حركة قصيرة: فتحة أو ضمة أو كسرة. يرمز إليه في هذا التدريب بالشرطة المائلة (/).", pattern: ["/"], related: "الساكن" },
  { key: "sakin", title: "الساكن", definition: "حرف لا تصاحبه حركة قصيرة عند النطق، ويدخل في بناء المقاطع مع المتحركات. يرمز إليه هنا بالدائرة (0).", pattern: ["0"], related: "المتحرك" },
  { key: "sabab-khafif", title: "السبب الخفيف", definition: "مقطع من حرفين: أولهما متحرك وثانيهما ساكن.", pattern: ["/", "0"], related: "السبب الثقيل، الوتد" },
  { key: "sabab-thaqil", title: "السبب الثقيل", definition: "مقطع من حرفين متحركين متتابعين.", pattern: ["/", "/"], related: "السبب الخفيف، الوتد" },
  { key: "watad-majmu", title: "الوتد المجموع", definition: "مقطع من ثلاثة أحرف: متحركان يتلوهما ساكن.", pattern: ["/", "/", "0"], related: "الوتد المفروق، السبب" },
  { key: "watad-mafruq", title: "الوتد المفروق", definition: "مقطع من ثلاثة أحرف: متحرك، ثم ساكن، ثم متحرك.", pattern: ["/", "0", "/"], related: "الوتد المجموع، السبب" },
  { key: "fasila-sughra", title: "الفاصلة الصغرى", definition: "مقطع من أربعة أحرف، ثلاثة منها متحركة يتلوها ساكن.", pattern: ["/", "/", "/", "0"], related: "الفاصلة الكبرى" },
  { key: "fasila-kubra", title: "الفاصلة الكبرى", definition: "مقطع من خمسة أحرف، أربعة منها متحركة يتلوها ساكن.", pattern: ["/", "/", "/", "/", "0"], related: "الفاصلة الصغرى" },
  { key: "zihaf", title: "الزحاف", definition: "تغيير عروضي يدخل في مواضع مخصوصة من التفعيلة، وغالبًا يقع في الحشو ولا يلزم تكراره في كل بيت.", related: "العلة، الحشو" },
  { key: "illa", title: "العلة", definition: "تغيير يرتبط غالبًا بآخر الشطر، أي بالعَروض أو الضرب، وتُراعى أحكام لزومه بحسب نوعه والبحر.", related: "الزحاف، العَروض، الضرب" },
  { key: "qafiya", title: "القافية", definition: "الجزء الصوتي الذي يلتزمه الشاعر في أواخر الأبيات، وتُحلل حدوده وفق قواعد القافية لا بمجرد آخر حرف مكتوب.", related: "الروي، التصريع" },
  { key: "rawi", title: "الرَّويّ", definition: "الحرف المحوري الذي تقوم عليه قافية القصيدة وتُنسب إليه، مثل لام القصيدة اللامية.", related: "القافية" }
]);

const TERM_ITEMS = TERM_DEFINITIONS.map(item => Object.freeze({
  id: "term-" + item.key,
  key: item.key,
  kind: "term",
  category: "مصطلحات",
  title: item.title,
  definition: item.definition,
  related: item.related,
  pattern: item.pattern ? Object.freeze(item.pattern.slice()) : null
}));

const FOOT_DESCRIPTIONS = Object.freeze({
  faulun: "تفعيلة معروفة في أوزان مثل الطويل والمتقارب والوافر، ويحدد البحر موضعها وصورتها.",
  failun: "تفعيلة فاعلن، وتظهر في عدد من البحور بصور ومواقع مختلفة.",
  mafailun: "تفعيلة مفاعيلن، وتدخل في بناء الطويل والهزج والمضارع وغيرها.",
  mustafilun: "تفعيلة مستفعلن، وهي من اللبنات الظاهرة في البسيط والرجز والسريع.",
  mutafailun: "تفعيلة متفاعلن، وهي العلامة الأشهر في بناء الكامل.",
  mafaalatun: "تفعيلة مفاعلتن، وهي لبنة أساسية في بناء الوافر.",
  mafoolatu: "تفعيلة مفعولاتُ، وتظهر في صيغ من السريع والمنسرح والمقتضب.",
  failatun: "تفعيلة فاعلاتن، وتظهر في الرمل والخفيف والمديد والمجتث.",
  mustafeilun: "صيغة مستفعِ لن كما يميزها سجل المحرك في مواضع الخفيف.",
  failatun_mafruq: "صيغة فاعِ لاتن التي يفصلها سجل المحرك عن فاعلاتن بحسب بنائها وموضعها."
});

const FOOT_ITEMS = Object.entries(FOOT_CATALOG).map(([key, foot]) => Object.freeze({
  id: "foot-" + key,
  key,
  kind: "foot",
  category: "تفعيلات",
  title: foot.name,
  definition: FOOT_DESCRIPTIONS[key] || "تفعيلة مسجلة في فهرس أنوار؛ اقرأ نمطها من اليمين إلى اليسار وفق ترتيب النطق.",
  pattern: Object.freeze(Array.from(foot.pattern, bit => bit === "1" ? "/" : "0")),
  related: "البحور التي تستعمل هذه التفعيلة"
}));

const METER_DESCRIPTIONS = Object.freeze({
  tawil: "في صورته التامة الأساس يتتابع في الشطر: فعولن، مفاعيلن، فعولن، مفاعيلن.",
  madid: "تنتظم صورته الأساس في الشطر من فاعلاتن، فاعلن، فاعلاتن.",
  basit: "في الشطر التام: مستفعلن، فاعلن، مستفعلن، فَعِلُنْ؛ فالعَروض مخبونة، ويُميَّز الضرب المخبون من المقطوع.",
  wafir: "تظهر مفاعلتن في صدر بنائه، وتتحدد صورة التفعيلة الأخيرة بحسب العَروض والضرب.",
  kamil: "تتكرر متفاعلن ثلاث مرات في صورة الكامل التامة الأساس.",
  hazaj: "يقوم بناؤه الأساس على تكرار مفاعيلن في الشطر.",
  rajaz: "يتكرر مستفعلن في صورته التامة الأساس ثلاث مرات في الشطر.",
  ramal: "تتكرر فاعلاتن في صورته التامة الأساس ثلاث مرات في الشطر.",
  saree: "يجمع في صورته الأساس بين مستفعلن ومستفعلن ومفعولاتُ.",
  munsarih: "ترتيبه الأساس في الشطر: مستفعلن، مفعولاتُ، مستفعلن.",
  khafif: "ترتيبه الأساس في الشطر: فاعلاتن، مستفعِ لن، فاعلاتن؛ وتُدرس صوره التامة والمجزوءة كلٌّ على حدة.",
  mudari: "تتجاور في صورته الأساس مفاعيلن وفاعلاتن، مع قيود خاصة في مواضع التفعيلات.",
  muqtadib: "ترتيبه الأساس في الشطر: مفعولاتُ ثم مستفعلن، وتراعى أحكام التفعيلة الختامية.",
  mujtath: "يبنى في صورته الأساس من مستفعلن ثم فاعلاتن.",
  mutaqarib: "تتكرر فعولن أربع مرات في صورة المتقارب التامة الأساس.",
  mutadarik: "تتكرر فاعلن أربع مرات في الصورة التامة الأساس."
});

const meterItems = ORIGINAL_PROSODY_METER_KEYS.map(key => {
  const meter = METER_CATALOG.find(item => item.key === key);
  if (!meter) return null;
  const meterTemplate = getProsodyMeterFootTemplate(key);
  if (!meterTemplate) throw new Error("قالب التفعيلات الصوتي غير موجود للبحر: " + key);
  const feet = meterTemplate.feet.map(foot => Object.freeze({
    key: foot.key,
    name: foot.name,
    rule: foot.rule || null,
    pattern: Object.freeze(Array.from(foot.pattern, bit => bit === "1" ? "/" : "0"))
  }));
  return Object.freeze({
    id: "meter-" + key,
    key,
    kind: "meter",
    category: "بحور",
    title: meter.name,
    form: meter.form || "الصورة المسجلة",
    definition: METER_DESCRIPTIONS[key] || "يعرض هذا المدخل ترتيب التفعيلات الأساس كما هو مسجل في محرك أنوار.",
    feet: Object.freeze(feet),
    patternText: feet.map(foot => foot.name).join(" · "),
    related: "العَروض والضرب والزحافات والعلل الخاصة بهذا البحر"
  });
}).filter(Boolean);

function addChoices(items, prompt, offsets) {
  return items.map((item, index) => {
    const choices = [...new Set(offsets.map(offset => items[(index + offset) % items.length]))]
      .map(candidate => Object.freeze({ id: candidate.id, label: candidate.title }));
    return Object.freeze({
      ...item,
      quiz: Object.freeze({
        prompt,
        answerId: item.id,
        choices: Object.freeze(choices)
      })
    });
  });
}

const termChoices = addChoices(TERM_ITEMS, "أي مصطلح يطابق هذا الشرح؟", [0, 4, 9]);
const footChoices = addChoices(FOOT_ITEMS, "أي تفعيلة توافق هذا النمط؟", [0, 2, 5]);
const meterChoices = addChoices(meterItems, "أي بحر يوافق ترتيب التفعيلات المعروض؟", [0, 3, 7]);

export const PROSODY_GLOSSARY_ITEMS = Object.freeze([
  ...termChoices,
  ...footChoices,
  ...meterChoices
]);

export const PROSODY_GLOSSARY_METERS = Object.freeze(meterChoices);
export const PROSODY_GLOSSARY_FEET = Object.freeze(footChoices);

export function getProsodyGlossaryItem(id) {
  return PROSODY_GLOSSARY_ITEMS.find(item => item.id === id) || PROSODY_GLOSSARY_ITEMS[0] || null;
}

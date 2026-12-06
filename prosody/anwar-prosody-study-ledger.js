/**
 * Source-attested prosody study ledger.
 *
 * Entries are concise, page-located paraphrases from the seven approved
 * books only. They are study evidence, not runtime licenses. Every entry
 * remains ineligible for active grammar until cross-book comparison and
 * specialist review are recorded.
 */

export const PROSODY_STUDY_LEDGER_VERSION = "1.0.0";

export const PROSODY_STUDY_BOOK_COVERAGE = Object.freeze([
  { bookId: "mizan-al-dhahab", status: "partially-studied", reviewedSections: ["الطويل", "المديد", "البسيط", "الوافر", "الرجز", "المتدارك", "مصطلحات صور الأبيات"], pending: ["بقية البحور", "القافية", "الزحافات والعلل", "التدريبات كاملة"] },
  { bookId: "ilm-al-arud-wa-alqafiya", status: "partially-studied", reviewedSections: ["الطويل", "المديد", "البسيط", "المنسرح", "الخفيف", "المقتضب", "المجتث", "المتدارك", "التفعيلات والزحافات والعلل والدوائر"], pending: ["استكمال أبواب البحور والشواهد والتدريبات والقافية ومراجعة جميع الصفحات"] },
  { bookId: "ahda-sabil", status: "partially-studied", reviewedSections: ["الكامل"], pending: ["استكمال بقية البحور والزحافات والعلل والقافية والتدريبات"] },
  { bookId: "musiqat-al-shiir", status: "not-yet-ingested", reviewedSections: [], pending: ["استخراج النص والصفحات كاملة ثم المراجعة"] },
  { bookId: "fann-al-taqti-al-shiri", status: "not-yet-ingested", reviewedSections: [], pending: ["استخراج النص والصفحات كاملة ثم المراجعة"] },
  { bookId: "al-kafi-fi-al-arud-wa-alqawafi", status: "text-access-verified-not-yet-studied", reviewedSections: [], pending: ["قراءة 252 صفحة من النص المستخرج آليًا ومقابلة كل قاعدة بالنسخة المصورة"] },
  { bookId: "al-qistas-fi-ilm-al-arud", status: "text-access-verified-not-yet-studied", reviewedSections: [], pending: ["قراءة 144 صفحة من النص المستخرج آليًا ومقابلتها بالنسخة المصورة، ومراجعة اختلاف ترقيم النص البديل ذي 118 صفحة"] }
]);

const clone = value => typeof structuredClone === "function"
  ? structuredClone(value)
  : JSON.parse(JSON.stringify(value));
const ateeq = "https://turath.io/book/11298";
const mizan = "https://mizanalarab.com";

export const PROSODY_STUDY_ENTRIES = Object.freeze([
  {
    id: "ateeq-tawil-base-and-arud-p28",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-page", page: 28, section: "وزن البحر الطويل" },
    topicIds: ["meters", "feet", "positions"],
    meterKey: "tawil",
    claim: "أصل الطويل في كل شطر أربع تفعيلات: فعولن مفاعيلن فعولن مفاعيلن. وتفعيلة العروض لا ترد تامة في العرض الذي يصفه المؤلف؛ يدخلها القبض فتصير مفاعلن.",
    scope: { position: "arud", foot: "mafailun", change: "القبض" },
    sourceUrls: [ateeq + "?page=23"],
    evidence: "المؤلف يعرّف موضع العروض ويذكر حذف الخامس الساكن من مفاعيلن.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "mizan-tawil-arud-paired",
    bookId: "mizan-al-dhahab",
    locator: { type: "chapter", label: "البحر الأول: الطويل" },
    topicIds: ["meters", "positions"],
    meterKey: "tawil",
    claim: "يعرض الهاشمي عروض الطويل على مفاعلن، مع استثناء التصريع، ويذكر لِلضرب صورًا متعددة يلزم التزام الصورة المختارة في القصيدة.",
    scope: { position: "arud-and-darb", change: "صور العروض والضرب" },
    sourceUrls: [mizan + "/bab/1300015"],
    evidence: "خلاصة البحر في فصل الطويل.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-tawil-darb-variation-p28",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-page", page: 28, section: "وزن البحر الطويل" },
    topicIds: ["meters", "positions"],
    meterKey: "tawil",
    claim: "يفصل المؤلف بين العروض والضرب: الضرب قد يرد مقبوضًا أو غير مقبوض بحسب القصيدة، ويلزم ثبات صورة العروض والضرب في أبيات القصيدة وفق المثال المذكور.",
    scope: { position: "darb", change: "القبض أو السلامة" },
    sourceUrls: [ateeq + "?page=23"],
    evidence: "فقرة الضرب في شرح الطويل.",
    reviewStatus: "needs-cross-book-reconciliation",
    runtimeEligible: false
  },
  {
    id: "ateeq-madid-forms-p39",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-page", page: 39, section: "وزن البحر المديد" },
    topicIds: ["meters", "feet", "positions"],
    meterKey: "madid",
    claim: "أصل المديد ست تفعيلات في كل بيت: فاعلاتن فاعلن فاعلاتن في كل شطر. ويعرض المؤلف أكثر من صورة للعروض والضرب، منها الصحيحة والمحذوفة والمقصورة والمخبونة.",
    scope: { position: "arud-and-darb", change: "صور ختامية متعددة" },
    sourceUrls: [ateeq + "?page=36"],
    evidence: "باب المديد وصور أعاريضه وأضربه.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-basit-zihaf-p46-47",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-pages", from: 46, to: 47, section: "أوزان البحر البسيط" },
    topicIds: ["meters", "zihafat", "feet"],
    meterKey: "basit",
    claim: "أصل البسيط أربع تفعيلات في كل شطر: مستفعلن فاعلن مستفعلن فاعلن. يشرح المؤلف الخبن في فاعلن ومستفعلن، والطي في مستفعلن، مع اختلاف صورة التفعيلة الناتجة بحسب التغيير.",
    scope: { position: "hashw", feet: ["mustafilun", "failun"], changes: ["الخبن", "الطي"] },
    sourceUrls: [ateeq + "?page=43"],
    evidence: "باب البسيط وشرح الخبن والطي في التفعيلات.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "mizan-basit-tayy-position",
    bookId: "mizan-al-dhahab",
    locator: { type: "chapter", label: "ملخص بحر البسيط" },
    topicIds: ["meters", "zihafat", "positions"],
    meterKey: "basit",
    claim: "يذكر الهاشمي الخبن في مستفعلن وفاعلن، ويقيّد قبول الطي في مستفعلن بالشطر الأول.",
    scope: { position: "hashw", foot: "mustafilun", change: "الطي", restriction: "قبوله في الشطر الأول بحسب نص المصدر" },
    sourceUrls: [mizan + "/bab/1300019"],
    evidence: "ملخص بحر البسيط والتنبيه على موضع قبول الطي.",
    reviewStatus: "needs-cross-book-reconciliation",
    runtimeEligible: false
  },
  {
    id: "mizan-verse-form-definitions",
    bookId: "mizan-al-dhahab",
    locator: { type: "chapter", label: "المقدمة الثامنة: في البيت وأقسامه" },
    topicIds: ["positions", "poetic-forms"],
    claim: "يميّز المصدر بين التام والوافي والمجزوء والمشطور والمنهوك والمصرّع والمقفّى والمدوّر، ويعرّف صور النقص بحسب الجزء المحذوف من بنية البيت.",
    scope: { forms: ["تام", "وافي", "مجزوء", "مشطور", "منهوك", "مصرع", "مقفى", "مدور"] },
    sourceUrls: [mizan + "/bab/1300011"],
    evidence: "أسئلة الباب وأبياته التعليمية وتعريفات صور البيت.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-munsarih-manhuk-p95",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-page", page: 95, section: "المنسرح المنهوك" },
    topicIds: ["meters", "poetic-forms", "positions"],
    meterKey: "munsarih",
    claim: "يذكر المؤلف استعمال المنسرح تامًا ومنهوكًا، ويصف المنهوك بأنه يأتي على تفعيلتين في البيت: مستفعلن مفعولات، مع بيان صورتين ختاميتين لمفعولات.",
    scope: { form: "منهوك", feetPerVerse: 2, finalFoot: "mafoolatu", changes: ["الوقف", "الكسف"] },
    sourceUrls: ["https://khzanah.com/books/11298?pageIndex=89"],
    evidence: "فقرة أما منهوك المنسرح في باب المنسرح.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-khafif-majzu-p102",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-page", page: 102, section: "مجزوء الخفيف" },
    topicIds: ["meters", "poetic-forms", "zihafat", "positions"],
    meterKey: "khafif",
    claim: "يستعمل مجزوء الخفيف بأربع تفعيلات في البيت، تفعيلتان في كل شطر: فاعلاتن مستفع لن. ويعرض المؤلف صور العروض والضرب ويقيد القصر بالضرب.",
    scope: { form: "مجزوء", feetPerVerse: 4, position: "darb", changes: ["الخبن", "القصر"] },
    sourceUrls: [ateeq],
    evidence: "باب مجزوء الخفيف وجدول أعاريضه وأضربه.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-mujtath-khabn-only-p116",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-page", page: 116, section: "زحاف المجتث" },
    topicIds: ["meters", "zihafat", "positions"],
    meterKey: "mujtath",
    claim: "في حشو المجتث، تفعيلة مستفع لن تقبل الخبن ولا تقبل الطي؛ لأن الحرف الرابع داخل في الوتد المفروق وليس ثاني سبب يجوز حذفه.",
    scope: { position: "hashw", foot: "mustafeilun", allowed: ["الخبن"], prohibited: ["الطي"] },
    sourceUrls: [ateeq],
    evidence: "شرح موضع الفاء في التفعيلة وسبب امتناع الطي.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-muqtadab-form-p110-111",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-pages", from: 110, to: 111, section: "وزن المقتضب وزحافه" },
    topicIds: ["meters", "poetic-forms", "zihafat", "positions"],
    meterKey: "muqtadib",
    claim: "يذكر المؤلف أن المقتضب المستعمل مجزوء، ويعرض الخبن والطي في مفعولات مع عدم الجمع بينهما في الحشو، كما يشرح صورة العروض والضرب.",
    scope: { form: "مجزوء", position: "hashw", foot: "mafoolatu", changes: ["الخبن", "الطي"], mutuallyExclusive: true },
    sourceUrls: [ateeq],
    evidence: "باب المقتضب، ولا سيما فقرة عدم الجمع بين الخبن والطي.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-mutadarik-forms-p130",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-page", page: 130, section: "وزن المتدارك وزحافه" },
    topicIds: ["meters", "feet", "zihafat", "poetic-forms"],
    meterKey: "mutadarik",
    claim: "أصل المتدارك ثماني تفعيلات من فاعلن. ويذكر المصدر الخبن والتشعيث، ويشير إلى شيوع الصور المزاحفة في الحشو.",
    scope: { position: "hashw", foot: "failun", changes: ["الخبن", "التشعيث"] },
    sourceUrls: [ateeq],
    evidence: "باب المتدارك وتدريباته.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ahda-kamil-tam-and-majzu-p40",
    bookId: "ahda-sabil",
    locator: { type: "printed-page", page: 40, section: "البحر الكامل" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat"],
    meterKey: "kamil",
    claim: "أصل الكامل متفاعلن متفاعلن متفاعلن في كل شطر. ويستعمل تامًا ومجزوءًا، وله ثلاث أعاريض وتسعة أضرب؛ ويعرض المصدر للعروض الأولى التامة الصحيحة ثلاثة أضرب، منها الصحيح والمقطوع، وينبه إلى أن الإضمار في مثال الضرب المقطوع زحاف غير لازم.",
    scope: { forms: ["تام", "مجزوء"], position: "arud-and-darb", changes: ["القطع", "الإضمار"], arudCount: 3, darbCount: 9 },
    sourceUrls: ["https://turath.io/book/10860?page=64"],
    evidence: "باب البحر الكامل، ص 40، وفيه أصل التفعيلات وصور الاستعمال وعدد الأعاريض والأضرب.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "mizan-wafir-full-and-majzu-forms",
    bookId: "mizan-al-dhahab",
    locator: { type: "chapter", label: "ملخص بحر الوافر" },
    topicIds: ["meters", "poetic-forms", "positions"],
    meterKey: "wafir",
    claim: "يجوز استعمال الوافر تامًا ومجزوءًا. في التام تكون العروض والضرب على فعولن؛ وفي المجزوء تكون العروض مفاعلتن، ويأتي الضرب مفاعلتن أو مفاعيلن المعصوبة.",
    scope: { forms: ["تام", "مجزوء"], position: "arud-and-darb", changes: ["العصب"], fullForm: "فعولن", majzuArud: "مفاعلتن", majzuDarb: ["مفاعلتن", "مفاعيلن"] },
    sourceUrls: [mizan + "/bab/1300021"],
    evidence: "ملخص بحر الوافر، وفيه يميز المؤلف صراحة بين استعماله التام والمجزوء وصور العروض والضرب.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "mizan-mutadarik-forms",
    bookId: "mizan-al-dhahab",
    locator: { type: "chapter", label: "البحر السادس عشر: المتدارك" },
    topicIds: ["meters", "poetic-forms", "positions"],
    meterKey: "mutadarik",
    claim: "يفصل الهاشمي بين صورة المتدارك التامة وصورة مجزوئه، ويذكر للعروض المجزوءة أضربًا متعددة منها السالم والمرفل والمذال.",
    scope: { forms: ["تام", "مجزوء"], changes: ["الترفيل", "التذييل"] },
    sourceUrls: [mizan + "/bab/1300043"],
    evidence: "باب المتدارك وصور عروضه وأضربه.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-zihaf-definition-p171-174",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-pages", from: 171, to: 174, section: "الزحافات المفردة والمزدوجة" },
    topicIds: ["zihafat", "feet", "foundations"],
    claim: "يربط المصدر الزحاف بمقاطع التفعيلة وبموضع السبب والوتد، ويفصل بين الزحافات المفردة والمزدوجة، ويعرض صور التفعيلات الناتجة لكل تغيير.",
    scope: { rule: "position-sensitive", categories: ["مفرد", "مزدوج"] },
    sourceUrls: [ateeq],
    evidence: "أبواب الخبن والطي والقبض والكف والعقل والزحافات المزدوجة.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-ilal-definition-p181-185",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-pages", from: 181, to: 185, section: "أقسام العلة والعلل الجارية مجرى الزحاف" },
    topicIds: ["ilal", "feet", "positions"],
    claim: "يفصل المصدر أبواب علل النقص والزيادة، ويميز الحذف والقطع والقصر والبتر والحذذ والصلم والوقف والكسف بحسب بنية التفعيلة وموضعها.",
    scope: { rule: "ending-sensitive", categories: ["علل النقص", "علل الزيادة", "علل جارية مجرى الزحاف"] },
    sourceUrls: [ateeq],
    evidence: "أبواب أقسام العلة والعلل الجارية مجرى الزحاف.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-meter-circles-p193-196",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-pages", from: 193, to: 196, section: "دوائر العروض" },
    topicIds: ["foundations", "meters", "feet"],
    claim: "يعرض المصدر تولد أوزان عدد من البحور من الدوائر العروضية، ويبين أن ترتيب الأجزاء في الدائرة يفسر صلات الأوزان دون أن يجعل كل تركيب مهمل بحرًا مستعملًا.",
    scope: { concepts: ["الدوائر", "الأسباب", "الأوتاد", "البحور المهملة"] },
    sourceUrls: [ateeq],
    evidence: "فصول دائرة المختلف والمؤتلف والمجتلب والسريع والمتقارب.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  }
]);

export function getProsodyStudyEntries(filters = {}) {
  return PROSODY_STUDY_ENTRIES
    .filter(entry => !filters.bookId || entry.bookId === filters.bookId)
    .filter(entry => !filters.meterKey || entry.meterKey === filters.meterKey)
    .filter(entry => !filters.topicId || entry.topicIds.includes(filters.topicId))
    .map(clone);
}

export function getProsodyStudyCoverage() {
  return PROSODY_STUDY_BOOK_COVERAGE.map(clone);
}

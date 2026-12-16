/**
 * Source-attested prosody study ledger.
 *
 * Entries are concise, page- or chapter-located paraphrases from the seven
 * approved books only. Transcription cross-checks are explicitly separated
 * from scan verification. Entries are study evidence, not runtime licenses.
 */

export const PROSODY_STUDY_LEDGER_VERSION = "1.15.0";

export const PROSODY_STUDY_BOOK_COVERAGE = Object.freeze([
  { bookId: "mizan-al-dhahab", status: "partially-studied", reviewedSections: ["الطويل", "المديد", "البسيط", "الوافر", "الرجز", "الرمل التام والمجزوء", "المتدارك", "المتقارب: التام والمجزوء (ص 89)", "مصطلحات صور الأبيات", "القافية: الحروف الستة (ص 112)، الحركات (ص 117)، السناد (ص 123-125)"], pending: ["بقية البحور", "استكمال أحكام القافية وأمثلتها وعيوبها المختلف فيها", "الزحافات والعلل", "التدريبات كاملة"] },
  { bookId: "ilm-al-arud-wa-alqafiya", status: "partially-studied", reviewedSections: ["الطويل", "المديد", "البسيط", "المنسرح", "الخفيف", "المقتضب", "المجتث", "المتدارك", "التفعيلات والزحافات والعلل والدوائر", "الكامل", "الرجز", "المتقارب: التام والمجزوء وصور العروض (ص 100)", "المتقارب: الخرم والثلم والثرم (ص 190)", "الرمل التام والمجزوء (ص 80-82)", "القافية: حروفها والروي والردف والتأسيس والوصل والخروج (ص 134-140)"], pending: ["استكمال أبواب البحور والشواهد والتدريبات، وتوسعة مراجعة القافية ومقابلة جميع الصفحات"] },
  { bookId: "ahda-sabil", status: "partially-studied", reviewedSections: ["الطويل", "البسيط", "الوافر", "الكامل", "الرمل التام والمجزوء: صور العروض والضرب والخبن والكف (ص 54-56)", "الخفيف التام والمجزوء: الأعاريض والأضرب والتشعيث (ص 62-63)", "القافية: حروفها وحركاتها (ص 90، 92-97)، السناد (ص 102-105)"], pending: ["استكمال بقية البحور والزحافات والعلل وبقية مسائل القافية والتدريبات"] },
  { bookId: "musiqat-al-shiir", status: "not-yet-ingested", reviewedSections: [], pending: ["استخراج النص والصفحات كاملة ثم المراجعة"] },
  { bookId: "fann-al-taqti-al-shiri", status: "not-yet-ingested", reviewedSections: [], pending: ["استخراج النص والصفحات كاملة ثم المراجعة"] },
  { bookId: "al-kafi-fi-al-arud-wa-alqawafi", status: "text-access-verified-not-yet-studied", reviewedSections: [], pending: ["قراءة 252 صفحة من النص المستخرج آليًا ومقابلة كل قاعدة بالنسخة المصورة"] },
  { bookId: "al-qistas-fi-ilm-al-arud", status: "transcription-cross-checked-scan-pending", reviewedSections: ["أساس الشعر", "تركيب بحور الشعر", "كيفية تقطيع الأبيات", "ألقاب الأبيات وأجزائها", "الطويل", "المديد", "البسيط", "الوافر", "الكامل", "الهزج", "الرجز", "الرمل", "السريع", "المنسرح", "الخفيف", "المضارع", "المقتضب", "المجتث", "المتقارب", "المتقارب: فروع فعولن والثلم والثرم", "المتقارب: المسدس المزاحف — أبتر العروض محذوف الضرب (ص 44)", "الركض"], pending: ["مقابلة مواضع التفريغ النصي بالنسخة المصورة صفحةً صفحة، وتثبيت أرقام الصفحات المطبوعة", "مراجعة جميع أبيات الشواهد والتدريبات والقافية على الصور", "تسوية الخلافات المنقولة بعد قراءة سياقها الكامل"] }
]);

const clone = value => typeof structuredClone === "function"
  ? structuredClone(value)
  : JSON.parse(JSON.stringify(value));
const ateeq = "https://turath.io/book/11298";
const mizan = "https://mizanalarab.com";
const qistas = "https://www.arabic-keyboard.info/books/ar/read-book/القسطاس-في-علم-العروض";
const qistasTranscriptionEvidence = (startLine, endLine) => Object.freeze({
  sourceUrl: qistas,
  sourceKind: "independent-full-text-transcription",
  locator: { type: "web-line-range", startLine, endLine },
  printedPageLocatorEstablished: false,
  scanVerified: false,
  note: "مقابلة مع تفريغ نصي مستقل فقط؛ رقم الصفحة المطبوعة غير مثبت، والنسخة المصورة تظل المرجع النهائي."
});
const ahda = "https://www.arabic-keyboard.info/books/ar/read-book/أهدى-سبيل-إلى-علمي-الخليل";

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
    claim: "أصل المديد ست تفعيلات في كل بيت: فاعلاتن فاعلن فاعلاتن في كل شطر. يصف عتيق هذه الصورة المستعملة بأنها تامة من جهة استيفاء تفعيلاتها الثلاث في الشطر، بينما تصنفه سياسة التجزئة الدائرية المعتمدة في المشروع ضمن البحور واجبة الجزء؛ حُفظ الاصطلاحان منعًا للخلط. ويعرض المؤلف صورًا متعددة للعروض والضرب، منها الصحيحة والمحذوفة والمقصورة والمخبونة.",
    scope: { position: "arud-and-darb", sourceTerm: "تام", projectFormPolicy: "مجزوء واجب الجزء", change: "صور ختامية متعددة" },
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
    claim: "يشرح المؤلف أصل البسيط وزحافات الحشو، ويفصل عروض التام المخبونة وضربيه المخبون والمقطوع، واستثناء تصريع المطلع؛ كما يفصل صور عروض المجزوء وأضربه، ويبين أن المخلع ينشأ من الخبن والقطع معًا في العروض والضرب.",
    scope: { forms: ["تام", "مجزوء", "مخلع"], positions: ["hashw", "arud", "darb"], feet: ["mustafilun", "failun"], changes: ["الخبن", "الطي", "الخبل", "القطع", "التذييل"] },
    sourceUrls: [ateeq + "?page=43"],
    evidence: "باب البحر البسيط: عروض التام وضروبه، تصريع المطلع، عروض المجزوء وأضربه، وبناء المخلع.",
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
    id: "mizan-basit-majzu-cadence",
    bookId: "mizan-al-dhahab",
    locator: { type: "chapter", label: "ملخص بحر البسيط" },
    topicIds: ["meters", "poetic-forms", "cadences"],
    meterKey: "basit",
    claim: "يفصل الهاشمي بين البسيط التام ومجزوئه؛ وفي المجزوء يجعل العروض إما مستفعلن أو مفعولن. إذا كانت العروض مستفعلن جاز الضرب الصحيح أو المذيل مستفعلان أو المقطوع المنقول إلى مفعولن، وإذا كانت العروض مفعولن لزم الضرب مثلها، مع تفضيل الخبن إلى فعولن في الاستعمال.",
    scope: { form: "مجزوء", arud: ["مستفعلن", "مفعولن"], darbAfterSoundArud: ["مستفعلن", "مستفعلان", "مفعولن"], darbAfterMaqtuArud: ["مفعولن"], preference: "الخبن إلى فعولن" },
    sourceUrls: [mizan + "/bab/1300019"],
    evidence: "ملخص بحر البسيط، فقرة صور العروض والضرب في المجزوء.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ahda-basit-forms-and-zihaf",
    bookId: "ahda-sabil",
    locator: { type: "chapter", label: "البحر البسيط" },
    topicIds: ["meters", "poetic-forms", "cadences", "zihafat"],
    meterKey: "basit",
    claim: "يفصل أهدى سبيل البسيط التام ومجزوءه والمخلع؛ ويذكر في المجزوء العروض الصحيحة مستفعلن مع أضرب صحيح ومذيل ومقطوع منقول إلى مفعولن، والعروض المقطوعة مفعولن وضربها مثلها. ويصف الطي في السباعي بأنه صالحًا، والخبل بأنه قبيح.",
    scope: { forms: ["تام", "مجزوء", "مخلع"], changes: ["الخبن", "الطي", "الخبل", "القطع", "التذييل"], aesthetic: { "الطي": "صالح", "الخبل": "قبيح" } },
    sourceUrls: [ahda],
    evidence: "باب البحر البسيط، تفصيل العروض والضرب وملاحظة زحافات الحشو.",
    reviewStatus: "source-attested-pending-specialist-review",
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
    id: "ateeq-khafif-full-forms-p99-100",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-pages", from: 99, to: 100, section: "البحر الخفيف التام" },
    topicIds: ["meters", "positions", "zihafat", "ilal"],
    meterKey: "khafif",
    claim: "يعرض المصدر الخفيف التام على فاعلاتن مستفع لن فاعلاتن، ويجيز الخبن في فاعلاتن ومستفع لن في الحشو والعروض والضرب، ويذكر التشعيث في فاعلاتن بالضرب ويقل في الحشو والعروض، ويذكر الكف في فاعلاتن مع وصفه بالقبح والشذوذ، وينص على امتناع الطي في مستفع لن.",
    scope: { form: "تام", hashw: { failatun: ["الخبن", "الكف", "التشعيث"], mustafeilun: ["الخبن"] }, arud: { failatun: ["الخبن", "الكف", "التشعيث"], tashith: "نادر، ويقيده القسطاس بسياق التصريع" }, darb: { failatun: ["الخبن", "الكف", "التشعيث"] }, prohibited: { mustafeilun: ["الطي", "الخبل"] }, rare: ["الكف في فاعلاتن قبيح شاذ", "التشعيث في الحشو والعروض نادر"] },
    sourceUrls: [ateeq],
    evidence: "باب الخفيف التام، شرح الزحافات والأعاريض والأضرب.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ahda-khafif-full-and-majzu-cadences",
    bookId: "ahda-sabil",
    locator: { type: "printed-pages", from: 62, to: 63, section: "البحر الخفيف" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat", "ilal"],
    meterKey: "khafif",
    claim: "يفصل المصدر ثلاثة أعاريض للخفيف وخمسة أضرب: عروض صحيحة تامة لها ضرب صحيح أو محذوف، وعروض محذوفة لها ضرب محذوف مثلها، وعروض مجزوءة صحيحة لها ضرب صحيح أو مخبون مقصور. ويذكر تشعيث الضرب الأول للعروض الأولى بحذف عين فاعلاتن إلى فالاتن المنقولة إلى مفعولن. كما ينقل صورة أبي العتاهية المجزوءة المخبونة المقصورة على سبيل الإضافة الخاصة، فلا تُعمم ضمن الصور القياسية.",
    scope: {
      forms: ["تام", "مجزوء"],
      full: { arud: ["صحيحة", "محذوفة"], darb: ["صحيح", "محذوف"] },
      majzu: { arud: ["صحيحة"], darb: ["صحيح", "مخبون مقصور"] },
      tashith: { position: "darb", sourceForm: "العروض الأولى الصحيحة" },
      exceptional: "الصورة المنسوبة إلى أبي العتاهية لا تُفعّل قاعدةً عامة."
    },
    sourceUrls: [ahda],
    evidence: "باب البحر الخفيف، ص 62-63: صور الأعاريض والأضرب وتنبيه التشعيث وصورة أبي العتاهية.",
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
    claim: "أصل المتدارك ثماني تفعيلات من فاعلن. ويذكر المصدر الخبن والتشعيث في الحشو، وتفصل أهدى سبيل عروضه التامة الصحيحة وضربها الصحيح، وعروضه المجزوءة الصحيحة وأضربها الثلاثة: الصحيح والمذيل والمخبون المرفل. وتحفظ اختلافات تعليل صورة فعلن في سجل مستقل.",
    scope: { forms: ["تام", "مجزوء"], hashw: { foot: "failun", changes: ["الخبن", "التشعيث"] }, fullCadence: { arud: "صحيحة", darb: "صحيح" }, majzuDarb: ["صحيح", "مذيل", "مخبون مرفل"], causeDispute: ["التشعيث", "القطع", "الإضمار بعد الخبن"] },
    sourceUrls: [ateeq],
    evidence: "باب المتدارك وتدريباته.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ahda-mutadarik-arud-darb-p73",
    bookId: "ahda-sabil",
    locator: { type: "printed-page", page: 73, section: "البحر المتدارك" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat", "ilal"],
    meterKey: "mutadarik",
    claim: "للمتدارك عروضان وأربعة أضرب: عروض تامة صحيحة وضرب مثلها، وعروض مجزوءة صحيحة لها ثلاثة أضرب: الصحيح، والمخبون المرفل، والمذيل. ويذكر المصدر أن صورة فعلن اختلفوا في تعليلها بين التشعيث والقطع والإضمار بعد الخبن، ولا يترتب على الخلاف أثر عملي في الصورة.",
    scope: { forms: ["تام", "مجزوء"], full: { arud: "صحيحة فاعلن", darb: ["صحيح فاعلن"] }, majzu: { arud: "صحيحة فاعلن", darb: ["صحيح فاعلن", "مخبون مرفل فعلاتن", "مذيل فاعلان"] }, causeDispute: ["التشعيث", "القطع", "الإضمار بعد الخبن"] },
    sourceUrls: [ahda],
    evidence: "باب المتدارك، الصفحة المطبوعة 73، تفصيل العروضين والأضرب الأربعة.",
    reviewStatus: "source-attested-pending-cross-book-review",
    runtimeEligible: false
  },
  {
    id: "ahda-wafir-qutuf-and-majzu-forms-p37",
    bookId: "ahda-sabil",
    locator: { type: "printed-page", page: 37, section: "البحر الوافر" },
    topicIds: ["meters", "poetic-forms", "positions", "ilal"],
    meterKey: "wafir",
    claim: "يقرر المصدر أن أصل الوافر ثلاث مفاعلتن في كل شطر، وأن التام يلزم قطف عروضه. وفي مجزوئه تكون العروض صحيحة ويجوز دخول العصب عليها، ويظهر العصب في الحشو، وللضرب صورتان: صحيح ومعصوب. ويذكر المصدر أن العصب قد يدخل جميع التفعيلات، مع بقاء التزام صورة الضرب في القصيدة.",
    scope: { forms: ["تام", "مجزوء"], arud: ["مقطوفة", "مجزوءة صحيحة مع جواز العصب"], majzu: { hashw: ["العصب"], arud: ["العصب"], darb: ["صحيح", "معصوب"] }, fullArudAfterQatf: "فعولن", changes: ["القطف", "العصب"] },
    sourceUrls: [ahda],
    evidence: "باب الوافر، الصفحة المطبوعة 37، وشرح أصل التفعيلات والعروضين والأضرب.",
    reviewStatus: "source-attested-pending-cross-book-review",
    runtimeEligible: false
  },
  {
    id: "ahda-kamil-tam-and-majzu-p40",
    bookId: "ahda-sabil",
    locator: { type: "printed-page", page: 40, section: "البحر الكامل" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat"],
    meterKey: "kamil",
    claim: "أصل الكامل متفاعلن متفاعلن متفاعلن في كل شطر، ويستعمل تامًا ومجزوءًا، وله في صورته التامة ثلاث أعاريض وتسعة أضرب. وفي مجزوئه تبقى تفعيلتان في كل شطر؛ عروضه صحيحة، وضربه أربعة أوجه: صحيح ومقطوع ومذيل ومرفل. يذكر المؤلف زحافات الكامل الثلاثة: الإضمار الحسن والوقص الصالح والخزل القبيح، ويفصل صور الضرب المذيل والمرفل، ويثبت جواز الزيادة في مجزوء الكامل، مع إبقاء اجتماع زحافات الحشو مع هذين الضربين خارج التفعيل الآلي حتى يرد نص صريح في الكتب المعتمدة. ويؤكد عتيق جواز الإضمار في العروض والضرب الصحيحين، ووروده مع القطع في الضرب المقطوع؛ أما الوقص والخزل فلا ننقلهما إلى العروض أو الضرب الصحيح دون شاهد موضعي صريح.",
    scope: { forms: ["تام", "مجزوء"], majzu: { feetPerHemistich: 2, arud: "صحيحة، والإضمار موثق فيها من عتيق", darb: ["صحيح", "مقطوع", "مذيل", "مرفل"], hashwChanges: ["الإضمار", "الوقص", "الخزل"], arudChanges: ["الإضمار"], soundDarbChanges: ["الإضمار"], mudhayyalAndMurafalChanges: ["الزيادة بالتذييل أو الترفيل", "الإضمار الموثق"], maqtuDarbChanges: ["الإضمار مع القطع"], arudCount: 1, darbCount: 4 }, position: "hashw-arud-darb", changes: ["الإضمار", "الوقص", "الخزل", "القطع", "التذييل", "الترفيل"] },
    sourceUrls: ["https://turath.io/book/10860?page=64"],
    evidence: "باب البحر الكامل، ص 40، وفيه أصل التفعيلات وصور الاستعمال وعدد الأعاريض والأضرب.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-kamil-majzu-cadences-p61",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-page", page: 61, section: "مجزوء الكامل" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat", "ilal"],
    meterKey: "kamil",
    claim: "يحدد عتيق لمجزوء الكامل عروضًا واحدة صحيحة وأربعة أضرب: الصحيح والمقطوع والمذيل والمرفل. وينص على جواز الإضمار في العروض والضرب الصحيحين، كما يذكر الإضمار مع القطع في الضرب المقطوع.",
    scope: { form: "مجزوء", feetPerHemistich: 2, arud: ["صحيحة", "صحيحة مضمرة"], darb: ["صحيح", "صحيح مضمر", "مقطوع", "مقطوع مضمر", "مذيل", "مرفل"], idmarPositions: ["arud", "sound-darb", "maqtu-darb"] },
    sourceUrls: ["https://khzanah.com/books/11298?pageIndex=74"],
    evidence: "باب مجزوء الكامل، الصفحة المطبوعة 61؛ جدول العروض والضرب والملاحظة الخاصة بالإضمار في العروض والضرب الصحيح والضرب المقطوع.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "qistas-foundations-causes-and-pegs",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"فصل أساس الشعر"},
    topicIds: ["foundations","feet"],
    
    claim: "يبني المصدر التفعيلات على الأسباب الخفيفة والثقيلة والأوتاد المجموعة والمفروقة، ويفرق بينها بحسب ترتيب المتحركات والسواكن، لا بمجرد أسماء التفعيلات.",
    scope: {"concepts":["سبب خفيف","سبب ثقيل","وتد مجموع","وتد مفروق","فاصلة صغرى","فاصلة كبرى"]},
    sourceUrls: [qistas],
    evidence: "فصل أساس الشعر وتعريف مكونات التفعيلة.",    transcriptionEvidence: qistasTranscriptionEvidence(58, 66),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-meter-composition",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"فصل تركيب بحور الشعر"},
    topicIds: ["foundations","meters","poetic-forms"],
    
    claim: "يعرض المصدر طرائق تركيب البحور من الأجزاء: تكرار الجزء الواحد أو إقران الأجزاء، وينبه ضمن أمثلته إلى بحور مستعملة وأخرى مهملة؛ فلا يكفي توليد تركيب وزني للحكم بأنه بحر مستعمل.",
    scope: {"concepts":["تركيب البحور","البحور المستعملة","البحور المهملة"]},
    sourceUrls: [qistas],
    evidence: "فصل تركيب بحور الشعر.",    transcriptionEvidence: qistasTranscriptionEvidence(89, 96),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-scan-by-pronunciation",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"فصل كيفية تقطيع الأبيات"},
    topicIds: ["foundations","scansion"],
    
    claim: "يوجب المصدر اتباع اللفظ المنطوق لا اصطلاح الرسم؛ فيثبت ما ينطق من التنوين والإدغام وحروف الإطلاق، ويسقط ما لا ينطق به في الوصل.",
    scope: {"rule":"phonetic-not-orthographic","include":["التنوين","الإدغام","واو الإطلاق","ألف الإطلاق","ياء الإطلاق"],"omit":["ألف الوصل في الدرج","ما لا يلفظ"]},
    sourceUrls: [qistas],
    evidence: "فصل كيفية تقطيع الأبيات.",    transcriptionEvidence: qistasTranscriptionEvidence(98, 100),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-verse-forms",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"ألقاب الأبيات وأجزائها"},
    topicIds: ["poetic-forms","positions"],
    
    claim: "يميز المصدر بين التام والوافي والمجزوء والمنهوك والمشطور بحسب مقدار ما يستوفيه المصراع من أجزائه وما يسقط من الجزء الأخير أو من أجزاء المصراع.",
    scope: {"forms":["تام","وافٍ","مجزوء","منهوك","مشطور","مخلع"],"relatedTerms":["المراقبة","المعاقبة"]},
    sourceUrls: [qistas],
    evidence: "تعريف ألقاب الأبيات قبل شواهد البحور.",    transcriptionEvidence: qistasTranscriptionEvidence(112, 123),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-tawil-arud-and-darb",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"البحر الطويل"},
    topicIds: ["meters","positions","zihafat","ilal"],
    meterKey: "tawil",
    claim: "يقرر المصدر للطويل عروضًا واحدة مقبوضة وثلاثة أضرب: سالمًا ومقبوضًا ومحذوفًا، وينبه إلى أن فعولن الواقعة قبل الضرب المحذوف قلما تأتي إلا مقبوضة. والأصل عنده منع الحذف في سائر الأجزاء إلا في عروض التصريع، لكنه ينقل رواية للمفضل في وقوعه بعروض بيت غير مصرع؛ لذلك لا يصح تحويل العبارة إلى منع مطلق بلا تسجيل الاستثناء المنقول.",
    scope: {"position":"arud-and-darb","arud":"مقبوضة","darb":["سالم","مقبوض","محذوف"],"precedingFootBeforeDeletedDarb":"غالبًا مقبوضة","restriction":"الأصل المنع خارج عروض التصريع مع استثناء منقول عن المفضل يحتاج إلى مراجعة الرواية"},
    sourceUrls: [qistas],
    evidence: "باب الطويل وشواهده.",    transcriptionEvidence: qistasTranscriptionEvidence(126, 129),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "ateeq-tawil-hashw-zihafat-p29",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-page", page: 29, section: "حشو البيت في بحر الطويل" },
    topicIds: ["meters", "positions", "zihafat"],
    meterKey: "tawil",
    claim: "يجوز في حشو الطويل قبض فعولن فتصير فعولُ، ويجوز قبض مفاعيلن فتصير مفاعلن، كما يرد كف مفاعيلن فتصير مفاعيلُ. هذه تغييرات حشو اختيارية لا تلزم بقية التفعيلات أو الأبيات، ولا يجتمع القبض والكف في تفعيلة واحدة.",
    scope: { position: "hashw", feet: ["فعولن", "مفاعيلن"], changes: ["القبض", "الكف"], combination: "يمتنع اجتماع القبض والكف في التفعيلة الواحدة" },
    sourceUrls: ["https://khzanah.com/books/11298?pageIndex=74"],
    evidence: "باب حشو الطويل، الصفحة المطبوعة 29؛ يشرح عتيق قبض فعولن في الحشو، وتؤيد خلاصة أهدى سبيل جواز القبض والكف في مفاعيلن.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ahda-tawil-hashw-zihafat",
    bookId: "ahda-sabil",
    locator: { type: "chapter", label: "البحر الطويل — زحافات الحشو" },
    topicIds: ["meters", "positions", "zihafat"],
    meterKey: "tawil",
    claim: "يجيز أهدى سبيل القبض في فعولن في جميع مواضعها، والقبض والكف في مفاعيلن الواقعة في الحشو، ويمنع اجتماع القبض والكف في التفعيلة الواحدة.",
    scope: { position: "hashw", feet: ["فعولن", "مفاعيلن"], changes: ["القبض", "الكف"], combination: "لا يجتمع القبض والكف" },
    sourceUrls: ["https://turath.io/book/10860", "https://www.arabic-keyboard.info/books/ar/read-book/أهدى-سبيل-إلى-علمي-الخليل"],
    evidence: "باب البحر الطويل، فقرة أحكام الحشو والزحافات.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "qistas-madid-mahdhuf-arud-abtar-darb-p106",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: { type: "printed-page", page: 106, section: "البحر المديد — المحذوف العروض أبتر الضرب" },
    topicIds: ["meters", "poetic-forms", "positions", "ilal", "feet"],
    meterKey: "madid",
    claim: "يسوق القسطاس شاهد «إنما الذلفاء ياقوتة / أخرجت من كيس دهقان» تحت عنوان المحذوف العروض أبتر الضرب، ويضبط تفعيلاته: في الصدر فاعلاتن فاعلن فاعلن، وفي العجز فاعلاتن فاعلن فعلن. وهذا شاهد مباشر على اقتران حذف العروض ببتر الضرب في المديد المسدس.",
    scope: {
      form: "مسدس",
      cadencePair: { arud: "الحذف", darb: "البتر" },
      sadrFeet: ["فاعلاتن", "فاعلن", "فاعلن"],
      ajuzFeet: ["فاعلاتن", "فاعلن", "فَعْلُنْ"]
    },
    sourceUrls: [
      "https://arabic-keyboard.info/books/ar/read-book/القسطاس-في-علم-العروض",
      "https://mc.dlib.nyu.edu/files/books/nyu_aco000260/nyu_aco000260_lo.pdf#page=122"
    ],
    evidence: "باب المديد، الصفحة المطبوعة 106: عنوان «المحذوف العروض أبتر الضرب» والشاهد المذكور. النص الإلكتروني المستقل يؤيد الموضع؛ لم تكتمل بعد المقابلة البصرية للنسخة المصورة.",
    transcriptionEvidence: {
      sourceUrl: qistas,
      sourceKind: "independent-full-text-transcription",
      locator: { type: "web-line-range", startLine: 132, endLine: 133 },
      scanUrl: "https://mc.dlib.nyu.edu/files/books/nyu_aco000260/nyu_aco000260_lo.pdf#page=122",
      scanVerified: false,
      printedPageLocatorEstablished: false,
      note: "تفريغ النص المستقل يحدد الشاهد؛ إحالة الصفحة المطبوعة 106 مسجلة في locator الرئيسي، لكن المقابلة البصرية للنسخة المصورة لم تكتمل."
    },
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-madid-structures",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"البحر المديد"},
    topicIds: ["meters","poetic-forms","positions"],
    meterKey: "madid",
    claim: "يفصل المصدر بين بناء المديد المربع والمسدس، ويعرض في المسدس صورًا متعددة للعروض والضرب تشمل الحذف والقصر والبتر والخبن.",
    scope: {"forms":["مربع","مسدس"],"changes":["الحذف","القصر","البتر","الخبن"]},
    sourceUrls: [qistas],
    evidence: "باب المديد وشواهده.",    transcriptionEvidence: qistasTranscriptionEvidence(132, 133),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-basit-forms",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"البحر البسيط"},
    topicIds: ["meters","poetic-forms","zihafat"],
    meterKey: "basit",
    claim: "يصرح التفريغ في تفصيل باب البسيط ببنائه المثمن والمسدس، ويصف المسدس بأنه المخلّع، ثم يسوق صورًا للخبن والطي والخبل وصور العروض والضرب. ويظهر قبل هذا التفصيل مقطع بعنوان المربع، لكن اتصال ذلك المقطع بالبسيط يحتاج إلى مقابلة صورة الطبعة، فلا يثبت هنا بوصفه صورة ثالثة للبحر.",
    scope: {"forms":["مثمن","مسدس"],"changes":["الخبن","الطي","الخبل","القطع","الإذالة"],"unresolvedHeading":"موضع فقرة المربع في التفريغ قبل تفصيل البسيط يحتاج إلى مقابلة الصورة"},
    sourceUrls: [qistas],
    evidence: "باب البسيط وشواهده.",    transcriptionEvidence: qistasTranscriptionEvidence(134, 144),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-wafir-hashw-and-endings",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: { type: "printed-page", page: 76, section: "الوافر، المربع والضرب" },
    topicIds: ["meters","positions","zihafat","ilal"],
    meterKey: "wafir",
    claim: "يعرض المصدر الوافر مسدسًا ومربعًا. في المسدس السالم تكون العروض والضرب مقطوفين ولا يجيز الزحاف في فعولن، كما يسوق شواهد لصور الحشو المزاحفة: العصب والعقل والنقص والعضب والأقصم والأجم والأعقص. وفي المربع يثبت نصًا مجيء القطف في الضرب بشاهد مستقل؛ فيحفظ هذا الوجه بوصفه استثناءً خاصًا بالمربع، لا ترخيصًا عامًا لكل صور المجزوء.",
    scope: {
      forms: ["مسدس", "مربع"],
      full: { ending: "العروض والضرب مقطوفان في الصورة السالمة", prohibition: "لا زحاف في فعولن" },
      square: { darb: ["سالم", "معصوب", "مقطوف بشاهد خاص"] },
      hashwChanges: ["العصب", "العقل", "النقص", "العضب", "الأقصم", "الأجم", "الأعقص"]
    },
    sourceUrls: [qistas, "https://www.islamarchive.cc/ketab_content/5287/p-76"],
    evidence: "طبعة مكتبة المعارف، تحقيق فخر الدين قباوة، ص76؛ يثبت النص المرقم بحسب المطبوع عبارة «وقد جاء القطف في ضرب المربع»، ويتبعها شاهد «بكيت، وما يرد لك البكاء على الحزين؟». هذا شاهد خاص بضرب المربع، لا قاعدة عامة لكل صور الوافر.",
    transcriptionEvidence: qistasTranscriptionEvidence(145, 150),
    reviewStatus: "source-attested-rare-contextual",
    runtimeEligible: false
  },
  {
    id: "qistas-kamil-structures",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"البحر الكامل"},
    topicIds: ["meters","poetic-forms","positions"],
    meterKey: "kamil",
    claim: "يعرض القسطاس الكامل في بناء المسدس والمربع، ويورد في ضرب المربع صورًا مسماة صراحة: موقوص مذيل، ومخزول مذيل، وموقوص مرفل، ومخزول مرفل، إلى جانب المضمر المذيل والمرفل. تثبت هذه الشواهد اجتماع الوقص أو الخزل مع علة الزيادة في ضرب مجزوء الكامل، ولا تُعمم على العروض أو الكامل التام المسدس.",
    scope: {"forms":["مسدس","مربع"],"changes":["الإضمار","القطع","الحذذ","الوقص","الخزل"],"majzuSquareDarb":["موقوص مذيل","مخزول مذيل","موقوص مرفل","مخزول مرفل","مضمر مذيل","مضمر مرفل"],"compoundChangePosition":"darb-only","notTransferredTo":["arud","full-kamil-musaddas"]},
    sourceUrls: [qistas],
    evidence: "باب الكامل وشواهده.",    transcriptionEvidence: qistasTranscriptionEvidence(151, 159),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-rajaz-four-forms",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"بحر الرجز"},
    topicIds: ["meters","poetic-forms","zihafat"],
    meterKey: "rajaz",
    claim: "يفصل التفريغ النصي للقسطاس أربعة أبنية للرجز: المسدس، والمربع، والمشطور، والمنهوك، مع أمثلة مستقلة لكل بناء. في المسدس يذكر السالم، والمقطوع الضرب، ثم صور الخبن والطي والخبل. وفي المربع يذكر السالم، وطي العروض والضرب، والخبل. وفي المشطور يذكر صورة سالمة ينسب عدم عدّها شعرًا إلى الخليل، ثم المخبون والمطوي والمخبول والمقطوع والمكبول. ويذكر في المنهوك السالم والمخبون والمطوي. ويعرّف المكبول في أصل مستفعلن بأنه المخبون المقطوع: متفعلْ، ويرده إلى فعولن. لم تقابل صفحات هذا الباب بالنسخة المصورة بعد؛ لذلك تحفظ هذه المادة شاهدًا للدراسة ولا تنفرد بترخيص آلي.",
    scope: {
      forms: ["مسدس (تام)", "مربع (مجزوء)", "مشطور", "منهوك"],
      tam: { cadences: ["صحيح", "مقطوع الضرب"], zihafat: ["الخبن", "الطي", "الخبل"] },
      majzu: { cadences: ["صحيح", "مطوي العروض والضرب", "مخبول"] },
      mashṭur: {
        feetPerBayt: 3,
        inputShape: "single-line",
        cadences: ["سالم مختلف فيه", "مخبون", "مطوي", "مخبول", "مقطوع", "مكبول"],
        makbul: { name: "المكبول", combination: ["الخبن", "القطع"], patternName: "متفعلْ", equivalence: "فعولن" },
        runtimeEnabled: false
      },
      manhuk: { feetPerBayt: 2, feetPerHemistich: 1, cadences: ["سالم", "مخبون", "مطوي"] },
      changes: ["الخبن", "الطي", "الخبل", "القطع", "الكبل"],
      dispute: "حكم المشطور السالم منسوب إلى الخليل في النقل، وليس إجماعًا؛ مقابلة الصورة المطبوعة معلقة"
    },
    sourceUrls: [qistas],
    evidence: "باب الرجز وشواهده.",    transcriptionEvidence: qistasTranscriptionEvidence(166, 171),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "mizan-rajaz-full-and-majzu-cadences",
    bookId: "mizan-al-dhahab",
    locator: { type: "chapter", label: "البحر السابع: الرجز" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat", "ilal"],
    meterKey: "rajaz",
    claim: "يعرض الهاشمي أربعة أبنية للرجز: التام المسدس، والمجزوء المربع، والمشطور، والمنهوك. ويقرر أربع أعاريض وخمسة أضرب: للعروض التامة الصحيحة ضربان، صحيح ومقطوع؛ وللمجزوءة الصحيحة ضرب واحد مثلها؛ وللمشطورة ضرب هو عينها؛ وللمنهوكة ضرب هو عينها. وتؤكد منظومة الباب هذا العدد وتعرض أمثلة التقطيع للأبنية الأربعة.",
    scope: {
      forms: ["تام", "مجزوء", "مشطور", "منهوك"],
      arudCount: 4,
      darbCount: 5,
      tam: { feetPerBayt: 6, arud: "صحيحة مستفعلن", darb: ["صحيح مستفعلن", "مقطوع مستفعلْ"] },
      majzu: { feetPerBayt: 4, feetPerHemistich: 2, arud: "صحيحة مستفعلن", darb: "صحيح مستفعلن" },
      mashṭur: { feetPerBayt: 3, inputShape: "single-line", arudEqualsDarb: true },
      manhuk: { feetPerBayt: 2, feetPerHemistich: 1, arudEqualsDarb: true },
      overlap: "قد يشتبه مجزوء الرجز بمجزوء الكامل المضمر؛ يُحسم من مجموع القصيدة بظهور متفاعلن على أصلها أو صورة خاصة بالكامل."
    },
    sourceUrls: [mizan + "/bab/1300026"],
    evidence: "باب البحر السابع: الرجز؛ يذكر أربع أعاريض وخمسة أضرب، ويعرض التام والمجزوء والمشطور والمنهوك وأمثلتها.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ateeq-rajaz-zihafat-and-forms-p72-73",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-pages", from: 72, to: 73, section: "البحر السابع: الرجز" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat", "ilal"],
    meterKey: "rajaz",
    claim: "يقرر عتيق أن الرجز أكثر البحور زحافًا واختصارًا، ويذكر الخبن والطي والخبل، وينبه إلى ندرة الخبل في جميع التفعيلات وأن دخوله في تفعيلة قد يصاحبه سلامة أخرى أو زحاف واحد في تفعيلة أخرى. ويقسمه إلى تام ومختصر: المجزوء أربع تفاعيل، والمشطور ثلاث، والمنهوك تفعيلتان. وللرجز التام عروض صحيحة وضرب صحيح أو مقطوع؛ وللمجزوء عروض وضرب صحيحان مع جواز زحافهما.",
    scope: {
      forms: ["تام", "مجزوء", "مشطور", "منهوك"],
      zihafat: ["الخبن", "الطي", "الخبل"],
      tam: { feetPerBayt: 6, arud: "صحيحة", darb: ["صحيح", "مقطوع"] },
      majzu: { feetPerBayt: 4, feetPerHemistich: 2, arud: "صحيحة", darb: "صحيح", endingsMayTakeRajazZihaf: true },
      mashṭur: { feetPerBayt: 3, inputShape: "single-line", pairedHemistichRuntime: false },
      manhuk: { feetPerBayt: 2, feetPerHemistich: 1 },
      khablUsage: "لا يعمم الخبل على جميع التفعيلات؛ يراعى تعويض النقص في بقية التفعيلات وفق شرح المؤلف."
    },
    sourceUrls: ["https://khzanah.com/books/11298?pageIndex=68", "https://khzanah.com/books/11298?pageIndex=69"],
    evidence: "باب الرجز، الصفحتان المطبوعتان 72 و73؛ أصل الزحافات، أنواع الاختصار، عروض التام وضربه، وصور المجزوء والمشطور والمنهوك.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "mizan-ramal-full-and-majzu-cadences",
    bookId: "mizan-al-dhahab",
    locator: { type: "chapter", label: "البحر الثامن: الرمل" },
    topicIds: ["meters", "poetic-forms", "positions", "ilal"],
    meterKey: "ramal",
    claim: "يقرر المصدر أن الرمل ست تفعيلات: ثلاث في كل شطر. في التام عروضه محذوفة فاعلن، وأضربه ثلاثة: صحيح فاعلاتن، ومقصور فاعلان، ومحذوف فاعلن. وفي المجزوء عروضه صحيحة فاعلاتن، وأضربه مسبغ فاعلاتان، وصحيح فاعلاتن، ومحذوف فاعلن. يورد المصدر شاهد المتنبي على تصريع المطلع بالعروض الصحيحة مع الضرب الصحيح.",
    scope: {
      full: {
        feetPerHemistich: 3,
        arud: ["الحذف"],
        tasriArud: ["سالمة"],
        darb: ["سالمة", "القصر", "الحذف"]
      },
      majzu: {
        feetPerHemistich: 2,
        arud: ["سالمة"],
        darb: ["التسبيغ", "سالمة", "الحذف"]
      }
    },
    sourceUrls: ["https://mizanalarab.com/bab/1300027"],
    evidence: "باب البحر الثامن: الرمل؛ فقرات وزن البحر، صور عروض التام وأضربه، صور المجزوء، وشاهد مطلع المتنبي.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "qistas-ramal-structures",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"البحر الرمل"},
    topicIds: ["meters","poetic-forms","positions","zihafat"],
    meterKey: "ramal",
    claim: "يعرض المصدر الرمل في بناء مسدس ومربع، ويفصل صور التام عن المربع. في المسدس التام يورد العروض المحذوفة وضروبها المحذوف والمقصور والصحيح، ويذكر الخبن والكف والشكل في الشواهد المزاحفة؛ وتبقى مقابلة هذه المواضع بالصور الأصلية لازمة قبل رفع حالة التحقق.",
    scope: {"forms":["مسدس تام","مربع مجزوء"],"full":{"arud":["الحذف"],"darb":["الحذف","القصر","سالمة"]},"changes":["الخبن","الكف","الشكل"]},
    sourceUrls: [qistas],
    evidence: "باب الرمل وشواهده.",    transcriptionEvidence: qistasTranscriptionEvidence(174, 180),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-sari-position-restrictions",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"البحر السريع"},
    topicIds: ["meters","positions","zihafat","ilal"],
    meterKey: "saree",
    claim: "يعرض المصدر السريع مسدسًا ومشطورًا، ويفصل صور الطي والكشف والوقف والخبن بحسب موضع العروض والضرب، وينص في هذا الباب على منع الخبن في فاعلن وفاعلان.",
    scope: {"forms":["مسدس","مشطور"],"position":"hashw-and-endings","prohibited":{"foot":["فاعلن","فاعلان"],"change":"الخبن"},"changes":["الطي","الكشف","الوقف"]},
    sourceUrls: [qistas],
    evidence: "باب السريع وشواهده.",    transcriptionEvidence: qistasTranscriptionEvidence(181, 189),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "ahda-khafif-muaqaba-between-middle-and-final",
    bookId: "ahda-sabil",
    locator: { type: "chapter", label: "البحر الخفيف — المعاقبة" },
    topicIds: ["meters", "positions", "zihafat"],
    meterKey: "khafif",
    claim: "يقرر المصدر معاقبة نون مستفع لن في التفعيلة الوسطى مع ألف فاعلاتن في التفعيلة الأخيرة؛ إذا حذفت إحداهما وجب بقاء الأخرى، وهو مثال للمعاقبة بين تفعيلتين متجاورتين.",
    scope: { form: "تام", relation: "نون مستفع لن في الموضع الثاني مع ألف فاعلاتن في الموضع الثالث", mode: "at-most-one-deletion", changes: ["الكف", "الخبن"] },
    sourceUrls: [ahda],
    evidence: "باب الخفيف، فقرة المعاقبة بين جزأين متجاورين.",
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-khafif-no-tayy-in-mustafeilun",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"البحر الخفيف"},
    topicIds: ["meters","positions","zihafat","ilal"],
    meterKey: "khafif",
    claim: "يقرر المصدر في الخفيف المعاقبة بين نون فاعلاتن وسين مستفع لن، وينص على عدم جواز الطي أو الخبل في مستفع لن، ويجعل التشعيث في الضرب أو عروض البيت المصرع. كما يمنع كف فاعلاتن الواقعة قبل ضرب هو فعولن؛ وهي قيود موضعية لا يجوز تعميمها على سائر المواضع.",
    scope: {"position":"hashw-and-endings","relation":"المعاقبة بين نون فاعلاتن وسين مستفع لن","foot":"مستفع لن","prohibited":["الطي","الخبل"],"allowed":"التشعيث في الضرب أو عروض المصرع فقط","additionalProhibition":"كف فاعلاتن الواقعة قبل الضرب الذي هو فعولن"},
    sourceUrls: [qistas],
    evidence: "باب الخفيف وشواهده.",    transcriptionEvidence: qistasTranscriptionEvidence(196, 201),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-mujtath-majzu-and-allowed-changes",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"البحر المجتث"},
    topicIds: ["meters","poetic-forms","positions","zihafat"],
    meterKey: "mujtath",
    claim: "يصف المصدر المجتث بأنه مجزوء في بنائه، ويعرض الصحيح والمزاحف، ويذكر الخبن والكف والشكل، والمعاقبة بين سابع مستفع لن وثاني فاعلاتن، مع نقل خلاف في بعض صور الكف.",
    scope: {"form":"مجزوء","changes":["الخبن","الكف","الشكل"],"relation":"المعاقبة بين سابع مستفع لن وثاني فاعلاتن","dispute":"خلاف في كف فاعلاتن عند سلامة مستفع لن"},
    sourceUrls: [qistas],
    evidence: "باب المجتث وشواهده.",    transcriptionEvidence: qistasTranscriptionEvidence(210, 214),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-mutaqarib-qabd-dispute",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"البحر المتقارب"},
    topicIds: ["meters","positions","zihafat","ilal"],
    meterKey: "mutaqarib",
    claim: "يعرض المصدر المتقارب التام والمجزوء، ويحدد للتام عروضًا صحيحة تقبل القبض أو الحذف وأربعة أضرب: الصحيح والمحذوف والمقصور والأبتر. وللمسدس المزاحف يورد العروض المحذوفة مع الضرب المحذوف أو الأبتر، ثم يذكر صورة خاصة أبتر العروض محذوف الضرب. وينقل خلاف القبض في التفعيلة السابقة للضرب المحذوف أو الأبتر؛ يعتمد المحرك منع الخليل افتراضيًا.",
    scope: {"forms":["تام","مجزوء/مسدس"],"fullArud":["صحيح","مقبوض","محذوف"],"fullDarb":["صحيح","محذوف","مقصور","أبتر"],"majzuPairs":[["محذوف","محذوف"],["محذوف","أبتر"],["أبتر","محذوف: صورة خاصة في المسدس المزاحف"]],"changes":["القبض","الحذف","القصر","البتر"],"dispute":"الخليل يمنع قبض ما قبل الضرب المحذوف أو الأبتر، وغيره يجيزه"},
    sourceUrls: [qistas],
    evidence: "باب المتقارب وشواهده.",    transcriptionEvidence: qistasTranscriptionEvidence(215, 220),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-mutaqarib-majzu-abtar-arud-mahdhuf-darb",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: { type: "printed-page", page: 44, section: "المتقارب — المسدس المزاحف" },
    topicIds: ["meters", "poetic-forms", "positions", "ilal"],
    meterKey: "mutaqarib",
    claim: "بعد صورة المسدس السالم ذات العروض والضرب المحذوفين، يورد القسطاس في المسدس المزاحف شاهدًا آخر ويصرح بأن عروضه أبتر وضربه محذوف. هذه صورة خاصة مقيدة بهذا الاقتران، وليست ترخيصًا بجمع البتر في العروض والضرب.",
    scope: { form: "مجزوء/مسدس", cadencePair: { arud: "البتر (فعْ)", darb: "الحذف (فعَلْ)" }, restriction: "لا يقرن الضرب الأبتر بهذه العروض في الترخيص الحالي" },
    sourceUrls: [qistas],
    evidence: "القسطاس في علم العروض، باب المتقارب، الصفحة المطبوعة 44: المسدس المزاحف — أبتر العروض محذوف الضرب.",
    transcriptionEvidence: qistasTranscriptionEvidence(215, 220),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-mutaqarib-kharm-thalm-tharm",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: { type: "printed-page", page: 32, section: "فروع فعولن: الثلم والثرم" },
    topicIds: ["meters", "positions", "zihafat", "ilal"],
    meterKey: "mutaqarib",
    claim: "يفصل المصدر صورتَي الخرم في فعولن: خرم السالمة يسمى الثلم، فتصير عولن وترد إلى فعلن؛ وخرم المقبوضة يسمى الثرم، فتصير عول. وهما اسمان لصورتين مخصوصتين من الخرم، لا ترخيص عام بتغيير أي تفعيلة.",
    scope: { forms: ["تام", "مجزوء"], foot: "فعولن", position: ["first-foot-of-sadr", "first-foot-of-ibtida"], changes: ["الثلم", "الثرم"], thalm: "خرم فعولن السالمة: عولن", tharm: "خرم فعولن المقبوضة: عول", restriction: "أول تفعيلة فقط؛ الصدر هو الأصل، والإدخال في الابتداء منقول عن بعضهم" },
    sourceUrls: ["https://ablibrary.net/book_content/b/18608/32?lang=ar"],
    evidence: "القسطاس في علم العروض، صفحة 32، تفريع فعولن وشرح الثلم والثرم.",
    transcriptionEvidence: qistasTranscriptionEvidence(215, 220),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "ateeq-mutaqarib-kharm-opening",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-page", page: 190, section: "الخرم في فعولن" },
    topicIds: ["meters", "positions", "zihafat", "ilal"],
    meterKey: "mutaqarib",
    claim: "يعرّف المصدر الخرم بإسقاط أول متحرك من الوتد المجموع في أول البيت، ويذكر المتقارب ضمن البحور التي يدخلها. فإذا وقع في فعولن السالمة صارت عولن وتنقل إلى فعلن؛ ويخص المثال موضع الصدر، فلا يعمم على بقية التفاعيل، مع حفظ ما ينقله القسطاس من خلاف في الابتداء.",
    scope: { form: ["تام", "مجزوء"], foot: "فعولن", position: "first-foot-of-first-hemistich", change: "الثلم", rawOutput: "عولن", normalizedOutput: "فعلن", restriction: "صدر المصراع الأول" },
    sourceUrls: ["https://www.islamarchive.cc/ketab_content/812/p-190"],
    evidence: "علم العروض والقافية، عبد العزيز عتيق، الصفحة المطبوعة 190، باب الخرم.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "qistas-rakd-mutadarik-alias",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: {"type":"chapter","label":"الركض"},
    topicIds: ["meters","poetic-forms","zihafat"],
    meterKey: "mutadarik",
    claim: "يسمي المصدر الركض بالمحدث أيضًا، ويصف بناءه بالمثمن، ويذكر وروده مخبونًا أو مقطوعًا.",
    scope: {"alias":["الركض","المحدث"],"form":"مثمن","changes":["الخبن","القطع"]},
    sourceUrls: [qistas],
    evidence: "باب الركض في ختام شواهد البحور.",    transcriptionEvidence: qistasTranscriptionEvidence(221, 225),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },

  {
    id: "qistas-hazaj-majzu-and-qabd-position",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: { type: "chapter", label: "الهزج" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat"],
    meterKey: "hazaj",
    claim: "ينص المصدر على أن الهزج لا يستعمل إلا مجزوءًا، وأن القبض يجوز في الصدر والابتداء دون العروض والضرب، ثم ينقل عن الزجاج أنه إذا ورد لم يستنكر؛ لذلك تسجل الرواية بوصفها خلافًا لا ترخيصًا مطلقًا.",
    scope: { form: "مجزوء", change: "القبض", allowedPositions: ["الصدر", "الابتداء"], excludedPositions: ["العروض", "الضرب"], dispute: "الزجاج لا يستنكر وروده" },
    sourceUrls: [qistas],
    evidence: "باب الهزج وشواهده؛ يحدد موضع القبض ثم ينقل قول الزجاج.",
    transcriptionEvidence: qistasTranscriptionEvidence(160, 165),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-munsarih-buildings-and-khabl-position",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: { type: "chapter", label: "المنسرح" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat"],
    meterKey: "munsarih",
    claim: "يعرض المصدر المنسرح في بناء مسدس ومثنى، ويذكر الخبن والطي والخبل في الشواهد، ثم يقيد الخبل بألا يقع في العروض أو الضرب؛ فلا يكفي رصد صورة مخبولة لإجازتها في التفعيلة الختامية.",
    scope: { forms: ["مسدس", "مثنى"], changes: ["الخبن", "الطي", "الخبل"], prohibitedPositions: ["العروض", "الضرب"] },
    sourceUrls: [qistas],
    evidence: "باب المنسرح وشواهده، مع التصريح بأن الخبل لا يجوز في العروض والضرب.",
    transcriptionEvidence: qistasTranscriptionEvidence(190, 195),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-mudari-majzu-muraqaba-and-kaf",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: { type: "chapter", label: "المضارع" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat"],
    meterKey: "mudari",
    claim: "يذكر المصدر أن المضارع لم يأت في البناء إلا مجزوءًا، وعلى المراقبة بين ياء مفاعيلن ونونها، ويقيد الكف في فاع لاتن بالعروض وحدها.",
    scope: { form: "مجزوء", relation: "مراقبة بين ياء مفاعيلن ونونها", change: "الكف", allowedPosition: "العروض فقط في فاع لاتن" },
    sourceUrls: [qistas],
    evidence: "باب المضارع وشواهده، وفيه قيد موضع الكف.",
    transcriptionEvidence: qistasTranscriptionEvidence(202, 206),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "qistas-muqtadib-majzu-and-muraqaba",
    bookId: "al-qistas-fi-ilm-al-arud",
    locator: { type: "chapter", label: "المقتضب" },
    topicIds: ["meters", "poetic-forms", "positions"],
    meterKey: "muqtadib",
    claim: "يقرر المصدر أن المقتضب لم يأت في البناء إلا مجزوءًا، وعلى المراقبة بين فاء مفعولات وواوها، ويعرض أمثلة لصور الطي والخبن في الصدر والابتداء والعروض والضرب.",
    scope: { form: "مجزوء", relation: "مراقبة بين فاء مفعولات وواوها", positionsShown: ["الصدر", "الابتداء", "العروض", "الضرب"] },
    sourceUrls: [qistas],
    evidence: "باب المقتضب وشواهده.",
    transcriptionEvidence: qistasTranscriptionEvidence(207, 209),
    reviewStatus: "source-attested-pending-scan-cross-check",
    runtimeEligible: false
  },
  {
    id: "mizan-muqtadib-final-tayy",
    bookId: "mizan-al-dhahab",
    locator: { type: "chapter", label: "البحر المقتضب، العروض والضرب" },
    topicIds: ["meters", "positions", "zihafat"],
    meterKey: "muqtadib",
    claim: "يقرر المصدر أن عروض المقتضب مطوية على مفتعلن، وأن ضربها مثلها؛ لذلك يلزم الطي في التفعيلة الختامية في الصدر والعجز.",
    scope: { form: "مجزوء", positions: ["arud", "darb"], foot: "mustafilun", requiredChange: "الطي" },
    sourceUrls: ["https://www.safahat.org/books/50259706/1.2/"],
    evidence: "باب المقتضب: نص العروض المطوية والضرب المماثل لها.",
    reviewStatus: "source-attested-pending-scan-cross-check",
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
    id: "ateeq-wafir-tam-and-majzu-cadences-p55-57",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-pages", from: 55, to: 57, section: "البحر الرابع: الوافر" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat", "ilal"],
    meterKey: "wafir",
    claim: "يفصل عتيق الوافر التام عن مجزوئه: يرد القطف إلى العروض والضرب في التام فتحول مفاعلتن إلى فعولن، ويجعل العصب زحاف حشو الوافر؛ وفي المجزوء يجيز العصب في الحشو والعروض، ويجعل الضرب صحيحًا أو معصوبًا مع لزوم صورة واحدة في القصيدة.",
    scope: {
      forms: ["تام", "مجزوء"],
      full: { arud: "مقطوفة فعولن", darb: "مقطوف فعولن" },
      hashw: ["العصب"],
      majzu: { arud: ["صحيحة", "معصوبة"], darb: ["صحيح", "معصوب"] }
    },
    sourceUrls: ["https://turath.io/book/11298?page=54"],
    evidence: "البحر الرابع: الوافر، ص55–57؛ يشرح وزن التام والقطف، ثم مجزوء الوافر وعروضه وضربه والعصب، مع أمثلة الصحيح والمعصوب.",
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
  },
  {
    id: "ateeq-ramal-full-and-majzu-p80-82",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-pages", from: 80, to: 82, section: "البحر الثامن: الرمل" },
    topicIds: ["meters", "poetic-forms", "positions", "ilal"],
    meterKey: "ramal",
    claim: "يقرر المصدر أن الرمل يستعمل تامًا ومجزوءًا. العروض القياسية في التام محذوفة فاعلن، ولها ثلاثة أضرب: محذوف فاعلن، ومقصور فاعلاتْ، وصحيح فاعلاتن. يذكر المصدر أن العروض قد تأتي صحيحة مع الضرب الصحيح في تصريع المطلع. وللمجزوء عروض صحيحة وثلاثة أضرب: صحيح، ومسبغ فاعلاتان، ومحذوف فاعلن.",
    scope: {
      full: {
        feetPerHemistich: 3,
        arud: ["الحذف"],
        tasriArud: ["سالمة"],
        darb: ["الحذف", "القصر", "سالمة"]
      },
      majzu: {
        feetPerHemistich: 2,
        arud: ["سالمة"],
        darb: ["سالمة", "التسبيغ", "الحذف"]
      }
    },
    sourceUrls: ["https://turath.io/book/11298?page=78", "https://turath.io/book/11298?page=79", "https://turath.io/book/11298?page=80"],
    evidence: "الباب الثامن: الرمل، ص 80-82 من ترقيم الطبعة الظاهر في صفحات النص؛ يبين العروض المحذوفة وأضرب التام الثلاثة، وتصريع المطلع، وأضرب المجزوء الثلاثة.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ahda-ramal-full-and-majzu-cadences",
    bookId: "ahda-sabil",
    locator: { type: "printed-pages", from: 54, to: 56, section: "بحر الرمل: عروض التام وأضربه وزحافاته، ودخول الخبن والكف" },
    topicIds: ["meters", "poetic-forms", "positions", "zihafat", "ilal"],
    meterKey: "ramal",
    claim: "يقرر أهدى سبيل أن الرمل يأتي تامًا ومجزوءًا. في التام يعرض العروض المحذوفة، ويورد مثالًا لعروض محذوفة مخبونة على فَعِلُنْ، وأضربًا محذوفة ومقصورة وصحيحة. كما ينص على دخول الخبن في جميع أجزاء الرمل، بما فيها الضرب، وعلى أن الكف لا يدخل الضرب مطلقًا. والعروض الصحيحة لا تثبت إلا في تصريع المطلع مع ضرب صحيح.",
    scope: {
      forms: ["تام", "مجزوء"],
      full: {
        feetPerHemistich: 3,
        arud: ["الحذف", "الحذف والخبن"],
        tasriArud: ["سالمة"],
        darb: ["الحذف", "القصر", "القصر والخبن", "سالمة", "الخبن", "الحذف والخبن"]
      },
      hashw: ["الخبن", "الكف", "الشكل"],
      restrictions: [
        "الخبن يدخل جميع أجزاء الرمل بما فيها الضرب",
        "الكف لا يدخل الضرب",
        "العروض الصحيحة في التام للتصريع فقط",
        "العروض المحذوفة المخبونة توافقها صورة الضرب المحذوف المخبون"
      ]
    },
    sourceUrls: ["https://www.arabic-keyboard.info/books/ar/read-book/أهدى-سبيل-إلى-علمي-الخليل"],
    evidence: "باب الرمل، ص 54-56 في ترقيم الطبعة الظاهر في تراث: أمثلة العروض المحذوفة، وأضرب التام الصحيح والمحذوف والمقصور، ودخول الخبن في جميع أجزاء الرمل، ومنع الكف من الضرب مطلقًا؛ ويذكر الحذف والخبن في العروض والشاهد المقابل.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },

  {
    id: "mizan-qafiya-six-letters-p112",
    bookId: "mizan-al-dhahab",
    locator: { type: "printed-page", page: 112, section: "في حروف القافية الستة" },
    topicIds: ["qafiya", "rawi", "wasl", "khurooj", "radif", "taasis", "dakhil"],
    claim: "يسرد المصدر حروف القافية الستة: الروي والوصل والخروج والردف والتأسيس والدخيل، ويجعل الروي عماد القافية، ويفصل بين الحروف السابقة له وما يتولد بعده من وصل وخروج.",
    scope: { elements: ["الروي", "الوصل", "الخروج", "الردف", "التأسيس", "الدخيل"], principle: "تعيين موضع الروي قبل تصنيف بقية الحروف" },
    sourceUrls: ["https://www.waqfeya.net/books/%D9%85%D9%8A%D8%B2%D8%A7%D9%86-%D8%A7%D9%84%D8%B0%D9%87%D8%A8-%D9%81%D9%8A-%D8%B5%D9%86%D8%A7%D8%B9%D8%A9-%D8%A7%D9%84%D8%B9%D8%B1%D8%A8-%D8%AA-%D8%B9%D8%B7%D9%8A%D8%A9-1f24f5c0c8974f5f8598cc81d218b41e"],
    evidence: "ميزان الذهب في صناعة شعر العرب، باب القافية، ص 112؛ قوبلت صورة الصفحة وعبارات تعريف الحروف.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "mizan-qafiya-six-movements-p117",
    bookId: "mizan-al-dhahab",
    locator: { type: "printed-page", page: 117, section: "في حركات القافية" },
    topicIds: ["qafiya", "rawi", "movements"],
    claim: "يعرض المصدر حركات القافية الست: المجرى والنفاذ والحذو والإشباع والرس والتوجيه، ويميز مواضع كل حركة بحسب حرف القافية الذي تتعلق به.",
    scope: { movements: ["المجرى", "النفاذ", "الحذو", "الإشباع", "الرس", "التوجيه"] },
    sourceUrls: ["https://www.waqfeya.net/books/%D9%85%D9%8A%D8%B2%D8%A7%D9%86-%D8%A7%D9%84%D8%B0%D9%87%D8%A8-%D9%81%D9%8A-%D8%B5%D9%86%D8%A7%D8%B9%D8%A9-%D8%A7%D9%84%D8%B9%D8%B1%D8%A8-%D8%AA-%D8%B9%D8%B7%D9%8A%D8%A9-1f24f5c0c8974f5f8598cc81d218b41e"],
    evidence: "ميزان الذهب، باب حركات القافية، ص 117؛ لا تُستنتج حركة غير ظاهرة من الرسم المجرد.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "mizan-qafiya-sanad-p123-125",
    bookId: "mizan-al-dhahab",
    locator: { type: "printed-pages", from: 123, to: 125, section: "في السناد وأنواعه الخمسة" },
    topicIds: ["qafiya", "sanad", "radif", "taasis", "dakhil", "movements"],
    claim: "يفصل المصدر خمسة أنواع للسناد: الردف والتأسيس والإشباع والحذو والتوجيه. وفي صياغة الحذو في هذا الموضع يربط الحركة بالحرف قبل الروي المطلق، وهو نطاق ينبغي حفظه كما ورد وعدم تسويته تلقائيًا مع صياغة أهدى سبيل التي تربط الحذو بما قبل الردف.",
    scope: { sanad: ["سناد الردف", "سناد التأسيس", "سناد الإشباع", "سناد الحذو", "سناد التوجيه"], hadhwScope: "صياغة موضعية قبل الروي المطلق في هذا الموضع؛ تقارن بنص الباب الآخر ولا تدمج" },
    sourceUrls: ["https://www.waqfeya.net/books/%D9%85%D9%8A%D8%B2%D8%A7%D9%86-%D8%A7%D9%84%D8%B0%D9%87%D8%A8-%D9%81%D9%8A-%D8%B5%D9%86%D8%A7%D8%B9%D8%A9-%D8%A7%D9%84%D8%B9%D8%B1%D8%A8-%D8%AA-%D8%B9%D8%B7%D9%8A%D8%A9-1f24f5c0c8974f5f8598cc81d218b41e"],
    evidence: "ميزان الذهب، باب السناد، ص 123-125؛ سُجل اختلاف نطاق الحذو للمراجعة المقارنة.",
    reviewStatus: "needs-cross-book-reconciliation",
    runtimeEligible: false
  },
  {
    id: "ahda-qafiya-letters-p90-95",
    bookId: "ahda-sabil",
    locator: { type: "printed-pages", from: 90, to: 95, section: "علم القافية: تعريفها وحروفها" },
    topicIds: ["qafiya", "rawi", "wasl", "khurooj", "radif", "taasis", "dakhil"],
    claim: "يشرح المصدر تعريف القافية وحروفها، ويبين أن الروي لا يُعيَّن بمجرد النظر إلى آخر حرف في كل صورة؛ فقد تكون حروف المد أو الهاء أو التاء المربوطة ذات وظائف تتوقف على النطق والبنية، كما يفرق بين الروي والوصل والخروج والردف والتأسيس والدخيل.",
    scope: { elements: ["الروي", "الوصل", "الخروج", "الردف", "التأسيس", "الدخيل"], caution: "الحروف المحتملة لا تصنف من الرسم وحده عند غياب القرينة الصوتية أو الصرفية" },
    sourceUrls: ["https://turath.io/book/10860?page=133"],
    evidence: "أهدى سبيل إلى علمي الخليل، طبعة خفاجي، ص 90 و92-95؛ النص مستخرج آليًا لكن صورة الصفحة هي المعتمدة.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ahda-qafiya-movements-p97",
    bookId: "ahda-sabil",
    locator: { type: "printed-page", page: 97, section: "حركات القافية" },
    topicIds: ["qafiya", "rawi", "movements"],
    claim: "يفصل المصدر حركات القافية الست: المجرى حركة الروي المطلق، والنفاذ حركة هاء الوصل، والحذو حركة ما قبل الردف، والإشباع حركة الدخيل، والرس حركة ما قبل ألف التأسيس، والتوجيه حركة ما قبل الروي المقيد.",
    scope: { movements: ["المجرى", "النفاذ", "الحذو", "الإشباع", "الرس", "التوجيه"], positions: { "المجرى": "الروي المطلق", "النفاذ": "هاء الوصل", "الحذو": "ما قبل الردف", "الإشباع": "الدخيل", "الرس": "ما قبل ألف التأسيس", "التوجيه": "ما قبل الروي المقيد" } },
    sourceUrls: ["https://turath.io/book/10860?page=138"],
    evidence: "أهدى سبيل، طبعة خفاجي، ص 97؛ مواضع الحركات كما نص عليها المؤلف.",
    reviewStatus: "source-attested-pending-specialist-review",
    runtimeEligible: false
  },
  {
    id: "ahda-qafiya-sanad-p104-105",
    bookId: "ahda-sabil",
    locator: { type: "printed-pages", from: 104, to: 105, section: "السناد وأنواعه" },
    topicIds: ["qafiya", "sanad", "radif", "taasis", "dakhil", "movements"],
    claim: "يفصل المصدر سناد الردف والتأسيس والإشباع والحذو والتوجيه؛ ويعرّف الحذو باختلاف حركة الحرف قبل الردف، والتوجيه باختلاف حركة الحرف قبل الروي المقيد. كما يذكر أن الحكم على بعض صور السناد يتأثر باختلاف الرواية أو المذهب.",
    scope: { sanad: ["سناد الردف", "سناد التأسيس", "سناد الإشباع", "سناد الحذو", "سناد التوجيه"], hadhwScope: "حركة ما قبل الردف", tawjihScope: "حركة ما قبل الروي المقيد", caution: "لا يحكم بعيب أو جواز مطلق قبل فحص الرواية والموضع" },
    sourceUrls: ["https://turath.io/book/10860?page=145"],
    evidence: "أهدى سبيل، طبعة خفاجي، ص 104-105؛ تفصيل السناد وتنبيه اختلاف الحكم.",
    reviewStatus: "needs-cross-book-reconciliation",
    runtimeEligible: false
  },
  {
    id: "ateeq-qafiya-structure-p134-140",
    bookId: "ilm-al-arud-wa-alqafiya",
    locator: { type: "printed-pages", from: 134, to: 140, section: "باب القافية" },
    topicIds: ["qafiya", "rawi", "wasl", "khurooj", "radif", "taasis", "dakhil", "movements"],
    claim: "يعرض المصدر بنية القافية وحروفها، ويشرح الروي وحركته، ويميز ما يتصل به من وصل وخروج وردف وتأسيس ودخيل. وينبه إلى أن بعض الحروف الأخيرة المكتوبة قد تدل في الأداء على حركة ما قبلها أو تكون من بنية أخرى، فلا تُعتمد آليًا رويًا بمجرد الرسم.",
    scope: { elements: ["الروي", "الوصل", "الخروج", "الردف", "التأسيس", "الدخيل"], rawiMovement: ["متحرك", "ساكن"], caution: "ضبط الأداء وبنية الكلمة يسبقان تعيين وظيفة الحرف الأخير" },
    sourceUrls: ["https://turath.io/book/11298?page=136"],
    evidence: "علم العروض والقافية، عبد العزيز عتيق، ص 134-140؛ تمت مراجعة صفحات القافية من نسخة القراءة المصورة/المقروءة، وتظل صورة الطبعة مقدمة عند اختلاف النص المستخرج.",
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

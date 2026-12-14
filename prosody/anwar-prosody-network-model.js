import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";
import {
  ORIGINAL_PROSODY_METER_KEYS,
  PROSODY_GAME_COMPONENTS
} from "./anwar-prosody-game-atlas.js";

function requirePattern(value, context) {
  const pattern = String(value ?? "");
  if (!/^[01]+$/u.test(pattern)) {
    throw new Error("نمط رمزي غير صالح في بيانات " + context + ".");
  }
  return pattern;
}

function footName(key) {
  const foot = FOOT_CATALOG[key];
  const name = foot?.vocalized || foot?.name;
  if (typeof name !== "string" || !name.trim()) {
    throw new Error("تفعيلة غير معروفة في فهرس المحرك: " + key);
  }
  return name;
}

const toSymbolText = pattern => requirePattern(pattern, "الرموز").replace(/1/gu, "/");
const meterByKey = new Map(METER_CATALOG.map(item => [item.key, item]));

if (meterByKey.size !== METER_CATALOG.length) {
  throw new Error("معرّفات البحور والصور المكررة في فهرس المحرك.");
}

const meterItems = ORIGINAL_PROSODY_METER_KEYS.map(key => {
  const base = meterByKey.get(key);
  if (!base || !Array.isArray(base.feet) || !base.feet.length) {
    throw new Error("بيانات البحر الأساسية ناقصة من فهرس العروض: " + key);
  }
  if (typeof base.name !== "string" || !base.name.trim()) {
    throw new Error("اسم البحر الأساسي ناقص من فهرس العروض: " + key);
  }

  const forms = METER_CATALOG
    .filter(item => item.key === key || item.key.startsWith(key + "-"))
    .map(item => {
      if (!Array.isArray(item.feet) || !item.feet.length) {
        throw new Error("تسلسل تفعيلات صورة البحر ناقص: " + item.key);
      }
      const label = item.form || (item.key === key
        ? "الصورة الأساس — غير موسومة في الفهرس"
        : item.name || item.key);
      return Object.freeze({
        id: item.key,
        label,
        feet: Object.freeze(item.feet.map(footName))
      });
    });

  if (!forms.some(form => form.id === key)) {
    throw new Error("الصورة الأساس غير موجودة ضمن صور البحر: " + key);
  }

  return Object.freeze({
    id: key,
    name: base.name,
    feet: Object.freeze(base.feet.map(footName)),
    footKeys: Object.freeze([...base.feet]),
    forms: Object.freeze(forms),
    description: "التسلسل الأساس المسجل لهذا البحر؛ وتظهر صور الفهرس الأخرى عند فتح المربع."
  });
});

const footItems = Object.entries(FOOT_CATALOG).map(([key, foot]) => {
  const pattern = requirePattern(foot.pattern, "التفعيلة " + key);
  return Object.freeze({
    id: key,
    name: footName(key),
    plainName: foot.name,
    pattern,
    symbols: Object.freeze(toSymbolText(pattern).split("")),
    endingUnit: foot.endingUnit || "",
    segmentation: foot.segmentation || null,
    description: "رمز التفعيلة الأساس كما هو مسجل في فهرس المحرك."
  });
});

const symbolsByPattern = new Map();
for (const foot of footItems) {
  const current = symbolsByPattern.get(foot.pattern) || [];
  current.push(foot);
  symbolsByPattern.set(foot.pattern, current);
}

const symbolItems = [...symbolsByPattern.entries()]
  .sort((a, b) => a[0].localeCompare(b[0]))
  .map(([pattern, feet]) => Object.freeze({
    id: "symbol-" + pattern,
    pattern,
    symbols: Object.freeze(toSymbolText(pattern).split("")),
    footKeys: Object.freeze(feet.map(item => item.id)),
    names: Object.freeze(feet.map(item => item.name)),
    label: feet.map(item => item.name).join(" / "),
    description: feet.length > 1
      ? "هذا الرمز مشترك بين أكثر من تسمية في الفهرس؛ لذلك يعرضها النظام معًا ولا يفترض جوابًا واحدًا."
      : "مجموعة الرمز الخاصة بهذه التفعيلة."
  }));

const symbolGroupByPattern = new Map(symbolItems.map(item => [item.pattern, item]));

const componentItems = PROSODY_GAME_COMPONENTS.map(item => {
  if (!Array.isArray(item.pattern) || !item.pattern.length) {
    throw new Error("بنية عروضية ناقصة في سجل اللعبة: " + item.id);
  }
  const pattern = item.pattern.join("");
  if (!/^[\/0]+$/u.test(pattern)) {
    throw new Error("رمز بنية عروضية غير صالح: " + item.id);
  }
  return Object.freeze({
    id: item.id,
    name: item.title,
    family: item.family,
    pattern,
    symbols: Object.freeze([...item.pattern]),
    description: item.description
  });
});

export const PROSODY_NETWORKS = Object.freeze({
  meters: Object.freeze({
    id: "meters",
    title: "شبكة البحور",
    subtitle: "ستة عشر بحرًا؛ يظهر في كل مربع تسلسل تفعيلاته الأساس.",
    countLabel: "بحرًا",
    items: Object.freeze(meterItems)
  }),
  feet: Object.freeze({
    id: "feet",
    title: "شبكة التفعيلات",
    subtitle: "التفعيلات العشر بأسمائها وصورها الرمزية.",
    countLabel: "تفعيلة",
    items: Object.freeze(footItems)
  }),
  symbols: Object.freeze({
    id: "symbols",
    title: "شبكة رموز التفعيلات",
    subtitle: "كل نمط رمزي مرة واحدة؛ والتسميات المتطابقة تبقى مجتمعة.",
    countLabel: "نمطًا",
    items: Object.freeze(symbolItems)
  }),
  components: Object.freeze({
    id: "components",
    title: "شبكة الأسباب والأوتاد والفواصل",
    subtitle: "الوحدات الإيقاعية الست كما هي معرفة في سجل اللعبة.",
    countLabel: "وحدة",
    items: Object.freeze(componentItems)
  })
});

function resolveIndex(random, length) {
  if (typeof random !== "function") {
    throw new TypeError("مولّد الاختيار العشوائي يجب أن يكون دالة.");
  }
  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError("لا يمكن الاختيار من مجموعة فارغة.");
  }
  const value = Number(random());
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError("يجب أن يعيد مولّد الاختيار قيمة بين صفر وأقل من واحد.");
  }
  return Math.floor(value * length);
}

function shuffled(items, random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = resolveIndex(random, index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function getFootSymbolGroup(footKey) {
  const foot = FOOT_CATALOG[footKey];
  if (!foot) throw new Error("تفعيلة غير موجودة في فهرس المحرك: " + footKey);
  const pattern = requirePattern(foot.pattern, "التفعيلة " + footKey);
  const group = symbolGroupByPattern.get(pattern);
  if (!group) throw new Error("لم يُنشأ نمط رمزي للتفعيلة: " + footKey);
  return group;
}

function makeChoices(pool, correctId, random, limit = 4) {
  const poolIds = pool.map(item => item.id);
  if (new Set(poolIds).size !== poolIds.length) {
    throw new Error("تكررت معرّفات خيارات الإجابة داخل بنك السؤال.");
  }
  if (pool.length < 2) throw new Error("لا تكفي عناصر البنك لبناء اختيارات غير ملتبسة.");
  const correct = pool.find(item => item.id === correctId);
  if (!correct) throw new Error("تعذر العثور على الإجابة الصحيحة في شبكة البيانات: " + correctId);

  const distractors = shuffled(pool.filter(item => item.id !== correctId), random)
    .slice(0, Math.max(0, limit - 1));
  const choices = shuffled([correct, ...distractors], random).map(item => Object.freeze({
    id: item.id,
    label: item.label || item.name,
    pattern: item.pattern || "",
    symbols: item.symbols || []
  }));
  if (choices.filter(item => item.id === correctId).length !== 1) {
    throw new Error("يجب أن تظهر الإجابة الصحيحة مرة واحدة بالضبط.");
  }
  return Object.freeze(choices);
}

function footGroupChoice(item) {
  return {
    id: item.id,
    label: item.label,
    pattern: item.pattern,
    symbols: item.symbols
  };
}

function buildMeterQuestion(meter, random) {
  const position = resolveIndex(random, meter.footKeys.length);
  const correctFootKey = meter.footKeys[position];
  const correctGroup = getFootSymbolGroup(correctFootKey);
  const targetPattern = requirePattern(FOOT_CATALOG[correctFootKey].pattern, "موضع البحر");

  const sequence = meter.footKeys.map((key, index) => Object.freeze({
    footKey: key,
    label: index === position ? "؟" : footName(key),
    missing: index === position
  }));
  const choices = makeChoices(
    PROSODY_NETWORKS.symbols.items.map(footGroupChoice),
    correctGroup.id,
    random
  );

  // This question asks for the symbol group at the missing position, not for
  // a unique spelling where two catalog feet deliberately share one pattern.
  return Object.freeze({
    id: "meter-hole:" + meter.id + ":" + position,
    networkId: "meters",
    targetId: meter.id,
    targetFootKey: correctFootKey,
    targetPosition: position,
    kind: "meter-hole",
    prompt: "اختر النمط الرمزي الذي يملأ الموضع الناقص.",
    detail: "الموضع " + (position + 1).toLocaleString("ar") + " من " +
      meter.footKeys.length.toLocaleString("ar") +
      ". إذا اشترك أكثر من اسم تفعيلة في الرمز نفسه فستظهر التسميات معًا.",
    stimulus: Object.freeze({ meterName: meter.name, sequence: Object.freeze(sequence) }),
    choices,
    correctId: correctGroup.id,
    explanation: "التفعيلة المسجلة في هذا الموضع هي " + footName(correctFootKey) +
      ". النمط الرمزي المطلوب هو " + correctGroup.label + " (" +
      toSymbolText(targetPattern) + ")."
  });
}

function buildFootQuestion(foot, random) {
  const correctGroup = getFootSymbolGroup(foot.id);
  const choices = makeChoices(
    PROSODY_NETWORKS.symbols.items.map(footGroupChoice),
    correctGroup.id,
    random
  );
  return Object.freeze({
    id: "foot-pattern:" + foot.id,
    networkId: "feet",
    targetId: foot.id,
    kind: "foot-pattern",
    prompt: "اختر النمط الرمزي المطابق لهذه التفعيلة.",
    detail: "يُختبر النمط الصوتي؛ وإذا اشتركت تسميتان في الرمز فستظهران ضمن مجموعة واحدة.",
    stimulus: Object.freeze({ title: foot.name, subtitle: "ما تسلسل المتحرك والساكن؟" }),
    choices,
    correctId: correctGroup.id,
    explanation: "رمز " + foot.name + " هو " + toSymbolText(foot.pattern) + "." +
      (correctGroup.names.length > 1
        ? " ويشترك هذا النمط مع: " + correctGroup.names.filter(name => name !== foot.name).join(" / ") + "."
        : "")
  });
}

function buildSymbolQuestion(item, random) {
  const choices = makeChoices(
    PROSODY_NETWORKS.symbols.items.map(footGroupChoice),
    item.id,
    random
  );
  return Object.freeze({
    id: "symbol-names:" + item.id,
    networkId: "symbols",
    targetId: item.id,
    kind: "symbol-names",
    prompt: "أي مجموعة من التفعيلات تقابل هذا الرمز؟",
    detail: "التسميات ذات الرمز نفسه تظهر في مجموعة واحدة لتجنب تعدد الإجابات الصحيحة.",
    stimulus: Object.freeze({ pattern: item.pattern, symbols: item.symbols }),
    choices,
    correctId: item.id,
    explanation: "هذا النمط هو " + item.label + "."
  });
}

function buildComponentQuestion(item, random) {
  const choices = makeChoices(
    componentItems.map(component => ({
      id: component.id,
      label: component.name,
      pattern: component.pattern,
      symbols: component.symbols
    })),
    item.id,
    random
  );
  return Object.freeze({
    id: "component-name:" + item.id,
    networkId: "components",
    targetId: item.id,
    kind: "component-name",
    prompt: "ما اسم الوحدة العروضية التي يعبّر عنها هذا الرمز؟",
    detail: "ميّز بين السبب والوتد والفاصلة من ترتيب الحركات والسواكن.",
    stimulus: Object.freeze({ pattern: item.pattern, symbols: item.symbols }),
    choices,
    correctId: item.id,
    explanation: item.name + ": " + item.description
  });
}

export function getProsodyNetwork(networkId) {
  return Object.hasOwn(PROSODY_NETWORKS, networkId) ? PROSODY_NETWORKS[networkId] : null;
}

export function createProsodyNetworkQuestion(networkId, targetId = null, random = Math.random) {
  const network = getProsodyNetwork(networkId);
  if (!network) throw new Error("شبكة عروضية غير معروفة: " + networkId);
  const candidates = targetId === null
    ? network.items
    : network.items.filter(item => item.id === targetId);
  if (!candidates.length) throw new Error("العنصر المطلوب غير موجود في الشبكة: " + targetId);
  const target = candidates[resolveIndex(random, candidates.length)];

  if (networkId === "meters") return buildMeterQuestion(target, random);
  if (networkId === "feet") return buildFootQuestion(target, random);
  if (networkId === "symbols") return buildSymbolQuestion(target, random);
  return buildComponentQuestion(target, random);
}

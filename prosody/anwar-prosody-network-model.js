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
    endingUnitId: foot.endingUnit ? foot.endingUnit.replaceAll("_", "-") : "",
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


const componentItemsById = new Map(componentItems.map(item => [item.id, item]));
const footItemsById = new Map(footItems.map(item => [item.id, item]));
const meterItemsById = new Map(meterItems.map(item => [item.id, item]));
const symbolItemsById = new Map(symbolItems.map(item => [item.id, item]));
const meterOccurrencesByFoot = new Map(footItems.map(item => [item.id, []]));

for (const meter of meterItems) {
  meter.footKeys.forEach((footKey, position) => {
    const occurrences = meterOccurrencesByFoot.get(footKey);
    if (!occurrences) throw new Error("تفعيلة البحر غير موجودة في شبكة التفعيلات: " + footKey);
    occurrences.push(Object.freeze({ meterId: meter.id, position }));
  });
}

for (const foot of footItems) {
  if (foot.endingUnitId && !componentItemsById.has(foot.endingUnitId)) {
    throw new Error("الوحدة الختامية المسجلة لا تطابق وحدة بنائية معروفة: " + foot.id);
  }
}

function relationTarget(networkId, targetId, detail = "") {
  const network = PROSODY_NETWORKS[networkId];
  const target = network?.items.find(item => item.id === targetId);
  if (!target) throw new Error("رابط شبكة يشير إلى عنصر غير موجود: " + networkId + "/" + targetId);
  return Object.freeze({
    networkId,
    targetId,
    label: target.name || target.label,
    detail,
    pattern: target.pattern || ""
  });
}

function relationGroup(id, title, description, items) {
  return Object.freeze({
    id,
    title,
    description,
    items: Object.freeze(items)
  });
}

function uniqueRelations(items) {
  const seen = new Set();
  return items.filter(item => {
    const key = item.networkId + ":" + item.targetId;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Return only relationships explicitly supported by the app's catalogs:
 * meter -> ordered feet, foot -> exact symbol group, and foot -> the
 * catalog's declared ending unit. An ending-unit link is not a full foot
 * decomposition and is labeled accordingly in the UI.
 */
export function getProsodyNetworkRelations(networkId, targetId) {
  const network = PROSODY_NETWORKS[networkId];
  const sourceItem = network?.items.find(item => item.id === targetId);
  if (!sourceItem) return null;

  const source = Object.freeze({
    networkId,
    targetId,
    label: sourceItem.name || sourceItem.label
  });
  const groups = [];

  if (networkId === "meters") {
    const feet = sourceItem.footKeys.map((footKey, position) => {
      const foot = footItemsById.get(footKey);
      return relationTarget("feet", footKey, "الموضع " + (position + 1).toLocaleString("ar") + " في التسلسل الأساس.");
    });
    groups.push(relationGroup(
      "meter-feet",
      "تفعيلات البحر بالترتيب",
      "هذا هو تسلسل التفعيلات المسجل للصورة الأساس، مع حفظ ترتيب المواضع.",
      feet
    ));

    const patterns = uniqueRelations(sourceItem.footKeys.map((footKey, position) => {
      const foot = footItemsById.get(footKey);
      const group = symbolGroupByPattern.get(foot.pattern);
      return relationTarget("symbols", group.id, "يرتبط بموضع التفعيلة " + (position + 1).toLocaleString("ar") + ".");
    }));
    groups.push(relationGroup(
      "meter-symbols",
      "الأنماط الرمزية في البحر",
      "تُجمع الأنماط المتطابقة مرة واحدة، مع بقاء أسماء التفعيلات في شبكة التفعيلات.",
      patterns
    ));

    const endingUnits = uniqueRelations(sourceItem.footKeys.flatMap(footKey => {
      const foot = footItemsById.get(footKey);
      if (!foot.endingUnitId) return [];
      return [relationTarget(
        "components",
        foot.endingUnitId,
        "وحدة ختامية مسجلة مع " + foot.name + "؛ وليست تفكيكًا كاملًا للتفعيلة."
      )];
    }));
    if (endingUnits.length) {
      groups.push(relationGroup(
        "meter-ending-units",
        "الوحدات الختامية المسجلة",
        "روابط مأخوذة من حقل الوحدة الختامية في فهرس التفعيلات فقط؛ لا تمثل تحليلًا كاملًا لبنية كل تفعيلة.",
        endingUnits
      ));
    }
  } else if (networkId === "feet") {
    const symbolGroup = symbolGroupByPattern.get(sourceItem.pattern);
    groups.push(relationGroup(
      "foot-symbol",
      "النمط الرمزي المطابق",
      "الارتباط قائم على تطابق النمط المسجل، وقد يضم أسماء تفعيلات أخرى مستقلة.",
      [relationTarget("symbols", symbolGroup.id, symbolGroup.footKeys.length > 1
        ? "هذا النمط مشترك؛ لا يعني اتحاد أسماء التفعيلات."
        : "مجموعة الرمز الخاصة بهذا الاسم.")]
    ));

    const endingUnit = sourceItem.endingUnitId ? componentItemsById.get(sourceItem.endingUnitId) : null;
    if (endingUnit) {
      groups.push(relationGroup(
        "foot-ending-unit",
        "الوحدة الختامية المسجلة",
        "هذا رابط صريح من بيانات التفعيلة، ولا يصف تقسيم التفعيلة كلها.",
        [relationTarget("components", endingUnit.id, "الوحدة الختامية كما سُجلت في الفهرس.")]
      ));
    }

    const meters = (meterOccurrencesByFoot.get(sourceItem.id) || []).map(({ meterId, position }) => {
      const meter = meterItemsById.get(meterId);
      return relationTarget("meters", meterId,
        "الموضع " + (position + 1).toLocaleString("ar") + " في تسلسل الصورة الأساس.");
    });
    if (meters.length) {
      groups.push(relationGroup(
        "foot-meters",
        "البحور التي ترد فيها التفعيلة",
        "المواضع مستخرجة من تسلسلات الصور الأساس المسجلة.",
        meters
      ));
    }
  } else if (networkId === "symbols") {
    const feet = sourceItem.footKeys.map(footKey => {
      const foot = footItemsById.get(footKey);
      const endingUnit = foot.endingUnitId ? componentItemsById.get(foot.endingUnitId) : null;
      const detail = endingUnit
        ? "اسم مستقل؛ وحدته الختامية المسجلة: " + endingUnit.name + "."
        : "اسم تفعيلة مستقل لهذا النمط.";
      return relationTarget("feet", footKey, detail);
    });
    groups.push(relationGroup(
      "symbol-feet",
      "أسماء التفعيلات ذات هذا النمط",
      "كل اسم يبقى عنصرًا مستقلًا حتى عندما يطابق اسمًا آخر في الرمز.",
      feet
    ));

    const footKeys = new Set(sourceItem.footKeys);
    const meters = [];
    for (const footKey of footKeys) {
      const foot = footItemsById.get(footKey);
      for (const occurrence of meterOccurrencesByFoot.get(footKey) || []) {
        const meter = meterItemsById.get(occurrence.meterId);
        meters.push(relationTarget(
          "meters",
          meter.id,
          foot.name + " في الموضع " + (occurrence.position + 1).toLocaleString("ar") + "."
        ));
      }
    }
    if (meters.length) {
      groups.push(relationGroup(
        "symbol-meters",
        "مواضع هذا النمط في البحور",
        "يعرض كل موضع باسمه؛ فلا يخلط بين التفعيلات المتشابهة في الرمز.",
        meters
      ));
    }
  } else if (networkId === "components") {
    const feet = footItems.filter(foot => foot.endingUnitId === sourceItem.id)
      .map(foot => relationTarget(
        "feet",
        foot.id,
        "حقل الوحدة الختامية في الفهرس يربط هذه التفعيلة بهذه الوحدة."
      ));
    if (feet.length) {
      groups.push(relationGroup(
        "component-ending-feet",
        "تفعيلات ترتبط بهذه الوحدة ختاميًا",
        "هذه علاقة وحدة ختامية مسجلة، وليست ادعاءً بأن الوحدة وحدها تكوّن التفعيلة.",
        feet
      ));
    }

    const meters = [];
    for (const foot of feet) {
      for (const occurrence of meterOccurrencesByFoot.get(foot.targetId) || []) {
        const meter = meterItemsById.get(occurrence.meterId);
        meters.push(relationTarget(
          "meters",
          meter.id,
          foot.label + " في الموضع " + (occurrence.position + 1).toLocaleString("ar") + "."
        ));
      }
    }
    if (meters.length) {
      groups.push(relationGroup(
        "component-meters",
        "مواضع هذه التفعيلات في البحور",
        "تُحفظ هوية كل تفعيلة وموضعها عند الانتقال إلى البحر.",
        meters
      ));
    }
  }

  return Object.freeze({ source, groups: Object.freeze(groups) });
}

export function getProsodyLearningPath(networkId, targetId) {
  const relations = getProsodyNetworkRelations(networkId, targetId);
  if (!relations) return null;
  return Object.freeze({
    start: relations.source,
    stages: Object.freeze(relations.groups.map((group, index) => Object.freeze({
      number: index + 1,
      title: group.title,
      description: group.description,
      items: group.items
    })))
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

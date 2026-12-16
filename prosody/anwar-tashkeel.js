/**
 * Local Arabic diacritization for the Anwar prosody laboratory.
 *
 * The text is always processed in the browser by ONNX Runtime Web. The only
 * remote requests fetch pinned runtime/model assets whose SHA-256 digests are
 * checked before caching or execution; poem text is never sent. Verified
 * runtime, WASM, model and vocabulary are cached in IndexedDB after first use.
 */
export const TASHKEEL_CONFIG = Object.freeze({
  modelRevision: "v0.3.0",
  modelSizeLabel: "22.3 MB",
  modelSha256: "9779e1aca89cebc77a9b92037b7d700c422cdf6c3774d4883f4652f641f3f705",
  runtimeVersion: "1.31.1",
  runtimeScriptSha256: "b8a78c408c40da65fdc8ba0846f7b2948e92a4c6d6b23cc8e4165e428ad95443",
  runtimeWasmSha256: "4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d",
  configSha256: "3d2621240e612d86cc483edeb84340f681b626b52eb992435e61b43e2b26731d",
  runtimeScriptUrl: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.wasm.min.js",
  runtimeWasmUrl: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm",
  modelUrl: "https://huggingface.co/ichkil/ichkil/resolve/v0.3.0/model.onnx",
  configUrl: "https://huggingface.co/ichkil/ichkil/resolve/v0.3.0/config.json",
  maxCharacters: 1024
});

const DB_NAME = "anwar-tashkeel-local-v1";
const STORE_NAME = "assets";
const MARK_RE = /^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]$/u;
const ARABIC_LETTER_RE = /^[\u0621-\u063A\u0641-\u064A]$/u;
const TATWEEL = "\u0640";
const ZERO_WIDTH_RE = /^[\u200B-\u200F\uFEFF]$/u;

export const TASHKEEL_LABELS = Object.freeze([
  "", "", "\u064E", "\u064F", "\u0650", "\u0652", "\u0651",
  "\u0651\u064E", "\u0651\u064F", "\u0651\u0650",
  "\u064B", "\u064C", "\u064D",
  "\u0651\u064B", "\u0651\u064C", "\u0651\u064D"
]);

const CHARACTER_MAP = Object.freeze({
  "\u0671": "\u0627",
  "\u06CC": "\u064A",
  "\u06A9": "\u0643",
  "\u06C1": "\u0647",
  "\u00A0": " "
});

function normalizeCharacter(char) {
  return CHARACTER_MAP[char] ?? char;
}

export function prepareTashkeelInput(input) {
  const chars = [];
  const existingMarks = [];
  for (const original of Array.from(String(input ?? "").normalize("NFC"))) {
    if (ZERO_WIDTH_RE.test(original) || original === TATWEEL) continue;
    if (MARK_RE.test(original)) {
      if (chars.length && ARABIC_LETTER_RE.test(chars[chars.length - 1])) {
        existingMarks[existingMarks.length - 1] += original;
      }
      continue;
    }
    const char = normalizeCharacter(original);
    if (/\s/u.test(char)) {
      if (chars.length && chars[chars.length - 1] !== " ") {
        chars.push(" ");
        existingMarks.push("");
      }
      continue;
    }
    chars.push(char);
    existingMarks.push("");
  }
  if (chars.at(-1) === " ") {
    chars.pop();
    existingMarks.pop();
  }
  return { characters: chars, text: chars.join(""), existingMarks };
}

export function encodeTashkeelInput(text, sym2id, unknownId = 1) {
  return Array.from(text, char => Object.hasOwn(sym2id, char) ? sym2id[char] : unknownId);
}

export function decodeTashkeelLabels(text, labels, existingMarks = []) {
  const chars = Array.from(text);
  if (labels.length !== chars.length) {
    throw new RangeError("عدد علامات التشكيل لا يطابق عدد المحارف.");
  }
  return chars.map((char, index) => {
    if (!ARABIC_LETTER_RE.test(char)) return char;
    // Never overwrite a mark the poet already entered. The model fills gaps only.
    const marks = existingMarks[index] || TASHKEEL_LABELS[labels[index]] || "";
    return char + marks;
  }).join("");
}

/**
 * Build a bounded n-best list from per-character model logits.
 * Scores are mean log-probabilities and poet-entered marks are preserved.
 */
const COMPLETE_TASHKEEL_LABELS = Object.freeze([
  2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15
]);
const EMPTY_TASHKEEL_LABELS = Object.freeze([0, 1]);

function labelHasVowel(label, vowel, existingMarks = "") {
  if (vowel === "fatha" && (existingMarks.includes("\u064E") || existingMarks.includes("\u064B"))) return true;
  if (vowel === "damma" && (existingMarks.includes("\u064F") || existingMarks.includes("\u064C"))) return true;
  if (vowel === "kasra" && (existingMarks.includes("\u0650") || existingMarks.includes("\u064D"))) return true;
  if (vowel === "fatha") return [2, 7, 10, 13].includes(label);
  if (vowel === "damma") return [3, 8, 11, 14].includes(label);
  if (vowel === "kasra") return [4, 9, 12, 15].includes(label);
  return false;
}

function selectedLetterHasVowel(prepared, labels, index, vowel) {
  return labelHasVowel(
    labels[index],
    vowel,
    prepared.existingMarks[index] ?? ""
  );
}

function isWordBoundary(char) {
  return !char || /\s/u.test(char) || "،؛:,.!?؟()[]{}«»".includes(char);
}

/**
 * A blank model tag is valid only where Arabic orthography can omit a mark:
 * word-initial plain alif, a long-vowel carrier after its matching vowel, or
 * the silent alif of the plural. Other consonants must receive a vowel,
 * sukun, or a complete shadda+vowel/tanween tag.
 *
 * The decision is path-aware: the previous letter's selected tag is used, so
 * e.g. a yā' is left bare only when the current candidate actually gives the
 * preceding consonant a kasra.
 */
function mayRemainUnmarked(prepared, labels, index) {
  const characters = prepared.characters;
  const current = characters[index];
  const previous = characters[index - 1];
  const atWordStart = index === 0 || isWordBoundary(previous);

  if (current === "ا" && atWordStart) return true;
  if (current === "ا" && selectedLetterHasVowel(prepared, labels, index - 1, "fatha")) return true;
  if (current === "ا" && previous === "و"
      && selectedLetterHasVowel(prepared, labels, index - 2, "damma")) return true;
  if (current === "ى" && selectedLetterHasVowel(prepared, labels, index - 1, "fatha")) return true;
  if (current === "و" && selectedLetterHasVowel(prepared, labels, index - 1, "damma")) return true;
  if (current === "ي" && selectedLetterHasVowel(prepared, labels, index - 1, "kasra")) return true;
  return false;
}

function allowedTashkeelLabels(prepared, labels, index) {
  return mayRemainUnmarked(prepared, labels, index)
    ? [...EMPTY_TASHKEEL_LABELS, ...COMPLETE_TASHKEEL_LABELS]
    : COMPLETE_TASHKEEL_LABELS;
}

/**
 * Build a bounded n-best list from per-character model logits.
 * Scores are mean log-probabilities and poet-entered marks are preserved.
 * Blank/O tags are filtered for ordinary consonants because they make the
 * strict prosody scanner stop with MISSING_VOWEL. They remain available for
 * orthographically licensed long-vowel and wasl positions.
 */
export function buildTashkeelCandidates(prepared, logits, options = {}) {
  const limit = Math.max(1, Math.min(8, Number(options.limit) || 5));
  const beamWidth = Math.max(limit, Math.min(64, Number(options.beamWidth) || 24));
  const characters = prepared?.characters ?? [];
  const existingMarks = prepared?.existingMarks ?? [];
  if (!Array.isArray(characters) || logits?.length !== characters.length * 16) {
    throw new RangeError("بيانات احتمالات التشكيل لا تطابق عدد المحارف.");
  }

  let beam = [{ labels: [], score: 0 }];
  let scoredPositions = 0;
  for (let index = 0; index < characters.length; index += 1) {
    const char = characters[index];
    const offset = index * 16;
    let logProbabilities = null;

    if (ARABIC_LETTER_RE.test(char) && !existingMarks[index]) {
      let maxLogit = Number.NEGATIVE_INFINITY;
      for (let label = 0; label < 16; label += 1) {
        const value = Number(logits[offset + label]);
        if (!Number.isFinite(value)) throw new TypeError("خرج نموذج التشكيل يحتوي قيمة غير صالحة.");
        maxLogit = Math.max(maxLogit, value);
      }
      let expSum = 0;
      for (let label = 0; label < 16; label += 1) {
        expSum += Math.exp(Number(logits[offset + label]) - maxLogit);
      }
      const logNormalizer = maxLogit + Math.log(expSum);
      logProbabilities = Array.from({ length: 16 }, (_, label) =>
        Number(logits[offset + label]) - logNormalizer
      );
      scoredPositions += 1;
    }

    const next = [];
    for (const path of beam) {
      const choices = logProbabilities
        ? allowedTashkeelLabels(prepared, path.labels, index)
          .map(label => ({ label, logProbability: logProbabilities[label] }))
          .sort((a, b) => b.logProbability - a.logProbability)
          .slice(0, 3)
        : [0];

      for (const choice of choices) {
        next.push({
          labels: [...path.labels, typeof choice === "number" ? choice : choice.label],
          score: path.score + (typeof choice === "number" ? 0 : choice.logProbability)
        });
      }
    }
    next.sort((a, b) => b.score - a.score);
    beam = next.slice(0, beamWidth);
  }

  const unique = new Map();
  for (const path of beam) {
    const text = decodeTashkeelLabels(prepared.text, path.labels, existingMarks);
    if (!unique.has(text)) {
      unique.set(text, {
        text,
        score: scoredPositions ? path.score / scoredPositions : 0
      });
    }
  }
  return [...unique.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("المتصفح لا يدعم التخزين المحلي المطلوب للنموذج."));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("تعذر فتح مخزن النموذج المحلي."));
  });
}

async function getAsset(key) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const request = tx.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error ?? new Error("تعذر قراءة أصل محلي."));
    });
  } finally {
    db.close();
  }
}

async function putAsset(key, value) {
  const db = await openDatabase();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error ?? new Error("تعذر حفظ أصل النموذج محليًا."));
      tx.onabort = () => reject(tx.error ?? new Error("أُلغي حفظ أصل النموذج."));
    });
  } finally {
    db.close();
  }
}

async function deleteAsset(key) {
  const db = await openDatabase();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error ?? new Error("تعذر حذف أصل تالف."));
    });
  } finally {
    db.close();
  }
}

const ASSET_MAX_BYTES = Object.freeze({
  model: 32 * 1024 * 1024,
  runtimeScript: 2 * 1024 * 1024,
  runtimeWasm: 20 * 1024 * 1024,
  config: 512 * 1024
});

function assetBytes(value) {
  if (typeof value === "string") return new TextEncoder().encode(value);
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  throw new TypeError("صيغة أصل نموذج التشكيل المحلي غير صالحة.");
}

async function readBoundedResponse(response, key) {
  const limit = ASSET_MAX_BYTES[key];
  if (!limit) throw new Error("أصل غير معروف في قائمة ملفات التشكيل.");
  const advertisedLength = Number(response.headers?.get?.("content-length") || 0);
  if (advertisedLength > limit) {
    throw new RangeError("حجم " + key + " يتجاوز الحد الآمن.");
  }

  if (!response.body?.getReader) {
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > limit) throw new RangeError("حجم " + key + " يتجاوز الحد الآمن.");
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new RangeError("حجم " + key + " يتجاوز الحد الآمن.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock?.();
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged.buffer;
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", assetBytes(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyTashkeelAssetIntegrity(value, expectedSha256) {
  const expected = String(expectedSha256 || "").toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(expected)) return false;
  try {
    return await sha256Hex(value) === expected;
  } catch {
    return false;
  }
}

async function fetchVerifiedAndCache(key, url, kind, expectedSha256, onProgress) {
  const cached = await getAsset(key);
  if (cached !== null) {
    if (await verifyTashkeelAssetIntegrity(cached, expectedSha256)) return cached;
    // A value written by an older, unverified release is not trusted.
    await deleteAsset(key);
  }

  onProgress?.("يُحمّل " + kind + " للمرة الأولى...");
  const response = await fetch(url, {
    mode: "cors",
    credentials: "omit",
    cache: "no-store"
  });
  if (!response.ok) throw new Error("تعذر تحميل " + kind + " (HTTP " + response.status + ").");

  const content = await readBoundedResponse(response, key);
  if (!await verifyTashkeelAssetIntegrity(content, expectedSha256)) {
    throw new Error("فشل التحقق من بصمة SHA-256 لملف " + kind + ". لم نستخدم الملف أو نخزنه.");
  }

  // Commit to IndexedDB only after the downloaded bytes pass their pinned digest.
  await putAsset(key, content);
  return content;
}

async function getVerifiedModel(onProgress) {
  return fetchVerifiedAndCache(
    "model",
    TASHKEEL_CONFIG.modelUrl,
    "نموذج التشكيل",
    TASHKEEL_CONFIG.modelSha256,
    onProgress
  );
}

let verifiedOnnxRuntime = null;

async function loadOnnxRuntime(onProgress) {
  if (verifiedOnnxRuntime) {
    globalThis.ort = verifiedOnnxRuntime;
    return verifiedOnnxRuntime;
  }

  const previousOrt = globalThis.ort;
  const runtimeScript = await fetchVerifiedAndCache(
    "runtimeScript",
    TASHKEEL_CONFIG.runtimeScriptUrl,
    "محرك ONNX Runtime JavaScript",
    TASHKEEL_CONFIG.runtimeScriptSha256,
    onProgress
  );
  const runtimeWasm = await fetchVerifiedAndCache(
    "runtimeWasm",
    TASHKEEL_CONFIG.runtimeWasmUrl,
    "ملف ONNX Runtime WebAssembly",
    TASHKEEL_CONFIG.runtimeWasmSha256,
    onProgress
  );

  globalThis.__ANWAR_TASHKEEL_WASM__ = new Uint8Array(runtimeWasm);
  const blob = new Blob([runtimeScript], { type: "text/javascript" });
  const scriptUrl = URL.createObjectURL(blob);
  try {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.async = true;
      script.src = scriptUrl;
      script.onload = resolve;
      script.onerror = () => reject(new Error("تعذر تشغيل محرك ONNX المحلي."));
      document.head.append(script);
    });
  } finally {
    URL.revokeObjectURL(scriptUrl);
  }
  const ort = globalThis.ort;
  if (!ort?.InferenceSession || ort === previousOrt) {
    throw new Error("لم يتهيأ محرك ONNX Runtime Web من ملف اجتاز فحص السلامة.");
  }
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  ort.env.wasm.wasmBinary = globalThis.__ANWAR_TASHKEEL_WASM__;
  verifiedOnnxRuntime = ort;
  return ort;
}

let enginePromise = null;

export async function createLocalTashkeelEngine(onProgress) {
  if (!enginePromise) {
    enginePromise = (async () => {
      const ort = await loadOnnxRuntime(onProgress);
      const [model, config] = await Promise.all([
        getVerifiedModel(onProgress),
        fetchVerifiedAndCache(
          "config",
          TASHKEEL_CONFIG.configUrl,
          "إعدادات نموذج التشكيل",
          TASHKEEL_CONFIG.configSha256,
          onProgress
        ).then(value => JSON.parse(typeof value === "string" ? value : new TextDecoder().decode(value)))
      ]);
      if (!config?.sym2id || config.num_tags !== 16) {
        throw new Error("إعدادات نموذج التشكيل غير متوافقة مع الإصدار المثبت.");
      }
      const session = await ort.InferenceSession.create(model, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all"
      });
      const unknownId = config.sym2id["<unk>"] ?? 1;
      async function inferCandidates(input, limit = 5) {
        const prepared = prepareTashkeelInput(input);
        if (!prepared.text) return [];
        const length = prepared.characters.length;
        if (length > TASHKEEL_CONFIG.maxCharacters) {
          throw new RangeError("قسّم النص إلى مقاطع أقصر من 1024 محرفًا لتشكيلها بدقة.");
        }
        const ids = encodeTashkeelInput(prepared.text, config.sym2id, unknownId);
        const tensorData = BigInt64Array.from(ids, value => BigInt(value));
        const tensor = new ort.Tensor("int64", tensorData, [1, ids.length]);
        const outputs = await session.run({ input_ids: tensor });
        const logits = outputs.logits?.data;
        if (!logits || logits.length !== ids.length * 16) {
          throw new Error("أعاد نموذج التشكيل خرجًا غير متوقع.");
        }
        return buildTashkeelCandidates(prepared, logits, { limit });
      }

      return {
        async diacritize(input) {
          const candidates = await inferCandidates(input, 1);
          return candidates[0]?.text ?? "";
        },
        async diacritizeCandidates(input, options = {}) {
          return inferCandidates(input, options.limit ?? 5);
        },
        revision: TASHKEEL_CONFIG.modelRevision,
        runtimeVersion: TASHKEEL_CONFIG.runtimeVersion
      };
    })().catch(error => {
      enginePromise = null;
      throw error;
    });
  }
  return enginePromise;
}

export function resetTashkeelEngineForTests() {
  enginePromise = null;
}

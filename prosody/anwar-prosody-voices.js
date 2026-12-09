/**
 * Anwar Prosody — consented human voice recordings.
 *
 * Audio is selected by the user and kept in this browser's IndexedDB.
 * Nothing is uploaded to a server. A clip can only be saved after the user
 * confirms that they own it or have permission to edit and use it.
 */
export const PROSODY_VOICE_DB_NAME = "anwar-prosody-human-voices";
export const PROSODY_VOICE_DB_VERSION = 1;
export const PROSODY_VOICE_STORE = "meter-recordings";
export const PROSODY_VOICE_MAX_BYTES = 8 * 1024 * 1024;

const ALLOWED_AUDIO_EXTENSIONS = new Set([
  "aac", "flac", "m4a", "mp3", "oga", "ogg", "opus", "wav", "weba", "webm"
]);
const AUDIO_MIME_BY_EXTENSION = Object.freeze({
  aac: "audio/aac",
  flac: "audio/flac",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  oga: "audio/ogg",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
  weba: "audio/webm",
  webm: "audio/webm"
});

export const PROSODY_VOICE_PRESETS = Object.freeze({
  natural: Object.freeze({ label: "النبرة الأصلية", playbackRate: 1 }),
  deeper: Object.freeze({ label: "نبرة أعمق", playbackRate: 0.9 }),
  lighter: Object.freeze({ label: "نبرة أعلى", playbackRate: 1.08 })
});

export function validateProsodyVoiceClip(file, permissionConfirmed, attribution = "") {
  if (permissionConfirmed !== true) {
    return { valid: false, code: "PERMISSION_REQUIRED", message: "يلزم تأكيد ملكية التسجيل أو وجود إذن صريح بتعديله واستخدامه." };
  }
  if (!file || typeof file !== "object" || typeof file.size !== "number" || typeof file.name !== "string") {
    return { valid: false, code: "INVALID_FILE", message: "اختر ملفًا صوتيًا صالحًا." };
  }
  if (file.size <= 0) {
    return { valid: false, code: "EMPTY_FILE", message: "ملف التسجيل فارغ." };
  }
  if (file.size > PROSODY_VOICE_MAX_BYTES) {
    return { valid: false, code: "FILE_TOO_LARGE", message: "الحد الأقصى للتسجيل الواحد 8 ميغابايت." };
  }

  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  const mime = typeof file.type === "string" ? file.type.toLowerCase() : "";
  if ((mime && !mime.startsWith("audio/")) || (!mime && !ALLOWED_AUDIO_EXTENSIONS.has(extension))) {
    return { valid: false, code: "UNSUPPORTED_MEDIA", message: "يُقبل الصوت فقط بصيغ MP3 أو WAV أو M4A أو OGG أو WEBM ونحوها." };
  }
  if (String(attribution).trim().length < 2) {
    return { valid: false, code: "ATTRIBUTION_REQUIRED", message: "اكتب اسم صاحب التسجيل أو مصدر الإذن أو الترخيص." };
  }
  return { valid: true, code: "OK", message: "التسجيل صالح للحفظ المحلي." };
}

function openVoiceDatabase() {
  if (!globalThis.indexedDB) {
    return Promise.reject(new Error("التخزين الصوتي المحلي غير متاح في هذا المتصفح."));
  }

  return new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.open(PROSODY_VOICE_DB_NAME, PROSODY_VOICE_DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PROSODY_VOICE_STORE)) {
        database.createObjectStore(PROSODY_VOICE_STORE, { keyPath: "meterKey" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("تعذر فتح مخزن التسجيلات المحلي."));
    request.onblocked = () => reject(new Error("أغلق نسخة أخرى من المفكرة ثم أعد المحاولة."));
  });
}

async function withVoiceStore(mode, operation) {
  const database = await openVoiceDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(PROSODY_VOICE_STORE, mode);
      const store = transaction.objectStore(PROSODY_VOICE_STORE);
      let request;
      try {
        request = operation(store);
      } catch (error) {
        reject(error);
        return;
      }
      transaction.oncomplete = () => resolve(request?.result ?? request);
      transaction.onerror = () => reject(transaction.error || new Error("تعذر إتمام عملية التسجيل المحلي."));
      transaction.onabort = () => reject(transaction.error || new Error("أُلغيت عملية التسجيل المحلي."));
    });
  } finally {
    database.close();
  }
}

export async function listProsodyVoiceClips() {
  return withVoiceStore("readonly", store => store.getAll());
}

export async function getProsodyVoiceClip(meterKey) {
  if (typeof meterKey !== "string" || !meterKey.trim()) {
    throw new TypeError("يلزم تحديد مفتاح البحر.");
  }
  return withVoiceStore("readonly", store => store.get(meterKey));
}

export async function saveProsodyVoiceClip({ meterKey, file, permissionConfirmed, attribution }) {
  if (typeof meterKey !== "string" || !/^[a-z0-9-]{2,48}$/u.test(meterKey)) {
    throw new TypeError("مفتاح البحر غير صالح.");
  }
  const validation = validateProsodyVoiceClip(file, permissionConfirmed, attribution);
  if (!validation.valid) throw new TypeError(validation.message);
  if (!(file instanceof Blob)) throw new TypeError("تعذر قراءة محتوى الملف الصوتي.");

  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  const mimeType = file.type || AUDIO_MIME_BY_EXTENSION[extension] || "audio/*";
  const record = {
    meterKey,
    blob: file.slice(0, file.size, mimeType),
    fileName: file.name,
    mimeType,
    attribution: String(attribution).trim(),
    permissionConfirmed: true,
    updatedAt: new Date().toISOString(),
    storage: "local-device-only"
  };
  await withVoiceStore("readwrite", store => store.put(record));
  return {
    meterKey: record.meterKey,
    fileName: record.fileName,
    attribution: record.attribution,
    updatedAt: record.updatedAt,
    storage: record.storage
  };
}

export async function deleteProsodyVoiceClip(meterKey) {
  if (typeof meterKey !== "string" || !meterKey.trim()) {
    throw new TypeError("يلزم تحديد مفتاح البحر.");
  }
  await withVoiceStore("readwrite", store => store.delete(meterKey));
  return true;
}

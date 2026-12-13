(function () {
  "use strict";

  const DOCUMENT_FORMAT = "anwar-paper-document";
  const CONTENT_FORMAT = "anwar-paper-content";
  const DOCUMENT_VERSION = 1;
  const MAX_FILE_BYTES = 12 * 1024 * 1024;
  const MAX_TEXT_CHARACTERS = 50000;
  const $ = (id) => document.getElementById(id);

  let pendingWrapper = null;

  function status(message, tone) {
    const node = $("status");
    node.textContent = String(message || "");
    node.dataset.tone = tone || "info";
  }

  function countCharacters(value) {
    return Array.from(String(value || "")).length;
  }

  function setMode(mode) {
    const isCreate = mode === "create";
    $("createPanel").hidden = !isCreate;
    $("openPanel").hidden = isCreate;
    $("createTab").classList.toggle("active", isCreate);
    $("openTab").classList.toggle("active", !isCreate);
    $("createTab").setAttribute("aria-pressed", String(isCreate));
    $("openTab").setAttribute("aria-pressed", String(!isCreate));
  }

  function clearOpenForm() {
    pendingWrapper = null;
    $("openPassword").value = "";
    $("openForm").hidden = true;
    $("selectedFile").hidden = true;
    $("selectedFile").textContent = "";
  }

  function clearOpenedDocument() {
    $("openedTitle").textContent = "";
    $("openedText").textContent = "";
    $("documentPanel").hidden = true;
  }

  function checkContent(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)
        || payload.format !== CONTENT_FORMAT || payload.version !== DOCUMENT_VERSION
        || typeof payload.title !== "string" || typeof payload.text !== "string"
        || typeof payload.createdAt !== "string") {
      throw new Error("محتوى الوثيقة غير مكتمل أو غير مدعوم.");
    }
    if (!payload.title.trim() || countCharacters(payload.title) > 200
        || !payload.text.trim() || countCharacters(payload.text) > MAX_TEXT_CHARACTERS
        || !Number.isFinite(Date.parse(payload.createdAt))) {
      throw new Error("محتوى الوثيقة فارغ أو تجاوز الحدود المعتمدة.");
    }
    return payload;
  }

  function decodeBase64Utf8(value) {
    if (typeof value !== "string" || value.length > Math.ceil(MAX_FILE_BYTES * 4 / 3) + 8) {
      throw new Error("حجم الملف غير صالح.");
    }
    const binary = atob(value);
    if (binary.length === 0 || binary.length > MAX_FILE_BYTES) {
      throw new Error("حجم الملف غير صالح أو يتجاوز 12 ميغابايت.");
    }
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }

  function receiveImportedFile(base64) {
    try {
      clearOpenedDocument();
      clearOpenForm();
      const wrapper = JSON.parse(decodeBase64Utf8(base64));
      if (!wrapper || typeof wrapper !== "object" || Array.isArray(wrapper)
          || wrapper.format !== DOCUMENT_FORMAT || wrapper.version !== DOCUMENT_VERSION
          || !wrapper.envelope) {
        throw new Error("هذا الملف ليس وثيقة .anwarx مدعومة.");
      }
      window.AnwarVaultCrypto.validateEnvelope(wrapper.envelope);
      if (wrapper.deviceUnlock !== undefined) {
        const shortcut = wrapper.deviceUnlock;
        if (!shortcut || typeof shortcut !== "object" || Array.isArray(shortcut)
            || shortcut.format !== "anwar-paper-device-unlock" || shortcut.version !== 1
            || !shortcut.envelope) {
          throw new Error("بيانات فتح الجهاز المرفقة بالوثيقة غير صالحة.");
        }
        window.AnwarVaultCrypto.validateEnvelope(shortcut.envelope);
      }
      pendingWrapper = wrapper;
      $("selectedFile").textContent = "تم فحص الغلاف المشفر. أدخل عبارة مرور الوثيقة.";
      $("selectedFile").hidden = false;
      $("openForm").hidden = false;
      setMode("open");
      $("openPassword").focus();
      status("تم التحقق من بنية الملف. لم يُفك التشفير بعد.", "success");
    } catch (error) {
      status(error && error.message ? error.message : "تعذّر قراءة ملف .anwarx.", "error");
    }
  }

  async function createDocument(event) {
    event.preventDefault();
    const saveButton = $("saveButton");
    const title = String($("documentTitle").value || "").trim() || "وثيقة أنوار";
    const text = String($("documentText").value || "").trim();
    const password = String($("createPassword").value || "");
    const confirmation = String($("confirmPassword").value || "");

    if (!text) {
      status("اكتب نص الوثيقة أولًا.", "error");
      return;
    }
    if (countCharacters(text) > MAX_TEXT_CHARACTERS || countCharacters(title) > 200) {
      status("تجاوز العنوان أو النص الحد المعتمد.", "error");
      return;
    }
    if (countCharacters(password) < 12 || countCharacters(password) > 128) {
      status("استخدم عبارة مرور من 12 إلى 128 محرفًا.", "error");
      return;
    }
    if (password !== confirmation) {
      status("عبارتا المرور غير متطابقتين.", "error");
      return;
    }

    saveButton.disabled = true;
    try {
      const payload = {
        format: CONTENT_FORMAT,
        version: DOCUMENT_VERSION,
        title,
        text,
        createdAt: new Date().toISOString()
      };
      const plaintext = JSON.stringify(payload);
      const created = await window.AnwarVaultCrypto.createVault(password, plaintext);
      const verified = await window.AnwarVaultCrypto.decryptWithKey(created.key, created.envelope);
      if (verified !== plaintext) throw new Error("فشل التحقق من الوثيقة بعد التشفير.");

      const wrapper = {
        format: DOCUMENT_FORMAT,
        version: DOCUMENT_VERSION,
        envelope: created.envelope
      };
      const json = JSON.stringify(wrapper);
      const preferredName = title.replace(/[\\/:*?"<>|]/g, "-").slice(0, 55) || "AnouarX-document";

      $("createPassword").value = "";
      $("confirmPassword").value = "";
      if (window.AnouarXBridge && typeof window.AnouarXBridge.saveDocument === "function") {
        window.AnouarXBridge.saveDocument(json, preferredName);
        status("اكتمل التشفير. اختر مكان حفظ ملف .anwarx على هاتفك.", "success");
      } else {
        const blob = new Blob([json], { type: "application/vnd.anwar.paper+json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = preferredName + ".anwarx";
        link.click();
        URL.revokeObjectURL(url);
        status("اكتمل التشفير وتنزيل الوثيقة.", "success");
      }
    } catch (error) {
      status(error && error.message ? error.message : "تعذّر إنشاء الوثيقة. لم يُحذف أي عمل.", "error");
    } finally {
      saveButton.disabled = false;
    }
  }

  async function openDocument(event) {
    event.preventDefault();
    if (!pendingWrapper) {
      status("اختر ملف .anwarx أولًا.", "warning");
      return;
    }
    const button = $("openButton");
    const password = String($("openPassword").value || "");
    if (countCharacters(password) < 12 || countCharacters(password) > 128) {
      status("أدخل عبارة المرور المستخدمة عند إنشاء الوثيقة.", "error");
      return;
    }

    button.disabled = true;
    try {
      const result = await window.AnwarVaultCrypto.decryptEnvelope(password, pendingWrapper.envelope);
      const payload = checkContent(JSON.parse(result.plaintext));
      $("openedTitle").textContent = payload.title;
      $("openedText").textContent = payload.text;
      $("documentPanel").hidden = false;
      $("openPassword").value = "";
      status("فُتحت الوثيقة بعد التحقق من عبارة المرور. بقي الملف الأصلي مشفرًا كما هو.", "success");
      $("documentPanel").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      status(error && error.message ? error.message : "عبارة المرور غير صحيحة أو أن الملف تالف.", "error");
    } finally {
      button.disabled = false;
    }
  }

  function requestOpen() {
    clearOpenedDocument();
    clearOpenForm();
    if (window.AnouarXBridge && typeof window.AnouarXBridge.requestOpenDocument === "function") {
      window.AnouarXBridge.requestOpenDocument();
    } else {
      status("افتح التطبيق على هاتف Android لاختيار ملف من الجهاز.", "warning");
    }
  }

  function nativeStatus(message) {
    status(message, message.includes("تعذّر") ? "error" : "success");
  }

  function clearSensitiveOnBackground() {
    $("openPassword").value = "";
    clearOpenedDocument();
  }

  $("createTab").addEventListener("click", () => setMode("create"));
  $("openTab").addEventListener("click", () => setMode("open"));
  $("createForm").addEventListener("submit", createDocument);
  $("openForm").addEventListener("submit", openDocument);
  $("chooseFileButton").addEventListener("click", requestOpen);
  $("closeDocumentButton").addEventListener("click", clearOpenedDocument);

  window.AnouarX = Object.freeze({
    receiveImportedFile,
    nativeStatus,
    clearSensitiveOnBackground
  });

  if (!window.isSecureContext || !window.AnwarVaultCrypto || !window.crypto || !window.crypto.subtle) {
    status("التشفير الآمن غير متاح في بيئة التشغيل هذه.", "error");
  }
}());

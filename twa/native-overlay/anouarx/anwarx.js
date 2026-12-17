(function () {
  "use strict";

  const DOCUMENT_FORMAT = "anouarx-document";
  const LEGACY_DOCUMENT_FORMAT = "anwar-paper-document";
  const CONTENT_FORMAT = "anouarx-document-content";
  const LEGACY_CONTENT_FORMAT = "anwar-paper-content";
  const DOCUMENT_VERSION = 1;
  const FILE_EXTENSION = ".anouarx";
  const LEGACY_FILE_EXTENSION = ".anwarx";
  const MAX_FILE_BYTES = 12 * 1024 * 1024;
  const MAX_TEXT_CHARACTERS = 450000;
  const MAX_TITLE_CHARACTERS = 200;
  const MAX_RICH_HTML = 1000000;
  const ALLOWED_TAGS = new Set([
    "P", "DIV", "BR", "STRONG", "B", "EM", "I", "U", "S", "STRIKE",
    "DEL", "INS", "SUB", "SUP", "A", "FONT",
    "BLOCKQUOTE", "UL", "OL", "LI", "TABLE", "THEAD", "TBODY",
    "TFOOT", "TR", "TH", "TD", "CAPTION", "H1", "H2", "H3",
    "H4", "PRE", "CODE", "HR", "SPAN"
  ]);
  const DROP_TAGS = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH", "FORM", "INPUT", "BUTTON"]);
  const $ = (id) => document.getElementById(id);
  const SAFE_STYLE_PROPERTIES = new Set([
    "color", "background-color", "font-size", "font-family",
    "font-weight", "font-style", "text-decoration", "text-align", "line-height"
  ]);

  function safeStyleValue(property, rawValue) {
    const value = String(rawValue || "").trim();
    if (!value || value.length > 120 || /url\s*\(|expression|javascript:|@import|[<>{}]/i.test(value)) return "";
    if (property === "color" || property === "background-color") {
      return /^(?:#[0-9a-f]{3,8}|[a-z]{1,24}|(?:rgb|rgba|hsl|hsla)\([0-9\s.,%+-]+\))$/i.test(value) ? value : "";
    }
    if (property === "font-size") {
      if (!/^\d{1,3}(?:\.\d{1,2})?(?:px|pt|em|rem|%)$/i.test(value)) return "";
      const amount = Number.parseFloat(value);
      return amount > 0 && amount <= 96 ? value : "";
    }
    if (property === "font-family") {
      return /^[a-z0-9_\s'",-]{1,100}$/i.test(value) ? value : "";
    }
    if (property === "font-weight") {
      return /^(?:normal|bold|bolder|lighter|[1-9]00)$/i.test(value) ? value : "";
    }
    if (property === "font-style") {
      return /^(?:normal|italic|oblique)$/i.test(value) ? value : "";
    }
    if (property === "text-decoration") {
      return /^(?:none|underline|line-through|overline|underline\s+line-through)$/i.test(value) ? value : "";
    }
    if (property === "text-align") {
      return /^(?:start|end|left|right|center|justify)$/i.test(value) ? value : "";
    }
    if (property === "line-height") {
      if (!/^(?:\d{1,2}(?:\.\d{1,2})?|\d{1,3}(?:\.\d{1,2})?(?:px|pt|em|rem))$/i.test(value)) return "";
      return Number.parseFloat(value) > 0 && Number.parseFloat(value) <= 120 ? value : "";
    }
    return "";
  }

  function sanitizeInlineStyle(styleText) {
    const safe = [];
    String(styleText || "").split(";").forEach(declaration => {
      const separator = declaration.indexOf(":");
      if (separator < 1) return;
      const property = declaration.slice(0, separator).trim().toLowerCase();
      if (!SAFE_STYLE_PROPERTIES.has(property)) return;
      const value = safeStyleValue(property, declaration.slice(separator + 1));
      if (value) safe.push(property + ":" + value);
    });
    return safe.join(";");
  }

  let pendingWrapper = null;
  let pendingFileName = "";
  let currentDocumentTitle = "";
  let pendingLibraryItemId = "";
  let readerFontSize = 14;
  let readerBookmarks = [];
  let bookmarkSerial = 0;

  function status(message, tone) {
    const node = $("status");
    node.textContent = String(message || "");
    node.dataset.tone = tone || "info";
  }

  function countCharacters(value) {
    return Array.from(String(value || "")).length;
  }

  function clearOpenForm() {
    pendingWrapper = null;
    pendingFileName = "";
    $("openPassword").value = "";
    $("openFormPanel").hidden = true;
    $("selectedFile").textContent = "";
  }

  function clearOpenedDocument() {
    const firstPage = $("paperPage");
    if (firstPage) {
      $("paperPages").replaceChildren(firstPage);
      const title = firstPage.querySelector(".paper-title");
      const content = firstPage.querySelector(".paper-content");
      const pageNumber = firstPage.querySelector(".paper-page-number");
      if (title) title.textContent = "";
      if (content) content.replaceChildren();
      if (pageNumber) pageNumber.textContent = "1";
      firstPage.classList.remove("paper-page--overflow");
      if (content) content.classList.remove("paper-content--overflow");
    }
    $("readerTools").hidden = true;
    $("contentsPanel").hidden = true;
    $("pageJumpPanel").hidden = true;
    $("searchPanel").hidden = true;
    $("bookmarksPanel").hidden = true;
    $("searchResults").replaceChildren();
    $("pageJumpInput").value = "";
    $("pageJumpInput").removeAttribute("aria-invalid");
    $("contentsList").replaceChildren();
    $("bookmarksList").replaceChildren();
    readerBookmarks = [];
    currentDocumentTitle = "";
    pendingLibraryItemId = "";
    if (window.AnouarXLibrary && typeof window.AnouarXLibrary.clearCurrentItem === "function") {
      window.AnouarXLibrary.clearCurrentItem();
    }
    $("documentPanel").hidden = true;
  }

  function showHome() {
    clearOpenForm();
    clearOpenedDocument();
    $("homePanel").hidden = false;
    status("مكتبتك المحلية جاهزة. أضف وثائق مشفّرة أو افتح ملفًا لمرة واحدة.", "info");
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

  function validateWrapper(wrapper) {
    if (!wrapper || typeof wrapper !== "object" || Array.isArray(wrapper)
        || ![DOCUMENT_FORMAT, LEGACY_DOCUMENT_FORMAT].includes(wrapper.format)
        || wrapper.version !== DOCUMENT_VERSION || !wrapper.envelope) {
      throw new Error("هذا الملف ليس وثيقة AnouarX مدعومة.");
    }
    if (wrapper.format === DOCUMENT_FORMAT) {
      const validId = typeof wrapper.id === "string" && /^[a-f0-9-]{16,64}$/i.test(wrapper.id);
      const validTitle = typeof wrapper.title === "string" && wrapper.title.trim().length > 0
        && countCharacters(wrapper.title) <= MAX_TITLE_CHARACTERS;
      const validKind = typeof wrapper.kind === "string" && /^[a-z][a-z0-9-]{0,30}$/i.test(wrapper.kind);
      const validCreated = typeof wrapper.createdAt === "string" && Number.isFinite(Date.parse(wrapper.createdAt));
      const validUpdated = typeof wrapper.updatedAt === "string" && Number.isFinite(Date.parse(wrapper.updatedAt));
      if (!validId || !validTitle || !validKind || !validCreated || !validUpdated) {
        throw new Error("بيانات وثيقة AnouarX غير مكتملة أو غير صالحة.");
      }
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
    return wrapper;
  }

  function receiveImportedFile(base64, sourceName, libraryId) {
    try {
      clearOpenedDocument();
      clearOpenForm();
      pendingLibraryItemId = typeof libraryId === "string" && /^[a-f0-9-]{36}$/i.test(libraryId)
        ? libraryId
        : "";
      if (window.AnouarXLibrary && typeof window.AnouarXLibrary.setCurrentItem === "function") {
        window.AnouarXLibrary.setCurrentItem(pendingLibraryItemId);
      }
      const wrapper = validateWrapper(JSON.parse(decodeBase64Utf8(base64)));
      pendingWrapper = wrapper;
      const safeSourceName = String(sourceName || "")
        .replace(/[\x00-\x1f\x7f]/g, " ")
        .trim()
        .slice(0, 240);
      pendingFileName = safeSourceName || (wrapper.format === DOCUMENT_FORMAT && wrapper.title
        ? String(wrapper.title).slice(0, MAX_TITLE_CHARACTERS) + " (" + FILE_EXTENSION + ")"
        : "وثيقة AnouarX مشفرة (" + FILE_EXTENSION + ")");
      $("selectedFile").textContent = pendingFileName;
      $("openFormPanel").hidden = false;
      $("homePanel").hidden = true;
      $("openPassword").value = "";
      $("openPassword").focus();
      status("تم فحص ملف AnouarX. أدخل عبارة مرور مفكرة أنوار الأساسية لفكّه محليًا؛ لا تُرسل إلى أي خادم.", "info");
    } catch (error) {
      showHome();
      status(error && error.message ? error.message : "تعذّر قراءة ملف AnouarX. اختر .anouarx أو ملفًا قديمًا .anwarx.", "error");
    }
  }

  function validatePayload(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)
        || ![CONTENT_FORMAT, LEGACY_CONTENT_FORMAT].includes(payload.format) || payload.version !== DOCUMENT_VERSION
        || typeof payload.title !== "string" || typeof payload.text !== "string"
        || typeof payload.createdAt !== "string") {
      throw new Error("محتوى الوثيقة غير مكتمل أو غير مدعوم.");
    }
    if (!payload.title.trim() || countCharacters(payload.title) > MAX_TITLE_CHARACTERS
        || !payload.text.trim() || countCharacters(payload.text) > MAX_TEXT_CHARACTERS
        || !Number.isFinite(Date.parse(payload.createdAt))) {
      throw new Error("محتوى الوثيقة فارغ أو تجاوز الحدود المعتمدة.");
    }
    if (payload.html !== undefined
        && (typeof payload.html !== "string" || payload.html.length > MAX_RICH_HTML)) {
      throw new Error("تنسيق الوثيقة المرفق غير صالح أو يتجاوز الحد المسموح.");
    }
    return payload;
  }

  function appendSafeNode(sourceNode, targetParent, depth) {
    if (depth > 40) return;
    if (sourceNode.nodeType === Node.TEXT_NODE) {
      targetParent.appendChild(document.createTextNode(sourceNode.nodeValue || ""));
      return;
    }
    if (sourceNode.nodeType !== Node.ELEMENT_NODE) return;

    const tag = sourceNode.tagName.toUpperCase();
    if (DROP_TAGS.has(tag)) return;
    if (!ALLOWED_TAGS.has(tag)) {
      for (const child of Array.from(sourceNode.childNodes)) appendSafeNode(child, targetParent, depth + 1);
      return;
    }

    const safeElement = document.createElement(tag === "FONT" ? "span" : tag.toLowerCase());
    const styleParts = [];
    const inlineStyle = sanitizeInlineStyle(sourceNode.getAttribute("style"));
    if (inlineStyle) styleParts.push(inlineStyle);
    if (tag === "FONT") {
      const color = safeStyleValue("color", sourceNode.getAttribute("color"));
      const face = safeStyleValue("font-family", sourceNode.getAttribute("face"));
      const fontSize = ({ "1": "10px", "2": "13px", "3": "16px", "4": "18px", "5": "24px", "6": "32px", "7": "48px" })[sourceNode.getAttribute("size") || ""];
      if (color) styleParts.push("color:" + color);
      if (face) styleParts.push("font-family:" + face);
      if (fontSize) styleParts.push("font-size:" + fontSize);
    }
    if (styleParts.length) safeElement.setAttribute("style", styleParts.join(";"));
    for (const attr of ["colspan", "rowspan", "scope", "dir", "lang", "data-anwar-verse"]) {
      if (!sourceNode.hasAttribute(attr)) continue;
      const value = sourceNode.getAttribute(attr) || "";
      if (attr === "colspan" || attr === "rowspan") {
        const number = Number(value);
        if (Number.isInteger(number) && number >= 1 && number <= 20) safeElement.setAttribute(attr, String(number));
      } else if (attr === "dir" && ["rtl", "ltr", "auto"].includes(value.toLowerCase())) {
        safeElement.setAttribute(attr, value.toLowerCase());
      } else if (attr === "lang" && /^[a-zA-Z0-9-]{1,20}$/.test(value)) {
        safeElement.setAttribute(attr, value);
      } else if (attr === "scope" && ["row", "col", "rowgroup", "colgroup"].includes(value)) {
        safeElement.setAttribute(attr, value);
      } else if (attr === "data-anwar-verse" && value === "true") {
        safeElement.setAttribute(attr, "true");
      }
    }
    for (const child of Array.from(sourceNode.childNodes)) appendSafeNode(child, safeElement, depth + 1);
    targetParent.appendChild(safeElement);
  }

  function renderRichHtml(html, target) {
    if (typeof html !== "string" || !html.trim()) return false;
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const safe = document.createDocumentFragment();
    for (const child of Array.from(parsed.body.childNodes)) appendSafeNode(child, safe, 0);
    const visibleText = String(safe.textContent || "").replace(/[\u200B\u00A0\s]/gu, "");
    if (!visibleText) return false;
    target.replaceChildren(safe);
    wrapTables(target);
    return true;
  }

  function wrapTables(target) {
    for (const table of Array.from(target.querySelectorAll("table"))) {
      if (table.parentElement && table.parentElement.classList.contains("table-wrap")) continue;
      const wrapper = document.createElement("div");
      wrapper.className = "table-wrap";
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    }
  }

  function splitTableRows(text) {
    const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n").filter(line => line.trim());
    if (lines.length < 2) return null;
    let delimiter = null;
    if (lines.some(line => line.includes("\t"))) delimiter = "\t";
    else if (lines.filter(line => /^\s*\|.*\|\s*$/.test(line)).length >= 2) delimiter = "|";
    if (!delimiter) return null;

    let rows = lines.map(line => {
      let cells;
      if (delimiter === "|") {
        cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cell.trim());
      } else {
        cells = line.split("\t").map(cell => cell.trim());
      }
      return cells;
    });
    if (delimiter === "|" && rows.length > 1 && rows[1].every(cell => /^:?-{2,}:?$/.test(cell))) {
      rows.splice(1, 1);
    }
    const columns = rows[0].length;
    if (columns < 2 || columns > 20 || rows.length < 2
        || rows.some(row => row.length !== columns)) return null;
    return rows;
  }

  function renderDelimitedTable(text, target) {
    const rows = splitTableRows(text);
    if (!rows) return false;
    const wrapper = document.createElement("div");
    wrapper.className = "table-wrap";
    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    rows[0].forEach(value => {
      const cell = document.createElement("th");
      cell.textContent = value;
      headRow.appendChild(cell);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    rows.slice(1).forEach(row => {
      const tr = document.createElement("tr");
      row.forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        tr.appendChild(cell);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrapper.appendChild(table);
    target.replaceChildren(wrapper);
    return true;
  }

  function renderPlainText(text, target) {
    if (renderDelimitedTable(text, target)) return;
    const fragment = document.createDocumentFragment();
    const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
    lines.forEach(line => {
      const paragraph = document.createElement("p");
      paragraph.dir = "auto";
      paragraph.textContent = line || "\u00a0";
      fragment.appendChild(paragraph);
    });
    target.replaceChildren(fragment);
  }

  function renderDocument(payload) {
    currentDocumentTitle = payload.title;
    $("openedTitle").textContent = payload.title;
    const content = $("openedContent");
    content.replaceChildren();
    const richRendered = payload.html && renderRichHtml(payload.html, content);
    if (!richRendered) renderPlainText(payload.text, content);
    readerFontSize = 14;
    $("paperPages").dataset.fontSize = String(readerFontSize);
    readerBookmarks = [];
    $("homePanel").hidden = true;
    $("openFormPanel").hidden = true;
    $("readerTools").hidden = true;
    $("contentsPanel").hidden = true;
    $("pageJumpPanel").hidden = true;
    $("searchPanel").hidden = true;
    $("bookmarksPanel").hidden = true;
    $("documentPanel").hidden = false;
    paginateDocument();
    $("documentPanel").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function createReaderPage(template, title) {
    const page = template.cloneNode(true);
    page.removeAttribute("id");
    for (const node of Array.from(page.querySelectorAll("[id]"))) node.removeAttribute("id");
    const titleNode = page.querySelector(".paper-title");
    titleNode.textContent = title;
    titleNode.classList.add("paper-running-title");
    const content = page.querySelector(".paper-content");
    content.replaceChildren();
    content.classList.remove("paper-content--overflow");
    page.classList.remove("paper-page--overflow");
    return page;
  }

  function updateReaderPageNumbers() {
    const pages = Array.from($("paperPages").querySelectorAll(".paper-page"));
    pages.forEach((page, index) => {
      const number = page.querySelector(".paper-page-number");
      if (number) number.textContent = String(index + 1);
      page.dataset.pageNumber = String(index + 1);
    });
    return pages;
  }

  function paginateDocument() {
    const root = $("paperPages");
    const firstPage = $("paperPage");
    const firstContent = $("openedContent");
    const template = firstPage.cloneNode(true);
    const originalNodes = Array.from(firstContent.childNodes);
    root.replaceChildren(firstPage);

    // Measure all blocks in one layout pass. Reading scrollHeight after every
    // append would force repeated reflows on long documents and could stall
    // older Android devices.
    window.requestAnimationFrame(() => {
      const capacity = Math.max(1, firstContent.clientHeight);
      const groups = [];
      let currentGroup = [];
      let usedHeight = 0;
      let previousBottom = null;

      originalNodes.forEach(node => {
        let rect;
        if (node.nodeType === Node.TEXT_NODE) {
          const range = document.createRange();
          range.selectNode(node);
          rect = range.getBoundingClientRect();
        } else {
          rect = node.getBoundingClientRect();
        }
        const nodeHeight = Math.max(Number(rect.height) || 0, Number(node.offsetHeight) || 0);
        const gap = currentGroup.length && previousBottom !== null
          ? Math.max(0, rect.top - previousBottom)
          : 0;

        if (currentGroup.length && usedHeight + gap + nodeHeight > capacity + 2) {
          groups.push(currentGroup);
          currentGroup = [];
          usedHeight = 0;
          previousBottom = null;
        }

        const nextGap = currentGroup.length && previousBottom !== null
          ? Math.max(0, rect.top - previousBottom)
          : 0;
        currentGroup.push(node);
        usedHeight += nextGap + nodeHeight;
        previousBottom = rect.bottom;

        // A single table or paragraph can be taller than a page. Keep it
        // intact on its own expanded page rather than clipping or losing it.
        if (nodeHeight > capacity + 2) {
          groups.push(currentGroup);
          currentGroup = [];
          usedHeight = 0;
          previousBottom = null;
        }
      });
      if (currentGroup.length) groups.push(currentGroup);
      if (!groups.length) groups.push([]);

      groups.forEach((group, index) => {
        let page = firstPage;
        let content = firstContent;
        if (index > 0) {
          page = createReaderPage(template, currentDocumentTitle);
          content = page.querySelector(".paper-content");
          root.appendChild(page);
        }
        content.replaceChildren(...group);
        if (content.scrollHeight > content.clientHeight + 2) {
          page.classList.add("paper-page--overflow");
          content.classList.add("paper-content--overflow");
        }
      });

      updateReaderPageNumbers();
      updatePageJumpLimit();
      buildTableOfContents();
      renderBookmarks();
    });
  }

  function updatePageJumpLimit() {
    const total = $("paperPages").querySelectorAll(".paper-page").length;
    $("pageJumpInput").max = String(Math.max(1, total));
    $("pageJumpStatus").textContent = "عدد صفحات هذا العمل: " + total + ".";
  }

  function jumpToDocumentPage(event) {
    event.preventDefault();
    const requested = Number($("pageJumpInput").value);
    const pages = Array.from($("paperPages").querySelectorAll(".paper-page"));
    if (!Number.isInteger(requested) || requested < 1 || requested > pages.length) {
      $("pageJumpStatus").textContent = "أدخل رقمًا بين 1 و" + pages.length + ".";
      $("pageJumpInput").setAttribute("aria-invalid", "true");
      return;
    }
    $("pageJumpInput").removeAttribute("aria-invalid");
    pages[requested - 1].scrollIntoView({ behavior: "smooth", block: "start" });
    pages[requested - 1].classList.add("bookmark-target");
    window.setTimeout(() => pages[requested - 1].classList.remove("bookmark-target"), 1500);
    $("pageJumpStatus").textContent = "انتقلت إلى الصفحة " + requested + " من " + pages.length + ".";
  }

  function buildTableOfContents() {
    const list = $("contentsList");
    const empty = $("contentsEmpty");
    list.replaceChildren();
    const headings = Array.from($("paperPages").querySelectorAll(
      ".paper-content h1, .paper-content h2, .paper-content h3, .paper-content h4"
    ));
    const fragment = document.createDocumentFragment();
    headings.forEach((heading, index) => {
      const label = String(heading.textContent || "").trim();
      if (!label) return;
      heading.dataset.anouarxHeading = String(index + 1);
      const button = document.createElement("button");
      button.type = "button";
      const level = Number(heading.tagName.slice(1));
      button.className = "contents-item contents-level-" + level;
      button.textContent = label;
      button.addEventListener("click", () => {
        heading.scrollIntoView({ behavior: "smooth", block: "start" });
        heading.classList.add("search-result-active");
        window.setTimeout(() => heading.classList.remove("search-result-active"), 1500);
      });
      fragment.appendChild(button);
    });
    list.appendChild(fragment);
    empty.hidden = list.childElementCount > 0;
  }

  function normalizeSearchText(value) {
    return String(value || "")
      .normalize("NFC")
      .toLocaleLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/\s+/g, " ")
      .trim();
  }

  function runDocumentSearch(event) {
    if (event) event.preventDefault();
    const query = normalizeSearchText($("searchInput").value);
    const resultsNode = $("searchResults");
    const statusNode = $("searchStatus");
    resultsNode.replaceChildren();
    if (!query) {
      statusNode.textContent = "اكتب كلمة أو عبارة للبحث داخل العمل.";
      return;
    }

    const candidates = Array.from($("paperPages").querySelectorAll(
      ".paper-content p, .paper-content h1, .paper-content h2, .paper-content h3, .paper-content h4, .paper-content li, .paper-content td, .paper-content th, .paper-content blockquote, .paper-content pre"
    ));
    const results = [];
    candidates.forEach(element => {
      const text = String(element.textContent || "").replace(/\s+/g, " ").trim();
      const normalized = normalizeSearchText(text);
      if (!text || !normalized.includes(query)) return;
      const count = normalized.split(query).length - 1;
      results.push({ element, text, count });
    });

    if (!results.length) {
      statusNode.textContent = "لم يُعثر على تطابق داخل هذا العمل.";
      return;
    }

    const fragment = document.createDocumentFragment();
    results.forEach((result, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "search-result-item";
      button.textContent = (index + 1) + ". " + result.text.slice(0, 150);
      if (result.text.length > 150) button.textContent += "…";
      button.addEventListener("click", () => {
        result.element.scrollIntoView({ behavior: "smooth", block: "center" });
        result.element.classList.add("search-result-active");
        window.setTimeout(() => result.element.classList.remove("search-result-active"), 1800);
      });
      fragment.appendChild(button);
    });
    resultsNode.appendChild(fragment);
    const totalMatches = results.reduce((sum, item) => sum + item.count, 0);
    statusNode.textContent = "عُثر على " + results.length + " موضعًا يتضمن " + totalMatches + " تطابقًا.";
  }

  function showReaderPanel(panelId, buttonId) {
    const ids = ["contentsPanel", "pageJumpPanel", "searchPanel", "bookmarksPanel"];
    const target = $(panelId);
    const willOpen = target.hidden;
    ids.forEach(id => { $(id).hidden = true; });
    $("readerTools").hidden = !willOpen;
    if (willOpen) target.hidden = false;
    ["contentsButton", "pageJumpButton", "searchToggleButton", "bookmarkButton"].forEach(id => {
      $(id).setAttribute("aria-expanded", String(willOpen && id === buttonId));
    });
    if (willOpen && panelId === "searchPanel") {
      window.requestAnimationFrame(() => $("searchInput").focus());
    } else if (willOpen && panelId === "pageJumpPanel") {
      window.requestAnimationFrame(() => $("pageJumpInput").focus());
    }
  }

  function renderBookmarks() {
    const list = $("bookmarksList");
    const empty = $("bookmarksEmpty");
    list.replaceChildren();
    const fragment = document.createDocumentFragment();
    readerBookmarks.forEach(bookmark => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bookmark-item";
      button.textContent = "صفحة " + bookmark.pageNumber + " · " + bookmark.label;
      button.addEventListener("click", () => {
        window.scrollTo({ top: Math.max(0, bookmark.top - 18), behavior: "smooth" });
        const page = $("paperPages").querySelector('[data-page-number="' + bookmark.pageNumber + '"]');
        if (page) {
          page.classList.add("bookmark-target");
          window.setTimeout(() => page.classList.remove("bookmark-target"), 1800);
        }
      });
      fragment.appendChild(button);
    });
    list.appendChild(fragment);
    empty.hidden = readerBookmarks.length > 0;
  }

  function toggleReadingBookmark() {
    const pages = Array.from($("paperPages").querySelectorAll(".paper-page"));
    if (!pages.length) return;
    const marker = Math.min(Math.max(window.innerHeight * 0.32, 90), 210);
    const page = pages.find(item => item.getBoundingClientRect().bottom > marker) || pages[pages.length - 1];
    const pageNumber = Number(page.dataset.pageNumber || pages.indexOf(page) + 1);
    const existingIndex = readerBookmarks.findIndex(item => item.pageNumber === pageNumber);
    if (existingIndex >= 0) {
      readerBookmarks.splice(existingIndex, 1);
      status("أُزيلت علامة القراءة من الصفحة " + pageNumber + ".", "info");
    } else {
      const heading = page.querySelector(".paper-content h1, .paper-content h2, .paper-content h3, .paper-content h4");
      const label = heading ? String(heading.textContent || "").trim().slice(0, 54) : currentDocumentTitle;
      readerBookmarks.push({
        id: ++bookmarkSerial,
        pageNumber,
        label: label || "متابعة القراءة",
        top: window.scrollY + page.getBoundingClientRect().top
      });
      status("أُضيفت علامة قراءة للصفحة " + pageNumber + ".", "success");
    }
    renderBookmarks();
    showReaderPanel("bookmarksPanel", "bookmarkButton");
  }

  function refreshReaderPageOverflow() {
    const pages = Array.from($("paperPages").querySelectorAll(".paper-page"));
    pages.forEach(page => {
      const content = page.querySelector(".paper-content");
      if (!content) return;
      const overflow = content.scrollHeight > content.clientHeight + 2;
      page.classList.toggle("paper-page--overflow", overflow);
      content.classList.toggle("paper-content--overflow", overflow);
    });
    readerBookmarks.forEach(bookmark => {
      const page = pages.find(item => Number(item.dataset.pageNumber) === bookmark.pageNumber);
      if (page) bookmark.top = window.scrollY + page.getBoundingClientRect().top;
    });
  }

  function adjustReaderFont(amount) {
    readerFontSize = Math.max(11, Math.min(24, readerFontSize + amount));
    $("paperPages").dataset.fontSize = String(readerFontSize);
    window.requestAnimationFrame(() => {
      refreshReaderPageOverflow();
      renderBookmarks();
    });
    status("حجم خط القراءة: " + readerFontSize + "px.", "info");
  }

  function initializeReaderControls() {
    $("contentsButton").addEventListener("click", () => {
      buildTableOfContents();
      showReaderPanel("contentsPanel", "contentsButton");
    });
    $("pageJumpButton").addEventListener("click", () => {
      updatePageJumpLimit();
      showReaderPanel("pageJumpPanel", "pageJumpButton");
    });
    $("pageJumpForm").addEventListener("submit", jumpToDocumentPage);
    $("searchToggleButton").addEventListener("click", () => showReaderPanel("searchPanel", "searchToggleButton"));
    $("bookmarkButton").addEventListener("click", toggleReadingBookmark);
    $("decreaseFontButton").addEventListener("click", () => adjustReaderFont(-1));
    $("increaseFontButton").addEventListener("click", () => adjustReaderFont(1));
    $("searchForm").addEventListener("submit", runDocumentSearch);
  }

  async function openDocument(event) {
    event.preventDefault();
    if (!pendingWrapper) {
      status("اختر ملف AnouarX أولًا (.anouarx أو .anwarx قديم).", "warning");
      return;
    }
    const button = $("openButton");
    const password = String($("openPassword").value || "");
    if (countCharacters(password) < 12 || countCharacters(password) > 128) {
      status("أدخل عبارة مرور مفكرة أنوار الأساسية المستخدمة عند إنشاء الوثيقة.", "error");
      return;
    }

    button.disabled = true;
    try {
      const result = await window.AnwarVaultCrypto.decryptEnvelope(password, pendingWrapper.envelope);
      const payload = validatePayload(JSON.parse(result.plaintext));
      renderDocument(payload);
      if (pendingLibraryItemId && window.AnouarXLibrary
          && typeof window.AnouarXLibrary.documentOpened === "function") {
        window.AnouarXLibrary.documentOpened(payload);
      }
      $("openPassword").value = "";
      pendingWrapper = null;
      status("فُتحت الوثيقة. يمكنك قراءتها أو طباعتها أو حفظها بصيغة PDF.", "success");
    } catch (error) {
      status(error && error.message ? error.message : "عبارة المرور غير صحيحة أو أن الملف تالف.", "error");
    } finally {
      button.disabled = false;
    }
  }

  function requestOpen() {
    clearOpenedDocument();
    clearOpenForm();
    $("homePanel").hidden = true;
    if (window.AnouarXBridge && typeof window.AnouarXBridge.requestOpenDocument === "function") {
      window.AnouarXBridge.requestOpenDocument();
    } else {
      $("homePanel").hidden = false;
      status("افتح التطبيق على هاتف Android لاختيار ملف من الجهاز.", "warning");
    }
  }

  function printDocument() {
    if ($("documentPanel").hidden) return;
    if (window.AnouarXBridge && typeof window.AnouarXBridge.printDocument === "function") {
      window.AnouarXBridge.printDocument();
      status("اختر الطباعة أو «حفظ بصيغة PDF» من نافذة Android.", "info");
    } else {
      window.print();
    }
  }

  function receiveLibraryDocument(id, base64, sourceName) {
    receiveImportedFile(base64, sourceName, id);
  }

  function libraryChanged() {
    if (window.AnouarXLibrary && typeof window.AnouarXLibrary.refresh === "function") {
      window.AnouarXLibrary.refresh();
    }
  }

  function nativeStatus(message) {
    status(message, String(message).includes("تعذّر") ? "error" : "success");
  }

  function showOwnerCard() {
    $("ownerCard").hidden = false;
    $("closeOwnerCard").focus();
  }

  function closeOwnerCard() {
    $("ownerCard").hidden = true;
    $("ownerSecret").focus();
  }

  function clearSensitiveOnBackground() {
    $("openPassword").value = "";
    if (!$("openFormPanel").hidden) {
      clearOpenForm();
      $("homePanel").hidden = false;
    }
    if (!$("documentPanel").hidden) {
      clearOpenedDocument();
      pendingWrapper = null;
      $("homePanel").hidden = false;
    }
    if (window.AnouarXLibrary && typeof window.AnouarXLibrary.suspend === "function") {
      window.AnouarXLibrary.suspend();
    }
  }

  $("chooseFileButton").addEventListener("click", requestOpen);
  $("openForm").addEventListener("submit", openDocument);
  $("cancelOpenButton").addEventListener("click", showHome);
  $("closeDocumentButton").addEventListener("click", showHome);
  $("printButton").addEventListener("click", printDocument);
  initializeReaderControls();
  $("ownerSecret").addEventListener("click", showOwnerCard);
  $("closeOwnerCard").addEventListener("click", closeOwnerCard);
  $("ownerCard").addEventListener("click", event => {
    if (event.target === $("ownerCard")) closeOwnerCard();
  });

  window.AnouarX = Object.freeze({
    receiveImportedFile,
    receiveLibraryDocument,
    libraryChanged,
    nativeStatus,
    clearSensitiveOnBackground
  });

  if (window.AnouarXLibrary && typeof window.AnouarXLibrary.refresh === "function") {
    window.AnouarXLibrary.refresh();
  }

  if (!window.isSecureContext || !window.AnwarVaultCrypto || !window.crypto || !window.crypto.subtle) {
    status("التشفير الآمن غير متاح في بيئة التشغيل هذه.", "error");
  }
}());

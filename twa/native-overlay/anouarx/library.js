(function () {
  "use strict";

  const $ = id => document.getElementById(id);
  const CATEGORY_VALUES = ["قصائد", "نصوص أدبية", "مقالات وبحوث", "كتب ومراجع", "أخرى"];
  let items = [];
  let stats = { count: 0, favorites: 0, totalBytes: 0, maxBytes: 0 };
  let currentItemId = "";
  let editingItemId = "";

  function normalize(value) {
    return String(value || "")
      .normalize("NFC")
      .toLocaleLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/\s+/g, " ")
      .trim();
  }

  function formatBytes(value) {
    const bytes = Math.max(0, Number(value) || 0);
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function formatDate(value) {
    if (!value) return "لم يُفتح بعد";
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "—";
    try {
      return new Intl.DateTimeFormat("ar-MA", {
        day: "numeric", month: "short", year: "numeric"
      }).format(date);
    } catch {
      return date.toLocaleDateString();
    }
  }

  function coverClass(item) {
    const category = String(item.category || "");
    if (category === "قصائد") return "cover-poetry";
    if (category === "نصوص أدبية") return "cover-literature";
    if (category === "مقالات وبحوث") return "cover-research";
    if (category === "كتب ومراجع") return "cover-reference";
    return "cover-other";
  }

  function typeLabel(item) {
    return String(item.category || "أخرى");
  }

  function makeButton(label, className, action, ariaLabel) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    if (ariaLabel) button.setAttribute("aria-label", ariaLabel);
    button.addEventListener("click", action);
    return button;
  }

  function filteredItems() {
    const query = normalize($("librarySearch").value);
    const filter = $("libraryFilter").value;
    const sort = $("librarySort").value;

    let visible = items.filter(item => {
      if (filter === "favorites" && !item.favorite) return false;
      if (filter === "recent" && !item.lastOpenedAt) return false;
      if (filter !== "all" && filter !== "favorites" && filter !== "recent"
          && String(item.category || "أخرى") !== filter) return false;
      if (!query) return true;

      const tags = Array.isArray(item.tags) ? item.tags.join(" ") : "";
      const searchText = [
        item.title, item.fileName, item.category, item.snippet, tags
      ].join(" ");
      return normalize(searchText).includes(query);
    });

    const timestamp = value => {
      const result = Date.parse(value || "");
      return Number.isFinite(result) ? result : 0;
    };
    if (sort === "title") {
      visible.sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), "ar"));
    } else if (sort === "opened") {
      visible.sort((a, b) => timestamp(b.lastOpenedAt) - timestamp(a.lastOpenedAt)
        || timestamp(b.addedAt) - timestamp(a.addedAt));
    } else if (sort === "size") {
      visible.sort((a, b) => (Number(b.sizeBytes) || 0) - (Number(a.sizeBytes) || 0));
    } else {
      visible.sort((a, b) => timestamp(b.addedAt) - timestamp(a.addedAt));
    }
    return visible;
  }

  function updateStats() {
    $("libraryCount").textContent = String(Number(stats.count) || items.length);
    $("libraryFavorites").textContent = String(Number(stats.favorites)
      || items.filter(item => item.favorite).length);
    $("libraryStorage").textContent = formatBytes(stats.totalBytes || 0);
  }

  function updateCategoryFilter() {
    const select = $("libraryFilter");
    const current = select.value;
    const categories = Array.from(new Set(items.map(item => String(item.category || "أخرى"))))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, "ar"));
    select.replaceChildren();

    [["all", "كل الأعمال"], ["favorites", "المفضلة"], ["recent", "قُرئت مؤخرًا"]]
      .forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        select.appendChild(option);
      });
    categories.forEach(category => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      select.appendChild(option);
    });
    if (Array.from(select.options).some(option => option.value === current)) select.value = current;
  }

  function createCard(item) {
    const card = document.createElement("article");
    card.className = "library-card";

    const cover = document.createElement("div");
    cover.className = "library-cover " + coverClass(item);

    const top = document.createElement("div");
    top.className = "library-cover-top";
    const kind = document.createElement("span");
    kind.className = "library-cover-kind";
    kind.textContent = "ANOUARX · DOCUMENT";
    const category = document.createElement("span");
    category.className = "library-cover-category";
    category.textContent = typeLabel(item);
    top.append(kind, category);

    const title = document.createElement("h3");
    title.className = "library-cover-title";
    title.textContent = String(item.title || "عمل بلا عنوان");

    const bottom = document.createElement("div");
    bottom.className = "library-cover-bottom";
    const added = document.createElement("span");
    added.textContent = "أُضيف " + formatDate(item.addedAt);
    const size = document.createElement("span");
    size.textContent = formatBytes(item.sizeBytes);
    bottom.append(added, size);
    cover.append(top, title, bottom);

    const body = document.createElement("div");
    body.className = "library-card-content";
    const snippet = document.createElement("p");
    snippet.className = "library-card-snippet";
    snippet.textContent = String(item.snippet || "تظهر معاينة مختصرة بعد فتح العمل لأول مرة.");
    body.appendChild(snippet);

    if (Array.isArray(item.tags) && item.tags.length) {
      const tagList = document.createElement("div");
      tagList.className = "library-tag-list";
      item.tags.slice(0, 6).forEach(value => {
        const tag = document.createElement("span");
        tag.className = "library-tag";
        tag.textContent = String(value);
        tagList.appendChild(tag);
      });
      body.appendChild(tagList);
    }

    const meta = document.createElement("div");
    meta.className = "library-card-meta";
    const lastOpened = document.createElement("span");
    lastOpened.textContent = item.lastOpenedAt
      ? "آخر قراءة: " + formatDate(item.lastOpenedAt)
      : "لم يُقرأ بعد";
    const fileName = document.createElement("span");
    fileName.textContent = String(item.fileName || ".anouarx");
    meta.append(lastOpened, fileName);
    body.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "library-card-actions";
    const open = makeButton("فتح العمل", "library-open-button",
      () => openItem(item.id), "فتح " + String(item.title || "العمل"));
    const favourite = makeButton(item.favorite ? "مفضلة ✓" : "مفضلة",
      "library-favorite-button", () => toggleFavorite(item.id),
      item.favorite ? "إزالة من المفضلة" : "إضافة إلى المفضلة");
    favourite.setAttribute("aria-pressed", String(Boolean(item.favorite)));
    const manage = makeButton("إدارة", "library-edit-button",
      () => openEditor(item.id));
    actions.append(open, favourite, manage);
    body.appendChild(actions);

    const secondary = document.createElement("div");
    secondary.className = "library-card-secondary-actions";
    secondary.append(
      makeButton("تصدير النسخة المشفّرة", "library-export-button",
        () => exportItem(item.id)),
      makeButton("حذف من المكتبة", "library-delete-button",
        () => deleteItem(item.id))
    );
    body.appendChild(secondary);

    card.append(cover, body);
    return card;
  }

  function render() {
    updateStats();
    updateCategoryFilter();
    const visible = filteredItems();
    const grid = $("libraryGrid");
    const empty = $("libraryEmptyState");
    grid.replaceChildren();
    $("libraryResultCount").textContent = visible.length + " نتيجة";

    if (visible.length) {
      const fragment = document.createDocumentFragment();
      visible.forEach(item => fragment.appendChild(createCard(item)));
      grid.appendChild(fragment);
      grid.hidden = false;
      empty.hidden = true;
      return;
    }

    grid.hidden = true;
    empty.hidden = false;
    const hasItems = items.length > 0;
    $("libraryEmptyTitle").textContent = hasItems ? "لا توجد نتائج مطابقة" : "مكتبتك تبدأ بعملك الأول";
    $("libraryEmptyCopy").textContent = hasItems
      ? "غيّر كلمة البحث أو اختر تصنيفًا آخر."
      : "أضف وثائق AnouarX المشفّرة لتنشئ مكتبة محلية مستقلة. تُنسخ الوثيقة إلى مساحة التطبيق الخاصة؛ ولا يرسل AnouarX محتواها إلى خادم.";
    $("emptyImportButton").textContent = hasItems ? "إضافة عمل آخر" : "إضافة أول عمل";
  }

  function refresh() {
    const bridge = window.AnouarXBridge;
    if (!bridge || typeof bridge.getLibraryIndex !== "function") {
      items = [];
      stats = { count: 0, favorites: 0, totalBytes: 0 };
      render();
      return;
    }

    try {
      const result = JSON.parse(bridge.getLibraryIndex());
      if (result.error) throw new Error(result.error);
      items = Array.isArray(result.items) ? result.items : [];
      stats = result.stats || { count: items.length, favorites: 0, totalBytes: 0 };
      render();
    } catch (error) {
      items = [];
      stats = { count: 0, favorites: 0, totalBytes: 0 };
      render();
      if (window.AnouarX && typeof window.AnouarX.nativeStatus === "function") {
        window.AnouarX.nativeStatus(error && error.message ? error.message : "تعذّرت قراءة فهرس المكتبة.");
      }
    }
  }

  function importDocument() {
    if (window.AnouarXBridge && typeof window.AnouarXBridge.requestLibraryImport === "function") {
      window.AnouarXBridge.requestLibraryImport();
    } else if (window.AnouarX) {
      window.AnouarX.nativeStatus("استيراد الأعمال إلى المكتبة متاح في تطبيق AnouarX على Android.");
    }
  }

  function openItem(id) {
    if (!/^[a-f0-9-]{36}$/i.test(String(id || ""))) return;
    if (window.AnouarXBridge && typeof window.AnouarXBridge.openLibraryDocument === "function") {
      window.AnouarXBridge.openLibraryDocument(id);
    }
  }

  function toggleFavorite(id) {
    const item = items.find(value => value.id === id);
    if (!item || !window.AnouarXBridge) return;
    window.AnouarXBridge.updateLibraryMetadata(
      id, item.title, item.category, JSON.stringify(item.tags || []), !item.favorite
    );
    refresh();
  }

  function exportItem(id) {
    if (/^[a-f0-9-]{36}$/i.test(String(id || "")) && window.AnouarXBridge) {
      window.AnouarXBridge.exportLibraryDocument(id);
    }
  }

  function deleteItem(id) {
    const item = items.find(value => value.id === id);
    if (!item || !window.AnouarXBridge) return;
    const accepted = window.confirm(
      "حذف «" + String(item.title || "هذا العمل") + "» من مكتبة AnouarX؟\n\nسيُحذف فقط النسخ الداخلية للتطبيق. الملف الأصلي الذي استوردته لن يتغير."
    );
    if (accepted) window.AnouarXBridge.deleteLibraryDocument(id);
  }

  function openEditor(id) {
    const item = items.find(value => value.id === id);
    if (!item) return;
    editingItemId = id;
    $("libraryEditTitle").value = String(item.title || "");
    $("libraryEditTags").value = Array.isArray(item.tags) ? item.tags.join("، ") : "";
    $("libraryEditFavorite").checked = Boolean(item.favorite);
    const category = String(item.category || "أخرى");
    const select = $("libraryEditCategory");
    const known = Array.from(select.options).some(option => option.value === category);
    select.value = known ? category : "custom";
    $("libraryCustomCategoryWrap").hidden = known;
    $("libraryCustomCategory").value = known ? "" : category;
    $("libraryEditOverlay").hidden = false;
    $("libraryEditTitle").focus();
  }

  function closeEditor() {
    $("libraryEditOverlay").hidden = true;
    editingItemId = "";
  }

  function saveEditor(event) {
    event.preventDefault();
    if (!editingItemId || !window.AnouarXBridge) return;
    const title = String($("libraryEditTitle").value || "").trim();
    const selected = $("libraryEditCategory").value;
    const category = selected === "custom"
      ? String($("libraryCustomCategory").value || "").trim()
      : selected;
    const tags = String($("libraryEditTags").value || "")
      .split(/[,،;؛]/).map(value => value.trim()).filter(Boolean).slice(0, 12);
    if (!title || !category) {
      window.AnouarX.nativeStatus("أدخل عنوانًا وتصنيفًا صالحين.", "warning");
      return;
    }
    window.AnouarXBridge.updateLibraryMetadata(
      editingItemId, title, category, JSON.stringify(tags), $("libraryEditFavorite").checked
    );
    closeEditor();
    refresh();
  }

  function documentOpened(payload) {
    if (!currentItemId || !window.AnouarXBridge
        || typeof window.AnouarXBridge.updateLibraryPreview !== "function") return;
    let snippet = String(payload && payload.text || "").replace(/\s+/g, " ").trim();
    if (!snippet && payload && typeof payload.html === "string") {
      const parsed = new DOMParser().parseFromString(payload.html, "text/html");
      snippet = String(parsed.body.textContent || "").replace(/\s+/g, " ").trim();
    }
    window.AnouarXBridge.updateLibraryPreview(
      currentItemId,
      String(payload && payload.title || "عمل بلا عنوان"),
      String(payload && payload.kind || "document"),
      snippet.slice(0, 280)
    );
  }

  function setCurrentItem(id) {
    currentItemId = /^[a-f0-9-]{36}$/i.test(String(id || "")) ? id : "";
  }

  function clearCurrentItem() {
    currentItemId = "";
  }

  function suspend() {
    items = [];
    stats = { count: 0, favorites: 0, totalBytes: 0, maxBytes: 0 };
    currentItemId = "";
    $("libraryGrid").replaceChildren();
    $("libraryGrid").hidden = true;
    $("libraryEmptyState").hidden = true;
    $("libraryCount").textContent = "—";
    $("libraryFavorites").textContent = "—";
    $("libraryStorage").textContent = "—";
    $("libraryResultCount").textContent = "";
    $("librarySearch").value = "";
    $("libraryFilter").replaceChildren();
    [["all", "كل الأعمال"], ["favorites", "المفضلة"], ["recent", "قُرئت مؤخرًا"]]
      .forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        $("libraryFilter").appendChild(option);
      });
    $("libraryEditTitle").value = "";
    $("libraryEditTags").value = "";
    $("libraryCustomCategory").value = "";
    $("libraryEditFavorite").checked = false;
    $("libraryCustomCategoryWrap").hidden = true;
    editingItemId = "";
    $("libraryEditOverlay").hidden = true;
  }

  function initialize() {
    $("importLibraryButton").addEventListener("click", importDocument);
    $("emptyImportButton").addEventListener("click", importDocument);
    $("librarySearch").addEventListener("input", render);
    $("libraryFilter").addEventListener("change", render);
    $("librarySort").addEventListener("change", render);
    $("libraryEditForm").addEventListener("submit", saveEditor);
    $("libraryEditClose").addEventListener("click", closeEditor);
    $("libraryEditCancel").addEventListener("click", closeEditor);
    $("libraryEditCategory").addEventListener("change", () => {
      const custom = $("libraryEditCategory").value === "custom";
      $("libraryCustomCategoryWrap").hidden = !custom;
      if (custom) $("libraryCustomCategory").focus();
    });
    $("libraryEditOverlay").addEventListener("click", event => {
      if (event.target === $("libraryEditOverlay")) closeEditor();
    });
    window.addEventListener("keydown", event => {
      if (event.key === "Escape" && !$("libraryEditOverlay").hidden) closeEditor();
    });
  }

  window.AnouarXLibrary = Object.freeze({
    initialize,
    refresh,
    documentOpened,
    setCurrentItem,
    clearCurrentItem,
    suspend
  });

  initialize();
}());

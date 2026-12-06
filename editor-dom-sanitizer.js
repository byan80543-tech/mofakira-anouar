/* ANWAR EDITOR DOM SANITIZER
 * Removes active markup and unsafe attributes from the live rich-text editor.
 * This is a browser-side defense-in-depth layer, not a replacement for CSP or
 * server-side authorization. The saved-note sanitizer remains in app-core.js.
 */
(function installAnwarEditorDomSanitizer(root) {
  'use strict';

  const ALLOWED_TAGS = new Set([
    'DIV', 'P', 'BR', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'DEL', 'INS',
    'SUB', 'SUP', 'S', 'STRIKE', 'CODE', 'PRE', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'FONT',
    'H1', 'H2', 'H3', 'H4', 'HR', 'TABLE', 'THEAD', 'TBODY', 'TFOOT',
    'TR', 'TH', 'TD', 'CAPTION', 'A'
  ]);
  const SAFE_STYLES = new Set([
    'color', 'background-color', 'font-size', 'font-family', 'font-weight',
    'font-style', 'text-decoration', 'text-align', 'line-height'
  ]);
  const observedEditors = new WeakMap();
  const UNSAFE_STYLE_VALUE =
    /(url\s*\(|expression|javascript:|@import|behavior|-moz-binding|\\|[{}<>])/i;

  function isSafeLink(value) {
    try {
      const url = new root.URL(String(value || '').trim());
      if (url.protocol === 'https:') return !!url.hostname && !url.username && !url.password;
      if (url.protocol === 'mailto:') {
        const address = url.pathname, at = address.indexOf('@'), domain = address.slice(at + 1);
        return at > 0 && at === address.lastIndexOf('@') && !/\s/.test(address) &&
          domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.');
      }
    } catch (error) {}
    return false;
  }

  function sanitizeStyle(element, rawValue) {
    const kept = [];
    for (const declaration of String(rawValue || '').split(';')) {
      const colon = declaration.indexOf(':');
      if (colon < 1) continue;
      const property = declaration.slice(0, colon).trim().toLowerCase();
      const value = declaration.slice(colon + 1).trim();
      if (!SAFE_STYLES.has(property) || !value || UNSAFE_STYLE_VALUE.test(value)) continue;
      kept.push(property + ':' + value);
    }
    const normalized = kept.join(';');
    if (normalized) {
      if (element.getAttribute('style') !== normalized) element.setAttribute('style', normalized);
    } else {
      element.removeAttribute('style');
    }
  }

  function sanitizeNode(node) {
    if (!node) return;
    if (node.nodeType === 8) {
      node.remove();
      return;
    }
    if (node.nodeType !== 1) return;

    if (node.tagName === 'A' && !isSafeLink(node.getAttribute('href'))) {
      const children = Array.from(node.childNodes || []);
      children.forEach(sanitizeNode);
      node.replaceWith(...children);
      return;
    }
    if (!ALLOWED_TAGS.has(node.tagName)) {
      const children = Array.from(node.childNodes || []);
      children.forEach(sanitizeNode);
      node.replaceWith(...children);
      return;
    }

    for (const attribute of Array.from(node.attributes || [])) {
      const name = String(attribute.name || '').toLowerCase();
      if (name === 'style') {
        sanitizeStyle(node, attribute.value);
      } else if (
        (node.tagName === 'DIV' && name === 'class' && attribute.value === 'v') ||
        (node.tagName === 'TABLE' && name === 'class' && attribute.value === 'anwar-tool-table') ||
        (node.tagName === 'UL' && name === 'class' && attribute.value === 'anwar-tool-checklist') ||
        (node.tagName === 'HR' && name === 'class' && attribute.value === 'anwar-tool-page-break')
      ) {
        // Retain only the exact classes used by native editor structures.
      } else if (node.tagName === 'A' && name === 'href' && isSafeLink(attribute.value)) {
        // Only absolute HTTPS and mailto destinations are retained.
      } else if (node.tagName === 'A' && name === 'rel' && attribute.value === 'noopener noreferrer') {
        // Retain the fixed no-opener relation set emitted by the link tool.
      } else if (node.tagName === 'FONT' && (name === 'color' || name === 'face')) {
        // Legacy FONT formatting remains supported by the existing editor.
      } else if (node.tagName === 'FONT' && name === 'size' && /^[1-7]$/.test(attribute.value)) {
        // Keep only the historical numeric FONT size values.
      } else {
        node.removeAttribute(attribute.name);
      }
    }

    for (const child of Array.from(node.childNodes || [])) sanitizeNode(child);
  }

  function sanitizeHtml(value) {
    const template = root.document.createElement('template');
    template.innerHTML = String(value == null ? '' : value);
    for (const child of Array.from(template.content.childNodes || [])) sanitizeNode(child);
    return template.innerHTML;
  }

  function patchHtmlSinks(editor) {
    const descriptor = root.Element &&
      Object.getOwnPropertyDescriptor(root.Element.prototype, 'innerHTML');
    if (descriptor && descriptor.get && descriptor.set) {
      Object.defineProperty(editor, 'innerHTML', {
        configurable: true,
        enumerable: descriptor.enumerable,
        get() { return descriptor.get.call(this); },
        set(value) { descriptor.set.call(this, sanitizeHtml(value)); }
      });
    }

    const nativeInsertAdjacentHTML = editor.insertAdjacentHTML;
    if (typeof nativeInsertAdjacentHTML === 'function') {
      Object.defineProperty(editor, 'insertAdjacentHTML', {
        configurable: true,
        writable: true,
        value(position, markup) {
          return nativeInsertAdjacentHTML.call(this, position, sanitizeHtml(markup));
        }
      });
    }
  }

  function observe(editor) {
    if (!editor || editor.nodeType !== 1 || typeof root.MutationObserver !== 'function') {
      return Object.freeze({ disconnect() {} });
    }
    if (observedEditors.has(editor)) return observedEditors.get(editor);

    patchHtmlSinks(editor);
    let cleaning = false;
    const clean = records => {
      if (cleaning) return;
      cleaning = true;
      try {
        for (const record of records) {
          if (record.type === 'attributes') {
            const target = record.target;
            if (target && target !== editor && editor.contains(target)) sanitizeNode(target);
            continue;
          }
          if (record.type === 'childList') {
            for (const node of Array.from(record.addedNodes || [])) {
              if (node === editor || editor.contains(node)) sanitizeNode(node);
            }
          }
        }
      } finally {
        cleaning = false;
      }
    };

    for (const child of Array.from(editor.childNodes || [])) sanitizeNode(child);
    const observer = new root.MutationObserver(clean);
    observer.observe(editor, { childList: true, subtree: true, attributes: true });
    observedEditors.set(editor, observer);
    return observer;
  }

  root.AnwarEditorDomSanitizer = Object.freeze({ sanitizeHtml, observe });
  const initialEditor = root.document && root.document.getElementById('pg');
  if (initialEditor) observe(initialEditor);
})(globalThis);

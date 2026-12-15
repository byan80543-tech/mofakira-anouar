/* A narrowly scoped bridge for the signed Android TWA. Chrome/PWA stays web-only. */
(function () {
 'use strict';
 if (window.__anwarTwaNativeBridgeInstalled) return;
 window.__anwarTwaNativeBridgeInstalled = true;

 const TRUSTED_TWA_SOURCE_ORIGIN = 'https://mofakira-anouar.pages.dev';
 const MAX_NATIVE_MESSAGE_CHARS = 150000;
 const MAX_ANOUARX_DOCUMENT_CHARS = 12 * 1024 * 1024 + 32768;
 const ANOUARX_CHUNK_CHARS = 60000;
 let nativePort = null;
 let ready = false;

 function parseMessage(value) {
  if (typeof value !== 'string' || value.length > MAX_NATIVE_MESSAGE_CHARS) return null;
  try {
   const parsed = JSON.parse(value);
   return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch (_error) {
   return null;
  }
 }

 function dispatchStatus(data) {
  if (!data || data.type !== 'ANWAR_ADHAN_STATUS') return;
  const message = typeof data.message === 'string' ? data.message.slice(0, 240) : '';
  const state = ['success', 'pending', 'error'].includes(data.state) ? data.state : 'pending';
  window.dispatchEvent(new CustomEvent('anwar-native-adhan-status', {
   detail: Object.freeze({ message, state })
  }));
 }

 function receiveNativeMessage(raw) {
  const data = parseMessage(raw);
  if (!data) return;
  dispatchStatus(data);
  if (data.type === 'ANOUARX_IMPORT_RESULT') {
   const detail = Object.freeze({
    requestId: typeof data.requestId === 'string' ? data.requestId.slice(0, 80) : '',
    state: ['success', 'error'].includes(data.state) ? data.state : 'error',
    message: typeof data.message === 'string' ? data.message.slice(0, 240) : '',
    itemId: typeof data.itemId === 'string' ? data.itemId.slice(0, 36) : ''
   });
   window.dispatchEvent(new CustomEvent('anouarx-library-import-result', { detail }));
  }
 }

 window.addEventListener('message', function (event) {
  if (event.origin !== TRUSTED_TWA_SOURCE_ORIGIN) return;

  const data = parseMessage(event.data);
  if (!data) return;

  if (data.type === 'ANWAR_NATIVE_BRIDGE_INIT') {
   const port = event.ports && event.ports[0];
   if (!port || typeof port.postMessage !== 'function' || ready) return;

   nativePort = port;
   nativePort.onmessage = function (portEvent) {
    receiveNativeMessage(portEvent.data);
   };
   if (typeof nativePort.start === 'function') nativePort.start();
   ready = true;

   function postRawNativeMessage(payload) {
    if (!ready || !nativePort || typeof payload !== 'string'
        || payload.length > MAX_NATIVE_MESSAGE_CHARS) return false;
    try {
     nativePort.postMessage(payload);
     return true;
    } catch (_error) {
     return false;
    }
   }

   window.AnwarAdhanBridge = Object.freeze({
    get ready() { return ready; },
    postMessage(value) {
     if (!ready || !nativePort) return false;
     let payload;
     try {
      payload = typeof value === 'string' ? value : JSON.stringify(value);
     } catch (_error) {
      return false;
     }
     if (typeof payload !== 'string') return false;
     if (payload.length <= MAX_NATIVE_MESSAGE_CHARS) {
      return postRawNativeMessage(payload);
     }

     // TWA Custom Tabs messages cross Binder. Send a large encrypted AnouarX
     // document as ordered, bounded chunks so no single IPC message is large.
     let request;
     try { request = JSON.parse(payload); } catch (_error) { return false; }
     if (!request || request.type !== 'ANOUARX_IMPORT'
         || typeof request.document !== 'string'
         || request.document.length > MAX_ANOUARX_DOCUMENT_CHARS
         || typeof request.requestId !== 'string'
         || request.requestId.length > 80) return false;

     const document = request.document;
     const totalChunks = Math.ceil(document.length / ANOUARX_CHUNK_CHARS);
     if (totalChunks < 1 || totalChunks > 220) return false;

     const begin = JSON.stringify({
      type: 'ANOUARX_IMPORT_BEGIN',
      requestId: request.requestId,
      fileName: String(request.fileName || 'AnouarX.anouarx').slice(0, 240),
      totalLength: document.length,
      totalChunks
     });
     if (!postRawNativeMessage(begin)) return false;

     for (let index = 0; index < totalChunks; index += 1) {
      const chunk = JSON.stringify({
       type: 'ANOUARX_IMPORT_CHUNK',
       requestId: request.requestId,
       index,
       data: document.slice(index * ANOUARX_CHUNK_CHARS, (index + 1) * ANOUARX_CHUNK_CHARS)
      });
      if (!postRawNativeMessage(chunk)) return false;
     }
     return postRawNativeMessage(JSON.stringify({
      type: 'ANOUARX_IMPORT_END',
      requestId: request.requestId
     }));
    }
   });

   try {
    nativePort.postMessage(JSON.stringify({ type: 'ANWAR_WEB_BRIDGE_READY', version: 1 }));
   } catch (_error) {
    ready = false;
    nativePort = null;
    return;
   }
   window.dispatchEvent(new CustomEvent('anwar-native-bridge-ready'));
   return;
  }

  dispatchStatus(data);
 }, false);
})();
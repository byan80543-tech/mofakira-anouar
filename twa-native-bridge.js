/* A narrowly scoped bridge for the signed Android TWA. Chrome/PWA stays web-only. */
(function () {
 'use strict';
 if (window.__anwarTwaNativeBridgeInstalled) return;
 window.__anwarTwaNativeBridgeInstalled = true;

 const TRUSTED_TWA_SOURCE_ORIGIN = 'https://mofakira-anouar.pages.dev';
 let nativePort = null;
 let ready = false;

 function parseMessage(value) {
  if (typeof value !== 'string' || value.length > 150000) return null;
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

   window.AnwarAdhanBridge = Object.freeze({
    get ready() { return ready; },
    postMessage(value) {
     if (!ready || !nativePort) return false;
     const payload = typeof value === 'string' ? value : JSON.stringify(value);
     if (typeof payload !== 'string' || payload.length > 150000) return false;
     try {
      nativePort.postMessage(payload);
      return true;
     } catch (_error) {
      return false;
     }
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
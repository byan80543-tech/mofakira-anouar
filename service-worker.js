/* Fast local app-shell delivery with background navigation refresh.
 * Bump CACHE_NAME for each published release so the approved worker precaches
 * the matching HTML, update checker and local assets before activation.
 * v268 refreshes the verified TWA source-origin bridge and direct Android permission flow.
 * v277 refreshes vault recovery and local-only tasbih speech; v278 rebuilds the shell after the final HTML revision; v279 closes unversioned local asset references.
 * v280 rebuilds the shell for the December 2 writing-tools drawer refinement.
 * v282 refreshes the shell for the updated writing toolbar; v283 switches tool panels to inline scrollable ribbon sections; v285 serves the external ribbon controller; v291 kept the contextual label visible; v292 replaces it with an inline, actionable context panel; v293 refreshes the shell after the final editor-context UI and test refinements.
 * v294 adds the compact caret-following formatting strip while preserving the original bottom ribbon.
 * v295 rebuilds the shell after the final toolbar and browser-test updates.
 * v296 refreshes the shell for the unified contextual writing suite and deferred export actions.
 * v297 rebuilds the shell after the final toolbar action map and browser coverage updates.
 * v298 refreshes the shell after the final contextual toolbar UI and behavior adjustments.
 * v299 refreshes the shell for inline custom color controls and the final editor test fixture.
 * v300 refreshes the shell after preserving selection through native color-picker completion.
 * v301 refreshes the shell with the complete paragraph alignment command set.
 * v302 refreshes the shell after active-note control synchronization.
 * v303 refreshes the shell after preserving inline select choices across focus restoration.
 * v305 refreshes the contextual writing toolbar asset after the unified suite update and keeps the HTML/worker asset versions coherent.
 * v306 includes the bounded update-save wait so a stalled encrypted write cannot leave the app inert.
 * v307 rebuilds the shell after the matching index.html cache-key update.
 * v308 aligns vault passphrase input limits with the cryptographic contract and fixes active-font cycling.
 * v309 rebuilds the app shell after the final vault input markup correction.
 * v310 removes the redundant fixed bottom ribbon from mobile writing mode.
 * v311 rebuilds the app shell after finalizing the ribbon-removal stylesheet and test.
 */
'use strict';
const CACHE_NAME='anwar-shell-2026-12-03-v311';
const APP_BASE=new URL('./',self.registration.scope);
const SHELL_ASSETS=[
 './index.html',
 './inline-ribbon-panels.js?v=20261202-1',
 './editor-contextual-tools.js?v=20261203-4',
 './editor-writing-intelligence.js?v=20261203-4',
 './assets/tasbih-tulip-garden.avif',
 './manifest.webmanifest',
 './icon-192.png',
 './icon-512.png',
 './app-core.js',
 './adhkar-page-theme.js',
 './ibtihalat-radio.js',
 './ibtihalat-radio.css',
 './vendor/praytime.js',
 './local-prayer-engine.js',
 './twa-native-bridge.js',
 './assets/adhan/beautiful-adhan.ogg',
 './prayer-times.js',
 './prayer-card-design.css',
 './local-speech-privacy.js',
 './protective-adhkar.js',
 './anwar-shield-3d.js',
 './anwar-behavior-sentinel.js',
 './editor-dom-sanitizer.js',
 './tasbih-controller.js',
 './official-adhkar.js',
 './vault-crypto.js',
 './vault-storage.js',
 './vault-device-unlock.js',
 './toolbar-back-navigation.js',
 './api-gateway-config.js',
 './click-guard.js',
 './floating-panels.js',
 './floating-panels.css',
 './update-notice-v2.js',
 './update-notice-v2.css',
 './assets/royal-rose-closed.svg',
 './assets/royal-rose-open.svg',
 './assets/tulip-cutout.svg',
 './assets/tasbih-backdrop.svg',
 './assets/tasbih-medallion.svg',
 './assets/tasbih-mosque-emblem.svg'
];

self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  await cache.addAll(SHELL_ASSETS);
  // Do not skip waiting: the visitor approves the update after pending edits are saved.
 })());
});

self.addEventListener('message',event=>{
 if(!event.data||event.data.type!=='ANOUAR_ACTIVATE_UPDATE')return;
 const sourceUrl=event.source&&event.source.url;
 if(!sourceUrl)return;
 let source;
 try{source=new URL(sourceUrl)}catch(error){return}
 if(source.origin!==self.location.origin||!source.pathname.startsWith(APP_BASE.pathname))return;
 event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith('anwar-shell-')&&key!==CACHE_NAME).map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});

async function findCachedNavigation(cache,request){
 return await cache.match(request,{ignoreSearch:true})||
  await cache.match(APP_BASE.href)||
  await cache.match(new URL('index.html',APP_BASE).href);
}

async function refreshNavigation(request){
 const response=await fetch(request);
 if(response&&response.ok&&response.type==='basic'){
  try{
   const cache=await caches.open(CACHE_NAME);
   await cache.put(request,response.clone());
  }catch(error){
   // A cache write failure must never block a successful page response.
  }
 }
 return response;
}

async function cacheFirst(request){
 const cache=await caches.open(CACHE_NAME);
 const cached=await cache.match(request,{ignoreSearch:true});
 if(cached)return cached;
 const response=await fetch(request);
 if(response&&response.ok&&response.type==='basic'){
  try{await cache.put(request,response.clone())}catch(error){}
 }
 return response;
}

self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin||!url.pathname.startsWith(APP_BASE.pathname))return;

 if(request.mode==='navigate'){
  const cachePromise=caches.open(CACHE_NAME);
  const cachedPromise=cachePromise.then(cache=>findCachedNavigation(cache,request));
  // Start the network refresh after the cache lookup, but never make the
  // visitor wait for it when a usable page is already stored locally.
  const refreshPromise=cachedPromise.then(()=>refreshNavigation(request));
  event.waitUntil(refreshPromise.then(()=>undefined).catch(()=>undefined));
  event.respondWith((async()=>{
   const cached=await cachedPromise;
   if(cached)return cached;
   try{
    const fresh=await refreshPromise;
    if(fresh)return fresh;
   }catch(error){}
   return new Response('مفكرة أنوار غير متاحة دون اتصال بعد أول زيارة ناجحة.',{
    status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}
   });
  })());
  return;
 }

 // The update checker and its stylesheet are part of the versioned local
 // shell. The new worker precaches them; do not block every page load on a
 // separate network request for these render-critical resources.
 event.respondWith(cacheFirst(request));
});

/* Anwar notebook click-burst guard.
 * Rate-limit repeated activation of one control, never the whole application.
 * Navigation, recovery and update controls are always kept responsive.
 */
(function installAnwarClickGuard(root){
 'use strict';
 const doc=root.document;
 const body=doc&&doc.body;
 if(!body||typeof doc.addEventListener!=='function'||typeof doc.createElement!=='function')return;

 const MAX_CLICKS=10;
 const WINDOW_MS=2000;
 const COOLDOWN_MS=5000;
 const NOTICE_MS=2400;
 const CONTROL_SELECTOR='button, a[href], summary, [role="button"], input[type="button"], input[type="submit"]';
 const EXEMPT_SELECTOR=[
  '#tasbihPanel button','#tasbihPanel input','#tasbihPanel select','#tasbihPanel textarea',
  '#tasbihPanel [role="button"]','#anwarFloatTap','#adhkarTasbihToggle',
  '[data-anwar-counter-tap]','.adhkar-note-dismiss',
  '#adhkarContent .protective-entry-menu','#adhkarContent .adhkar-font-picker',
  '#adhkarFontDialog','[data-anwar-prayer-permission]',
  '#anouarUpdateNotice','#storageRecoveryNotice','#vaultGate',
  '#vaultDeviceSetupDialog'
 ].join(', ');
 const states=new WeakMap();
 let noticeTimer=null;

 const notice=doc.createElement('div');
 notice.id='anwar-click-guard-notice';
 notice.setAttribute('role','alert');
 notice.setAttribute('aria-live','assertive');
 notice.textContent='تم إيقاف تكرار الضغط على هذا الزر مؤقتًا. يمكنك متابعة استخدام بقية المفكرة.';
 Object.assign(notice.style,{
  position:'fixed',
  zIndex:'2147483000',
  left:'50%',
  bottom:'calc(22px + env(safe-area-inset-bottom, 0px))',
  transform:'translateX(-50%)',
  width:'max-content',
  maxWidth:'92vw',
  boxSizing:'border-box',
  padding:'11px 16px',
  border:'1px solid #d8bd7c',
  borderRadius:'14px',
  background:'#123b61',
  color:'#fff',
  boxShadow:'0 5px 20px rgba(0,0,0,.24)',
  font:'600 13px/1.7 Tahoma, sans-serif',
  textAlign:'center',
  direction:'rtl',
  opacity:'0',
  pointerEvents:'none',
  transition:'opacity .16s ease'
 });
 body.appendChild(notice);

 function clock(){
  return root.performance&&typeof root.performance.now==='function'
   ?root.performance.now()
   :Date.now();
 }
 function cancelClick(event){
  event.preventDefault();
  event.stopImmediatePropagation();
 }
 function showNotice(){
  notice.style.opacity='1';
  if(noticeTimer!==null)root.clearTimeout(noticeTimer);
  noticeTimer=root.setTimeout(()=>{
   notice.style.opacity='0';
   noticeTimer=null;
  },NOTICE_MS);
 }
 function handleClick(event){
  if(!event||event.isTrusted!==true||event.detail===0)return;
  const target=event.target;
  if(!target||!body.contains(target)||target===notice||
     (typeof notice.contains==='function'&&notice.contains(target)))return;
  if(typeof target.closest!=='function')return;

  // Only rate-limit actual controls. A rapid sequence across different buttons
  // must never disable navigation, editing, or the rest of the notebook.
  const control=target.closest(CONTROL_SELECTOR);
  if(!control||control.disabled||control.getAttribute?.('aria-disabled')==='true')return;
  if(typeof control.closest==='function'&&control.closest(EXEMPT_SELECTOR))return;

  const timestamp=clock();
  let state=states.get(control);
  if(!state){
   state={times:[],cooldownUntil:0};
   states.set(control,state);
  }
  if(timestamp<state.cooldownUntil){
   cancelClick(event);
   return;
  }

  state.times=state.times.filter(time=>timestamp-time<WINDOW_MS);
  state.times.push(timestamp);
  if(state.times.length>MAX_CLICKS){
   state.times.length=0;
   state.cooldownUntil=timestamp+COOLDOWN_MS;
   cancelClick(event);
   showNotice();
  }
 }
 doc.addEventListener('click',handleClick,true);
})(globalThis);

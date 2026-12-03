import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const code=fs.readFileSync(new URL('../click-guard.js',import.meta.url),'utf8');
let now=0,handler=null,nextTimer=0;
const timers=new Map();
const CONTROL_SELECTOR='button, a[href], summary, [role="button"], input[type="button"], input[type="submit"]';
const EXEMPT_SELECTOR='#tasbihPanel button, #tasbihPanel input, #tasbihPanel select, #tasbihPanel textarea, #tasbihPanel [role="button"], #anwarFloatTap, #adhkarTasbihToggle, [data-anwar-counter-tap], .adhkar-note-dismiss, #adhkarContent .protective-entry-menu, #adhkarContent .adhkar-font-picker, #adhkarFontDialog, [data-anwar-prayer-permission], #anouarUpdateNotice, #storageRecoveryNotice, #vaultGate, #vaultDeviceSetupDialog';

function makeControl(id,{exempt=false,disabled=false}={}){
 return {
  id,inside:true,disabled,
  attributes:{},
  getAttribute(name){return this.attributes[name]??null},
  closest(selector){
   if(selector===CONTROL_SELECTOR)return this;
   if(selector===EXEMPT_SELECTOR)return exempt?this:null;
   return null;
  }
 };
}
function makeChild(control){
 return {
  inside:true,
  closest(selector){return selector===CONTROL_SELECTOR?control:selector===EXEMPT_SELECTOR&&control.exempt?control:null},
  control
 };
}
const first=makeControl('first');
const second=makeControl('second');
const update=makeControl('update',{exempt:true});update.exempt=true;
const recovery=makeControl('recovery',{exempt:true});recovery.exempt=true;
const tasbih=makeControl('tasbih',{exempt:true});tasbih.exempt=true;
const outside={inside:false,closest(){return null}};
const body={
 children:[],
 appendChild(node){this.children.push(node)},
 contains(target){return !!target&&target.inside===true}
};
const document={
 body,
 createElement(tag){
  return {tagName:tag.toUpperCase(),id:'',textContent:'',style:{},attributes:{},
   setAttribute(name,value){this.attributes[name]=String(value)},
   contains(){return false}};
 },
 addEventListener(type,callback,capture){
  assert.equal(type,'click');
  assert.equal(capture,true);
  handler=callback;
 }
};
const sandbox={
 document,
 performance:{now:()=>now},
 setTimeout(callback,delay){const id=++nextTimer;timers.set(id,{callback,delay});return id},
 clearTimeout(id){timers.delete(id)},
 Date
};
vm.runInNewContext(code,sandbox,{timeout:2000});
assert.equal(typeof handler,'function','guard registers a capturing click listener');
const notice=body.children.find(node=>node.id==='anwar-click-guard-notice');
assert.ok(notice,'guard creates one accessible warning notice');
assert.equal(notice.attributes.role,'alert','warning is announced to assistive technology');

function tap({trusted=true,detail=1,target=first}={}){
 const event={isTrusted:trusted,detail,target,defaultPrevented:false,stopped:false,
  preventDefault(){this.defaultPrevented=true},
  stopImmediatePropagation(){this.stopped=true}};
 handler(event);
 return event;
}

// Keyboard, synthetic, and outside clicks are never rate-limited.
assert.equal(tap({trusted:false}).defaultPrevented,false,'synthetic clicks remain unaffected');
assert.equal(tap({detail:0}).defaultPrevented,false,'keyboard activation remains unaffected');
assert.equal(tap({target:outside}).defaultPrevented,false,'outside clicks are ignored');

// Clicks across different controls do not accumulate into a global freeze.
for(let i=0;i<15;i++){
 now=i*50;
 assert.equal(tap({target:i%2?first:second}).defaultPrevented,false,'different controls remain independently responsive');
}

// Ten rapid activations of one control are allowed; the 11th only blocks that control.
for(let i=0;i<10;i++){
 now=2000+i*100;
 assert.equal(tap({target:first}).defaultPrevented,false,'tap '+(i+1)+' of 10 on one control is allowed');
}
now=3000;
const eleventh=tap({target:first});
assert.equal(eleventh.defaultPrevented,true,'the 11th rapid tap on one control is prevented');
assert.equal(eleventh.stopped,true,'the blocked tap does not reach the control handler');
assert.equal(notice.style.opacity,'1','the anti-repeat warning appears');

// The cooldown is local to that control: all other controls remain usable.
now=3100;
assert.equal(tap({target:first}).defaultPrevented,true,'the repeated control stays in cooldown');
assert.equal(tap({target:second}).defaultPrevented,false,'another control remains responsive during cooldown');

// Recovery and update controls always remain clickable, including during cooldown.
for(const target of [update,recovery,tasbih]){
 for(let i=0;i<15;i++){
  now=3200+i*20;
  assert.equal(tap({target}).defaultPrevented,false,'recovery/update/special controls remain exempt');
 }
}

// The same control becomes usable again after its cooldown.
now=8100;
assert.equal(tap({target:first}).defaultPrevented,false,'the original control recovers after cooldown');
assert.equal(notice.style.opacity,'1','one warning notice remains instead of repeated overlays');

console.log('Click guard tests passed: per-control cooldown, no global freeze, keyboard exemption, and update/recovery exemptions.');

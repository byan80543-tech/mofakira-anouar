/* Anwar Paper Vault — standalone encrypted portable documents. */
(function installAnwarPaperVault(root){
 'use strict';
 const FORMAT='anwar-paper-document';
 const CONTENT_FORMAT='anwar-paper-content';
 const DEVICE_UNLOCK_FORMAT='anwar-paper-device-unlock';
 const DEVICE_UNLOCK_VERSION=1;
 const VERSION=1;
 const MAX_FILE_BYTES=12*1024*1024;
 const MAX_TEXT_CHARACTERS=50000;
 const MAX_TITLE_CHARACTERS=200;
 const $=id=>root.document.getElementById(id);
 let pendingEnvelope=null;
 let pendingDeviceEnvelope=null;
 let pendingFileName='';
 let installPromptEvent=null;

 function setStatus(message,tone='info'){
  const status=$('anwarPaperVaultStatus');
  if(!status)return;
  status.textContent=String(message||'');
  status.dataset.tone=tone;
 }
 function isStandalone(){
  try{
   return !!((root.matchMedia&&root.matchMedia('(display-mode: standalone)').matches)||
    (root.navigator&&root.navigator.standalone===true));
  }catch(_error){return false}
 }
 function refreshInstallButton(){
  const button=$('anwarPaperInstallBtn');
  if(!button)return;
  const installed=isStandalone();
  button.disabled=installed;
  button.textContent=installed?'مفكرة أنوار مثبتة على هذا الجهاز':'تثبيت مفكرة أنوار كتطبيق على الهاتف';
  button.setAttribute('aria-label',installed?'مفكرة أنوار مثبتة على هذا الجهاز':'تثبيت مفكرة أنوار كتطبيق على الهاتف');
 }
 function installInstructions(){
  const userAgent=String(root.navigator&&root.navigator.userAgent||'');
  if(/iPhone|iPad|iPod/i.test(userAgent)){
   return 'على iPhone أو iPad: افتح مفكرة أنوار في Safari، ثم اضغط «مشاركة» واختر «إضافة إلى الشاشة الرئيسية».';
  }
  return 'على Android: افتح قائمة المتصفح (⋮)، ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». لا يُنزّل هذا الزر ملف APK.';
 }
 async function installAnwarApp(){
  const button=$('anwarPaperInstallBtn');
  if(isStandalone()){
   setStatus('مفكرة أنوار مثبتة بالفعل وتعمل كتطبيق على هذا الجهاز.','success');
   refreshInstallButton();
   return;
  }
  const promptEvent=installPromptEvent;
  if(!promptEvent){setStatus(installInstructions(),'info');return}
  installPromptEvent=null;
  if(button)button.disabled=true;
  try{
   await promptEvent.prompt();
   const choice=await promptEvent.userChoice;
   if(choice&&choice.outcome==='accepted'){
    setStatus('وافق المتصفح على تثبيت مفكرة أنوار. أكمل خطوة التأكيد التي تظهر على الهاتف.','success');
   }else{
    setStatus('لم يكتمل التثبيت. يمكنك طلبه مجددًا من قائمة المتصفح.','info');
   }
  }catch(error){
   setStatus('تعذّر فتح نافذة التثبيت. '+installInstructions(),'warning');
  }finally{refreshInstallButton()}
 }
 function openOwnershipDialog(){
  const dialog=$('ownerDialog');
  if(!dialog)return;
  if(typeof root.AnwarShowOwnerPanel==='function')root.AnwarShowOwnerPanel('owner');
  else $('ownerTab')?.click();
  if(!dialog.open)dialog.showModal();
 }
 function hasOpenNotebook(){
  const shield=$('vaultLockBtn');
  return !!(shield&&shield.dataset.encrypted==='true'&&shield.dataset.locked!=='true');
 }
 function countCharacters(value){return Array.from(String(value||'')).length}
 function cleanPreview(title,text){
  const titleNode=$('anwarPaperPreviewTitle');
  const textNode=$('anwarPaperPreviewText');
  if(titleNode)titleNode.textContent=title||'وثيقة أنوار';
  if(textNode){
   textNode.textContent=text||'ستظهر نصوص الوثيقة هنا بعد فتحها أو تجهيزها للحفظ.';
   textNode.dir='auto';
  }
 }
 function clearSensitiveFields(){
  for(const id of ['anwarPaperCreatePassword','anwarPaperConfirmPassword','anwarPaperOpenPassword']){
   const field=$(id);if(field)field.value='';
  }
 }
 function clearPending(){
  pendingEnvelope=null;pendingDeviceEnvelope=null;pendingFileName='';
  const name=$('anwarPaperSelectedFile');if(name)name.textContent='';
  const form=$('anwarPaperOpenForm');if(form)form.hidden=true;
  const patternButton=$('anwarPaperOpenWithPattern');if(patternButton){patternButton.hidden=true;patternButton.disabled=false}
  clearSensitiveFields();
 }
 function openDialog(){
  const dialog=$('anwarPaperVaultDialog');
  if(!dialog)return;
  if(!hasOpenNotebook()){
   setStatus('افتح المفكرة أولًا من درع أنوار، ثم افتح الخزان الورقي.','warning');
   return;
  }
  if(!dialog.open)dialog.showModal();
  setStatus('وثائقك تُنشأ وتُفتح على هذا الجهاز فقط؛ لا رفع ولا مزامنة سحابية.','info');
 }
 function prepareCurrentNote(){
  const titleField=$('t'),body=$('pg');
  const title=String(titleField&&titleField.value||'').trim().slice(0,MAX_TITLE_CHARACTERS);
  const text=String(body&&(body.innerText||body.textContent)||'').replace(/\u00a0/g,' ').trim();
  if(!text)throw new Error('لا يوجد نص في صفحة الكتابة لحفظه.');
  if(countCharacters(text)>MAX_TEXT_CHARACTERS)throw new Error('يتجاوز النص حد المفكرة البالغ 50,000 محرف.');
  return {title:title||'وثيقة أنوار',text};
 }
 function downloadEncryptedDocument(envelope,deviceUnlockEnvelope){
  const wrapper={format:FORMAT,version:VERSION,envelope};
  if(deviceUnlockEnvelope){
   wrapper.deviceUnlock={format:DEVICE_UNLOCK_FORMAT,version:DEVICE_UNLOCK_VERSION,envelope:deviceUnlockEnvelope};
  }
  const blob=new Blob([JSON.stringify(wrapper)],{type:'application/vnd.anwar.paper+json'});
  const url=URL.createObjectURL(blob);
  const anchor=root.document.createElement('a');
  const now=new Date(),pad=n=>String(n).padStart(2,'0');
  const stamp=now.getFullYear()+pad(now.getMonth()+1)+pad(now.getDate())+'-'+pad(now.getHours())+pad(now.getMinutes());
  anchor.href=url;
  anchor.download='anwar-document-'+stamp+'.anwarx';
  anchor.hidden=true;
  root.document.body.append(anchor);
  anchor.click();
  anchor.remove();
  root.setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 async function createEncryptedDocument(event){
  event.preventDefault();
  const submit=$('anwarPaperCreateSubmit');
  const password=String($('anwarPaperCreatePassword')&&$('anwarPaperCreatePassword').value||'');
  const confirmation=String($('anwarPaperConfirmPassword')&&$('anwarPaperConfirmPassword').value||'');
  if(!hasOpenNotebook()){setStatus('قُفلت المفكرة. افتح درع أنوار ثم أعد المحاولة.','warning');return}
  if(password!==confirmation){setStatus('عبارتا المرور غير متطابقتين.','error');return}
  if(countCharacters(password)<12||countCharacters(password)>128){setStatus('استخدم عبارة مرور من 12 إلى 128 محرفًا.','error');return}
  if(submit)submit.disabled=true;
  try{
   const note=prepareCurrentNote();
   const payload={format:CONTENT_FORMAT,version:VERSION,title:note.title,text:note.text,createdAt:new Date().toISOString()};
   const plaintext=JSON.stringify(payload);
   const cryptoApi=root.AnwarVaultCrypto;
   if(!cryptoApi)throw new Error('تعذّر تحميل خدمة التشفير المحلية.');
   const created=await cryptoApi.createVault(password,plaintext);
   const verified=await cryptoApi.decryptWithKey(created.key,created.envelope);
   if(verified!==plaintext)throw new Error('تعذّر التحقق من الوثيقة بعد تشفيرها؛ لم يُنزّل أي ملف.');
   let deviceUnlockEnvelope=null;
   let masterPassword='';
   const deviceApi=root.AnwarDeviceUnlock;
   try{
    if(deviceApi&&deviceApi.nativeBridgeAvailable()){
     try{masterPassword=await deviceApi.nativeUnlockPassword()}
     catch(error){if(!(error&&error.code==='needs_setup'))throw error}
    }else if(deviceApi&&deviceApi.isTrustedOrigin()&&deviceApi.isConfigured()){
     masterPassword=await deviceApi.unlockPassword();
    }
    if(masterPassword){
     const wrapped=await cryptoApi.createVault(masterPassword,password);
     const checked=await cryptoApi.decryptWithKey(wrapped.key,wrapped.envelope);
     if(checked!==password)throw new Error('تعذّر التحقق من ربط الوثيقة بقفل الهاتف.');
     deviceUnlockEnvelope=wrapped.envelope;
    }
   }catch(error){
    // Device verification is an optional convenience. A cancelled or unavailable
    // device prompt must never block creation of the independently protected file.
    deviceUnlockEnvelope=null;
    console.info('لم يُربط ملف anwarx بقفل الجهاز؛ ستظل عبارة مروره المستقلة فعالة.',error);
   }finally{masterPassword=''}
   downloadEncryptedDocument(created.envelope,deviceUnlockEnvelope);
   cleanPreview(note.title,note.text);
   setStatus(deviceUnlockEnvelope
    ?'اكتمل التشفير. نُزّلت وثيقة .anwarx ويمكن فتحها أيضًا بنمط الهاتف على الجهاز المرتبط، وتظل عبارة مرورها صالحة على الأجهزة الأخرى.'
    :'اكتمل التشفير. نُزّلت وثيقة .anwarx بعبارة مرورها المستقلة. لربطها بنمط الهاتف، فعّل فتح الهاتف من درع أنوار ثم أنشئ الوثيقة من جديد.',
    deviceUnlockEnvelope?'success':'warning');
   clearSensitiveFields();
  }catch(error){
   console.warn('تعذّر إنشاء وثيقة أنوار المشفرة',error);
   setStatus(error&&error.message?error.message:'تعذّر إنشاء الوثيقة؛ لم تتغير أعمال المفكرة.','error');
  }finally{if(submit)submit.disabled=false}
 }
 function validateContent(payload){
  if(!payload||typeof payload!=='object'||Array.isArray(payload)||
     payload.format!==CONTENT_FORMAT||payload.version!==VERSION||
     typeof payload.title!=='string'||typeof payload.text!=='string'||
     typeof payload.createdAt!=='string'){
   throw new Error('محتوى وثيقة أنوار غير مكتمل أو غير مدعوم.');
  }
  if(!payload.title.trim()||countCharacters(payload.title)>MAX_TITLE_CHARACTERS||
     !payload.text.trim()||countCharacters(payload.text)>MAX_TEXT_CHARACTERS){
   throw new Error('محتوى الوثيقة فارغ أو يتجاوز الحدود المعتمدة.');
  }
  const date=Date.parse(payload.createdAt);
  if(!Number.isFinite(date))throw new Error('تاريخ الوثيقة غير صالح.');
  return {title:payload.title,text:payload.text};
 }
 async function handleSelectedFile(event){
  const file=event.target.files&&event.target.files[0];
  event.target.value='';
  clearPending();
  if(!file)return;
  if(file.size<=0||file.size>MAX_FILE_BYTES){setStatus('حجم الملف غير صالح أو يتجاوز 12 ميغابايت.','error');return}
  try{
   const raw=await file.text();
   const wrapper=JSON.parse(raw);
   if(!wrapper||typeof wrapper!=='object'||Array.isArray(wrapper)||
      wrapper.format!==FORMAT||wrapper.version!==VERSION||!wrapper.envelope){
    throw new Error('هذا الملف ليس وثيقة أنوار مشفرة مدعومة.');
   }
   root.AnwarVaultCrypto.validateEnvelope(wrapper.envelope);
   let deviceEnvelope=null;
   if(wrapper.deviceUnlock!==undefined){
    const shortcut=wrapper.deviceUnlock;
    if(!shortcut||typeof shortcut!=='object'||Array.isArray(shortcut)||
       shortcut.format!==DEVICE_UNLOCK_FORMAT||shortcut.version!==DEVICE_UNLOCK_VERSION||!shortcut.envelope){
     throw new Error('بيانات فتح الهاتف المرفقة بالوثيقة غير صالحة.');
    }
    root.AnwarVaultCrypto.validateEnvelope(shortcut.envelope);
    deviceEnvelope=shortcut.envelope;
   }
   pendingEnvelope=wrapper.envelope;
   pendingDeviceEnvelope=deviceEnvelope;
   pendingFileName=String(file.name||'وثيقة أنوار').slice(0,180);
   const name=$('anwarPaperSelectedFile');if(name)name.textContent=pendingFileName;
   const form=$('anwarPaperOpenForm');if(form)form.hidden=false;
   const patternButton=$('anwarPaperOpenWithPattern');if(patternButton)patternButton.hidden=!pendingDeviceEnvelope;
   setStatus(pendingDeviceEnvelope
    ?'فُحص غلاف الملف. يمكنك فتحه بعبارة مروره أو بنمط الهاتف المرتبط بهذه الوثيقة على جهازها الأصلي.'
    :'تم فحص غلاف الملف. أدخل عبارة المرور التي استُخدمت عند إنشاء هذه الوثيقة.','info');
   $('anwarPaperOpenPassword')?.focus();
  }catch(error){
   pendingEnvelope=null;pendingFileName='';
   setStatus(error&&error.message?error.message:'تعذّر قراءة ملف الوثيقة.','error');
  }
 }
 async function openEncryptedDocumentWithPattern(){
  const button=$('anwarPaperOpenWithPattern');
  if(!pendingEnvelope||!pendingDeviceEnvelope){setStatus('لا تحتوي هذه الوثيقة على ربط بفتح الهاتف. استخدم عبارة مرورها.','warning');return}
  if(button)button.disabled=true;
  let masterPassword='',documentPassword='';
  try{
   const deviceApi=root.AnwarDeviceUnlock;
   if(!deviceApi)throw new Error('وحدة فتح الهاتف غير متاحة. استخدم عبارة مرور الوثيقة.');
   if(deviceApi.nativeBridgeAvailable())masterPassword=await deviceApi.nativeUnlockPassword();
   else if(deviceApi.isTrustedOrigin()&&deviceApi.isConfigured())masterPassword=await deviceApi.unlockPassword();
   else throw new Error('لا يوجد نمط هاتف مرتبط بهذه النسخة. افتح الملف بعبارة مروره الأصلية.');
   const secret=await root.AnwarVaultCrypto.decryptEnvelope(masterPassword,pendingDeviceEnvelope);
   documentPassword=secret.plaintext;
   if(countCharacters(documentPassword)<12||countCharacters(documentPassword)>128){
    throw new Error('تعذّر التحقق من عبارة الوثيقة المحمية بقفل الهاتف. استخدم عبارة المرور الأصلية.');
   }
   const decrypted=await root.AnwarVaultCrypto.decryptEnvelope(documentPassword,pendingEnvelope);
   const payload=JSON.parse(decrypted.plaintext);
   const documentData=validateContent(payload);
   cleanPreview(documentData.title,documentData.text);
   setStatus('فُتحت الوثيقة بعد التحقق بنمط الهاتف. تبقى عبارة مرورها الأصلية صالحة لفتحها على الأجهزة الأخرى.','success');
   clearSensitiveFields();
  }catch(error){
   setStatus(error&&error.message?error.message:'تعذّر فتح الوثيقة بالنمط. استخدم عبارة مرور الوثيقة الأصلية.','error');
  }finally{
   masterPassword='';documentPassword='';
   if(button)button.disabled=false;
  }
 }
 async function openEncryptedDocument(event){
  event.preventDefault();
  const submit=$('anwarPaperOpenSubmit');
  const password=String($('anwarPaperOpenPassword')&&$('anwarPaperOpenPassword').value||'');
  if(!pendingEnvelope){setStatus('اختر ملف .anwarx أولًا.','warning');return}
  if(countCharacters(password)<12||countCharacters(password)>128){setStatus('أدخل عبارة المرور الصحيحة (من 12 إلى 128 محرفًا).','error');return}
  if(submit)submit.disabled=true;
  try{
   const decrypted=await root.AnwarVaultCrypto.decryptEnvelope(password,pendingEnvelope);
   const payload=JSON.parse(decrypted.plaintext);
   const documentData=validateContent(payload);
   cleanPreview(documentData.title,documentData.text);
   setStatus('فُتحت الوثيقة بنجاح: '+pendingFileName+'. بقيت نسخة الملف الأصلية كما هي.','success');
   clearSensitiveFields();
  }catch(error){
   console.warn('تعذّر فتح وثيقة أنوار المشفرة',error);
   setStatus(error&&error.message?error.message:'تعذّر فتح الوثيقة؛ قد تكون عبارة المرور غير صحيحة أو الملف تالفًا.','error');
   const field=$('anwarPaperOpenPassword');if(field){field.value='';field.focus()}
  }finally{if(submit)submit.disabled=false}
 }
 function init(){
  const dialog=$('anwarPaperVaultDialog');
  const launch=$('anwarPaperVaultBtn');
  const close=$('anwarPaperVaultClose');
  const saveStart=$('anwarPaperSaveStart');
  const openStart=$('anwarPaperOpenStart');
  const filePicker=$('anwarPaperFilePicker');
  const ownerSecret=$('anwarPaperOwnerSecret');
  const installButton=$('anwarPaperInstallBtn');
  const createForm=$('anwarPaperCreateForm');
  const openForm=$('anwarPaperOpenForm');
  const patternOpen=$('anwarPaperOpenWithPattern');
  if(!dialog||!launch||dialog.dataset.initialized==='true')return;
  dialog.dataset.initialized='true';
  launch.addEventListener('click',openDialog);
  close?.addEventListener('click',()=>dialog.close());
  ownerSecret?.addEventListener('click',openOwnershipDialog);
  installButton?.addEventListener('click',installAnwarApp);
  refreshInstallButton();
  root.addEventListener('beforeinstallprompt',event=>{
   event.preventDefault();
   installPromptEvent=event;
   refreshInstallButton();
  });
  root.addEventListener('appinstalled',()=>{
   installPromptEvent=null;
   refreshInstallButton();
   setStatus('تم تثبيت مفكرة أنوار كتطبيق على هذا الجهاز.','success');
  });
  saveStart?.addEventListener('click',()=>{
   try{
    if(!hasOpenNotebook())throw new Error('افتح المفكرة أولًا من درع أنوار.');
    const note=prepareCurrentNote();
    cleanPreview(note.title,note.text);
    $('anwarPaperCreateForm').hidden=false;
    $('anwarPaperOpenForm').hidden=true;
    clearSensitiveFields();
    setStatus('اختر عبارة مرور خاصة بهذه الوثيقة. لا تُحفظ العبارة داخل الملف أو المفكرة.','info');
    $('anwarPaperCreatePassword')?.focus();
   }catch(error){setStatus(error.message||'تعذّر تجهيز النص.','error')}
  });
  openStart?.addEventListener('click',()=>{
   clearPending();
   $('anwarPaperCreateForm').hidden=true;
   filePicker?.click();
  });
  filePicker?.addEventListener('change',handleSelectedFile);
  createForm?.addEventListener('submit',createEncryptedDocument);
  openForm?.addEventListener('submit',openEncryptedDocument);
  patternOpen?.addEventListener('click',openEncryptedDocumentWithPattern);
  dialog.addEventListener('close',()=>{
   clearPending();
   $('anwarPaperCreateForm').hidden=true;
   cleanPreview('وثيقة أنوار','ستظهر نصوص الوثيقة هنا بعد فتحها أو تجهيزها للحفظ.');
   setStatus('','info');
  });
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  root.document.addEventListener('keydown',event=>{if(event.key==='Escape'&&dialog.open)dialog.close()});
 }
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});
 else init();
})(globalThis);

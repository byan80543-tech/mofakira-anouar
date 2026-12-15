/* One-tap encrypted export from the active Anwar notebook page to AnouarX. */
(function installAnouarXExport(root){
 'use strict';
 const doc=root.document;
 if(!doc)return;
 const FORMAT='anouarx-document';
 const CONTENT_FORMAT='anouarx-document-content';
 const VERSION=1;
 const MAX_TEXT_CHARACTERS=450000;
 const MAX_RICH_HTML=1000000;
 const MAX_FILE_BYTES=12*1024*1024;
 const ALLOWED_TAGS=new Set([
  'P','DIV','BR','STRONG','B','EM','I','U','S','BLOCKQUOTE','UL','OL','LI',
  'TABLE','THEAD','TBODY','TFOOT','TR','TH','TD','CAPTION','H1','H2','H3',
  'H4','PRE','CODE','HR','SPAN'
 ]);
 const DROP_TAGS='script,style,iframe,object,embed,svg,math,form,input,button,textarea,select,video,audio,canvas';
 const $=id=>doc.getElementById(id);
 let exporting=false;
 let pendingDownloadUrl=null;

 function countCharacters(value){return Array.from(String(value||'')).length}
 function showStatus(message,tone='info',download){
  const node=$('toast');
  if(!node)return;
  node.replaceChildren(doc.createTextNode(String(message||'')));
  node.dataset.tone=tone;
  node.classList.remove('anouarx-download-ready');
  if(download){
   const action=doc.createElement('a');
   action.href=download.url;
   action.download=download.fileName;
   action.className='anouarx-download-action';
   action.textContent='تنزيل الملف الآن';
   action.setAttribute('aria-label','تنزيل ملف AnouarX المشفّر');
   node.append(doc.createTextNode(' '),action);
   node.classList.add('anouarx-download-ready');
  }
  node.classList.add('s');
  root.clearTimeout(showStatus.timer);
  showStatus.timer=root.setTimeout(()=>{
   node.classList.remove('s','anouarx-download-ready');
  },download?20000:5600);
 }
 function sanitizeRichContent(editor){
  const clone=editor.cloneNode(true);
  clone.querySelectorAll(DROP_TAGS).forEach(node=>node.remove());
  // Preserve native two-cell صدر/عجز verse rows as a borderless table.
  clone.querySelectorAll('.v').forEach(verse=>{
   const cells=Array.from(verse.children).slice(0,2);
   if(!cells.length)return;
   const table=doc.createElement('table');
   table.setAttribute('data-anwar-verse','true');
   table.setAttribute('dir','rtl');
   const tbody=doc.createElement('tbody'),row=doc.createElement('tr');
   cells.forEach(sourceCell=>{
    const cell=doc.createElement('td');
    while(sourceCell.firstChild)cell.appendChild(sourceCell.firstChild);
    row.appendChild(cell);
   });
   tbody.appendChild(row);table.appendChild(tbody);verse.replaceWith(table);
  });
  Array.from(clone.querySelectorAll('*')).forEach(node=>{
   if(!ALLOWED_TAGS.has(node.tagName)){
    node.replaceWith(...Array.from(node.childNodes));
    return;
   }
   Array.from(node.attributes).forEach(attribute=>{
    const name=attribute.name.toLowerCase(),value=attribute.value;
    if(name==='colspan'||name==='rowspan'){
     const number=Number(value);
     if(!Number.isInteger(number)||number<1||number>20)node.removeAttribute(attribute.name);
    }else if(name==='dir'){
     if(!['rtl','ltr','auto'].includes(value.toLowerCase()))node.removeAttribute(attribute.name);
     else node.setAttribute('dir',value.toLowerCase());
    }else if(name==='lang'){
     if(!/^[a-zA-Z0-9-]{1,20}$/.test(value))node.removeAttribute(attribute.name);
    }else if(name==='scope'){
     if(!['row','col','rowgroup','colgroup'].includes(value))node.removeAttribute(attribute.name);
    }else{
     node.removeAttribute(attribute.name);
    }
   });
  });
  return clone.innerHTML;
 }
 function collectCurrentDocument(){
  const editor=$('pg');
  if(!editor)throw new Error('تعذّر العثور على صفحة الكتابة الحالية.');
  const title=String($('t')?.value||'').trim().slice(0,200)||'عمل من مفكرة أنوار';
  const text=String(editor.innerText||editor.textContent||'')
   .replace(/\u00a0/g,' ').replace(/\r\n?/g,'\n').trim();
  if(!text)throw new Error('صفحة الكتابة فارغة؛ اكتب عملًا أولًا ثم صدّره إلى AnouarX.');
  if(countCharacters(text)>MAX_TEXT_CHARACTERS){
   throw new Error('تجاوز العمل حد AnouarX البالغ 450,000 محرف. قسّمه إلى أعمال أصغر ثم أعد التصدير.');
  }
  const html=sanitizeRichContent(editor);
  if(html.length>MAX_RICH_HTML){
   throw new Error('تنسيق العمل كبير جدًا للتصدير الآمن. خفّف التنسيق أو قسّم العمل ثم أعد المحاولة.');
  }
  return {format:CONTENT_FORMAT,version:VERSION,title,text,createdAt:new Date().toISOString(),html};
 }
 function downloadDocument(payload,envelope,documentKind){
  const id=typeof root.crypto?.randomUUID==='function'
   ?root.crypto.randomUUID()
   :Array.from(root.crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
  const wrapper={
   format:FORMAT,version:VERSION,id,
   title:payload.title,
   kind:['poem','text','idea','collection'].includes(documentKind)?documentKind:(doc.querySelector('#pg .v, #pg .poem, #pg [data-kind="poem"], #pg table[data-anwar-verse="true"]')?'poem':'document'),
   createdAt:payload.createdAt,updatedAt:payload.createdAt,
   envelope
  };
  const serialized=JSON.stringify(wrapper);
  const size=new TextEncoder().encode(serialized).byteLength;
  if(size<=0||size>MAX_FILE_BYTES)throw new Error('حجم ملف AnouarX تجاوز الحد الآمن البالغ 12 ميغابايت.');
  const now=new Date(),pad=value=>String(value).padStart(2,'0');
  const stamp=now.getFullYear()+pad(now.getMonth()+1)+pad(now.getDate())+'-'+
   pad(now.getHours())+pad(now.getMinutes())+pad(now.getSeconds());
  const fileName='AnouarX-'+stamp+'.anouarx';

  // Inside the Android Memo app, hand the encrypted file directly to its
  // embedded AnouarX library. Browser/PWA sessions without this native bridge
  // keep the portable Downloads fallback below.
  const webViewBridge=root.AnouarDocumentBridge;
  const twaBridge=root.AnwarAdhanBridge&&root.AnwarAdhanBridge.ready===true
   ?root.AnwarAdhanBridge:null;
  const nativeBridge=webViewBridge||twaBridge;
  if(nativeBridge&&typeof nativeBridge.postMessage==='function'){
   const requestId=typeof root.crypto?.randomUUID==='function'
    ?root.crypto.randomUUID()
    :stamp+'-'+Math.random().toString(16).slice(2);
   try{
    const accepted=nativeBridge.postMessage(JSON.stringify({
     type:'ANOUARX_IMPORT',
     version:1,
     requestId,
     fileName,
     document:serialized
    }));
    if(accepted!==false)return {fileName,native:true,twa:!webViewBridge,requestId};
   }catch(_error){
    // Preserve the ordinary file download if the native bridge is unavailable.
   }
  }

  const blob=new Blob([serialized],{type:'application/vnd.anouarx.document+json'});
  const url=root.URL.createObjectURL(blob);
  // Keep the object URL alive for the visible fallback link. The first
  // programmatic click may be blocked after asynchronous encryption on mobile.
  if(pendingDownloadUrl)root.URL.revokeObjectURL(pendingDownloadUrl);
  pendingDownloadUrl=url;
  const anchor=doc.createElement('a');
  anchor.href=url;
  anchor.download=fileName;
  anchor.hidden=true;
  doc.body.append(anchor);
  anchor.click();
  anchor.remove();
  root.setTimeout(()=>{
   if(pendingDownloadUrl===url){
    root.URL.revokeObjectURL(url);
    pendingDownloadUrl=null;
   }
  },10*60*1000);
  return {url,fileName,native:false};
 }
 async function exportAllSavedWorks(){
  const button=$('anouarxExportBtn');
  if(exporting)return;
  exporting=true;
  if(button)button.disabled=true;
  try{
   const exporter=root.AnwarVaultDocumentExport;
   if(!exporter||typeof exporter.createAllWorksEnvelope!=='function'){
    throw new Error('خدمة تجميع أعمال AnouarX غير جاهزة. حدّث المفكرة وافتحها بعد التحقق من الخزنة.');
   }
   const bundle=await exporter.createAllWorksEnvelope();
   const payload=bundle&&bundle.payload,envelope=bundle&&bundle.envelope;
   if(!payload||!envelope||!Number.isInteger(bundle.count)||bundle.count<1){
    throw new Error('لم تكتمل حزمة أعمال AnouarX؛ لم يُنشأ أي ملف.');
   }
   root.AnwarVaultCrypto.validateEnvelope(envelope);
   const download=downloadDocument(payload,envelope,'collection');
   if(download.native&&download.twa){
    showStatus('يجري تسليم '+bundle.count+' من أعمالك إلى مكتبة AnouarX داخل التطبيق…', 'pending');
   }else if(download.native){
    showStatus('وصلت '+bundle.count+' من أعمالك إلى مكتبة AnouarX داخل مفكرة أنوار. يفتح القارئ المدمج الآن.', 'success');
   }else{
    showStatus('أُعدّ ملف AnouarX واحد يضم '+bundle.count+' من أعمالك المحفوظة. افتحه من «التنزيلات» لقراءة أعمالك أو حفظها PDF.', 'success',download);
   }
  }catch(error){
   showStatus(error&&error.message?error.message:'تعذّر تجميع الأعمال في AnouarX؛ بقيت المفكرة كما هي.', 'error');
  }finally{
   exporting=false;
   if(button)button.disabled=false;
  }
 }
 function init(){
  const button=$('anouarxExportBtn');
  if(button&&button.dataset.anouarxReady!=='true'){
   button.dataset.anouarxReady='true';
   button.addEventListener('click',exportAllSavedWorks);
  }

  const updateNativeButtonLabel=()=>{
   const hasWebView=!!root.AnouarDocumentBridge;
   const hasTwa=!!(root.AnwarAdhanBridge&&root.AnwarAdhanBridge.ready===true);
   if(button&&(hasWebView||hasTwa)){
    button.title='إرسال جميع الأعمال المحفوظة مباشرة إلى مكتبة AnouarX داخل المفكرة';
    button.setAttribute('aria-label','إرسال جميع الأعمال المحفوظة إلى مكتبة AnouarX داخل مفكرة أنوار');
   }
  };
  updateNativeButtonLabel();
  root.addEventListener('anwar-native-bridge-ready',updateNativeButtonLabel);

  if(root.__anouarXImportResultHandler!==true){
   root.__anouarXImportResultHandler=true;
   root.addEventListener('anouarx-library-import-result',event=>{
    const result=event&&event.detail;
    if(!result)return;
    if(result.state!=='success'){
     showStatus(result.message||'تعذّر تسليم الأعمال إلى مكتبة AnouarX داخل المفكرة.', 'error');
     return;
    }
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(String(result.itemId||''))){
     showStatus('وصلت رسالة غير مكتملة من مكتبة AnouarX؛ افتح المكتبة من أرشيف أنوار.', 'error');
     return;
    }
    showStatus('وصلت الأعمال إلى مكتبة AnouarX. يفتح القارئ المدمج الآن.', 'success');
    root.location.href='anouarx://open/'+encodeURIComponent(result.itemId);
   });
  }

  const bridge=root.AnouarDocumentBridge;
  if(bridge&&root.__anouarXWebViewReplyReady!==true){
   root.__anouarXWebViewReplyReady=true;
   const handleReply=event=>{
    let reply;
    try{reply=JSON.parse(String(event&&event.data||''))}catch(_error){return}
    if(!reply||reply.type!=='ANOUARX_IMPORT_RESULT'||reply.state!=='error')return;
    showStatus(reply.message||'تعذّر تسليم الأعمال إلى مكتبة AnouarX داخل المفكرة.', 'error');
   };
   if(typeof bridge.addEventListener==='function')bridge.addEventListener('message',handleReply);
   else bridge.onmessage=handleReply;
  }
 } if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});
 else init();
 root.AnouarXExport=Object.freeze({exportAllSavedWorks,exportCurrentDocument:exportAllSavedWorks});
})(globalThis);

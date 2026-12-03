/* Compact, caret-aware writing tools for the original Anwar WEB-PWA.
 * The original bottom ribbon remains intact during this trial.
 * This module touches only the active editor UI and never reads or writes storage.
 */
(function installAnwarContextualTools(root){
 'use strict';

 const SHORT_LABELS={free:'حر',poem:'شعر',list:'قائمة',idea:'فكرة',prose:'نص'};
 const TYPE_LABELS={poem:'قصيدة',text:'نص',idea:'فكرة'};

 function clamp(value,min,max){
  return Math.min(Math.max(value,min),Math.max(min,max));
 }

 function computeToolbarPosition(caret,area,toolbar,viewport){
  const width=Math.max(1,Number(toolbar.width)||280);
  const height=Math.max(1,Number(toolbar.height)||42);
  const viewLeft=Number(viewport.left)||0;
  const viewTop=Number(viewport.top)||0;
  const viewWidth=Math.max(1,Number(viewport.width)||320);
  const viewHeight=Math.max(1,Number(viewport.height)||480);
  const caretLeft=Number(caret.left)||0;
  const caretTop=Number(caret.top)||viewTop;
  const caretBottom=Number(caret.bottom)||caretTop+20;
  const caretWidth=Math.max(0,Number(caret.width)||0);
  const center=caretLeft+caretWidth/2;
  const maxLeft=Math.max(viewLeft+8,viewLeft+viewWidth-width-8);
  const absoluteLeft=clamp(center-width/2,viewLeft+8,maxLeft);
  const viewBottom=viewTop+viewHeight;
  let absoluteTop=caretBottom+10;
  if(absoluteTop+height>viewBottom-8){
   absoluteTop=caretTop-height-10;
  }
  absoluteTop=clamp(absoluteTop,viewTop+8,viewBottom-height-8);
  return {
   left:absoluteLeft-(Number(area.left)||0)+(Number(area.scrollLeft)||0)-(Number(area.clientLeft)||0),
   top:absoluteTop-(Number(area.top)||0)+(Number(area.scrollTop)||0)-(Number(area.clientTop)||0)
  };
 }

 const state={context:null,definition:null,action:null,controller:null};

 function setWritingContext(context,definition,action){
  state.context=context&&typeof context.kind==='string'?context:null;
  state.definition=state.context&&definition&&typeof definition==='object'?definition:null;
  state.action=typeof action==='function'?action:null;
  if(state.controller)state.controller.refresh();
 }

 const api=Object.freeze({computeToolbarPosition,setWritingContext});
 root.AnwarContextualTools=api;

 function install(doc){
  if(!doc||!doc.getElementById)return false;
  const app=doc.getElementById('app');
  const area=doc.getElementById('area');
  const editor=doc.getElementById('pg');
  if(!app||!area||!editor)return false;
  if(doc.getElementById('anwarContextualTools'))return true;

  const toolbar=doc.createElement('div');
  toolbar.id='anwarContextualTools';
  toolbar.className='anwar-contextual-tools';
  toolbar.hidden=true;
  toolbar.setAttribute('role','toolbar');
  toolbar.setAttribute('aria-label','أدوات التنسيق السريع أثناء الكتابة');

  const contextLabel=doc.createElement('span');
  contextLabel.className='anwar-contextual-kind';
  contextLabel.textContent='حر';
  contextLabel.setAttribute('aria-live','polite');
  contextLabel.setAttribute('aria-label','نوع النص المقترح');

  const typeButton=doc.createElement('button');
  typeButton.type='button';
  typeButton.className='anwar-contextual-button anwar-contextual-type';
  typeButton.textContent='نوع';
  typeButton.title='اختيار نوع العمل';
  typeButton.setAttribute('aria-label','اختيار نوع الكتابة');
  typeButton.setAttribute('aria-expanded','false');
  typeButton.setAttribute('aria-controls','anwarContextualTypeMenu');

  const typeMenu=doc.createElement('div');
  typeMenu.id='anwarContextualTypeMenu';
  typeMenu.className='anwar-contextual-type-menu';
  typeMenu.hidden=true;
  typeMenu.setAttribute('role','group');
  typeMenu.setAttribute('aria-label','نوع العمل');

  const typeOptions=[
   {value:'poem',label:'قصيدة'},
   {value:'text',label:'نص'},
   {value:'idea',label:'فكرة'}
  ];
  typeOptions.forEach(option=>{
   const button=doc.createElement('button');
   button.type='button';
   button.className='anwar-contextual-type-option';
   button.dataset.type=option.value;
   button.textContent=option.label;
   button.addEventListener('click',()=>{
    restoreEditorSelection();
    const select=doc.getElementById('ty');
    if(select){
     select.value=option.value;
     select.dispatchEvent(new root.Event('change',{bubbles:true}));
    }
    closeTypeMenu();
    scheduleUpdate(true);
   });
   typeMenu.appendChild(button);
  });

  const commandDefinitions=[
   {command:'bold',label:'B',title:'تغليظ النص',className:'is-bold'},
   {command:'italic',label:'I',title:'تمييل النص',className:'is-italic'},
   {command:'underline',label:'U',title:'تسطير النص',className:'is-underline'},
   {command:'insertUnorderedList',label:'•',title:'قائمة نقطية',className:'is-list'},
   {command:'insertOrderedList',label:'1.',title:'قائمة مرقمة',className:'is-numbered'},
   {command:'justifyRight',label:'يمين',title:'محاذاة إلى اليمين',className:'is-align'},
   {command:'justifyCenter',label:'وسط',title:'توسيط الفقرة',className:'is-align'},
   {command:'justifyLeft',label:'يسار',title:'محاذاة إلى اليسار',className:'is-align'},
   {command:'justifyFull',label:'ضبط',title:'ضبط الفقرة من الجانبين',className:'is-align'}
  ];

  function restoreEditorSelection(){
   const range=savedRange&&savedRange.cloneRange?savedRange.cloneRange():null;
   editor.focus({preventScroll:true});
   if(!range)return false;
   try{
    const selection=doc.getSelection();
    if(!selection)return false;
    selection.removeAllRanges();
    selection.addRange(range);
    savedRange=range.cloneRange();
    return true;
   }catch(error){
    return false;
   }
  }

  function runCommand(command){
   restoreEditorSelection();
   const source=doc.querySelector('#rib [data-c="' + command + '"]');
   if(source)source.click();
   else if(typeof doc.execCommand==='function')doc.execCommand(command,false,null);
   scheduleUpdate(true);
  }

  const commandButtons=commandDefinitions.map(definition=>{
   const button=doc.createElement('button');
   button.type='button';
   button.className='anwar-contextual-button anwar-contextual-format ' + definition.className;
   button.dataset.tool=definition.command;
   button.textContent=definition.label;
   button.title=definition.title;
   button.setAttribute('aria-label',definition.title);
   button.addEventListener('click',()=>runCommand(definition.command));
   return button;
  });

  const contextAction=doc.createElement('button');
  contextAction.type='button';
  contextAction.className='anwar-contextual-button anwar-contextual-action';
  contextAction.textContent='✦';
  contextAction.hidden=true;
  contextAction.title='اقتراح تنسيق مناسب';
  contextAction.setAttribute('aria-label','تنفيذ اقتراح التنسيق');

  const separators=[];
  function separator(){
   const node=doc.createElement('span');
   node.className='anwar-contextual-separator';
   node.setAttribute('aria-hidden','true');
   return node;
  }
  function makeButton(label,title,tool,handler){
   const button=doc.createElement('button');
   button.type='button';
   button.className='anwar-contextual-button anwar-contextual-suite-button';
   button.textContent=label;
   button.title=title;
   button.setAttribute('aria-label',title);
   button.dataset.tool=tool;
   button.addEventListener('pointerdown',saveCurrentSelection);
   button.addEventListener('click',()=>{
    if(handler)handler(button);
    scheduleUpdate(true);
   });
   return button;
  }
  function sourceButton(label,title,tool,sourceId,restoreSelection){
   return makeButton(label,title,tool,()=>{
    if(restoreSelection)restoreEditorSelection();
    const source=doc.getElementById(sourceId);
    if(source)source.click();
   });
  }
  function addSelect(tool,title,sourceId,options){
   const select=doc.createElement('select');
   select.className='anwar-contextual-inline-select';
   select.dataset.tool=tool;
   select.title=title;
   select.setAttribute('aria-label',title);
   options.forEach(option=>{
    const item=doc.createElement('option');
    item.value=option.value;
    item.textContent=option.label;
    select.appendChild(item);
   });
   const source=doc.getElementById(sourceId);
   if(source)select.value=source.value;
   select.addEventListener('pointerdown',saveCurrentSelection);
   select.addEventListener('change',()=>{
    const nextValue=select.value;
    restoreEditorSelection();
    if(source){
     source.value=nextValue;
     source.dispatchEvent(new root.Event('change',{bubbles:true}));
    }
    scheduleUpdate(true);
   });
   return select;
  }
  const typeButtons=['poem','text','idea'].map((value,index)=>{
   const labels=['قصيدة','نص','فكرة'];
   return makeButton(labels[index],'نوع العمل: '+labels[index],'type-'+value,()=>{
    const select=doc.getElementById('ty');
    if(select){
     select.value=value;
     select.dispatchEvent(new root.Event('change',{bubbles:true}));
    }
    typeButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.tool==='type-'+value)));
   });
  });
  const preferredFontOrder=['Cairo','Alexandria','IBM Plex Sans Arabic','Tajawal','Noto Naskh Arabic','Aref Ruqaa'];
  const fontButton=makeButton('خط','تغيير نوع الخط','font-next',()=>{
   restoreEditorSelection();
   const source=doc.getElementById('fb');
   const editor=doc.getElementById('pg');
   if(!source||!editor)return;
   const selection=doc.getSelection();
   let activeElement=selection?.anchorNode||editor;
   if(activeElement.nodeType===3)activeElement=activeElement.parentElement;
   if(!activeElement||!editor.contains(activeElement))activeElement=editor;
   const activeFontStack=doc.defaultView?.getComputedStyle(activeElement)?.fontFamily||editor.style.fontFamily||'';
   const activeFontNames=activeFontStack.split(',').map(name=>name.trim().replace(/^['\"]|['\"]$/g,'').toLowerCase());
   source.click();
   const available=Array.from(doc.querySelectorAll('#fl [data-f]'))
    .map(item=>item.dataset.f).filter(name=>name&&name!=='Amiri');
   const ordered=[...preferredFontOrder.filter(name=>available.includes(name)),
    ...available.filter(name=>!preferredFontOrder.includes(name))];
   if(!ordered.length){doc.getElementById('fm')?.classList.remove('o');return}
   const currentIndex=ordered.findIndex(name=>activeFontNames.includes(name.toLowerCase()));
   const next=currentIndex<0?0:(currentIndex+1)%ordered.length;
   const choice=ordered[next];
   const fontOption=Array.from(doc.querySelectorAll('#fl [data-f]')).find(item=>item.dataset.f===choice);
   if(fontOption){
    fontOption.click();
    fontButton.textContent=choice.split(' ').map(word=>word[0]).join('').slice(0,4);
    fontButton.title='نوع الخط: '+choice+'؛ اضغط للتغيير';
    fontButton.setAttribute('aria-label',fontButton.title);
   }else{
    doc.getElementById('fm')?.classList.remove('o');
   }
  });
  const sizeSelect=addSelect('font-size','حجم الخط','sz',
   Array.from(doc.getElementById('sz')?.options||[]).map(option=>({value:option.value,label:option.value})));
  sizeSelect.classList.add('anwar-contextual-size');
  function addColorControl(tool,title,sourceId,fallback){
   const input=doc.createElement('input');
   input.type='color';
   input.className='anwar-contextual-color';
   input.dataset.tool=tool;
   input.title=title;
   input.setAttribute('aria-label',title);
   const source=doc.getElementById(sourceId);
   input.value=source?.value||fallback;
   input.addEventListener('pointerdown',saveCurrentSelection);
   input.addEventListener('change',()=>{
    const nextColor=input.value;
    restoreEditorSelection();
    if(source){source.value=nextColor;source.dispatchEvent(new root.Event('input',{bubbles:true}))}
    scheduleUpdate(true);
   });
   return input;
  }
  const colorButton=addColorControl('text-color','اختيار لون الخط','fc','#202020');
  const highlightButton=addColorControl('highlight-color','اختيار لون تمييز النص','hc','#fff2a8');
  const paperButtons=[
   ['أبيض','plain'],['مسطر','ruled'],['شعري','poetry'],['إطار','framed']
  ].map(([label,value])=>makeButton(label,'شكل الورقة: '+label,'paper-'+value,()=>{
   const source=doc.querySelector('#paperStylePanel [data-paper="'+value+'"]');
   if(source)source.click();
  }));
  const utilityButtons=[
   sourceButton('بيت','إدراج بيت شعري من شطرين','insert-verse','vs',true),
   sourceButton('🔊','قراءة النص بصوت مسموع','read-aloud','speakRead',false),
   sourceButton('نسخ','نسخ النص','copy-text','cy',false),
   sourceButton('☆','تثبيت العمل أو إلغاء تثبيته','pin-note','pn',false),
   sourceButton('✦','فكرة للإلهام','inspiration','ip',false),
   sourceButton('تركيز','وضع التركيز','focus-mode','fo',false),
   sourceButton('إدراج ملف','استيراد ملف من الجهاز','import-file','addBookFile',false),
   sourceButton('استعادة','استعادة نسخة إنقاذ','restore-rescue','restoreRescueBtn',false),
   sourceButton('تذكير','تذكير النسخة الاحتياطية','rescue-reminder','rescueReminderBtn',false),
   sourceButton('السجل','سجل إصدارات العمل','history','hist',false),
   sourceButton('حذف','حذف العمل الحالي','delete-note','dl',false)
  ];
  const finishButton=makeButton('انتهيت','إنهاء الكتابة وإظهار أدوات التصدير','finish-writing',()=>{
   const finished=finishButton.dataset.finished!=='true';
   finishButton.dataset.finished=String(finished);
   toolbar.classList.toggle('is-finished',finished);
   toolbar.querySelectorAll('[data-export-tool]').forEach(item=>item.hidden=!finished);
   finishButton.textContent=finished?'عودة':'انتهيت';
   finishButton.title=finished?'العودة إلى الكتابة وإخفاء أدوات التصدير':'إنهاء الكتابة وإظهار أدوات التصدير';
   finishButton.setAttribute('aria-label',finishButton.title);
  });
  const exportButtons=[
   sourceButton('نسخة إنقاذ','تنزيل نسخة إنقاذ مشفرة','rescue-backup','bkp',false),
   sourceButton('طباعة','طباعة العمل الحالي','print','prn',false),
   sourceButton('PDF','تصدير العمل بصيغة PDF','export-pdf','pdf',false),
   sourceButton('Word','تصدير العمل بصيغة Word','export-word','word',false),
   sourceButton('تصدير مجموعة','تصدير مجموعة من الأعمال','export-book','createBook',false)
  ];
  exportButtons.forEach(button=>{button.hidden=true;button.dataset.exportTool='true'});
  const exportScope=addSelect('export-scope','نطاق التصدير','bookScope',
   Array.from(doc.getElementById('bookScope')?.options||[]).map(option=>({value:option.value,label:option.textContent})));
  exportScope.hidden=true;exportScope.dataset.exportTool='true';
  const exportFormat=addSelect('export-format','صيغة التصدير','bookFormat',
   Array.from(doc.getElementById('bookFormat')?.options||[]).map(option=>({value:option.value,label:option.value.toUpperCase()})));
  exportFormat.hidden=true;exportFormat.dataset.exportTool='true';
  const exportTitle=doc.createElement('input');
  exportTitle.type='text';
  exportTitle.className='anwar-contextual-inline-title';
  exportTitle.placeholder='اسم الملف';
  exportTitle.setAttribute('aria-label','اسم الملف المصدر');
  exportTitle.maxLength=100;
  exportTitle.dataset.tool='export-title';
  exportTitle.value=doc.getElementById('bookTitle')?.value||'';
  exportTitle.hidden=true;
  exportTitle.dataset.exportTool='true';
  exportTitle.addEventListener('input',()=>{const source=doc.getElementById('bookTitle');if(source)source.value=exportTitle.value});
  const startGroup=[
   contextLabel,...typeButtons,separator(),fontButton,sizeSelect,colorButton,highlightButton,
   separator(),...paperButtons,separator(),...commandButtons,separator(),...utilityButtons,
   separator(),finishButton,...exportButtons,exportScope,exportFormat,exportTitle,contextAction
  ];
  toolbar.replaceChildren(...startGroup);
  area.appendChild(toolbar);
  app.classList.add('anwar-contextual-suite-ready');
  toolbar.addEventListener('pointerdown',saveCurrentSelection);
  toolbar.addEventListener('mousedown',saveCurrentSelection);
  toolbar.addEventListener('touchstart',saveCurrentSelection,{passive:true});
  editor.addEventListener('input',()=>{
   if(finishButton.dataset.finished==='true'){
    finishButton.dataset.finished='false';
    finishButton.textContent='انتهيت';
    finishButton.title='إنهاء الكتابة وإظهار أدوات التصدير';
    finishButton.setAttribute('aria-label',finishButton.title);
    toolbar.classList.remove('is-finished');
    toolbar.querySelectorAll('[data-export-tool]').forEach(item=>item.hidden=true);
   }
  });

  let savedRange=null;
  let hideTimer=null;
  let framePending=false;

  function isInsideEditor(node){
   return Boolean(node&&(node===editor||editor.contains(node)));
  }

  function readSelection(){
   const selection=doc.getSelection();
   if(!selection||!selection.rangeCount)return null;
   const range=selection.getRangeAt(0);
   if(!isInsideEditor(range.commonAncestorContainer)&&
      !isInsideEditor(selection.anchorNode))return null;
   return {selection,range};
  }

  function saveCurrentSelection(){
   const current=readSelection();
   if(!current)return false;
   try{savedRange=current.range.cloneRange();return true}catch(error){return false}
  }

  function closeTypeMenu(){
   typeMenu.hidden=true;
   typeButton.setAttribute('aria-expanded','false');
  }

  function toggleTypeMenu(){
   const willOpen=typeMenu.hidden;
   typeMenu.hidden=!willOpen;
   typeButton.setAttribute('aria-expanded',String(willOpen));
   if(willOpen){
    const selected=doc.getElementById('ty')?.value||'';
    typeMenu.querySelectorAll('[data-type]').forEach(button=>{
     button.setAttribute('aria-pressed',String(button.dataset.type===selected));
    });
    scheduleUpdate(false);
   }
  }

  function renderContext(){
   const kind=state.context&&state.context.kind;
   const type=doc.getElementById('ty')?.value||'text';
   contextLabel.textContent=SHORT_LABELS[kind]||TYPE_LABELS[type]||'حر';
   contextLabel.title=state.definition?.label||TYPE_LABELS[type]||'كتابة حرة';
   toolbar.querySelectorAll('[data-tool^="type-"]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.tool==='type-'+type)));
   const sizeSource=doc.getElementById('sz');
   if(sizeSource&&sizeSelect)sizeSelect.value=sizeSource.value;
   const textColorSource=doc.getElementById('fc');
   if(textColorSource&&colorButton)colorButton.value=textColorSource.value;
   const highlightSource=doc.getElementById('hc');
   if(highlightSource&&highlightButton)highlightButton.value=highlightSource.value;
   paperButtons.forEach(button=>{
    const paper=button.dataset.tool.slice('paper-'.length);
    button.setAttribute('aria-pressed',String(editor.classList.contains('paper-'+paper)));
   });
   const pinSource=doc.getElementById('pn');
   const pinButton=toolbar.querySelector('[data-tool="pin-note"]');
   if(pinSource&&pinButton)pinButton.textContent=pinSource.textContent.includes('⭐')?'★':'☆';
   if(exportScope&&doc.getElementById('bookScope'))exportScope.value=doc.getElementById('bookScope').value;
   if(exportFormat&&doc.getElementById('bookFormat'))exportFormat.value=doc.getElementById('bookFormat').value;
   const titleSource=doc.getElementById('bookTitle');
   if(titleSource&&exportTitle&&doc.activeElement!==exportTitle)exportTitle.value=titleSource.value;
   const hasAction=Boolean(state.action&&state.definition&&state.definition.action);
   contextAction.hidden=!hasAction;
   if(hasAction){
    contextAction.title=state.definition.action;
    contextAction.setAttribute('aria-label',state.definition.action);
   }
  }

  function caretRectangle(){
   const current=readSelection();
   if(current){
    try{
     const range=current.range;
     if(!range.collapsed){
      const pieces=range.getClientRects();
      if(pieces&&pieces.length)return pieces[pieces.length-1];
     }
     const rect=range.getBoundingClientRect();
     if(rect&&rect.height>0)return rect;
     const pieces=range.getClientRects();
     if(pieces&&pieces.length)return pieces[pieces.length-1];
    }catch(error){}
   }
   const rect=editor.getBoundingClientRect();
   const top=Math.max(rect.top,Math.min(rect.bottom-20,rect.top+12));
   return {left:rect.left+Math.min(24,rect.width/2),right:rect.left+Math.min(24,rect.width/2),
    top,bottom:top+20,width:0,height:20};
  }

  function positionToolbar(){
   if(toolbar.hidden)return;
   const areaRect=area.getBoundingClientRect();
   const caret=caretRectangle();
   const visual=root.visualViewport;
   const viewport={
    left:visual?visual.offsetLeft:0,
    top:visual?visual.offsetTop:0,
    width:visual?visual.width:(root.innerWidth||360),
    height:visual?visual.height:(root.innerHeight||640)
   };
   const position=computeToolbarPosition(caret,{
    left:areaRect.left,top:areaRect.top,scrollLeft:area.scrollLeft||0,
    scrollTop:area.scrollTop||0,clientLeft:area.clientLeft||0,clientTop:area.clientTop||0
   },{width:toolbar.offsetWidth||280,height:toolbar.offsetHeight||42},viewport);
   toolbar.style.left=position.left+'px';
   toolbar.style.top=position.top+'px';
  }

  function isActive(){
   const active=doc.activeElement;
   return active===editor||editor.contains(active)||toolbar.contains(active);
  }

  function hide(){
   if(hideTimer!==null){root.clearTimeout(hideTimer);hideTimer=null}
   toolbar.hidden=true;
   app.classList.remove('anwar-contextual-tools-visible');
   closeTypeMenu();
  }

  function schedulePosition(){
   if(framePending)return;
   framePending=true;
   const request=root.requestAnimationFrame||function(callback){return root.setTimeout(callback,16)};
   request(()=>{
    framePending=false;
    positionToolbar();
   });
  }

  function scheduleUpdate(resetIdle){
   const editing=app.classList.contains('ed');
   if(!editing||app.classList.contains('focus')||!isActive()){
    hide();
    return;
   }
   toolbar.hidden=false;
   app.classList.add('anwar-contextual-tools-visible');
   renderContext();
   schedulePosition();

   if(hideTimer!==null){root.clearTimeout(hideTimer);hideTimer=null}
   // Keep the full tool strip available while the editor remains focused.
   // It hides only when focus leaves the editor/toolbar or the editor closes.
  }

  function refresh(){
   renderContext();
   if(!toolbar.hidden)schedulePosition();
  }

    contextAction.addEventListener('click',()=>{
   restoreEditorSelection();
   if(state.action)state.action();
   scheduleUpdate(true);
  });

  toolbar.addEventListener('pointerdown',()=>{
   saveCurrentSelection();
  });
  toolbar.addEventListener('mousedown',saveCurrentSelection);

  editor.addEventListener('focus',()=>scheduleUpdate(true));
  editor.addEventListener('input',()=>scheduleUpdate(true));
  editor.addEventListener('keyup',()=>scheduleUpdate(true));
  editor.addEventListener('pointerup',()=>scheduleUpdate(true));
  editor.addEventListener('compositionend',()=>scheduleUpdate(true));
  editor.addEventListener('blur',event=>{
   if(event.relatedTarget&&toolbar.contains(event.relatedTarget))return;
   root.setTimeout(()=>{if(!isActive())hide()},90);
  });
  toolbar.addEventListener('focusout',event=>{
   if(event.relatedTarget&&(editor.contains(event.relatedTarget)||toolbar.contains(event.relatedTarget)))return;
   root.setTimeout(()=>{if(!isActive())hide()},90);
  });

  doc.addEventListener('selectionchange',()=>{
   const current=readSelection();
   if(current&&isActive())scheduleUpdate(true);
   else if(toolbar.hidden===false&&!isActive())hide();
  });
  doc.addEventListener('pointerdown',event=>{
   if(toolbar.contains(event.target)||editor.contains(event.target))return;
   hide();
  },true);
  area.addEventListener('scroll',()=>{if(!toolbar.hidden)schedulePosition()},{passive:true});
  doc.addEventListener('scroll',()=>{if(!toolbar.hidden)schedulePosition()},{capture:true,passive:true});
  root.addEventListener('resize',()=>{if(!toolbar.hidden)schedulePosition()},{passive:true});
  if(root.visualViewport){
   root.visualViewport.addEventListener('resize',()=>{if(!toolbar.hidden)schedulePosition()},{passive:true});
   root.visualViewport.addEventListener('scroll',()=>{if(!toolbar.hidden)schedulePosition()},{passive:true});
  }

  if(typeof root.MutationObserver==='function'){
   const observer=new root.MutationObserver(()=>{
    if(!app.classList.contains('ed')||app.classList.contains('focus'))hide();
    else if(!toolbar.hidden)schedulePosition();
   });
   observer.observe(app,{attributes:true,attributeFilter:['class']});
  }

  state.controller={refresh};
  renderContext();
  return true;
 }

 if(root.document){
  const start=()=>install(root.document);
  if(root.document.readyState==='loading'){
   root.document.addEventListener('DOMContentLoaded',start,{once:true});
  }else{
   const request=root.requestAnimationFrame||function(callback){return root.setTimeout(callback,16)};
   request(()=>root.setTimeout(start,0));
  }
 }
})(globalThis);

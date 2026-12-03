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
   {command:'insertOrderedList',label:'1.',title:'قائمة مرقمة',className:'is-numbered'}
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

  toolbar.append(contextLabel,typeButton,...commandButtons,contextAction,typeMenu);
  area.appendChild(toolbar);

  let savedRange=null;
  let hideTimer=null;
  let framePending=false;
  let pointerStartedInside=false;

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
   const text=String(editor.innerText||editor.textContent||'').trim();
   if(!editing||app.classList.contains('focus')||!isActive()||!text){
    hide();
    return;
   }
   toolbar.hidden=false;
   renderContext();
   schedulePosition();

   if(hideTimer!==null){root.clearTimeout(hideTimer);hideTimer=null}
   const current=readSelection();
   const selected=Boolean(current&&!current.selection.isCollapsed);
   if(resetIdle!==false&&!selected&&typeMenu.hidden){
    hideTimer=root.setTimeout(()=>{
     if(typeMenu.hidden)toolbar.hidden=true;
     hideTimer=null;
    },2600);
   }
  }

  function refresh(){
   renderContext();
   if(!toolbar.hidden)schedulePosition();
  }

  typeButton.addEventListener('click',toggleTypeMenu);
  contextAction.addEventListener('click',()=>{
   restoreEditorSelection();
   if(state.action)state.action();
   scheduleUpdate(true);
  });

  toolbar.addEventListener('pointerdown',()=>{
   pointerStartedInside=true;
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
   pointerStartedInside=false;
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

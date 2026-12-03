/* Visible, local-first writing guidance for the Anwar editor.
 * Analyses only the open editor's text. It never rewrites content,
 * reads storage, or sends text over the network.
 */
(function installAnwarWritingIntelligence(root){
 'use strict';

 const MAX_ANALYSIS_CHARS=50000;
 const WORD_PATTERN=/\S+/g;
 const BULLET_PATTERN=/^(?:[-–—•●▪◦*]\s+|(?:\d{1,3}|[٠-٩]{1,3})[.)،-]\s+)/u;
 const IDEA_PATTERN=/^(?:فكرة|اقتراح|مشروع|ماذا\s+لو|أقترح|اقترح)(?:\s|[:：\-–]|$)/u;

 function normalizeText(value){
  return String(value??'')
   .slice(0,MAX_ANALYSIS_CHARS)
   .replace(/\u200b/g,'')
   .replace(/\r\n?/g,'\n')
   .replace(/\u00a0/g,' ')
   .replace(/[ \t]+\n/g,'\n')
   .trim();
 }

 function stripArabicMarks(value){
  return String(value??'').replace(/[\u064b-\u065f\u0670\u0640]/g,'');
 }

 function countWords(value){
  return (String(value??'').match(WORD_PATTERN)||[]).length;
 }

 function classifyWritingContext(value){
  const text=normalizeText(value);
  if(!text)return null;

  const lines=text.split(/\n+/).map(line=>line.trim()).filter(Boolean);
  if(!lines.length)return null;

  const firstLine=stripArabicMarks(lines[0]);
  if(IDEA_PATTERN.test(firstLine)&&countWords(text)>=4){
   return {kind:'idea',confidence:0.94};
  }

  const bulletCount=lines.reduce((count,line)=>count+(BULLET_PATTERN.test(line)?1:0),0);
  const bulletRatio=lines.length?bulletCount/lines.length:0;
  if(lines.length>=3&&bulletRatio>=0.6){
   return {kind:'list',confidence:0.92};
  }

  if(lines.length>=3){
   const wordCounts=lines.map(countWords);
   const averageWords=wordCounts.reduce((sum,count)=>sum+count,0)/wordCounts.length;
   const shortLineCount=wordCounts.filter(count=>count>0&&count<=12).length;
   const shortLineRatio=shortLineCount/wordCounts.length;
   const longestLine=Math.max(...lines.map(line=>line.length));
   if(shortLineRatio>=0.8&&averageWords<=9&&Math.max(...wordCounts)<=14&&longestLine<=140){
    return {kind:'poem',confidence:0.84};
   }
  }

  const totalWords=countWords(text);
  // A contenteditable paragraph may be stored as one block without line breaks.
  if(text.length>=120&&totalWords>=20){
   return {kind:'prose',confidence:0.8};
  }

  return null;
 }

 function resolveWritingContext(value){
  const text=normalizeText(value);
  if(!text)return null;
  return classifyWritingContext(text)||{kind:'free',confidence:0.35};
 }

 function installEditorUI(doc){
  if(!doc||doc.getElementById('anwarWritingContextNotice'))return true;

  const app=doc.getElementById('app');
  const editor=doc.getElementById('pg');
  const ribbon=doc.getElementById('rib');
  const tabs=ribbon&&ribbon.querySelector('.rib-tabs');
  let panelHost=doc.getElementById('rib-panels');

  // The editor is static in the WEB-PWA shell. If an extension has not built
  // the panel host yet, create it here rather than silently disabling guidance.
  if(!app||!editor||!ribbon||!tabs)return false;
  if(!panelHost){
   panelHost=doc.createElement('div');
   panelHost.id='rib-panels';
   panelHost.setAttribute('aria-label','محتوى أدوات الكتابة');
   ribbon.appendChild(panelHost);
  }

  const notice=doc.createElement('section');
  notice.id='anwarWritingContextNotice';
  notice.className='anwar-writing-context-notice';
  notice.hidden=true;
  notice.setAttribute('aria-label','اقتراحات أنوار أثناء الكتابة');
  notice.setAttribute('aria-live','polite');

  const mark=doc.createElement('span');
  mark.className='anwar-writing-context-mark';
  mark.setAttribute('aria-hidden','true');
  mark.textContent='✦';

  const copyBox=doc.createElement('div');
  copyBox.className='anwar-writing-context-copybox';

  const heading=doc.createElement('strong');
  heading.className='anwar-writing-context-heading';
  heading.textContent='اقتراح أنوار';

  const copy=doc.createElement('span');
  copy.className='anwar-writing-context-copy';

  copyBox.append(heading,copy);

  const action=doc.createElement('button');
  action.id='anwarWritingContextAction';
  action.type='button';
  action.className='anwar-writing-context-action';
  action.hidden=true;

  notice.append(mark,copyBox,action);
  panelHost.insertBefore(notice,panelHost.firstChild);

  const definitions={
   free:{
    label:'كتابة حرة',
    description:'اكتب بطريقتك؛ لا قالب مفروض ولا تغيير تلقائي للنص.',
    action:''
   },
   poem:{
    label:'كتابة شعرية',
    description:'تبدو الأسطر أبياتًا. يمكنك فتح تنسيق الشعر العمودي مع بقاء كلماتك كما كتبتها.',
    action:'فتح تنسيق الشعر'
   },
   list:{
    label:'قائمة',
    description:'تبدو الكتابة بنودًا متتابعة. افتح أدوات الإدراج لاختيار قائمة نقطية أو مرقمة.',
    action:'فتح أدوات القوائم'
   },
   idea:{
    label:'فكرة أولية',
    description:'تبدو هذه الملاحظة فكرة أو اقتراحًا. يمكنك فتح تصنيف العمل لمتابعتها.',
    action:'فتح تصنيف الفكرة'
   },
   prose:{
    label:'نص متصل',
    description:'تبدو الكتابة فقرة أو مقالًا. يمكنك الوصول مباشرة إلى أدوات تنسيق الفقرة.',
    action:'أدوات الفقرة'
   }
  };

  let currentKind='';
  let timer=null;

  function editorText(){
   return editor.innerText||editor.textContent||'';
  }

  function currentContext(){
   if(!app.classList.contains('ed'))return null;
   const context=resolveWritingContext(editorText());
   if(!context)return null;

   const type=doc.getElementById('ty')?.value||'';
   if(context.kind==='poem'&&editor.classList.contains('paper-poetry'))return null;
   if(context.kind==='list'&&editor.querySelector('ul,ol'))return null;
   if(context.kind==='idea'&&type==='idea')return null;
   if(context.kind==='prose'&&type==='text')return null;
   return context;
  }

  function render(){
   timer=null;
   const context=currentContext();
   if(root.AnwarContextualTools&&typeof root.AnwarContextualTools.setWritingContext==='function'){
    if(context&&definitions[context.kind])root.AnwarContextualTools.setWritingContext(context,definitions[context.kind],runAction);
    else root.AnwarContextualTools.setWritingContext(null,null,null);
   }
   if(!context||!definitions[context.kind]){
    currentKind='';
    notice.hidden=true;
    return;
   }

   const definition=definitions[context.kind];
   currentKind=context.kind;
   mark.textContent=context.kind==='free'?'✦':context.kind==='poem'?'✒':context.kind==='list'?'☷':context.kind==='idea'?'◇':'¶';
   heading.textContent=definition.label;
   copy.textContent=definition.description;
   action.textContent=definition.action;
   action.hidden=!definition.action;
   notice.hidden=false;
  }

  function schedule(){
   if(timer!==null)root.clearTimeout(timer);
   timer=root.setTimeout(render,120);
  }

  function openMenu(target){
   if(!target)return false;
   target.open=true;
   const summary=target.querySelector(':scope > summary');
   if(summary&&typeof summary.scrollIntoView==='function'){
    summary.scrollIntoView({block:'nearest',inline:'nearest'});
   }
   return true;
  }

  function ribbonMenu(label){
   return Array.from(doc.querySelectorAll('#rib .rib-tabs > details.rib-menu')).find(candidate=>{
    const summary=candidate.querySelector(':scope > summary');
    return summary&&summary.getAttribute('aria-label')===label;
   })||null;
  }

  function runAction(){
   const kind=currentKind;
   if(kind==='poem'){
    const option=doc.querySelector('#paperStylePanel [data-paper="poetry"]');
    const formatButton=doc.getElementById('paperStyleBtn');
    if(!option||!formatButton||!openMenu(ribbonMenu('التنسيق')))return;
    formatButton.click();
    option.click();
   }else if(kind==='list'){
    openMenu(doc.getElementById('insertToolPanel'));
   }else if(kind==='idea'){
    const bookMenu=doc.getElementById('bookToolPanel');
    if(openMenu(bookMenu)){
     const typeSelect=doc.getElementById('ty');
     if(typeSelect){
      typeSelect.focus();
      if(typeof typeSelect.scrollIntoView==='function'){
       typeSelect.scrollIntoView({block:'nearest',inline:'nearest'});
      }
     }
    }
   }else if(kind==='prose'){
    openMenu(ribbonMenu('الفقرة'));
   }
   schedule();
  }

  action.addEventListener('click',runAction);
  editor.addEventListener('input',schedule);
  editor.addEventListener('compositionend',schedule);
  editor.addEventListener('blur',schedule);
  const typeSelect=doc.getElementById('ty');
  if(typeSelect)typeSelect.addEventListener('change',schedule);
  const paperPanel=doc.getElementById('paperStylePanel');
  if(paperPanel)paperPanel.addEventListener('click',schedule);

  if(typeof root.MutationObserver==='function'){
   const editorObserver=new root.MutationObserver(schedule);
   editorObserver.observe(editor,{childList:true,subtree:true,characterData:true});
   const appObserver=new root.MutationObserver(schedule);
   appObserver.observe(app,{attributes:true,attributeFilter:['class']});
  }

  schedule();
  return true;
 }

 root.AnwarWritingIntelligence=Object.freeze({
  classifyWritingContext,
  resolveWritingContext,
  normalizeText
 });

 if(root.document){
  const start=()=>installEditorUI(root.document);
  if(root.document.readyState==='loading'){
   root.document.addEventListener('DOMContentLoaded',start,{once:true});
  }else if(typeof root.requestAnimationFrame==='function'){
   root.requestAnimationFrame(()=>root.setTimeout(start,0));
  }else{
   root.setTimeout(start,0);
  }
 }
})(globalThis);

/* Local-first writing-context suggestions for the Anwar editor.
 * This module analyses only the text already present in the open editor.
 * It never rewrites the document and never contacts an external service.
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

  const paragraphs=text.split(/\n\s*\n/).map(part=>part.trim()).filter(Boolean);
  const totalWords=countWords(text);
  // Contenteditable often stores an entire paragraph in one block. Do not
  // require explicit line breaks because visual wrapping is not a newline.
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
  if(!doc||doc.getElementById('anwarWritingContextMenu'))return;
  const app=doc.getElementById('app');
  const editor=doc.getElementById('pg');
  const ribbon=doc.querySelector('#rib .rib-tabs');
  let panelHost=doc.getElementById('rib-panels');
  if(!app||!editor||!ribbon)return;
  // Create the panel host if the auxiliary ribbon controller is unavailable.
  if(!panelHost){
   const rib=doc.getElementById('rib');
   if(!rib)return;
   panelHost=doc.createElement('div');
   panelHost.id='rib-panels';
   panelHost.setAttribute('aria-label','محتوى أدوات الكتابة');
   rib.appendChild(panelHost);
  }

  const menu=doc.createElement('details');
  menu.id='anwarWritingContextMenu';
  menu.className='rib-menu anwar-writing-context-menu';
  menu.setAttribute('name','anwar-ribbon-menu');
  menu.hidden=true;

  const summary=doc.createElement('summary');
  summary.className='rib-trigger';
  summary.setAttribute('aria-label','اقتراحات الكتابة السياقية');
  summary.setAttribute('aria-controls','anwarWritingContextPanel');
  summary.setAttribute('aria-expanded','false');
  summary.title='اقتراح محلي يناسب شكل النص';

  const mark=doc.createElement('span');
  mark.setAttribute('aria-hidden','true');
  mark.textContent='✦';
  const shortLabel=doc.createElement('small');
  shortLabel.textContent='السياق';
  summary.append(mark,shortLabel);
  menu.append(summary);

  const panel=doc.createElement('div');
  panel.id='anwarWritingContextPanel';
  panel.className='rib-pop anwar-writing-context-panel';
  panel.hidden=true;
  panel.setAttribute('aria-labelledby','anwarWritingContextMenu');

  const heading=doc.createElement('div');
  heading.className='rib-pop-title';
  heading.textContent='اقتراح من أنوار';

  const copy=doc.createElement('p');
  copy.className='anwar-writing-context-copy';
  copy.setAttribute('aria-live','polite');

  const action=doc.createElement('button');
  action.type='button';
  action.className='b anwar-writing-context-action';

  panel.append(heading,copy,action);
  ribbon.insertBefore(menu,ribbon.firstChild);
  panelHost.appendChild(panel);

  const definitions={
   poem:{
    label:'الشعر',
    description:'تبدو الأسطر قصيرة ومتتابعة. يمكنك استخدام صفحة الشعر العمودي مع إبقاء كلماتك كما هي.',
    action:'تفعيل صفحة الشعر'
   },
   list:{
    label:'قائمة',
    description:'تبدو الكتابة كبنود متتابعة. افتح أدوات الإدراج لاختيار قائمة نقطية أو مرقمة.',
    action:'فتح أدوات القوائم'
   },
   idea:{
    label:'فكرة',
    description:'تبدو هذه الملاحظة فكرة أولية. افتح نوع العمل لتصنيفها ضمن الأفكار.',
    action:'فتح تصنيف العمل'
   },
   prose:{
    label:'نص',
    description:'تبدو الكتابة نصًا متصلًا أو مقالًا. افتح أدوات الفقرة لتنسيقها عند الحاجة.',
    action:'فتح أدوات الفقرة'
   },
   free:{
    label:'حر',
    description:'هذه مساحة كتابة حرة. واصل الكتابة دون قالب مفروض؛ ستظهر اقتراحات متخصصة عندما تتضح طبيعة النص.',
    action:''
   }
  };

  let currentKind='';
  let timer=null;

  function setOpenState(){
   panel.hidden=!menu.open;
   summary.setAttribute('aria-expanded',String(menu.open));
  }

  function hide(){
   currentKind='';
   menu.hidden=true;
   menu.open=false;
   panel.hidden=true;
   summary.setAttribute('aria-expanded','false');
  }

  function currentSuggestion(){
   if(!app.classList.contains('ed'))return null;
   const context=resolveWritingContext(editor.innerText||editor.textContent||'');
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
   const context=currentSuggestion();
   if(!context||!definitions[context.kind]){
    hide();
    return;
   }
   const definition=definitions[context.kind];
   currentKind=context.kind;
   menu.hidden=false;
   summary.setAttribute('aria-label','اقتراح كتابة: '+definition.label);
   summary.title='اقتراح محلي: '+definition.label;
   shortLabel.textContent=definition.label;
   copy.textContent=definition.description;
   action.textContent=definition.action;
   action.hidden=context.kind==='free';
  }

  function schedule(){
   if(timer!==null)root.clearTimeout(timer);
   timer=root.setTimeout(render,140);
  }

  function openMenu(target){
   if(!target)return false;
   target.open=true;
   const targetSummary=target.querySelector('summary');
   if(targetSummary&&typeof targetSummary.scrollIntoView==='function'){
    targetSummary.scrollIntoView({block:'nearest',inline:'nearest'});
   }
   return true;
  }

  function openParagraphTools(){
   const candidates=Array.from(doc.querySelectorAll('#rib .rib-tabs > details.rib-menu'));
   const target=candidates.find(candidate=>{
    const item=candidate.querySelector(':scope > summary');
    return item&&item.getAttribute('aria-label')==='الفقرة';
   });
   return openMenu(target);
  }

  function openFormattingTools(){
   const candidates=Array.from(doc.querySelectorAll('#rib .rib-tabs > details.rib-menu'));
   const target=candidates.find(candidate=>{
    const item=candidate.querySelector(':scope > summary');
    return item&&item.getAttribute('aria-label')==='التنسيق';
   });
   return openMenu(target);
  }

  function runAction(){
   const kind=currentKind;
   menu.open=false;
   if(kind==='free')return;
   if(kind==='poem'){
    const option=doc.querySelector('#paperStylePanel [data-paper="poetry"]');
    const formatButton=doc.getElementById('paperStyleBtn');
    if(!option||!formatButton||!openFormattingTools())return;
    formatButton.click();
    option.click();
   }else if(kind==='list'){
    openMenu(doc.getElementById('insertToolPanel'));
   }else if(kind==='idea'||kind==='prose'){
    if(kind==='prose')openParagraphTools();
    else{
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
    }
   }
   schedule();
  }

  menu.addEventListener('toggle',setOpenState);
  action.addEventListener('click',runAction);
  editor.addEventListener('input',schedule);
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
 }

 root.AnwarWritingIntelligence=Object.freeze({classifyWritingContext,resolveWritingContext,normalizeText});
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

/* Anwar Tool Center: local-only optional tools for the original WEB-PWA. */
(function installAnwarToolCenter(root){
 'use strict';
 const doc=root.document;
 if(!doc)return;
 const CATEGORIES=[
  {id:'all',label:'الكل'},
  {id:'writing',label:'الكتابة'},
  {id:'drawing',label:'الرسم والتصميم'},
  {id:'organize',label:'التنظيم'},
  {id:'utility',label:'أدوات مساعدة'}
 ];
 const TOOLS=[
  {id:'draw',name:'لوحة الرسم',category:'drawing',icon:'✎',description:'ارسم بحرية واحفظ اللوحة صورة PNG.',run:'draw'},
  {id:'symbols',name:'الرموز والعلامات',category:'writing',icon:'❖',description:'أدرج رموزاً وعلامات أدبية في النص.',run:'symbols'},
  {id:'date',name:'إدراج التاريخ',category:'writing',icon:'▦',description:'أضف تاريخ اليوم بصيغة عربية.',run:'date'},
  {id:'divider',name:'خط فاصل',category:'writing',icon:'—',description:'أدرج فاصلاً هادئاً بين المقاطع.',run:'divider'},
  {id:'quote',name:'اقتباس',category:'writing',icon:'❞',description:'أضف مساحة اقتباس منسقة.',run:'quote'},
  {id:'checklist',name:'قائمة مهام',category:'organize',icon:'☑',description:'أدرج قائمة بعناصر قابلة للتأشير.',run:'checklist'},
  {id:'table',name:'جدول',category:'organize',icon:'▤',description:'أنشئ جدولاً نصياً بسيطاً داخل الكتابة.',run:'table'},
  {id:'calculator',name:'آلة حاسبة',category:'utility',icon:'＋',description:'احسب العمليات الأساسية دون اتصال.',run:'calculator'},
  {id:'link',name:'إدراج رابط',category:'writing',icon:'↗',description:'أضف رابطاً إلى النص بعد التحقق منه.',run:'link'},
  {id:'pagebreak',name:'فاصل صفحة',category:'organize',icon:'⌁',description:'أضف فاصلاً واضحاً بين أجزاء المستند.',run:'pagebreak'}
 ];
 const SYMBOLS=['،','؛','؟','!','…','ـ','«','»','۞','❖','✦','✧','※','✓','☐','→','←','•','◈','—'];
 let selected=[],category='all',savedRange=null,lastFocus=null;
 const $=id=>doc.getElementById(id);
 const center=$('anwarToolCenter'),grid=$('anwarToolGrid'),search=$('anwarToolSearch'),cats=$('anwarToolCategories'),view=$('anwarToolView'),editor=$('pg'),openButton=$('anwarToolCenterOpen');
 if(!center||!grid||!editor||!openButton)return;
 const prefs=root.AnwarPrivatePreferences;
 function readSelected(){return Array.isArray(prefs?.get?.().toolCenter)?prefs.get().toolCenter.filter(id=>TOOLS.some(tool=>tool.id===id)):[]}
 function saveSelected(next){
  selected=[...new Set(next)].filter(id=>TOOLS.some(tool=>tool.id===id)).slice(0,24);
  if(prefs&&typeof prefs.set==='function')prefs.set('toolCenter',selected);
  renderLibrary();renderMyTools();
 }
 function captureSelection(){
  const selection=root.getSelection?.();
  if(selection&&selection.rangeCount){
   const range=selection.getRangeAt(0);
   if(editor.contains(range.commonAncestorContainer))savedRange=range.cloneRange();
  }
 }
 function insertNodes(nodes){
  editor.focus({preventScroll:true});
  const selection=root.getSelection?.();
  let range=null;
  if(savedRange&&editor.contains(savedRange.commonAncestorContainer))range=savedRange.cloneRange();
  else if(selection&&selection.rangeCount&&editor.contains(selection.getRangeAt(0).commonAncestorContainer))range=selection.getRangeAt(0).cloneRange();
  else{range=doc.createRange();range.selectNodeContents(editor);range.collapse(false)}
  range.deleteContents();
  const fragment=doc.createDocumentFragment();
  nodes.filter(Boolean).forEach(node=>fragment.appendChild(node));
  const last=fragment.lastChild;
  if(!last)return;
  range.insertNode(fragment);
  range.setStartAfter(last);range.collapse(true);
  if(selection){selection.removeAllRanges();selection.addRange(range)}
  savedRange=range.cloneRange();
  editor.dispatchEvent(new root.Event('input',{bubbles:true}));
  captureSelection();
 }
 function insertText(value){
  const fragment=doc.createDocumentFragment();
  String(value).split('\n').forEach((line,index)=>{if(index)fragment.appendChild(doc.createElement('br'));fragment.appendChild(doc.createTextNode(line))});
  insertNodes([fragment]);
 }
 function emptyParagraph(){const paragraph=doc.createElement('p');paragraph.appendChild(doc.createElement('br'));return paragraph}
 function openCenter(){
  captureSelection();lastFocus=doc.activeElement;center.hidden=false;center.setAttribute('aria-hidden','false');doc.body.classList.add('anwar-tool-center-open');renderLibrary();renderMyTools();setTimeout(()=>search?.focus(),40);
 }
 function closeCenter(){
  center.hidden=true;center.setAttribute('aria-hidden','true');doc.body.classList.remove('anwar-tool-center-open');view.hidden=true;$('anwarToolCenterLibrary').hidden=false;
  if(lastFocus&&typeof lastFocus.focus==='function')lastFocus.focus({preventScroll:true});
 }
 function renderCategories(){
  cats.replaceChildren();
  CATEGORIES.forEach(item=>{
   const button=doc.createElement('button');button.type='button';button.className='anwar-tool-category';button.textContent=item.label;button.setAttribute('aria-pressed',String(category===item.id));
   button.addEventListener('click',()=>{category=item.id;renderCategories();renderLibrary()});cats.appendChild(button);
  });
 }
 function renderLibrary(){
  if(!grid)return;
  renderCategories();grid.replaceChildren();
  const term=(search?.value||'').trim().toLocaleLowerCase('ar');
  const matches=TOOLS.filter(tool=>(category==='all'||tool.category===category)&&(!term||(tool.name+' '+tool.description).toLocaleLowerCase('ar').includes(term)));
  matches.forEach(tool=>{
   const card=doc.createElement('article');card.className='anwar-tool-card';
   const icon=doc.createElement('span');icon.className='anwar-tool-card-icon';icon.textContent=tool.icon;
   const name=doc.createElement('strong');name.textContent=tool.name;
   const description=doc.createElement('small');description.textContent=tool.description;
   const button=doc.createElement('button');button.type='button';const active=selected.includes(tool.id);button.textContent=active?'مضافة إلى أدواتي':'إضافة إلى أدواتي';button.setAttribute('aria-pressed',String(active));
   button.addEventListener('click',()=>saveSelected(active?selected.filter(id=>id!==tool.id):[...selected,tool.id]));
   card.append(icon,name,description,button);grid.appendChild(card);
  });
  if(!matches.length){const empty=doc.createElement('p');empty.className='anwar-tool-center-note';empty.textContent='لا توجد أدوات تطابق البحث.';grid.appendChild(empty)}
 }
 function ensureMyToolsPanel(){
  const tabs=doc.querySelector('#rib .rib-tabs');if(!tabs)return null;
  let panel=$('anwarMyToolsPanel');if(panel)return panel;
  panel=doc.createElement('details');panel.id='anwarMyToolsPanel';panel.className='rib-menu';panel.setAttribute('name','anwar-ribbon-menu');
  const summary=doc.createElement('summary');summary.className='rib-trigger';summary.title='أدواتك المختارة';summary.setAttribute('aria-label','أدواتي');
  const glyph=doc.createElement('span');glyph.setAttribute('aria-hidden','true');glyph.textContent='✧';
  const label=doc.createElement('small');label.textContent='أدواتي';summary.append(glyph,label);
  const pop=doc.createElement('div');pop.className='rib-pop';
  const heading=doc.createElement('div');heading.className='rib-pop-title';heading.textContent='أدواتك المختارة';pop.appendChild(heading);
  const list=doc.createElement('div');list.className='anwar-my-tools-list';list.id='anwarMyToolsList';pop.appendChild(list);panel.append(summary,pop);tabs.appendChild(panel);
  return panel;
 }
 function renderMyTools(){
  const panel=ensureMyToolsPanel();if(!panel)return;
  const list=$('anwarMyToolsList');if(!list)return;
  list.replaceChildren();panel.hidden=selected.length===0;
  selected.map(id=>TOOLS.find(tool=>tool.id===id)).filter(Boolean).forEach(tool=>{
   const button=doc.createElement('button');button.type='button';button.className='anwar-my-tool';button.textContent=tool.icon+' '+tool.name;button.title=tool.description;
   button.addEventListener('pointerdown',captureSelection);button.addEventListener('click',()=>runTool(tool.id));list.appendChild(button);
  });
 }
 function showView(title,content){
  $('anwarToolCenterLibrary').hidden=true;view.hidden=false;view.replaceChildren();
  const head=doc.createElement('div');head.className='anwar-tool-view-head';
  const back=doc.createElement('button');back.type='button';back.textContent='رجوع';back.addEventListener('click',()=>{view.hidden=true;$('anwarToolCenterLibrary').hidden=false});
  const name=doc.createElement('strong');name.textContent=title;head.append(back,name);view.appendChild(head);view.appendChild(content);
 }
 function runTool(id){
  const tool=TOOLS.find(item=>item.id===id);if(!tool)return;
  switch(id){
   case 'date':insertText(new Intl.DateTimeFormat('ar-MA',{dateStyle:'long'}).format(new Date()));closeCenter();break;
   case 'divider':insertNodes([doc.createElement('hr'),emptyParagraph()]);closeCenter();break;
   case 'quote':{const quote=doc.createElement('blockquote'),paragraph=doc.createElement('p');paragraph.textContent='اكتب الاقتباس هنا…';quote.appendChild(paragraph);insertNodes([quote,emptyParagraph()]);closeCenter();break;}
   case 'checklist':{const list=doc.createElement('ul');['☐ بند أول','☐ بند ثانٍ','☐ بند ثالث'].forEach(label=>{const item=doc.createElement('li');item.textContent=label;list.appendChild(item)});insertNodes([list,emptyParagraph()]);closeCenter();break;}
   case 'table':insertText('العنوان الأول  |  العنوان الثاني\nــــــــــــــــ  |  ــــــــــــــــ\n                 |                 ');closeCenter();break;
   case 'pagebreak':insertNodes([doc.createElement('hr'),emptyParagraph()]);closeCenter();break;
   case 'symbols':showSymbols();break;
   case 'calculator':showCalculator();break;
   case 'draw':showDrawing();break;
   case 'link':{
    const url=root.prompt('أدخل رابطاً يبدأ بـ https:// أو mailto:');if(!url){closeCenter();return}
    let parsed;try{parsed=new URL(url)}catch(error){root.alert('الرابط غير صالح.');return}
    if(!['https:','mailto:'].includes(parsed.protocol)){root.alert('يسمح فقط بروابط HTTPS أو البريد الإلكتروني.');return}
    const label=root.prompt('النص الذي سيظهر للرابط:',url)||url;
    insertText(label+' — '+parsed.href);closeCenter();break;
   }
  }
 }
 function showSymbols(){
  const wrap=doc.createElement('div');wrap.className='anwar-symbol-grid';
  SYMBOLS.forEach(symbol=>{const button=doc.createElement('button');button.type='button';button.textContent=symbol;button.setAttribute('aria-label','إدراج '+symbol);button.addEventListener('click',()=>{insertText(symbol);closeCenter()});wrap.appendChild(button)});
  showView('الرموز والعلامات',wrap);
 }
 function evaluateExpression(input){
  const tokens=input.match(/\d+(?:\.\d+)?|[()+\-*/]/g)||[];
  if(tokens.join('')!==input.replace(/\s+/g,''))throw new Error('صيغة غير مدعومة');
  let index=0;
  function factor(){const token=tokens[index++];if(token==='+' )return factor();if(token==='-')return -factor();if(token==='('){const value=expression();if(tokens[index++]!==')')throw new Error('قوس غير مغلق');return value}const value=Number(token);if(!Number.isFinite(value))throw new Error('عدد غير صالح');return value}
  function term(){let value=factor();while(tokens[index]==='*'||tokens[index]==='/'){const op=tokens[index++],right=factor();if(op==='/'&&right===0)throw new Error('لا يمكن القسمة على صفر');value=op==='*'?value*right:value/right}return value}
  function expression(){let value=term();while(tokens[index]==='+'||tokens[index]==='-'){const op=tokens[index++],right=term();value=op==='+'?value+right:value-right}return value}
  if(!tokens.length)throw new Error('أدخل عملية حسابية');const result=expression();if(index!==tokens.length||!Number.isFinite(result))throw new Error('عملية غير مكتملة');return result;
 }
 function showCalculator(){
  const wrap=doc.createElement('div');wrap.className='anwar-calc';
  const input=doc.createElement('input');input.inputMode='decimal';input.placeholder='مثال: (12 + 8) × 3';input.setAttribute('aria-label','العملية الحسابية');
  const result=doc.createElement('div');result.className='anwar-calc-result';result.textContent='أدخل العملية ثم احسب.';
  const actions=doc.createElement('div');actions.className='anwar-tool-view-actions';
  const calculate=doc.createElement('button');calculate.type='button';calculate.className='primary';calculate.textContent='احسب';
  const insert=doc.createElement('button');insert.type='button';insert.textContent='إدراج النتيجة';insert.disabled=true;
  let answer=null;calculate.addEventListener('click',()=>{try{answer=evaluateExpression(input.value.replace(/×/g,'*').replace(/÷/g,'/'));result.textContent=String(answer);insert.disabled=false}catch(error){answer=null;result.textContent=error.message;insert.disabled=true}});
  insert.addEventListener('click',()=>{if(answer!==null){insertText(String(answer));closeCenter()}});
  actions.append(calculate,insert);wrap.append(input,result,actions);showView('الآلة الحاسبة',wrap);input.focus();
 }
 function showDrawing(){
  const wrap=doc.createElement('div');wrap.style.cssText='display:flex;flex-direction:column;flex:1;min-height:0';
  const area=doc.createElement('div');area.className='anwar-draw-wrap';
  const canvas=doc.createElement('canvas');canvas.id='anwarDrawCanvas';area.appendChild(canvas);
  const actions=doc.createElement('div');actions.className='anwar-tool-view-actions';
  const clear=doc.createElement('button');clear.type='button';clear.textContent='مسح اللوحة';
  const save=doc.createElement('button');save.type='button';save.className='primary';save.textContent='حفظ الرسم PNG';
  const back=doc.createElement('button');back.type='button';back.textContent='العودة إلى المكتبة';
  actions.append(clear,save,back);wrap.append(area,actions);showView('لوحة الرسم',wrap);
  const rect=()=>area.getBoundingClientRect(),ctx=canvas.getContext('2d');let drawing=false,ratio=root.devicePixelRatio||1;
  function resize(){const box=rect();if(!box.width||!box.height)return;const old=canvas.width?canvas.toDataURL():null;canvas.width=Math.round(box.width*ratio);canvas.height=Math.round(box.height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,box.width,box.height);if(old){const img=new Image();img.onload=()=>ctx.drawImage(img,0,0,box.width,box.height);img.src=old}ctx.strokeStyle='#18364c';ctx.lineWidth=2.2;ctx.lineCap='round';ctx.lineJoin='round'}
  function point(event){const box=rect();return{x:event.clientX-box.left,y:event.clientY-box.top}}
  canvas.addEventListener('pointerdown',event=>{drawing=true;canvas.setPointerCapture(event.pointerId);const p=point(event);ctx.beginPath();ctx.moveTo(p.x,p.y)});
  canvas.addEventListener('pointermove',event=>{if(!drawing)return;const p=point(event);ctx.lineTo(p.x,p.y);ctx.stroke()});
  ['pointerup','pointercancel','lostpointercapture'].forEach(name=>canvas.addEventListener(name,()=>{drawing=false}));
  clear.addEventListener('click',()=>{const box=rect();ctx.clearRect(0,0,box.width,box.height);ctx.fillStyle='#fff';ctx.fillRect(0,0,box.width,box.height)});
  save.addEventListener('click',()=>{const link=doc.createElement('a');link.download='رسم-من-مفكرة-أنوار.png';link.href=canvas.toDataURL('image/png');link.click()});
  back.addEventListener('click',()=>{view.hidden=true;$('anwarToolCenterLibrary').hidden=false});
  root.requestAnimationFrame(resize);
 }
 function onOpen(event){if(event)event.preventDefault();openCenter()}
 openButton.addEventListener('click',onOpen);
 $('anwarToolCenterClose')?.addEventListener('click',closeCenter);
 center.addEventListener('click',event=>{if(event.target===center)closeCenter()});
 doc.addEventListener('keydown',event=>{if(!center.hidden&&event.key==='Escape')closeCenter()});
 search?.addEventListener('input',renderLibrary);
 editor.addEventListener('keyup',captureSelection);editor.addEventListener('mouseup',captureSelection);editor.addEventListener('input',captureSelection);
 doc.addEventListener('selectionchange',captureSelection);
 doc.addEventListener('pointerdown',event=>{const button=event.target.closest?.('#anwarToolCenterOpen,#anwarMyToolsPanel button');if(button)captureSelection()},true);
 selected=readSelected();renderLibrary();renderMyTools();
 if(prefs?.subscribe)prefs.subscribe(value=>{const next=Array.isArray(value.toolCenter)?value.toolCenter.filter(id=>TOOLS.some(tool=>tool.id===id)):[];if(next.join('|')!==selected.join('|')){selected=next;renderLibrary();renderMyTools()}});
 root.AnwarToolCenter=Object.freeze({open:openCenter,close:closeCenter,getCatalog:()=>TOOLS.map(({id,name,category,description})=>({id,name,category,description}))});
})(globalThis);

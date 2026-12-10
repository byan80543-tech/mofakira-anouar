import { METER_CATALOG, FOOT_CATALOG } from "./anwar-prosody-scanner.js";

export const JIGSAW_STORAGE_KEY="anwar-prosody-jigsaw-v1";
export const JIGSAW_LEVEL_KEYS=Object.freeze(["hazaj","mudari","muqtadib","mujtath","kamil","rajaz","ramal","madid","khafif","saree","munsarih","wafir","basit","tawil","mutadarik","mutaqarib"]);
export const JIGSAW_RANKS=Object.freeze([
 Object.freeze({name:"طالب مجتهد",minScore:0}),
 Object.freeze({name:"متقن التقطيع",minScore:300}),
 Object.freeze({name:"فارس البحور",minScore:700}),
 Object.freeze({name:"خبير البحور",minScore:1200}),
 Object.freeze({name:"ملك العروض",minScore:1850})
]);
const TIERS=["الأساسيات","الأساسيات","الأساسيات","الأساسيات","التمييز","التمييز","التمييز","التمييز","التمرس","التمرس","التمرس","التمرس","الإتقان","الإتقان","الإتقان","الإتقان"];
export function buildJigsawLevels(catalog=METER_CATALOG,feet=FOOT_CATALOG){
 const byKey=new Map(catalog.map(item=>[item.key,item]));
 return JIGSAW_LEVEL_KEYS.map((key,index)=>{
  const meter=byKey.get(key);if(!meter)throw new Error("بيانات بحر المستوى غير موجودة: "+key);
  const pieces=meter.feet.map((footKey,position)=>{
   const foot=feet[footKey];if(!foot?.name||!foot?.pattern)throw new Error("تفعيلة غير مكتملة: "+footKey);
   return Object.freeze({footKey,name:foot.name,pattern:foot.pattern,position:position+1});
  });
  return Object.freeze({key,level:index+1,name:meter.name,form:meter.form||"الصورة الأساسية",tier:TIERS[index],feet:Object.freeze(pieces),pieceCount:pieces.length*2});
 });
}
export function calculateJigsawRank(score=0){
 const points=Number.isFinite(Number(score))?Math.max(0,Number(score)):0;
 return JIGSAW_RANKS.reduce((rank,item)=>points>=item.minScore?item:rank,JIGSAW_RANKS[0]);
}
const el=(tag,cls="",text="")=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined&&text!==null)node.textContent=String(text);return node;};
function readProgress(){
 try{
  const data=JSON.parse(globalThis.localStorage?.getItem(JIGSAW_STORAGE_KEY)||"null");
  const valid=new Set(JIGSAW_LEVEL_KEYS),completed=[...new Set((Array.isArray(data?.completed)?data.completed:[]).filter(key=>valid.has(key)))];
  const modes={};for(const key of valid)modes[key]=data?.modes?.[key]==="binary"?"binary":"feet";
  const score=Number.isFinite(data?.score)?Math.max(0,Math.min(2000,data.score)):0;
  return {completed,modes,score};
 }catch{return {completed:[],modes:{},score:0};}
}
function writeProgress(progress){
 try{if(!globalThis.localStorage)return false;globalThis.localStorage.setItem(JIGSAW_STORAGE_KEY,JSON.stringify(progress));return true;}catch{return false;}
}
function randomIndex(max){
 try{const item=new Uint32Array(1);globalThis.crypto?.getRandomValues(item);if(item[0]!==undefined)return item[0]%max;}catch{}
 return Math.floor(Math.random()*max);
}
function shuffle(items){
 const out=[...items];for(let i=out.length-1;i>0;i--){const j=randomIndex(i+1);[out[i],out[j]]=[out[j],out[i]];}
 if(out.length>1&&out.every((item,index)=>item.id===items[index].id))out.push(out.shift());
 return out;
}
function createPuzzle(level){
 const correct=[...level.feet,...level.feet].map((foot,index)=>({id:level.key+"-piece-"+index,...foot,originalIndex:index,correct:true}));
 const used=new Set(level.feet.map(foot=>foot.footKey));
 const distractors=Object.entries(FOOT_CATALOG).filter(([key])=>!used.has(key)).slice(0,Math.min(3,Math.max(1,Math.floor(level.level/5)+1))).map(([footKey,foot],index)=>({id:level.key+"-extra-"+index,footKey,name:foot.name,pattern:foot.pattern,originalIndex:correct.length+index,correct:false}));
 const all=[...correct,...distractors];
 return {pieces:Object.fromEntries(all.map(piece=>[piece.id,piece])),trayOrder:shuffle(all).map(piece=>piece.id),slots:Array(correct.length).fill(null),selected:null,attempts:0,solved:false};
}
function unlocked(index,levels,completed){return index===0||completed.includes(levels[index-1].key);}

export function mountProsodyJigsaw(root=document.querySelector("#prosody-jigsaw")){
 if(!root||root.dataset.mounted==="true")return Boolean(root);
 const ids=["jigsaw-levels","jigsaw-meter-title","jigsaw-meter-form","jigsaw-active-mode","jigsaw-puzzle-board","jigsaw-piece-tray","jigsaw-feedback","jigsaw-check","jigsaw-reset","jigsaw-next","jigsaw-current-level","jigsaw-score","jigsaw-rank","jigsaw-completed","jigsaw-progress-fill","jigsaw-progress-text","jigsaw-rank-note"];
 const n=Object.fromEntries(ids.map(id=>[id,root.querySelector("#"+id)]));if(Object.values(n).some(node=>!node))return false;
 root.dataset.mounted="true";
 const levels=buildJigsawLevels(),progress=readProgress();
 const state={key:levels[0].key,puzzle:null,feedback:"اسحب القطع إلى مواضعها، أو اختر قطعة ثم اختر مكانها.",tone:"neutral",storage:true};
 const current=()=>levels.find(level=>level.key===state.key)||levels[0],mode=level=>progress.modes[level.key]||"feet";
 function feedback(text,tone="neutral"){state.feedback=text;state.tone=tone;}
 function renderStats(){
  const done=progress.completed.length,rank=calculateJigsawRank(progress.score);
  n["jigsaw-current-level"].textContent=String(current().level).padStart(2,"0")+" / 16";
  n["jigsaw-score"].textContent=progress.score.toLocaleString("ar");
  n["jigsaw-rank"].textContent=rank.name;n["jigsaw-completed"].textContent=done+" / 16";
  n["jigsaw-progress-fill"].style.width=(done/16*100)+"%";n["jigsaw-progress-text"].textContent="أتممت "+done+" من 16 مستوى";
  const next=JIGSAW_RANKS.find(item=>item.minScore>progress.score);
  n["jigsaw-rank-note"].textContent=next?"تبقّى "+(next.minScore-progress.score)+" نقطة للرتبة التالية.":"بلغت أعلى رتبة محلية متاحة.";
 }
 function renderLevels(){
  n["jigsaw-levels"].replaceChildren();
  levels.forEach((level,index)=>{
   const open=unlocked(index,levels,progress.completed),done=progress.completed.includes(level.key),active=state.key===level.key,display=mode(level);
   const card=el("article","jigsaw-level-card palette-"+(index%4)+(done?" is-complete":"")+(active?" is-current":"")+(!open?" is-locked":""));
   const top=el("div","jigsaw-level-card-top");top.append(el("span","jigsaw-level-number","المستوى "+String(level.level).padStart(2,"0")));
   const toggle=el("button","jigsaw-level-toggle","↻");toggle.type="button";toggle.dataset.action="toggle-mode";toggle.dataset.key=level.key;
   toggle.title="تبديل عرض بحر "+level.name;toggle.setAttribute("aria-label","تبديل عرض "+level.name+" إلى "+(display==="feet"?"الرموز الرقمية":"التفعيلات"));top.append(toggle);
   const select=el("button","jigsaw-level-select");select.type="button";select.dataset.action="select-level";select.dataset.key=level.key;select.disabled=!open;select.setAttribute("aria-current",active?"step":"false");
   select.append(el("strong","jigsaw-level-name",level.name),el("span","jigsaw-level-tier",level.tier+" · "+level.form));
   const preview=el("span","jigsaw-mini-preview");
   [...level.feet,...level.feet].slice(0,4).forEach(foot=>preview.append(el("span","jigsaw-mini-piece"+(display==="binary"?" is-binary":""),display==="binary"?foot.pattern:foot.name)));
   select.append(preview,el("span","jigsaw-level-card-bottom",done?"✓ أُنجز":open?"ابدأ الأحجية":"🔒 يفتح بعد السابق"));
   card.append(top,select);n["jigsaw-levels"].append(card);
  });
 }
 function pieceNode(piece,display,selected=false){
  const button=el("button","jigsaw-piece"+(display==="binary"?" is-binary":"")+(selected?" is-selected":""));
  button.type="button";button.draggable=!state.puzzle.solved;button.dataset.pieceId=piece.id;button.dataset.edge=piece.originalIndex%2?"socket":"tab";button.disabled=state.puzzle.solved;
  button.setAttribute("aria-pressed",selected?"true":"false");button.setAttribute("aria-label",piece.name+"، الرمز "+piece.pattern+"؛ اختر القطعة ثم موضعها.");
  button.append(el("strong","jigsaw-piece-main",display==="binary"?piece.pattern:piece.name),el("small","jigsaw-piece-sub",display==="binary"?piece.name:piece.pattern));return button;
 }
 function renderPuzzle(){
  const level=current(),p=state.puzzle,display=mode(level);
  n["jigsaw-meter-title"].textContent="بحر "+level.name;n["jigsaw-meter-form"].textContent="المستوى "+level.level+" · "+level.tier+" · "+level.form;
  n["jigsaw-active-mode"].textContent=display==="feet"?"↻ عرض التفعيلات":"↻ عرض الرموز";
  n["jigsaw-active-mode"].setAttribute("aria-label",display==="feet"?"تحويل اللوحة إلى الرموز الرقمية":"تحويل اللوحة إلى التفعيلات");
  n["jigsaw-puzzle-board"].replaceChildren();
  for(const [rowIndex,label] of [[0,"الصدر"],[1,"العجز"]]){
   const row=el("div","jigsaw-board-row"),track=el("div","jigsaw-board-track");track.style.setProperty("--piece-count",String(level.feet.length));row.append(el("strong","jigsaw-row-label",label));
   for(let pos=0;pos<level.feet.length;pos++){
    const slotIndex=rowIndex*level.feet.length+pos,pieceId=p.slots[slotIndex],slot=el("div","jigsaw-slot"+(pieceId?" is-filled":""));
    slot.dataset.slot=String(slotIndex);slot.tabIndex=0;slot.setAttribute("role","button");slot.setAttribute("aria-label","موضع "+(pos+1)+" في "+label+(pieceId?" مشغول":" فارغ"));
    slot.append(pieceId?pieceNode(p.pieces[pieceId],display,p.selected===pieceId):el("span","jigsaw-slot-empty",String(pos+1)));track.append(slot);
   }
   row.append(track);n["jigsaw-puzzle-board"].append(row);
  }
  const placed=new Set(p.slots.filter(Boolean)),available=p.trayOrder.filter(id=>!placed.has(id));n["jigsaw-piece-tray"].replaceChildren();
  if(!available.length)n["jigsaw-piece-tray"].append(el("p","jigsaw-tray-empty","اكتمل وضع القطع. اضغط «تحقق من الحل»."));
  else available.forEach(id=>n["jigsaw-piece-tray"].append(pieceNode(p.pieces[id],display,p.selected===id)));
  n["jigsaw-check"].disabled=p.solved||p.slots.some(slot=>!slot);
  n["jigsaw-next"].hidden=!p.solved||level.level===16;n["jigsaw-next"].textContent="المستوى التالي: "+(levels[level.level]?.name||"");
  n["jigsaw-reset"].disabled=p.solved;n["jigsaw-feedback"].textContent=state.feedback;n["jigsaw-feedback"].dataset.tone=state.tone;
 }
 function begin(key,text="بدأت أحجية جديدة. ركّب قطع الصدر والعجز بالترتيب الصحيح."){
  const level=levels.find(item=>item.key===key);if(!level||!unlocked(level.level-1,levels,progress.completed))return;
  state.key=key;state.puzzle=createPuzzle(level);
  feedback(progress.completed.includes(key)?"سبق أن أتممت هذا البحر؛ أعد التدريب دون تكرار نقاطه.":text);renderStats();renderLevels();renderPuzzle();
 }
 function toggle(key){
  if(!levels.some(level=>level.key===key))return;
  progress.modes[key]=mode({key})==="feet"?"binary":"feet";state.storage=writeProgress(progress)&&state.storage;
  renderLevels();if(state.key===key)renderPuzzle();
 }
 function place(id,index){
  const p=state.puzzle,origin=p.slots.indexOf(id),replaced=p.slots[index];if(origin===index){p.selected=null;return;}
  if(origin>=0)p.slots[origin]=replaced;else if(replaced&&!p.trayOrder.includes(replaced))p.trayOrder.push(replaced);
  p.slots[index]=id;p.selected=null;
 }
 function onSlot(index){
  const p=state.puzzle;if(p.solved)return;
  if(p.selected){place(p.selected,index);feedback("وُضعت القطعة. تابع تركيب اللوحة.");}
  else if(p.slots[index]){p.selected=p.slots[index];feedback("اختر موضع القطعة المحددة؛ ستنتقل دون فقد أي قطعة.");}
  else feedback("اختر قطعة من القطع المبعثرة أولًا.");
  renderPuzzle();
 }
 function verify(){
  const level=current(),p=state.puzzle;if(p.solved)return;
  if(p.slots.some(slot=>!slot)){feedback("أكمل المواضع الفارغة أولًا.","warning");renderPuzzle();return;}
  const expected=[...level.feet,...level.feet],wrong=p.slots.findIndex((id,index)=>p.pieces[id]?.footKey!==expected[index]?.footKey);
  if(wrong>=0){p.attempts++;feedback("راجع التفعيلة رقم "+(wrong%level.feet.length+1)+" في "+(wrong<level.feet.length?"الصدر":"العجز")+".","warning");renderPuzzle();return;}
  p.solved=true;const repeated=progress.completed.includes(level.key),earned=repeated?0:100+(p.attempts===0?25:0);
  if(!repeated){progress.completed.push(level.key);progress.score=Math.min(2000,progress.score+earned);state.storage=writeProgress(progress)&&state.storage;}
  feedback(repeated?"حل صحيح. اكتمل هذا البحر سابقًا، لذلك لم تتكرر نقاطه.":"أحسنت. اكتملت لوحة "+level.name+"؛ حصلت على "+earned+" نقطة.","success");
  renderStats();renderLevels();renderPuzzle();
  if(!state.storage){feedback(state.feedback+" تعذر حفظ التقدم على هذا الجهاز.","warning");renderPuzzle();}
 }
 root.addEventListener("click",event=>{
  const target=event.target instanceof Element?event.target:null;if(!target)return;
  const action=target.closest("[data-action]");
  if(action?.dataset.action==="toggle-mode"){toggle(action.dataset.key);return;}
  if(action?.dataset.action==="select-level"){begin(action.dataset.key);return;}
  if(action?.dataset.action==="toggle-active-mode"){toggle(state.key);return;}
  if(action?.dataset.action==="reset-puzzle"&&!state.puzzle.solved){state.puzzle=createPuzzle(current());feedback("أُعيد خلط القطع. حاول من جديد.");renderPuzzle();return;}
  if(action?.dataset.action==="check-puzzle"){verify();return;}
  if(action?.dataset.action==="next-level"){const next=levels[current().level];if(next)begin(next.key,"انتقلت إلى المستوى التالي. ركّب قطع البحر الجديد.");return;}
  const piece=target.closest("[data-piece-id]");
  if(piece&&!state.puzzle.solved){state.puzzle.selected=state.puzzle.selected===piece.dataset.pieceId?null:piece.dataset.pieceId;feedback(state.puzzle.selected?"اختر موضعًا لوضع القطعة المحددة.":"أُلغيت إشارة القطعة.");renderPuzzle();return;}
  const slot=target.closest("[data-slot]");if(slot)onSlot(Number(slot.dataset.slot));
 });
 root.addEventListener("keydown",event=>{
  const slot=event.target instanceof Element?event.target.closest("[data-slot]"):null;
  if(slot&&["Enter"," "].includes(event.key)){event.preventDefault();onSlot(Number(slot.dataset.slot));}
 });
 root.addEventListener("dragstart",event=>{
  const piece=event.target instanceof Element?event.target.closest("[data-piece-id]"):null;
  if(!piece||state.puzzle.solved||!event.dataTransfer)return;
  state.puzzle.selected=piece.dataset.pieceId;event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",piece.dataset.pieceId);
 });
 root.addEventListener("dragover",event=>{if(event.target instanceof Element&&event.target.closest("[data-slot]")&&!state.puzzle.solved)event.preventDefault();});
 root.addEventListener("drop",event=>{
  const slot=event.target instanceof Element?event.target.closest("[data-slot]"):null;if(!slot||state.puzzle.solved)return;
  event.preventDefault();const id=event.dataTransfer?.getData("text/plain")||state.puzzle.selected;
  if(!id||!state.puzzle.pieces[id])return;place(id,Number(slot.dataset.slot));feedback("وُضعت القطعة. تابع تركيب اللوحة.");renderPuzzle();
 });
 n["jigsaw-reset"].dataset.action="reset-puzzle";n["jigsaw-check"].dataset.action="check-puzzle";n["jigsaw-next"].dataset.action="next-level";n["jigsaw-active-mode"].dataset.action="toggle-active-mode";
 renderStats();begin(levels[0].key,"المستوى الأول: ابدأ بتركيب قطع بحر الهزج.");return true;
}

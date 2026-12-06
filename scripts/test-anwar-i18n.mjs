import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

class FakeNode {
 constructor(tagName='div',id=''){
  this.nodeType=1;this.tagName=String(tagName).toUpperCase();this.id=id;
  this.attributes={};this.dataset={};this.childNodes=[];this.parentElement=null;
  this.listeners={};this._text='';this.value='';this.open=false;
 }
 appendChild(node){
  if(node.nodeType===11){for(const child of [...node.childNodes])this.appendChild(child);node.childNodes=[];return node;}
  node.parentElement=this;this.childNodes.push(node);return node;
 }
 replaceChildren(...nodes){
  this.childNodes=[];
  for(const node of nodes)this.appendChild(node);
 }
 get options(){return this.childNodes;}
 get textContent(){return this.childNodes.map(node=>node.nodeType===3?node.nodeValue:node.textContent).join('');}
 set textContent(value){this.replaceChildren(new FakeText(String(value)));}
 setAttribute(name,value){this.attributes[name]=String(value);}
 getAttribute(name){return Object.prototype.hasOwnProperty.call(this.attributes,name)?this.attributes[name]:null;}
 hasAttribute(name){return Object.prototype.hasOwnProperty.call(this.attributes,name);}
 matches(selector){
  return selector.split(',').some(raw=>{
   const part=raw.trim();
   if(part.startsWith('#'))return this.id===part.slice(1);
   if(part.startsWith('[')){
    const name=part.slice(1,part.indexOf('=')>0?part.indexOf('='): -1).replace(/\]$/,'');
    if(part.includes('=')){const value=part.slice(part.indexOf('=')+1).replace(/[\]"']/g,'');return this.getAttribute(name)===value;}
    return this.hasAttribute(name);
   }
   return this.tagName.toLowerCase()===part.toLowerCase();
  });
 }
 closest(selector){for(let node=this;node;node=node.parentElement)if(node.matches(selector))return node;return null;}
 addEventListener(type,callback){(this.listeners[type]||(this.listeners[type]=[])).push(callback);}
 dispatch(type,event={}){for(const callback of this.listeners[type]||[])callback({target:this,...event});}
 click(){this.dispatch('click');}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
class FakeText {
 constructor(value){this.nodeType=3;this.nodeValue=value;this.parentElement=null;}
}
class FakeObserver {
 constructor(callback){this.callback=callback;FakeObserver.instance=this;}
 observe(){}
}
function element(tag,id,attrs={}){
 const node=new FakeNode(tag,id);
 for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
 return node;
}
function fixture(){
 const html=element('html');
 const body=element('body');
 const brand=element('span','brand');
 brand.appendChild(new FakeText('مفكرة أنوار'));
 const noteTitle=element('button','new');noteTitle.appendChild(new FakeText('+ عمل جديد'));
 const localeButton=element('button','localeBtn');
 const dialog=element('dialog','localeDialog');
 const language=element('select','anwarLocaleLanguage');
 const country=element('select','anwarLocaleCountry');
 const apply=element('button','anwarLocaleApply');
 const cancel=element('button','anwarLocaleCancel');
 const writing=element('div','pg',{'contenteditable':'true','data-ph':'ابدأ الكتابة هنا… استخدم زر «بيت» لكتابة الصدر والعجز'});
 writing.setAttribute('dir','auto');writing.appendChild(new FakeText('ملاحظة المستخدم لا تُترجم'));
 const cards=element('div','cards');cards.appendChild(new FakeText('عنوان الملاحظة الخاصة'));
 body.appendChild(brand);body.appendChild(noteTitle);body.appendChild(localeButton);body.appendChild(dialog);
 dialog.appendChild(language);dialog.appendChild(country);dialog.appendChild(apply);dialog.appendChild(cancel);
 body.appendChild(writing);body.appendChild(cards);html.appendChild(body);
 const elements=[brand,noteTitle,localeButton,dialog,language,country,apply,cancel,writing,cards];
 const events=[];
 const doc={
  readyState:'complete',documentElement:html,body,title:'',
  createElement(tag){return new FakeNode(tag);},
  createDocumentFragment(){return{nodeType:11,childNodes:[],appendChild(node){node.parentElement=this;this.childNodes.push(node);}}},
  getElementById(id){return elements.find(item=>item.id===id)||null;},
  dispatchEvent(event){events.push(event);},
 };
 const values=new Map();
 const localStorage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
 const sandbox={document:doc,localStorage,Intl,MutationObserver:FakeObserver,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},dispatchEvent(){},setTimeout,clearTimeout};
 sandbox.globalThis=sandbox;
 return{sandbox,doc,brand,noteTitle,localeButton,dialog,language,country,apply,cancel,writing,cards,values,elements};
}
const source=fs.readFileSync(new URL('../anwar-i18n.js',import.meta.url),'utf8');

test('locale catalog exposes five complete translations and 248 locale regions (249 ISO regions minus the excluded IL option)',()=>{
 const f=fixture();
 vm.runInNewContext(source,f.sandbox,{filename:'anwar-i18n.js'});
 assert.deepEqual(Array.from(f.sandbox.AnwarI18n.languages(),item=>item.code),['ar','en','fr','es','pt']);
 const regionCodes=Array.from(f.sandbox.AnwarI18n.countries());
 assert.equal(regionCodes.length,248);
 assert.equal(new Set(regionCodes).size,248);
 const officialCodes=fs.readFileSync(new URL('../ANWAR-SHIELD-ISO3166-1.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1).map(line=>line.split('\t')[0]);
 assert.deepEqual(regionCodes,officialCodes.filter(code=>code!=='IL'),'the locale selector excludes IL without modifying the canonical ISO catalogue');
 assert.ok(!regionCodes.includes('IL'),'IL is absent from the translation country selector');
 assert.equal(f.sandbox.AnwarI18n.getLocale().locale,'ar-MA');
});

test('country chooser applies language and region locally with correct text direction',()=>{
 const f=fixture();
 vm.runInNewContext(source,f.sandbox,{filename:'anwar-i18n.js'});
 f.localeButton.click();
 assert.equal(f.dialog.open,true);
 assert.equal(f.country.options.length,248);
 assert.ok(f.country.options.some(option=>option.value==='MA'));
 assert.ok(!f.country.options.some(option=>option.value==='IL'));
 f.language.value='en';
 f.language.dispatch('change');
 f.country.value='US';
 f.apply.click();
 assert.equal(f.sandbox.document.documentElement.lang,'en-US');
 assert.equal(f.sandbox.document.documentElement.dir,'ltr');
 assert.equal(f.brand.textContent,'Anouar Notebook');
 assert.equal(f.noteTitle.textContent,'+ New note');
 assert.equal(f.sandbox.document.title,'Anouar Notebook');
 assert.equal(f.writing.textContent,'ملاحظة المستخدم لا تُترجم');
 assert.equal(f.cards.textContent,'عنوان الملاحظة الخاصة');
 assert.match(f.writing.getAttribute('data-ph'),/Start writing here/);
 assert.deepEqual(JSON.parse(f.values.get('anwar_ui_locale_v1')),{language:'en',country:'US'});
 assert.equal(f.dialog.open,false);
});

test('locale changes restore original Arabic UI and reject untranslated languages',()=>{
 const f=fixture();
 vm.runInNewContext(source,f.sandbox,{filename:'anwar-i18n.js'});
 const api=f.sandbox.AnwarI18n;
 assert.equal(api.setLocale('fr','CA'),true);
 assert.equal(f.sandbox.document.documentElement.lang,'fr-CA');
 assert.equal(f.brand.textContent,'Carnet Anouar');
 assert.equal(api.setLocale('de','DE'),false);
 assert.equal(api.setLocale('ar','MA'),true);
 assert.equal(f.sandbox.document.documentElement.dir,'rtl');
 assert.equal(f.brand.textContent,'مفكرة أنوار');
 assert.equal(f.writing.textContent,'ملاحظة المستخدم لا تُترجم');
});

test('new interface controls are translated without touching user-authored areas',()=>{
 const f=fixture();
 vm.runInNewContext(source,f.sandbox,{filename:'anwar-i18n.js'});
 f.sandbox.AnwarI18n.setLocale('en','GB');
 const dynamic=element('button','dynamic');
 dynamic.appendChild(new FakeText('تغيير ألوان المفكرة'));
 f.doc.body.appendChild(dynamic);
 FakeObserver.instance.callback([{addedNodes:[dynamic]}]);
 assert.equal(dynamic.textContent,'Change notebook colors');
 const picker=element('select','formatPicker');
 const option=element('option','alignRight');
 option.appendChild(new FakeText('يمين'));
 picker.appendChild(option);
 f.doc.body.appendChild(picker);
 FakeObserver.instance.callback([{addedNodes:[picker]}]);
 assert.equal(option.textContent,'Right','static option labels are translated without changing option values');
 assert.equal(f.writing.textContent,'ملاحظة المستخدم لا تُترجم');
 assert.equal(f.cards.textContent,'عنوان الملاحظة الخاصة');
});

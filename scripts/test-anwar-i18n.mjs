import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../anwar-i18n.js',import.meta.url),'utf8');
const countries=fs.readFileSync(new URL('../ANWAR-SHIELD-ISO3166-1.tsv',import.meta.url),'utf8').trim().split(/\r?\n/);
const document={readyState:'loading',addEventListener(){}};
const sandbox={document,navigator:{language:'fr-FR'},localStorage:{getItem(){return null;},setItem(){}},Intl,Set,Object,String,Array,JSON};
sandbox.globalThis=sandbox;
vm.runInNewContext(source,sandbox,{filename:'anwar-i18n.js'});
const i18n=sandbox.AnwarI18n;

test('provides a broad native-language catalog with complete shared keys',()=>{
  assert.ok(i18n);
  assert.ok(i18n.supportedLanguages.length>=16);
  assert.ok(i18n.supportedLanguages.includes('ar'));
  assert.ok(i18n.supportedLanguages.includes('en'));
  assert.ok(i18n.supportedLanguages.includes('fr'));
  assert.ok(i18n.supportedLanguages.includes('es'));
  const keys=Object.keys(i18n.translations.ar).sort();
  for(const language of i18n.supportedLanguages){
    assert.deepEqual(Object.keys(i18n.translations[language]).sort(),keys,language+' translation key coverage');
    for(const key of keys)assert.ok(i18n.translations[language][key],language+': missing '+key);
  }
});

test('includes all 249 ISO country and territory codes with no duplicates',()=>{
  assert.equal(countries.length-1,249);
  const rows=countries.slice(1).map(line=>line.split('\t'));
  const alpha2=rows.map(row=>row[0]);
  assert.equal(new Set(alpha2).size,249);
  assert.ok(alpha2.includes('MA'));
  assert.ok(alpha2.includes('US'));
  assert.ok(alpha2.includes('JP'));
  assert.ok(alpha2.includes('AQ'));
});

test('the translated country picker omits IL without altering the complete ISO source dataset',()=>{
  assert.match(source,/if\(row\.code===\x27IL\x27\)continue/);
  assert.ok(countries.slice(1).some(line=>line.startsWith('IL\\t')),'the ISO source data remains unchanged');
});

test('language selection is local-only and direction-aware',()=>{
  assert.match(source,/anwar\.notebook\.locale\.v1/);
  assert.match(source,/root\.localStorage/);
  assert.match(source,/Intl\.DisplayNames/);
  assert.match(source,/ANWAR-SHIELD-ISO3166-1\.tsv/);
  assert.match(source,/root\.fetch\('\.\/ANWAR-SHIELD-ISO3166-1\.tsv'/);
  assert.equal(i18n.getLocale().dir,'rtl');
  assert.ok(i18n.supportedLanguages.every(code=>/^[a-z]{2}$/.test(code)));
});

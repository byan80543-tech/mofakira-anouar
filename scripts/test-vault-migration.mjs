import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

const root=new URL('..',import.meta.url);
const html=fs.readFileSync(new URL('../app-core.js',import.meta.url),'utf8');
const cryptoSource=fs.readFileSync(new URL('../vault-crypto.js',import.meta.url),'utf8');
const extract=(start,end)=>{
  const a=html.indexOf(start),b=html.indexOf(end,a);
  assert.ok(a>=0&&b>a,'source block exists: '+start);
  return html.slice(a,b);
};
const preferenceSource=extract('/* Encrypted private settings shared by the notebook modules. */','requestAnimationFrame(()=>setTimeout(()=>{');
const clearSource=extract('function clearLegacyPlaintext(){','async function persistVaultSnapshot(plaintext,options={}){');
const persistenceSource=extract('function importLegacyPrivatePreferences(base){','function finishVaultOpen(){');
const submitSource=extract('async function submitVaultForm(event,suppliedPassword){', "async function lockVault(reason='manual'){");

function makeHarness({failVerification=false,failBackupWrite=false,failBackupVerification=false}={}){
  let backupWriteBlocked=failBackupWrite;
  const initialState={
    notes:[{id:'migration-note-1',title:'قصيدة خاصة',html:'<div>محتوى لا يجب كشفه</div>',ts:1763400000000,history:[]}],
    theme:'dark',palette:'blue',days:['2026-11-17']
  };
  const data=new Map([
    ['anwar_v1',JSON.stringify(initialState)],
    ['anwar_v1_backup_v2',JSON.stringify(initialState)],
    ['anwar_rd',JSON.stringify({r:'قارئ قديم',n:55,m:'c'})],
    ['anwar_reader_advance','s'],
    ['anwar_tasbih_count_v1','144'],
    ['anwar_tasbih_dhikr_v1','الحمد لله'],
    ['anwar_prayer_settings_v1',JSON.stringify({country:'Morocco',city:'Meknes',method:'21',school:'0',enabled:true,volume:0.7,timezone:'Africa/Casablanca',voice:'morocco_kamal',countrySource:'manual'})],
    ['anwar_prayer_last_adhan_v1','2026-11-26|Fajr|Meknes|Morocco'],
    ['anwar_adhkar_page_theme','gold']
  ]);
  const operations=[];
  const vaultRecords=new Map();
  const elements={
    vaultPassword:{value:'Strong phrase for Anouar 2026',disabled:false},
    vaultPasswordConfirm:{value:'Strong phrase for Anouar 2026',disabled:false},
    vaultSubmit:{disabled:false},
    vaultError:{textContent:''}
  };
  const calls={finished:false,toasts:[]};
  const sandbox={
    crypto:webcrypto,
    TextEncoder,TextDecoder,Uint8Array,btoa,atob,
    localStorage:{
      getItem(key){operations.push('get:'+key);return data.has(key)?data.get(key):null},
      setItem(key,value){operations.push('set:'+key);data.set(key,String(value))},
      removeItem(key){operations.push('remove:'+key);data.delete(key)}
    },
    AnwarVaultStorage:{
      async get(key){operations.push('vault:get:'+key);return vaultRecords.has(key)?vaultRecords.get(key):null},
      async set(key,value){
        operations.push('vault:set:'+key);
        if(backupWriteBlocked&&key==='anwar_vault_backup_v1')throw new Error('simulated backup write failure');
        vaultRecords.set(key,String(value));return true
      },
      async remove(key){operations.push('vault:remove:'+key);vaultRecords.delete(key);return true}
    },
    S:initialState,
    vaultGateMode:'setup',
    vaultUnlocked:false,
    vaultKey:null,
    vaultTemplate:null,
    vaultReady:false,
    vaultDisableAfterUnlock:false,
    vaultBackupWarningShown:false,vaultLegacyCleanupWarningShown:false,
    VAULT_STORAGE_KEY:'anwar_vault_v1',
    VAULT_BACKUP_KEY:'anwar_vault_backup_v1',
    VAULT_MODE_KEY:'anwar_vault_mode_v1',
    $:id=>elements[id]||(elements[id]={value:'',textContent:'',disabled:false,hidden:false}),
    readStoredState(value){return JSON.parse(value)},
    noteContentTooLarge(){return false},
    finishVaultOpen(){calls.finished=true;sandbox.vaultReady=true},
    toast(message){calls.toasts.push(String(message))},
    console:{warn(){}}
  };
  vm.runInNewContext(preferenceSource,sandbox,{timeout:3000});
  vm.runInNewContext(cryptoSource,sandbox,{timeout:3000});
  if(failVerification||failBackupVerification){
    const real=sandbox.AnwarVaultCrypto;
    let decryptCalls=0;
    sandbox.AnwarVaultCrypto=Object.freeze({
      ...real,
      async decryptWithKey(...args){
        decryptCalls++;
        if(failVerification||(failBackupVerification&&decryptCalls===2)){
          throw new Error('simulated read-back verification failure');
        }
        return real.decryptWithKey(...args);
      }
    });
  }
  vm.runInNewContext(clearSource+'\n'+persistenceSource+'\n'+submitSource+'\nthis.run=submitVaultForm;this.persist=persistVaultSnapshot;',sandbox,{timeout:3000});
  return {sandbox,elements,data,vaultRecords,operations,calls,run:sandbox.run,persist:sandbox.persist,initialState,setBackupWriteBlocked(value){backupWriteBlocked=!!value}};
}

const successful=makeHarness();
await successful.run({preventDefault(){}});
const {sandbox,elements,data,vaultRecords,operations,calls,initialState}=successful;
assert.equal(calls.finished,true,'verified initial migration opens the vault');
assert.equal(sandbox.vaultUnlocked,true,'vault unlocks only after verification');
assert.equal(data.get('anwar_vault_mode_v1'),'encrypted','the encrypted mode marker is stored only after successful verification');
const primaryText=vaultRecords.get('anwar_vault_v1');
const backupText=vaultRecords.get('anwar_vault_backup_v1');
assert.ok(primaryText&&backupText,'primary and secondary encrypted envelopes are stored');
assert.ok(!primaryText.includes('محتوى لا يجب كشفه'),'primary envelope does not expose note text');
assert.ok(!backupText.includes('محتوى لا يجب كشفه'),'backup envelope does not expose note text');
const primary=JSON.parse(primaryText),backup=JSON.parse(backupText);
assert.equal(await sandbox.AnwarVaultCrypto.decryptWithKey(sandbox.vaultKey,primary),JSON.stringify(initialState),'primary envelope decrypts to the original notes');
assert.equal(await sandbox.AnwarVaultCrypto.decryptWithKey(sandbox.vaultKey,backup),JSON.stringify(initialState),'secondary envelope decrypts to the original notes');
assert.equal(data.has('anwar_v1'),false,'legacy plaintext primary is removed only after verification');
assert.equal(data.has('anwar_v1_backup_v2'),false,'legacy plaintext backup is removed only after verification');
assert.equal(data.has('anwar_rd'),false,'legacy radio preference is removed after encrypted verification');
assert.equal(data.has('anwar_reader_advance'),false,'legacy reader preference is removed after encrypted verification');
assert.equal(data.has('anwar_tasbih_count_v1'),false,'legacy tasbih count is removed after encrypted verification');
assert.equal(data.has('anwar_tasbih_dhikr_v1'),false,'legacy tasbih choice is removed after encrypted verification');
assert.equal(data.has('anwar_prayer_settings_v1'),false,'legacy prayer settings are removed after encrypted verification');
assert.equal(data.has('anwar_prayer_last_adhan_v1'),false,'legacy last-played prayer marker is removed after encrypted verification');
assert.equal(data.has('anwar_adhkar_page_theme'),false,'legacy protective adhkar palette is removed after encrypted verification');
const encryptedPreferences=JSON.parse(await sandbox.AnwarVaultCrypto.decryptWithKey(sandbox.vaultKey,primary)).preferences;
assert.deepEqual(encryptedPreferences,{radio:{reciter:'قارئ قديم',surah:55},readerAdvance:'s',adhkarPageTheme:'gold',toolCenter:[],prayer:{country:'Morocco',city:'Meknes',method:'21',school:'0',enabled:true,volume:0.7,timezone:'Africa/Casablanca',voice:'morocco_kamal',countrySource:'manual',lastPlayedKey:'2026-11-26|Fajr|Meknes|Morocco'},tasbih:{count:144,elapsedMs:0,dhikr:'الحمد لله',customDhikrs:[],removedOfficialDhikrs:[],theme:'emerald',designVersion:''}},'legacy prayer, tasbih, adhkar palette and reader settings are included in the encrypted snapshot');
assert.equal(elements.vaultPassword.value,'','password field is cleared after success');
assert.equal(elements.vaultPasswordConfirm.value,'','password confirmation field is cleared after success');
assert.ok(operations.indexOf('remove:anwar_v1')>operations.indexOf('vault:get:anwar_vault_backup_v1'),'legacy cleanup occurs after the encrypted backup has been written and read back');

const failed=makeHarness({failVerification:true});
await failed.run({preventDefault(){}});
assert.equal(failed.calls.finished,false,'failed read-back verification never opens the vault');
assert.equal(failed.sandbox.vaultUnlocked,false,'failed verification never marks the vault unlocked');
assert.ok(failed.data.has('anwar_v1'),'legacy plaintext primary is retained after failed verification');
assert.ok(failed.data.has('anwar_v1_backup_v2'),'legacy plaintext backup is retained after failed verification');
assert.ok(failed.data.has('anwar_rd'),'legacy radio preference is retained after failed verification');
assert.ok(failed.data.has('anwar_reader_advance'),'legacy reader preference is retained after failed verification');
assert.ok(failed.data.has('anwar_tasbih_count_v1'),'legacy tasbih count is retained after failed verification');
assert.ok(failed.data.has('anwar_tasbih_dhikr_v1'),'legacy tasbih choice is retained after failed verification');
assert.ok(failed.data.has('anwar_prayer_settings_v1'),'legacy prayer settings are retained after failed verification');
assert.ok(failed.data.has('anwar_prayer_last_adhan_v1'),'legacy last-played prayer marker is retained after failed verification');
assert.ok(failed.data.has('anwar_adhkar_page_theme'),'legacy protective adhkar theme is retained after failed verification');
assert.equal(failed.vaultRecords.has('anwar_vault_v1'),false,'unverified encrypted primary envelope is rolled back');
assert.equal(failed.vaultRecords.has('anwar_vault_backup_v1'),false,'no secondary backup is written before primary verification');
assert.equal(failed.data.has('anwar_vault_mode_v1'),false,'failed encrypted setup rolls back the mode marker and remains recoverable as plaintext');
assert.match(failed.elements.vaultError.textContent,/simulated read-back verification failure/,'the primary verification failure is surfaced to the user');

for(const scenario of [
  {name:'backup write failure',options:{failBackupWrite:true}},
  {name:'backup verification failure',options:{failBackupVerification:true}}
]){
  const interrupted=makeHarness(scenario.options);
  await interrupted.run({preventDefault(){}});
  assert.equal(interrupted.calls.finished,false,scenario.name+' never opens the private notebook');
  assert.equal(interrupted.sandbox.vaultUnlocked,false,scenario.name+' leaves the vault locked');
  for(const key of [
    'anwar_v1','anwar_v1_backup_v2','anwar_rd','anwar_reader_advance',
    'anwar_tasbih_count_v1','anwar_tasbih_dhikr_v1',
    'anwar_prayer_settings_v1','anwar_prayer_last_adhan_v1','anwar_adhkar_page_theme'
  ]){
    assert.ok(interrupted.data.has(key),scenario.name+' retains legacy recovery key '+key);
  }
  assert.equal(interrupted.vaultRecords.has('anwar_vault_v1'),false,scenario.name+' rolls back the uncommitted primary envelope');
  assert.equal(interrupted.vaultRecords.has('anwar_vault_backup_v1'),false,scenario.name+' leaves no unverified backup envelope');
  assert.equal(interrupted.data.has('anwar_vault_mode_v1'),false,scenario.name+' never marks encryption as committed');
  assert.match(interrupted.elements.vaultError.textContent,/النسخة الاحتياطية المشفرة والتحقق منها/,scenario.name+' explains that verified backup creation failed');
}

// A legacy-preference migration must not replace the old primary or erase
// plaintext recovery keys unless the encrypted backup is verified first.
const migration=makeHarness();
await migration.run({preventDefault(){}});
const oldPrimary=migration.vaultRecords.get('anwar_vault_v1');
const oldBackup=migration.vaultRecords.get('anwar_vault_backup_v1');
migration.data.set('anwar_prayer_settings_v1',JSON.stringify({city:'Meknes',enabled:true}));
migration.setBackupWriteBlocked(true);
const nextState=JSON.parse(JSON.stringify(migration.sandbox.S));
nextState.preferences.prayer={...nextState.preferences.prayer,city:'Meknes',enabled:true};
await assert.rejects(
  ()=>migration.persist(JSON.stringify(nextState),{requireVerifiedBackup:true}),
  /simulated backup write failure/,
  'failed backup write aborts legacy settings migration'
);
assert.equal(migration.vaultRecords.get('anwar_vault_v1'),oldPrimary,'failed migration keeps the previous encrypted primary');
assert.equal(migration.vaultRecords.get('anwar_vault_backup_v1'),oldBackup,'failed migration keeps the previous encrypted backup');
assert.equal(migration.data.has('anwar_prayer_settings_v1'),true,'failed migration retains the legacy plaintext setting for recovery');

console.log('All initial vault migration and rollback tests passed.');

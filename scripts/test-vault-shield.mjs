import fs from 'node:fs';
import assert from 'node:assert/strict';

const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('index.html',root),'utf8');
const core=fs.readFileSync(new URL('app-core.js',root),'utf8');

assert.match(html,/<button id="vaultShieldActivate"[^>]*aria-label="تفعيل التشفير الشامل"/,
  'the vault emblem is now an accessible, interactive shield button');
assert.match(html,/<svg viewBox="0 0 24 24"[^>]*>[\s\S]*?M12 2\.5[\s\S]*?\/svg>/,
  'the emblem contains a real shield/check SVG, not a decorative square glyph');
assert.match(html,/#vaultGate \.vault-mark:focus-visible/,
  'the shield can be reached and identified with keyboard focus');
assert.match(core,/shieldButton\.setAttribute\('aria-label',mode==='unlock'/,
  'the shield describes unlock or encryption according to the gate state');

const actionStart=core.indexOf("else if(id==='vaultShieldActivate'){");
const actionEnd=core.indexOf("else if(id==='vaultLockBtn')",actionStart);
assert.ok(actionStart>=0&&actionEnd>actionStart,'the click handler for the shield exists');
const action=core.slice(actionStart,actionEnd);
assert.match(action,/const trustedDeviceUnlock=!!\(deviceApi&&deviceApi\.isTrustedOrigin\(\)&&deviceApi\.supported\(\)\)/,
  'the shield recognizes supported device authentication on the exact trusted TWA origin');
assert.match(action,/deviceApi\.nativeBridgeAvailable\(\)\|\|trustedDeviceUnlock[\s\S]*?unlockVaultWithDevice\(\)/,
  'the shield routes supported TWA and packaged Android sessions into device unlock or safe re-binding');
assert.match(action,/form\.requestSubmit\(\)/,
  'the shield submits the existing validated vault form');
assert.match(action,/submitVaultForm\(null\)/,
  'older WebViews retain a guarded form-handler fallback');

assert.match(core,/AnwarVaultCrypto\.createVault\(password,plaintext\)/,
  'encryption remains delegated to the established vault cryptography engine');
assert.match(core,/const plaintext=JSON\.stringify\(S\)/,
  'the encryption flow serializes the complete notebook state before encryption');
assert.match(core,/clearLegacyPlaintext\(\)/,
  'legacy plaintext cleanup remains in the existing post-verification flow');

assert.match(html,/<button id="vaultLockBtn"[^>]*data-locked="false"/,'the toolbar shield exposes its locked state');
assert.doesNotMatch(html,/\.app\.ed \.tb #vaultLockBtn\{display:none!important\}/,
  'the shield remains available while editing a poem');
assert.match(core,/function syncVaultLockButton\(\)[\s\S]*?data-locked/,
  'the existing toolbar shield reflects whether the vault is locked');
assert.match(core,/vaultHasEncryptedData=true;[\s\S]{0,280}vaultGate'\)\.hidden=true/,
  'encrypted startup keeps the public app shell visible and does not force the unlock gate');
assert.match(core,/vaultKey=null;[\s\S]{0,100}vaultTemplate=null;[\s\S]{0,300}S=emptyStorageState\(\)/,
  'locking clears the in-memory key and replaces private state with an empty model');
assert.match(core,/visibilityState==='hidden'[\s\S]{0,250}lockVault\('background'\)/,
  'encrypted private content locks when the page moves to the background');
assert.match(core,/addEventListener\('pagehide',[\s\S]{0,180}lockVault\('background'\)/,
  'encrypted private content also locks on page exit');
assert.match(core,/if\(!vaultUnlocked\)[\s\S]{0,220}showVaultGate\('unlock'/,
  'creating a new note while locked first requires authentication');

assert.match(core,/if\(disableEncryption\)disableEncryption\.hidden=true/,'the UI permanently hides the option to disable encryption');
assert.match(core,/function beginVaultDisableEncryption\(\)[\s\S]{0,180}التشفير الشامل إلزامي/,'the legacy disable action is a harmless no-op');
assert.match(core,/function persistPlainSnapshot\(\)[\s\S]{0,150}الحفظ دون تشفير معطّل/,'the plaintext persistence function cannot write unencrypted records');
assert.match(core,/if\(!vaultKey\|\|!vaultTemplate\)[\s\S]{0,150}الحفظ متوقف حتى اكتمال التشفير الشامل/,'save refuses to write if the encryption key or envelope is absent');
const bootStart=core.indexOf('async function bootVault(){');
const bootEnd=core.indexOf('async function submitVaultForm(',bootStart);
assert.ok(bootStart>=0&&bootEnd>bootStart,'vault startup function exists');
const bootSource=core.slice(bootStart,bootEnd);
assert.match(bootSource,/showVaultGate\('setup','التشفير الشامل مطلوب/,'first launch requires encryption before opening private data');
assert.match(core,/if\(vaultGateMode==='setup'\)return;[\s\S]{0,120}vaultGate'\)\.hidden=true/,'the setup gate cannot be dismissed to bypass mandatory encryption');
assert.match(core,/if\(!removedLegacy\|\|!removedPreferences\)[\s\S]{0,300}لم نفتح المحتوى/,'legacy plaintext cleanup failure keeps private content locked');


const rescueStart=core.indexOf('async function restoreStorageBackup(){');
const rescueEnd=core.indexOf('function exportStorageRecovery(){',rescueStart);
assert.ok(rescueStart>=0&&rescueEnd>rescueStart,'legacy recovery source exists');
const rescue=core.slice(rescueStart,rescueEnd);
assert.match(rescue,/تمت استعادة النسخة إلى الذاكرة دون عرض محتواها/,'legacy backup recovery stages data in memory');
assert.doesNotMatch(rescue,/openNote\(|renderList\(/,'legacy recovery does not render private notes before encryption');
assert.match(rescue,/\$\('cards'\)\)\$\('cards'\)\.innerHTML=''/,'legacy recovery clears any stale private note cards before setup');
assert.doesNotMatch(rescue,/localStorage\.setItem\('anwar_v1'/,'legacy recovery does not create new plaintext notebook files');
const freshStart=core.slice(core.indexOf('async function startFreshNotebook(){'),rescueEnd);
assert.doesNotMatch(freshStart,/localStorage\.setItem\('anwar_v1'/,'fresh notebook setup does not store plaintext starter data');


assert.match(html,/<button id="vaultDeviceUnlock"[^>]*hidden>/,
  'the existing device-authentication action remains available for the unlock state');
const languageModule=fs.readFileSync(new URL('anwar-i18n.js',root),'utf8');
assert.match(languageModule,/gateCard\.insertBefore\(button,deviceUnlock\|\|doc\.getElementById\('vaultForm'\)/,
  'the language selector is mounted inside the entry gate before device/password authentication');
assert.doesNotMatch(languageModule,/insertBefore\(button,theme\.nextSibling\)/,
  'the language selector is no longer duplicated beside the main toolbar theme control');
assert.match(fs.readFileSync(new URL('anwar-i18n.css',root),'utf8'),/#vaultGate \.language-toolbar-button/,
  'the language icon has compact entry-gate styling');
assert.match(core,/nativeDeviceBridge\?'فتح بنمط الهاتف أو رمزه'/,
  'the packaged Android device-authentication action clearly identifies pattern/PIN unlock');
assert.match(core,/deviceApi\.nativeBridgeAvailable\(\)\|\|trustedDeviceUnlock/,
  'pattern/device authentication remains routed through the existing trusted Android/TWA bridge');

console.log('Vault shield control tests passed.');

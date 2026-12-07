import assert from 'node:assert/strict';
import fs from 'node:fs';

const root=new URL('../',import.meta.url);
const core=fs.readFileSync(new URL('app-core.js',root),'utf8');
const html=fs.readFileSync(new URL('index.html',root),'utf8');
const worker=fs.readFileSync(new URL('service-worker.js',root),'utf8');

function section(source,startMarker,endMarker){
 const start=source.indexOf(startMarker);
 const end=source.indexOf(endMarker,start);
 assert.ok(start>=0&&end>start,'source section exists: '+startMarker);
 return source.slice(start,end);
}

const gate=section(core,'function showVaultGate(mode,message){','async function continueVaultAfterRecovery(){');
assert.match(gate,/const deviceEntryAvailable=mode==='unlock'&&\(nativeDeviceBridge\|\|trustedDeviceOrigin\)/,
 'the canonical web origin keeps its device-unlock entry visible even when the browser lacks WebAuthn PRF');
assert.match(gate,/قفل الهاتف غير مدعوم/,
 'the entry explains when the trusted origin is open in a browser without the required device-authenticator support');
assert.match(gate,/deviceUnlock\.hidden=!deviceEntryAvailable/,
 'a missing device wrapper does not hide the setup action on a supported trusted origin');
assert.match(gate,/deviceUnlock\.textContent=nativeDeviceBridge\?'فتح بنمط الهاتف أو رمزه':deviceConfigured&&webDeviceSupported\?'فتح بقفل الهاتف':webDeviceSupported\?'إعداد قفل الهاتف':'قفل الهاتف غير مدعوم'/,
 'the gate distinguishes native unlock, configured web unlock, setup, and unsupported browser states');
assert.match(gate,/passwordFields\.hidden=deviceConfigured&&deviceEntryAvailable/,
 'the master-password fallback stays visible when no valid device wrapper is found');
assert.match(gate,/fallbackToggle\.hidden=!\(deviceConfigured&&deviceEntryAvailable\)/,
 'the password fallback toggle only appears when device unlock is actually configured');

const unlock=section(core,'async function unlockVaultWithDevice(){','function openVaultDeviceSetupDialog(){');
assert.match(unlock,/nativeBridgeAvailable\(\)[\s\S]*?nativeUnlockPassword\(\)[\s\S]*?error\.code==='needs_setup'[\s\S]*?openVaultDeviceSetupDialog\(\)/,
 'the device button opens safe re-enrollment when the local wrapper is missing');
assert.match(unlock,/deviceApi\.unlockPassword\(\)/,
 'a configured wrapper still uses the existing WebAuthn PRF unlock');
assert.match(unlock,/if\(!deviceApi\.isConfigured\(\)\)[\s\S]*?deviceApi\.isTrustedOrigin\(\)[\s\S]*?deviceApi\.supported\(\)[\s\S]*?openVaultDeviceSetupDialog\(\)[\s\S]*?WebAuthn PRF/,
 'the canonical web origin offers safe re-binding when supported and a clear fallback when WebAuthn PRF is unavailable');

const setup=section(core,'function openVaultDeviceSetupDialog(){','async function submitVaultDeviceSetup(event){');
assert.match(setup,/\$\('vaultDeviceSetupForm'\)\.hidden=!supported/,
 'the setup form remains available for re-binding an existing configured device');
assert.match(setup,/nativeMode\?'ربط قفل الهاتف':configured\?'إعادة ربط قفل الهاتف':'تفعيل قفل الهاتف'/,
 'the dialog distinguishes initial setup from re-binding');
assert.match(setup,/لن تتغير الخزنة أو الملاحظات/,
 'the user is told the vault and notes remain unchanged');
assert.match(setup,/سيُستبدل سجل فتح الهاتف فقط بعد نجاح التحقق/,
 'the old device wrapper is replaced only after successful verification');

const submit=section(core,'async function submitVaultDeviceSetup(event){','function disableVaultDeviceUnlock(){');
assert.ok(submit.indexOf('AnwarVaultCrypto.decryptEnvelope(password,vaultTemplate)')>=0,
 'an already-open vault still verifies the master password before re-binding');
assert.ok(submit.indexOf('AnwarVaultCrypto.decryptEnvelope(password,JSON.parse(raw))')>=0,
 'a locked vault verifies the password against the existing encrypted primary or backup');
assert.ok(submit.indexOf('await AnwarDeviceUnlock.nativeProtectPassword(password)')>=0 && submit.indexOf('await AnwarDeviceUnlock.protectPassword(password)')>=0,
 'Android uses the native Keystore wrapper while trusted browsers retain the existing PRF wrapper');
assert.ok(submit.indexOf('AnwarDeviceUnlock.nativeProtectPassword(password)')>
 Math.max(submit.indexOf('AnwarVaultCrypto.decryptEnvelope(password,vaultTemplate)'),
          submit.indexOf('AnwarVaultCrypto.decryptEnvelope(password,JSON.parse(raw))')),
 'a new device wrapper is created only after the current password has decrypted the vault');
assert.doesNotMatch(submit,/AnwarVaultStorage\.remove\(|localStorage\.removeItem\(/,
 'device re-binding never deletes the encrypted vault or backup');

assert.match(html,/id="vaultDeviceUnlock"[^>]*hidden/,
 'the original device-unlock control remains in the vault gate');
const appCorePreload=html.match(/<link rel="preload" href="([^"]*app-core[.]js[?]v=[^"]+)" as="script">/);
const appCoreScript=html.match(/<script src="([^"]*app-core[.]js[?]v=[^"]+)" defer><\/script>/);
assert.ok(appCorePreload&&appCoreScript&&appCorePreload[1]===appCoreScript[1],'the PWA shell preloads and executes the same cache-busted application bundle');
// Keep this in sync with the separately versioned WebAuthn helper loaded by index.html.
assert.match(html,/vault-device-unlock\.js\?v=20261207-1/,
 'the PRF credential format remains unchanged while the helper cache key is refreshed');
assert.match(worker,/anwar-shell-\d{4}-\d{2}-\d{2}-v\d+/, 
 'the service-worker shell cache uses a versioned release identifier');
assert.match(worker,/'\.\/app-core\.js\?v=20261207-53'/,
 'the offline shell still precaches the main application bundle');

console.log('PWA device-unlock recovery and safe re-bind tests passed.');

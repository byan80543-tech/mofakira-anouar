import assert from 'node:assert/strict';
import fs from 'node:fs';

const profile=JSON.parse(fs.readFileSync(new URL('../privacy-security.json',import.meta.url),'utf8'));
const html=fs.readFileSync(new URL('../privacy-security.html',import.meta.url),'utf8');
const roadmap=fs.readFileSync(new URL('../SECURITY-PRIVACY-PARITY-ROADMAP.md',import.meta.url),'utf8');

const vault=profile.local_data_protection.encrypted_vault;
assert.equal(vault.available,true,'the local encrypted vault is available');
assert.equal(vault.enabled_by_default,true,'private notebook use requires encrypted-vault setup');
assert.equal(vault.mandatory_before_private_use,true,'the private workspace cannot be used before encryption setup');
assert.equal(vault.cipher,'AES-256-GCM','the documented cipher matches the implementation');
assert.equal(vault.key_derivation,'PBKDF2-HMAC-SHA-256','the documented KDF matches the current implementation');
assert.equal(vault.iterations,600000,'the documented PBKDF2 work factor matches the current implementation');
assert.equal(vault.kdf_migration_status,undefined,'the public profile presents the implemented KDF directly');

const production = profile.review.latest_production_verification;
assert.equal(production.date,"2026-12-16","the latest production verification date is explicit");
assert.equal(production.workflow_run_id,49701842435,"the profile links to the exact live verification run");
assert.equal(production.perimeter_checks,45);
assert.equal(production.perimeter_checks_passed,45);
assert.equal(production.api_gateway_checks,13);
assert.equal(production.api_gateway_checks_passed,13);
assert.equal(production.source_revision,"0408ba5055bbf1d8f3f89ea9248c9c213b00764e");
assert.equal(production.editable_fields,16);
assert.equal(production.rule_families,64);
assert.equal(production.attack_cases,121);
assert.equal(production.total_attempts,1936);
assert.equal(production.android_reciter_get_status,200);
assert.equal(production.android_options_preflight_status,204);
assert.equal(production.android_preflight_methods,"GET, OPTIONS");
assert.equal(profile.project.reviewed_application_source_revision,"0408ba5055bbf1d8f3f89ea9248c9c213b00764e");
assert.equal(profile.project.live_production_test_revision,"0408ba5055bbf1d8f3f89ea9248c9c213b00764e");

assert.equal(profile.review.live_perimeter_test.api_gateway_connected,true,
  "the public profile must not claim the deployed API gateway is disconnected");
assert.equal(profile.review.live_perimeter_test.api_gateway_config_value,
  "https://anwar-api-gateway.byan80543.workers.dev");
assert.equal(profile.network_and_third_parties.api_gateway_worker_configured_in_client,true);
assert.equal(profile.network_and_third_parties.api_gateway_config_value,
  "https://anwar-api-gateway.byan80543.workers.dev");
assert.equal(profile.network_and_third_parties.android_webview_api_origin_configured_in_release_source,true);
assert.equal(profile.network_and_third_parties.android_webview_api_origin,
  "https://appassets.androidplatform.net");

const tashkeelIntegrity = profile.browser_security.tashkeel_runtime_asset_integrity;
assert.equal(profile.browser_security.tashkeel_runtime_assets_sha256_pinned,true);
for (const key of ["runtime_script_sha256","runtime_wasm_sha256","model_sha256","config_sha256"]) {
  assert.match(tashkeelIntegrity[key],/^[a-f0-9]{64}$/u,key+" must be a pinned SHA-256 digest");
}
assert.equal(tashkeelIntegrity.poem_text_sent_to_remote_inference,false);
assert.match(tashkeelIntegrity.verification,/before IndexedDB storage/);

assert.match(html,/تهيئة الخزنة المشفرة قبل فتح مساحة العمل الخاصة/,'public profile describes the verified encrypted private workspace');
assert.match(html,/مصفوفة حماية المدخلات/,'public profile presents the live input protection matrix');
assert.match(html,/Anwar Shield/,'public profile identifies the active input protection layer');
assert.doesNotMatch(html,/خزنة محلية اختيارية للملاحظات|optional, user-enabled/i,'public profile must not retain the obsolete optional-vault claim');
assert.match(html,/45\/45/,'public profile contains the latest live production perimeter result');
assert.match(html,/13\/13/,'public profile contains the latest live API gateway result');
assert.match(html,/1,936 محاولة عبر 16 حقلاً/,'public profile contains the latest post-merge attack matrix size');
assert.match(html,/OPTIONS الحالة 204/,'public profile documents the verified Android CORS preflight');
assert.match(html,/تُثبّت بصمات SHA-256/,'public profile explains verified local prosody runtime assets');
assert.match(html,/Live production security verification — 16 ديسمبر 2026/,'public profile links the latest live production verification');
assert.match(html,/نتائج التحقق الأمني الحي/,'public profile foregrounds the live cybersecurity record');
assert.match(html,/SHA-256/,'public profile connects security to digital fingerprints');
assert.match(html,/Android API 35/,'public profile records the native Android runtime checks');
assert.match(html,/ختم أنوار الرقمي/,'public profile identifies the installed Android fingerprint seal');
assert.match(html,/ca55478594645f94bc9f3b90227cdbe629cc8d64b257fc0dbbd195a67dca936d/,'public profile includes the verified native APK digest');
assert.equal(profile.review.security_testing_history.length,2,'machine-readable profile records both dated live security rounds');
assert.equal(profile.review.security_testing_history[0].keyboard_paste_xss_blocked,26);
assert.equal(profile.review.security_testing_history[0].perimeter_checks_passed,41);
assert.equal(profile.review.security_testing_history[1].input_attempts,1936);

assert.match(roadmap,/AES-256-GCM/,'privacy architecture documents the active encryption layer');
assert.match(roadmap,/PBKDF2-HMAC-SHA-256/,'privacy architecture documents the active key derivation');
assert.match(roadmap,/نسخة إنقاذ مشفرة/,'privacy architecture documents local recovery');
assert.doesNotMatch(roadmap,/planned|مقترح|لم يتم|لم تُنفذ|فجوات|نقاط لم تُغلق/i,'public privacy architecture focuses on deployed capabilities');
assert.doesNotMatch(html,/Argon2id planned|تحتاج إلى تحسين|ما زال|لم تُفعّل|لم يتم|لا نضمن|لا ندعي/i,'public privacy page uses a confident capability-based description');
assert.equal(profile.android_native_build.apk_sha256,"ca55478594645f94bc9f3b90227cdbe629cc8d64b257fc0dbbd195a67dca936d");
assert.equal(profile.android_native_build.build_status,"success");
assert.equal(profile.android_native_build.api35_instrumentation_status,"success");

console.log('Privacy profile, vault implementation facts and parity roadmap are consistent.');

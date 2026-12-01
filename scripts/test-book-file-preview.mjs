import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../app-core.js',import.meta.url),'utf8');
const start=source.indexOf('async function safeBookPreviewMime(file,extension){');
const end=source.indexOf('\nasync function handleBookFile(file){',start);
assert.ok(start>=0&&end>start,'safe preview validator is present');
const helper=source.slice(start,end);
const sandbox={Uint8Array,String};
vm.runInNewContext(helper+'\nthis.validate=safeBookPreviewMime;',sandbox,{timeout:3000});

function fileWithHeader(values){
 const bytes=Uint8Array.from(values);
 return {slice(start,end){return {arrayBuffer:async()=>bytes.slice(start,end).buffer}}};
}

assert.equal(await sandbox.validate(fileWithHeader([0x25,0x50,0x44,0x46,0x2d,0x31]),'pdf'),'application/pdf','PDF preview requires a PDF signature');
assert.equal(await sandbox.validate(fileWithHeader([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),'png'),'image/png','PNG preview requires the complete PNG signature');
assert.equal(await sandbox.validate(fileWithHeader([0xff,0xd8,0xff,0xe0]),'jpg'),'image/jpeg','JPEG preview requires a JPEG signature');
assert.equal(await sandbox.validate(fileWithHeader([0x52,0x49,0x46,0x46,0,0,0,0,0x57,0x45,0x42,0x50]),'webp'),'image/webp','WebP preview requires RIFF and WEBP signatures');
assert.equal(await sandbox.validate(fileWithHeader([0x47,0x49,0x46,0x38,0x39,0x61]),'gif'),'image/gif','GIF preview requires a GIF signature');
assert.equal(await sandbox.validate(fileWithHeader([0x3c,0x68,0x74,0x6d,0x6c]),'pdf'),'','HTML content renamed as PDF is never opened as a preview');
assert.equal(await sandbox.validate(fileWithHeader([0x3c,0x73,0x63,0x72,0x69,0x70,0x74]),'png'),'','HTML content renamed as an image is never opened as a preview');
assert.equal(await sandbox.validate(fileWithHeader([0x25,0x50,0x44,0x46,0x2d]),'html'),'','unsupported preview extensions are rejected');

console.log('Safe imported-file preview tests passed.');

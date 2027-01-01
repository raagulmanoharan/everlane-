import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildPhoneScans} from '../tools/world/phone-scans.mjs';
import {primePhoneScans,releasePhoneScans,parsePhoneScans,loadPhoneScan} from '../src/render/opening-scans.js';
import {phoneTextures,phoneTextureURL} from '../src/render/phone-levels.js';
globalThis.__PHONE_SCANS__=['regular','compact'];
for(const compact of [false,true]){
 const {source}=buildPhoneScans('public',compact);
 const bytes=Uint8Array.from(source).buffer;
 const scans=parsePhoneScans(bytes);
 assert.equal(scans.size,phoneTextures.length);
 for(const image of phoneTextures){
  const url=phoneTextureURL(image,compact,true);
  assert.deepEqual(Buffer.from(await scans.get(url).arrayBuffer()),readFileSync('public'+url));
 }
 assert.throws(()=>parsePhoneScans(bytes.slice(0,-1)));
 assert.throws(()=>parsePhoneScans(new Uint8Array(source.length+1).buffer));
 const url=phoneTextureURL(phoneTextures[0],compact,true);
 const fetchPack=async name=>{
  assert.equal(name,compact?'compact':'regular');return new Response(bytes);
 };
 primePhoneScans(compact,fetchPack);
 let blobURL;
 const src=await loadPhoneScan({async loadAsync(uri){
  blobURL=uri;return Buffer.from(await (await fetch(uri)).arrayBuffer());
 }},url);
 assert.match(blobURL,/^blob:/);
 assert.deepEqual(src,readFileSync('public'+url));
 await assert.rejects(fetch(blobURL));
 const loader={async loadAsync(uri){if(uri.startsWith('blob:'))throw Error('decode failure');return uri;}};
 assert.equal(await loadPhoneScan(loader,url),url);
 assert.equal(await loadPhoneScan(loader,phoneTextureURL(phoneTextures[1],compact,true)),phoneTextureURL(phoneTextures[1],compact,true));
 releasePhoneScans();
 primePhoneScans(compact,async()=>new Response('',{status:404}));
 assert.equal(await loadPhoneScan(loader,url),url);
 releasePhoneScans();
}
console.log('Both phone archives match the source WebPs. Fallback and URL lifetime passed.');

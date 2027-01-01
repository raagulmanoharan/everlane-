import assert from 'node:assert/strict';
import {COUNTY_ASSET_ROOT} from '../src/county-release.js';
import {primeAtlas,takeAtlas} from '../src/atlas-prefetch.js';
globalThis.__PHONE_PAVEMENT__='/paving';
globalThis.__PHONE_MANIFEST__='/county';
const requests=[];
const request=async url=>{requests.push(url);return new Response(url);};
const live=globalThis.fetch;
try{
 globalThis.fetch=request;globalThis.__EARLY_ROADS__=['/a','/b'];
 for(const phone of [true,false]){
  requests.length=0;
  primeAtlas(phone);primeAtlas(phone);
  const urls=phone?['/county','/paving']:[COUNTY_ASSET_ROOT+'/manifest.json.gz'];
  urls.push('/a','/b');
  for(const url of urls)assert.equal(await (await takeAtlas(url)).text(),url);
  assert.deepEqual(requests,urls);
  await takeAtlas(urls[0]);
  assert.equal(requests.length,urls.length+1);
 }
 primeAtlas(false,async()=>{throw Error('offline');});
 await assert.rejects(takeAtlas(COUNTY_ASSET_ROOT+'/manifest.json.gz'),/offline/);
}finally{delete globalThis.__EARLY_ROADS__;globalThis.fetch=live;}
console.log('Each launch consumes its correct atlas just once, and keeps errors observable.');

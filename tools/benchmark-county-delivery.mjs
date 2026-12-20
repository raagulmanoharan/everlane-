// Isolate the changed road and terrain downloads from shaders, app boot,
// manifest parsing and all unrelated network traffic. Run from repo root.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {COUNTY} from '../src/county-config.js';
import {buildCountyDelivery} from './world/county-delivery.mjs';
import {serve} from './narrative/bench-browser.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const {assets,paths}=buildCountyDelivery('public'+COUNTY.assetRoot);
const files=new Map(assets.map(a=>[a.fileName,{bytes:a.source}]));
files.set('index.html',{bytes:Buffer.from('<!doctype html><link rel="icon" href="data:,">')});
files.set('codec.js',{bytes:readFileSync('src/county-float-codec.js')});
let requests=[];
const server=serve(files,r=>requests.push(r));
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
   args:['--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.evaluate(async()=>{window.decode=(await import('/codec.js')).decodeCountyFloatsAsync;});
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Network.enable');
 await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
 const rate=5_000_000,latency=30;
 await cdp.send('Network.emulateNetworkConditions',{offline:false,latency,downloadThroughput:rate,uploadThroughput:rate});
 const samples=[];
 for(const packed of [false,true,true,false,false,true]){
  const urls=packed?Object.values(paths):Object.keys(paths).map(name=>COUNTY.assetRoot+'/'+name);
  requests=[];
  const frame=await page.evaluate(async urls=>{
   const start=performance.now();
   const sizes=await Promise.all(urls.map(async url=>{
    const response=await fetch(url);
    if(!response.ok)throw new Error('Fetch failed '+url);
    let data=await response.arrayBuffer();
    if(url.endsWith('.gz')){
     const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
     data=await new Response(stream).arrayBuffer();
    }
    return (await window.decode(data,{packed:url.endsWith('.df32.gz')})).byteLength;
   }));
   return {ms:Math.round(performance.now()-start),decoded:sizes.reduce((a,b)=>a+b,0)};
  },urls);
  assert.equal(requests.length,urls.length);
  if(samples.length)assert.equal(frame.decoded,samples[0].decoded);
  samples.push({packed,...frame,bytes:requests.reduce((n,r)=>n+r.bodyBytes,0)});
 }
 const median=p=>samples.filter(x=>x.packed===p).map(x=>x.ms).sort((a,b)=>a-b)[1];
 console.log(JSON.stringify({browser:browser.version(),scope:'Changed buffers only. HTTP fetch plus gzip and float decode. Cache disabled. No game boot or GPU.',
   files:assets.length,bytesPerSecond:rate,latencyMs:latency,samples,medianMs:{original:median(false),packed:median(true)}},null,2));
}finally{await browser?.close();server.close();}

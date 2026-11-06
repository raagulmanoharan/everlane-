import path from 'node:path';
import {createServer} from 'vite';
import {candidatePaths} from './world/candidate-paths.mjs';
import {readAtlas} from './world/read-atlas.mjs';
import {civicWorld} from '../src/civic-spaces.js';
import {surveyEntrance} from '../src/survey-wayfinding.js';

// Local review only. Optional start links place the car once on a receiving
// road. No QA camera, controls, renderer or production-atlas changes.
const p=candidatePaths(),atlas=readAtlas(p.atlas);
const civic=atlas.manifest.civicSpaces?.find(c=>c.id==='mere-council-court');
const north=atlas.sites.find(s=>s.id==='north_observatory');
if(!civic||north?.pilotRevision!=='north-reception-v1')throw Error('Prepare the pilot candidate first');
const starts={};
for(const [key,x,heading] of [['mere-a',65,Math.PI/2+civic.angle],['mere-b',-72,-Math.PI/2+civic.angle]])starts[key]={...civicWorld(civic,x,1.8),heading};
for(const [key,direction] of [['north-a',1],['north-b',-1]]){
 const z=surveyEntrance(north).routeZ+140*direction;
 starts[key]={x:atlas.trunkAt(z).x-1.8*direction,z,heading:Math.atan((atlas.trunkAt(z+1).x-atlas.trunkAt(z-1).x)/2)+(direction<0?Math.PI:0)};
}
if(process.argv.includes('--print-starts')){console.log(JSON.stringify(starts,null,2));process.exit(0);}
const replaceOnce=(code,from,to)=>{if(code.split(from).length!==2)throw Error('Pilot review start anchor changed: '+from);return code.replace(from,to);};
const server=await createServer({server:{host:'127.0.0.1',port:5255,strictPort:true},plugins:[{
 name:'isolated-pilot-review',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/src/county-release.js'))return 'export const COUNTY_ASSET_ROOT = '+JSON.stringify('/@fs/'+path.resolve(p.atlas))+';';
  if(!id.endsWith('/src/main.js'))return;
  code=replaceOnce(code,'  const startZ=destination?',`  const reviewStart=${JSON.stringify(starts)}[params.get('review')];\n  const startZ=reviewStart?reviewStart.z:destination?`);
  code=replaceOnce(code,'position=new THREE.Vector3(world.roadCenter(startZ)-1.8,0,startZ)','position=new THREE.Vector3(reviewStart?reviewStart.x:world.roadCenter(startZ)-1.8,0,startZ)');
  return replaceOnce(code,'const initialYaw=Math.atan(','const initialYaw=reviewStart?reviewStart.heading:Math.atan(');
 }
}]});
await server.listen();server.printUrls();
console.log('Local candidate preview; active atlas unchanged. Ctrl+C to stop.');
for(const key of Object.keys(starts))console.log(`Receiving-road start: http://127.0.0.1:5255/?review=${key}`);

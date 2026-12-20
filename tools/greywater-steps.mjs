// BENCH_THREAD=1 node tools/greywater-steps.mjs OUTPUT.json [PROJECT_ROOT]
// Uses the existing vehicle observer with a three-link coastal route. Share
// the release atlas and vehicle files between builds when comparing code.
import {registerHooks} from 'node:module';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const output=process.argv[2];
process.argv[3]=resolve(process.argv[3]||'.');
const url=path=>pathToFileURL(resolve(process.argv[3],path)).href;
const driver=url('tools/world/drive-vehicle.mjs');
const observer=new URL('./narrative/bench-route-observer.mjs',import.meta.url).href;
registerHooks({resolve(specifier,context,next){
 if(context.parentURL===driver&&specifier.endsWith('/physics.js'))return {url:observer,shortCircuit:true};
 return next(specifier,context);
}});
const {createCountyDriver,routes}=await import(observer);
const {World}=await import(url('src/world.js'));
const {createCountyRoute}=await import(url('src/county-route.js'));
const {readAtlas}=await import(url('tools/world/read-atlas.mjs'));
const {routePoints}=await import(url('tools/world/drive-path.mjs'));
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),
 {county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64});
const path=['88-2','89-1','89-2'].flatMap(part=>routePoints(county,world,'greywater-coast/part-'+part));
const drive=createCountyDriver(world);
for(const direction of [1,-1]){
 const run=await drive('Greywater '+direction,direction===1?path:[...path].reverse(),14);
 assert(run.completed&&run.recoveries===0&&run.finalContacts===4);
}
writeFileSync(output,JSON.stringify(routes,null,2)+'\n');

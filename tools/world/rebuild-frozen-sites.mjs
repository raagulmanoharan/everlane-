// Offline-only selective rebuilding. No search for a new destination address.
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {candidatePaths} from './candidate-paths.mjs';
import {readAtlas} from './read-atlas.mjs';
import {World} from '../../src/world.js';
import {createCountyRoute} from '../../src/county-route.js';
import {AUTHORED_DISCOVERY_BY_ID} from '../../src/authored-discovery-plans.js';
import {applyPilotSiteLayout} from '../../src/pilot-site-layouts.js';
import {createJourney} from '../../src/authored-journeys.js';
import {indexRoadNetwork} from '../../src/destination-road-network.js';
import {createClueRoadQuery,clearBillboardRoads} from '../../src/clue-road-clearance.js';
const plain=value=>JSON.parse(JSON.stringify(value,(k,v)=>k==='world'||k==='grid'?undefined:v));
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const frozenKeys=['id','x','y','z','angle','c','s','side','routeZ','roadX','roadY','addressShift'];
export function rebuildFrozenSites(workspace,ids){
 const paths=candidatePaths(['--workspace',workspace]);
 if(!ids.length||new Set(ids).size!==ids.length)throw Error('Specify unique selected site IDs');
 const county=readAtlas(paths.atlas),before=plain(county.sites),selected=new Set(ids);
 for(const id of ids)if(!before.some(p=>p.id===id)||!AUTHORED_DISCOVERY_BY_ID[id])throw Error('Unknown frozen destination: '+id);
 const world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64});
 const overrideFile=path.join(paths.inputs,'site-revisions.json'),revisions=fs.existsSync(overrideFile)?JSON.parse(fs.readFileSync(overrideFile)):{};
 const sites=before.map(old=>{
  if(!selected.has(old.id))return old;
  const spec=AUTHORED_DISCOVERY_BY_ID[old.id];let p={...old,...structuredClone(spec)};
  if(revisions[old.id])p=applyPilotSiteLayout(p,revisions[old.id]);
  for(const k of frozenKeys)if(k in old)p[k]=old[k];
  // Retain the receiving road and original entrance offset. Layout extents may
  // change, but their road connection may never silently search for a new site.
  p.entryZ=old.entryZ;p.approachRun=-p.depth/2-p.entryZ;
  p.journey=createJourney(p,world);p.approachLength=p.journey.length;
  p.gradedFoundations=structuredClone(p.foundations||[{x:0,z:0,width:p.width,depth:p.depth}]);
  if(!Number.isFinite(p.journey.maxGrade)||p.journey.maxGrade>.084)throw Error('Unsafe rebuilt grade: '+p.id);
  for(const k of frozenKeys)if(p[k]!==old[k])throw Error('Frozen field changed: '+p.id+'/'+k);
  return plain(p);
 });
 for(const p of sites)indexRoadNetwork(p.journey);
 const clueFile=path.join(paths.inputs,'county-clues.json'),oldClues=JSON.parse(fs.readFileSync(clueFile));
 const roadAt=createClueRoadQuery(world,sites),clues=county.manifest.clues.map(c=>{
  if(!selected.has(c.siteId))return c;
  return clearBillboardRoads([c],{widthFor:q=>q.billboardWidth||sites.find(p=>p.id===q.siteId).billboard.width,roadAt,heightAt:(x,z)=>county.terrainAt(x,z),validPoint:(x,z)=>Number.isFinite(county.terrainAt(x,z))})[0];
 });
 const output=plain(sites);
 for(let i=0;i<before.length;i++)if(!selected.has(before[i].id)&&hash(before[i])!==hash(output[i]))throw Error('Untouched site changed: '+before[i].id);
 const receipt={selected:ids,createdAt:new Date().toISOString(),addressFields:frozenKeys,sites:output.map((p,i)=>({id:p.id,selected:selected.has(p.id),before:hash(before[i]),after:hash(p),journey:hash(p.journey),foundations:hash(p.gradedFoundations),clues:hash(clues.filter(c=>c.siteId===p.id))})),requiresValidation:true,countyRoadBuffersUnchanged:true};
 // These are isolated candidate inputs. Invalidating the seal before writing
 // prevents a partial dependency update from ever being selected.
 fs.rmSync(path.join(paths.root,'validated.json'),{force:true});
 fs.writeFileSync(path.join(paths.atlas,'sites.json'),JSON.stringify(output));
 const byId=new Map(clues.map(c=>[c.id,c]));
 fs.writeFileSync(clueFile,JSON.stringify(oldClues.map(c=>selected.has(c.siteId)?byId.get(c.id)||c:c)));
 // Site roads and foundation grading are serialized in sites.json and consumed
 // directly by the runtime. Keep the unrelated county network byte-identical.
 const manifest={...county.manifest,clues};
 fs.writeFileSync(path.join(paths.atlas,'manifest.json.gz'),gzipSync(JSON.stringify(manifest))); 
 fs.writeFileSync(path.join(paths.root,'site-rebuild.json'),JSON.stringify(receipt,null,2)+'\n');
 return receipt;
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const p=candidatePaths(),i=process.argv.indexOf('--sites');
 if(i<0||!process.argv[i+1])throw Error('Use --sites keeper_pier,north_observatory');
 console.log(JSON.stringify(rebuildFrozenSites(p.root,process.argv[i+1].split(','))));
}

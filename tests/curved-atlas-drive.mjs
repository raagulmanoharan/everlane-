import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {roadSedanConfig} from '../src/vehicle-handling.js';
import {worldRoadPoint} from '../src/destination-road-network.js';

const county=readAtlas(), world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64});
const geometrySha=createHash('sha256').update(new Uint8Array(county.points.buffer)).digest('hex');
assert.equal(geometrySha,'594b64f797103bcb6d1ecc35ca2b49c6aeb15de298738270c1d262a24209bff6','this test must load the exact curved candidate, never the released/default atlas');
assert.equal(geometrySha,county.manifest.sha256,'decoded roads must match the candidate manifest');
const vehicleConfig=roadSedanConfig(JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const drive=createCountyDriver(world,vehicleConfig);
const fixtures=[];
const valley=-58364;
function highway(z,shift=0){return {x:world.roadCenter(z)+shift,y:world.roadHeight(z)+.055,z,width:world.roadHalfWidth(z)*2,id:'trunk'};}
const valleyRoute=Array.from({length:201},(_,i)=>highway(valley+400-i*4));
const site=world.authored().plan('echo_underpass');
const from=site.journey.junctions.find(j=>j.edge==='main'), to=site.journey.junctions.find(j=>j.edge==='exit');
function tie(port,start){const lateral=port.x-world.roadCenter(port.z); return Array.from({length:23},(_,i)=>{
 const d=start?66-3*i:3*i, t=d/66, smooth=t*t*(3-2*t), z=port.z+(start?d:-d);
 return highway(z,lateral*(1-smooth)+Math.sign(lateral)*1.7*smooth);
});}
const crossing=[...tie(from,true),...site.journey.edges.flatMap(edge=>edge.points.map(p=>({...worldRoadPoint(site,p.x,p.z),y:p.y+.055,width:edge.width,id:edge.id}))),...tie(to,false)];
assert(crossing.some(p=>p.y<40&&p.id==='exit'),'route must traverse below deck');
fixtures.push(['Curved-map valley highway, new trunk section',valleyRoute,12],['Return Crossing: highway-to-site-to-lower-road-to-highway',crossing,7]);
const results=[];
const traceFile='artifacts/county/drive-trace.json';
const evidenceFile=process.env.COUNTY_DRIVE_REPORT||'artifacts/county/curved-atlas-jolt-drive.json';
const underpass=site.journey.underpass;
function tryDriveTrace(name) {try{const t=JSON.parse(fs.readFileSync(traceFile,'utf8'));return t.name===name?t:{};}catch{return {};}}
for(const [name,points,speed] of fixtures){
 try {
  const r=await drive(name,points,speed);results.push(r);
  assert(r.completed && r.trace.length>40 && r.trace.at(-1).progress>r.length-30, name+' route must not end early');
  assert(r.maxSpeed>speed*.9&&r.recoveries===0&&r.finalContacts===4&&r.maxFlight<.05,name+' must drive under power with no resets or meaningful loss of contact');
  if(name.startsWith('Return Crossing'))assert(r.trace.some(({p,contacts})=>
    Math.hypot(p.x-underpass.x,p.z-underpass.z)<8&&p.y<underpass.y-3&&contacts===4),
    'must record all four tyres grounded on the lower underpass road, not the upper deck');
  r.geometrySha256=geometrySha;console.log(JSON.stringify({name,completed:r.completed,length:r.length,maxError:r.maxError,maxSpeed:r.maxSpeed,recoveries:r.recoveries,maxFlight:r.maxFlight},null,2));
 }catch(e){
  const r=tryDriveTrace(name);results.push({...r,name,error:String(e)});
  console.error(JSON.stringify({name,error:String(e),traceTail:r.trace?.slice(-3)},null,2));
 }
 fs.writeFileSync(evidenceFile,JSON.stringify(results,null,2));
}
assert.equal(results.length,fixtures.length);
assert(results.every(r=>r.completed&&!r.error&&r.geometrySha256===geometrySha));

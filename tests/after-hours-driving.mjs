// Short driver-operated excursions beyond the marked through lane. The long
// approach, reverse journey and signed parking spurs use arrival-campus.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {createCountyRoute} from '../src/county-route.js';
import {createDriveSession} from '../src/narrative/modes.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createScannedProps} from '../src/scanned-props.js';

const county=readAtlas();
const config=roadSedanConfig(JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const canvas=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>canvas})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const world=Object.assign(Object.create(World.prototype),{
  county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64,
  stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,scene:new THREE.Scene(),
  surfaceUniforms:{surfaceWetness:{value:.8},surfaceSnow:{value:0}}
});
world.authoredRenderer=createAuthoredDiscoveryRenderer(world);
world.scannedProps=createScannedProps(world,{baseURL:'physics-fixture',load:async(id,spec)=>{
  const group=new THREE.Group(),material=new THREE.MeshStandardMaterial();
  for(let i=0;i<3;i++){
    const geometry=new THREE.BoxGeometry(...spec.dimensionsMetres);
    geometry.translate(0,spec.dimensionsMetres[1]/2,0);
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=id+'-lod'+i;
    group.add(mesh);
  }
  return group;
}});
const routes=[
  ['orchard_screen',0,-76,0,70],
  ['blue_hour_lido',16,-53,16,-26],
  ['echo_underpass',0,-50,40,-50],
  ['departure_court',0,-19,0,21],
  ['keeper_pier',-23,-65,-23,-44],
  ['north_observatory',0,-99,0,-41],
  ['winter_conservatory',0,-72,0,-29],
  ['relay_garden',0,-72,0,-46],
  ['reservoir_steps',60,-61,60,-8]
];
async function excursion([id,x,z,x1,z1]){
  const site=world.authored().plan(id);
  // The widened surface can mask a broken graph link. Validate the actual
  // lane intersection and a round trip through the normal browser save path.
  const yard=site.journey.edges.find(e=>e.id==='yard');
  if(yard){
    const shared=site.journey.edges.filter(e=>e!==yard).flatMap(e=>e.connections.map(q=>q.node));
    assert(yard.connections.some(q=>q.s<.2&&shared.includes(q.node)),id+' disconnected service drive');
    const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
    const drive=()=>createDriveSession(new URLSearchParams(),store);
    const j=drive(),q=yard.points[Math.floor(.7*yard.points.length)];
    j.begin();
    j.checkpoint(county,{...sitePoint(site,q.x,q.z),y:site.y+.67},site.angle+Math.PI,0,true,world);
    const saved=drive().resume(county,world);
    assert.equal(saved?.roadId,id+':yard');
    assert(Math.abs(saved.y-site.y)<.08);
  }
  await world.scannedProps.prepare(site);
  const start=sitePoint(site,x,z),end=sitePoint(site,x1,z1);
  const car=await createPhysics(world,start.x,start.z,config,{deferRecovery:true});
  const yaw=Math.atan2(start.x-end.x,start.z-end.z);
  const length=Math.hypot(end.x-start.x,end.z-start.z);
  let remaining=length,impacts=0,scrapes=0,elapsed=0,stopped=0;
  try{
    car.body.setTranslation({...start,y:site.y+1.19},true);
    car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    for(let i=0;i<100;i++)car.step(1/60,new Set(['handbrake']));
    for(let i=0;i<60*(10+length/2);i++){
      const pos=car.body.translation(),speed=Math.abs(car.speed());
      remaining=Math.hypot(pos.x-end.x,pos.z-end.z);
      const target=Math.min(4.2,Math.sqrt(Math.max(0,remaining-.7)*3));
      const q=car.body.rotation();
      const actual=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y));
      const desired=Math.atan2(pos.x-end.x,pos.z-end.z);
      const stop=remaining<1;
      car.step(1/60,{gas:stop?0:Math.max(0,Math.min(1,(target-speed)*.65+.13)),
        brake:stop?1:Math.min(1,Math.max(0,(speed-target)*.64)),reverse:0,handbrake:0,
        steering:stop?0:THREE.MathUtils.clamp(-Math.sin(desired-actual)*1.2,-1,1)});
      const contacts=car.audioState();
      impacts+=contacts.impacts.length;
      if(contacts.scrape.speed>.01)scrapes++;
      assert(!car.recovery.pending&&!car.recovery.count,JSON.stringify({id,i,reason:car.recovery.reason,pos:localPoint(site,pos.x,pos.z)}));
      elapsed++;
      if(stop&&speed<.1&&++stopped>60)break;
    }
    const pos=car.body.translation();
    console.log(JSON.stringify({id,length,remaining,elapsed,impacts,scrapes,
      pos:localPoint(site,pos.x,pos.z),stopped,recoveries:car.recovery.count}));
    assert(remaining<1&&stopped>=60&&!impacts&&!scrapes,id);
  }finally{car.dispose();}
}
try{
  for(const route of routes){
    try{await excursion(route);}catch(e){console.error(e);process.exitCode=1;}
  }
}finally{world.scannedProps.dispose();world.authoredRenderer.dispose();texture.dispose();}

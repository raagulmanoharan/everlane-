import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,MeshStandardMaterial,Scene} from 'three';
import {World} from '../src/world.js';
import {createHeadlandModels} from '../src/headland-models.js';
import {materialNodes,nodeTextures} from './helpers/node-graph.mjs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {withinShoulder} from '../src/road-corridor.js';
import {sitePoint} from '../src/authored-sites.js';
import {createPlaces} from '../src/narrative/places.js';
import {roadStation,HOUSE_INDEX,RESERVOIR_ROAD} from '../src/narrative/turnouts.js';
import {createVariants} from '../src/narrative/variants.js';
import {roadView} from '../src/narrative/recollections.js';
import {onRoad} from './v3-approach-path.mjs';

const county=readAtlas(),scene=new Scene();
const sign=new MeshStandardMaterial({opacity:.81}),roof=new MeshStandardMaterial();
const world=Object.assign(Object.create(World.prototype),{
  mobile:true,county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64,
  buildingKit:{townSigns:[sign],roof}
});
const flags={narrative:true,passenger:true,variants:true,ending:true};
const places=createPlaces({world,flags}),authored=world.authored();
const effects=[],sound={setSignal(v){this.clarity=v;},foley(id){effects.push(id);}};
const opts={world,scene,places,flags,sound};
const site=places.site('greywater'),road={...site.stop,direction:1,road:site.road,weather:'Rain'};
const state={elapsed:3400,reversed:false,phase:'awareness',decline:0,evidence:{leftCinema:true},
  memories:{roads:[road]},variants:{turnout:null,house:false,bakery:false,pool:false,projection:false,amber:false}};
const v=state.variants;
const variants=createVariants(opts),frame={active:true,dt:.25,speed:0,wetness:.85,daylight:.6};
function set(position,heading=position.yaw){
  Object.assign(frame,{position:{...position,y:world.groundHeightAt(position.x,position.z)},heading});
}
function tick(n=1){
  for(let j=0;j<n;j++){
    state.elapsed+=frame.dt;
    frame.places=places.update(frame);
    variants.update(frame,state);
  }
  return variants.state;
}
function visit(id,x,z,tx,tz){
  const plan=authored.plan(id),p=sitePoint(plan,x,z),target=sitePoint(plan,tx,tz);
  assert.ok(world.driveSurfaceAt(p.x,p.z),id+' pose');
  set(p,Math.atan2(p.x-target.x,p.z-target.z));
}
function vacant(p,width,depth){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  for(let i=-width*.5;i<=width*.5;i+=.5)for(let j=-depth*.5;j<=depth*.5;j+=.5){
    const x=p.x+c*i+s*j,z=p.z-s*i+c*j,y=world.groundHeightAt(x,z);
    assert.ok(!world.waterAt(x,z),'no water under frontage');
    assert.ok(!withinShoulder(world,{x,y,z}),'outside playable shoulder');
    assert.ok(!world.driveSurfaceAt(x,z),'outside road');
  }
}
set(site.stop);
assert.equal(tick().light,false);
v.turnout=site.id;
assert.equal(tick().light,false,'pickup itself is not a return');
set(roadStation(county,'coast-feeder-88',385,-1));tick();
set(site.stop);assert.ok(tick().light);
assert.equal(roadView(county,[road]).road,site.road);
set(roadStation(county,RESERVOIR_ROAD,149));
assert.ok(!tick().house&&frame.places.houseAhead);
for(const sample of onRoad(county,RESERVOIR_ROAD,149,175,10))places.update(sample);
set(roadStation(county,RESERVOIR_ROAD,175));tick();
assert.ok(frame.places.houseNear&&frame.places.housePassed);
v.house=true;
assert.ok(tick().house);
vacant(places.house,11.3,9.7);
const cottage=scene.getObjectByName('Stillwater · the red house');
const front=cottage.position,angle=cottage.rotation.y,c=Math.cos(angle),s=Math.sin(angle);
for(const k of [3,5,10]){
  const p=roadStation(county,RESERVOIR_ROAD,HOUSE_INDEX-k,1,1.71);
  for(const u of [-2.83,2.83]){
    const bx=front.x+c*u+s*3.7,bz=front.z-s*u+c*3.7;
    for(let i=0;i<=40;i++){
      const f=i/40;
      const y=(p.y+1.25)*(1-f)+(front.y+1.89)*f;
      assert.ok(y-world.groundHeightAt(p.x+(bx-p.x)*f,p.z+(bz-p.z)*f)>1.08,
        'eye to front windows clears the roadside bank');
    }
  }
}
for(const u of [-5.22,0,5.22])for(const w of [-3.63,0,3.63]){
  const y=world.groundHeightAt(front.x+c*u+s*w,front.z-s*u+c*w);
  assert.ok(y>=front.y-3.55&&y<=front.y+.39,'masonry supports the timber on the bank');
}
const before=scene.children.length;
tick(20);
assert.equal(scene.children.length,before,'bounded geometry');
visit('orchard_screen',-66,-76,-46,-91);
assert.ok(!tick().bakery&&frame.places.cinema&&!frame.places.screenFacing);
v.bakery=true;
assert.ok(tick().bakery&&!variants.state.house);
assert.equal(cottage.parent,null,'leaving the area releases the restored lot');
const orchard=authored.plan('orchard_screen');
vacant({...sitePoint(orchard,-46,-94),yaw:orchard.angle},12.3,10);
v.projection=true;
visit('orchard_screen',-69,-76,0,81);
assert.equal(tick(8).route,site.road);
assert.equal(effects.filter(e=>e==='crackle').length,1);
assert.equal(tick(24).film,-1);
assert.ok(!scene.getObjectByName('Orchard · passenger side'),'release projected still');
visit('blue_hour_lido',0,-52,0,-38);
v.pool=true;
assert.ok(tick(6).pool>0);
assert.equal(tick(24).pool,-1);
assert.equal(scene.getObjectByName('Blue Hour · afternoon in the rain').visible,false);
visit('departure_court',-175,-342,-122,-290);
const early=tick(24).court;
assert.equal(scene.getObjectByName('Blue Hour · afternoon in the rain'),undefined);
state.evidence.inconsistent=true;state.elapsed=4500;
assert.ok(tick().court<early&&early>0);
const empty=new Group();
world.authoredSiteInstances=new Map([['north_observatory',{group:empty}]]);
visit('north_observatory',-3,-84,0,-64);
assert.equal(tick().moving,false,'fallback is static');

// Exercise the production headland loader and the streamed clone. Only
// the asset transport and texture decode need stand-ins outside a browser.
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
world.surfaceUniforms={surfaceWetness:{value:.73},surfaceSnow:{value:0}};
const models=createHeadlandModels(world),summit=authored.plan('north_observatory');
const originalFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>url==='/assets/headlands/north_observatory.glb.gz'?
  new Response(readFileSync('public'+url)):originalFetch(url,options);
try{await models.prepare(frame.position);}finally{globalThis.fetch=originalFetch;}
assert.ok(models.has(summit));
const model=models.instance(summit).clone(true);
let zinc;
model.traverse(m=>{
  const material=m.material;
  if(!material)return;
  if(material.name==='Pitted zinc and wrought iron')zinc=m;
  if(material.name==='Dark wired glass'){
    assert(!material.userData.surfaceLayers.includes('headland-runoff'));
    return;
  }
  assert(material.userData.surfaceLayers.includes('headland-runoff'));
  assert.deepEqual(nodeTextures(material),new Set([material.map]),'reuse the embedded runoff scan');
  const taps=materialNodes(material).filter(n=>n.isTextureNode&&n.gradNode);
  assert.equal(taps.length,6,'two samples for each side and the crown');
});
assert.ok(zinc);
const parent=zinc.parent,original=parent.children.length;
world.authoredSiteInstances.set('north_observatory',{group:model});
frame.wetness=0;v.amber=true;
assert.ok(tick().moving&&!variants.state.puddle&&!variants.state.amber);
assert.ok(!zinc.visible&&parent.children.length===original+3);
const views=parent.children.slice(original);
assert.equal(views.reduce((n,m)=>n+m.geometry.drawRange.count,0),zinc.geometry.index.count);
assert.ok(views.every(m=>m.geometry.index===zinc.geometry.index));
assert.ok(views.every(m=>m.material===zinc.material),'rotating panels share their original finish');
const g=views[1].geometry;
for(let i=0;i<g.drawRange.count;i++){
  const k=g.index.getX(i+g.drawRange.start);
  assert.ok(g.attributes.position.getY(k)>23.5,'only zinc gores and shutter move');
}
frame.wetness=.85;const wet=tick(),bearing=wet.angle;
assert.ok(wet.amber&&wet.puddle&&sound.clarity===1);
assert.notEqual(tick(8).angle,bearing);
assert.ok(!tick(24).amber);
assert.equal(effects.filter(e=>e==='drop').length,1);
const pond=scene.getObjectByName('North Meridian · rain in the service apron');
assert.ok(pond);
world.authoredSiteInstances.clear();tick();
assert.equal(pond.parent,null);
assert.ok(zinc.visible&&parent.children.length===original);
set(roadStation(county,RESERVOIR_ROAD,161));
state.decline=.5;
assert.ok(tick().house);
assert.notEqual(scene.getObjectByName('Stillwater · the red house'),cottage);
assert.equal(roof.opacity,1,'county roof outside the restored lot is unmodified');
assert.equal(sign.opacity,0);
state.decline=1;
assert.ok(!tick().house);
state.reversed=true;state.decline=0;
assert.ok(tick().house);
assert.equal(sign.opacity,.81);
assert.equal(sign.transparent,false);
assert.equal(sound.clarity,0);
visit('north_observatory',-3,-84,0,-64);
assert.ok(!tick().amber);
variants.dispose();variants.dispose();
assert.equal(scene.children.length,0);
const disabled=createVariants({...opts,flags:{variants:false}});
disabled.update(frame,state);
assert.equal(scene.children.length,0);
disabled.dispose();places.dispose();
models.dispose();
roof.dispose();sign.dispose();
console.log('Verified bay light, lots, projection, pool, curtains, signal, rotor, amber, decline and disposal.');

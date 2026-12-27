// Run the actual atlas, survey and director over a continuous lane sample.
// This is independent of steering, rendering and the passenger model.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene,Group,Matrix4,Mesh,MeshStandardMaterial,PerspectiveCamera,Raycaster,Vector3,WebGPUCoordinateSystem} from 'three';
import {createDrivingCameras,COCKPIT_VIEW} from '../src/cameras.js';
import {fitVehicleMirrors} from '../src/vehicle-fit.js';
import {createCabinMirrors} from '../src/mirrors.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {vergeWalls} from '../src/road-corridor.js';
import {closedVergeGate} from '../src/authored-approaches.js';
import {countySigns} from '../src/county-wayfinding.js';
import {frontageWall} from '../src/county-frontages.js';
import {countyProxyOwner} from '../src/county-silhouettes.js';
import {BuildingKit} from '../src/buildings.js';
import {createPlaces,safeDoorPath} from '../src/narrative/places.js';
import {roadStation,brakingDistance} from '../src/narrative/turnouts.js';
import {V6_START,V6_COAST,storyRoute,TOWN_ROAD,townAddresses,MERIDIAN,FIELD,sampleBend} from '../src/narrative/v6-route.js';
import {createDirector} from '../src/narrative/v6-director.js';
import {storyPrints,printAddress} from '../src/narrative/v6-clues.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)
});
const flags={v6:true},sections=storyRoute(county),points=[],a=county.points;
let metres=0,steepest=0,swing=0,loop,coast;
for(const {road,from,to,direction:d} of sections){
  const r=county.roads.get(road);
  for(let j=from;j!==to+d;j+=d){
    const i=8*(r.start+j),prev=points.at(-1);
    const p={road,index:j,x:a[i],y:a[i+1],z:a[i+2],tx:d*a[i+4],tz:d*a[i+5]};
    if(j===from&&prev){
      assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z,p.y-prev.y)<.02,'gap at '+road);
      const degrees=Math.acos(Math.max(-1,Math.min(1,p.tx*prev.tx+p.tz*prev.tz)))*180/Math.PI;
      assert.ok(degrees<25,'abrupt join at '+road);
      swing=Math.max(swing,degrees);
      continue;
    }
    if(prev){
      const gap=(a[i+3]-a[i+3-8*d])*d;
      assert.ok(gap>0);
      steepest=Math.max(steepest,Math.abs(p.y-prev.y)/gap);
      metres+=gap;
    }
    points.push({...p,metres});
    if(road===V6_START.road&&j===V6_START.index&&metres)loop=metres;
    if(road===V6_COAST.road&&j===V6_COAST.index)coast??=metres;
  }
}
assert.ok(loop>45000&&loop<48000);
assert.ok(coast>3000&&coast<3100);
console.log({sections:sections.length,loop,coast,metres,steepest,swing});
const start=roadStation(county,V6_COAST.road,V6_COAST.index,-1,1.8);
const frame={position:start,heading:start.yaw,dt:.25,speed:14};
const free=createPlaces({world,flags:{...flags,narrative:false}});
assert.deepEqual(free.update(frame),{});
assert.equal(world.narrativeBays,undefined);
assert.equal(world.storySigns,undefined);
assert.equal(world.storyGate,undefined);
assert.equal(world.storyField,undefined);
free.dispose();
const legacy=createPlaces({world});
assert.equal(world.storyGate,undefined);
assert.equal(legacy.update(frame).seaCanStart,false);
assert.equal(legacy.site('greyhaven-bluff'),undefined);
assert.equal(world.storyField,undefined);
legacy.dispose();
const places=createPlaces({world,flags});
const shared=countySigns(county),signs=world.storySigns();
const changed=signs.filter((s,i)=>shared[i]!==s);
assert.equal(changed.length,6);
assert.equal(signs.length,shared.length+1);
assert.equal(signs,world.storySigns());
assert.equal(shared,countySigns(county));
assert.equal(shared.find(s=>s.road==='regional-145'&&s.id.endsWith('arm-2:1')).arrow,'→');
for(const s of changed){
  assert.ok(s.oneSided&&['←','↖'].includes(s.arrow));
  const q=county.nearest(s.x,s.z,{radius:15});
  assert.ok(q.edge===s.road&&q.distance>q.width/2+3,s.id);
}
assert.ok(places.update(frame).seaCanStart);
for(const change of [{heading:start.yaw+Math.PI},{speed:-1},{grounded:false},{collision:true},
  {transitioning:true},{position:{...start,y:start.y+4}}]){
  assert.equal(places.update({...frame,...change}).seaCanStart,false);
}
// Check the forward field at a high chase eye. This is the graded world,
// not the bare height map. A nearer ocean or a missing ridge invalidates
// the pre-window interval even when fog would hide the geometry.
function seaVisible(eye,half=38,reach=340){
  for(let angle=-half;angle<=half;angle+=4){
    let horizon=-Infinity;
    const yaw=eye.yaw+angle*Math.PI/180;
    for(let d=8;d<=reach;d+=16){
      const x=eye.x-d*Math.sin(yaw),z=eye.z-d*Math.cos(yaw);
      const water=world.waterLevelAt(x,z);
      if(water!=null&&(water-eye.y-2.6)/d>horizon)return true;
      horizon=Math.max(horizon,(world.groundHeightAt(x,z)-eye.y-2.6)/d);
    }
  }
  return false;
}
for(const [road,last] of [[V6_COAST.road,62],['greywater-coast/part-85-1',56]]){
  for(let i=last;i>=1;i-=3)assert.ok(!seaVisible(roadStation(county,road,i,-1,1.8)),road+' '+i);
}
let preceding,continuation;
for(const [road,end] of [['greywater-coast/part-83-1',1],['greywater-coast/part-82-1',33]]){
  for(let i=county.roads.get(road).count-2;i>=end;i--){
    const position=roadStation(county,road,i,-1,1.8);
    assert.ok(!seaVisible(position,43,400),road+' '+i);
    const result=places.update({...frame,position,heading:position.yaw,speed:31});
    assert.ok(result.seaHidden>0&&result.seaHidden<(preceding??Infinity));
    preceding=result.seaHidden;
    continuation??=result.seaApproach;
    assert.equal(result.seaApproach,continuation);
    assert.ok(places.validWindow(result.approach,continuation));
  }
}
for(const ad of storyPrints){
  const p=printAddress(county,ad),eye=roadStation(county,ad.road,ad.index+6,-1,1.8);
  const q=county.nearest(p.x,p.z,{radius:16});
  assert.ok(q.distance-ad.width/2>q.width*.5+2);
  const height=world.groundHeightAt(p.x,p.z)+4.1;
  for(let t=0;t<1;t+=.02){
    const x=eye.x+(p.x-eye.x)*t,z=eye.z+(p.z-eye.z)*t;
    assert.ok(world.groundHeightAt(x,z)<(eye.y+1.35)*(1-t)+height*t,ad.id);
  }
}
for(const id of ['tideline','ebb','long-shore'])assert.equal(places.site(id),undefined);
for(const site of places.sites.values()){
  // The arterial crosses Greyhaven, despite urban=false. Check station
  // separation from parcel footprints independently of the car sweep.
  const lots=world.buildingLotsNear(site.z,75);
  const blocked=lots.find(l=>Math.hypot(l.x-site.x,l.z-site.z)-Math.hypot(l.width,l.depth)/2<5);
  assert.ok(!blocked,site.id+' in '+blocked?.id);
}
for(const id of ['afterglow','greyhaven-bluff','harbour-outlook',
    'upland-cut','pine-shoulder','high-brow','ridge-wood','last-cut']){
  const site=places.site(id),pose={...site.stop,heading:site.heading};
  for(const point of [site,site.retreat,null])assert.ok(safeDoorPath(world,pose,point),id);
  assert.equal(safeDoorPath(world,{...pose,heading:site.heading+Math.PI},site),false,id);
  const mask=world.narrativeBays.growthClearance(Math.round(site.x/64)*64,Math.round(site.z/64)*64);
  assert.ok(mask(site.x,site.z)<.15);
  if(site.roles.includes('stranger')){
    assert.equal(county.roads.get(site.road).urban,false);
    const position=roadStation(county,site.road,site.index-24,1,1.8);
    const sample={...frame,position,heading:position.yaw};
    const result=places.update(sample);
    assert.equal(result.strangerBay.id,id);
    assert.equal(result.firstBay,null);
    assert.equal(places.update({...sample,speed:-14}).strangerBay,null);
  }
}
const town=townAddresses(county);
// Survey the two Greyhaven entrances and both halves of the lab gate.
// The stone is cut only in the renderer. Every original collision face
// remains closed, even on a tile boundary or a second generation.
for(const [road,first,last,side,width] of [
  [TOWN_ROAD,462,462,0,1.62],[TOWN_ROAD,634,634,1,2.76],
  [MERIDIAN.road,137,138,0,2.38]
]){
  let opening=0,rails=0;
  for(let index=first-1;index<=last+1;index++){
    const cell=county.roadCell(road,index);
    const gate=world.storyGate(cell,side);
    assert.equal(world.storyGate(cell,1-side),undefined);
    assert.equal(!!gate,index>=first&&index<=last);
    if(!gate)continue;
    assert.equal(!!gate.service,road===MERIDIAN.road);
    const wall=vergeWalls(world,cell).find(w=>w.side===side);
    const original=structuredClone(wall);
    function build(){
      const quads=[],boxes=[];
      closedVergeGate(cell,wall,gate,'stone',{metal:'steel',wood:'timber',concrete:'concrete'},
        (...q)=>quads.push(q),(...b)=>boxes.push(b));
      return {boxes,quads};
    }
    const {boxes,quads}=build();
    assert.deepEqual(build(),{boxes,quads});
    assert.deepEqual(wall,original);
    // Both vertical masonry sides use the shortened station UV chart.
    const stone=quads.reduce((total,q)=>q[7]?total+q[7].toS-q[7].fromS:total,0)/2;
    opening+=cell.toS-cell.fromS-stone;
    assert.ok(boxes.length<=32);
    const timber=boxes.filter(b=>b[6]==='timber');
    assert.equal(timber.length>0,side===1,'only the cinema has the taller timber gate');
    if(timber.length)assert.ok(timber.every(b=>b[4]>.85));
    for(const [x,y,z,w,h,d,material,yaw] of boxes){
      assert.ok([x,y,z,w,h,d,yaw].every(Number.isFinite)&&w>0&&h>0&&d>0);
      if(material!=='steel'&&material!=='timber')continue;
      const q=county.nearest(x,z,{radius:14});
      assert.ok(q.distance-q.width/2>1.3,'gate hardware on the shoulder');
      if(w>.9&&y>q.surfaceY+.45)rails+=w+.066;
    }
  }
  assert.ok(Math.abs(opening-width)<.001&&Math.abs(rails-width)<.01,'gate leaves must span the masonry cut');
}
const shelter=town.recruitment;
const pad=world.narrativeBays.growthClearance(Math.round(shelter.x/64)*64,Math.round(shelter.z/64)*64);
for(const end of [-1,1])for(const dx of [0,1.4]){
  const c=Math.cos(shelter.yaw),s=Math.sin(shelter.yaw);
  assert.ok(pad(shelter.x+1.8*end*c+dx*s,shelter.z-1.8*end*s+dx*c)<0);
}
assert.ok(pad(shelter.x+5,shelter.z)>1);
const edge=roadStation(county,TOWN_ROAD,460,1,12);
const trees=world.treesAt(Math.round(edge.x/64),Math.round(edge.z/64));
assert.ok(trees.filter(t=>Math.hypot(t.wx-edge.x,t.wz-edge.z)<24).length>=3);
assert.equal(world.buildingLotsNear(town.house.z,25).some(l=>Math.hypot(l.x-town.house.x,l.z-town.house.z)<28),false);
// No proscenium against a mill. Check both sides of the sightline,
// including the closest walls and the old lobby location.
assert.ok(county.districts.lots.every(l=>Math.hypot(l.x-town.cinema.x,l.z-town.cinema.z)>
  60+Math.hypot(l.width,l.depth)/2));
assert.equal(world.storyGate(county.roadCell(TOWN_ROAD,598),1),undefined);
// The benches, aisle and projection plane must stay clear of tree trunks as
// neighbouring tiles stream. Survey the actual seeded population, not proxies.
{
  const {x,z,yaw}=town.cinema,c=Math.cos(yaw),s=Math.sin(yaw);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const trees=world.treesAt(Math.round(x/64)+i,Math.round(z/64)+j);
    for(const tree of trees){
      const dx=tree.wx-x,dz=tree.wz-z,u=c*dx-s*dz,v=s*dx+c*dz;
      assert.ok(u< -5||u>26||Math.abs(v-FIELD.z)>FIELD.width/2+1,
        'tree in the theatre at '+u+', '+v);
    }
  }
}
const townInput=i=>{
  const position=roadStation(county,TOWN_ROAD,i,1,1.8);
  return {...frame,position,heading:position.yaw};
};
// The driver's line to the ridge passes through the stand, then clears
// it before drawing level. Keep the reveal dependent on real parallax.
function treeInFront(i){
  const {x,z}=townInput(i).position,dx=town.house.x-x,dz=town.house.z-z;
  const length=Math.hypot(dx,dz);
  return trees.some(t=>{
    const ux=t.wx-x,uz=t.wz-z,along=(ux*dx+uz*dz)/length;
    return along>0&&along<length&&Math.abs(ux*dz-uz*dx)/length<1;
  });
}
assert.ok(treeInFront(456)&&!treeInFront(461));
assert.ok(places.update(townInput(440)).houseAhead);
places.interrupt();
assert.equal(places.update(townInput(510)).housePassed,false);
assert.equal(!!places.update(townInput(592)).screenFacing,false);
const cine=places.update(townInput(631));
assert.ok(cine.cinema&&cine.screenFacing);
const signOnly=places.update(townInput(626));
assert.ok(signOnly.cinema&&!signOnly.screenFacing);
assert.equal(places.update(townInput(642)).screenFacing,false);
assert.equal(places.update({...townInput(631),speed:-3}).screenFacing,false);
function facilityAt(i,direction=1,speed=14){
  const position=roadStation(county,MERIDIAN.road,i,direction,1.8);
  return places.update({...frame,position,heading:position.yaw,speed}).meridianApproach;
}
assert.equal(facilityAt(125),false);
assert.equal(facilityAt(127),true);
assert.equal(facilityAt(130,1,-11),false);
assert.equal(facilityAt(141),false);
assert.equal(facilityAt(142,-1),true);
assert.equal(places.update(frame).meridianApproach,false);
// Enter each live cue window at a range of speeds. Crossing town in the
// opposite direction shows only the sign. Meridian is bidirectional.
for(const [id,road,centre,elapsed] of [['cinema',TOWN_ROAD,631,1430],['meridian',MERIDIAN.road,138,2690]]){
  for(const d of [-1,1])for(const kph of [25,50,75]){
    places.interrupt();
    const director=createDirector({flags}),speed=kph/3.6,dt=.2;
    director.openingComplete();
    Object.assign(director.state,{started:true,elapsed});
    let started=false;
    for(let j=-15;j<9;j+=dt*speed/8){
      const i=centre+j*d,lo=Math.floor(i),a=roadStation(county,road,lo,d,1.8),b=roadStation(county,road,lo+1,d,1.8);
      const position=new Vector3(a.x,a.y,a.z).lerp(b,i-lo);
      const sample={position,heading:a.yaw,speed,dt,engineOn:true};
      const where=places.update(sample),state=director.update({...sample,places:where});
      if(!started&&state.sequence?.key===id){
        assert.ok(id==='cinema'?where.screenFacing:where.meridianApproach);
        started=true;
      }
    }
    assert.equal(started,id==='meridian'||d>0,id+' approach '+d+' at '+kph);
    director.dispose();
  }
}
// At the former 6.525 km cue the road moved only 9 px from the tangent
// by 80 m in the 844 x 390 chase frame. Test projected displacement before
// the fog, including the chase setback, and reject turns hidden by a crest.
{
  const coast=part=>'greywater-coast/part-'+part+'-1';
  const focalLength=195/Math.tan(59.25*Math.PI/360);
  function curveInView(part,index,d){
    const samples=[];
    for(let i=0;i<=10;i++,index+=d){
      let road=county.roads.get(coast(part));
      if(index<0||index>=road.count){
        part+=d;
        road=county.roads.get(coast(part));
        index=d>0?1:road.count-2;
      }
      const n=(road.start+index)*8;
      samples.push({x:a[n],y:a[n+1],z:a[n+2],tx:a[n+4],tz:a[n+5]});
    }
    const p=samples[0];
    return samples.some((q,j)=>{
      const drift=(q.z-p.z)*p.tx-(q.x-p.x)*p.tz;
      const forward=d*((q.x-p.x)*p.tx+(q.z-p.z)*p.tz);
      if(Math.abs(drift)*focalLength/(forward+6.82)<28||Math.abs(q.tz*p.tx-q.tx*p.tz)<.14)return false;
      for(let i=1;i<j;i++)if(samples[i].y>(p.y+1.35)*(1-i/j)+q.y*i/j)return false;
      return true;
    });
  }
  const checked=new Set();
  for(let part=76;part<=99;part++)for(const d of [-1,1]){
    const edge=coast(part),road=county.roads.get(edge);
    if(!road)continue;
    for(const kph of [25,50,75]){
      let ahead=false;
      for(let i=d===1?1:road.count-2;i>0&&i<road.count-1;i+=d){
        const q={edge,road,s:a[8*(road.start+i)+3],structure:'ground'};
        const cue=sampleBend(county,q,d,kph/3.6);
        if(!cue)continue;
        assert.equal(sampleBend(county,q,d,0),null);
        assert.equal(sampleBend(county,q,d,-14),null);
        assert.equal(sampleBend(county,q,-d,14),null);
        assert.equal(sampleBend(county,{...q,structure:'deck'},d,14),null);
        if(cue.bendAhead)ahead=true;
        else{
          assert.ok(ahead&&cue.bendVisible===edge);
          assert.ok(curveInView(part,i,d),'no visible turn at '+edge+':'+i);
          checked.add(edge);
        }
      }
    }
  }
  assert.equal(checked.size,12);
  assert.ok(!curveInView(83,3,-1)&&curveInView(85,27,-1));
  console.log('Greywater bends',checked.size,'surveyed at 25, 50, 75 km/h');
}
for(const opening of [0,45])for(const kph of [43,45,50,52.75,55,60,65,75,80,85,88,90,95,100,110,120]){
  places.interrupt();
  const speed=kph/3.6,dt=.25,events=[],director=createDirector({
    flags,passenger:{update(f){return {phase:f.offer?'waiting':'idle'};}},
    onEvent(id,data){events.push({id,data});}
  });
  director.openingComplete(opening);
  let startTime,lower,bend,seen,offered,bay,i=1;
  for(let t=0;t+opening<1200;t+=dt){
    const distance=t*speed;
    while(points[i].metres<distance)i++;
    const p=points[i-1],q=points[i],f=(distance-p.metres)/(q.metres-p.metres);
    const dx=q.x-p.x,dz=q.z-p.z,heading=Math.atan2(-dx,-dz);
    const position={x:p.x+dx*f-1.8*Math.cos(heading),z:p.z+dz*f+1.8*Math.sin(heading),y:p.y+(q.y-p.y)*f+.055};
    const input={dt,speed,position,heading,engineOn:true};
    input.places=places.update(input);
    const state=director.update(input);
    if(state.sequence?.key==='window')startTime??=state.elapsed;
    if(state.completed.window==='done')lower??=state.elapsed;
    if(kph>75&&lower)break;
    if(state.sequence?.key==='familiarity'){
      bend??=state.elapsed;
      if(state.line==='familiarity02'&&seen==null){
        assert.equal(input.places.bendVisible,state.sequence.bend,'response must coincide with a visible turn');
        seen=state.elapsed;
      }
    }
    if(state.waiting){
      bay=state.waiting.site.id;
      offered=state.elapsed;
      assert.ok(input.places.firstBay.distance>brakingDistance(speed));
      break;
    }
  }
  console.log({opening,kph,startTime,lower,bend,seen,bay,offered});
  assert.ok(startTime>=180&&startTime<=300);
  assert.ok(lower-startTime>=13&&lower-startTime<18);
  if(kph<=75){
    const reachesTurn=kph===43||kph===45&&opening===45;
    if(reachesTurn)assert.ok(bend>=420&&bend<540&&seen-bend>=3&&seen-bend<26);
    else assert.equal(bend,undefined,'no false claim after the last headland turn');
    assert.ok(offered>=600&&offered<1200);
    assert.equal(director.state.completed.familiarity,reachesTurn?'done':'expired');
  }
  assert.equal(events.filter(e=>e.id==='window').length,1);
  const {entry,approach,coast}=director.state.memories.window;
  for(const pose of [entry,approach]){
    assert.ok(places.validWindow(pose,coast));
    assert.ok(places.validWindow({...pose,hidden:undefined},coast));
    assert.ok(!places.validWindow(pose,'unknown'));
    for(const change of [{index:0},{hidden:-50},{hidden:pose.hidden+50},
      {direction:-pose.direction},{heading:pose.heading+1},{position:{...pose.position,x:0}}]){
      assert.ok(!places.validWindow({...pose,...change},coast));
    }
  }
  assert.ok(places.update({...frame,...approach,speed:0}).seaCanOpen);
  director.dispose();
}
places.dispose();
assert.equal(world.narrativeBays,undefined);
assert.equal(world.storySigns,undefined);
assert.equal(world.storyGate,undefined);

// Exercise the real board meshes, scene lifetimes and paper copy without a
// GPU. A camera capture is still required for wear, colour and legibility.
const copy=[],scene=new Scene();
const paint=new Proxy({
  fillText(text){copy.push(text);},
  createLinearGradient(){return {addColorStop(){}};}
},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement(){return {getContext:()=>paint};}};
globalThis.Image=class{};
world.roadsideMetal=new MeshStandardMaterial();
world.roadsideGlass=new MeshStandardMaterial();
world.utilityMaterial=new MeshStandardMaterial({vertexColors:true});
const kit=world.buildingKit=Object.assign(Object.create(BuildingKit.prototype),{
  townWalls:Array.from({length:3},()=>new MeshStandardMaterial()),
  brick:new MeshStandardMaterial(),roof:new MeshStandardMaterial(),townGlass:new MeshStandardMaterial()
});
for(const material of ['townTrim','trim','dark','metal','wood','townCivic','townDamp'])kit[material]=new MeshStandardMaterial();
const waterfront=county.districts.lots.filter(lot=>lot.countyDistrict==='greyhaven'&&
  lot.countyRoad?.startsWith('greywater-coast/')&&lot.z>=-41500&&lot.z< -33000);
assert.ok(waterfront.length>300);
const roam=createPlaces({world,scene,flags:{narrative:false}});
assert.ok(waterfront.every(lot=>frontageWall(kit,lot)===kit.townWalls[1]));
roam.dispose();
const props=createPlaces({world,scene,flags});
const owners=new Map(),samples=new Map();
for(const lot of waterfront){
  const key=countyProxyOwner(lot.x,lot.z).join(',');
  const finish=frontageWall(kit,lot);
  if(owners.has(key))assert.equal(finish,owners.get(key),'split wall batch '+key);
  owners.set(key,finish);
  samples.set(finish,lot);
}
assert.deepEqual(new Set(samples.keys()),new Set(kit.townWalls));
const besideHouse=county.districts.lots.filter(lot=>lot.countyRoad===TOWN_ROAD&&
  lot.station>3650&&lot.station<3810);
assert.deepEqual(new Set(besideHouse.map(lot=>frontageWall(kit,lot))),new Set(kit.townWalls.slice(1)));
{
  // Hold materials, owners and massing constant. Compare actual meshed
  // parcels, including the wings behind the street-facing blocks.
  const plain=Object.create(kit),profiles=new Set(),cost=[0,0];
  plain.storyElevation=null;
  let count=0,draws=0;
  for(const lot of county.districts.lots.filter(l=>l.countyRoad===TOWN_ROAD)){
    if(!kit.storyElevation(lot))continue;
    const before=plain.create(lot),after=kit.create(lot);
    assert.equal(before.userData.architectureFamily,'loft');
    assert.equal(after.userData.architectureFamily,'loft');
    assert.equal(after.userData.colliderBoxes,before.userData.colliderBoxes);
    profiles.add(after.userData.architectureTreatment);
    const materials=b=>new Set(b.children.map(m=>m.material));
    assert.deepEqual(materials(before),materials(after));
    assert.equal(after.children.length,before.children.length);
    count++;draws+=after.children.length;
    for(const [i,b] of [before,after].entries())for(const g of b.userData.ownedGeometries){
      cost[i]+=g.index.count/3;
      g.dispose();
    }
  }
  assert.equal(count,11);
  const backdrop=besideHouse.filter(l=>l.station>3750&&l.station<3800);
  assert.equal(backdrop.length,2);
  assert.ok(backdrop.every(lot=>!kit.storyElevation(lot)));
  assert.deepEqual(profiles,new Set(['bay-front','civic','warehouse']));
  assert.ok(cost[1]<=cost[0]);
  console.log('Greyhaven house approach',{count,draws,triangles:cost});
}
for(const [finish,lot] of samples){
  // The detailed mesh and the skyline lookup must agree even if the
  // parcel was evicted from the mobile cache and decoded again.
  const building=kit.create({...lot});
  assert.ok(building.children.some(mesh=>mesh.material===finish));
  for(const geometry of building.userData.ownedGeometries)geometry.dispose();
}
console.log('Greyhaven',waterfront.length,'frontages',owners.size,'owner tiles',samples.size,'finishes');
const away={...frame,position:roadStation(county,V6_START.road,150,-1,1.8)};
for(const ad of storyPrints){
  const position=roadStation(county,ad.road,ad.index+6,-1,1.8);
  props.update({...frame,position,heading:position.yaw});
  assert.equal(scene.children.length,1);
  const [board]=scene.children;
  assert.equal(board.children.length,2);
  const print=board.children[1].material.map.image;
  assert.equal(print.width,768);
  props.update(away);
  assert.equal(scene.children.length,0);
  assert.equal(print.width,0);
}
assert.deepEqual(copy,['VISIT','MERE COUNTY',"A place you'll always remember.",'FENWICK 35','Keep the','moment.']);
const story={variants:{house:false}};
props.setStory(story);
props.update(townInput(462));
assert.equal(scene.children.length,0);
props.update(townInput(631));
assert.ok(copy.includes('THE LONG AFTERNOON')&&copy.includes('Last showing 8:30'));
// Test the oncoming lane, not a posed, square-on photograph. The
// projected width of the title must improve without crossing the wall.
function printFromLane(prop,eye,expectedClearance){
  const print=prop.children.at(-1);
  prop.updateMatrixWorld(true);
  const point=new Vector3(),normal=new Vector3(),view=new Vector3();
  let incidence=-1;
  for(const mesh of prop.children.filter(c=>c.isMesh)){
    const {position,normal:ns}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
      const q=county.nearest(point.x,point.z,{radius:40});
      // The cornice may project over the wall. Keep all ground-level
      // steps, paving and posts beyond its 1.81 m outer toe.
      const clearance=point.y<q.surfaceY+1.25?Math.max(1.81,expectedClearance):expectedClearance;
      assert.ok(q.distance-q.width/2>clearance,prop.name+' road clearance');
      if(mesh!==print)continue;
      normal.fromBufferAttribute(ns,i).transformDirection(mesh.matrixWorld);
      view.set(eye.x,eye.y+1.45,eye.z).sub(point).normalize();
      incidence=Math.max(incidence,normal.dot(view));
    }
  }
  return incidence;
}
// Probe the finished geometry from eye height, including the physical
// depth of the canopy and how far the doors stand back from its edge.
function surface(prop,base,x,z,direction=[0,-1,0]){
  prop.updateMatrixWorld(true);
  const origin=prop.localToWorld(new Vector3(x,base+1.5-prop.position.y,z));
  const ray=new Raycaster(origin,new Vector3(...direction).transformDirection(prop.matrixWorld));
  const [hit]=ray.intersectObject(prop);
  assert.ok(hit,prop.name+' missing surface at '+[x,z]);
  return hit.distance;
}
function supportBudget(prop,max){
  const meshes=prop.children.filter(c=>c.isMesh);
  assert.equal(meshes.length,2);
  const [support,print]=meshes;
  assert.ok(print.material.map);
  assert.equal(support.material,world.utilityMaterial);
  const triangles=support.geometry.index.count/3;
  assert.ok(triangles<=max);
  console.log(prop.name,'support triangles',triangles);
}
const cinema=scene.children[0];
assert.ok(printFromLane(cinema,townInput(631).position,1.2)>.4);
supportBudget(cinema,2500);
const level=town.cinema.y;
// Use the desktop lens. The sign has its own posts and cannot
// substitute for a clear screen, even from the return lane.
{
  const lens=new PerspectiveCamera(70,16/9,.1,600),car=new Group();
  const views=createDrivingCameras(lens,world,{setViewMode(){}});
  const sight=createPlaces({world:Object.create(world),camera:lens,flags});
  const bend='greywater-coast/part-85-1';
  function aroundBend(index,glance=0,road=bend){
    const position=roadStation(county,road,index,-1,1.8);
    lens.position.copy(position);
    lens.position.y+=1.35;
    lens.rotation.set(0,position.yaw+glance,0);
    return sight.update({...frame,position,heading:position.yaw});
  }
  assert.equal(aroundBend(3,0,'greywater-coast/part-83-1').bendVisible,undefined,'old response on straight');
  assert.equal(aroundBend(27,.8).bendVisible,undefined,'looking to the side');
  assert.equal(aroundBend(27).bendVisible,bend);
  // Recreate the chase frame at the old and new replies. Measure the
  // actual lane centre against a straight extrapolation at the same depth.
  function chaseDeflection(road,index){
    const i=points.findIndex(p=>p.road===road&&p.index===index);
    const p=points[i],q=points[i+10],lane=roadStation(county,road,index,-1,1.8);
    views.setMode('third-person',{immediate:true});
    car.position.set(lane.x,lane.y+.27,lane.z);
    car.rotation.y=lane.yaw;
    views.reset();
    views.update(.1,car,car.position,0,.025,43/3.6);
    const along=(q.x-p.x)*p.tx+(q.z-p.z)*p.tz;
    const tangent=new Vector3(p.x+p.tx*along,q.y,p.z+p.tz*along).project(lens);
    const actual=new Vector3(q.x,q.y,q.z).project(lens);
    assert.ok(Math.abs(actual.x)<1&&Math.abs(actual.y)<1&&Math.abs(actual.z)<1);
    return Math.round(422*Math.abs(tangent.x-actual.x));
  }
  const old=chaseDeflection('greywater-coast/part-83-1',3),next=chaseDeflection(bend,27);
  assert.ok(old<15&&next>48);
  console.log('Chase bend deflection at ~80 m, pixels',{old,next});
  const target=cinema.localToWorld(new Vector3(FIELD.x,
    level+FIELD.y-cinema.position.y,FIELD.z));
  assert.ok(FIELD.width>14&&FIELD.height>7);
  // The hill remains visible between the posts. The back is braced,
  // not a second luminous screen. Verify the gap on either side of the centre post.
  const direct=new Vector3(1,0,0).transformDirection(cinema.matrixWorld);
  direct.negate();
  for(const offset of [-1.8,1.8]){
    const below=cinema.localToWorld(new Vector3(4,0,FIELD.z+offset));
    below.y=level+1.9;
    assert.equal(new Raycaster(below,direct,0,5).intersectObject(cinema).length,0);
  }
  const field=world.storyField;
  for(const u of [0,8,20])for(const v of [-FIELD.width/2,0,FIELD.width/2]){
    const p=cinema.localToWorld(new Vector3(u,0,FIELD.z+v));
    const clearance=level+FIELD.y-FIELD.height/2-world.groundHeightAt(p.x,p.z);
    assert.ok(clearance>(u===0?1.6:0),'screen must stand free of the bank');
  }
  for(let i=627;i<643;i++){
    const p=townInput(i).position;
    assert.equal(field.grade(p.x,p.z,421),421,'terrace must not touch the lane');
  }
  for(const mode of ['cockpit','third-person'])for(const direction of [1,-1]){
    views.setMode(mode,{immediate:true});
    let visible=0;
    for(let i=0;i<17;i++){
      const index=direction===1?624+i:640-i;
      const position=roadStation(county,TOWN_ROAD,index,direction,1.8);
      const pose={...frame,position,heading:position.yaw};
      car.position.set(position.x,position.y+.27,position.z);
      car.rotation.y=position.yaw;
      views.reset();
      views.update(.1,car,car.position,0,mode==='cockpit'?COCKPIT_VIEW.pitch:.025,frame.speed);
      const ray=new Raycaster(lens.position,target.clone().sub(lens.position).normalize());
      const [hit]=ray.intersectObjects([cinema]);
      const result=sight.update(pose);
      if(direction===1&&index<=626)assert.equal(result.screenFacing,false);
      if(!result.screenFacing)continue;
      assert.ok(result.cinema);
      assert.ok(hit?.point.distanceTo(target)<.01,'centre of screen visible at '+mode+' '+index);
      // Check a patch across the image. The letterboard and
      // benches must not mask the screen at the moment of the line.
      for(const u of [-.28,.28])for(const v of [-.28,.28]){
        const {x,y,z,width,height}=FIELD;
        const sample=cinema.localToWorld(new Vector3(x,level+y+v*height-cinema.position.y,z+u*width));
        ray.set(lens.position,sample.clone().sub(lens.position).normalize());
        const [first]=ray.intersectObjects([cinema]);
        assert.ok(first?.point.distanceTo(sample)<.01,'screen occluded at '+mode+' '+index);
      }
      visible++;
      lens.rotateY(Math.PI);
      assert.equal(sight.update(pose).screenFacing,false);
    }
    console.log('Greyhaven screen',mode,direction,visible,'stations');
    assert.ok(direction===1?visible>=2:visible===0);
  }
  sight.dispose();
}
story.variants.house=true;
props.update(townInput(462));
assert.equal(scene.children.length,1);
assert.equal(scene.children[0].position.x,town.house.x);
props.update({...frame,position:town.photograph});
assert.equal(scene.children[0].name,'Mere County / photograph');
props.update({...frame,position:town.recruitment});
assert.equal(scene.children[0].name,'Mere County / recruitment');
assert.deepEqual(copy.slice(-3),['NORTH MERIDIAN','Participants wanted','A study of autobiographical memory']);
props.update({...frame,position:town.meridian});
const facility=scene.children[0];
assert.equal(facility.name,'Mere County / meridian');
assert.equal(facility.children[0].userData.architectureTreatment,'civic');
assert.deepEqual(copy.slice(-3),['NORTH MERIDIAN','Research Facility','Authorised access only']);
assert.ok(printFromLane(facility,roadStation(county,MERIDIAN.road,133,1,1.8),2.8)>.92);
assert.ok(printFromLane(facility,roadStation(county,MERIDIAN.road,143,-1,1.8),2.8)>.92);
supportBudget(facility,260);
const labBase=world.groundHeightAt(town.meridian.x,town.meridian.z);
{
  // Project the title area on each end of the building before drawing
  // level. Measure CSS pixels in the standard phone view without zoom.
  const lens=new PerspectiveCamera(58,844/390,.1,600),car=new Group();
  const views=createDrivingCameras(lens,world,{setViewMode(){}});
  const print=facility.children.at(-1);
  const {position,normal}=print.geometry.attributes;
  const sides=[];
  for(const direction of [1,-1]){
    const vertices=[];
    for(let i=0;i<position.count;i++)if(normal.getX(i)*direction<-.99)
      vertices.push(new Vector3().fromBufferAttribute(position,i));
    assert.ok(vertices.length,'missing end plate');
    const lo=vertices.reduce((p,v)=>p.min(v),vertices[0].clone());
    const hi=vertices.reduce((p,v)=>p.max(v),vertices[0].clone());
    // Inset the corners just inside the dark type and weathered edge.
    const title=[];
    for(const u of [.06,.94])for(const v of [.61,.87])title.push(facility.localToWorld(
      new Vector3(lo.x,lo.y+v*(hi.y-lo.y),lo.z+u*(hi.z-lo.z))));
    for(const mode of ['cockpit','third-person'])for(const kph of [25,50,75]){
      views.setMode(mode,{immediate:true});
      const speed=kph/3.6;
      let frames=0;
      for(let metres=42;metres>10;metres-=speed*.2){
        const i=MERIDIAN.index-direction*metres/8,lo=Math.floor(i);
        const a=roadStation(county,MERIDIAN.road,lo,direction,1.8);
        const b=roadStation(county,MERIDIAN.road,lo+1,direction,1.8);
        car.position.copy(a).lerp(b,i-lo);car.position.y+=.27;
        car.rotation.y=a.yaw;
        views.reset();
        views.update(.1,car,car.position,0,mode==='cockpit'?COCKPIT_VIEW.pitch:.025,speed);
        const ndc=title.map(p=>p.clone().project(lens));
        if(ndc.some(p=>Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=1))continue;
        const width=Math.abs(ndc[0].x-ndc[2].x)*422,height=Math.abs(ndc[0].y-ndc[1].y)*195;
        if(width<64||height<6)continue;
        for(const p of title){
          const cast=new Raycaster(lens.position,p.clone().sub(lens.position).normalize());
          assert.equal(cast.intersectObject(facility)[0]?.object,print,'title behind trim');
        }
        frames++;
      }
      assert.ok(frames>=2,'small Meridian title '+[direction,mode,kph,frames]);
      sides.push(frames);
    }
  }
  console.log('Meridian title at least 64 x 6 px, 5 Hz samples in each pass',sides);
}
// Both uprights must be vertical and the steel leaves stand forward of
// the old shop opening. A colour passed as a roll angle used to cant them.
for(const side of [-1,1]){
  const hit=x=>surface(facility,labBase,side*x,.32,[0,0,-1]);
  assert.ok(Math.abs(hit(.32)-.2075)<.01);
  assert.ok(Math.abs(hit(.68)-.295)<.01);
}
for(const [x,z] of [[0,.6],[4,.3],[8.5,.3],[8.5,-3]])
  assert.ok(surface(facility,labBase,x,z)<1.5);
props.dispose();
assert.equal(kit.storyWall,undefined);
assert.equal(kit.storyElevation,undefined);
assert.ok(waterfront.every(lot=>frontageWall(kit,lot)===kit.townWalls[1]));
assert.equal(scene.children.length,0);

// Drive both directions through the real plot in quarter-second lane
// samples. Look back across the 320 m commit point, then look ahead.
// The player may turn around without seeing the house materialise.
const camera=new PerspectiveCamera(COCKPIT_VIEW.fov,844/390,.095,48000);
camera.coordinateSystem=WebGPUCoordinateSystem;
// Real mirror fittings and reflection apertures. Only rasterisation is
// stubbed. The moving cabin is separate from the counted scenery roots.
const model=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
fitVehicleMirrors(model);
const cabin=new Group(),reflections=new Scene();
reflections.add(cabin);
const mirrors=createCabinMirrors({surfaces:model.surfaces,cabin,camera,scene:reflections,
  renderer:{coordinateSystem:camera.coordinateSystem,autoClear:true,autoClearColor:true,
    autoClearDepth:true,autoClearStencil:true,getRenderTarget(){},setRenderTarget(){},render(){}},
  surface(def,geometry,material,depth){
    const mesh=new Mesh(geometry,material),v=a=>new Vector3().fromArray(a);
    mesh.position.copy(v(def.center)).addScaledVector(v(def.normal),depth);
    mesh.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(v(def.u),v(def.v),v(def.normal)));
    cabin.add(mesh);
    return {mesh};
  }
});
const storage={setItem(k,v){this[k]=v;},getItem(k){return this[k];}};
let pass=createPlaces({world,scene,flags,camera,cockpit:{cabin,mirrors}});
let memory=createDirector({flags,storage});
memory.openingComplete();
Object.assign(memory.state,{started:true,elapsed:1300});
pass.setStory(memory.state);
function lane(i,direction=1,back=false,mode='third-person'){
  const lo=Math.floor(i),a=roadStation(county,TOWN_ROAD,lo,direction,1.8);
  const b=roadStation(county,TOWN_ROAD,lo+1,direction,1.8);
  const position=new Vector3(a.x,a.y,a.z).lerp(new Vector3(b.x,b.y,b.z),i-lo);
  cabin.position.copy(position);cabin.rotation.y=a.yaw;
  camera.position.copy(cabin.localToWorld(new Vector3().fromArray(model.driverEye)));
  camera.rotation.set(0,a.yaw+(back?Math.PI:0),0,'YXZ');
  if(mode==='cockpit')mirrors.update(mode);
  const input={...frame,position,heading:a.yaw,speed:16.2,engineOn:true,mode};
  memory.update({...input,places:pass.update(input)});
}
for(let i=428;i<=507;i+=.5){
  lane(i,1,i>=492);
  assert.equal(scene.children.length,0,'empty plot at '+i);
}
assert.equal(memory.state.completed.house,'done');
assert.ok(memory.state.variants.housePassed&&memory.state.variants.house);
lane(507.5,1,false,'cockpit');
assert.ok(mirrors.state.some(m=>m.visible&&m.updates));
assert.equal(scene.children.length,0,'the plot remains in the rear mirror');
lane(508);
assert.equal(scene.children.length,1);
const returned=scene.children[0];
assert.equal(returned.position.x,town.house.x);
assert.equal(returned.children.length,4,'shared timber, roof, brick and glazing draws');
const paneNormals=returned.children.find(m=>m.material===kit.townGlass).geometry.attributes.normal;
assert.equal(paneNormals.count,3*24+12*4,'lower panes and the door');
assert.ok(new Set(Array.from({length:paneNormals.count},(_,i)=>paneNormals.getY(i))).size>10);
const trim=returned.children.find(m=>m.material.vertexColors).geometry;
const topSash=trim.attributes.color;
for(let i=topSash.count-24;i<topSash.count;i+=4)assert.ok(topSash.getZ(i)>topSash.getZ(i+2)*4);
for(const x of [0,-3,-6.6])assert.ok(surface(returned,returned.position.y,x,5.7)<1.5);
const vertex=new Vector3(),vertices=trim.attributes.position;
for(let i=0;i<vertices.count;i++){
  if(vertices.getZ(i)<4.4)continue;
  vertex.fromBufferAttribute(vertices,i).applyMatrix4(returned.matrixWorld);
  const q=county.nearest(vertex.x,vertex.z,{radius:24});
  assert.ok(q.distance>q.width/2+3,'cottage path reaches shoulder');
}
for(const side of [-1,1]){
  const front=x=>surface(returned,returned.position.y,x*side,4.3,[0,0,-1]);
  assert.ok(front(2.83)>front(3.75)+.12,'recessed cottage glazing');
}
// The pitched roof and sill must clear the bank and road even after
// turning the facade. Check the high rear and the low roadside corners.
for(const x of [-5.53,5.53])for(const z of [-3.9,3.9]){
  const corner=returned.localToWorld(new Vector3(x,4.1,z));
  assert.ok(corner.y>world.groundHeightAt(corner.x,corner.z)+.4);
  const lane=county.nearest(corner.x,corner.z,{radius:24});
  assert.ok(lane.distance>lane.width/2+3);
}
for(let i=508;i>=428;i-=.5){
  lane(i,-1);
  assert.equal(scene.children[0],returned);
}
pass.dispose();memory.dispose();
assert.equal(scene.children.length,0);
// Resume the same slot on the other side of the trees. The restored
// geometry persists through another forward pass without repeating lines.
memory=createDirector({flags,storage});
assert.equal(memory.state.variants.house,true);
pass=createPlaces({world,scene,flags,camera,cockpit:{cabin,mirrors}});
pass.setStory(memory.state);
for(let i=428;i<=475;i+=.5){
  lane(i);
  assert.equal(scene.children.length,1);
  assert.equal(scene.children[0].position.x,town.house.x);
  assert.notEqual(memory.state.sequence?.key,'house');
}
const replay=scene.children[0].children.find(m=>m.material.vertexColors);
assert.deepEqual(replay.geometry.attributes.position.array,vertices.array);
pass.dispose();memory.dispose();
assert.equal(scene.children.length,0);
console.log('Greyhaven empty plot, mirror hold, reverse and saved forward return passed');
delete globalThis.document;
delete globalThis.Image;

if(process.argv.includes('--bench')){
  // Isolate the survey on a warm continuous opening drive. Geometry and
  // the scene are omitted so the legacy and V6 samples measure the same
  // work per frame. Do not read CPU times here as in-game FPS.
  const frames=[];
  for(let i=1;i<points.length&&points[i].metres<14000;i++){
    const p=points[i-1],q=points[i],gap=q.metres-p.metres;
    const heading=Math.atan2(p.x-q.x,p.z-q.z);
    for(let d=0;d<gap;d+=55/3.6/60){
      frames.push({speed:55/3.6,dt:1/60,heading,position:{
        x:p.x+(q.x-p.x)*d/gap-1.8*Math.cos(heading),
        y:p.y+(q.y-p.y)*d/gap+.055,
        z:p.z+(q.z-p.z)*d/gap+1.8*Math.sin(heading)
      }});
    }
  }
  const results=[[],[]];
  for(let run=0;run<4;run++)for(const k of run%2?[1,0]:[0,1]){
    const probe=createPlaces({world,flags:{v6:!!k}});
    for(const f of frames){
      const t=performance.now();probe.update(f);
      if(run)results[k].push((performance.now()-t)*1000);
    }
    probe.dispose();
  }
  for(const [k,samples] of results.entries()){
    samples.sort((a,b)=>a-b);
    const percentile=p=>Number(samples[Math.floor(samples.length*p)].toFixed(2));
    console.log({v6:!!k,samples:samples.length,unit:'microseconds',p50:percentile(.5),p95:percentile(.95),p99:percentile(.99)});
  }
}

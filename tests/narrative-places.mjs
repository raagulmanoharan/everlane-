import assert from 'node:assert/strict';
import {Group,MeshStandardMaterial} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {coastDistance} from '../src/county-coast.js';
import {vergeWalls} from '../src/road-corridor.js';
import {deckRailQuads,receivingCell} from '../src/authored-road-surfaces.js';
import {buildAuthoredApproaches} from '../src/authored-approaches.js';
import {createPlaces,safeDoorPath} from '../src/narrative/places.js';
import {roadStation} from '../src/narrative/turnouts.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const off=createPlaces({world,flags:{narrative:false}});
assert.equal(off.sites.size,0);
assert.equal(world.narrativeBays,undefined);
assert.deepEqual(off.update({}),{});
off.dispose();
const raw=county.roadCell('greywater-coast/part-88-2',36);
const ordinary=receivingCell(world,raw);
assert.equal(ordinary.turnout,undefined);
const places=createPlaces({world});
const survey=(p,d=p.yaw,speed=13)=>places.update({position:p,heading:d,dt:.25,speed});
const panel=(id,i)=>receivingCell(world,county.roadCell(id,i));

function barrier(cell,k){
  if(cell.rails[k])return deckRailQuads(cell)[k&&cell.rails[0]?1:0];
  return vergeWalls(world,cell).find(v=>v.side===k)?.face;
}

// Static sight from a driver 1.37 m above the running surface to a coat
// chest, checking terrain every metre and the actual tops of raised beams.
function sight(seat,person,n){
  const dx=person.x-seat.x,dz=person.z-seat.z,eye=seat.y+1.37,dy=person.y+1.29-eye;
  const dist=Math.hypot(dx,dz);
  let gap=Infinity;
  for(let i=0;i<dist;i++){
    const t=i/dist;
    gap=Math.min(gap,eye+t*dy-world.groundHeightAt(seat.x+t*dx,seat.z+t*dz));
  }
  for(let i=Math.min(n,person.index);i<Math.max(n,person.index);i++){
    const cell=panel(person.road,i);
    for(const k of [0,1]){
      const beam=barrier(cell,k);
      if(!beam)continue;
      const [,a,,b]=beam;
      const u=b[0]-a[0],v=b[2]-a[2],det=dx*v-dz*u;
      const f=((a[0]-seat.x)*v-(a[2]-seat.z)*u)/det;
      const m=((a[0]-seat.x)*dz-(a[2]-seat.z)*dx)/det;
      if(f<0||f>1||m<0||m>1)continue;
      gap=Math.min(gap,eye+f*dy-a[1]-m*(b[1]-a[1]));
    }
  }
  return gap;
}

assert.equal(places.sites.size,60);
let steel=0,walls=0,shortest=Infinity;
for(const site of places.sites.values()){
  const {road,index,direction:d,id,heading,stop,retreat}=site;
  const r=county.roads.get(road),edge=r.width*.5,k=d===1?0:1;
  const at=(i,left=0)=>roadStation(county,road,index-d*i,d,edge+left);
  const atStop={...stop,heading};
  assert.equal(survey(stop,heading,0).site.id,id);
  assert.equal(world.driveSurfaceAt(site.x,site.z),null,id);
  for(const point of [site,retreat]){
    assert.ok(!world.waterAt(point.x,point.z));
    assert.ok(safeDoorPath(world,atStop,point),id);
  }
  assert.equal(safeDoorPath(world,atStop,null),true,id);
  assert.equal(safeDoorPath(world,{...at(0,-1.7),heading},site),true,id+' lane');
  assert.equal(safeDoorPath(world,{...atStop,heading:heading+Math.PI},site),false);
  assert.equal(safeDoorPath(world,{...at(0,-edge),heading},site),false);
  assert.equal(safeDoorPath(world,{...atStop,y:stop.y+3},site),false);
  assert.equal(safeDoorPath(world,atStop,at(0,6.5)),false,id+' far side of barrier');
  const mask=world.narrativeBays.growthClearance(Math.round(site.x/64)*64,Math.round(site.z/64)*64);
  assert.ok(mask(site.x,site.z)<.15&&mask(retreat.x,retreat.z)<.15&&mask(stop.x,stop.z)<.15);
  assert.ok(mask(at(0,8).x,at(0,8).z)>2);
  let furthest=0;
  for(let i=2;i<94;i++){
    const p=at(i,-1.7);
    if(!p||Math.abs(p.s-stop.s)>455)break;
    const offer=survey(p).site;
    if(offer?.id===id)furthest=Math.max(furthest,offer.distance);
  }
  assert.ok(furthest>165,id+' stopping distance '+furthest);
  shortest=Math.min(shortest,furthest);
  const gap=sight(at(7,-1.7),site,index-d*7);
  assert.ok(gap>.1,id+' constricted at seven stations');
  if(id==='greywater')assert.ok(sight(at(13,-1.7),site,index-13)>.65);
  let prev;
  const center=panel(road,index),type=center.rails[k]?'rail':barrier(center,k)?'wall':'open';
  if(type==='rail')steel++;
  if(type==='wall')walls++;
  for(let i=index-6;i<=index+5;i++){
    const cell=panel(road,i),beam=barrier(cell,k);
    if(cell.turnout){
      assert.equal(cell.rails[k]?'rail':beam?'wall':'open',type,id);
      assert.equal(cell.pavement.at(-1),cell.turnout.apron);
      for(const end of [0,1]){
        const a=cell.points[k+2*end];
        assert.ok(cell.turnout.apron.includes(a),'shares the actual asphalt endpoint');
        if(beam){
          const b=beam[2*end];
          const setback=Math.hypot(a[0]-b[0],a[2]-b[2]);
          assert.ok(setback<=5.26,id+' remains on graded shelf');
          assert.ok(!world.waterAt(b[0],b[2]));
          if(i===index)assert.ok(setback>5.23,id+' standing space');
        }
      }
      if(prev&&beam)for(let j=0;j<2;j++){
        const a=prev[j+2],b=beam[j];
        assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<.002,id+' joined barriers');
      }
    }
    prev=beam;
  }
}

// Materialize the visual tile, including merged batches and finish charts.
// A renderer cannot silently retain the old unflared steel collision line.
const names=['asphalt','concrete','verge','metal','paint','centerPaint','reflector','branch','gravel','dirt','terminal','beam','wall','wood'];
const m=Object.fromEntries(names.map(name=>[name,new MeshStandardMaterial({name})]));
Object.assign(world,{pavements:{asphalt:m.asphalt,concrete:m.concrete},vergeMaterial:m.verge,roadsideMetal:m.metal,
  guardrailMaterial:m.beam,paintMaterial:m.paint,centerPaintMaterial:m.centerPaint,roadsideReflector:m.reflector,
  branchMaterial:m.branch,roadMaterial:m.asphalt,journeyGravel:m.gravel,journeyDirt:m.dirt,
  terminalRoadMaterial:m.terminal,wallMaterial:m.wall,buildingKit:{wood:m.wood}});
for(const id of ['greywater','salt-marsh','old-growth']){
  const {road,index,direction}=places.site(id),cell=panel(road,index),beam=barrier(cell,direction===1?0:1);
  const ox=Math.round(cell.center.x/64)*64,oz=Math.round(cell.center.z/64)*64;
  const group=new Group();group.userData.ownedGeometries=[];
  for(const _ of buildAuthoredApproaches(world,group,ox,oz)){}
  const material=cell.surface==='dirt'?m.wood:cell.railPoints?m.beam:m.wall;
  const contains=(g,point,tolerance)=>{
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i)+ox-point[0],p.getZ(i)+oz-point[2])<tolerance)return true;
    return false;
  };
  const finish=group.children.find(c=>c.material===m.terminal)?.geometry;
  assert.ok(finish?.attributes.roadFinish,id);
  for(const corner of cell.turnout.apron)assert.ok(contains(finish,corner,.003),id);
  const wear=finish.attributes.roadFinish;
  let scuffs=0,apron=0,peak=0;
  for(let i=0;i<wear.count;i++){
    if(wear.getX(i)===1){
      const opacity=wear.getY(i);
      assert.ok(opacity>=0&&opacity<.7,'no solid black strip across the turf');
      peak=Math.max(peak,opacity);scuffs++;
    }else{
      assert.equal(wear.getY(i),1,'structural apron remains opaque');
      apron++;
    }
  }
  assert.ok(apron>0&&scuffs===97&&peak>.42,id+' coverage survives batching');
  assert.ok(group.children.some(c=>c.material===material&&contains(c.geometry,beam[0],.09)),id);
  for(const g of group.userData.ownedGeometries)g.dispose();
}
for(const mat of Object.values(m))mat.dispose();

// Crest approach. The 21 western test rays are blocked all the way to
// the rendering horizon before the junction. This does not model weather.
for(const i of [42,30,16,5,2]){
  const p=roadStation(county,'coast-feeder-88',i,-1);
  assert.ok(survey(p).seaApproach);
  assert.equal(survey(p,p.yaw+Math.PI).seaApproach,null);
  for(let a=-1.25;a<=1.25;a+=.125){
    let minimum=Infinity;
    for(let d=10;d<=490;d+=9){
      const x=p.x-d*Math.cos(a),z=p.z+d*Math.sin(a);
      minimum=Math.min(minimum,(p.y+1.4-world.groundHeightAt(x,z))/d);
      if(minimum<=.001)break;
      assert.ok(coastDistance(x,z)>=-8||(p.y+1.4)/d>=minimum,'sea still hidden at '+i);
    }
  }
}
for(const d of [1,-1]){
  const pass=roadStation(county,'greywater-coast/part-85-1',36,d);
  assert.equal(survey(pass).seaApproach,'greywater-coast/part-85-1');
}
places.dispose();
assert.equal(receivingCell(world,raw),ordinary);
assert.equal(world.narrativeBays,undefined);
console.log('Passenger environment',{steel,walls,open:places.sites.size-steel-walls,shortest});

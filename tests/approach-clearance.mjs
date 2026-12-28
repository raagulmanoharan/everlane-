// Sample the actual flared faces, not a constant-width offset from the
// centreline. An apron can begin a whole panel before its nominal station.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
import {roadCells} from '../src/destination-road-network.js';
import {receivingCell} from '../src/authored-road-surfaces.js';
import {roadHeightOn,roadIntersection,roadPolygon,polygonArea} from '../src/road-paving.js';
import {getBarrierCells} from '../src/roadside.js';
import {vergeWalls} from '../src/road-corridor.js';
import {arrivalPlans,islandEdges} from '../src/site-arrivals.js';
import {drivingStops} from '../src/map-destinations.js';
import {createFreeField} from '../src/narrative/places.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {journeyFixtures} from '../src/journey-fixtures.js';

const county=readAtlas();
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county),
  stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,
  surfaceUniforms:{surfaceWetness:{value:0},surfaceSnow:{value:0}}
});
const brush=new Proxy({}, {get:(o,k)=>o[k]||(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>brush})};
const renderer=createAuthoredDiscoveryRenderer(world);
const field=createFreeField(world,new THREE.Scene());
const plans=world.authored().all(),stops=drivingStops(world,plans);
let beams=0,boxes=0,yards=0,mouths=0;

// Test the thickness of actual collision boxes and the visual-only
// attachments, including ones left behind after a support was rejected.
function fixture(plan,roads,box){
  const {center:[x,y,z],halfExtents:[w,h,d],rotationY=0}=box;
  if(y+h<.18)return;
  const pos=sitePoint(plan,x,z),floor=box.fixture?world.groundHeightAt(pos.x,pos.z):plan.y;
  const cos=Math.cos(rotationY),sin=Math.sin(rotationY),radius=Math.hypot(w,d)+13;
  const footprint=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>{
    const q=sitePoint(plan,x+u*cos+v*sin,z-u*sin+v*cos);
    return [q.x,floor+y,q.z];
  });
  function check(cell){
    if(Math.abs(cell.center.x-pos.x)>radius||Math.abs(cell.center.z-pos.z)>radius)return;
    const level=cell.center.y-floor;
    if(y-h>level+1.9||y+h<level+.18)return;
    const hit=roadIntersection(footprint,roadPolygon(cell));
    assert(Math.abs(polygonArea(hit))<.001,plan.id+' '+[x,z]+' encroaches on '+cell.id);
  }
  roads.forEach(check);
  county.cellsNear(pos.x,pos.z,radius).forEach(check);
  boxes++;
}

function beam(a,b,roads,owner){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.25);
  for(const cell of roads){
    if(owner.edge===cell.edge||Math.abs(cell.center.x-a[0])>36||Math.abs(cell.center.z-a[2])>36)continue;
    for(let i=0;i<=n;i++){
      const q=a.map((x,k)=>x+(b[k]-x)*i/n);
      const y=roadHeightOn(cell,q);
      if(y===null||Math.abs(y-q[1])>1.8)continue;
      // A shared edge is intentional. A beam in the interior is not.
      const delta=.002;
      const interior=[[delta,0],[-delta,0],[0,delta],[0,-delta]]
        .every(([u,v])=>roadHeightOn(cell,[q[0]+u,y,q[2]+v])!==null);
      assert(!interior,owner.id+' obstructs '+cell.id+' at '+q);
    }
  }
  beams++;
}
for(const stop of stops){
  const plan=plans.find(p=>p.id===stop.id),lane=arrivalPlans(world).find(p=>p.id===stop.id);
  const branches=plan?roadCells(plan):lane?.panels??county.cellsNear(stop.x,stop.z,35)
    .filter(c=>c.edge===county.nearest(stop.x,stop.z).edge);
  assert(branches.length,stop.id);
  if(plan){
    if(branches.some(c=>c.edge==='yard'))yards++;
    for(const b of renderer.collidersFor(plan))fixture(plan,branches,b);
    for(const b of journeyFixtures(plan).boxes)fixture(plan,branches,{
      center:[b.x,b.y,b.z],halfExtents:[b.w/2,b.h/2,b.d/2],rotationY:b.angle,fixture:true
    });
  }
  const through=new Map(),trunk=new Set();
  for(const cell of branches){
    const [x,,z]=cell.centers[0];
    for(const c of county.cellsNear(x,z,18))through.set(c.id,receivingCell(world,c));
    if(Math.abs(world.roadCenter(z)-x)<40)
      for(let i=-5;i<=5;i++)trunk.add(Math.floor(z/2)+i);
  }
  for(const i of trunk)for(const q of getBarrierCells(world,i*2,i*2+2))
    beam([q.x0,q.y0,q.z0],[q.x1,q.y1,q.z1],branches,{id:'Highway',edge:'trunk'});
  const all=[...branches,...through.values()];
  for(const c of plan?all:through.values()){
    const test=c.county?branches:all;
    const p=c.railPoints??c.points;
    for(const side of [0,1])if(c.rails[side])beam(p[side],p[side+2],test,c);
    for(const w of vergeWalls(world,c)){
      beam(w.face[0],w.face[2],test,c);
      beam(w.face[1],w.face[3],test,c);
    }
    if(c.arrival)for(const [a,b] of islandEdges(c.arrival)){
      // Room for the 115 mm rear face and both posts, on either side of
      // the divider. The adjoining carriageway can itself have an apron.
      for(const [q,p] of [[a,c.arrival.a],[b,c.arrival.b]]){
        const offset=(q[0]-p.edge[0])*p.nx+(q[2]-p.edge[2])*p.nz;
        assert(offset-p.apron>.12&&p.inner-offset>.12,c.id+' divider post');
      }
      beam(a,b,all,c);
    }
  }
  if(plan?.receivingRoad)for(const j of plan.journey.junctions){
    const near=[...through.values()].filter(c=>c.edge===plan.receivingRoad.id&&
      Math.hypot(c.center.x-j.x,c.center.z-j.z)<12&&c.branchSide!==undefined);
    assert(near.length&&near.every(c=>!c.rails[c.branchSide]),stop.id+' '+j.edge+' opening');
    mouths++;
  }
}
// The first flared panel is 13 m before the centre-line turn. Remove its
// inside rail only, retain the outer shoulder and both rails one cell back.
const coast=i=>receivingCell(world,county.roadCell('belt--24-5',i));
assert.deepEqual(coast(414).rails,[true,true]);
assert.deepEqual(coast(415).rails,[false,true]);
assert.equal(coast(415).branchSide,0);
assert.equal(mouths,22);
assert.equal(stops.length,19);
assert.equal(yards,7);
console.log({stops:stops.length,mouths,yards,beams,boxes});
renderer.dispose();field.dispose();texture.dispose();

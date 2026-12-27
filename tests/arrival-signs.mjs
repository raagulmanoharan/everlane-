// Use the selected release through the runtime planner. This includes the two
// engineered headland routes and the parking apron at Return Crossing.
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {COCKPIT_VIEW,createDrivingCameras} from '../src/cameras.js';
import {sitePoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {localRoadPoint,roadSurfaceCandidates} from '../src/destination-road-network.js';
import {journeyWayfinding} from '../src/journey-wayfinding.js';
import {wayfindingArrowPath} from '../src/wayfinding-arrow.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const car=new Group(),camera=new PerspectiveCamera(COCKPIT_VIEW.fov,16/9,.095,48000);
// Cabin-space eye offset measured from the settled car at Lantern Quay.
const cameras=createDrivingCameras(camera,world,{driverEye:new Vector3(.40,1.28,-.15)});
let boards=0,bays=0,turns=0,minAdvance=Infinity,minPostGap=Infinity;

// Project through the normal forward view. For a reverse approach to the
// Baths, the car is still on the exit road before it reaches the campus seam.
function fromRoad(plan,edge,s,travel){
  if(s>edge.length){
    s-=edge.length;
    edge=plan.journey.edges.find(e=>e.from===edge.to);
  }
  const q=sampleJourney(plan,edge.id,s/edge.length),v=sitePoint(plan,q.x,q.z);
  car.position.set(v.x,q.y+.055,v.z);
  car.rotation.y=plan.angle+Math.atan2(-q.tx*travel,-q.tz*travel);
  cameras.reset();
  cameras.update(0,car,car.position,0,COCKPIT_VIEW.pitch,edge.targetSpeed);
  camera.updateMatrixWorld(true);
}

for(const p of world.authored().all()){
  const signs=journeyWayfinding(world,p),edges=p.journey.edges;
  assert.equal(signs.length,new Set(signs.map(s=>s.id)).size,p.id);
  assert(signs.length<=24,p.id);
  for(const sign of signs){
    boards++;
    for(const face of sign.faces){
      assert(face.title&&face.subtitle&&face.footer&&face.arrow,sign.id);
      wayfindingArrowPath(face.arrow,0,0,1);
    }
    if(!Number.isFinite(sign.s))continue;
    const q=localRoadPoint(p,sign.x,sign.z);
    const gap=Math.min(...roadSurfaceCandidates(p,q.x,q.z).map(r=>r.distance-r.width/2));
    minPostGap=Math.min(minPostGap,gap);
    assert(gap>=1,sign.id+' post in traffic');
    if(sign.role!=='junction-guide')continue;
    const edge=edges.find(e=>e.id===sign.edge);
    const aim=sampleJourney(p,edge.id,sign.target.s/edge.length);
    const target=sitePoint(p,aim.x,aim.z);
    fromRoad(p,edge,sign.s,1);
    const screen=new Vector3(target.x,aim.y,target.z).project(camera);
    const arrow=sign.faces[0].arrow;
    if(arrow==='↑'){
      assert(Math.abs(screen.x)<.36,sign.id+' unmarked bend');
    }else{
      assert.equal(arrow,screen.x>0?'→':'←',sign.id+' through direction');
      turns++;
    }
  }
  if(p.id==='sad_hill'){
    assert(signs.some(s=>s.role==='view-guide'&&s.edge==='main'));
    assert(!signs.some(s=>s.edge==='photo'||s.edge==='campus'));
    continue;
  }
  const branches=edges.filter(e=>e.role==='view'||e.role==='return-apron');
  assert(branches.some(e=>e.id==='photo'),p.id);
  for(const branch of branches){
    const incoming=signs.find(s=>s.role==='optional'&&s.target.edge===branch.id);
    assert(incoming,p.id+'/'+branch.id);
    const edge=edges.find(e=>e.id===incoming.edge);
    const fork=edge.connections.find(c=>c.node===branch.from);
    assert(fork,incoming.id+' must be on the road leading to the bay');
    const opposite=signs.find(s=>s.edge===edge.id&&s.s>fork.s&&s.faces[1].title===incoming.faces[0].title);
    assert(opposite,incoming.id+' needs a reverse approach');
    const at=branch.points.at(-1),end=sitePoint(p,at.x,at.z);
    for(const [sign,dir] of [[incoming,1],[opposite,-1]]){
      const lead=dir*(fork.s-sign.s);
      minAdvance=Math.min(minAdvance,lead);
      assert(lead>branch.width/2+4,sign.id+' must precede the opening');
      fromRoad(p,edge,sign.s-dir*15,dir);
      const board=new Vector3(sign.x,world.groundHeightAt(sign.x,sign.z)+2.2,sign.z);
      const normal=new Vector3(Math.sin(sign.heading),0,Math.cos(sign.heading));
      const alignment=normal.dot(camera.position.clone().sub(board).normalize());
      assert(alignment*dir>.5,sign.id+' edge-on');
      for(const side of [-1,1])for(const height of [-.525,.525]){
        const pos=board.clone().add(new Vector3(normal.z*1.2*side,height,-normal.x*1.2*side)).project(camera);
        assert(Math.abs(pos.x)<1&&Math.abs(pos.y)<1&&Math.abs(pos.z)<1,sign.id+' out of frame');
      }
      for(let i=1;i<10;i++){
        const point=camera.position.clone().lerp(board,i/10);
        assert(world.groundHeightAt(point.x,point.z)<point.y,sign.id+' hidden by a rise');
      }
      const face=sign.faces[alignment>0?0:1];
      assert.match(face.subtitle,/DEAD END/);
      if(p.id==='last_mile_overlook'){
        assert.match(face.subtitle,/ROADSIDE STOP/);
        assert.doesNotMatch(face.title+' '+face.subtitle,/PARKING/);
      }else assert.match(face.title+' '+face.subtitle,/PARKING/);
      fromRoad(p,edge,fork.s,dir);
      const local=car.worldToLocal(new Vector3(end.x,at.y,end.z));
      assert.equal(face.arrow,local.x>0?'→':'←',sign.id+' bay on wrong side');
    }
    bays++;
  }
}
assert.equal(bays,13);
assert(turns>0);
console.log({boards,bays,turns,minAdvance,minPostGap});

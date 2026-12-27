// Run via node tests/arrival-campus.mjs --stops. The separate Return Crossing
// test already drives that entire parking manoeuvre in both directions.
import assert from 'node:assert/strict';
import {Box3,Matrix4,Triangle,Vector3} from 'three';
import {roadSurfaceCandidates} from '../src/destination-road-network.js';
import {sitePoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {roadContactSurface} from '../src/road-endings.js';
import {createPhysics} from '../src/physics.js';

// Inspect the built campus mesh too. Some posts and door leaves have no
// individual rigid body. Project the straight spur into a local driving frame.
function intrusions(group,origin,end){
  group.updateMatrixWorld(true);
  const {x,z,tx,tz}=origin,local=new Matrix4().set(
    tz,0,-tx,tx*z-tz*x, 0,1,0,0, tx,0,tz,-tx*x-tz*z, 0,0,0,1
  ).multiply(group.matrixWorld.clone().invert());
  const swept=new Box3(new Vector3(-1.25,.2,0),new Vector3(1.25,2.1,end));
  const matrix=new Matrix4(),instance=new Matrix4(),triangle=new Triangle();
  let count=0,first;
  group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const {index,attributes:{position}}=mesh.geometry;
    for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
      matrix.multiplyMatrices(local,mesh.matrixWorld);
      if(mesh.isInstancedMesh){mesh.getMatrixAt(i,instance);matrix.multiply(instance);}
      const vertex=(out,k)=>out.fromBufferAttribute(position,index?index.getX(k):k).applyMatrix4(matrix);
      for(let j=0;j<(index?.count??position.count);j+=3){
        vertex(triangle.a,j);vertex(triangle.b,j+1);vertex(triangle.c,j+2);
        if(!swept.intersectsTriangle(triangle))continue;
        count++;
        first??=triangle.getMidpoint(new Vector3()).toArray().map(round);
      }
    }
  });
  return {count,first};
}

const round=n=>+n.toFixed(3);
export async function inspectStop(world,p,config){
  const j=p.journey,edge=j.edges.find(e=>e.id==='photo');
  assert(edge&&edge.bidirectional);
  const seen=new Set([j.junctions[0].node]);
  for(let i=0;i<j.nodes.length;i++)for(const arc of j.graph.edges){
    if(seen.has(arc.from))seen.add(arc.to);
    if(arc.bidirectional&&seen.has(arc.to))seen.add(arc.from);
  }
  assert(seen.has(edge.to)&&seen.has(j.junctions[1].node),'unreachable parking branch');
  const origin=sampleJourney(p,'photo',0);
  const [halfWidth,,halfLength]=config.chassisHalfExtents;
  // Stop with both axles on the actual road mesh, allowing a small nose
  // overhang. Check the whole straight spur and the two tyre tracks.
  const q=sampleJourney(p,'photo',1-1.8/edge.length);
  const point=(v,l=0,s=0)=>({x:v.x+v.tx*s+v.tz*l,z:v.z+v.tz*s-v.tx*l});
  let gap=0,wet=0,missing=0,margin=Infinity;
  for(let i=0,n=Math.ceil(edge.length*2);i<=n;i++){
    const v=sampleJourney(p,'photo',i/n);
    assert(Math.hypot(origin.tx-v.tx,origin.tz-v.tz)<.001,'a curved spur needs a swept path');
    for(const lateral of [-.82,0,.82]){
      const a=point(v,lateral),{x,z}=sitePoint(p,a.x,a.z);
      gap=Math.max(gap,Math.abs(world.groundHeightAt(x,z)-v.y));
      if(world.waterAt(x,z))wet++;
      if(Math.abs((world.driveSurfaceAt(x,z,v.y+.9)?.surfaceY??Infinity)-v.y-.055)>.08)missing++;
    }
  }
  for(const l of [-halfWidth,halfWidth])for(const s of [-halfLength,halfLength]){
    const a=point(q,l,s);
    for(const lane of roadSurfaceCandidates(p,a.x,a.z))
      if(j.primaryItinerary.some(v=>v.edge===lane.edge))margin=Math.min(margin,lane.distance-lane.width/2);
  }
  const mesh=intrusions(world.authoredRenderer.build(p),origin,q.s+halfLength);
  const {x,z}=sitePoint(p,q.x,q.z),yaw=Math.atan2(-q.tx,-q.tz)+p.angle;
  const car=await createPhysics(world,x,z,config,{deferRecovery:true});
  let impacts=0,scrapes=0;
  try{
    car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    for(let i=0;i<120;i++){
      car.step(1/60,new Set(['handbrake']));
      const a=car.audioState();
      impacts+=a.impacts.length;
      if(a.scrape.speed>0)scrapes++;
    }
    const pos=car.body.translation(),drift=Math.hypot(pos.x-x,pos.z-z);
    const grounded=car.wheelState().wheels.filter(w=>w.contact).length;
    const edgeOnly=margin<=0;
    const passed=(!edgeOnly||p.id==='last_mile_overlook')&&
      gap<.08&&!wet&&!missing&&!mesh.count&&!impacts&&!scrapes&&drift<.2&&grounded===4&&
      !car.recovery.pending&&!car.recovery.count;
    return {passed,edgeOnly,length:round(edge.length),surface:roadContactSurface(edge,q.s),margin:round(margin),
      gap:round(gap),wet,missing,mesh,grounded,drift:round(drift),impacts,scrapes};
  }finally{car.dispose();}
}

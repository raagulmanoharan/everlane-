import {traceDrive} from './arrival-trace.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyDriver} from '../tools/world/drive-vehicle.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {World} from '../src/world.js';
import {ROAD_SHOULDER,vergeWalls} from '../src/road-corridor.js';
import {ROAD_SITE_ANCHORS,FIRE_HALL_SOLIDS} from '../src/road-site-anchors.js';
import {avenueAt} from '../src/crosstown.js';
import {sampleCountyRoad} from '../src/county-interchanges.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,size:64,route:createCountyRoute(county)
});
const surface=world.surfaceContext();
assert.equal(new Set(ROAD_SITE_ANCHORS.map(a=>a.id)).size,6);
for(const {id,x,y,z,yaw,foundation=0} of ROAD_SITE_ANCHORS){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const file=gunzipSync(readFileSync(new URL('../public/assets/site-design/'+id+'.glb.gz',import.meta.url)));
  const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'');
  assert.equal(scene.children.length,1);
  const mesh=scene.children[0].geometry;
  mesh.computeBoundingBox();
  const {min,max}=mesh.boundingBox;
  const count=mesh.index.count/3;
  assert(count>0 && count<8000,id+' triangle budget');
  assert(surface.excludes(x,z,{height:12}),id+' tree overlap');
  const gap=surface.clearance(x,z,{height:0,includeSupports:false});
  assert(gap>0,id+' vegetation mask leaked into the terrain material');
  // The front points into the road. Project the full exported envelope
  // into the live road survey, including bends near the corners.
  const road=county.nearest(x,z,{radius:80});
  assert((road.worldX-x)*c-(road.worldZ-z)*s<0,id+' faces away');
  let clearance=Infinity;
  for(let i=0;i<=10;i++)for(let j=0;j<=16;j++){
    const u=min.x+(max.x-min.x)*i/10,v=min.z+(max.z-min.z)*j/16;
    const q=county.nearest(x+u*c+v*s,z-u*s+v*c,{radius:80});
    clearance=Math.min(clearance,q.distance-q.width/2);
  }
  if(id==='dunwich'){
    assert(clearance>1.5 && min.y+y-road.surfaceY>4.1,'clock must clear the footway');
  }else{
    assert(clearance>ROAD_SHOULDER+3,id+' approaches the shoulder');
    assert(Math.abs(y-foundation-world.groundHeightAt(x,z))<.01,id+' foundation survey changed');
    if(id==='high-pass'){
      const doorstep=y-.876-world.groundHeightAt(x-3.16*c,z+3.16*s);
      assert(doorstep>.08&&doorstep<.24,'snow bank buries the door or leaves the tread suspended');
    }
    if(id!=='crosstown'){
      const cell=county.roadCell(road.edge,road.index-road.road.start);
      const side=id==='west-reach'?1:0;
      assert(cell.rails[side]||vergeWalls(world,cell).some(w=>w.side===side),id+' lost roadside protection');
    }
  }
  let roots=0;
  for(let i=Math.floor((x+22)/64);i<=Math.floor((x+42)/64);i++){
    for(let j=Math.floor((z+22)/64);j<=Math.floor((z+42)/64);j++){
      for(const tree of world.treesAt(i,j)){
        const dx=tree.wx-x,dz=tree.wz-z,u=dx*c-dz*s,v=dx*s+dz*c;
        assert(u<min.x || u>max.x || v<min.z || v>max.z,id+' intersects '+tree.id);
        roots++;
      }
    }
  }
  console.log(id,{triangles:count,clearance:clearance.toFixed(2),roots});
}

assert.equal(FIRE_HALL_SOLIDS.length,2);
for(const {x,z,y,rotationY:t,halfExtents:[w,h,d]} of FIRE_HALL_SOLIDS){
  for(const u of [-w,0,w])for(const v of [-d,0,d]){
    const a=x+u*Math.cos(t)+v*Math.sin(t),b=z-u*Math.sin(t)+v*Math.cos(t);
    assert(y-h<world.groundHeightAt(a,b),'floating fire station collider');
    assert(!county.excludes(a,b,ROAD_SHOULDER+3),'fire station blocks verge');
  }
}
const drive=createCountyDriver(world);
for(const dir of [1,-1]){
  const lane=Array.from({length:61},(_,i)=>{
    const p=avenueAt(county,530+dir*(i*2-60));
    return {x:p.x+dir*p.tz*1.925,z:p.z-dir*p.tx*1.925,y:p.y,width:7.7};
  });
  const trace=traceDrive('crosstown',dir);
  const report=await drive('Crosstown fire hall '+dir,lane,45/3.6,{trackImpacts:true,onStep:trace?.step});
  trace?.write();
  assert(report.completed && !report.recoveries && !report.strikes.impacts && !report.strikes.scrapeTicks);
  console.log('Crosstown',dir,report.strikes);
}

// Centre each two-way run on the structure itself. The map drops are
// deliberately placed a little earlier, so they give a weaker sight test.
for(const [id,roadId,s] of [
  ['high-pass','regional-148/part-1-1',953.76],
  ['west-reach','cross-4-5/part-1-2',1221.35],
  ['dunwich','dunwich:east:8/part-8-2',72.65],
  ['sound','peninsula-sound',164.97],
  ['crescent','peninsula-crescent',209.96]
]){
  const road=county.roads.get(roadId);
  const start=Math.max(0,Math.min(road.length-120,s-60));
  for(const dir of [1,-1]){
    const lane=Array.from({length:61},(_,i)=>{
      const p=sampleCountyRoad(county,road,start+60+dir*(i*2-60));
      const offset=dir*Math.min(1.85,road.width/4);
      return {x:p.x+offset*p.tz,z:p.z-offset*p.tx,y:p.y,width:road.width};
    });
    const trace=id==='dunwich'?traceDrive(id,dir):undefined;
    const report=await drive(id+' '+dir,lane,45/3.6,{trackImpacts:true,onStep:trace?.step});
    trace?.write();
    assert(report.length>115&&report.completed&&!report.recoveries&&!report.strikes.impacts&&!report.strikes.scrapeTicks,id);
  }
}

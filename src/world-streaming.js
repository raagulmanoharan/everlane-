import {updateGrass} from 'three.terrain.js';
import {GRASS_CULL} from './grass-cover.js';
import {chunkWindow} from './streaming.js';
import {localPoint,sitePoint} from './authored-sites.js';
import {sampleJourney,nearestJourney} from './authored-journeys.js';

// World methods delegate here to keep scheduling separate from geometry and
// placement. Calls into the world remain virtual, including test replacements.
function removeChunk(world,key,chunk){
  world.release(chunk);
  world.chunks.delete(key);
  // Fixture and audio caches key off the same membership revision.
  world.streamRevision++;
}

function updateCoverage(world,cx,cz){
  world.nearCoverageData.fill(0);
  world.nearCoverageOrigin.set(cx-world.retentionRadius,cz-world.retentionRadius);
  for(const key of world.chunks.keys()){
    const [x,z]=key.split(',').map(Number),ix=x-(cx-world.retentionRadius),iz=z-(cz-world.retentionRadius);
    if(ix>=0&&iz>=0&&ix<world.gridSize&&iz<world.gridSize)world.nearCoverageData[(iz*world.gridSize+ix)*4]=255;
  }
  world.nearCoverage.needsUpdate=true;
}

function updateTreeMembership(world){
  const trees=[];
  for(const chunk of world.chunks.values())trees.push(...chunk.group.userData.trees);
  world.vegetation.setTrees(trees,{pairDetails:!!world.preloading});
  world.residentTreeCount=trees.length;
}

export function preloadWorld(world,position) {
  if(world.boundary().outside(position.x,position.z))return world.state;
  world.preloading=true;
  try{
    world.update(position);
    while(world.chunkJob||world.farJob||world.farRequest||world.streamCursor<world.pendingChunks.length)world.update(position);
  }finally{world.preloading=false;}
  world.backdrop?.update(position,world.weather,true);
  return world.state;
}
export function isWorldReady(world,position,radius=180,{detail=true}={}){
  const plan=chunkWindow(position,{size:world.size,radius:world.radius});
  if(plan.wanted.some(c=>{
    const dx=Math.max(0,Math.abs(c.x*world.size-position.x)-32);
    const dz=Math.max(0,Math.abs(c.z*world.size-position.z)-32);
    return Math.hypot(dx,dz)<radius&&!world.chunks.has(c.key);
  }))return false;
  if(detail)for(const record of world.vegetation.records.values()){
    if(Math.hypot(record.t.wx-position.x,record.t.wz-position.z)<100&&!record.full&&!world.vegetation.error)return false;
  }
  return true;
}
export function prioritizeJourney(world,tiles,position){
  for(const p of world.authored().near(position.z,20)){
    const local=localPoint(p,position.x,position.z),q=nearestJourney(p,local.x,local.z);
    if(!q||q.distance>18)continue;
    const edge=p.journey.edges.find(e=>e.id===q.edge),last=world.lastJourneySample;
    const direction=last?.id===p.id&&last.edge===q.edge&&Math.abs(q.s-last.s)>1?Math.sign(q.s-last.s):(last?.direction||1);
    world.lastJourneySample={id:p.id,edge:q.edge,s:q.s,direction};
    const targets=[80,155].map(d=>sampleJourney(p,q.edge,(q.s+direction*d)/edge.length)).map(t=>sitePoint(p,t.x,t.z));
    for(const tile of tiles){
      const x=tile.x*64,z=tile.z*64;
      tile.distance=Math.min(tile.distance,Math.min(...targets.map(t=>((x-t.x)**2+(z-t.z)**2)/4096))+4);
    }
    tiles.sort((a,b)=>a.distance-b.distance||a.z-b.z||a.x-b.x);
    break;
  }
  return tiles;
}
export function updateWorld(world,position,{recovery=false}={}) {
  if(world.boundary().outside(position.x,position.z))return;
  world.discoverySilhouettes?.update(position);
  world.lastPosition.copy(position);
  world.vegetation.anchor.copy(position);world.vegetation.setVehicle(position);
  world.grassViewer.value.copy(position);
  world.undergrowth?.update(position,world.weather);world.surfaceDetails?.update(position);
  const time=world.weather.elapsed??performance.now()/1000;
  updateGrass(world.grass,time);
  const cx=Math.floor((position.x+world.size/2)/world.size),cz=Math.floor((position.z+world.size/2)/world.size);
  const cell=`${cx},${cz}`;
  let coverageDirty=false,membershipDirty=false;
  // Smooth per-frame movement so a genuine reversal changes priorities even
  // before the next cell boundary, without reacting to suspension jitter.
  const dz=world.previousStreamZ===undefined?0:position.z-world.previousStreamZ;
  world.previousStreamZ=position.z;world.streamVelocityZ=(world.streamVelocityZ||0)*.8+dz*.2;
  const direction=Math.abs(world.streamVelocityZ)>.035?Math.sign(world.streamVelocityZ):(world.streamDirection||-1);
  const reversed=world.streamDirection!==undefined&&direction!==world.streamDirection;world.streamDirection=direction;
  if(reversed&&cell===world.lastCell&&world.streamCursor<world.pendingChunks.length){
    const plan=chunkWindow(position,{size:world.size,radius:world.radius,direction});
    world.pendingChunks=world.prioritizeJourney(plan.wanted.filter(c=>!world.chunks.has(c.key)),position);world.streamCursor=0;
  }
  if(cell!==world.lastCell){
    world.lastCell=cell;world.updateDistant(cx,cz);
    const plan=chunkWindow(position,{size:world.size,radius:world.radius,direction:world.streamDirection});
    world.targetKeys=new Set(plan.wanted.map(c=>c.key));
    // A one-tile retention band keeps old offscreen detail alive while its
    // replacement reserve is built. Teleports drop only remote obsolete tiles.
    for(const [key,chunk] of world.chunks){
      const [x,z]=key.split(',').map(Number);
      if(Math.abs(x-cx)>world.retentionRadius||Math.abs(z-cz)>world.retentionRadius){
        removeChunk(world,key,chunk);membershipDirty=true;
      }
    }
    for(const key of world.treeCache.keys()){
      const [x,z]=key.split(',').map(Number);
      if(Math.abs(x-cx)>world.retentionRadius+1||Math.abs(z-cz)>world.retentionRadius+1)world.treeCache.delete(key);
    }
    const routeIndex=Math.round((position.z-96)/640);
    for(const i of world.buildingCache.keys())if(Math.abs(i-routeIndex)>3)world.buildingCache.delete(i);
    world.pendingChunks=world.prioritizeJourney(plan.wanted.filter(c=>!world.chunks.has(c.key)),position);
    world.streamCursor=0;coverageDirty=true;
  }
  // Keep a whole chunk until its nearest corner is beyond the grass fade.
  // Width stays fixed while grass settles into the distant ground texture.
  for(const chunk of world.chunks.values()){
    const distance=Math.hypot(chunk.group.position.x-position.x,chunk.group.position.z-position.z);
    const grass=chunk.group.userData.grass;
    if(grass)grass.visible=distance<GRASS_CULL;
    for(const mesh of chunk.group.userData.undergrowthMeshes||[])mesh.visible=distance<188;
  }
  // Work yields inside height sampling, ribbons and grass placement, not just
  // after an entire tile. Only completed tiles are made visible.
  // A black recovery frame has no scene draw; spend that budget preparing
  // the return location without a synchronous preload or a visible stall.
  const nextTile=world.chunkJob||world.pendingChunks[world.streamCursor];
  const missingDistance=nextTile?Math.hypot(nextTile.x*world.size-position.x,nextTile.z*world.size-position.z):Infinity;
  const streamBudget=recovery?12:missingDistance<155?5:missingDistance<215?3.5:2;
  const deadline=world.preloading?Infinity:performance.now()+streamBudget;
  while(performance.now()<deadline){
    if(!world.chunkJob){
      while(world.streamCursor<world.pendingChunks.length&&world.chunks.has(world.pendingChunks[world.streamCursor].key))world.streamCursor++;
      if(world.streamCursor<world.pendingChunks.length){
        const chunk=world.pendingChunks[world.streamCursor++];
        world.chunkJob={...chunk,task:world.buildChunk(chunk.x,chunk.z)};
      }
    }
    if(!world.chunkJob)break;
    const result=world.chunkJob.task.next();
    if(result.done){
      const job=world.chunkJob;world.chunkJob=null;
      if(world.targetKeys.has(job.key)&&!world.chunks.has(job.key)){
        world.scene?.add(result.value.group);
        world.chunks.set(job.key,result.value);
        world.streamRevision++;coverageDirty=true;membershipDirty=true;
      }else world.release(result.value);
    }else if(performance.now()>=deadline){
      break;
    }
  }
  // Keep the previous horizon intact until its complete replacement is ready.
  const farDeadline=world.preloading?Infinity:performance.now()+.6;
  while(performance.now()<farDeadline){
    if(!world.farJob&&world.farRequest){
      world.farJob={task:world.buildDistant(world.farRequest)};world.farRequest=null;
    }
    if(!world.farJob)break;
    const result=world.farJob.task.next();
    if(result.done){
      world.farJob=null;
      const next=result.value;
      if(next.key===world.farCell){
        if(world.farTerrain)world.release({group:world.farTerrain});
        world.farTerrain=next.group;world.scene.add(next.group);
        world.roadSamples.set(next.samples);world.roadRange.set(next.oz-1024,4);world.roadLookup.needsUpdate=true;
      }else world.release(next);
    }
  }
  if(!world.chunkJob&&world.streamCursor===world.pendingChunks.length){
    for(const [key,chunk] of world.chunks){
      if(!world.targetKeys.has(key)){
        removeChunk(world,key,chunk);coverageDirty=true;membershipDirty=true;
      }
    }
  }
  if(coverageDirty)updateCoverage(world,cx,cz);
  if(membershipDirty)updateTreeMembership(world);
  world.vegetation.update(position,time,world.weather);
  world.backdrop?.update(position,world.weather,world.preloading);
  world.forestImpostors?.update(position,world.preloading);
}

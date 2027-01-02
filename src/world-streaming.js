import {nearHill} from './crosstown-street.js';
import {updateGrass} from 'three.terrain.js';
import {tuftProfile} from './groundcover-profile.js';
import {GRASS_CULL,GRASS_FADE} from './grass-cover.js';
import {chunkWindow,openingWindow} from './streaming.js';
import {localPoint,sitePoint} from './authored-sites.js';
import {sampleJourney,nearestJourney} from './authored-journeys.js';
import {roadSurfaceCandidates} from './destination-road-network.js';
import {advanceAuthoredSites,authoredSitesReady} from './authored-site-streaming.js';
import {PHONE_FRAME_MS} from './performance-policy.js';
import {createStreamWorkBudget} from './stream-work-budget.js';

// World methods delegate here to keep scheduling separate from geometry and
// placement. Calls into the world remain virtual, including test replacements.
function removeChunk(world,key,chunk){
  world.release(chunk);
  world.chunks.delete(key);
  // Fixture and audio caches key off the same membership revision.
  world.streamRevision++;
}

// Keep fallback facades, ground and roads live until their replacement is
// complete. A deferred district kit can arrive mid-drive or after relocation.
function needsTile(world,key){
  const chunk=world.chunks.get(key);
  return !chunk||chunk.refreshHill;
}

// Rotate the phone's reserve one-for-one. The extra ring is still available
// for a reversal, without keeping two rows until the entire queue drains.
function retireFarthest(world,position){
  let key,distance=-1;
  for(const [id,chunk] of world.chunks){
    if(world.targetKeys.has(id))continue;
    const p=chunk.group.position;
    const d=(p.x-position.x)**2+(p.z-position.z)**2;
    if(d>distance){distance=d;key=id;}
  }
  if(key!==undefined)removeChunk(world,key,world.chunks.get(key));
}

function updateCoverage(world,cx,cz){
  world.nearCoverageData.fill(0);
  world.nearCoverageOrigin.set(cx-world.retentionRadius,cz-world.retentionRadius);
  for(const key of world.chunks.keys()){
    const [x,z]=key.split(',').map(Number),ix=x-(cx-world.retentionRadius),iz=z-(cz-world.retentionRadius);
    if(ix>=0&&iz>=0&&ix<world.gridSize&&iz<world.gridSize)world.nearCoverageData[(iz*world.gridSize+ix)*4]=255;
  }
  world.nearCoverage.needsUpdate=true;
  world.farTerrain?.userData?.applyCoverage?.(world);
}

function updateTreeMembership(world){
  const trees=[];
  for(const chunk of world.chunks.values())for(const t of chunk.group.userData.trees){
    // On inaccessible slopes the persistent four-view EZ Tree reserve is
    // sufficient. Never ask workers to also build two full tree meshes.
    if(!t.coverOnly||!world.forestImpostors)trees.push(t);
  }
  // New county tiles can enter inside the LOD overlap at speed. Both
  // meshes then share one skeleton build and keep separate upload slices.
  world.vegetation.setTrees(trees,{pairDetails:!!world.preloading||!!world.county});
  world.residentTreeCount=trees.length;
}

function advanceFarTerrain(world,deadline){
  while(performance.now()<deadline){
    if(!world.farJob&&world.farRequest){
      world.farJob={task:world.buildDistant(world.farRequest)};world.farRequest=null;
    }
    if(!world.farJob)break;
    const result=world.streamDiagnostics?world.streamDiagnostics.measure('far-step',world.farCell,()=>world.farJob.task.next()):world.farJob.task.next();
    if(result.done){
      world.farJob=null;
      const next=result.value;
      if(next.key===world.farCell){
        if(world.farTerrain)world.release({group:world.farTerrain});
        next.group.userData?.applyCoverage?.(world);
        world.farTerrain=next.group;world.scene.add(next.group);
        // Rotation can publish this after the backdrop's regular update.
        // Move its shader cutout in the same frame as the replacement mesh.
        world.backdrop?.syncFarTerrain?.();
        world.roadSamples.set(next.samples);world.roadRange.set(next.oz-1024,4);world.roadLookup.needsUpdate=true;
      }else world.release(next);
    }
  }
}

export function preloadWorld(world,position,options={}) {
  if(world.boundary().outside(position.x,position.z))return world.state;
  const distance=options.initialDistance??Infinity;
  if(!(distance>0))throw Error('Invalid initial streaming distance');
  world.preloadDistance=distance;
  if(distance!==Infinity)world.lastCell='';
  world.preloading=true;
  try{
    world.update(position,options);
    while(world.chunkJob||world.farJob||world.farRequest||world.streamCursor<world.pendingChunks.length||world.authoredSitePreparation&&!world.authoredSitePreparation.ready||!authoredSitesReady(world,position))world.update(position,options);
  }finally{
    world.preloading=false;world.preloadDistance=Infinity;
    // Startup can stop beyond the visible fade. Normal streaming immediately
    // requests the outer reserve, preserving the regular runtime window.
    if(distance!==Infinity)world.lastCell='';
  }
  world.backdrop?.update(position,world.weather,true);
  return world.state;
}

const yieldToBrowser=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0));
// By default match synchronous recovery/QA coverage. A departure heading
// selects the smaller initial driving reserve. Construction
// uses longer bounded slices before driving starts. Workers, input and the loading UI
// can progress between slices; no playable frame sees a partial opening.
export async function preloadWorldAsync(world,position,{initialDistance=220,departureYaw,onProgress=()=>{},yieldTask=yieldToBrowser,...options}={}){
  if(world.boundary().outside(position.x,position.z))return world.state;
  if(!(initialDistance>0))throw Error('Invalid initial streaming distance');
  if(world.preloading)throw Error('World preload is already active');
  if(world.ensureHill)await world.ensureHill(position);
  world.departure=departureYaw===undefined?null:openingWindow(position,{size:world.size,radius:world.radius,yaw:departureYaw});
  world.preloadDistance=initialDistance;world.lastCell='';
  world.preloading=true;world.cooperativePreload=true;
  let completed=-1,wasBuilding=false;
  const pending=()=>world.chunkJob||world.farJob||world.farRequest||world.streamCursor<world.pendingChunks.length||
    world.authoredSitePreparation&&!world.authoredSitePreparation.ready||!authoredSitesReady(world,position)||
    world.countySilhouettes?.state?.pending||world.backdrop?.state?.pending||world.forestImpostors?.state?.pending||world.undergrowth?.state?.groundDetail?.pending;
  try{
    do{
      wasBuilding=!!(world.chunkJob||world.streamCursor<world.pendingChunks.length);
      world.update(position,options);
      const count=[...world.targetKeys].filter(key=>world.chunks.has(key)).length;
      if(count!==completed){completed=count;onProgress({completed,total:world.targetKeys.size});}
      // Yield even on the last slice so worker completions and browser paint
      // cannot be starved by the next startup stage.
      await yieldTask();
    }while(wasBuilding||pending());
  }finally{
    world.preloading=false;world.cooperativePreload=false;world.departure=null;world.preloadDistance=Infinity;world.lastCell='';
  }
  return world.state;
}
export function isWorldReady(world,position,radius=180,{detail=true}={}){
  if(!authoredSitesReady(world,position))return false;
  const plan=chunkWindow(position,{size:world.size,radius:world.radius});
  if(plan.wanted.some(c=>{
    const dx=Math.max(0,Math.abs(c.x*world.size-position.x)-32);
    const dz=Math.max(0,Math.abs(c.z*world.size-position.z)-32);
    return Math.hypot(dx,dz)<radius&&!world.chunks.has(c.key);
  }))return false;
  if(detail)for(const record of world.vegetation.records.values()){
    const d=Math.hypot(record.t.wx-position.x,record.t.wz-position.z);
    // A phone never schedules near meshes out to the desktop 100 m reserve.
    // Wait for each visible band, accepting a fallback only at that exact root.
    const tier=world.mobile?(d<world.vegetation.fadeEnd?'far':null):d<100?'full':null;
    if(tier&&!record[tier]&&!world.vegetation.error&&!world.vegetation.hasBudgetFallback?.(record,tier))return false;
  }
  return true;
}
// Traverse only the nearby graph prefix. Preparing both choices reorders the
// existing reserve; it never adds unbounded tiles or preloads a whole campus.
export function journeyLookahead(plan,sample,direction=1,distance=155){
 const network=plan.journey,arcs=network.graph?.edges,targets=[];
 const put=(edge,s,along)=>{
  const q=sampleJourney(plan,edge.id,s/edge.length);if(!q)return;
  const w=sitePoint(plan,q.x,q.z);
  if(!targets.some(t=>Math.hypot(t.x-w.x,t.z-w.z)<8))targets.push({...w,distance:along,edge:edge.id});
 };
 const initial=network.edges.find(e=>e.id===sample.edge);if(!initial)return targets;
 if(!arcs?.length){for(const d of [80,distance])put(initial,sample.s+direction*d,d);return targets;}
 const start=arcs.find(a=>a.edgeId===sample.edge&&sample.s>=a.s0-.05&&sample.s<=a.s1+.05&&(direction>0?sample.s<a.s1-.05:sample.s>a.s0+.05));
 if(!start)return targets;
 const queue=[{arc:start,s:sample.s,direction,along:0,branch:false}],visited=new Set();let work=0;
 while(queue.length&&work++<16&&targets.length<16){
  const current=queue.shift(),{arc,direction,along}=current,key=arc.id+':'+direction;
  if(visited.has(key))continue;visited.add(key);
  const edge=network.edges.find(e=>e.id===arc.edgeId),end=direction>0?arc.s1:arc.s0,run=Math.abs(end-current.s),remaining=distance-along;
  const stations=[80-along,distance-along];if(current.branch)stations.unshift(Math.min(35,run,remaining));
  for(const d of stations)if(d>=0&&d<=run&&d<=remaining)put(edge,current.s+direction*d,along+d);
  if(run>remaining)continue;
  put(edge,end,along+run);
  const node=direction>0?arc.to:arc.from;
  for(const next of arcs.filter(a=>a.id!==arc.id&&(a.from===node||a.to===node)).sort((a,b)=>a.id.localeCompare(b.id))){
   const dir=next.from===node?1:-1;if(visited.has(next.id+':'+dir))continue;
   queue.push({arc:next,s:dir>0?next.s0:next.s1,direction:dir,along:along+run,branch:true});
  }
 }
 return targets;
}
export function prioritizeJourney(world,tiles,position){
 const heading=world.streamHeading,size=world.size||64;
 if(heading&&Math.abs(heading.x)>.35){
  const cx=Math.floor((position.x+size/2)/size),cz=Math.floor((position.z+size/2)/size);
  for(const tile of tiles){const dx=tile.x-cx,dz=tile.z-cz;tile.distance=dx*dx+dz*dz-2.4*(dx*heading.x+dz*heading.z);}
 }
 if(world.county&&heading){
  // Both sides of a nearby junction get a priority before they enter view.
  // This reorders the same bounded reserve; it does not add more resident tiles.
  const q=world.county.nearest(position.x,position.z,{radius:24});
  if(q){const forward=Math.sign(q.tx*heading.x+q.tz*heading.z)||1,targets=[{x:position.x+q.tx*forward*155,z:position.z+q.tz*forward*155}];
   targets.push(...world.county.streaming.targetsNear(position.x,position.z));
   for(const tile of tiles)for(const target of targets)tile.distance=Math.min(tile.distance,((tile.x*size-target.x)**2+(tile.z*size-target.z)**2)/(size*size)+4);
  }
 }
  for(const p of world.authored().near(position.z,20)){
    const local=localPoint(p,position.x,position.z),candidates=roadSurfaceCandidates(p,local.x,local.z);
    const q=candidates.filter(c=>!Number.isFinite(position.y)||Math.abs(position.y-c.surfaceY)<4).sort((a,b)=>a.distance-b.distance||Math.abs(position.y-a.surfaceY)-Math.abs(position.y-b.surfaceY))[0]||(!candidates.length?nearestJourney(p,local.x,local.z):null);
    if(!q||q.distance>18)continue;
    const last=world.lastJourneySample;
    const localVX=p.c*(world.streamVelocityX||0)-p.s*(world.streamVelocityZ||0),localVZ=p.s*(world.streamVelocityX||0)+p.c*(world.streamVelocityZ||0),forward=localVX*q.tx+localVZ*q.tz;
    const direction=Math.abs(forward)>.02?Math.sign(forward):last?.id===p.id&&last.edge===q.edge&&Math.abs(q.s-last.s)>1?Math.sign(q.s-last.s):(last?.id===p.id?last.direction:1)||1;
    world.lastJourneySample={id:p.id,edge:q.edge,s:q.s,direction};
    const targets=journeyLookahead(p,q,direction);if(!targets.length)continue;
    for(const tile of tiles){
      const x=tile.x*size,z=tile.z*size;
      for(const t of targets){
        const score=((x-t.x)**2+(z-t.z)**2)/(size*size)+t.distance/155+4;
        tile.distance=Math.min(tile.distance,score);
      }
    }
    break;
  }
  // All passes above refine scores independently. Only the final order matters.
  return prioritizeGroundedTiles(tiles,position,size);
}
// Rank by the closest point of a tile in the detailed reserve. Looking at the
// tile centre alone leaves side streets up to half a diagonal closer than
// expected. Outside the reserve keep the heading and junction priorities.
function nearestEdgeSq(tile,position,size){
 const dx=Math.max(0,Math.abs(tile.x*size-position.x)-size/2),dz=Math.max(0,Math.abs(tile.z*size-position.z)-size/2);
 return dx*dx+dz*dz;
}
export function prioritizeGroundedTiles(tiles,position,size=64,resident,heading){
 // Use the swept lane rather than a single future point. A diagonal
 // crossing must not jump over the intermediate tile.
 const half=size*.5;
 const urgency=tile=>{
  const d=nearestEdgeSq(tile,position,size);
  if(d>=9*size*size)return Infinity;
  // An occupied tile can wait for its upgraded facades while an approaching
  // section of road has no detailed surface at all.
  if(resident?.has(tile.key))return d+9*size*size;
  // Protect the occupied tile first. Then let the next lane tile compete
  // with nearby side streets before the car crosses another boundary.
  if(!heading||d===0)return d;
  const dx=tile.x*size-position.x,dz=tile.z*size-position.z;
  const t=Math.min(size*2.25,Math.max(0,dx*heading.x+dz*heading.z));
  const sideX=Math.max(0,Math.abs(dx-t*heading.x)-half);
  const sideZ=Math.max(0,Math.abs(dz-t*heading.z)-half);
  return Math.min(d,sideX*sideX+sideZ*sideZ+d*.03);
 };
 return tiles.sort((a,b)=>{
  const aa=urgency(a),bb=urgency(b);
  return (aa===bb?0:aa<bb?-1:1)||a.distance-b.distance||a.z-b.z||a.x-b.x;
 });
}
// The closest frond can sit 45 m nearer than its tile centre. Bound the
// actual instances from the camera, including the full fern fade interval.
export function bankVisible(mesh,origin,eye,range){
 const sphere=mesh.boundingSphere;
 if(!sphere)return true;
 const dx=origin.x+sphere.center.x-eye.x,dz=origin.z+sphere.center.z-eye.z;
 return dx*dx+dz*dz<(range+sphere.radius)**2;
}
export function grassPatchDistanceSq(bounds,dx,dz){
  const x=Math.max(0,dx+bounds.minX,-dx-bounds.maxX);
  const z=Math.max(0,dz+bounds.minZ,-dz-bounds.maxZ);
  return x*x+z*z;
}

function beginTile(world,position,trace){
  while(world.streamCursor<world.pendingChunks.length&&!needsTile(world,world.pendingChunks[world.streamCursor].key))world.streamCursor++;
  if(world.streamCursor<world.pendingChunks.length){
    // Consuming a prefix preserves the order while parked. Refresh
    // after any movement within a cell or a new lookahead queue.
    const queue=world.pendingChunks;
    if(world.rankedQueue!==queue||world.rankedX!==position.x||world.rankedZ!==position.z){
      const pending=queue.slice(world.streamCursor);
      prioritizeGroundedTiles(pending,position,world.size,world.chunks,world.travelPriority);
      queue.splice(world.streamCursor,pending.length,...pending);
      world.rankedQueue=queue;world.rankedX=position.x;world.rankedZ=position.z;
    }
    const chunk=world.pendingChunks[world.streamCursor++];
    world.chunkJob={...chunk,task:world.buildChunk(chunk.x,chunk.z)};
    if(trace)world.chunkJob.diagnosticStarted=performance.now();
  }
  return world.chunkJob;
}
function stepTile(job,trace){
  return trace?trace.measure('chunk-step',job.key,()=>job.task.next()):job.task.next();
}

// A device may wait several display callbacks for its previous GL fence.
// Advance only the existing off-scene generator, never upload, publish,
// step physics or queue a second tile. A long wait can finish at most one.
export function prepareWhileGpuBusy(world,{desktop=false,slice=2}={}){
  if((!world.mobile&&!desktop)||world.disposed||world.preloading||world.chunkJob?.ready)return;
  const end=performance.now()+slice,trace=world.streamDiagnostics;
  const job=world.chunkJob||beginTile(world,world.lastPosition,trace);
  if(!job||!world.targetKeys.has(job.key))return;
  while(performance.now()<end){
    const result=stepTile(job,trace);
    if(result.done){job.ready=result;break;}
  }
}

export function updateWorld(world,position,{recovery=false,viewer=position,orientation}={}) {
  if(world.boundary().outside(position.x,position.z))return;
  const immediate=!!world.preloading&&!world.cooperativePreload;
  const work=world.streamWorkBudget ||= createStreamWorkBudget({targetFrameMs:world.mobile?PHONE_FRAME_MS:undefined});
  // Most phone frames only need the small maintenance window. Use spare
  // headroom when the driver is closing on unfinished ground or a queue
  // exceeds one tile row. Traffic on a fast GPU must not inflate steady CPU.
  const pending=world.chunkJob||world.pendingChunks[world.streamCursor];
  const maintenance=world.mobile&&!world.preloading&&(!pending||(
    world.pendingChunks.length-world.streamCursor<=2*world.radius+1&&
    nearestEdgeSq(pending,position,world.size)>=6.25*world.size*world.size));
  const opening=world.cooperativePreload;
  work.begin({force:immediate,opening,recovery,maintenance});
  const trace=world.streamDiagnostics;
  trace?.setPhase(world.preloading?'opening':recovery?'recovery':'driving');
  world.scannedProps?.update(position,viewer);
  world.updateAuthoredSites?.(position);
  world.lastPosition.copy(position);
  // Residency, travel priorities and vehicle interaction still follow the
  // car. Visible vegetation LOD follows the actual eye, including remote QA
  // and photo views; otherwise their foreground is treated as far grass.
  world.vegetation.anchor.copy(viewer);world.vegetation.setVehicle(position,orientation);
  world.grassViewer.value.copy(viewer);
  const time=world.weather.elapsed??performance.now()/1000;
  updateGrass(world.grass,time);
  const cx=Math.floor((position.x+world.size/2)/world.size),cz=Math.floor((position.z+world.size/2)/world.size);
  const cell=`${cx},${cz}`;
  let coverageDirty=false,membershipDirty=false;
  // Smooth per-frame movement so a genuine reversal changes priorities even
  // before the next cell boundary, without reacting to suspension jitter.
  let dx=world.previousStreamX===undefined?0:position.x-world.previousStreamX,dz=world.previousStreamZ===undefined?0:position.z-world.previousStreamZ;
  if(Math.hypot(dx,dz)>world.size*2){
    // Discard obsolete horizon work before it consumes the arrival budget.
    // Keep the last published mesh until its replacement is complete.
    world.farJob?.task.return?.();
    world.farJob=null;
    world.farCell='';
    // Recovery/QA relocation is not travel velocity. Do not let a long lateral
    // relocation bias a stationary campus visit for several future cells.
    dx=dz=0;world.streamVelocityX=world.streamVelocityZ=0;world.streamHeading=undefined;world.streamPriorityHeading=undefined;
  }
  world.previousStreamX=position.x;world.previousStreamZ=position.z;
  world.streamVelocityX=(world.streamVelocityX||0)*.8+dx*.2;world.streamVelocityZ=(world.streamVelocityZ||0)*.8+dz*.2;
  const speed=Math.hypot(world.streamVelocityX,world.streamVelocityZ);
  if(speed>.035)world.streamHeading={x:world.streamVelocityX/speed,z:world.streamVelocityZ/speed};
  world.travelPriority=Math.hypot(dx,dz)>.035?world.streamHeading:null;
  world.vegetation.setTravelPriority?.(!world.preloading&&!recovery?world.travelPriority:null,speed);
  const direction=Math.abs(world.streamVelocityZ)>.035?Math.sign(world.streamVelocityZ):(world.streamDirection||-1);
  const heading=world.streamHeading,priorityHeading=world.streamPriorityHeading;
  const turned=heading&&priorityHeading&&heading.x*priorityHeading.x+heading.z*priorityHeading.z<.55;
  const reversed=world.streamDirection!==undefined&&direction!==world.streamDirection||turned;world.streamDirection=direction;
  if(reversed&&cell===world.lastCell&&world.streamCursor<world.pendingChunks.length){
    const plan=world.departure??chunkWindow(position,{size:world.size,radius:world.radius,direction,maxDistance:world.preloading?world.preloadDistance:Infinity});
    world.pendingChunks=world.prioritizeJourney(plan.wanted.filter(c=>needsTile(world,c.key)),position);world.streamCursor=0;world.streamPriorityHeading=heading;
  }
  world.ensureHill?.(position);
  if(world.refreshHill&&!world.chunkJob){
    world.refreshHill=false;
    for(const chunk of world.chunks.values()){
      const {x,z}=chunk.group.position;
      if(!nearHill(x,z))continue;
      chunk.refreshHill=true;world.lastCell='';
    }
  }
  if(cell!==world.lastCell){
    world.lastCell=cell;world.updateDistant(cx,cz);
    const plan=world.departure??chunkWindow(position,{size:world.size,radius:world.radius,direction:world.streamDirection,maxDistance:world.preloading?world.preloadDistance:Infinity});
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
    world.pendingChunks=world.prioritizeJourney(plan.wanted.filter(c=>needsTile(world,c.key)),position);
    world.streamCursor=0;world.streamPriorityHeading=heading;coverageDirty=true;
  }
  const tuft=tuftProfile(world);
  const grassEnd=tuft.fade?.[1]??GRASS_FADE[1];
  // Keep a whole chunk until its nearest corner is beyond the grass fade.
  // Width stays fixed while grass settles into the distant ground texture.
  // The opening camera and quality tier are stationary. During boot,
  // evaluate visibility once at the end, after the last tile attaches.
  const waiting=opening&&pending;
  if(!waiting)for(const chunk of world.chunks.values()){
    const distance=Math.hypot(chunk.group.position.x-position.x,chunk.group.position.z-position.z);
    const {grass,bankFerns,outcrops}=chunk.group.userData;
    // Reuse the grass visibility walk. The near corner can be 46 m
    // closer than the tile origin. Keep the large boulders longer.
    if(bankFerns)bankFerns.visible=bankVisible(bankFerns,chunk.group.position,viewer,112);
    if(outcrops)outcrops.visible=bankVisible(outcrops,chunk.group.position,viewer,220);
    if(grass){
      const dx=chunk.group.position.x-viewer.x,dz=chunk.group.position.z-viewer.z;
      grass.visible=dx*dx+dz*dz<GRASS_CULL*GRASS_CULL;
      if(grass.visible&&grass.isGroup)for(const patch of grass.children){
        // A whole patch can drop the companion ribbons only when every
        // root has finished collapsing them in configureGrassNodes.
        const d2=grassPatchDistanceSq(patch.userData.rootBounds,dx,dz);
        patch.visible=d2<=grassEnd*grassEnd;
        if(patch.visible&&world.grass.farGeometry){
          patch.geometry=d2>tuft.end*tuft.end?world.grass.farGeometry:world.grass.geometry;
        }
      }
    }
    for(const mesh of chunk.group.userData.undergrowthMeshes||[])mesh.visible=distance<188;
  }
  // Work yields inside height sampling, ribbons and grass placement, not just
  // after an entire tile. Only completed tiles are made visible.
  // A black recovery frame has no scene draw; spend that budget preparing
  // the return location without a synchronous preload or a visible stall.
  const nextTile=world.chunkJob||world.pendingChunks[world.streamCursor];
  const nearBacklog=nextTile&&nearestEdgeSq(nextTile,position,world.size)<9*world.size*world.size;
  // Prepare the reserve while it is still out of view, within the unchanged
  // shared deadline. Waiting for the 215 m threshold caused a growing backlog
  // at highway speeds even when foreground CPU work had spare time.
  // Under load the terrain slice could starve completed meshes
  // and leave both tree workers paused. Give one upload first refusal within
  // the same deadline, then skip its ordinary turn to prevent double uploads.
  const earlyUpload=!immediate&&world.vegetation.uploads?.length>=(world.vegetation.uploadThreshold?.()??4)&&performance.now()<work.limit(1.5);
  if(earlyUpload)world.vegetation.flushUploads(1.5,1);
  const streamBudget=opening?9:recovery?12:nearBacklog?3.65:2.55;
  const deadline=work.limit(streamBudget,{reserveBackground:true});
  // Destination preparation consumes part of the same cooperative deadline;
  // it cannot append a complete cold template or garden to a driving frame.
  const authoredDeadline=immediate?Infinity:Math.min(deadline,performance.now()+1);
  if(trace)trace.measure('authored',cell,()=>advanceAuthoredSites(world,position,authoredDeadline));
  else advanceAuthoredSites(world,position,authoredDeadline);
  while(world.chunkJob?.ready||performance.now()<deadline){
    const job=world.chunkJob||beginTile(world,position,trace);
    if(!job)break;
    const result=job.ready||stepTile(job,trace);
    if(result.done){
      world.chunkJob=null;
      if(world.targetKeys.has(job.key)&&needsTile(world,job.key)){
        const previous=world.chunks.get(job.key);
        if(previous)world.release(previous);
        else if(world.mobile&&world.chunks.size>=world.targetKeys.size)retireFarthest(world,position);
        world.scene?.add(result.value.group);
        world.chunks.set(job.key,result.value);
        world.streamRevision++;coverageDirty=true;membershipDirty=true;
        // Completion is also a first-render upload event. CPU-cheap chunks
        // must not publish a burst of geometry in the same driving frame.
        if(!immediate)break;
      }else world.release(result.value);
    }else if(performance.now()>=deadline){
      break;
    }
  }
  if(!world.chunkJob&&world.streamCursor===world.pendingChunks.length){
    for(const [key,chunk] of world.chunks){
      if(!world.targetKeys.has(key)){
        removeChunk(world,key,chunk);coverageDirty=true;membershipDirty=true;
      }
    }
  }
  // Release survey samples when the normal reserve is complete, also
  // after a relocation that drains a different set of keys.
  if(world.openingGround&&!world.preloading&&!world.chunkJob&&world.streamCursor===world.pendingChunks.length)world.openingGround=null;
  if(coverageDirty)updateCoverage(world,cx,cz);
  if(!waiting)world.skyAccess?.update(world,position);
  if(world.mobile&&!world.preloading&&!recovery&&!world.chunks.has(cell))world.lateGroundUpdates=(world.lateGroundUpdates||0)+1;
  if(!waiting)world.discoverySilhouettes?.update(position);
  if(membershipDirty){if(trace)trace.measure('membership',cell,()=>updateTreeMembership(world));else updateTreeMembership(world);}
  // Repeat stationary plant visibility only when membership changes.
  if(!waiting||membershipDirty){
    if(trace){
      trace.measure('vegetation',cell,()=>world.vegetation.update(viewer,time,world.weather,{deferUploads:true}));
      trace.measure('understory',cell,()=>world.undergrowth?.update(viewer,world.weather,{deferDetail:true}));
    }else{
      world.vegetation.update(viewer,time,world.weather,{deferUploads:true});
      world.undergrowth?.update(viewer,world.weather,{deferDetail:true});
    }
  }
  // Preserve each old reserve until its complete replacement is ready. Rotate
  // first access so a busy terrain queue cannot always deprive the same horizon
  // or detail builder of the remaining time. All share one absolute deadline.
  work.queues((queue,end)=>{
    if(queue===2&&earlyUpload)return;
    if(trace&&queue!==0)trace.measure(backgroundStages[queue],cell,()=>advanceBackground(world,queue,end,immediate,position,viewer));
    else advanceBackground(world,queue,end,immediate,position,viewer);
  });
  if(trace)trace.queue(world.pendingChunks.length-world.streamCursor+(world.chunkJob?1:0),world.chunkJob?.diagnosticStarted===undefined?0:performance.now()-world.chunkJob.diagnosticStarted);
  work.finish();
}

const backgroundStages=['far-step','silhouettes','uploads','backdrop','forest','ground-detail'];
function advanceBackground(world,queue,end,immediate,position,viewer){
  switch(queue){
    case 0:advanceFarTerrain(world,world.cooperativePreload?end:world.streamWorkBudget.limit(.6));break;
    case 1:world.countySilhouettes?.update(position,immediate,end);break;
    case 2:world.vegetation.flushUploads?.(Math.max(0,Math.min(1.5,end-performance.now())));break;
    case 3:world.backdrop?.update(position,world.weather,immediate,end);break;
    case 4:world.forestImpostors?.update(position,immediate,end);break;
    case 5:
      // One final set of roots for the whole opening. During motion
      // retain the usual incremental update for every tile handoff.
      if(!world.cooperativePreload||(!world.chunkJob&&world.streamCursor>=world.pendingChunks.length))
        world.undergrowth?.advanceDetail?.(viewer,end);
      break;
  }
}


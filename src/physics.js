import {islandEdges,timberFace} from './site-arrivals.js';
import {retention} from './street-drainage.js';
import {FIRE_HALL_SOLIDS} from './road-site-anchors.js';
import {roadOnly,withinShoulder,vergeWalls} from './road-corridor.js';
import {buildCollisionHeights,collisionFootprint} from './collision-heights.js';
import {createJoltVehicle,ColliderDesc} from './vehicle-jolt.js';
import {contactMaterialId,drivingSurfaceAt} from './driving-surfaces.js';
import {recoveryReason} from './world-boundary.js';
import {lakeBridgeCells} from './lake-bridges.js';
import {flyoverCells,flyoverSupports} from './flyover.js';
import { getBarrierCells } from './roadside.js';
import {getPavementCells,pavementQuads} from './paving.js';
import {authoredRoadCellsNear,deckRailQuads,receivingCell} from './authored-road-surfaces.js';

function intersectsPatch(item,x,z,radius=96){
  const h=item.halfExtents,angle=item.rotationY||0,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
  return Math.abs(item.x-x)<=radius+h[0]*c+h[2]*s&&Math.abs(item.z-z)<=radius+h[0]*s+h[2]*c;
}

export async function createPhysics(terrain, x, z, config={}, {deferRecovery=false,yieldOpening,arrival}={}) {
  let collisionBarriers=[];
  function contactSurfaceAt(point,normalY){
    // Jolt's cylinder wheel cast exposes a body ID, but not the mesh subshape.
    // Resolve exceptional wheel strikes against the exact resident rail cells.
    // This runs only after contact, never as a proximity-triggered sound.
    for(const b of collisionBarriers){
      if(point.z<b.z0-.15||point.z>b.z1+.15)continue;
      const t=Math.max(0,Math.min(1,(point.z-b.z0)/(b.z1-b.z0))),x=b.x0+(b.x1-b.x0)*t,y=b.y0+(b.y1-b.y0)*t;
      if(Math.abs(point.x-x)<.16&&point.y>=y+b.bottom-.1&&point.y<=y+b.height+.1)return b.kind==='guardrail'?'metal':'rock';
    }
    return drivingSurfaceAt(terrain,point,normalY);
  }
  const {sim,body,vehicle,wheelState,drivetrain,input,contacts,damage,debris,wheelAudio}=arrival??await createJoltVehicle(config,x,(terrain.driveSurfaceAt?.(x,z)?.surfaceY??terrain.roadSurfaceAt?.(x,z)??terrain.heightAt(x,z))+1.2,z,{surfaceAt:contactSurfaceAt,wetness:()=>terrain.surfaceUniforms?.surfaceWetness?.value??.8,snow:()=>terrain.surfaceUniforms?.surfaceSnow?.value??0});
  let ground,heightGrid,stagedX,stagedZ,lastX=Infinity,lastZ=Infinity,buildingColliders=[],preparing=null;
  const collisionStreaming={rebuilds:0,emergencyBuilds:0,maxSliceMs:0};
  function* prepareGround(centerX,centerZ){
    const descriptors=[],barriers=[];
    const size=128, verts=[], faces=[],tags=[];
    const tagFaces=material=>{const tag=contactMaterialId(material);while(tags.length<faces.length/3)tags.push(tag);};
    let roadWork=0;
    // Preserve county-first ordering while yielding through its decoder. The
    // eager array call could profile an entire district before the first yield.
    function* roadCells(){
      for(const cell of terrain.county?.cellItemsNear?.(centerX,centerZ,80)||terrain.county?.cellsNear(centerX,centerZ,80)||[])yield receivingCell(terrain,cell);
      yield* authoredRoadCellsNear(terrain,centerX,centerZ,80,{includeCounty:false});
    }
    const footprint=collisionFootprint(terrain,centerX,centerZ);
    const roads=[];
    if(terrain.authored)for(const cell of roadCells()){
      roads.push(cell);footprint?.add(cell);
      if(roads.length%8===0)yield;
    }
    const grid=yield* buildCollisionHeights(terrain,centerX,centerZ,verts,heightGrid,footprint,faces);
    tagFaces('terrain');
    // Actual crowned asphalt and tapered edges, using the visible 2 m stations.
    // Keep the coarse terrain underneath; do not raise the surrounding world.
    if(terrain.highwayProfile)for(let z0=centerZ-size/2;z0<centerZ+size/2;z0+=2){
      if(terrain.highwayActive&&!terrain.highwayActive(z0+1))continue;
      if(Math.abs(terrain.roadCenter(z0+1)-centerX)>size/2+terrain.roadHalfWidth(z0+1)+3)continue;
      const first=terrain.highwayProfile(z0),next=terrain.highwayProfile(z0+2),a=verts.length/3,n=first.length;
      for(const p of [...first,...next])verts.push(...p);
      for(let k=0;k<n-1;k++)faces.push(a+k,a+n+k,a+k+1,a+n+k,a+n+k+1,a+k+1);
      if((z0-centerZ+size/2)%16===0)yield;
    }
    tagFaces('asphalt');
    for(const cell of roads){
      // All road tops use the render stations, including ground roads whose
      // designed grade is finer than the surrounding 4 m terrain heightfield.
      const quads=[...(cell.pavement||[cell.points]).map(points=>({points,material:cell.surface||'asphalt'})),...deckRailQuads(cell).map(points=>({points,material:'metal'}))];
      if(cell.arrival){
        quads.push({points:cell.arrival.face,material:cell.arrival.gravel?'gravel':'asphalt'});
        for(const pair of islandEdges(cell.arrival))quads.push({points:timberFace(pair),material:'wood'});
      }
      for(const wall of vergeWalls(terrain,cell)){
        quads.push({points:wall.face,material:'rock'},{points:wall.top,material:'rock'});
      }
      if(cell.structure==='deck')quads.push({points:cell.points.map(([x,y,z])=>[x,y-cell.deckThickness,z]),material:'concrete'});
      for(const quad of quads){const a=verts.length/3;for(const point of quad.points)verts.push(...point);if(quad.points.length===3)faces.push(a,a+2,a+1,a+1,a+2,a);else faces.push(a,a+2,a+1,a+2,a+3,a+1,a+1,a+2,a,a+1,a+3,a+2);tagFaces(quad.material);}
      if(++roadWork%12===0)yield;
    }
    // A separate deck permits collision on both levels at the crossing.
    for(let strip=centerZ-size/2;strip<centerZ+size/2;strip+=16){
    if(Math.abs(centerX-terrain.roadCenter(strip))>96||terrain.highwayActive&&!terrain.highwayActive(strip+8))continue;
    if(terrain.branchAt&&terrain.groundHeightAt)for(const cell of flyoverCells(terrain,strip,strip+16)){
      const a=verts.length/3;for(const point of cell.points)verts.push(...point);
      faces.push(a,a+2,a+4,a+2,a+5,a+4,a+4,a+5,a+1,a+5,a+3,a+1,a+4,a+2,a,a+4,a+5,a+2,a+1,a+5,a+4,a+1,a+3,a+5);
    }
    for(const cell of lakeBridgeCells(terrain,strip,strip+16)){const a=verts.length/3;for(const point of cell.points)verts.push(...point);faces.push(a,a+2,a+1,a+2,a+3,a+1,a+1,a+2,a,a+1,a+3,a+2);}
    // Main highway deck over the authored old-road underpass. The terrain below
    // remains the driveable tunnel floor; both levels have independent collision.
    for(let z0=strip;z0<strip+16;z0+=2)if(terrain.authored?.().underpassAt(z0+1)){
      const a=verts.length/3;
      for(const z of [z0,z0+2])for(const side of [-1,1])verts.push(terrain.roadCenter(z)+side*(terrain.roadHalfWidth(z)+1.8),terrain.roadHeight(z)+.055,z);
      faces.push(a,a+2,a+1,a+2,a+3,a+1,a+1,a+2,a,a+1,a+3,a+2);
    }
    tagFaces('asphalt');
    // Exactly the same 2 m boundary cells are used by the visible wall/rail mesh.
    // Open verges and driveway cells add no barrier; rails collide only at beam height.
    for(const cell of getBarrierCells(terrain,strip,strip+16)){
      barriers.push(cell);
      const {x0,x1,y0,y1,z0,z1,height,bottom}=cell,a=verts.length/3;
      verts.push(x0,y0+bottom,z0,x0,y0+height,z0,x1,y1+bottom,z1,x1,y1+height,z1);
      faces.push(a,a+2,a+1,a+2,a+3,a+1,a+1,a+2,a,a+1,a+3,a+2);
      tagFaces(cell.kind==='guardrail'?'metal':'rock');
    }
    // Pavement and curb faces use the exact visual slabs; driveway gaps stay open.
    for(const cell of getPavementCells(terrain,strip,strip+16))for(const quad of pavementQuads(cell)){
      const a=verts.length/3;for(const point of quad)verts.push(...point);
      faces.push(a,a+2,a+1,a,a+3,a+2,a,a+1,a+2,a,a+2,a+3);
    }
    tagFaces('concrete');
    yield;
    }
    if(terrain.branchAt&&terrain.groundHeightAt)for(const pier of flyoverSupports(terrain,centerZ-size/2,centerZ+size/2))if(Math.abs(pier.x-centerX)<96)descriptors.push(ColliderDesc.cuboid(.45,pier.height/2,.45).setTranslation(pier.x,pier.y,pier.z));
    const supports=terrain.county?.supportItemsNear?.(centerX,centerZ,96,(x,z)=>terrain.groundHeightAt(x,z))||terrain.county?.supportsNear(centerX,centerZ,96,(x,z)=>terrain.groundHeightAt(x,z))||[];
    for(const pier of supports){
      for(const support of [pier,...(pier.cap?[pier.cap]:[])])descriptors.push(ColliderDesc.cuboid(...support.halfExtents).setTranslation(support.x,support.y,support.z).setRotation({x:0,y:Math.sin(support.rotationY/2),z:0,w:Math.cos(support.rotationY/2)}));
      yield;
    }
    for(const p of terrain.county?.districts.barriersNear(centerX,centerZ,96)||[])descriptors.push(ColliderDesc.cuboid(...p.halfExtents).setTranslation(p.x,p.y,p.z).setRotation({x:0,y:Math.sin(p.rotationY/2),z:0,w:Math.cos(p.rotationY/2)}).setMaterial('concrete'));
    if(terrain.county?.manifest?.crosstown)for(const p of FIRE_HALL_SOLIDS){
      if(!intersectsPatch(p,centerX,centerZ))continue;
      descriptors.push(ColliderDesc.cuboid(...p.halfExtents).setTranslation(p.x,p.y,p.z)
        .setRotation({x:0,y:Math.sin(p.rotationY/2),z:0,w:Math.cos(p.rotationY/2)})
        .setFriction(.85).setMaterial('concrete'));
    }
    const rocks=terrain.buildRocksNear?yield* terrain.buildRocksNear(centerZ,80,centerX,footprint):terrain.rocksNear?.(centerZ,80,centerX)||[];
    for(const rock of rocks){if(rock.decorative||Math.abs(rock.x-centerX)>80||footprint&&!footprint.touches(rock.x,rock.z,3+rock.radius))continue;descriptors.push(ColliderDesc.ball(rock.radius*.64).setTranslation(rock.x,rock.y+rock.radius*.1,rock.z).setFriction(.9).setMaterial('rock'));}
    for(const item of terrain.placeCollidersNear?.(centerZ,96)||[]){if(!intersectsPatch(item,centerX,centerZ))continue;const descriptor=ColliderDesc.cuboid(...item.halfExtents).setTranslation(item.x,item.y,item.z).setFriction(.85).setMaterial(item.material||'concrete');if(Number.isFinite(item.rotationY))descriptor.setRotation({x:0,y:Math.sin(item.rotationY/2),z:0,w:Math.cos(item.rotationY/2)});descriptors.push(descriptor);}
    for(const lot of terrain.buildingLotsNear?.(centerZ,96)||[]){
      if(Math.abs(lot.x-centerX)>96+Math.max(lot.width||0,lot.depth||0,lot.landmark?.campus?lot.far-lot.near:0))continue;
      const c=Math.cos(lot.angle),s=Math.sin(lot.angle),rotation={x:0,y:Math.sin(lot.angle/2),z:0,w:Math.cos(lot.angle/2)};
      for(const box of lot.colliders){
        const [x,y,z]=box.center;
        if(!intersectsPatch({x:lot.x+x*c+z*s,z:lot.z-x*s+z*c,halfExtents:box.halfExtents,rotationY:lot.angle+(box.rotationY||0)},centerX,centerZ))continue;
        const description=ColliderDesc.cuboid(...box.halfExtents)
          .setTranslation(lot.x+x*c+z*s,lot.y+y,lot.z-x*s+z*c)
          .setRotation(box.rotationY?{x:0,y:Math.sin((lot.angle+box.rotationY)/2),z:0,w:Math.cos((lot.angle+box.rotationY)/2)}:rotation).setFriction(.85).setMaterial(box.material||'concrete');
        descriptors.push(description);
        if(descriptors.length%8===0)yield;
      }
    }
    yield;
    return{centerX,centerZ,grid,vertices:new Float32Array(verts),indices:new Uint32Array(faces),tags:new Uint32Array(tags),descriptors,barriers};
  }
  function* prepareCollision(centerX,centerZ){
    const data=yield* prepareGround(centerX,centerZ),prepared=[];let complete=false;
    try{
      prepared.push(yield* sim.prepareCollider(ColliderDesc.trimesh(data.vertices,data.indices,data.tags).setFriction(1)));
      for(const descriptor of data.descriptors){prepared.push(yield* sim.prepareCollider(descriptor));yield;}
      complete=true;return {...data,prepared};
    }finally{if(!complete)for(const collider of prepared)sim.discardCollider(collider);}
  }
  function installGround(data){
    const [next,...nextBuildings]=data.prepared;
    for(const collider of data.prepared)sim.activateCollider(collider);
    // Publish between physics steps: never simulate a half-built replacement.
    if(ground)sim.removeCollider(ground,true);
    for(const collider of buildingColliders)sim.removeCollider(collider,true);
    heightGrid=data.grid;
    collisionStreaming.terrainTriangles=heightGrid?.triangles??2048;
    collisionStreaming.terrainSamples=heightGrid?.samples??1089;
    ground=next;buildingColliders=nextBuildings;collisionBarriers=data.barriers;lastX=data.centerX;lastZ=data.centerZ;collisionStreaming.rebuilds++;
  }
  function updateGround(x,z){
    const distance=Math.max(Math.abs(x-lastX),Math.abs(z-lastZ));
    // Give busy junctions a head start along the actual velocity. Cap
    // the prediction to keep the current car inside both patches.
    const velocity=body.linvel(),pace=Math.hypot(velocity.x,velocity.z),lead=Math.min(.34,14/Math.max(1,pace))*Math.min(1,pace/6);
    const nextX=Math.round((x+velocity.x*lead)/32)*32,nextZ=Math.round((z+velocity.z*lead)/32)*32;
    if(!preparing&&(nextX!==lastX||nextZ!==lastZ)){
      stagedX=nextX;stagedZ=nextZ;
      preparing=prepareCollision(nextX,nextZ);
    }
    if(!preparing)return;
    // Hold the usual 1 ms slice near centre. As coverage runs low,
    // ramp up to 3 ms before reaching the 48 m safety boundary.
    const budget=1+2*Math.min(1,Math.max(0,(distance-22)/16));
    const urgent=!ground||distance>48,started=performance.now(),deadline=started+budget;
    if(urgent){
      // Finish a valid staged patch instead of throwing away several
      // frames of work. A recovery may require a different patch.
      if(nextX!==stagedX||nextZ!==stagedZ){
        preparing.return();
        preparing=prepareCollision(nextX,nextZ);
      }
      collisionStreaming.emergencyBuilds++;
    }
    do{const result=preparing.next();if(result.done){installGround(result.value);preparing=null;break;}}while(urgent||performance.now()<deadline);
    collisionStreaming.maxSliceMs=Math.max(collisionStreaming.maxSliceMs,performance.now()-started);
  }
  if(yieldOpening&&!arrival){
    // The first patch is required before suspension settling. Advance the
    // same generator in short tasks, with no partially installed colliders.
    const task=prepareCollision(Math.round(x/32)*32,Math.round(z/32)*32);
    let next;
    do{
      const until=performance.now()+6;
      do{next=task.next();}while(!next.done&&performance.now()<until);
      if(!next.done)await yieldOpening();
    }while(!next.done);
    installGround(next.value);
  }else if(!arrival)updateGround(x,z);
  function acceptArrival(){
    if(!arrival)return;
    const p=body.translation();
    updateGround(p.x,p.z);
    arrival.adopt({surfaceAt:contactSurfaceAt,wetness:()=>terrain.surfaceUniforms?.surfaceWetness?.value??.8,snow:()=>terrain.surfaceUniforms?.surfaceSnow?.value??0});
    arrival=null;
  }
  // Chassis-axis speed excludes suspension bounce and does not return a cached pre-step velocity after the rigid body has settled.
  function speed() {
    const v=body.linvel(),q=body.rotation();
    const longitudinal=v.x*2*(q.x*q.z+q.w*q.y)+v.y*2*(q.y*q.z-q.w*q.x)+v.z*(1-2*(q.x*q.x+q.y*q.y));
    return Math.abs(longitudinal)<.025?0:longitudinal;
  }
  let acousticWait=0;
  const acoustics={wheels:[],speed:0,verticalSpeed:0,sampleTime:0,epoch:0,scrape:{speed:0,material:'metal',pan:0},impacts:[]};
  function audioState(){
    Object.assign(acoustics,contacts.state);
    const velocity=body.linvel();
    acoustics.speed=Math.hypot(velocity.x,velocity.y,velocity.z);acoustics.verticalSpeed=velocity.y;acoustics.impacts=contacts.drain();
    if(recovery.pending||acoustics.suppressed){acoustics.wheels=[];acoustics.impacts=[];acoustics.scrape.speed=0;}
    return acoustics;
  }
  const restricted=roadOnly(terrain);
  const recovery={count:0,reason:null,lastSafeZ:z,lastSafe:null,pending:false,tiltSeconds:0};
  if(restricted){
    const start=terrain.driveSurfaceAt(x,z);
    if(start)recovery.lastSafe={x,z,y:start.surfaceY+1.2,edge:start.edge,yaw:Math.atan2(-start.tx,-start.tz)};
  }
  function recover(reason){
    const safe=recovery.lastSafe,z=safe?.z??recovery.lastSafeZ,half=terrain.roadHalfWidth?.(z)||8.1,x=safe?.x??terrain.roadCenter(z)-Math.min(1.8,half*.25);
    let yawOverride;
    if(reason==='off-road'&&safe?.roadYaw!==undefined)yawOverride=safe.roadYaw;
    const y=safe?.y??(terrain.roadSurfaceAt?.(x,z)??terrain.heightAt(x,z))+1.2,yaw=yawOverride??safe?.yaw??Math.atan((terrain.roadCenter(z+1)-terrain.roadCenter(z-1))/2);
    body.setTranslation({x,y,z},true);body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);body.setLinvel({x:0,y:0,z:0},true);body.setAngvel({x:0,y:0,z:0},true);
    drivetrain.reset();
    if(reason==='manual')damage.repair();
    recovery.count++;recovery.reason=reason;recovery.pending=false;recovery.tiltSeconds=0;updateGround(x,z);
  }
  function requestRecovery(reason='manual'){
    if(recovery.pending)return;
    if(!deferRecovery){recover(reason);return;}
    recovery.reason=reason;recovery.pending=true;
    body.setLinvel({x:0,y:0,z:0},true);body.setAngvel({x:0,y:0,z:0},true);
  }
  function step(dt, controls) {
    dt=Math.min(Math.max(dt,0),1/30);if(!dt)return;
    if(recovery.pending)return;
    const pos=body.translation(),q=body.rotation(),upY=1-2*(q.x*q.x+q.z*q.z);
    recovery.tiltSeconds=upY<.42&&vehicle.hasGroundContact()?recovery.tiltSeconds+dt:0;
    const invalid=![pos.x,pos.y,pos.z,q.x,q.y,q.z,q.w].every(Number.isFinite);
    const reason=invalid?'invalid-pose':recoveryReason(terrain,pos)|| (recovery.tiltSeconds>1.2?'rollover':null) || (pos.y<terrain.heightAt(pos.x,pos.z)-6?'fallen':null);
    if(reason){requestRecovery(reason);return;}
    const surface=terrain.driveSurfaceAt?.(pos.x,pos.z,pos.y),d=Math.abs(pos.x-terrain.roadCenter(pos.z));
    if(restricted&&!surface&&!withinShoulder(terrain,pos)){requestRecovery('off-road');return;}
    if(upY>.85&&(surface?surface.distance<surface.width*(restricted?.31:.4):!restricted&&d<(terrain.roadHalfWidth?.(pos.z)||8.1)*.8)){
      const floor=surface?.surfaceY??terrain.roadSurfaceAt?.(pos.x,pos.z)??terrain.heightAt(pos.x,pos.z),clearance=pos.y-floor;
      if(clearance>.3&&clearance<2){
        recovery.lastSafeZ=pos.z;
        recovery.lastSafe={x:pos.x,y:floor+1.2,z:pos.z,yaw:Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y)),edge:surface?.edge||'highway',siteId:surface?.siteId||null,s:surface?.s??null,structure:surface?.structure||'ground'};
        if(restricted&&Number.isFinite(surface?.tx)&&Number.isFinite(surface?.tz)){
          const heading=Math.atan2(-surface.tx,-surface.tz);
          recovery.lastSafe.roadYaw=heading+(Math.cos(heading-recovery.lastSafe.yaw)<0?Math.PI:0);
        }
      }
    }
    updateGround(pos.x,pos.z);
    input(dt,-speed(),controls);
    sim.timestep=dt;sim.step();
    acousticWait-=dt;
    if(acousticWait<=0){acousticWait=1/30;acoustics.sampleTime=contacts.state.time;acoustics.wheels=wheelAudio().map(w=>({x:w.point.x,y:w.point.y,z:w.point.z,normalY:w.normalY,contact:w.contact,suspensionLength:w.suspensionLength,retention:w.contact?retention(w.point.x,w.point.z):0,surface:w.contact?drivingSurfaceAt(terrain,w.point,w.normalY,w.material):'grass',slip:w.slip,spin:w.spin,roll:w.roll,scrub:w.scrub,sideSlip:w.sideSlip,loadShare:w.loadShare}));}
  }
  return {acceptArrival,body,vehicle,debris,damage:damage.state,step,speed,wheelState,audioState,collisionStreaming,recovery,requestRecovery,completeRecovery:()=>{if(recovery.pending)recover(recovery.reason);},drivetrain:drivetrain.state,resetDrivetrain:drivetrain.reset,dispose:()=>{if(preparing){preparing.return();preparing=null;}sim.free();}};
}

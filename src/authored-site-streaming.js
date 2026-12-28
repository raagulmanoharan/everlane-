import * as THREE from 'three';
import {sitePoint} from './authored-sites.js';
import {registerPracticalLights} from './night-lighting.js';
import {setWaterDepth} from './water-material.js';
import {shoreDepth,shoreRadius} from './shore-profile.js';

// Use a clipped disc, including the quayside and island shallows. Depth
// comes from the same local shore survey as the collision terrain.
export function basinSurface(w,plan){
 const b=w.basin;
 const g=new THREE.RingGeometry(0,1,124,10);
 g.rotateX(-Math.PI/2);
 const pos=g.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),r=Math.hypot(x,z);
  if(r===0)continue;
  const radius=shoreRadius(w,x/r,z/r);
  pos.setXYZ(i,x*radius*b.rx,0,z*radius*b.rz);
 }
 // A coarse silhouette probe for the two tall masonry structures. Store
 // metre offsets rather than absolute county coordinates in the varying.
 if(plan){
  const beacon=plan.id==='keeper_pier',data=new Float32Array(pos.count*4);
  const dx=(beacon?14:20)-b.x,dz=(beacon?79:48)-b.z;
  for(let i=0;i<pos.count;i++){
   const x=dx-pos.getX(i),z=dz-pos.getZ(i);
   data[i*4]=plan.c*x+plan.s*z;
   data[i*4+1]=plan.c*z-plan.s*x;
   data[i*4+2]=(beacon?59.1:46.3)-w.level;
   data[i*4+3]=beacon?6.8:10.5;
  }
  g.setAttribute('waterLandmark',new THREE.BufferAttribute(data,4));
 }
 g.computeBoundingSphere();
 return setWaterDepth(g,(x,y,z)=>shoreDepth(w,x+b.x,z+b.z));
}

const ADMIT_DISTANCE=250,RETAIN_DISTANCE=380;

export function authoredSiteDistance(plan,position){
 const dx=position.x-plan.x,dz=position.z-plan.z,lx=plan.c*dx-plan.s*dz,lz=plan.s*dx+plan.c*dz;
 return Math.hypot(Math.max(0,Math.abs(lx)-plan.width/2),Math.max(0,Math.abs(lz)-plan.depth/2));
}

// One private preparation slot, shared with the terrain streaming deadline.
// Detail starts preparing in the existing retention band, but its visible
// admission distance is unchanged. The recognition shell owns the site until
// the complete instance and its garden can be published together.
export function updateAuthoredSites(world,position){
 if(!world.authoredRenderer||!world.scene)return;
 world.headlandModels?.prepare(position);
 world.siteDetails?.update(position);
 world.authoredSiteInstances ||= new Map();
 const candidates=[];
 for(const plan of world.authored().near(position.z,520)){
  const distance=authoredSiteDistance(plan,position);
  if(distance<=RETAIN_DISTANCE)candidates.push({plan,distance});
 }
 const wanted=new Set(candidates.map(c=>c.plan.id));
 for(const [id,instance]of world.authoredSiteInstances)if(!wanted.has(id)){
  world.siteDetails?.release(id);world.release(instance);world.authoredSiteInstances.delete(id);world.streamRevision++;
 }
 const preparation=world.authoredSitePreparation;
 if(preparation&&!wanted.has(preparation.plan.id))cancelAuthoredSitePreparation(world);
 publishAuthoredSite(world,position);
 // A prepared but still distant neighbour must not monopolize the only slot
 // after a turn brings another destination into the visible admission band.
 if(world.authoredSitePreparation&&authoredSiteDistance(world.authoredSitePreparation.plan,position)>ADMIT_DISTANCE&&
  candidates.some(c=>c.plan.id!==world.authoredSitePreparation.plan.id&&c.distance<=ADMIT_DISTANCE&&!world.authoredSiteInstances.has(c.plan.id)))cancelAuthoredSitePreparation(world);
 if(world.authoredSitePreparation)return;
 const next=candidates.filter(c=>!world.authoredSiteInstances.has(c.plan.id))
  .sort((a,b)=>a.distance-b.distance||a.plan.id.localeCompare(b.plan.id))[0];
 if(next){
  world.siteDetails?.prepare(next.plan.id);
  world.authoredSitePreparation={plan:next.plan,task:buildAuthoredSite(world,next.plan),ready:false};
 }
}

export function advanceAuthoredSites(world,position,deadline){
 const preparation=world.authoredSitePreparation;
 if(!preparation||preparation.ready)return;
 try{
  while(performance.now()<deadline){
   const result=preparation.task.next();
   if(result.done){
    preparation.instance=result.value;preparation.task=null;preparation.ready=true;
    publishAuthoredSite(world,position);return;
   }
  }
 }catch(error){
  cancelAuthoredSitePreparation(world);throw error;
 }
}

function publishAuthoredSite(world,position){
 const preparation=world.authoredSitePreparation;
 if(!preparation?.ready||authoredSiteDistance(preparation.plan,position)>ADMIT_DISTANCE)return;
 const instance=preparation.instance;
 world.siteDetails?.attach(instance.site,preparation.plan.id);
 world.scene.add(instance.group);world.authoredSiteInstances.set(preparation.plan.id,instance);
 world.authoredSitePreparation=null;world.streamRevision++;
}

export function cancelAuthoredSitePreparation(world){
 const preparation=world.authoredSitePreparation;if(!preparation)return;
 world.authoredSitePreparation=null;
 try{
  world.siteDetails?.release(preparation.plan.id);
  if(preparation.ready)world.release(preparation.instance);
  else preparation.task.return();
 }finally{world.authoredRenderer?.cancelBuild?.(preparation.plan);}
}

export function authoredSitesReady(world,position){
 if(!world.authoredRenderer||!world.scene)return true;
 return world.authored().near(position.z,520).every(plan=>
  authoredSiteDistance(plan,position)>ADMIT_DISTANCE||world.authoredSiteInstances?.has(plan.id));
}

export function* buildAuthoredSite(world,plan){
 const group=new THREE.Group();group.name=`Resident campus ${plan.id}`;group.position.set(plan.x,0,plan.z);
 let complete=false;
 try{
  const site=world.authoredRenderer.buildSteps?yield* world.authoredRenderer.buildSteps(plan):world.authoredRenderer.build(plan);
  site.position.set(0,plan.y,0);site.rotation.y=plan.angle;group.add(site);yield;
  registerPracticalLights(group,site,plan);group.userData.authoredSites=[plan.id];
  let processed=0;
  for(const [i,l]of (site.userData.lightSources||[]).entries()){
   if(processed++%16===0)yield;
   if(l.kind==='street'&&site.userData.practicalLights?.some(p=>Math.hypot(p.position[0]-l.x,p.position[1]-l.y,p.position[2]-l.z)<.6))continue;
   const p=sitePoint(plan,l.x,l.z),source={...l,id:plan.id+':local:'+i,x:p.x,y:plan.y+l.y,z:p.z,angle:plan.angle};
   if(l.kind==='street')(group.userData.streetLamps||=[]).push({...source,headX:p.x,headY:source.y,y:plan.y+(l.ground||0)});
   else (group.userData.localLights||=[]).push(source);
  }
  const garden=[];
  for(const t of site.userData.authoredPlants||[]){
   if(processed++%32===0)yield;
   garden.push({...t,...sitePoint(plan,t.x,t.z)});
  }
  if(garden.length){
   if(world.undergrowth?.buildGarden)yield* world.undergrowth.buildGarden(world,group,garden,plan.x,plan.z);
   else world.undergrowth?.populateGarden(world,group,garden,plan.x,plan.z);
  }
  if(plan.waterLayout){
   yield;const w=plan.waterLayout,b=w.basin,g=basinSurface(w,plan),water=new THREE.Mesh(g,world.lakeMaterial);
   water.position.set(b.x,w.level,b.z);site.add(water);(site.userData.ownedGeometries||=[]).push(g);
  }
  complete=true;return{group,plan,site};
 }finally{if(!complete)world.release({group,plan});}
}

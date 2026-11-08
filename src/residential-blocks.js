import {finishBuild} from './cooperative.js';
import Alea from 'alea';
import {planHousing,housingColliders} from './housing-plan.js';
import {connectedTrees} from './tree-groves.js';

/** Rear terraces face a local lane; their gardens meet the highway-front gardens. */
export function extendResidentialBlock(lots,village,seed,roadCenter,roadHeight){
 const r=Alea('residential-block-v1',String(seed),village.id);
 if(lots[0]?.fogTown||r()<.28)return lots;
 const sides=r()<.35?[r()<.5?-1:1]:[-1,1],rearOffset=Math.max(...lots.map(l=>l.far))+28,laneOffset=rearOffset+15,end=122;
 const block={id:village.id,z:village.z,sides,laneOffset,end,density:'residential'};
 lots[0].neighborhood=block;
 for(const side of sides)for(let i=0;i<4;i++){
  const routeZ=village.z+(i-1.5)*31+(r()-.5)*3,offset=rearOffset,slope=(roadCenter(routeZ+1)-roadCenter(routeZ-1))/2;
  const nx=side/Math.hypot(1,slope),nz=-side*slope/Math.hypot(1,slope),width=14+r()*3,depth=6.2+r();
  const id=`${village.id}:rear:${side}:${i}`,lot={id,index:id,villageId:village.id,settlement:true,type:'cottage',routeZ,roadX:roadCenter(routeZ),side,angle:Math.atan2(-nx,-nz),nx:-nx,nz:-nz,x:roadCenter(routeZ)+nx*offset,y:roadHeight(routeZ)+.12,z:routeZ+nz*offset,width,depth,offset,near:offset-10,far:offset+20,lotHalfWidth:width/2+2.1,variant:Math.floor(r()*3),decay:.3+r()*.5,fogTown:false,district:'residential',residentialRow:1,housingKind:r()<.78?'row_houses':'detached',facadeTone:Math.floor(r()*5),accessHalfWidth:2.8,rooms:1};
  lot.housing=planHousing(lot,seed);lot.floors=lot.housing.floors;lot.height=lot.housing.height;lot.far=lot.offset+lot.housing.back+.7;lot.colliders=housingColliders(lot.housing);lots.push(lot);
 }
 return lots;
}

/** Local lane rectangles in road-relative coordinates, shared by grading and paving. */
export function blockLanes(block){
 return block.sides.flatMap(side=>[
  {side,min:block.laneOffset-3.3,max:block.laneOffset+3.3,z0:block.z-block.end,z1:block.z+block.end},
  ...[-1,1].map(end=>({side,min:8.2,max:block.laneOffset+3.3,z0:block.z+end*block.end-3.3,z1:block.z+end*block.end+3.3}))
 ]);
}
export function laneInfluence(lanes,x,z,roadCenter){
 let weight=0;for(const l of lanes){const offset=(x-roadCenter(z))*l.side,edge=Math.max(l.min-offset,offset-l.max,l.z0-z,z-l.z1,0);weight=Math.max(weight,1-Math.min(1,edge/4)**2*(3-2*Math.min(1,edge/4)));}return weight;
}

/** Fill parcel seams with layered planting, leaving access and usable lawns clear. */
export function neighborhoodPlantings(lots,seed,ox,oz,roadCenter,roadHalfWidth,lanes,treeAllowed=()=>true){return finishBuild(buildNeighborhoodPlantings(lots,seed,ox,oz,roadCenter,roadHalfWidth,lanes,treeAllowed));}
export function* buildNeighborhoodPlantings(lots,seed,ox,oz,roadCenter,roadHalfWidth,lanes,treeAllowed=()=>true){
 const r=Alea('residential-green-seams-v2',String(seed),String(ox),String(oz)),plants=[],trees=[];
 const homes=lots.filter(l=>l.housing);if(!homes.length)return {plants,trees};
 const owns=(x,z)=>x>=ox-32&&x<ox+32&&z>=oz-32&&z<oz+32;
 const addTree=t=>{if(owns(t.x,t.z))trees.push(t);};
 const checkTree=function*(tree){const answer=treeAllowed(tree);return answer&&typeof answer.next==='function'&&typeof answer[Symbol.iterator]==='function'?yield* answer:answer;};
 function allowed(x,z,margin){
  if(Math.abs(x-roadCenter(z))<roadHalfWidth(z)+2.3||laneInfluence(lanes,x,z,roadCenter)>.02)return false;
  for(const l of lots){const c=Math.cos(l.angle),s=Math.sin(l.angle),dx=x-l.x,dz=z-l.z,u=c*dx-s*dz,v=s*dx+c*dz;
   if(l.commons&&Math.abs(z-l.commons.z)<l.commons.halfLength+2&&(x-roadCenter(z))*l.commons.side>l.commons.near-2&&(x-roadCenter(z))*l.commons.side<l.commons.far+2)return false;
   if(!l.housing){if(Math.abs(u)<l.lotHalfWidth+margin&&v>l.near-l.offset-margin&&v<l.far-l.offset+margin)return false;continue;}
   if(l.housing.parts.some(p=>(p.solid||/path|driveway|walk|surface/.test(p.role))&&Math.abs(u-p.x)<p.w/2+margin&&Math.abs(v-p.z)<p.d/2+margin))return false;
   if(l.housing.trees.some(t=>Math.hypot(u-t.x,v-t.z)<margin+1.2))return false;
  }return true;
 }
 // Street trees occupy genuine gaps between neighboring entrances, not lawns at random.
 for(const side of [-1,1])for(const row of [0,1]){
  yield;
  const line=homes.filter(l=>l.side===side&&(l.residentialRow||0)===row).sort((a,b)=>a.routeZ-b.routeZ);
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],z=(a.routeZ+b.routeZ)/2;
   if(b.routeZ-a.routeZ>48)continue;
   const offset=row?a.offset+10.3:roadHalfWidth(z)+4.1,x=roadCenter(z)+side*offset;
   const q=Alea('street-tree-companions',String(seed),a.id,b.id),pair=[-1,1].map((v,j)=>({id:`street-grove:${a.id}:${b.id}:${j}`,x:x+(q()-.5)*.5,z:z+v*(1.7+q()*.35),scale:.65+q()*.20,rotation:q()*6.28,conifers:0}));
   if(!pair.some(t=>owns(t.x,t.z)))continue;
   let blocked=false;for(const t of pair)if(!allowed(t.x,t.z,1.8)||!(yield* checkTree(t))){blocked=true;break;}
   if(blocked)continue;
   for(const t of pair){addTree(t);if(!owns(t.x,t.z))continue;for(let j=0;j<6;j++){const angle=j*2.399,px=t.x+Math.cos(angle)*1.2,pz=t.z+Math.sin(angle)*1.2;if(allowed(px,pz,.5))plants.push({x:px,z:pz,size:.9+r()*.5,kind:j%2?'grass':'fern'});}}
  }
 }
 // A planted neighborhood envelope includes the spaces between rows and the
 // outside verge of local lanes. Distant open-country fields are unaffected.
 const nearHome=(x,z)=>homes.some(l=>{const c=Math.cos(l.angle),s=Math.sin(l.angle),dx=x-l.x,dz=z-l.z,u=c*dx-s*dz,v=s*dx+c*dz;
  return Math.abs(u)<l.lotHalfWidth+21&&v>Math.min(l.near-l.offset,-l.depth/2)-23&&v<l.housing.back+19;
 });
 // World-anchored garden copses cross chunk edges without becoming isolated
 // single trees. Validate the entire copse before assigning its roots to chunks.
 const step=16,halo=8;
 for(let gx=Math.floor((ox-32-halo)/step);gx<=Math.floor((ox+32+halo)/step);gx++)for(let gz=Math.floor((oz-32-halo)/step);gz<=Math.floor((oz+32+halo)/step);gz++){
  yield;
  const q=Alea('residential-groves-v1',String(seed),String(gx),String(gz)),cx=(gx+.5)*step+(q()-.5)*4,cz=(gz+.5)*step+(q()-.5)*4,candidates=[];
  if(cx+5.4<ox-32||cx-5.4>=ox+32||cz+5.4<oz-32||cz-5.4>=oz+32)continue;
  for(let j=0;j<4;j++){
   const angle=j*2.399+q()*.4,rad=3.4+q()*2,x=cx+Math.cos(angle)*rad,z=cz+Math.sin(angle)*rad;
   const t={id:`garden-grove:${gx}:${gz}:${j}`,x,z,scale:.72+q()*.27,rotation:q()*Math.PI*2,conifers:q()<.18?1:0};
   if(nearHome(x,z)&&allowed(x,z,2.7)&&(yield* checkTree(t)))candidates.push(t);
  }
  for(const t of connectedTrees(candidates,8,2,'x','z')){
   addTree(t);if(!owns(t.x,t.z))continue;
   // A low skirt underneath crowns fills the trunk-to-ground gap.
   for(let j=0;j<7;j++){const a=q()*Math.PI*2,rad=1.1+q()*1.6,px=t.x+Math.cos(a)*rad,pz=t.z+Math.sin(a)*rad;
    if(allowed(px,pz,.6))plants.push({x:px,z:pz,size:1.25+q()*1.25,kind:j%3===0?'fern':'shrub'});
   }
  }
 }
 // Overlapping groups of shrubs knit the remaining gaps together. Leave small
 // clearings and respect every solid, play surface, walkway and driveway.
 for(let i=0;i<300&&plants.length<280;i++){
  if(i%16===0)yield;
  const x=ox+(r()-.5)*64,z=oz+(r()-.5)*64;
  if(!nearHome(x,z)||!allowed(x,z,.7))continue;
  const patch=Math.sin(x*.071+seed)*Math.cos(z*.063-seed*.01);
  if(patch<-.45)continue;
  for(let j=0;j<4;j++){const px=x+(r()-.5)*2.7,pz=z+(r()-.5)*2.7;if(allowed(px,pz,.65))plants.push({x:px,z:pz,size:1.35+r()*1.65,kind:r()<.2?'fern':r()<.16?'grass':'shrub'});}
 }

 return {plants:plants.slice(0,280),trees};
}

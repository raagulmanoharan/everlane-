import {countyInterchanges,sampleCountyRoad} from './county-interchanges.js';
import * as THREE from 'three';

const cache=new WeakMap();
const tile=(x,z)=>`${Math.floor((x+32)/64)},${Math.floor((z+32)/64)}`;

// These are the actual road envelopes, not a guessed triangular island. Leave
// both the main carriageway and the curved slip road an independent shoulder.
export function junctionGuidanceClearance(atlas,x,z){
 const trunk=atlas.trunkAt(z);
 let gap=Math.abs(x-trunk.x)-trunk.halfWidth;
 for(const q of atlas.candidates(x,z))if(q.structure==='ground')gap=Math.min(gap,q.distance-q.width/2);
 return gap;
}
const corners=p=>{
 const c=Math.cos(p.heading),s=Math.sin(p.heading),out=[];
 for(const x of [-p.width/2,0,p.width/2])for(const z of [-p.length/2,0,p.length/2])out.push([p.x+x*c+z*s,p.z-x*s+z*c]);
 return out;
};

/** Finite deterministic plan: eight legal departures, never opposing entries. */
export function countyJunctionGuidance(atlas){
 if(cache.has(atlas))return cache.get(atlas);
 const props=[],byTile=new Map();
 for(const a of countyInterchanges(atlas).approaches){
  if(!a.exit)continue;
  const start=a.bend.connections[0].node===a.node.id;
  const at=distance=>{
   const q=sampleCountyRoad(atlas,a.bend,start?distance:a.bend.length-distance),t=atlas.trunkAt(q.z);
   const x=(t.x+a.side*t.halfWidth+q.x-a.side*q.width/2)/2;
   return {x,z:q.z};
  };
  const place=(kind,distance,width,length,height)=>{
   const p=at(distance),before=at(distance-.5),after=at(distance+.5),heading=Math.atan2(after.x-before.x,after.z-before.z);
   const item={id:`junction-guide:${a.id}:${kind}:${distance}`,approach:a.id,kind,...p,heading,width,length,height,distance};
   if(corners(item).some(([x,z])=>junctionGuidanceClearance(atlas,x,z)<.60))return null;
   props.push(item);const key=tile(p.x,p.z);if(!byTile.has(key))byTile.set(key,[]);byTile.get(key).push(item);return item;
  };
  // Three widely spaced, faded cones preface the island. They sit beyond the
  // painted gore, never down the centre of an otherwise open traffic lane.
  for(const d of [17,20,23])place('cone',d,.52,.52,.68);
  const nose=place('nose',27,.84,3.6,.70);
  if(!nose)continue;
  // Short joined tapered blocks read as one splitter. The island follows the
  // opening between the roads rather than duplicating either roadside rail.
  for(const d of [30,33,36,39,42])place('divider',d,.82,3.10,.92);
  place('chevron',31,.90,.16,1.55);
 }
 const result={props,byTile};cache.set(atlas,result);return result;
}

export function junctionGuidanceForTile(atlas,ox,oz){
 return countyJunctionGuidance(atlas).byTile.get(`${Math.round(ox/64)},${Math.round(oz/64)}`)||[];
}

/** The render and physical models consume the same static dimensions. */
export function countyJunctionGuidanceColliders(world,z,radius=96){
 if(!world.county)return [];
 return countyJunctionGuidance(world.county).props.filter(p=>p.kind!=='cone'&&p.kind!=='chevron'&&Math.abs(p.z-z)<radius+p.length)
  .map(p=>({id:p.id,x:p.x,y:baseHeight(world,p)+p.height/2,z:p.z,
   halfExtents:[p.width/2,p.height/2,p.length/2],rotationY:p.heading}));
}

function baseHeight(world,p){return Math.min(...corners(p).map(([x,z])=>world.groundHeightAt(x,z)))-.045;}

/** Shared concrete, rubber/steel, faded orange and existing road-paint batches.
 * The reference is the middle-left panel of the generated closeout board.
 * No textures, live objects, lights or per-frame work are allocated here.
 */
export function* buildCountyJunctionGuidance(world,ox,oz,add){
 if(!world.county)return;
 const concrete=world.pavements.concrete,metal=world.roadsideMetal,
  dark=world.buildingKit?.dark||metal,orange=world.buildingKit?.fadedRed||concrete,
  paint=world.paintMaterial||concrete,yellow=world.centerPaintMaterial||paint;
 for(const p of junctionGuidanceForTile(world.county,ox,oz)){
  yield;
  const base=baseHeight(world,p);
  const emit=(geometry,material)=>{geometry.rotateY(p.heading);geometry.translate(p.x-ox,base,p.z-oz);add(geometry,material);};
  const box=(x,y,z,w,h,d,m)=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);emit(g,m);};
  const cone=(top,bottom,h,y,m)=>{const g=new THREE.CylinderGeometry(top,bottom,h,7,1,false);g.translate(0,y,0);emit(g,m);};
  if(p.kind==='cone'){
   box(0,.045,0,.52,.09,.52,dark);
   cone(.030,.225,.58,.38,orange);
   cone(.119,.166,.14,.35,paint);
   cone(.060,.093,.10,.55,paint);
  }else if(p.kind==='nose'){
   // A layered low impact cushion in front of the concrete, rather than a
   // square unprotected wall planted at the very tip of the merge.
   for(let i=0;i<3;i++)box(0,.34,-1.17+i*1.16,.78,.64,1.10,metal);
   box(0,.35,-1.79,.82,.64,.06,dark);
   for(const side of [-1,1])box(side*.25,.35,-1.83,.15,.52,.018,yellow);
  }else if(p.kind==='divider'){
   // New Jersey profile: wide planted foot, sloping lower shoulder, narrow
   // crest. Existing rough concrete maps weather the faces without new images.
   const profile=[[-.41,0],[-.40,.13],[-.21,.43],[-.15,.92],[.15,.92],[.21,.43],[.40,.13],[.41,0]];
   const pos=[],uv=[],idx=[];
   for(const z of [-p.length/2,p.length/2])for(const [x,y]of profile){pos.push(x,y,z);uv.push(z/2.4,y/1.7);}
   for(let i=0;i<profile.length;i++){const n=(i+1)%profile.length;idx.push(i,i+8,n,n,i+8,n+8);}
   for(let i=1;i<profile.length-1;i++){idx.push(0,i,i+1,8,9+i,8+i);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();emit(g,concrete);
   box(0,.95,0,.12,.09,.22,paint);
  }else{
   box(0,.57,0,.075,1.14,.075,metal);
   box(0,1.15,0,.90,.70,.075,dark);
   // Geometry stripes remain sharp without a new sign texture/atlas. Both
   // sides use the same restrained, non-emissive old yellow paint.
   for(const face of [-1,1])for(const y of [-.20,.08]){
    const vertices=[[-.38,1.15+y-.07,face*.04],[.38,1.15+y+.11,face*.04],[-.38,1.15+y+.06,face*.04],[.38,1.15+y+.24,face*.04]];
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices.flat(),3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));g.setIndex(face>0?[0,1,2,2,1,3]:[0,2,1,2,3,1]);g.computeVertexNormals();emit(g,yellow);
   }
  }
 }
}

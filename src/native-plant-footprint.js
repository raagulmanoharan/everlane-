import * as THREE from 'three';

export const nativePlantRandom=(n,s)=>{const v=Math.sin(n*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};

/** The renderer and clearance planner must use exactly the same shape/scale.
 * This is construction-time work only; boxes are cached on shared prototypes. */
export function nativePlantVariant(p,ox,oz,seed){
 const kind=p.kind||'shrub',count=kind==='shrub'?6:3;
 const base=Math.floor(nativePlantRandom(ox,oz+seed)*6);
 return {kind,variant:kind==='shrub'?(base+Math.floor(nativePlantRandom(p.x*11+p.z*7,seed)*2))%6:Math.floor(nativePlantRandom(p.x*11+p.z*7,seed)*count)};
}

const up=new THREE.Vector3(0,1,0),q=new THREE.Quaternion(),rotation=new THREE.Quaternion(),position=new THREE.Vector3(),scaling=new THREE.Vector3(),footprintMatrix=new THREE.Matrix4();
export function nativePlantMatrix(p,kind,normal,groundY=0,target=new THREE.Matrix4()){
 q.setFromUnitVectors(up,normal);
 q.multiply(rotation.setFromAxisAngle(up,nativePlantRandom(p.x,p.z)*Math.PI*2));
 const scale=kind==='shrub'?p.size*.075:kind==='fern'?THREE.MathUtils.clamp(p.size*.68,.36,1.25):THREE.MathUtils.clamp(p.size*.85,.55,1.9),width=.80+nativePlantRandom(p.z,p.x+19)*.45;
 return target.compose(position.set(p.x,groundY-.035,p.z),q,scaling.set(scale*width,scale*(.88+nativePlantRandom(p.x+17,p.z)*.24),scale/width));
}

const sharedBounds=new WeakMap();
export function nativePlantFootprint(prototype,p,normal){
 if(!prototype)return null;
 let bounds=sharedBounds.get(prototype);
 if(!bounds){bounds=new THREE.Box3();for(const stage of prototype.stages)for(const {geometry} of stage.parts){geometry.computeBoundingBox();bounds.union(geometry.boundingBox);}sharedBounds.set(prototype,bounds);}
 const matrix=nativePlantMatrix(p,prototype.kind,normal,0,footprintMatrix);matrix.setPosition(0,-.035,0);
 const box=bounds.clone().applyMatrix4(matrix),height=Math.max(0,box.max.y),radius=Math.hypot(Math.max(Math.abs(box.min.x),Math.abs(box.max.x)),Math.max(Math.abs(box.min.z),Math.abs(box.max.z)));
 // Coherent bend is bounded by .425 of height; include small vehicle brushing.
 return {radius:radius+height*.45+.12,height:height+.05,restRadius:radius,bounds:box};
}

// Wild ferns, oat clumps and shrubs are a separate planting pass. Preserve
// their seed and root, and fit both model levels, including wind and brush.
export function fitNativeVerge(prototype,p,normal,matrix,pavement){
 const gap=Math.min(p.clearance,pavement?.records?pavement.at(p.x,p.z,matrix.elements[13]):Infinity);
 if(gap>=8)return true;
 if(gap<=.16)return false;
 const {radius}=nativePlantFootprint(prototype,p,normal);
 if(radius>gap-.04)matrix.scale(scaling.setScalar((gap-.16)/(radius-.12)));
 return true;
}

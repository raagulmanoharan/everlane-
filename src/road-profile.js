import * as THREE from 'three';

// Metres, not texture displacement: the same stations are consumed by the
// visible carriageway and Jolt. The rural edge is a bevel, never a kerb.
export const HIGHWAY_STATION_STEP=2;
export const HIGHWAY_COLUMNS=9;
const profiles=new WeakMap();
const accessBands=new WeakMap();
function countyAccessWeight(world,z){
 const county=world.county;if(!county)return 1;
 let bands=accessBands.get(county);
 if(!bands){
  bands=[];
  for(const q of [...(county.manifest.access||[])].sort((a,b)=>a.minZ-b.minZ)){
   const last=bands.at(-1);
   if(last&&q.minZ<=last[1]+1)last[1]=Math.max(last[1],q.maxZ);
   else bands.push([q.minZ,q.maxZ]);
  }
  accessBands.set(county,bands);
 }
 let lo=0,hi=bands.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(bands[mid][1]<z)lo=mid+1;else hi=mid;}
 let distance=Infinity;
 for(const i of [lo-1,lo]){const b=bands[i];if(b)distance=Math.min(distance,Math.max(b[0]-z,z-b[1],0));}
 return THREE.MathUtils.smoothstep(distance,0,25);
}
export function highwayProfileWeight(world,z){
 let weight=countyAccessWeight(world,z);
 for(const q of [z-20,z,z+20]){
  const bridge=world.bridgeAt?.(q);
  if(bridge){const distance=Math.max(bridge.start-z,z-bridge.end,0);weight=Math.min(weight,THREE.MathUtils.smoothstep(distance,0,20));}
 }
 // Keep the existing independent underpass slab flush at both approaches.
 if(world.authored)for(const q of [z-16,z-8,z,z+8,z+16])if(world.authored().underpassAt(q))weight=Math.min(weight,THREE.MathUtils.smoothstep(Math.abs(q-z),0,16));
 return weight;
}
export function highwayCrossSection(world,z){
 let cache=profiles.get(world);if(!cache){cache=new Map();profiles.set(world,cache);}if(cache.has(z))return cache.get(z);
 const half=world.roadHalfWidth(z),center=world.roadCenter(z),base=world.roadHeight(z),weight=highwayProfileWeight(world,z);
 const ragged=(Math.sin(z*.81+(world.seed||0)*.01)*.055+Math.sin(z*1.73+2.1)*.030)*weight;
 const offsets=[-half-.34-ragged,-half,-half+.28,-half*.5,0,half*.5,half-.28,half,half+.34+ragged];
 const heights=[.020,.12,.135,.205,.23,.205,.135,.12,.020];
 const points=offsets.map((x,i)=>[center+x,base+THREE.MathUtils.lerp(.06,heights[i],weight),z]);
 if(cache.size>=2048)cache.delete(cache.keys().next().value);cache.set(z,points);return points;
}
export function highwaySurfaceAt(world,x,z){
 const points=highwayCrossSection(world,z);
 for(let i=1;i<points.length;i++)if(x<=points[i][0]){
  const a=points[i-1],b=points[i],t=THREE.MathUtils.clamp((x-a[0])/(b[0]-a[0]),0,1);
  return THREE.MathUtils.lerp(a[1],b[1],t);
 }
 return points.at(-1)[1];
}
export function* buildHighwayProfile(world,ox,oz,group,{length=world.size,step=HIGHWAY_STATION_STEP,shoulder=false,lower=0}={}){
 const positions=[],uv=[],surfaceRoad=[],indices=[],columns=shoulder?8:HIGHWAY_COLUMNS;
 for(let j=0;j<=length/step;j++){
  if(j%8===0)yield;
  const z=oz-length/2+j*step,c=world.roadCenter(z),half=world.roadHalfWidth(z);
  const points=shoulder?[-1,1].flatMap(side=>[.16,.50,1.05,1.8].map(d=>{
   const x=c+side*(half+d),deck=world.bridgeAt?.(z)||world.authored?.().underpassAt(z);
   const y=deck?world.roadHeight(z)+.035:world.groundHeightAt(x,z)+.018;
   return [x,y,z];
  })):highwayCrossSection(world,z);
  for(const [x,y]of points){positions.push(x-ox,y-lower,z-oz);uv.push((x-c)/3.8,z/3.8);surfaceRoad.push(x-c,half);}
  if(j)for(let k=0;k<columns-1;k++){
   if(world.highwayActive&&!world.highwayActive(z-step/2))continue;
   if(shoulder&&(world.bridgeAt?.(z-step/2)||world.authored?.().underpassAt(z-step/2)))continue;
   if(shoulder&&k===3)continue;
   if(shoulder&&world.county){
    const x=(points[k][0]+points[k+1][0])*.5,q=world.county.nearest(x,z-step/2,{ground:true,radius:20});
    // The ramp's owned pavement replaces the verge inside a shared mouth.
    // Do not draw a muddy strip through the traversable auxiliary lane.
    if(q&&q.distance<q.width*.5+.12&&Math.abs(q.y-world.roadHeight(z-step/2))<.3)continue;
   }
   const a=(j-1)*columns+k,b=a+columns;
   if(shoulder&&k<3)indices.push(a,a+1,b,b,a+1,b+1);
   else indices.push(a,b,a+1,b,b+1,a+1);
  }
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('surfaceRoad',new THREE.Float32BufferAttribute(surfaceRoad,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 const mesh=new THREE.Mesh(geometry,shoulder?world.vergeMaterial:world.roadMaterial);mesh.name=shoulder?'graded-shoulder':'crowned-highway';mesh.receiveShadow=true;
 group.add(mesh);group.userData.ownedGeometries.push(geometry);return mesh;
}

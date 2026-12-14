import * as THREE from 'three';
import poleAsset from './line-pole.json' with {type:'json'};
const rand=(n,seed)=>{let h=Math.imul(n|0,374761393)^Math.imul(seed|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;};
/** Stable runs of poles, interrupted around planned places and driveways. */
export function utilityPoleAt(world,index){
 if(world.regionAt?.(index*64)?.grassland>.25)return null;
 const village=(world.regionAt?.(index*64)?.weights.village||0)>.7;if(world.fogTownAt?.(index*64)>.25)return null;
 const block=Math.floor(index/14),side=rand(block,world.seed+503)<.5?-1:1;if(!world.county&&!village&&rand(block,world.seed+509)<.28)return null;
 const z=index*64,x=world.roadCenter(z)+side*(village?world.roadHalfWidth(z)+2.8:15.2+rand(index,world.seed+511)*1.4);
 if(world.county&&(world.roadClearance(x,z)<2||world.waterAt(x,z)||world.bridgeAt(z)||!world.highwayActive(z)))return null;
 if(world.billboardExcludes?.(x,z)||world.discoveryExcludes?.(x,z,1)||world.liminalNear?.(z,48)||(!village&&world.buildingInfluence(x,z))||world.branchExcludes?.(x,z,3)||world.buildingAccess?.(side,z))return null;
 return {index,side,x,z,y:world.heightAt(x,z),height:8.3+rand(index,world.seed+523)*.9};
}
// The pole and all three spans share one indexed mesh. No cylinder objects,
// quaternions, material instances or geometry merges per wire segment.
function cable(vertices,colors,indices,a,b,dx){
 const x=b.x-a.x,z=b.z-a.z,r=.024/Math.hypot(x,z);
 for(let j=0;j<=8;j++){
   const t=j/8,u=a.x+x*t+dx,v=a.z+z*t-.13;
   const h=THREE.MathUtils.lerp(a.y+a.height,b.y+b.height,t)-.185-4.2*t*(1-t);
   const start=vertices.length/3;
   vertices.push(u+z*r,h,v-x*r,u,h+.026,v,u-z*r,h,v+x*r,u,h-.026,v);
   for(let k=0;k<4;k++){
     colors.push(5,6,7);
     if(!j)continue;
     const i=start+k,next=start+(k+1)%4;
     indices.push(i-4,next-4,i,i,next-4,next);
   }
 }
}
export function addUtilityLines(world,ox,oz,group){
 const index=Math.round(oz/64),pole=utilityPoleAt(world,index);
 if(!pole)return;
 const {position,color,index:faces}=poleAsset;
 const vertices=position.slice(),colors=color.slice(),indices=faces.slice();
 for(let i=0;i<vertices.length;i+=3){
   vertices[i]+=pole.x;
   vertices[i+1]=pole.y+vertices[i+1]*pole.height/8.82;
   vertices[i+2]+=pole.z;
 }
 const previous=utilityPoleAt(world,index-1);
 if(previous&&previous.side===pole.side){
   for(const dx of [-.97,0,.97])cable(vertices,colors,indices,previous,pole,dx);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('color',new THREE.Uint8BufferAttribute(colors,3,true));
 geometry.setIndex(indices);geometry.translate(-ox,0,-oz);geometry.computeVertexNormals();
 const mesh=new THREE.Mesh(geometry,world.utilityMaterial||world.roadsideDark);
 mesh.name='Timber distribution line';mesh.receiveShadow=true;mesh.castShadow=true;
 group.add(mesh);group.userData.ownedGeometries.push(geometry);group.userData.utilityPole=pole;
}

import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const rand=(n,seed)=>{let h=Math.imul(n|0,374761393)^Math.imul(seed|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;};
/** Stable runs of poles, interrupted around planned places and driveways. */
export function utilityPoleAt(world,index){
 if(world.regionAt?.(index*64)?.grassland>.25)return null;
 const village=(world.regionAt?.(index*64)?.weights.village||0)>.7;if(world.fogTownAt?.(index*64)>.25)return null;
 const block=Math.floor(index/14),side=rand(block,world.seed+503)<.5?-1:1;if(!village&&rand(block,world.seed+509)<.28)return null;
 const z=index*64,x=world.roadCenter(z)+side*(village?world.roadHalfWidth(z)+2.8:15.2+rand(index,world.seed+511)*1.4);
 if(world.billboardExcludes?.(x,z)||world.discoveryExcludes?.(x,z,1)||world.liminalNear?.(z,48)||(!village&&world.buildingInfluence(x,z))||world.branchExcludes?.(x,z,3)||world.buildingAccess?.(side,z))return null;
 return {index,side,x,z,y:world.heightAt(x,z),height:8.3+rand(index,world.seed+523)*.9};
}
export function addUtilityLines(world,ox,oz,group){
 const index=Math.round(oz/64),pole=utilityPoleAt(world,index);if(!pole)return;
 const parts=[],add=g=>parts.push(g),post=new THREE.CylinderGeometry(.11,.16,pole.height,6);post.translate(pole.x-ox,pole.y+pole.height/2,pole.z-oz);add(post);
 const cross=new THREE.BoxGeometry(2.2,.13,.13);cross.translate(pole.x-ox,pole.y+pole.height-.45,pole.z-oz);add(cross);
 for(const dx of [-.85,0,.85]){const insulator=new THREE.CylinderGeometry(.08,.10,.16,6);insulator.translate(pole.x-ox+dx,pole.y+pole.height-.29,pole.z-oz);add(insulator);}
 const previous=utilityPoleAt(world,index-1);
 if(previous&&previous.side===pole.side){for(const dx of [-.85,0,.85])for(let j=0;j<8;j++){
   const point=t=>new THREE.Vector3(THREE.MathUtils.lerp(previous.x,pole.x,t)-ox+dx,THREE.MathUtils.lerp(previous.y+previous.height,pole.y+pole.height,t)-.25-1.05*4*t*(1-t),THREE.MathUtils.lerp(previous.z,pole.z,t)-oz);
   const a=point(j/8),b=point((j+1)/8),delta=b.clone().sub(a),wire=new THREE.CylinderGeometry(.026,.026,delta.length(),4);wire.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));wire.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);add(wire);
 }}
 // Batched with one shared material per road tile; no animated mesh objects.
 const geometry=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,world.roadsideDark);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);group.userData.utilityPole=pole;
}

import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createWorldBoundary} from '../src/world-boundary.js';
import {createWorldBackdrop} from '../src/world-backdrop.js';

const boundary=createWorldBoundary(42),scene=new THREE.Scene(),texture=new THREE.Texture();
const world={scene,boundary:()=>boundary,heightAt:boundary.heightAt,rockTexture:texture,grassTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}},farTerrain:{position:new THREE.Vector3()}};
world.mobile=process.argv.includes('--phone');
const backdrop=createWorldBackdrop(world),used=new Set();
let maxWater=0,maxJoinError=0;
function checkJoins(meshes){
 meshes.sort((a,b)=>a.userData.mountainLOD-b.userData.mountainLOD);
 for(let level=0;level<2;level++){
  const fine=meshes[level],coarse=meshes[level+1],fp=fine.geometry.attributes.position,cp=coarse.geometry.attributes.position;
  const fineRows=Math.sqrt(fp.count),rows=Math.sqrt(cp.count),step=coarse.geometry.parameters.width/(rows-1),half=coarse.geometry.parameters.width/2;
  for(let i=0;i<fp.count;i++){
   const row=Math.floor(i/fineRows),col=i%fineRows;if(row&&col&&row<fineRows-1&&col<fineRows-1)continue;
   const x=(fine.position.x+fp.getX(i)-coarse.position.x+half)/step,z=(fine.position.z+fp.getZ(i)-coarse.position.z+half)/step;
   const ix=Math.min(rows-2,Math.max(0,Math.floor(x))),iz=Math.min(rows-2,Math.max(0,Math.floor(z))),u=x-ix,v=z-iz,k=iz*rows+ix;
   const h=THREE.MathUtils.lerp(THREE.MathUtils.lerp(cp.getY(k),cp.getY(k+1),u),THREE.MathUtils.lerp(cp.getY(k+rows),cp.getY(k+rows+1),u),v);
   maxJoinError=Math.max(maxJoinError,Math.abs(fp.getY(i)-h));
  }
 }
 assert(maxJoinError<.35,'LOD joins must follow the coarser surface, with only a 25 cm anti-crack overlap');
}
for(let i=0;i<12;i++){
 const p=new THREE.Vector3(i%2?5500:0,100,-i*4100);
 backdrop.update(p,{},true);
 const meshes=scene.children[0].children.filter(m=>Number.isInteger(m.userData.mountainLOD));
 assert.equal(meshes.length,3);for(const m of meshes){used.add(m.geometry.uuid);assert(Number.isFinite(m.geometry.attributes.position.getY(100)));}
 for(const m of meshes)assert(m.children.every(s=>s.renderOrder===2000+m.userData.mountainLOD));
 for(const m of scene.children[0].children)if(m.isMesh)assert.equal(m.renderOrder,3000);
 checkJoins(meshes);
 assert.equal(backdrop.state.vertices,169347);assert(!backdrop.state.pending);maxWater=Math.max(maxWater,backdrop.state.waterMeshes);
}
assert.equal(used.size,6,'all later updates must reuse the six startup buffers');assert(maxWater<=14,'water meshes remain bounded along long journeys');
// Supersede a partially built tile, then finish using only cooperative updates.
backdrop.update(new THREE.Vector3(0,100,-70000));
const destination=new THREE.Vector3(-4200,100,-82000);let slices=0;
do{backdrop.update(destination);assert(++slices<10000,'stale builds must not starve the latest request');}while(backdrop.state.pending);
checkJoins(scene.children[0].children.filter(m=>Number.isInteger(m.userData.mountainLOD)));
const maxSliceMs=backdrop.state.maxSliceMs;
backdrop.dispose();texture.dispose();assert.equal(scene.children.length,0);
console.log(JSON.stringify({passed:true,terrainBuffers:used.size,visibleVertices:169347,maxWater,maxJoinError,slices,maxSliceMs}));

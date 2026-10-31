import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createWorldBoundary} from '../src/world-boundary.js';
import {createWorldBackdrop} from '../src/world-backdrop.js';

const boundary=createWorldBoundary(42),scene=new THREE.Scene(),texture=new THREE.Texture();
const world={scene,boundary:()=>boundary,heightAt:boundary.heightAt,rockTexture:texture,grassTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}},farTerrain:{position:new THREE.Vector3()}};
const backdrop=createWorldBackdrop(world),used=new Set();
let maxWater=0;
for(let i=0;i<12;i++){
 const p=new THREE.Vector3(i%2?5500:0,100,-i*4100);
 backdrop.update(p,{},true);
 const meshes=scene.children[0].children.filter(m=>m.name==='Distant massifs'||m.name==='Foothills and middle ridges');
 assert.equal(meshes.length,2);for(const m of meshes){used.add(m.geometry.uuid);assert(Number.isFinite(m.geometry.attributes.position.getY(100)));}
 assert.equal(backdrop.state.vertices,82690);assert(!backdrop.state.pending);maxWater=Math.max(maxWater,backdrop.state.waterMeshes);
}
assert.equal(used.size,4,'all later updates must reuse the four startup buffers');assert(maxWater<=14,'water meshes remain bounded along long journeys');
backdrop.dispose();texture.dispose();assert.equal(scene.children.length,0);
console.log(JSON.stringify({passed:true,terrainBuffers:used.size,visibleVertices:82690,maxWater}));

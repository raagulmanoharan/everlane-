// Check physical support against the actual survey, including the optional
// photo spur beside the Old-Growth Grove's lean-to. No gameplay assertions.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {World} from '../src/world.js';
import {sitePoint} from '../src/authored-sites.js';
import {nearestJourney} from '../src/authored-journeys.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';

const county=readAtlas();
const context=new Proxy({},{get:(obj,k)=>obj[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>context})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,size:64,route:createCountyRoute(county),
  stoneTexture:texture,gravelTexture:texture,asphaltTexture:texture
});
const renderer=createAuthoredDiscoveryRenderer(world);

for(const [id,anchors] of Object.entries({
  hollow_grove:[[41.6,63.65,1.65]],
  orchard_screen:[[-45.5,82,5.15],[45.5,82,5.15],[-7,83.67,6.82]]
})){
  const p=world.authored().plan(id);
  const shapes=renderer.collidersFor(p);
  assert.deepEqual(shapes,renderer.build(p).userData.authoredColliders);
  for(const [cx,cz,minimum] of anchors){
    const shape=shapes.find(({center:[x,,z]})=>x===cx && z===cz);
    assert(shape,id+' missing physical support');
    const [w,h,d]=shape.halfExtents,base=shape.center[1]-h;
    let margin=Infinity;
    for(const x of [cx-w,cx,cx+w])for(const z of [cz-d,cz,cz+d]){
      const q=sitePoint(p,x,z);
      assert(Math.abs(world.groundHeightAt(q.x,q.z)-p.y-base)<.025,id+' unsupported foot');
      const lane=nearestJourney(p,x,z);
      margin=Math.min(margin,lane.distance-lane.width/2);
    }
    assert(margin>=minimum-.001,id+' intrudes on '+minimum+' m setback');
    console.log(id,cx,cz,'road edge',margin.toFixed(2),'m');
  }
}
renderer.dispose();
texture.dispose();

// Inspect shipped mesh coordinates too. The prominent additions above the
// court and pool must leave the lanes open, even between wall supports.
for(const id of ['orchard_screen','departure_court','blue_hour_lido',
                 'winter_conservatory','hollow_grove','sad_hill']){
  const p=world.authored().plan(id);
  const file=new URL('../public/assets/site-design/'+id+'.glb.gz',import.meta.url);
  const data=gunzipSync(readFileSync(file));
  const {scene}=await new GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  assert.equal(scene.children.length,1);
  const mesh=scene.children[0].geometry;
  assert(mesh.index.count>0 && mesh.index.count<=8000*3,id+' triangle budget');
  const positions=mesh.getAttribute('position');
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    if(id==='sad_hill')assert(Math.abs(x)>=6.05,'gate narrows the 12.1 m avenue');
    if(id==='orchard_screen' && Math.abs(x)<40.9 && y<42.88)
      assert(z>81.377,'steelwork covers the projection surface');
    if(y>=p.approach.clearance)continue;
    const lane=nearestJourney(p,x,z);
    assert(!lane || lane.distance>=lane.width/2+1.25,id+' fitting over the shoulder');
  }
  // The dial crosses the live entrance. Check its underside independently
  // of the vertex samples at the edges of the clock case.
  if(id==='departure_court'){
    mesh.computeBoundingBox();
    const ray=new THREE.Raycaster(new THREE.Vector3(0,0,-35.4),new THREE.Vector3(0,1,0));
    const hit=ray.intersectObject(scene,true)[0];
    assert(hit && hit.distance>6.4 && hit.distance<6.5,'clock headroom');
  }
  console.log(id,mesh.index.count/3,'triangles');
}

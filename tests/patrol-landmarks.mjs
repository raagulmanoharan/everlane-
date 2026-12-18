import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {nearestJourney} from '../src/authored-journeys.js';
import {crosstownStreet} from '../src/crosstown-street.js';
import {civicName} from '../src/crosstown-history.js';
import catalog from '../src/landmark-catalog.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
 county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county),
 surfaceUniforms:{surfaceWetness:{value:.94},surfaceSnow:{value:0}},
});
const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>context})};

// Count the released Blender geometry as well as the procedural foreground.
// These proxies do not need GLTF image decoding or a browser.
const glb=gunzipSync(readFileSync(new URL('../public/assets/headlands/north_observatory.glb.gz',import.meta.url)));
const json=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));
const counts=json.meshes.flatMap(mesh=>mesh.primitives.map(p=>json.accessors[p.indices].count/3));
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const glass=new THREE.MeshStandardMaterial({emissive:0xff9933}),metal=new THREE.MeshStandardMaterial();
const meshes=[];
function proxy(n,material){
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*9),3));
 meshes.push(geo);return new THREE.Mesh(geo,material);
}
world.stoneTexture=world.asphaltTexture=world.gravelTexture=texture;
world.hill={materials:{growth:{map:texture}}};
world.buildingKit={landmarks:{state:{types:4},cloneAsset:kind=>proxy(catalog.models[kind].near.triangles,glass)}};
world.headlandModels={has:plan=>plan.headland==='meridian',instance(){const g=new THREE.Group();for(const n of counts)g.add(proxy(n,metal));return g;}};
const renderer=createAuthoredDiscoveryRenderer(world);
try{
 for(const id of ['north_observatory','blue_hour_lido','orchard_screen']){
  const p=world.authored().plan(id),site=renderer.build(p),data=site.userData;
  assert(data.authoredDiscovery.triangles<=p.budget.triangles,id+' exceeds triangle cap');
  assert(data.authoredColliders.length<=p.budget.colliders);
  assert(data.authoredDiscovery.drawCalls<=p.budget.drawCalls);
  if(id!=='north_observatory'){
   const oats=site.getObjectByName('Seeded oat banks');
   assert(oats?.isInstancedMesh&&oats.count>1300);
   const m=new THREE.Matrix4(),root=new THREE.Vector3();
   for(let i=0;i<oats.count;i+=13){
    oats.getMatrixAt(i,m);root.setFromMatrixPosition(m);
    const q=nearestJourney(p,root.x,root.z);
    assert(!q||q.distance>q.width/2+1.6,'seeded oats reach carriageway');
    if(id==='orchard_screen')assert(Math.abs(root.x)>5,'centre aisle clear');
   }
   oats.dispose();
  }
  if(id==='north_observatory'){
   assert.equal(p.headland,'meridian');
   assert.equal(data.lightSources.length+data.practicalLights.length+data.redFillZones.length,0);
   site.traverse(o=>{if(o.isMesh)assert(!o.material.emissive?.getHex(),'island feed is disconnected');});
   assert.equal(glass.emissive.getHex(),0xff9933,'annex clone must leave other buildings unchanged');
   const pole=data.authoredColliders.find(c=>c.center[0]===60&&c.center[2]===-38);
   assert(pole&&pole.halfExtents[1]>1);
   const q=nearestJourney(p,60,-38);
   assert(q.distance>q.width/2+Math.hypot(...pole.halfExtents));
  }else if(id==='blue_hour_lido'){
   const wet=site.children.find(o=>o.material?.userData.water);
   const geo=wet.geometry;
   geo.computeBoundingBox();assert(geo.boundingBox.max.y<.12);
   assert.equal(geo.index.count,7*64*3,'only seven patches of standing water');
  }else{
   assert(data.authoredPlants.length>200);
   const sheet=site.children.find(o=>o.geometry?.attributes.color);
   assert(sheet.geometry.attributes.color.count>1000,'weathered image face');
  }
  console.log(id,data.authoredDiscovery.triangles+' triangles',data.authoredColliders.length+' solids');
 }
 assert.equal(renderer.state.sharedTextures,3);
}finally{
 renderer.dispose();metal.dispose();glass.dispose();texture.dispose();meshes.forEach(g=>g.dispose());
}

const lots=county.manifest.districtLots.filter(l=>civicName(l));
assert.equal(lots.filter(l=>civicName(l)==='flats').length,4);
assert(lots.every(l=>l.crosstown==='shops'));
const solids=crosstownStreet(county).solids.filter(q=>q.id.includes(':neighbourhood:'));
assert.equal(solids.length,7);
for(const item of solids){
 const [w,,d]=item.halfExtents,a=item.rotationY;
 for(const u of [-w,0,w])for(const v of [-d,0,d]){
  const x=item.x+u*Math.cos(a)+v*Math.sin(a),z=item.z-u*Math.sin(a)+v*Math.cos(a);
  assert(!county.candidates(x,z).some(r=>r.structure==='ground'&&r.distance<r.width/2+1),'civic object reaches carriageway');
 }
}
console.log('Released Alder Avenue, dark observatory, drained baths and reclaimed drive-in passed.');

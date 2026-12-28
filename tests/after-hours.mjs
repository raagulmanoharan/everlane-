// Test the shipped byte stream, GPU inputs and the paired lifetime of both
// meshes. Never fake an entire second scene to represent the new destinations.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Group,Scene,Texture} from 'three';
import {AFTER_HOURS} from '../src/after-hours-bounds.js';
import {createIslandDetails} from '../src/site-details.js';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';

const ids=AUTHORED_DISCOVERIES.map(s=>s.id);
const stats=JSON.parse(readFileSync('docs/art-direction/after-hours/measurements.json'));
assert.deepEqual(new Set(ids),new Set(Object.keys(stats)));
assert.deepEqual(new Set(ids),new Set(Object.keys(AFTER_HOURS)));
const skin=new Texture(),scene=new Scene();
const manager=createIslandDetails({scene,architecture:{surfaces:{metal:{color:skin},concrete:{color:skin}}},
  surfaceUniforms:{surfaceWetness:{value:.8},surfaceSnow:{value:0}}});
const original=globalThis.fetch;
let totalBytes=0,triangles=0,requests=0,disposed=0,aborted=0;
const materials=new Set();
try{
  globalThis.fetch=async(url,{signal})=>{
    const [,kind,id]=url.match(/^\/assets\/(site-design|after-hours)\/([a-z_]+)\.glb\.gz$/);
    assert.ok(ids.includes(id));
    requests++;
    const file=readFileSync('public'+url);
    if(kind==='after-hours'){
      assert.equal(file.length,stats[id].bytes);
      assert(file.length<240000);
      totalBytes+=file.length;
    }
    return new Response(requests%3?file:gunzipSync(file));
  };
  assert.equal(requests,0);
  let shared;
  for(const id of ids){
    const root=new Group();
    manager.prepare(id);
    assert.deepEqual(await manager.ready(),[]);
    const remove=manager.attach(root,id);
    assert.deepEqual(await manager.ready(),[id]);
    assert.equal(root.children.length,2);
    const mesh=root.children.find(m=>m.material.name==='County / after hours');
    assert(mesh?.material.emissiveNode);
    assert(mesh.material.vertexColors);
    if(!shared)shared=mesh.material;
    assert.equal(shared,mesh.material);
    const g=mesh.geometry;
    assert.equal(g.groups.length,0);
    assert.equal(g.index.count,stats[id].triangles*3);
    assert(stats[id].triangles<16000);
    triangles+=stats[id].triangles;
    const {position:p,normal:n,uv,color}=g.attributes;
    assert.equal(p.count,stats[id].vertices);
    for(const attr of [n,uv,color])assert.equal(attr.count,p.count);
    for(const a of [p,n,color,uv])assert(a.array.every(Number.isFinite));
    for(let j=0;j<p.count;j++){
      assert(Math.abs(1-Math.hypot(n.getX(j),n.getY(j),n.getZ(j)))<.003,id+' normals');
      assert(uv.getX(j)>=0 && uv.getX(j)<=1 && uv.getY(j)>=0 && uv.getY(j)<=1);
    }
    for(const box of AFTER_HOURS[id]){
      assert.equal(box.length,6);
      assert(box.every(Number.isFinite)&&box.slice(3).every(v=>v>0));
    }
    for(const child of root.children){
      materials.add(child.material);
      child.geometry.addEventListener('dispose',()=>disposed++);
    }
    remove();
    assert.equal(root.children.length,0);
    assert.deepEqual(await manager.ready(),[]);
  }
  assert.equal(materials.size,2);
  assert.equal(disposed,2*ids.length);
  assert.equal(requests,2*ids.length);
  globalThis.fetch=(url,{signal})=>new Promise((resolve,reject)=>{
    signal.addEventListener('abort',()=>{aborted++;reject(signal.reason);});
  });
  manager.prepare(ids[0]);
  const pending=manager.ready();
  manager.release(ids[0]);
  await pending;
  assert.equal(aborted,2);
  console.log(JSON.stringify({sites:ids.length,triangles,totalBytes,disposed,aborted}));
}finally{
  manager.dispose();skin.dispose();globalThis.fetch=original;
}

import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../public/assets/june/',import.meta.url),manifest=JSON.parse(readFileSync(new URL('manifest.json',root)));
assert.equal(manifest.license,'MIT');
assert.deepEqual(readdirSync(root).filter(n=>n!=='manifest.json').sort(),Object.keys(manifest.files).sort());
for(const [name,r] of Object.entries(manifest.files)){
 const b=readFileSync(new URL(name,root));assert.equal(b.length,r.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),r.sha256);
}
const b=readFileSync(new URL('model.glb',root)),doc=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
assert(b.length<6*1024*1024);assert.equal(manifest.version,'5.0.0');
assert.equal(doc.skins.length,1,'one shared human/umbrella rig');assert(doc.skins[0].joints.length<=90);
assert.deepEqual(doc.animations.map(a=>a.name).sort(),['June_Acknowledge','June_Board','June_Fold','June_Hail','June_Idle','June_Seated','June_Walk']);
assert(doc.animations.every(a=>a.channels.some(c=>c.target.path==='weights')),'Blender fabric folding accompanies the rig clips');
assert(doc.images.every(i=>i.bufferView!==undefined&&!i.uri),'self-contained admitted textures');
let triangles=0;for(const m of doc.meshes)for(const p of m.primitives)triangles+=doc.accessors[p.indices].count/3;
assert(triangles<=12000);assert.equal(doc.materials.filter(m=>m.alphaMode==='BLEND').length,1,'only the source hair uses alpha');
assert(doc.materials.filter(m=>m.normalTexture).length>=2,'source skin and garment relief preserved');
const names=doc.nodes.map(n=>n.name);assert(names.some(n=>n?.includes('Umbrella'))&&names.some(n=>n?.includes('Head'))&&names.includes('June_Sunglasses'));
for(const m of doc.meshes)for(const p of m.primitives){assert(p.attributes.JOINTS_0!==undefined&&p.attributes.WEIGHTS_0!==undefined,'human and umbrella are actually skinned');}
console.log(JSON.stringify({passed:true,triangles,bytes:b.length,license:manifest.license,rigged:true,animations:doc.animations.map(a=>a.name)}));

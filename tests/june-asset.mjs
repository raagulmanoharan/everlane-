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
assert(b.length<2*1024*1024);assert(!doc.skins?.length&&!doc.animations?.length,'no live skeleton or animation workload');
assert(doc.images.every(i=>i.bufferView!==undefined&&!i.uri),'self-contained admitted textures');
let triangles=0;for(const m of doc.meshes)for(const p of m.primitives)triangles+=doc.accessors[p.indices].count/3;
const positions=doc.meshes.flatMap(m=>m.primitives.map(p=>doc.accessors[p.attributes.POSITION]));
assert(Math.abs(Math.min(...positions.map(p=>p.min[1])))<.001,'visible soles must touch the placement origin');
assert(Math.max(...positions.map(p=>p.max[1]))<1.95,'human scale, including hood');
assert(triangles<=8000);assert(doc.materials.every(m=>!m.alphaMode||m.alphaMode==='OPAQUE'));
console.log(JSON.stringify({passed:true,triangles,bytes:b.length,license:manifest.license,static:true}));

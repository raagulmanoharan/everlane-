import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
const root=new URL('../',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('artifacts/living-tree-assets.json',root),'utf8'));
const evidence=[];
for(const item of manifest){
 const data=fs.readFileSync(new URL(item.file,root));assert.equal(data.toString('ascii',0,4),'glTF');assert.equal(data.readUInt32LE(4),2);
 assert.equal(crypto.createHash('sha256').update(data).digest('hex'),item.sha256,'asset must match recorded provenance');
 const doc=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString()),bounds={};assert.equal(doc.meshes.length,4);
 for(const node of doc.nodes){
  const primitive=doc.meshes[node.mesh].primitives[0],p=doc.accessors[primitive.attributes.POSITION],factor=p.normalized&&p.componentType===5122?32767:1;
  const min=p.min.map((v,i)=>v/factor*(node.scale?.[i]??1)+(node.translation?.[i]??0)),max=p.max.map((v,i)=>v/factor*(node.scale?.[i]??1)+(node.translation?.[i]??0));
  bounds[node.name]={min,max,triangles:doc.accessors[primitive.indices].count/3};
  assert(max[0]-min[0]>2&&max[2]-min[2]>2,'every crown/skeleton must have substantial three-dimensional volume');
  if(node.name.startsWith('bark'))assert(Math.abs(min[1])<.002,'both LOD trunks must retain the ground anchor');
 }
 const high=bounds['canopy high'],medium=bounds['canopy medium'];assert(Math.abs(high.max[1]-10)<.01);assert(Math.abs(high.max[1]-medium.max[1])<.35,'LOD height must remain consistent');
 assert(medium.triangles<high.triangles*.6,'middle geometry must reduce the actual vertex workload');assert(data.length<1.5*1024*1024,'each compressed tree must stay under 1.5 MiB');
 evidence.push({file:item.file,bytes:data.length,bounds});
}
console.log(JSON.stringify({passed:true,checks:['three-dimensional near and middle crowns','ground-anchored trunks','LOD silhouette height consistency','smaller middle geometry','recorded asset hashes and delivery bounds'],assets:evidence.map(a=>({file:a.file,bytes:a.bytes}))},null,2));

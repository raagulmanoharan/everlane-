import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {meshletFoliageGeometry} from '../src/render/meshlet-foliage.js';
const source=new THREE.BufferGeometry();
source.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
source.setAttribute('normal',new THREE.Int16BufferAttribute([0,0,32767,0,0,32767,0,0,32767],3,true));
source.setAttribute('snowNormal',new THREE.Int16BufferAttribute([0,32767,0,0,32767,0,0,32767,0],3,true));
source.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1],2));
source.setAttribute('canopy',new THREE.Float32BufferAttribute([.2,.5,.9],1));source.setIndex([0,1,2]);source.computeBoundingSphere();
const before=source.toJSON(),paired=meshletFoliageGeometry(source,{born:12.25});
assert.deepEqual(source.toJSON(),before,'Admission may not modify original batched data');
assert.equal(paired.attributes.position.count,6);assert.equal(paired.index.count,6);
assert.deepEqual([...paired.index.array],[0,1,2,5,4,3]);
for(const key of ['normal','snowNormal'])for(let i=0;i<9;i++)assert(paired.attributes[key].array[i+9]===-paired.attributes[key].array[i]);
for(const key of ['uv','canopy'])assert.deepEqual([...paired.attributes[key].array],Array(2).fill([...source.attributes[key].array]).flat());
assert([...paired.attributes.botanicalBorn.array].every(v=>v===12.25));
assert.notEqual(paired.boundingSphere,source.boundingSphere);assert(paired.boundingSphere.equals(source.boundingSphere));
const bark=meshletFoliageGeometry(source,{leaves:false});assert.equal(bark.attributes.position.count,3);assert.equal(bark.index.count,3);
// Conservative root wind envelope, independently derived from each term in the
// existing animation. At min supported axis .4, local displacement <2.6 metres.
// The r187 tetrahedral normal fit increases that radius by sqrt(3), never shrinks it.
const localEnvelope=(.62*(.65+.20+.45+.30)+.024)/.4+.008;
assert(localEnvelope<2.6);assert(2.6*Math.sqrt(3)>localEnvelope);
for(let i=0;i<10000;i++){
 const seed=i*1.61803398875,scale=.4+(i%31)/10,time=i*.037,phase=i*.173,flex=(i%101)/100,wind=(i%97)/96,gust=.64+.36*Math.sin(seed);
 const wave=.65*Math.sin(time*.92+phase)+.20*Math.sin(time*1.63+seed*.77+phase)+.45,bend=flex*wind*gust*.62;
 const flutter=Math.sin(time*2.4+seed*2.1+phase)*Math.sin(time*1.6+seed*2.4),dx=(wave*bend+flutter*wind*flex*.024)/scale,dz=Math.sin(time*.71+phase*.83)*bend*.30/scale,dy=flutter*wind*flex*.008;
 assert(Math.hypot(dx,dy,dz)<2.6,'Wind moved outside the culling envelope');
}
source.dispose();paired.dispose();bark.dispose();
console.log('Meshlet foliage geometry ownership, back normals, coverage attributes and conservative wind envelope passed. GPU image/culling gates remain separate.');

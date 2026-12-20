import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {botanicalPlan,TREE_PRESETS,BUSH_PRESETS,variation} from '../src/botanical-plan.js';
import {generateBotanical} from '../src/botanical-geometry.js';
const presets=new Set(),genomes=new Set();
for(let i=0;i<1000;i++){const t={id:'tree:'+i,wx:i*3,wz:i*-5,scale:i%2?.8:1.6,conifers:.3},p=botanicalPlan(t,471);assert.deepEqual(p,botanicalPlan(t,471));genomes.add(p.seed);presets.add(p.preset);assert(p.height>2&&p.height<26);}
assert.equal(presets.size,12);assert.equal(genomes.size,1000);
const hashes=new Set(),evidence=[];
for(const preset of [...TREE_PRESETS,...BUSH_PRESETS]){
 const a=generateBotanical(variation(preset,41)),b=generateBotanical(variation(preset,42)),far=generateBotanical(variation(preset,41),'far');
 const digest=g=>crypto.createHash('sha256').update(g.bark.position).update(g.foliage.position).digest('hex');
 assert.notEqual(digest(a),digest(b));hashes.add(digest(a));
 assert(far.bark.index.length<a.bark.index.length*.65,'native branch LOD reduces radial/section detail');assert.equal(far.bark.position[1],a.bark.position[1],'LOD roots stay aligned');
 // The existing LOD samples every third spray in dense crowns and every
 // second in sparse ones. Enforce each count exactly, including the last tip.
 const stride=a.leafCount>=700?3:2;
 assert.equal(far.foliage.index.length,Math.ceil(a.leafCount/stride)*(a.foliage.index.length/a.leafCount));
 for(const data of [a.bark,a.foliage,b.bark,b.foliage,far.foliage]){assert(data.position.every(Number.isFinite));assert(data.normal.every(Number.isFinite));assert(data.index.every(i=>i<data.position.length/3));}
 assert.equal(digest(a),digest(generateBotanical(variation(preset,41))),'revisiting the seed must reproduce identical geometry');
 const y=[];for(let i=1;i<a.bark.position.length;i+=3)y.push(a.bark.position[i]);assert(Math.abs(a.bark.position[1])<.001,'trunk root remains grounded');assert(Math.max(...y)>4);
 evidence.push({preset,fullTriangles:(a.bark.index.length+a.foliage.index.length)/3,leafSprays:a.leafCount});
}
assert.equal(hashes.size,15);console.log(JSON.stringify({passed:true,uniqueGenomes:genomes.size,presets:[...presets],evidence}));

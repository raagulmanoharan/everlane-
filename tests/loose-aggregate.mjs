import assert from 'node:assert/strict';
import {aggregateBed,CHIP_LIMIT} from '../src/loose-aggregate.js';
import {roadHeightOn} from '../src/road-paving.js';

// Deliberately non-planar: all four feet of every rock must be in
// the same graded surface the car follows, even across the diagonal.
const x=19050,z=-60000;
const lane={structure:'ground',surface:'gravel',width:7,
 centers:[[x,10,z],[x,11.5,z+12]],
 points:[[x-3.5,10.2,z],[x+3.5,9.8,z],[x-3.5,11.1,z+12],[x+3.5,11.9,z+12]]};
const collect=(patch={},repeat=1)=>{
 const bed=aggregateBed(x,z);
 for(let i=0;i<repeat;i++)bed.append({...lane,...patch});
 return bed.mesh();
};
for(const skip of [{surface:'asphalt'},{structure:'bridge'},{crossing:true},{sharedMouth:true},{finish:true},
 {pavementCuts:[{}]},{junctionArm:true},{markingPoints:[]},{turnout:{}},{width:3}])assert(!collect(skip));
const g=collect(),p=g.attributes.position;
assert(p.count>0&&p.count%5===0);
assert.deepEqual(p.array,collect().attributes.position.array);
assert(collect({surface:'dirt'}).attributes.position.count<p.count);
assert.equal(g.attributes.trackDistance.count,p.count);
for(let i=0;i<p.count;i++){
 const y=roadHeightOn(lane,[p.getX(i)+x,0,p.getZ(i)+z]);
 assert(y!=null);
 const dy=p.getY(i)-y;
 assert(i%5===4 ? dy>0&&dy<.056 : dy<0&&dy>-.02);
 assert(g.attributes.normal.getY(i)>0);
}
const full=collect({},100);
assert.equal(full.index.count,CHIP_LIMIT*4*3);
console.log('Loose aggregate follows the road triangles, excludes junctions and is bounded to',CHIP_LIMIT,'chips per surface per tile.');

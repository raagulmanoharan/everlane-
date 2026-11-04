import assert from 'node:assert/strict';
import {highwayStripOwner} from '../src/highway-strip-owner.js';

for(const origin of [-30000,-840,0,840,31000]) {
  const world={size:64,highwayActive:()=>true,roadCenter:z=>origin+Math.sin(z/220)*24};
  for(let z=-512;z<=512;z+=64) {
    const owner=highwayStripOwner(world,z),center=Math.round(world.roadCenter(z)/64);
    const owners=Array.from({length:9},(_,i)=>center+i-4).filter(cx=>cx===owner);
    assert.equal(owners.length,1,'A strip has exactly one local owner, even far from x=0');
    for(let d=-32;d<=32;d+=2)assert.ok(Math.abs(world.roadCenter(z+d)-owner*64)<64,'Curving strip remains within the local streamed reserve');
  }
}
assert.equal(highwayStripOwner({highwayActive:()=>false,roadCenter:()=>840},0),null);
assert.equal(highwayStripOwner({highwayActive:z=>z<0,roadCenter:()=>840},0),13,'Partial final strip remains owned');
console.log('Highway strip ownership: meandering/negative/partial strips have one local owner.');

import assert from 'node:assert/strict';
import {wayfindingArrowPath,drawWayfindingArrow} from '../src/wayfinding-arrow.js';

// Deliberately provide no font, fillText, document or browser dependency.
const calls=[],context={beginPath(){calls.push('begin');},moveTo(x,y){calls.push(['move',x,y]);},lineTo(x,y){calls.push(['line',x,y]);},closePath(){calls.push('close');},fill(){calls.push('fill');}};
drawWayfindingArrow(context,'↗',449,157,100);
assert.equal(calls[0],'begin');assert.equal(calls.at(-1),'fill');assert.equal(calls.filter(c=>Array.isArray(c)).length,7);
const exit=wayfindingArrowPath('↗',449,157,100),tip=exit[3],tail=exit[0].map((v,k)=>(v+exit.at(-1)[k])/2);
assert(tip[0]>tail[0]&&tip[1]<tail[1],'diagonal arrow points up-right in canvas coordinates');
for(const [x,y]of exit){assert(x>400&&x<500);assert(y>105&&y<210);}
for(const direction of ['→','←','↑','↓','↗','↖','↙','↘','↔']){
  const path=wayfindingArrowPath(direction,0,0,100);
  assert(path.every(p=>p.every(Number.isFinite)));
  const area=Math.abs(path.reduce((sum,p,i)=>{const q=path[(i+1)%path.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
  assert(area>2000&&area<6000,'arrow is a filled shaft and arrowhead, not an outline box');
}
const left=wayfindingArrowPath('←',0,0,100),right=wayfindingArrowPath('→',0,0,100);
assert(left[3][0]<0&&right[3][0]>0);
assert.deepEqual(wayfindingArrowPath('',0,0,100),[]);
assert.throws(()=>wayfindingArrowPath('missing',0,0,100),/Unsupported/);
console.log({passed:true,directions:9,fontDependencies:0,highwayArrowBounds:[Math.min(...exit.map(p=>p[0])),Math.max(...exit.map(p=>p[0])),Math.min(...exit.map(p=>p[1])),Math.max(...exit.map(p=>p[1]))]});

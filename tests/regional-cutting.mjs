import assert from 'node:assert/strict';
import {regionalCuttingWeight} from '../src/county-landforms.js';
import {gradedRoadBank,COUNTY_ROAD_SUPPORT_MARGIN} from '../src/county-terrain-detail.js';
// The envelope and broadened engineering profile must join without a step.
for(let i=0;i<180;i++){
 const t=i/180*Math.PI*2,u=2200*Math.cos(t),v=500*Math.sin(t),
  point=r=>[24672.435546875+(u*.6019493471657477+v*.7985342719299718)*r,-26119.41015625+(-u*.7985342719299718+v*.6019493471657477)*r];
 assert.equal(regionalCuttingWeight(...point(1.00001)),0);
 assert(regionalCuttingWeight(...point(.99999))<1e-8,'C1 outer ellipse');
}
for(const cut of [12,30,56,90,150])for(const sideRatio of [2.5,3.2]){
 const options={x:24672,z:-26119,maxRadius:320,cutRatio:sideRatio};
 for(let offset=0;offset<=4.1+COUNTY_ROAD_SUPPORT_MARGIN;offset+=.1)assert.equal(gradedRoadBank(158+cut,158,offset,8.2,options),gradedRoadBank(158+cut,158,offset,8.2,{x:24672,z:-26119}),'existing road and complete soil bed unchanged');
 assert.equal(gradedRoadBank(158+cut,158,320,8.2,options),158+cut,'returns to natural terrain before extended lookup ends');
}
// C1 in cut depth as well as distance: the old cut>12 profile selection made
// a 2 micrometre height change create a 3.246 m step on a terrain contour.
for(const boundary of [12,30])for(const distance of [10,14.9,20,35,60,100]){
 const value=cut=>gradedRoadBank(cut,0,distance,8,{x:0,z:0,seed:0}),e=1e-5,
  left=value(boundary-e),middle=value(boundary),right=value(boundary+e);
 assert(Math.abs(right-left)<.0001,`cut ${boundary} has a height step`);
 assert(Math.abs((middle-left)/e-(right-middle)/e)<.001,`cut ${boundary} has a derivative step`);
}
console.log('Scoped regional cutting envelope, soil bed and query-boundary checks passed.');

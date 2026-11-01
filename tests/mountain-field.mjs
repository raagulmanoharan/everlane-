import assert from 'node:assert/strict';
import {createMountainField,mountainNoise} from '../src/mountain-field.js';

const sample=new Float64Array(3),a=new Float64Array(3),b=new Float64Array(3),epsilon=.00001;
// Drainage follows the noise gradient, so validate the derivatives independently.
for(const [x,z] of [[.21,.47],[-3.2,7.91],[0,0],[1,-1],[100.5,200.73]]){
 mountainNoise(x,z,42,sample);
 mountainNoise(x+epsilon,z,42,a);mountainNoise(x-epsilon,z,42,b);
 assert(Math.abs(sample[1]-(a[0]-b[0])/(2*epsilon))<1e-6);
 mountainNoise(x,z+epsilon,42,a);mountainNoise(x,z-epsilon,42,b);
 assert(Math.abs(sample[2]-(a[0]-b[0])/(2*epsilon))<1e-6);
}
const field=createMountainField(42),other=createMountainField(43),samples=[];
let carved=0,variation=0,maxStep=0;
for(let z=-30000;z<30000;z+=277)for(const x of [-18000,-8000,-3000,3000,8000,18000]){
 const y=field.height(x,z,Math.abs(x)),raw=field.height(x,z,Math.abs(x),false);
 assert(Number.isFinite(y)&&y>=0&&y<=raw+1e-9,'erosion removes material without adding spikes');
 maxStep=Math.max(maxStep,Math.abs(y-field.height(x,z+.01,Math.abs(x))));
 carved+=raw-y;variation+=Math.abs(y-other.height(x,z,Math.abs(x)));samples.push([x,z,y]);
}
assert(carved>1000);assert(variation>100000);assert(maxStep<1,'no hard boundaries in the erosion field');
for(const [x,z,y] of samples.reverse())assert.equal(field.height(x,z,Math.abs(x)),y,'sample order cannot change a mountain');
for(const x of [-200,-100,0,100,200])assert.equal(field.height(x,273,Math.abs(x)),0,'mountain field preserves the road corridor');
// Cross lattice/kernel boundaries from either side, including negative cells.
for(const edge of [-16000,-1000,0,1000,8000,16000]){
 assert(Math.abs(field.height(9000,edge-.0001,9000)-field.height(9000,edge+.0001,9000))<.02);
}
console.log(JSON.stringify({passed:true,samples:samples.length,maxStep,averageCarving:carved/samples.length}));

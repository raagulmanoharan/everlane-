import assert from 'node:assert/strict';
import {createRoute} from '../src/route.js';
const results=[];
for(const seed of ['evergreen','scenic-route-regression',1,42]){
 const route=createRoute(seed);let min=Infinity,max=-Infinity;
 for(let z=180;z>=-6000;z-=5){const y=route.height(z);min=Math.min(min,y);max=Math.max(max,y);assert(Math.abs(route.grade(z))<.08);}
 assert(max-min>30,`opening route has insufficient relief: ${seed}`);
 for(let i=-30;i<=30;i++){const z=i*1800,e=.001;assert(Math.abs(route.height(z+e)-route.height(z-e))<.00016);const numeric=(route.height(z+e)-route.height(z-e))/(2*e);assert(Math.abs(numeric-route.heightDerivative(z))<1e-7);assert(Math.abs(route.heightSecondDerivative(z+e)-route.heightSecondDerivative(z-e))<1e-8);}
 results.push({seed,rangeMetres:max-min});
}
console.log(JSON.stringify({passed:true,results}));

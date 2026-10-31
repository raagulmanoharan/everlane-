import assert from 'node:assert/strict';import {auditPolyline} from '../src/route-diagnostics.js';import {createRoute} from '../src/route.js';
const opts={maxGrade:Infinity,maxCurvature:Infinity,headingWindows:[]};
const crossing=[{x:0,y:0,z:0},{x:1000,y:0,z:0},{x:1000,y:0,z:1000},{x:0,y:0,z:1000},{x:500,y:0,z:-500}];
assert(auditPolyline(crossing,opts).issues.some(i=>i.type==='crossing'&&i.otherSegment===0),'detect an intersection with a distant earlier segment');
const bridge=crossing.map((p,i)=>({...p,y:i>=3?10:0}));assert(!auditPolyline(bridge,opts).issues.some(i=>i.type==='crossing'),'a sufficiently elevated crossing is not a same-level collision');
const overlap=[{x:0,y:0,z:0},{x:20,y:0,z:0},{x:20,y:0,z:20},{x:5,y:0,z:20},{x:5,y:0,z:0},{x:15,y:0,z:0}];assert(auditPolyline(overlap,opts).issues.some(i=>i.type==='crossing'),'detect overlapping and touching segments');
const slopedOverlap=[{x:0,y:0,z:0},{x:20,y:0,z:0},{x:20,y:10,z:20},{x:5,y:10,z:20},{x:5,y:10,z:0},{x:15,y:-10,z:0}];assert(auditPolyline(slopedOverlap,opts).issues.some(i=>i.type==='crossing'&&i.otherSegment===0),'height must be checked along an entire overlapping segment');
const hillside=[{x:0,y:0,z:0},{x:0,y:2,z:10}];assert(auditPolyline(hillside).issues.some(i=>i.type==='grade'),'excessive grade is reported');
const turn=[{x:0,y:0,z:0},{x:0,y:0,z:20},{x:20,y:0,z:20},{x:20,y:0,z:0}];assert(auditPolyline(turn,{...opts,headingWindows:[{segments:3,maxTurn:1}]}).issues.some(i=>i.type==='heading_window'),'tiered turning windows warn about accumulated changes in direction');
for(const seed of ['evergreen','another-route','mountain-route']){const route=createRoute(seed),points=[];for(let z=0;z>=-100000;z-=10)points.push(route.sample(z));const report=auditPolyline(points,{maxCurvature:route.limits.maximumCurvature+1e-5});assert(report.passed,`${seed} produced violations: ${JSON.stringify(report.issues.slice(0,3))}`);assert.equal(report.segments,10000);console.log(JSON.stringify({seed,km:100,maxGrade:report.maxGrade,maxCurvature:report.maxCurvature,crossingChecks:report.crossingChecks,gridCells:report.gridCells}));}
console.log('route diagnostics passed');

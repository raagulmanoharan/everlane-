import {createRoute} from '../src/route.js';
import {auditPolyline} from '../src/route-diagnostics.js';
const km=Number(process.argv[2]??100),seeds=process.argv.slice(3);
if(!Number.isFinite(km)||km<=0||km>500)throw new RangeError('Distance must be greater than 0 and at most 500 km.');
for(const seed of seeds.length?seeds:['evergreen','another-route','mountain-route']){
 const route=createRoute(seed),points=[],end=-km*1000;for(let z=0;z>end;z-=10)points.push(route.sample(z));points.push(route.sample(end));
 const result=auditPolyline(points,{maxCurvature:route.limits.maximumCurvature+1e-5});
 console.log(JSON.stringify({seed,distanceKm:km,passed:result.passed,segments:result.segments,maxGrade:result.maxGrade,maxCurvature:result.maxCurvature,headingWindows:result.headingWindows,gridCells:result.gridCells,crossingChecks:result.crossingChecks,issues:result.issues.slice(0,10)}));
 if(!result.passed)process.exitCode=1;
}

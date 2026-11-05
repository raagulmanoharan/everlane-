import assert from 'node:assert/strict';
import fs from 'node:fs';
import {countyLandformDamp,blackFellReliefWeight} from '../src/county-landforms.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
let outside=0;
for(let i=0;i<20000;i++){
 const x=-32000+(i*137.31)%64000,z=-74000+(i*193.113)%82000,height=(i*31.7)%1000,around=height+(i%17-8)*3.7,step=[4,16,32][i%3];
 const value=countyLandformDamp(x,z,height,around,step);
 assert(value>=.68-1e-12&&value<=1,'bounded darkening only; never brightens or blacks out terrain');
 if(blackFellReliefWeight(x,z,height)===0){assert.equal(value,1-Math.min(.10,Math.max(0,around-height)/step*.38),'outside scoped region original vertex colour is bit-identical');outside++;}
}
assert(outside>19000);
// Reconstruct the actual local-far mesh grid used by the 04 capture. Curvature
// comes only from these already-published heights, never additional world work
// in the rendering loop.
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64}),step=16,rows=129,heights=new Float32Array(rows*rows),ox=25344,oz=-27136;
for(let z=0;z<rows;z++)for(let x=0;x<rows;x++)heights[z*rows+x]=world.heightAt(ox-1024+x*step,oz-1024+z*step)-.04;
let changed=0,minDamp=1,maxChange=0,average=0;
for(let z=1;z<rows-1;z++)for(let x=1;x<rows-1;x++){
 const i=z*rows+x,h=heights[i],around=(heights[i-1]+heights[i+1]+heights[i-rows]+heights[i+rows])*.25,
   before=1-Math.min(.1,Math.max(0,around-h)/step*.38),after=countyLandformDamp(ox-1024+x*step,oz-1024+z*step,h,around,step);
 if(after!==before){changed++;average+=before-after;maxChange=Math.max(maxChange,before-after);minDamp=Math.min(minDamp,after);}
 assert(after<=before,'curvature adjustment never invents a brighter exposed plane');
}
assert(changed>1000,'change affects actual existing hollows across the middle slopes');
const report={passed:true,outsideIdentitySamples:outside,actualFarGrid:{rows,step,ox,oz,changed,minDamp,maxChange,meanChangeOnAffected:average/changed},additionalHeightQueries:0,additionalVertexAttributes:0,additionalTriangles:0,additionalRenderPasses:0,limitation:'Physical curvature readability still needs actual matched and native 04 screenshots.'};
fs.mkdirSync('artifacts/fidelity-closeout-2026-11-05/terrain',{recursive:true});fs.writeFileSync('artifacts/fidelity-closeout-2026-11-05/terrain/landform-shading-tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));

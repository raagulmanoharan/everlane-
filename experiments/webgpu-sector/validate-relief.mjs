import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {deriveCoastalTerrain,sampleHeight} from './coastal-terrain.js';
const raw=fs.readFileSync(new URL('./coast.json',import.meta.url));const d=JSON.parse(raw);
const a=deriveCoastalTerrain(d),b=deriveCoastalTerrain(d);assert.deepEqual(a.near.ground,b.near.ground);assert.deepEqual(a.far.ground,b.far.ground);
assert.equal(JSON.stringify(d),JSON.stringify(JSON.parse(raw)));let maxRoadDelta=0,roadSamples=0;
for(const poly of d.roads){const points=[...poly,[poly.reduce((v,p)=>v+p[0],0)/poly.length,0,poly.reduce((v,p)=>v+p[2],0)/poly.length]];for(const [x,,z]of points){if(Math.abs(x)>=d.radius||Math.abs(z)>=d.radius)continue;const delta=Math.abs(sampleHeight(a.near,x,z)-sampleHeight(d,x,z));maxRoadDelta=Math.max(maxRoadDelta,delta);assert(delta<1e-6);roadSamples++;}}
let changed=0,maxOffset=0;for(const [next,old]of [[a.near,d],[a.far,{...a.far,ground:a.far.ground.map((y,i)=>sampleHeight(d.far,-a.far.radius+(i%a.far.n)*a.far.step,-a.far.radius+Math.floor(i/a.far.n)*a.far.step))}]])for(let i=0;i<next.ground.length;i++){assert(Number.isFinite(next.ground[i]));const delta=Math.abs(next.ground[i]-old.ground[i]);maxOffset=Math.max(maxOffset,delta);if(delta>1e-8)changed++;const x=-old.radius+(i%old.n)*old.step,z=-old.radius+Math.floor(i/old.n)*old.step;if(a.protectedSite(x,z)||old.ground[i]<d.site.waterLayout.level+.3)assert.equal(delta,0);}
assert(changed>1000);assert(maxOffset<30);
console.log(JSON.stringify({pass:true,sourceSHA256:crypto.createHash('sha256').update(raw).digest('hex'),roadSamples,maxRoadDelta,changedSamples:changed,maxVisualOffsetMetres:maxOffset,deterministic:true,sourcePreserved:true,protected:'roads + 8m, foundation/quay/pier/island rectangles, underwater beds',physics:'visual prototype only; no new collision or driving validation'},null,2));

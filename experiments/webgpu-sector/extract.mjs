import fs from 'node:fs';
import {World} from '../../src/world.js';
import {readAtlas} from '../../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../../src/county-route.js';
import {roadPolygon} from '../../src/road-paving.js';
import {countyStreetPlan} from '../../src/county-street-plan.js';
const atlas=readAtlas('artifacts/pattern-language-pilots-2026-11-05/pilot-design-r2/atlas');
const world=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,route:createCountyRoute(atlas),size:64,treeCache:new Map()});
const civic=atlas.manifest.civicSpaces.find(p=>p.id==='mere-council-court');
const origin={x:civic.x,y:civic.y,z:civic.z-45},radius=160,step=4,n=radius*2/step+1;
const ground=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++)ground.push(world.groundHeightAt(origin.x-radius+i*step,origin.z-radius+j*step));
const lots=atlas.districts.within(origin.x,origin.z,radius);const roads=atlas.cellsNear(origin.x,origin.z,radius).map(c=>({polygon:roadPolygon(c),road:c.road?.id??c.roadId}));
const walks=[],trees=[];for(let x=Math.round((origin.x-radius)/64)*64;x<origin.x+radius;x+=64)for(let z=Math.round((origin.z-radius)/64)*64;z<origin.z+radius;z+=64){const p=countyStreetPlan(world,x,z);walks.push(...p.walks.flatMap(w=>w.polygons));trees.push(...world.treesAt(Math.round(x/64),Math.round(z/64)));}
const captures=JSON.parse(fs.readFileSync('docs/plans/pattern-language-audit/evidence/threshold-review/capture.json')).shots.filter(s=>s.site.id===civic.id).map(s=>({name:s.file,camera:s.camera,position:s.position}));
const data={sourceCommit:'6457f95de920ff54c3e567ba8a2e599d63686137',sourceAtlas:'pilot-design-r2',origin,radius,step,n,ground,civic,lots,roads,walks,trees,captures};
fs.writeFileSync('experiments/webgpu-sector/sector.json',JSON.stringify(data));console.log({origin,lots:lots.length,roads:roads.length,walks:walks.length,trees:trees.length,tree:trees[0]});

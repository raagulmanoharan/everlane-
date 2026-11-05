import fs from 'node:fs';
import {World} from '../../src/world.js';
import {readAtlas} from '../../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../../src/county-route.js';
import {sitePoint,localPoint} from '../../src/authored-sites.js';
import {authoredRoadCellsNear} from '../../src/authored-road-surfaces.js';
import {roadPolygon} from '../../src/road-paving.js';
const atlas=readAtlas('artifacts/pattern-language-pilots-2026-11-05/pilot-design-r2/atlas');
const world=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,route:createCountyRoute(atlas),size:64,treeCache:new Map()});
const p=world.authored().plan('keeper_pier'),radius=448,step=4,n=radius*2/step+1;
const height=(x,z)=>{const q=sitePoint(p,x,z);return world.groundHeightAt(q.x,q.z)-p.y;};
const ground=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++)ground.push(height(-radius+i*step,-radius+j*step));
const far={radius:1600,step:32,n:101,ground:[]};for(let j=0;j<far.n;j++)for(let i=0;i<far.n;i++)far.ground.push(height(-1600+i*32,-1600+j*32));
const roads=authoredRoadCellsNear(world,p.x,p.z,radius).map(c=>roadPolygon(c).map(([x,y,z])=>{const l=localPoint(p,x,z);return[l.x,y-p.y,l.z];}));
const trees=[];for(let x=Math.floor((p.x-360)/64);x<=Math.ceil((p.x+360)/64);x++)for(let z=Math.floor((p.z-360)/64);z<=Math.ceil((p.z+360)/64);z++)for(const t of world.treesAt(x,z)){const l=localPoint(p,t.wx,t.wz);if(Math.abs(l.x)<400&&Math.abs(l.z)<400)trees.push({...t,x:l.x,z:l.z,y:t.y-p.y});}
const captures=JSON.parse(fs.readFileSync('docs/plans/pattern-language-audit/evidence/lighthouse-review/capture.json')).shots.filter(s=>s.file==='keeper-photo-day.jpg').map(s=>({file:s.file,camera:s.camera,position:s.position}));
const clean=JSON.parse(JSON.stringify(p,(k,v)=>k==='world'?undefined:v));
const data={sourceCommit:'19fa894',sourceAtlas:'pilot-design-r2',site:clean,allSites:atlas.sites,radius,step,n,ground,far,roads,trees,captures,worldSeed:world.seed};fs.writeFileSync('experiments/webgpu-sector/coast.json',JSON.stringify(data));console.log({address:[p.x,p.y,p.z],ground:ground.length,trees:trees.length,roads:roads.length,min:Math.min(...ground),max:Math.max(...ground)});

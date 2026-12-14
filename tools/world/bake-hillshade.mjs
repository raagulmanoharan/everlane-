import fs from 'node:fs';
import {PNG} from 'pngjs';
import {COUNTY} from '../../src/county-config.js';
import {HIGH_PASS} from '../../src/upland-passes.js';
import {createMapRelief} from '../../src/county-map-relief.js';
import {readAtlas} from './read-atlas.mjs';

const a=readAtlas(),i=8*(a.roads.get(HIGH_PASS.road).start+HIGH_PASS.index);
const x=a.points[i],z=a.points[i+2],r=2560;
for(const [name,bounds,width,height,interval] of [
  ['county',COUNTY.bounds,768,800,0],
  ['high-pass',{minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r},640,640,40]
]){
  const data=Buffer.from(createMapRelief(a,bounds,width,height,interval));
  fs.writeFileSync('public/assets/crosstown/'+name+'.png',PNG.sync.write({width,height,data}));
}

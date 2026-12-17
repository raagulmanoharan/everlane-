// Give the surveyed through road pavement priority at each Y. Use the
// renderer's own triangle clipping and store only the new cut faces.
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {candidatePaths} from '../candidate-paths.mjs';
import {readAtlas} from '../read-atlas.mjs';
import {packPavement} from '../../../src/county-pavement.js';
import {prepareRoadPaving,roadPolygon,roadIntersection} from '../../../src/road-paving.js';

const {atlas:root}=candidatePaths();
const a=readAtlas(root),m=a.manifest,revision=m.peninsula;
if(!revision||revision.pavingOrigin!==undefined)throw Error('Run the peninsula bake first');
const records={};
for(const link of revision.links){
  const r=a.roads.get(link.id);
  for(const atStart of [true,false]){
    const ix=atStart?r.start:r.start+r.count-1;
    const center=a.points.slice(ix*8,ix*8+3);
    const local=a.cellsNear(center[0],center[2],135,false,{profiled:false});
    const own=local.filter(c=>c.edge===r.id);
    const main=local.filter(c=>c.edge!==r.id);
    const cells=[...main,...own].map(c=>({...c,pavement:undefined,pavementCuts:undefined}));
    prepareRoadPaving(cells);
    const overlap=cells.slice(main.length).filter(c=>main.some(other=>roadIntersection(roadPolygon(c),roadPolygon(other)).length));
    if(!overlap.length)throw Error('No overlap at '+link.id);
    for(const cell of overlap){
      if(!cell.pavement)throw Error('Grade mismatch at '+cell.id);
      records[r.start+cell.index]={faces:cell.pavement,cutters:cell.pavementCuts};
    }
    console.log(link.id,atStart?'start':'end',overlap.length);
  }
}
const {offsets,data}=packPavement(records);
const name='peninsula-paving.bin.gz';
revision.pavingOrigin=m.pavementFloats;
for(const [index,offset] of Object.entries(offsets))m.pavementOffsets[index]=offset+revision.pavingOrigin;
m.pavementFloats+=data.length;
m.buffers.pavement.push(name);
fs.writeFileSync(path.join(root,name),gzipSync(new Uint8Array(data.buffer)));
fs.writeFileSync(path.join(root,'manifest.json.gz'),gzipSync(JSON.stringify(m),{level:7}));

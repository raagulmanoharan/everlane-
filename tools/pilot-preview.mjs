import path from 'node:path';
import {createServer} from 'vite';
import {candidatePaths} from './world/candidate-paths.mjs';
import {readAtlas} from './world/read-atlas.mjs';

// Local review only. No QA camera, control or renderer changes, and no rewrite
// of src/county-release.js or the production atlas.
const p=candidatePaths(),atlas=readAtlas(p.atlas);
if(!atlas.manifest.civicSpaces?.some(c=>c.id==='mere-council-court'))throw Error('Prepare the pilot candidate first');
const server=await createServer({server:{host:'127.0.0.1',port:5255,strictPort:true},plugins:[{
 name:'isolated-pilot-review',enforce:'pre',
 transform(code,id){if(id.endsWith('/src/county-release.js'))return 'export const COUNTY_ASSET_ROOT = '+JSON.stringify('/@fs/'+path.resolve(p.atlas))+';';}
}]});
await server.listen();server.printUrls();
console.log('Local candidate preview; active atlas unchanged. Ctrl+C to stop.');

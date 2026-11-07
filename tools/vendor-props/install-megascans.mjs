import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import catalog from '../../src/scanned-prop-catalog.js';

// Install only the reviewed private runtime package. Public Git contains code
// and hashes, never the Fab Standard-licensed meshes or reusable derived maps.
const source=process.argv[2];
if(!source)throw Error('Usage: node tools/vendor-props/install-megascans.mjs PRIVATE_RUNTIME_DIR');
const root=fileURLToPath(new URL('../../public/assets/licensed/megascans/',import.meta.url));
const verified=[];
for(const spec of Object.values(catalog.assets)){
 if(path.basename(spec.file)!==spec.file||!spec.file.endsWith('.glb'))throw Error('Unsafe package path');
 const bytes=await fs.readFile(path.join(source,spec.file));
 if(bytes.length!==spec.bytes||crypto.createHash('sha256').update(bytes).digest('hex')!==spec.sha256)throw Error('Unreviewed or damaged package: '+spec.file);
 verified.push({spec,bytes});
}
// Verify the entire batch before changing the local installation.
await fs.mkdir(root,{recursive:true});
for(const {spec,bytes}of verified)await fs.writeFile(path.join(root,spec.file),bytes);
await fs.writeFile(path.join(root,'manifest.json'),JSON.stringify(catalog,null,2)+'\n');
console.log('Installed',verified.length,'reviewed models at',root,'(separately licensed; gitignored).');

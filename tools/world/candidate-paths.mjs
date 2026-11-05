import fs from 'node:fs';
import path from 'node:path';
import {COUNTY} from '../../src/county-config.js';

export function candidatePaths(args=process.argv.slice(2)){
 const i=args.indexOf('--workspace');
 if(i<0||!args[i+1]||args[i+1].startsWith('--'))throw Error('A separate --workspace DIRECTORY is required; in-place baking is disabled');
 const root=path.resolve(args[i+1]),active=fs.realpathSync('public'+COUNTY.assetRoot);
 // Resolve existing parents too, so a symlink cannot redirect output into live data.
 let parent=root;while(!fs.existsSync(parent))parent=path.dirname(parent);
 const resolved=path.join(fs.realpathSync(parent),path.relative(parent,root));
 const publicRoot=fs.realpathSync('public');
 if(resolved===publicRoot||resolved.startsWith(publicRoot+path.sep)||active.startsWith(resolved+path.sep))throw Error('Candidate workspace must be outside public and must not contain the active atlas');
 for(const name of ['atlas','inputs']){
  const child=path.join(root,name);
  if(fs.existsSync(child)&&!fs.realpathSync(child).startsWith(resolved+path.sep))throw Error('Candidate child directory escapes its workspace');
 }
 return {root,atlas:path.join(root,'atlas'),inputs:path.join(root,'inputs')};
}

// The integration fixture also supports legacy layouts and single-site testing.
// Always select the active shipped atlas and both road addresses for this pass.
import {spawnSync} from 'node:child_process';
import {COUNTY_ASSET_ROOT} from '../../src/county-release.js';
import {resolve} from 'node:path';

for(const [test,id] of [['headlands'],['meridian-ascent'],['connected-campus-driving','north_observatory'],['connected-campus-driving','keeper_pier']]){
  const env={...process.env,COUNTY_ATLAS_ROOT:resolve('public'+COUNTY_ASSET_ROOT)};
  if(id)env.DESTINATION_SITE=id;
  const result=spawnSync(process.execPath,['tests/'+test+'.mjs'],{env,stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status||1);
}

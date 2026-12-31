import {COUNTY_ASSET_ROOT} from './county-release.js';

// The map is required at every supported launch. Overlap its first network
// round trip with module download, without fetching a second copy on hosts
// that require revalidation. Consume responses once, then release the map.
const pending=new Map();
export function primeAtlas(mobile,request=fetch){
 const manifest=typeof __PHONE_MANIFEST__==='undefined'?null:__PHONE_MANIFEST__;
 const pavement=typeof __PHONE_PAVEMENT__==='undefined'?null:__PHONE_PAVEMENT__;
 const urls=mobile&&manifest?[manifest]:[COUNTY_ASSET_ROOT+'/manifest.json.gz'];
 if(mobile&&pavement)urls.push(pavement);
 for(const url of urls){
  if(pending.has(url))continue;
  const response=request(url);
  void response.catch(()=>{});
  pending.set(url,response);
 }
}
export function takeAtlas(url){
 const response=pending.get(url);
 if(!response)return fetch(url);
 pending.delete(url);
 return response;
}

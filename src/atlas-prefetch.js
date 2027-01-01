import {COUNTY_ASSET_ROOT} from './county-release.js';

// The map is required at every supported launch. Overlap its first network
// round trip with module download, without fetching a second copy on hosts
// that require revalidation. Consume responses once, then release the map.
const pending=new Map();
export function primeAtlas(mobile,request=fetch){
 const manifest=typeof __PHONE_MANIFEST__==='undefined'?null:__PHONE_MANIFEST__;
 const pavement=typeof __PHONE_PAVEMENT__==='undefined'?null:__PHONE_PAVEMENT__;
 const urls=departure?.districts?[departure.districts]:mobile&&manifest?[manifest]:[COUNTY_ASSET_ROOT+'/manifest.json.gz'];
 if(departure)urls.push(departure.start);
 else if(mobile&&pavement)urls.push(pavement);
 // Overlap transfers for required compressed buffers. The consumer
 // still limits decompression to two pages at a time on phones.
 if(typeof __EARLY_ROADS__!=='undefined')urls.push(...__EARLY_ROADS__);
 for(const url of urls){
  if(pending.has(url))continue;
  const response=request(url);
  void response.catch(()=>{});
  pending.set(url,response);
 }
}
export function takeAtlas(url,options){
 const response=pending.get(url);
 if(!response)return fetch(url,options);
 pending.delete(url);
 return response;
}

// Shared links, custom routes and saved poses can start anywhere. They must
// have the full survey before the first location lookup.
export function departureFor(search,storage,plan){
 if(!plan)return null;
 for(const key of new URLSearchParams(search).keys()){
  if(!['view','stats','renderer','time','weather','_vercel_share'].includes(key))return null;
 }
 for(const key of ['everwild.crosstown.v1','everwild.drive-starts.v1','elsewhere.free.position.v1','elsewhere.position.v1']){
  if(storage.getItem(key))return null;
 }
 return plan;
}
function selectDeparture(){
 try{
  if(typeof __ALDER_PAVEMENT__!=='undefined')
   return departureFor(location.search,localStorage,__ALDER_PAVEMENT__);
 }catch{/* storage unavailable */}
 return null;
}
export const departure=selectDeparture();

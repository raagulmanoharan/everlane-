// Candidate spatial detail protocol. The selected atlas remains the physical
// authority; these records can never replace road/support/collider data.
export const COUNTY_REGION_FORMAT=1;
export const COUNTY_REGION_SIZE=1024;
export const COUNTY_REGION_HALO=160;
// All other fields, including massing, appearance identity, footprints and
// colliders, remain in the local safety/proxy core. No guessed safety schema.
export const COUNTY_DETAIL_FIELDS=Object.freeze(['decay','signVariant','litWindows','rooms']);
export function countyRegionKey(x,z){return `${Math.floor(x/COUNTY_REGION_SIZE)},${Math.floor(z/COUNTY_REGION_SIZE)}`;}
export function separateCountyDetail(manifest,release){
 if(!/^\/world\/releases\/[a-f0-9]{64}$/.test(release))throw Error('An immutable source release is required');
 const regions=new Map(),ids=new Set(),lots=manifest.districtLots.map((lot,ordinal)=>{
  if(typeof lot.id!=='string'||ids.has(lot.id)||![lot.x,lot.z,lot.width,lot.depth].every(Number.isFinite))throw Error('Invalid parcel identity or bounds');ids.add(lot.id);
  const key=countyRegionKey(lot.x,lot.z);let region=regions.get(key);
  if(!region){const [x,z]=key.split(',').map(Number);region={version:COUNTY_REGION_FORMAT,release,key,bounds:{minX:x*COUNTY_REGION_SIZE,minZ:z*COUNTY_REGION_SIZE,maxX:(x+1)*COUNTY_REGION_SIZE,maxZ:(z+1)*COUNTY_REGION_SIZE},parcels:[],neighbours:[]};regions.set(key,region);}
  const core={...lot},detail={};for(const field of COUNTY_DETAIL_FIELDS)if(Object.hasOwn(core,field)){detail[field]=core[field];delete core[field];}
  region.parcels.push({id:lot.id,ordinal,detail});return core;
 });
 // Halos reference owning packages. They never duplicate parcel identity or
 // change the order used by seeded appearance/batching decisions.
 for(const region of regions.values()){
  const [cx,cz]=region.key.split(',').map(Number),b=region.bounds;
  for(let z=cz-1;z<=cz+1;z++)for(let x=cx-1;x<=cx+1;x++){
   const other=regions.get(`${x},${z}`);if(!other||other===region)continue;
   if(other.parcels.some(p=>{const l=lots[p.ordinal],r=Math.hypot(l.width,l.depth)/2+COUNTY_REGION_HALO;return l.x+r>=b.minX&&l.x-r<=b.maxX&&l.z+r>=b.minZ&&l.z-r<=b.maxZ;}))region.neighbours.push(other.key);
  }
 }
 return {core:{...manifest,districtLots:lots},regions:[...regions.values()].sort((a,b)=>a.key.localeCompare(b.key))};
}
export function validateCountyRegion(region,{release,key,parcels}){
 if(region?.version!==COUNTY_REGION_FORMAT||region.release!==release||region.key!==key||!Array.isArray(region.parcels))throw Error('County region identity/version mismatch');
 const seen=new Set();for(const record of region.parcels){
  const core=parcels[record.ordinal];if(!core||core.id!==record.id||countyRegionKey(core.x,core.z)!==key||seen.has(record.id))throw Error('County region parcel mismatch');seen.add(record.id);
  if(!record.detail||Object.keys(record.detail).some(f=>!COUNTY_DETAIL_FIELDS.includes(f)))throw Error('Regional detail attempted to replace safety data');
  for(const value of Object.values(record.detail))if(typeof value!=='boolean'&&!(typeof value==='number'&&Number.isFinite(value)))throw Error('Invalid regional detail');
 }
 const owned=parcels.reduce((count,p)=>count+(countyRegionKey(p.x,p.z)===key?1:0),0);
 if(seen.size!==owned)throw Error('County region omits owned parcels');
 return region;
}

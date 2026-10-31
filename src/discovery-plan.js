import Alea from 'alea';

export const DISCOVERY_LIMITS=Object.freeze({districtLength:4800,cellLength:2400,cellPresence:.58,minSeparation:900,cache:64,maxRadius:2.2});
const families=['survey','hospitality','lost_found'];
const roll=(seed,channel,id)=>Alea('mere-county-discoveries-v1',String(seed),channel,String(id))();

/** The same print campaign links roadside art, ordinary notices and small discoveries. */
export function districtCampaign(seed,z){
 const district=Math.floor(z/DISCOVERY_LIMITS.districtLength),familyIndex=Math.floor(roll(seed,'campaign',district)*families.length),variation=Math.floor(roll(seed,'edition',district)*8);
 return Object.freeze({id:`mere:${district}`,district,family:families[familyIndex],familyIndex,variation,posterIndex:familyIndex*8+variation});
}

/** Sparse, host-owned compositions. Query order and streaming never influence selection. */
export function createDiscoveryPlanner(seed,{placesNear,buildingLotsNear=()=>[],roadCenter=()=>0,roadHeight=()=>0,groundHeightAt=(x,z)=>roadHeight(z),roadHalfWidth=()=>8.1,regionAt=()=>({grassland:0}),waterAt=()=>false}={}){
 if(typeof placesNear!=='function')throw new TypeError('Discovery planner requires existing place hosts');
 const cache=new Map();
 const point=(x,z)=>({x,y:groundHeightAt(x,z),z});
 function clear(origin,radius,lots){
  if(Math.abs(origin.x-roadCenter(origin.z))<roadHalfWidth(origin.z)+3.1||regionAt(origin.z).grassland>.15)return false;
  const heights=[];
  for(const [dx,dz]of [[0,0],[-radius,-radius],[-radius,radius],[radius,-radius],[radius,radius]]){
   const x=origin.x+dx,z=origin.z+dz;if(waterAt(x,z))return false;const y=groundHeightAt(x,z);if(!Number.isFinite(y))return false;heights.push(y);
  }
  if(Math.max(...heights)-Math.min(...heights)>.65)return false;
  for(const l of lots){const c=Math.cos(l.angle||0),s=Math.sin(l.angle||0),dx=origin.x-l.x,dz=origin.z-l.z,u=c*dx-s*dz,v=s*dx+c*dz;
   for(const box of l.colliders||[]){if(box.halfExtents[1]<.3)continue;if(Math.abs(u-box.center[0])<box.halfExtents[0]+radius*.72&&Math.abs(v-box.center[2])<box.halfExtents[2]+radius*.72)return false;}
   // Usable approach paths and driveways stay free, even if their meshes are not colliders.
   if(l.housing?.parts.some(p=>/path|driveway|walk/.test(p.role)&&Math.abs(u-p.x)<p.w/2+radius*.6&&Math.abs(v-p.z)<p.d/2+radius*.6))return false;
  }
  return true;
 }
 // A viewpoint label is insufficient: the photograph must actually open onto a vista.
 function outlook(origin,side){
  const slope=(roadCenter(origin.z+1)-roadCenter(origin.z-1))/2,n=Math.hypot(1,slope),dx=side/n,dz=-side*slope/n;
  let open=0;
  for(const angle of [-.32,0,.32]){
   const x=dx*Math.cos(angle)-dz*Math.sin(angle),z=dx*Math.sin(angle)+dz*Math.cos(angle);
   let blocked=false,drop=0;
   for(const distance of [8,20,45,90]){const y=groundHeightAt(origin.x+x*distance,origin.z+z*distance);if(!Number.isFinite(y)||y>origin.y+1.2)blocked=true;if(distance===90)drop=origin.y-y;}
   if(!blocked&&drop>3)open++;
  }
  if(open<3)return null;
  return Object.freeze({x:origin.x+dx*90,y:groundHeightAt(origin.x+dx*90,origin.z+dz*90),z:origin.z+dz*90});
 }
 function fixtureClear(origin,elements,radius){
  const radii={notice_board:2.2,bus_shelter:2.8,bench:1.7,telephone_booth:1.4,overlook:2.2};
  return elements.every(e=>!radii[e.kind]||Math.hypot(origin.x-roadCenter(e.z)-(e.side||1)*e.offset,origin.z-e.z)>radii[e.kind]+radius);
 }
 function candidate(place){
  const campaign=districtCampaign(seed,place.z),lots=buildingLotsNear(place.z,80),family=place.type==='viewpoint'?'survey':campaign.family;
  let host,kind,rotation=0,origins=[],radius=1.65,surveySide=1;
  if(family==='hospitality'&&['roadside_cafe','lodge','service_stop'].includes(place.type)){
   const lot=lots.filter(l=>!l.settlement&&['cafe','lodge','service'].includes(l.type)).sort((a,b)=>Math.abs(a.routeZ-place.z)-Math.abs(b.routeZ-place.z))[0];if(!lot)return null;
   host=lot.id||String(lot.index);kind='late_table';rotation=lot.angle||0;radius=1.4;
   // Front windows supply a believable reason for a table; the central door and
   // forecourt access aisle remain clear. Lodge tables sit beside a room window.
   const windowPositions=lot.type==='lodge'?Array.from({length:lot.rooms||4},(_,i)=>-lot.width/2+(i+.5)*4.35+.72):[2.35,-2.35,5.15,-5.15];
   for(const u of windowPositions){const v=-lot.depth/2-1.4,c=Math.cos(rotation),s=Math.sin(rotation);origins.push(point(lot.x+u*c+v*s,lot.z-u*s+v*c));}
  }else if(family==='survey'&&place.type==='viewpoint'){
   const e=place.elements.find(e=>e.kind==='overlook'),pull=place.elements.find(e=>e.kind==='pull_off');if(!e||!pull)return null;
   host=e.id;kind='survey_rest';radius=1.1;surveySide=pull.side||1;
   for(const fraction of [0,.34,-.34,.16,-.16]){const z=pull.z+fraction*(pull.length||30),offset=Math.max(roadHalfWidth(z)+4,pull.offset+2);origins.push(point(roadCenter(z)+surveySide*offset,z));}
  }else if(family==='lost_found'&&['village','roadside_cafe'].includes(place.type)){
   const e=place.elements.find(e=>e.kind==='bus_shelter')||place.elements.find(e=>e.kind==='notice_board');if(!e)return null;
   host=e.id;kind='return_box';radius=1.3;rotation=-(e.side||1)*Math.PI/2;
   // Beside the side pad, outside both the bench footprint and the pedestrian approach.
   for(const dz of [3.4,-3.4])origins.push(point(roadCenter(e.z+dz)+(e.side||1)*(e.offset+2.6),e.z+dz));
  }else return null;
  const origin=origins.find(p=>clear(p,radius,lots)&&(kind!=='survey_rest'||(fixtureClear(p,place.elements,radius)&&outlook(p,surveySide))));if(!origin)return null;
  const vista=kind==='survey_rest'?outlook(origin,surveySide):null;
  if(vista)rotation=Math.atan2(origin.x-vista.x,origin.z-vista.z);
  // The renderer's presentation side is +Z; face the front-window table out into the apron.
  if(kind==='late_table')rotation+=Math.PI;
  const edition=(campaign.variation+Math.floor(roll(seed,'host-edition',host)*3))%8;
  return Object.freeze({id:`discovery:${place.id}`,hostId:host,hostType:place.type,placeId:place.id,kind,family,districtId:campaign.id,cellId:Math.floor(place.z/DISCOVERY_LIMITS.cellLength),posterIndex:families.indexOf(family)*8+edition,...origin,rotation,radius,...(vista?{outlook:vista}:{}),existingBench:false});
 }
 function rawCell(index){
  if(cache.has(index))return cache.get(index);
  let result=null;
  if(roll(seed,'cell-presence',index)<DISCOVERY_LIMITS.cellPresence){
   const center=(index+.5)*DISCOVERY_LIMITS.cellLength;
   const candidates=placesNear(center,DISCOVERY_LIMITS.cellLength/2).filter(p=>Math.floor(p.z/DISCOVERY_LIMITS.cellLength)===index).map(candidate).filter(Boolean);
   candidates.sort((a,b)=>roll(seed,'host-priority',a.hostId)-roll(seed,'host-priority',b.hostId)||a.id.localeCompare(b.id));result=candidates[0]||null;
  }
  if(cache.size>=DISCOVERY_LIMITS.cache)cache.delete(cache.keys().next().value);cache.set(index,result);return result;
 }
 function cell(index){
  if(!Number.isSafeInteger(index))throw new RangeError('Discovery cell index must be a safe integer');
  const e=rawCell(index);if(!e)return null;
  for(const offset of [-1,1]){const other=rawCell(index+offset);if(!other||Math.abs(e.z-other.z)>=DISCOVERY_LIMITS.minSeparation)continue;
   const a=roll(seed,'separation-priority',e.id),b=roll(seed,'separation-priority',other.id);if(b<a||(b===a&&other.id<e.id))return null;
  }return e;
 }
 function near(z,radius=0){
  if(!Number.isFinite(z)||!Number.isFinite(radius)||radius<0)throw new RangeError('Discovery query requires finite position and nonnegative radius');
  const result=[],margin=90;
  for(let i=Math.floor((z-radius-margin)/DISCOVERY_LIMITS.cellLength);i<=Math.floor((z+radius+margin)/DISCOVERY_LIMITS.cellLength);i++){const e=cell(i);if(e&&Math.abs(e.z-z)<=radius+e.radius)result.push(e);}
  return result;
 }
 return Object.freeze({near,cell,candidate,get cacheSize(){return cache.size;},limits:DISCOVERY_LIMITS});
}

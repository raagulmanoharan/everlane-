import Alea from 'alea';
import { createRegions } from './regions.js';
import { createSettlementLots } from './settlements.js';

/** Declarative, stable plans. Geometry, collision, and sounds consume the same plan. */
export const PLACE_MODULE_TYPES = Object.freeze(['village','roadside_cafe','lodge','service_stop','farmland','wild_field','barren','viewpoint','underpass','overpass','playground']);
export const PLACE_MODULE_LIMITS = Object.freeze({spacing:640, maxRadius:260, cache:96});
const palettes=['cedar','faded_sage','weathered_stone','ochre'];
const names=['North Hollow','Pine Crossing','Greywater','Moor End','Larch Station','Stillwater'];
const freeze=value=>{if(value && typeof value==='object'){Object.freeze(value);for(const item of Object.values(value))if(item && typeof item==='object'&&!Object.isFrozen(item))freeze(item);}return value;};

export function createPlaceModules(seed='evergreen',{regions=createRegions(seed),roadCenter=()=>0,roadHeight=()=>0,terrainHeight=null,waterAt=()=>false,settlementLots=null}={}){
  const cache=new Map(),seedKey=String(seed);
  const random=(kind,id)=>Alea('everwild-place-module-v1',seedKey,kind,String(id));
  const keyProps=(rng)=>({palette:palettes[Math.floor(rng()*palettes.length)],wear:.25+rng()*.60,overgrowth:.2+rng()*.7,occupied:false});
  function element(id,kind,z,side,offset,props={}){return {id,kind,z,side,offset,...props};}
  function villagePlan(v){
    const id=`place:${v.id}`,key=`v:${v.id}`;if(cache.has(key))return cache.get(key);
    const r=random('village',v.id),style=keyProps(r),lots=settlementLots?settlementLots(v):createSettlementLots(v,seed,roadCenter,roadHeight);
    // Anchor civic details to the existing hall parcel, avoiding a duplicate landmark.
    const civic=lots.find(x=>x.type==='hall')||lots.find(x=>x.type==='shop')||lots[Math.floor(lots.length/2)];
    const direction=1,plazaZ=civic.routeZ-10,placed=[];
    function place(kind,preferred,side,offset,props={}){
      for(const delta of [0,5,-5,10,-10,15,-15,20,-20,25,-25,30,-30]){
        const z=preferred+delta*direction;
        if(Math.abs(z-v.z)>v.radius-10)continue;
        if(lots.some(l=>l.side===side&&Math.abs(z-l.routeZ)<l.width/2+4&&Math.abs(offset-l.offset)<l.depth/2+2))continue;
        if(placed.some(e=>e.side===side&&Math.abs(z-e.z)<6))continue;
        const result=element(`${id}:${kind}`,kind,z,side,offset,{style,...props});placed.push(result);return result;
      }
      return null;
    }
    const elements=[element(`${id}:civic`,'civic_hall',civic.routeZ,civic.side,civic.offset,{lotId:civic.id,role:'existing_lot',style})];
    for(const item of [
      place('notice_board',plazaZ,civic.side,11.9,{variant:Math.floor(r()*3)}),
      place('telephone_booth',plazaZ+direction*20,civic.side,9.5,{variant:Math.floor(r()*3)}),
      place('village_arrival_sign',v.z+(v.radius-26),-civic.side,12,{label:v.name}),
      place('village_departure_sign',v.z-(v.radius-26),civic.side,12,{label:v.name}),
      place('bus_shelter',civic.routeZ+14,-civic.side,8.7)
    ])if(item)elements.push(item);
    const result=freeze({id,type:'village',name:v.name,z:v.z,radius:v.radius,style,commons:civic.commons,elements,lots:lots.map(l=>({id:l.id,z:l.routeZ,side:l.side,type:l.type,offset:l.offset,width:l.width,depth:l.depth}))});
    put(key,result);return result;
  }
  function put(key,value){if(cache.size>=PLACE_MODULE_LIMITS.cache)cache.delete(cache.keys().next().value);cache.set(key,value);}
  function suitability(z,side){
    const center=roadCenter(z),samples=[],angle=Math.atan((roadCenter(z+1)-roadCenter(z-1))/2),c=Math.cos(angle),s=Math.sin(angle);let wet=false;
    for(const offset of [14,36,64])for(const dz of [-30,0,30]){const x=center+c*side*offset+s*dz,q=z-s*side*offset+c*dz;samples.push(terrainHeight?terrainHeight(x,q):roadHeight(q));wet ||=waterAt(x,q);}
    const range=Math.max(...samples)-Math.min(...samples),cut=Math.max(...samples.map(h=>Math.abs(h-roadHeight(z))));
    const bend=Math.abs(roadCenter(z+20)-2*center+roadCenter(z-20))/400;
    const grade=Math.abs(roadHeight(z+30)-roadHeight(z-30))/60;
    return {suitable:!wet&&range<7&&cut<8&&bend<.005&&grade<.04,range,cut,wet,bend,grade};
  }
  function ruralAt(index){
    if(!Number.isSafeInteger(index))throw new RangeError('Module index must be a safe integer');
    const key=`r:${index}`;if(cache.has(key))return cache.get(key);
    const r=random('rural',index),z=index*PLACE_MODULE_LIMITS.spacing+96,region=regions.sample(z),village=regions.villageCentersNear(z,PLACE_MODULE_LIMITS.maxRadius+100);
    // An empty plan is a stable result too. Grass queried this branch thousands
    // of times per tile, reseeding Alea and sampling the same region each time.
    if(region.grassland>.5){put(key,null);return null;}
    const mountain=region.weights.mountain||0,roll=r();
    let type=index===0?'roadside_cafe':mountain>.55?(roll<.32?'roadside_cafe':roll<.43?'service_stop':roll<.68?'viewpoint':roll<.85?'wild_field':roll<.94?'barren':'roadside_cafe'):roll<.32?'roadside_cafe':roll<.46?'lodge':roll<.62?'service_stop':roll<.80?'farmland':roll<.92?'wild_field':'barren';
    // Keep contextual infrastructure uncommon. Small discoveries are planned
    // separately at existing destinations; do not scatter roadside monuments.
    const profile=random('liminal-profile',index),rare=index!==0&&((index%2)+2)%2===0&&random('liminal-presence',index)()<.34;
    if(rare){
      const pick=profile();
      type=pick<.32?'underpass':pick<.64?'overpass':'playground';
    }
    const civicCandidate=['playground'].includes(type);
    if((region.weights.village>.12||village.length)&&!civicCandidate){put(key,null);return null;}
    let side=r()<.5?-1:1;const preferredSide=side;
    const first=suitability(z,side),other=suitability(z,-side);
    if((!first.suitable&&other.suitable)||(first.suitable&&other.suitable&&other.cut+other.range<first.cut+first.range))side=-side;
    const context=side===preferredSide?first:other;
    const nearbyVillage=regions.villageCentersNear(z,500).sort((a,b)=>Math.abs(a.z-z)-Math.abs(b.z-z))[0];
    const open=region.biome!=='forest'&&mountain<.25;
    const commercial=['roadside_cafe','service_stop','lodge'].includes(type);
    const civic=['playground'].includes(type);
    if(commercial&&(!context.suitable||(!open&&type!=='lodge')||mountain>.3))type='wild_field';
    if(civic&&(!context.suitable||!open||!nearbyVillage||Math.abs(nearbyVillage.z-z)<nearbyVillage.radius+40))type='wild_field';
    if(village.length&&!['playground'].includes(type)){put(key,null);return null;}
    if(type==='farmland'&&(!open||!context.suitable))type='wild_field';
    if(type==='underpass'&&mountain<.5)type='wild_field';
    const serviceContext=nearbyVillage?'settlement_edge':'rural_highway';
    const id=`place:rural:${index}`,style=keyProps(r),name=names[Math.floor(r()*names.length)],elements=[];
    const add=(kind,dz,offset,other={})=>elements.push(element(`${id}:${kind}:${elements.length}`,kind,z+dz,side,offset,{style,...other}));
    if(type==='roadside_cafe'){add('cafe',0,27,{label:`${name} Cafe`});add('parking',0,16);add('notice_board',-17,12);if(r()>.5)add('telephone_booth',15,13);}
    if(type==='lodge'){add('lodge',0,27,{rooms:3+Math.floor(r()*5),label:`${name} Rooms`});add('parking',0,16);add('vacancy_sign',-20,13);}
    if(type==='service_stop'){add('service_station',0,27,{label:`${name} Service`});add('parking',0,16);add('pump_island',5,19);}
    if(type==='farmland'){add('field',0,35,{crop:['fallow','long_grass','hay'][Math.floor(r()*3)],extent:100+r()*80});add('farm_gate',-14,13);if(r()>.4)add('shed',30,40);}
    if(type==='wild_field'){add('wild_grass',0,36,{extent:110+r()*90,height:.55+r()*.7});if(r()>.45)add('boulder_group',28,30);}
    if(type==='barren'){add('bare_ground',0,35,{extent:140+r()*60});add('boulder_group',25,28);}
    if(type==='viewpoint'){add('pull_off',0,14,{length:30+r()*15});add('overlook',5,21);if(r()>.5)add('bench',9,21);add('notice_board',-8,15);}
    // Offset always describes the outer roadside support, not an obstruction
    // in the driveable corridor. Roof/deck clearance is in world metres.
    if(type==='underpass'){add('tunnel_shell',0,11.8,{width:23.6,length:32+Math.floor(profile()*7),clearance:6.8,footprintRadius:26});}
    if(type==='overpass'){add('overpass_deck',0,14,{width:28,length:8+Math.floor(profile()*4),clearance:6.8,footprintRadius:24});}
    if(type==='playground'){add('play_structure',0,26,{extent:9,footprintRadius:11,condition:'overgrown'});add('pull_off',0,14,{length:30});}
    const radius=type==='farmland'||type==='wild_field'||type==='barren'?180:55;
    const result=freeze({id,type,index,z,radius,side,name,style,region:region.type,context:{...context,setting:serviceContext,settlementId:nearbyVillage?.id||null},elements});put(key,result);return result;
  }
  function near(z,radius=0){
    if(!Number.isFinite(z)||!Number.isFinite(radius)||radius<0)throw new RangeError('Module query requires finite coordinates and nonnegative radius');
    const found=regions.villageCentersNear(z,radius+PLACE_MODULE_LIMITS.maxRadius).map(villagePlan).filter(p=>Math.abs(p.z-z)<=radius+p.radius);
    const lo=Math.ceil((z-radius-PLACE_MODULE_LIMITS.maxRadius-96)/PLACE_MODULE_LIMITS.spacing),hi=Math.floor((z+radius+PLACE_MODULE_LIMITS.maxRadius-96)/PLACE_MODULE_LIMITS.spacing);
    for(let i=lo;i<=hi;i++){const place=ruralAt(i);if(place&&Math.abs(place.z-z)<=radius+place.radius)found.push(place);}
    return found.sort((a,b)=>a.z-b.z||a.id.localeCompare(b.id));
  }
  return Object.freeze({near,ruralAt,villagePlan,get cacheSize(){return cache.size;},limits:PLACE_MODULE_LIMITS});
}

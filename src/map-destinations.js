import {CUTTING,DUNWICH} from './west-reach.js';
import {avenueAt} from './crosstown.js';
import {HIGH_PASS} from './upland-passes.js';
import {arrivalPlans} from './site-arrivals.js';

export function destinations(atlas,sites,park=false){
  const places=[];
  for(const site of sites){
    const bay=park&&site.journey.edges.find(e=>e.id==='photo');
    const edge=bay||site.journey.edges.find(e=>e.id==='main');
    const v=edge.points.at(-1);
    places.push({id:site.id,name:site.name,site:true,
      ...(bay&&{bay:site.campus.photo.name,approach:site.journey.label}),
      x:site.x+v.x*site.c+v.z*site.s,z:site.z-v.x*site.s+v.z*site.c,y:v.y});
  }
  for(const {id,road,index,name} of [
    {...HIGH_PASS,name:'High Pass'},
    CUTTING,DUNWICH,
    {id:'sound',road:'peninsula-sound',index:20,name:'The Narrows'},
    {id:'crescent',road:'peninsula-crescent',index:20,name:'Crescent Water'}
  ]){
    const r=atlas.roads.get(road);
    if(!r||index>=r.count)continue;
    const i=(r.start+index)*8,p=atlas.points;
    places.push({id,name,x:p[i],y:p[i+1],z:p[i+2]});
  }
  if(atlas.manifest.crosstown){
    const a=avenueAt(atlas,505);
    places.push({id:'crosstown',name:'Crosstown Hill',x:a.x,y:a.y,z:a.z});
  }
  return places;
}

// In the open drive the pin belongs to the signed parking lane. Keep the
// older chart tied to the approach marker used by its visit triggers.
export function drivingStops(world,sites){
  const places=destinations(world.county,sites,true);
  if(world.pictureField)places.push({...world.pictureField,site:true});
  for(const {id,stations,road} of arrivalPlans(world)){
    const place=places.find(p=>p.id===id);
    const bays=stations.filter(s=>s.stop);
    if(place&&bays.length){
      const {x,y,z}=bays[Math.floor(bays.length/2)];
      Object.assign(place,{x,y,z,bay:'Lay-by',approach:world.county.roads.get(road)?.name});
    }
  }
  return places;
}

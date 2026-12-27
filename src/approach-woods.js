import Alea from 'alea';
import {sampleJourney} from './authored-journeys.js';
import {sitePoint} from './authored-sites.js';
import {arrivalPlans} from './site-arrivals.js';

// Plant small groups on the outside of a turn, not two parallel rows. A
// gap between groups gives a second sight of the hillside. Keep the headland
// and cliff clearances, the ancient grove and Sad Hill's own woodland.
const groups={
  reservoir_steps:[[68,-1,10],[167,1,13],[296,1,8]],
  orchard_screen:[[55,1,11],[115,-1,12],[259,-1,15],[544,1,10]],
  departure_court:[[85,-1,10],[185,-1,13]],
  relay_garden:[[66,-1,12],[126,1,17],[233,1,14],[424,-1,16]],
  blue_hour_lido:[[63,1,14],[184,-1,10],[315,1,12]],
  winter_conservatory:[[62,1,15],[145,-1,18],[207,1,13],[375,1,18],[515,-1,11]]
};
const tile=v=>Math.floor((v+32)/64);
const key=(x,z)=>x*65536+z;
const indexes=new WeakMap();
function index(world){
  const grid=new Map();
  function root(id,rand,wx,wz,height,conifers){
    const k=key(tile(wx),tile(wz));
    let list=grid.get(k);
    if(!list)grid.set(k,list=[]);
    list.push({wx,wz,height,pine:rand()<conifers,rotation:rand()*Math.PI*2,
      canopySpread:.83+rand()*.32,id:'approach:'+id+':'+k+':'+list.length});
  }
  for(const {id,stations} of arrivalPlans(world)){
    if(id==='west-reach')continue; // clear maintenance access beside the portal
    const coastal=id==='sound',field=id==='greyhaven_field';
    const rand=Alea(world.seed,'shelter',id);
    for(const q of stations){
      // Leave a sightline across the lower shoulder and an open apron.
      if(q.inner<14||coastal&&q.stop||field&&q.index>=624)continue;
      for(let d=7.6;d<q.inner-6.4;d+=5.5){
        const r=d+rand()*1.7,along=(rand()-.5)*4;
        if((id==='high-pass'&&q.index>=111&&q.index<=113)||
           (id==='crescent'&&q.index>=32&&q.index<=34))continue;
        if(rand()<(coastal?.48:.12))continue;
        const h=(coastal?5:field?7:9)+rand()*(coastal?4:field?6:10);
        root(id,rand,q.edge[0]+q.nx*r+q.nz*along,q.edge[2]+q.nz*r-q.nx*along,h,field?.13:.68);
      }
      if(!coastal&&!field&&!q.stop&&rand()<.72){
        const d=10+rand()*6;
        root(id,rand,q.right[0]+q.nx*d,q.right[2]+q.nz*d,9+rand()*11,.78);
      }
    }
  }
  for(const {id} of world.county.sites??[]){
    if(!groups[id])continue;
    const p=world.authored().plan(id),edge=p.journey.edges.find(e=>e.id==='main');
    const rand=Alea(world.seed,'copse',id);
    for(const [station,side,h] of groups[id])for(let i=0;i<17;i++){
      const q=sampleJourney(p,'main',(station+rand()*47-21)/edge.length);
      const d=(19+rand()*16)*side,v=sitePoint(p,q.x+q.tz*d,q.z-q.tx*d);
      root(id,rand,v.x,v.z,h*(.73+rand()*.54),id==='relay_garden'?.78:.21);
    }
  }
  return grid;
}

// Candidate positions only. Slope, footprint, road and sightline rejection
// use the normal streamed vegetation pass, shared by near trees and impostors.
export function approachStand(world,cx,cz){
  let grid=indexes.get(world.county);
  if(!grid)indexes.set(world.county,grid=index(world));
  return grid.get(key(cx,cz));
}

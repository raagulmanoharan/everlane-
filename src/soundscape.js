import {coastX} from './county-coast.js';
import {civicWorld} from './civic-spaces.js';
import {countyBuildingElevation} from './county-building-massing.js';

const clamp=x=>Math.min(1,Math.max(0,x));
function reach(d,r){
  const t=clamp(1-d/r);
  return t*t*(3-2*t);
}

// Use only the atlas' local river bucket and the nine tiles within earshot.
// Strength is relative to an unoccluded source. Pan follows the view, not the car.
export function soundscape(world,spatial,weather,now){
  const {position:{x,y=0,z},forward:f={x:0,z:-1}}=spatial;
  const {county,size=64}=world, m=county?.manifest;
  const wind=clamp((weather.wind??.25)+.35*(weather.gustFront?.intensity||0));
  const mix={};
  function put(kind,strength,dx,dz,width,cutoff){
    if(strength<=.012||strength<=(mix[kind]?.strength||0))return;
    const pan=(-f.z*dx+f.x*dz)/Math.max(6,Math.hypot(dx,dz));
    mix[kind]={strength,pan:pan*width,cutoff};
  }
  function water(kind,dx,dz,level,range,scale=1){
    const a=reach(Math.hypot(dx,dz,y-level),range);
    put(kind,a*scale,dx,dz,kind==='surf'?.54:.72,950+a*6000);
  }
  if(m?.coast){
    const d=x-coastX(z);
    if(d<660){
      const slope=(coastX(z+12)-coastX(z-12))/24;
      const gap=Math.max(0,d)/(1+slope*slope);
      water('surf',-gap,gap*slope,m.coast.level,285,.76+.24*wind);
    }
  }
  const river=county?.riverField?.at(x,z,115,true);
  if(river){
    const k=Math.max(0,river.distance-river.halfWidth)/Math.max(1,river.distance);
    water('river',(river.x-x)*k,(river.z-z)*k,river.level,115);
  }
  for(const l of m?.lakes||[]){
    const dx=l.x-x,dz=l.z-z;
    if(Math.abs(dx)>l.rx+110||Math.abs(dz)>l.rz+110)continue;
    const k=1-1/Math.max(1,Math.hypot(dx/l.rx,dz/l.rz));
    water('lake',dx*k,dz*k,l.level,110,.7);
  }
  function machinery(p,range,strength){
    const dx=p.x-x,dz=p.z-z,a=reach(Math.hypot(dx,dz),range);
    put('works',a*strength,dx,dz,.76,550+2000*a);
  }
  const street=m?.crosstown;
  if(street?.works)machinery(civicWorld(street.works,0,64),156,1);
  if(street?.pump)machinery(civicWorld(street.pump,-10,28),84,.62);
  for(const s of county?.sites||[]){
    const w=s.waterLayout;
    if(!w||Math.abs(s.x-x)>550||Math.abs(s.z-z)>550)continue;
    const across=(x-s.x)*s.c-(z-s.z)*s.s;
    const shore=civicWorld(s,Math.max(-95,Math.min(95,across)),w.shoreZ);
    const pier=s.id==='keeper_pier';
    water(pier?'surf':'lake',shore.x-x,shore.z-z,s.y+w.level,145,.78);
    if(pier)for(const side of [-45,45])machinery(civicWorld(s,side,-37),54,.38);
    else machinery(civicWorld(s,-34,-3),78,.6);
  }
  let leaves=0,tx=0,tz=0,shelter=0;
  const cx=Math.round(x/size),cz=Math.round(z/size);
  for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++){
    const tile=world.chunks?.get(i+','+j)?.group.userData;
    if(!tile)continue;
    for(const t of tile.trees||[]){
      const dx=t.wx-x,dz=t.wz-z,d2=dx*dx+dz*dz;
      if(d2>=42*42)continue;
      const w=(1-d2/1764)**3;
      leaves+=w;tx+=dx*w;tz+=dz*w;
    }
    for(const lot of tile.buildings||[]){
      const d=Math.hypot(lot.x-x,lot.z-z);
      if(d>60)continue;
      shelter+=.25*reach(d,60);
      if(lot.countyDistrict&&lot.fogTown&&countyBuildingElevation(lot)?.name==='warehouse')
        machinery(lot,58,.38);
    }
  }
  const cover=Math.max(clamp(spatial.canopy||0)*.66,1-Math.exp(-leaves*.36));
  const gust=.83+.11*Math.sin(.77*now+x*.008)+.06*Math.sin(1.39*now+z*.013);
  put('leaves',cover*(.33+.67*wind)*gust,tx/(leaves||1),tz/(leaves||1),.45,7200);
  const exposed=(1-.65*cover)*(1-.6*clamp(shelter));
  put('wind',(.17+.59*wind)*exposed*gust,Math.sin(now*.23)*4,0,.35,3800);
  return mix;
}

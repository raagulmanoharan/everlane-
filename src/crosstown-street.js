import Alea from 'alea';
import {WEST,avenueAt,ease} from './crosstown.js';
import {civicLocal,civicWorld} from './civic-spaces.js';

const plans=new WeakMap();
const tile=(x,z)=>Math.floor((x+32)/64)+','+Math.floor((z+32)/64);
export const CT_LIMITS={west:WEST-120,east:WEST+1130,north:-21580,south:-21220};
export function nearHill(x,z,margin=0){
  return x>=CT_LIMITS.west-margin&&x<=CT_LIMITS.east+margin&&z>=CT_LIMITS.north-margin&&z<=CT_LIMITS.south+margin;
}

// The delivery apron and the post office forecourt belong to different
// survey blocks. Share their actual end-wall axes with the plant planner.
const forecourts=new WeakMap();
export function alderApron(lot){
 const store=lot.id==='mere-city:lot:10248';
 if(!store&&lot.id!=='mere-city:lot:10247')return null;
 const side=store?1:-1;
 return {...civicWorld(lot,side*lot.width*.5,0),side,y:lot.y,angle:lot.angle-side*Math.PI*.5,
   lo:store?-11.35:-5.8,hi:store?6.3:11.35,back:store?-10.1:-8.1,front:.25};
}
export function onAlderApron(county,x,z,margin=0){
 if(!county?.manifest?.crosstown||Math.abs(x-(WEST+27))>14+margin||Math.abs(z+21380)>33+margin)return false;
 let surfaces=forecourts.get(county);
 if(!surfaces){
  surfaces=(county.manifest.districtLots||[]).filter(l=>l.crosstown==='shops').map(alderApron).filter(Boolean);
  forecourts.set(county,surfaces);
 }
 for(const p of surfaces){
  const q=civicLocal(p,x,z);
  if(q.x>=p.lo-margin&&q.x<=p.hi+margin&&q.z>=p.back-margin&&q.z<=p.front+margin)return true;
 }
 return false;
}

// The yard is open at the centre, with a narrower dropped kerb at the road.
// Use one footprint for the terrain cut, weed suppression and tyre contacts.
export function worksSurface(county,x,z,margin=0){
  const p=county?.manifest?.crosstown?.works;
  if(!p||Math.abs(x-p.x)>29+margin||Math.abs(z-p.z)>74+margin)return null;
  const q=civicLocal(p,x,z);
  if(q.z<7.65-margin||q.z>65+margin||Math.abs(q.x)>(q.z<15-margin?6.7:24)+margin)return null;
  return {p,q,surface:'concrete',distance:0,tx:0,tz:1,lane:'loading-yard'};
}
export function worksGrade(county,x,z,y){
  const hit=worksSurface(county,x,z,6);
  if(!hit)return y;
  const {p,q}=hit;
  const f=ease(8,22,q.z)*(1-ease(22,30,Math.abs(q.x)))*(1-ease(65,71,q.z));
  return y+(p.y-.0018*q.z-y)*f;
}

// The forest reserve and native geometry must publish the same tree identities.
export function avenueTrees(county,ox,oz){
  const roots=[];
  if(!nearHill(ox,oz))return roots;
  for(const p of crosstownStreet(county)?.at(ox,oz)||[]){
    if(p.kind!=='tree')continue;
    const {id,height,preset,spread,rotation,x:wx,z:wz}=p;
    roots.push({id,wx,wz,x:wx-ox,z:wz-oz,y:p.y-.23,streetTree:true,
      preset,rotation,height,
      scale:height/10,conifers:0,forest:.4,canopySpread:spread});
  }
  return roots;
}
export function crosstownStreet(county){
  const data=county?.manifest?.crosstown;
  if(!data)return null;
  if(plans.has(county))return plans.get(county);
  const tiles=new Map(),solids=[];
  let uid=0;
  function add(kind,pose,size,details={}){
    const {x,y,z,angle}=pose,key=tile(x,z),id='old-hill:'+kind+':'+uid++;
    if(!tiles.has(key))tiles.set(key,[]);
    const entry={id,kind,x,y,z,angle,...details};
    tiles.get(key).push(entry);
    if(size)solids.push({id,material:kind==='tree'?'wood':kind==='pole'||kind==='blade'||kind==='Basket'?'metal':'concrete',x,y:y+size[1]/2,z,halfExtents:size.map(v=>v/2),rotationY:angle});
    return entry;
  }
  function at(s,d){
    const {x,y,z,tx,tz}=avenueAt(county,s);
    return {x:x-tz*d,z:z+tx*d,y:y+.085,angle:Math.atan2(-tz,tx)+(d<0?Math.PI:0)};
  }
  const clear=(s,d,margin)=>{
    const p=at(s,d);
    return data.centres.every(c=>Math.abs(p.x-c.x)>margin)&&!worksSurface(county,p.x,p.z,2);
  };
  const gradeAt=s=>(avenueAt(county,s+1).y-avenueAt(county,s-1).y)*.5;
  const nearStop=(s,sign,margin)=>(sign>0?[24,574]:[179,822]).some(t=>Math.abs(s-t)<margin);
  // The old tree line has survivors of different ages. Keep roots in the
  // pavement strip and reserve entrances, road mouths and sightlines.
  for(const sign of [-1,1]){
    for(let i=0;i<89;i++){
      const s=4+11.4*i+(sign===1?6:0)+Math.sin(i*17.13+sign*.86)*2.65;
      if(s>1000||!clear(s,sign*8.55,17)||nearStop(s,sign,3.75))continue;
      if(sign===1&&s>675&&s<847&&i%3)continue;
      if(sign===1&&s>881&&s<975)continue;
      if(sign===-1&&s>917)continue;
      const seed=i*2+(sign>0?1:0),offset=8.93+.49*Math.cos(seed*3.72);
      // Original planting runs, interrupted by younger replacements. Use
      // independent streams so the side of the road never picks the species.
      const cohort=Alea('alder-block',Math.floor(s/74),sign);
      const r=Alea('alder-tree',seed),species=['Oak Large','Ash Large','Aspen Large','Oak Medium'];
      const age=r(),kind=age<.23?3:Math.floor((r()<.53?cohort():r())*3);
      const height=kind===3?9.9+2.1*r():kind===2?14.4+4.7*r():12.1+5.1*r();
      const spread=kind===2?1.18+r()*.42:1.23+r()*.53;
      add('tree',at(s,offset*sign),[.32,5,.32],{height,seed,preset:species[kind],
        spread,rotation:r()*Math.PI*2,slope:sign*gradeAt(s)});
    }
  }
  for(const [s,d] of [[24,9.38],[179,-9.45],[574,9.35],[822,-9.37]]){
    add('Shelter',at(s,d),[4.12,2.5,1.4]);
    add('Basket',at(s+3,d),[.57,.9,.57]);
  }
  let prev;
  for(const s of [2,38,73,98,143,173,211,259,293,331,360,405,442,481,524,562,599,658,696,733,775,818,855,902,942,977,999]){
    const d=s<366||s>655?-9.62:9.75;
    if(!clear(s,d,14))continue;
    const pole=add('pole',at(s,d),[.29,8.2,.29]);
    if(prev&&s-prev.s<74)add('wire',prev.pole,null,{end:pole});
    prev={s,pole};
  }
  for(const c of data.centres){
    let s=c.x-WEST;
    for(let k=0;k<2;k++)s+=c.x-avenueAt(county,s).x;
    for(const sign of [-1,1]){
      const p=at(s+sign*14.6,sign*8.73);
      add('blade',p,[.095,3.58,.095],{street:c.street});
      add('drain',at(s+sign*19,sign*7.32));
    }
  }
  for(let i=0;i<25;i++){
    const s=681+i*6;
    add('wall',at(s,10.96),[6,1.15,.42],{end:at(s+3,10.96),start:at(s-3,10.96)});
  }
  for(const [key,s] of [['works',data.works],['pump',data.pump]]){
    const station=(x,z)=>({...civicWorld(s,x,z),angle:s.angle,y:s.y-.06});
    if(key==='works'){
      add('yard',s);
      add('Dock',station(0,62.1),[13,1,3.84]);
      for(const x of [-8,4,8,10])add('pallets',station(x,57+x*.09),[1.23,1.06,1.18]);
      for(const sign of [-1,1]){
        for(let z=16.5;z<61;z+=3)add('Fence',{...station(sign*24,z),angle:s.angle+Math.PI/2},[3,2,.09]);
        for(let x=8.5;x<24;x+=3)add('Fence',station(sign*x,15),[3,2,.09]);
      }
    }else{
      const pos=station(-10,28);
      add('Standpipe',pos);
      for(let i=0;i<6;i++){
        const t=(i+.5)*Math.PI/3;
        add('foot',station(-10+5.32*Math.cos(t),28+5.32*Math.sin(t)),[.76,4,.76]);
      }
      add('foot',pos,[1.25,15,1.25]);
      for(let i=0;i<15;i++)add('Fence',station(-30+i*3,15),[3,2,.10]);
    }
  }
  // Accumulations belong to the pavement tile, not the camera or a frame.
  // Keep all non-solid dressing after the physics IDs, and leave the yard,
  // crosswalks and bus stop boarding zones open.
  for(const sign of [-1,1]){
    const r=Alea('crosstown-runoff',sign);
    for(let s=2;s<998;s+=2.1+r()*3.8){
      if(!clear(s,sign*8.9,17))continue;
      const saturation=.5+.29*Math.sin(s*.21+sign)+.21*Math.sin(s*.073-sign);
      const setback=8.17+r()*.24;
      const mouth=nearStop(s,sign,4.5);
      const a=avenueAt(county,s),road=county.roads.get(a.road);
      if(road.width<15||road.junction)continue;
      const grade=gradeAt(s);
      add('gutter',at(s,sign*setback),null,{sign,setback,saturation,grade,road,station:a.station,seed:Math.floor(r()*65536),mouth});
    }
  }
  // A single high street, surveyed by chainage. Preserve all established
  // fixture IDs. The schoolyard occupies the gap before the works, the
  // filling station the open forecourt on the road out past Pump Street.
  for(const [form,s,d,size] of [
    ['callbox',34,11.26,[1,2.45,1]],['mailbox',36,11.25,[.59,1.35,.59]],
    ['swings',213,-16.2,[4.9,3.24,2.65]],['slide',221,-17.4,[1.18,2.4,5.3]],
    ['estate',211,14.1,[4.56,1.48,1.85]],
    ['pumps',949,-16,[5.3,4.55,1.65]],['estate',940,-13,[4.56,1.48,1.85]]
  ])add('neighbourhood',at(s,d),size,{form});
  const result={at:(ox,oz)=>tiles.get(tile(ox,oz))||[],solids};
  plans.set(county,result);
  return result;
}

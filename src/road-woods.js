import {approachStand} from './approach-woods.js';
import {greywaterBed} from './greywater.js';
import {rootedOnPass} from './mountain-ecology.js';
import Alea from 'alea';

// Store centreline samples only. The near renderer and EZ Tree reserve both
// request the same world-anchored roots, including after long relocations.
const tile = x => Math.floor((x+32)/64);
const key = (x,z) => x*4096+z;
export function indexRoadWoods(manifest,points,splitJunctions){
  const beds = new Map(), islands = new Map();
  const insert=(map,x,z,item)=>{
    const k=key(x,z);
    let list=map.get(k);
    if(!list)map.set(k,list=[]);
    list.push(item);
  };
  let metres=0;
  for(const road of manifest.roads){
    if(road.urban || road.junction || road.accessTransition || road.crosstown ||
      !['Forest Circuit','Blackwater Forest Track'].includes(road.name)) continue;
    for(let i=road.start;i<road.start+road.count-1;i++){
      const a=i*8;
      if(points[a+6]&4)continue;
      metres+=points[a+11]-points[a+3];
      insert(beds,tile(points[a]),tile(points[a+2]),{a,half:road.width*.5});
    }
  }
  for(const j of splitJunctions.values()){
    const reach=j.radius*.42;
    for(let x=tile(j.x-reach); x<=tile(j.x+reach); x++)
      for(let z=tile(j.z-reach); z<=tile(j.z+reach); z++)insert(islands,x,z,j);
  }
  return {beds,islands,metres};
}

export function* roadWoods(world,cx,cz,trees){
  const county=world.county,index=county?.roadWoods;
  if(!index)return;
  const p=county.points, ox=cx*64, oz=cz*64;
  const roots=[];
  const coastal=greywaterBed(county,cx,cz);
  if(coastal)for(const t of coastal.trees)if(!t.coppice)roots.push(t);
  // Broken banks of tall veterans, shorter understory, and a deep third
  // layer drawn only by the resident multi-view reserve.
  for(let ix=cx-1;ix<=cx+1;ix++)for(let iz=cz-1;iz<=cz+1;iz++){
    const bed=index.beds.get(key(ix,iz));
    if(!bed)continue;
    for(const {a,half} of bed){
      const x=p[a],z=p[a+2],s=p[a+3];
      if(Math.abs(x-ox)>92||Math.abs(z-oz)>92)continue;
      const rand=Alea('county woods',world.seed,x,z);
      for(const side of [-1,1]){
        const clearing=Math.sin(x*.012+z*.007+side*1.2)+.47*Math.cos(s*.043+side);
        for(let row=0;row<5;row++){
          const d=side*(half+5.6+row*9+rand()*(row?9:5)),along=(rand()-.38)*7;
          const wx=x+p[a+5]*d+p[a+4]*along,wz=z-p[a+4]*d+p[a+5]*along;
          const keep=rand(),size=rand(),pine=rand()<.67+.17*Math.sin(z*.016),rotation=rand()*Math.PI*2;
          if(tile(wx)!==cx||tile(wz)!==cz||keep>(clearing< -1.15&&row<2?.35:.94))continue;
          const height=row===1&&size<.38?8+size*16:17+size*14+clearing*1.8;
          roots.push({wx,wz,height,rotation,pine,vergeTree:row===0,coverOnly:row>=2,id:'stand:'+a+':'+row+':'+side});
        }
      }
    }
    yield;
  }
  // The original wedge is still useful as a planting boundary. Preserve
  // driver sightlines at the taper and avoid any other crossing lane.
  if(index.islands.has(key(cx,cz))){
    const rand=Alea('county island',world.seed,cx,cz);
    const count=11, spacing=64/count;
    for(let i=0;i<count;i++){
      yield;
      for(let j=0;j<count;j++){
        const wx=ox-32+(i+rand())*spacing,wz=oz-32+(j+rand())*spacing;
        const height=6+rand()*11,rotation=rand()*Math.PI*2,pine=rand()<.56;
        if(!county.candidates(wx,wz,0,true).some(q=>q.distance===0&&county.splitJunctions.has(q.road.junction)))continue;
        roots.push({wx,wz,height,rotation,pine,id:'island:'+cx+':'+cz+':'+i+':'+j});
      }
    }
  }
  // Existing native and reserve crowns have first claim on their sites.
  const approach=approachStand(world,cx,cz);
  if(approach)roots.push(...approach);
  if(coastal)for(const t of coastal.trees)if(t.coppice)roots.push(t);
  for(const t of roots){
    yield;
    const {wx:x,wz:z,height}=t;
    if(trees.some(s=>(s.wx-x)**2+(s.wz-z)**2<13)||world.roadClearance(x,z,height)<5.4||
      world.waterAt(x,z)||world.buildingInfluence(x,z)||world.authored().treeExcludes(x,z,5))continue;
    const y=world.groundHeightAt(x,z);
    if(y<1||y>1250||Math.max(...[[-3,0],[3,0],[0,-3],[0,3]].map(([u,v])=>Math.abs(world.heightAt(x+u,z+v)-y)))>2.3)continue;
    // The broad probes can straddle a narrow ledge on an upland approach.
    // Apply the same local support check as the neighbouring natural grove.
    if(!rootedOnPass(world,x,z))continue;
    if(yield* world.buildSignTreeExcludes(x,z,height))continue;
    const tall=height>17;
    trees.push({...t,x:x-ox,z:z-oz,y:y-.18,scale:height/11,passTree:true,forest:.94,
      canopySpread:t.canopySpread??(tall?1.32:1.09),preset:t.preset??(t.pine?(tall?'Pine Large':'Pine Medium'):(tall?'Ash Large':'Oak Medium'))});
  }
}

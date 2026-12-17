import {gullyCanopy} from './meridian-cuttings.js';
import Alea from 'alea';
import {sampleJourney,nearestJourney} from './authored-journeys.js';
import {worldRoadPoint} from './destination-road-network.js';

// Beds of wind-thrown conifers follow both road contours, tapering into
// scattered saplings below the summit. The tile owns its stems in all LODs.
const tiles=new WeakMap();
function* plant(plan,seed){
  const index=new Map(),rand=Alea('Meridian canopy',String(seed));
  for(const edge of plan.journey.edges){
    if(!['main','exit'].includes(edge.id))continue;
    const primary=edge.id==='main',lo=primary?554:545,hi=primary?edge.length-496:edge.length-500;
    for(const side of [-1,1])for(let row=0;row<7;row++){
      for(let s=lo+rand()*14;s<hi;s+=7+rand()*9){
        yield;
        // Leave the outside of the western traverse and the two exposed
        // bends open. The player can see how far the road has climbed.
        const exposed=primary
          ? (side===1&&s>982&&s<1510)||(side===-1&&s>1420&&s<1890)||(side===1&&s>1800&&s<2210)
          : side===-1&&s>670&&s<1080;
        if(exposed&&row<5)continue;
        const coverOnly=row>0;
        const wind=Math.min(1,(s-lo)/100,(hi-s)/150);
        if(rand()>wind*(.86+.17*Math.sin(s*.033+row*.71)))continue;
        const q=sampleJourney(plan,edge.id,s/edge.length);
        const d=side*(row===0?10+rand()*9:15+row*10+rand()*8);
        const x=q.x+q.tz*d,z=q.z-q.tx*d;
        if(Math.hypot(x,z)<194)continue;
        if(primary&&rand()>gullyCanopy(x,z))continue;
        const road=nearestJourney(plan,x,z);
        if(road&&road.distance<(coverOnly?22:9.85))continue;
        const w=worldRoadPoint(plan,x,z);
        const key=Math.round(w.x/64)+','+Math.round(w.z/64);
        if(!index.has(key))index.set(key,[]);
        const tall=rand(),height=(13+16*tall+rand()*4)*(.74+.26*wind);
        const preset=rand()<.83?(tall>.38?'Pine Large':'Pine Medium'):rand()<.65?'Ash Large':'Oak Medium';
        index.get(key).push({id:'meridian:'+edge.id+':'+side+':'+row+':'+Math.round(s),wx:w.x,wz:w.z,
          scale:height/10,height,rotation:rand()*Math.PI*2,forest:1,preset,conifers:.83,
          canopySpread:1+rand()*.19,passTree:true,coverOnly});
      }
    }
  }
  tiles.set(plan,index);return index;
}
export function* headlandTrees(world,cx,cz){
  if(!world.county)return;
  const p=world.authored().plan('north_observatory');
  if(p?.headland!=='meridian'||Math.abs(cx*64-p.x)>820||Math.abs(cz*64-p.z)>860)return;
  const index=tiles.get(p)||(yield* plant(p,world.seed));
  for(const stem of index.get(cx+','+cz)||[]){
    yield;
    const {wx:x,wz:z}=stem;
    if(world.county.excludes(x,z,7)||world.waterAt(x,z))continue;
    const y=world.groundHeightAt(x,z);
    if(Math.max(Math.abs(world.heightAt(x+3,z)-y),Math.abs(world.heightAt(x,z+3)-y))>3.45)continue;
    yield {...stem,x:x-cx*64,z:z-cz*64,y:y-.19};
  }
}

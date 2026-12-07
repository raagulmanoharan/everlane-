import assert from 'node:assert/strict';
import {roadCells,indexRoadNetwork} from '../src/destination-road-network.js';
import {deckRailQuads} from '../src/authored-road-surfaces.js';
import {createPhysics} from '../src/physics.js';

function fixture(withOpening=false,protectedBend=true){
 const r=28,x=25,z=11;
 const points=Array.from({length:71},(_,i)=>{const t=(i-35)*.033;
  return {x:x+r*Math.cos(t),z:z+r*Math.sin(t),y:0,s:r*.033*i};
 });
 const main={id:protectedBend?'main':'control',role:'access',width:8,points,length:points.at(-1).s};
 const edges=[main];
 if(withOpening)edges.push({id:'parking',role:'view',width:7,length:20,points:[{x:x+r-1,z,y:0,s:0},{x:x+r+19,z,y:0,s:20}]});
 const world={highwayActive:()=>false,roadCenter:()=>-1000,roadHalfWidth:()=>8,roadHeight:()=>-.08,heightAt:()=>-.08,groundHeightAt:()=>-.08};
 const journey=indexRoadNetwork({edges,world,junctions:[]});
 const plan={id:'fixture',x:0,z:0,c:1,s:0,width:220,depth:220,journey};
 world.authored=()=>({near:()=>[plan]});
 return {world,plan,main,x:x+r,z};
}
const enabled=fixture(), disabled=fixture(false,false), connected=fixture(true);
const cells=roadCells(enabled.plan),mid=cells[34],openMid=roadCells(connected.plan)[34];
assert.deepEqual(mid.rails,[true,false],'outside of tight campus bend has one catching rail');
assert.deepEqual(openMid.rails,[false,false],'a legitimate turnout cuts the rail');
assert(roadCells(connected.plan)[21].rails[0],'opening does not erase the whole run');
assert.equal(deckRailQuads(mid).length,1);
assert.equal(deckRailQuads(openMid).length,0);
for(let i=19;i<51;i++){
 const a=deckRailQuads(cells[i])[0],b=deckRailQuads(cells[i+1])[0];
 assert.deepEqual(a.slice(2),b.slice(0,2),'neighbor beams have exact shared endpoints');
}

async function overshoot(f){
 const car=await createPhysics(f.world,f.x-2.5,f.z);
 try{
  const controls=new Set();
  for(let i=0;i<100;i++)car.step(1/60,controls);
  car.body.setLinvel({x:14,y:0,z:1},true);
  let maxX=-Infinity;
  for(let i=0;i<112;i++){
   car.step(1/60,controls);
   maxX=Math.max(maxX,car.body.translation().x);
  }
  assert.equal(car.recovery.count,0,'a reset cannot fake retention');
  return {maxX};
 }finally{car.dispose();}
}
const noRail=await overshoot(disabled),rail=await overshoot(enabled),turnout=await overshoot(connected);
assert(noRail.maxX>enabled.x+6,JSON.stringify(noRail));
assert(rail.maxX<enabled.x+3.7,JSON.stringify(rail));
assert(turnout.maxX>enabled.x+6,JSON.stringify(turnout));
console.log(JSON.stringify({rail,noRail,turnout,edgeX:enabled.x+4}));

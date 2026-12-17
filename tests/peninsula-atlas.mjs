import {frontage,frontageWall} from '../src/county-frontages.js';
import {countySigns} from '../src/county-wayfinding.js';
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createRoutePlanner} from '../src/county-route-planner.js';
import {scenicDriveStart} from '../src/drive-starts.js';
import {roadCurvature} from '../src/road-guardrails.js';

const county=readAtlas(),{manifest:m,points:p}=county;
const index=m.roads.map(r=>{
  const bounds=[Infinity,Infinity,-Infinity,-Infinity];
  for(let i=r.start;i<r.start+r.count;i++){
    const x=p[8*i],z=p[8*i+2];
    bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],z);
    bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],z);
  }
  return {r,bounds};
});
const route=createRoutePlanner(county,index);
const origin={...county.trunkAt(180),z:180};
const position=i=>({x:p[i*8],y:p[i*8+1],z:p[i*8+2]});
assert.equal(m.peninsula.links.length,2);
assert.equal(m.peninsula.water.length,5);
assert(m.peninsula.changed.length>800);
for(const {id} of m.peninsula.links){
  const r=county.roads.get(id),start=scenicDriveStart({county},id.slice('peninsula-'.length));
  assert.equal(start.roadId,id);
  const goal=position(r.start+Math.floor(r.count*.5));
  const inbound=route(origin,goal),outbound=route(goal,origin);
  assert(inbound&&outbound,'two-way connection to trunk');
  assert.equal(inbound.legs.at(-1).arc.section.id,id);
  assert.equal(outbound.legs[0].arc.section.id,id);
  assert(Math.abs(inbound.metres-outbound.metres)<1);
  const edge=m.graph.find(g=>g.road===id);
  assert.deepEqual(r.connections.map(c=>c.node),[edge.from,edge.to]);
  assert.equal(edge.length,r.length);
  let n=0,spans=0,open=0,overWater=false,maxGrade=0,previous=false;
  for(const cell of county.cellItemsForRoad(id,{profiled:false})){
    const i=r.start+cell.index,k=i*8;
    const a=position(i),b=position(i+1),deck=!!(p[k+6]&4);
    const grade=Math.abs(b.y-a.y)/(p[k+11]-p[k+3]);
    assert(grade<.08,'grade below 8% at '+k);
    maxGrade=Math.max(grade,maxGrade);
    // A 50 km/h advisory keeps lateral acceleration below 3 m/s² on the point.
    if(cell.index)assert(roadCurvature(position(i-1),a,b)*(50/3.6)**2<3,'excessive turn at '+k);
    if(deck){
      assert(cell.rails.every(Boolean),'guard both sides of the bridge');
      if(!previous){spans++;overWater=false;}
    }else if(previous)assert(overWater,'each bridge crosses a watercourse');
    if(!cell.rails[0]||!cell.rails[1])open++;
    for(const side of [-.48,0,.48]){
      const x=(a.x+b.x)*.5+side*p[k+5]*r.width,z=(a.z+b.z)*.5-side*p[k+4]*r.width;
      const water=county.waterLevelAt(x,z);
      if(water===null)continue;
      assert(deck&&a.y>water+4,'clearance above water at '+k);
      overWater=true;
    }
    previous=deck;n++;
  }
  assert.equal(n,r.count-1);
  assert.equal(spans,2);assert(!previous);
  assert(open>n*.15,'avoid a continuous pair of rails');
  console.log({id,routeToTrunk:outbound.metres,n,spans,open,maxGrade});
}
const signs=countySigns(county).filter(s=>s.id.startsWith('peninsula:'));
assert.equal(signs.length,20);
assert.equal(new Set(signs.map(s=>s.id)).size,20);
for(const board of signs){
  assert(board.oneSided);
  assert.equal(county.waterLevelAt(board.x,board.z),null,board.id);
  const q=county.nearest(board.x,board.z,{ground:true,radius:15});
  assert(q&&q.edge===board.road&&q.distance>q.width*.5+1.8,board.id);
  if(board.id.startsWith('peninsula:split:'))assert(['↗','↖'].includes(board.arrow));
}
console.log({signs:signs.length});

// Check the existing parcel sequence, so a future layout edit that moves
// an entire neighbourhood past the last building is caught.
const kit={townWalls:[{}, {}, {}],brick:{}};
for(const id of ['cross-2-4','regional-163/part-0-2','regional-163','belt--8-3/part-7-2','coast-feeder-68']){
  const row=m.districtLots.filter(l=>l.countyRoad===id).sort((a,b)=>a.station-b.station);
  const sides=[-1,1].map(side=>row.filter(l=>l.side===side));
  const changes=sides.map(list=>list.filter((l,i)=>i&&frontage(l)!==frontage(list[i-1])).length);
  assert(changes.every(n=>n>=3),id);
  assert(sides[0].some(l=>sides[1].some(q=>Math.abs(l.station-q.station)<45&&frontage(l)!==frontage(q))),id);
  assert(new Set(row.map(frontage)).size>=4,id);
  assert(row.every(l=>frontageWall(kit,l)===frontageWall(kit,{...l},frontage(l))),id);
  assert(row.some(l=>l.decay<frontage(l).sign)&&row.some(l=>l.decay>=frontage(l).sign),id);
  console.log({id,buildings:row.length,changesBySide:changes});
}

import {countySigns} from '../src/county-wayfinding.js';
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {World} from '../src/world.js';
import {arrivalPlans,arrivalSurface,viewingLines} from '../src/site-arrivals.js';
import {createPlaces} from '../src/narrative/places.js';
import {receivingCell} from '../src/authored-road-surfaces.js';
import {townAddresses,FIELD} from '../src/narrative/v6-route.js';
import {vergeWalls,withinShoulder} from '../src/road-corridor.js';
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,size:64,route:createCountyRoute(county)
});
const places=createPlaces({world,flags:{v6:true}});
const signs=countySigns(county).filter(q=>q.id.startsWith('picture-field:'));
assert.equal(signs.length,2);
const limit=countySigns(county).filter(q=>q.reverseTurn==='CINEMA');
assert.equal(limit.length,1);
assert(!limit[0].oneSided&&limit[0].subtitle.includes('40 KM/H'));
assert.equal(limit[0].road,arrivalPlans(world)[0].road);
for(const sign of signs){
  const q=county.nearest(sign.x,sign.z,{radius:12});
  assert(q&&q.edge===sign.road&&q.distance>q.width/2+3);
  assert(!arrivalSurface(world,sign.x,sign.z));
  const lane=arrivalPlans(world)[0],right=sign.arrow==='↗';
  const destination=right?lane.stations[0]:lane.stations.at(-1);
  assert((destination.s-q.s)*(right?1:-1)>40,'time to turn');
  assert((Math.sin(sign.heading)*q.tx+Math.cos(sign.heading)*q.tz)*(right?-1:1)>.99);
}
const fieldGuides=countySigns(county).filter(q=>q.id.startsWith('greyhaven:'));
assert.equal(fieldGuides.length,2);
for(const sign of fieldGuides){
  assert(!arrivalSurface(world,sign.x,sign.z),'board in the driving lane');
  const {right}=arrivalPlans(world)[0].stations.find(q=>q.index===(sign.arrow?616:625));
  console.log(sign.id,'road and sign head',right[1],world.groundHeightAt(sign.x,sign.z)+sign.center);
}
const origin=townAddresses(county).cinema;
const u=22.29,v=-23.14,c=Math.cos(origin.yaw),s=Math.sin(origin.yaw);
const step=origin.y+FIELD.signY+1.43+1.026-13*.211+.0395;
const rise=step-world.groundHeightAt(origin.x+c*u+s*v,origin.z-s*u+c*v);
console.log('Stair landing rise',rise);
assert(rise>.06&&rise<.21,'projection room stair has no landing');
const results=[];
for(const plan of arrivalPlans(world)){
  let samples=0,minGap=Infinity,minMain=Infinity,bad,previous,mainBad;
  const trees=new Set();
  let escapes=0,low=0,overlap=0;
  for(const p of plan.panels){
    const cell=receivingCell(world,county.roadCell(plan.road,p.a.index));
    assert.equal(cell.arrival,p);
    for(const line of viewingLines(p))for(const [x,y,z] of line){
      assert(Math.abs(y-arrivalSurface(world,x,z).surfaceY-.024)<.001);
    }
    const wall=vergeWalls(world,cell).find(w=>w.side===plan.side);
    const beam=wall?.face??cell.railPoints;
    assert(beam);
    const a=wall?0:plan.side;
    if(previous){
      if(previous.wall===!!wall)assert.deepEqual(beam[a],previous.point);
      else assert(Math.hypot(beam[a][0]-previous.point[0],beam[a][2]-previous.point[2])<.12);
    }
    previous={point:beam[a+2],wall:!!wall};
    assert(!cell.junctionArm&&!cell.pavementCuts&&!cell.accessTransition);
    for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
      const t=i/24,u=j/24;
      function at([a,b,c,d]){
        const pt=k=>(a[k]*(1-u)+b[k]*u)*(1-t)+(c[k]*(1-u)+d[k]*u)*t;
        return [pt(0),pt(1),pt(2)];
      }
      const [x,,z]=at(p.points);
      const surface=arrivalSurface(world,x,z);
      assert(surface&&surface.arrivalId===plan.id);
      const gap=surface.surfaceY-world.groundHeightAt(x,z);
      const [mx,my,mz]=at(cell.points);
      const ground=my-world.groundHeightAt(mx,mz);
      if(ground<minMain){minMain=ground;mainBad=[p.a.index,i,j];}
      if(gap<minGap){minGap=gap;bad=[p.a.index,i,j];}
      if(gap<.013)low++;
      if(world.roadClearance(x,z)>.01)escapes++;
      if(world.waterAt(x,z))overlap++;
      samples++;
    }
  }
  const bounds=plan.stations;
  for(const q of bounds.filter(p=>p.stop)){
    const [x,y,z]=q.right;
    assert(withinShoulder(world,{x:x+q.nx*.8,y:y+.5,z:z+q.nz*.8}),plan.id+' shoulder recovery');
    if(plan.id!=='greyhaven_field')continue;
    const field=townAddresses(county).cinema;
    const dx=field.x+FIELD.z*Math.sin(field.yaw)-q.x,dz=field.z+FIELD.z*Math.cos(field.yaw)-q.z;
    const heading=Math.atan2(-dx,-dz);
    for(const [yaw,visible] of [[heading,true],[heading+Math.PI,false]]){
      const where=places.update({position:q,heading:yaw,dt:.23,speed:0});
      assert(where.viewingBay);
      assert.equal(where.inField,visible,'upper court camera at '+q.index);
    }
    let clearance=Infinity;
    for(let i=1;i<120;i++){
      const t=i/120;
      const sight=(1-t)*(q.y+1.31)+t*(field.y+FIELD.y);
      clearance=Math.min(clearance,sight-world.groundHeightAt(q.x+t*dx,q.z+t*dz));
    }
    console.log('Greyhaven centre ray, terrain clearance in m',q.index,clearance);
    assert(clearance>.8,'screen hidden behind the bank at '+q.index);
  }
  for(let i=Math.min(...bounds.map(a=>Math.round(a.x/64)))-1;i<=Math.max(...bounds.map(a=>Math.round(a.x/64)))+1;i++)
    for(let j=Math.min(...bounds.map(a=>Math.round(a.z/64)))-1;j<=Math.max(...bounds.map(a=>Math.round(a.z/64)))+1;j++)
      for(const t of world.treesAt(i,j)){
        if(arrivalSurface(world,t.wx,t.wz))trees.add(t);
      }
  const row={id:plan.id,samples,minMain,mainBad,minGap,bad,trees:trees.size,low,escapes,overlap};
  results.push(row);
  console.log(JSON.stringify(row));
}
places.dispose();
assert.equal(results.length,5);
for(const r of results)assert.ok(r.minMain>.01&&r.minGap>.01&&!r.trees&&!r.escapes&&!r.overlap,r.id);

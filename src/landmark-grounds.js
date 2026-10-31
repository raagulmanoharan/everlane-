import Alea from 'alea';
import catalog from './landmark-catalog.js';

const inside=(p,b,margin=0)=>Math.abs(p.x-b.center[0])<b.halfExtents[0]+margin&&Math.abs(p.z-b.center[2])<b.halfExtents[2]+margin;

/** Plant exposed foundations, not doors, corners inside adjoining wings or vehicle paths. */
export function foundationPlantings(lot,seed){
 const r=Alea('foundation-garden',String(seed),lot.id??String(lot.index));
 const bodies=lot.landmark?catalog.models[lot.landmark.kind].solids:[{center:[0,0,0],halfExtents:[lot.width/2,1,lot.depth/2]}];
 const plants=[];
 for(const b of bodies)for(const axis of ['x','z'])for(const side of [-1,1]){
  const span=b.halfExtents[axis==='x'?2:0]*2,count=Math.ceil(span/2.1);
  for(let i=0;i<count;i++){
   const along=(i+.25+r()*.5)/count*span-span/2,away=.85+r()*.8;
   const p={x:b.center[0]+(axis==='x'?side*(b.halfExtents[0]+away):along),z:b.center[2]+(axis==='z'?side*(b.halfExtents[2]+away):along)};
   if(bodies.some(b=>inside(p,b,.65))||Math.abs(p.x)<5.2&&p.z<lot.depth/2+2||plants.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<1.2))continue;
   plants.push({...p,size:1.5+r()*1.7,kind:r()<.72?'shrub':'fern',zone:'foundation'});
  }
 }
 return plants;
}

/** One seeded, shared plan for landscaping, road surfaces, fixtures and collision. */
export function planLandmarkGrounds(lot,seed){
 const r=Alea('landmark-grounds-v2',String(seed),lot.id),l=lot.landmark;
 const min=lot.near-lot.offset,max=lot.far-lot.offset,half=lot.lotHalfWidth-1,front=-lot.depth/2;
 // The final mass in each authored composition is its entrance/vestibule.
 const entry=catalog.models[l.kind].solids.at(-1);l.entrance={x:entry.center[0],z:entry.center[2]-entry.halfExtents[2]};
 const plants=foundationPlantings(lot,seed),trees=[],patches=[],debris=[],surfaces=[],walls=[],lamps=[];
 const solid=(x,y,z,w,h,d)=>lot.colliders.push({center:[x,y,z],halfExtents:[w/2,h/2,d/2]});
 const surface=(role,x,z,w,d)=>surfaces.push({role,x,z,w,d});
 const campus=l.layout==='campus';
 const gateZ=min+8,courtZ=front-10,driveEnd=courtZ+5,parkingSide=r()<.5?-1:1;
 if(campus){
  surface('drive',0,(min+driveEnd)/2,7.2,driveEnd-min);
  surface('court',0,courtZ,24,14);
  surface('parking',parkingSide*22,courtZ-5,20,20);
  surface('connector',parkingSide*12,courtZ,10,8);
  // Open gate leaves run along the driveway, with a generous clear passage.
  for(const side of [-1,1]){
   solid(side*5,1.9,gateZ,1.1,4,1.1);
   solid(side*5,1.2,gateZ+2.2,.16,2.4,4.2);
   walls.push({x:side*(half+5.6)/2,z:gateZ,w:half-5.6,d:.4,h:.65});
   walls.push({x:side*half,z:(gateZ+max)/2,w:.4,d:max-gateZ,h:.65});
  }
  walls.push({x:0,z:max,w:half*2,d:.4,h:.65});
  for(const w of walls)solid(w.x,1.12,w.z,w.w,2.4,w.d);
  // The arch is genuinely overhead and shares its clearance with physics.
  solid(0,5.4,gateZ,10,.22,.22);
  for(let z=gateZ+13;z<front-24;z+=13.5+r()*3)for(const side of [-1,1]){
   trees.push({x:side*(10+r()*1.8),z:z+(r()-.5)*3,scale:.9+r()*.24,rotation:r()*Math.PI*2,conifers:.05,forest:.35});
  }
  for(const side of [-1,1])for(let i=0;i<3;i++)trees.push({x:side*(half-6-r()*3),z:front-15+i*13,scale:.85+r()*.32,rotation:r()*6.28,conifers:.10,forest:.38});
  for(const z of [gateZ+8,courtZ])lamps.push({x:-4.7,z,height:5.3});
  l.campus={gateZ,half,max,driveWidth:7.2,archClearance:5.29,parkingSide,courtZ};
 }else{
  surface('forecourt',0,(min+max)/2,(half-2)*2,max-min);
  for(const x of [-half+3,half-3])lamps.push({x,z:min+10,height:6.2});
  if(l.kind==='church')for(const side of [-1,1]){
   const wall={x:side*(half/2+2.5),z:min+6,w:half-5,d:.55,h:.9};walls.push(wall);solid(wall.x,.45,wall.z,wall.w,.9,wall.d);
  }
 }
 for(const lamp of lamps)solid(lamp.x,lamp.height/2,lamp.z,.14,lamp.height,.14);
 const paved=(p,pad=0)=>surfaces.some(s=>Math.abs(p.x-s.x)<s.w/2+pad&&Math.abs(p.z-s.z)<s.d/2+pad);
 // Uneven perimeter gardens rather than a repeated hedge or a carpet of trees.
 for(let i=0;i<(campus?160:65);i++){
  const p=i%3?{x:(i%2?-1:1)*(half-2-r()*3),z:(campus?gateZ:min)+3+r()*(max-(campus?gateZ:min)-6)}:{x:(r()-.5)*(half*2-6),z:front+lot.depth+4+r()*6};
  if(Math.abs(p.x)<5.2&&p.z<lot.depth/2+2||catalog.models[l.kind].solids.some(b=>inside(p,b,2)))continue;
  plants.push({...p,size:1.1+r()*1.8,kind:i%5===0?'fern':i%3===0?'grass':'shrub',zone:'boundary'});
 }
 if(campus)for(let i=0;i<140;i++){
  const p={x:(r()-.5)*(half*2-9),z:gateZ+5+r()*(front-gateZ-11)};
  if(paved(p,1.4)||Math.abs(p.x)<5.2)continue;
  plants.push({...p,size:.7+r()*1.0,kind:i%7===0?'shrub':'grass',zone:'lawn'});
 }
 for(const t of trees)for(let i=0;i<3;i++){
  const a=r()*6.28;plants.push({x:t.x+Math.cos(a)*1.4,z:t.z+Math.sin(a)*1.4,size:1+r(),kind:i===0?'shrub':'fern',zone:'tree-base'});
 }
 // Soil beds under planting and runoff/muck on paving. No debris on the arrival axis.
 for(let i=0;i<plants.length;i+=3){const p=plants[i];patches.push({x:p.x,z:p.z,w:1.1+r(),d:.7+r(),angle:r()*6.28,tone:'soil',seed:r()});}
 for(let i=0;i<18;i++){
  const p=campus?{x:parkingSide*(14+r()*16),z:courtZ-14+r()*17}:{x:(i%2?-1:1)*(half-5-r()*3),z:min+8+r()*(max-min-16)};
  patches.push({...p,w:.8+r()*2,d:.5+r()*1.5,angle:r()*6.28,tone:'mud',seed:r()});
 }
 const serviceX=(campus?-parkingSide:1)*(half-6),serviceZ=max-6;
 for(let i=0;i<12;i++)debris.push({kind:i<8?'rubble':'board',x:serviceX+(r()-.5)*5,z:serviceZ+(r()-.5)*4,scale:.18+r()*.3,angle:r()*6.28});
 // A modest collapsed service fence remains away from the parking/entrance.
 if(campus)debris.push({kind:'fallen-fence',x:serviceX-2,z:serviceZ-3,scale:1,angle:.25+r()*.45});
 l.plantings=plants;l.trees=trees;l.grounds={surfaces,walls,lamps,patches,debris};
}

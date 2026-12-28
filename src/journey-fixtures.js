import {inlandApproach} from './inland-approaches.js';
import {siteReceivingRoad} from './site-receiving-road.js';
import {sampleJourney,nearestJourney} from './authored-journeys.js';
import {sitePoint} from './authored-sites.js';
// Fixture layouts are cached once with the route, never reconstructed by physics.
// Sizes are human scale; facades have openings, lintels, recesses and service backs.
export function journeyFixtures(p){
 if(p.journey.fixtures)return p.journey.fixtures;
 const boxes=[],trees=[],lights=[],wires=[],main=p.journey.edges[0];
 const box=(x,z,y,w,h,d,material='concrete',solid=true,angle=0)=>boxes.push({x,z,y,w,h,d,material,solid,angle});
 const at=(s,offset=0)=>{const q=sampleJourney(p,'main',s/main.length);return {...q,x:q.x+q.tz*offset,z:q.z-q.tx*offset,angle:Math.atan2(q.tx,q.tz)};};
 const laneBox=(q,offset,y,w,h,d,material='concrete',solid=true)=>box(q.x+q.tz*offset,q.z-q.tx*offset,y,w,h,d,material,solid,q.angle);
 const pole=(q,height=7)=>{box(q.x,q.z,height/2,.20,height,.20,'wood',true);box(q.x,q.z,height-.6,3.6,.16,.18,'metal',false,q.angle);};
 const lamp=q=>{pole(q,5);box(q.x,q.z,4.9,.7,.12,.4,'lamp',false);lights.push({x:q.x,z:q.z,y:4.8});};
 function facade(q,width=12,height=10,depth=10,foundation=0){
  const transform=(x,z)=>({x:q.x+Math.cos(q.angle)*x+Math.sin(q.angle)*z,z:q.z-Math.sin(q.angle)*x+Math.cos(q.angle)*z});
  const b=(x,z,y,w,h,d,mat,solid=false)=>{const v=transform(x,z);box(v.x,v.z,y,w,h,d,mat,solid,q.angle);};
  b(0,0,(height-foundation)/2,width,height+foundation,depth,'brick',true);b(0,0,height+.25,width+.6,.5,depth+.6,'metal');
  for(let x=-width/2+2;x<width/2-1;x+=3.2)for(let y=2.5;y<height;y+=3.2){b(x,-depth/2-.12,y,1.8,2,.18,'metal');b(x,-depth/2-.23,y,1.4,1.65,.08,'glass');b(x,-depth/2-.28,y-1.1,2,.18,.48,'concrete');}
  b(0,-depth/2-.20,1.45,1.7,2.9,.20,'wood');b(0,-depth/2-.8,3.1,3,.18,1.7,'metal');b(width/2+.25,0,height*.48,.13,height*.95,.13,'metal');
  b(0,-depth/2-2,.10,width+3,.20,4,'concrete');
 }
 // Highway/approach guardrails have one owner in road-guardrails.js. The old
 // harbour and cliff decorative rails produced a second parallel barrier.
 // At Stillwater the extra 12 m beams also crossed the receiving lane,
 // lookout and court.
 if(p.headland==='meridian'){
  let previous;
  for(let s=555;s<main.length-585;s+=49){
   const q=at(s,-8.3);pole(q);
   if(previous)wires.push({a:previous,b:q});
   previous=q;
  }
 }else if(p.id==='north_observatory')for(let s=60;s<main.length-80;s+=88){const q=at(s,5.5);laneBox(q,0,.46,.35,.92,.35);laneBox(q,0,.81,.38,.08,.38,'metal',false);}
 if(p.id==='relay_garden'){
  // First run after the split. At 45 m the pole was still in the other
  // carriageway. Start at the next pole with its crossarm and conductors.
  let previous;for(let s=110;s<main.length-60;s+=65){const q=at(s,8);pole(q);if(previous)wires.push({a:previous,b:q});previous=q;}
 }
 if(p.id==='winter_conservatory')for(let s=35;s<main.length*.69;s+=6){const q=at(s,6.8);laneBox(q,0,1.65,.65,3.3,5.9,'brick');if(Math.floor(s/6)%4===0)laneBox(q,0,1.8,1,3.6,1);}
 if(p.id==='blue_hour_lido'){
  for(let s=45;s<main.length-55;s+=6){const q=at(s,6.5);laneBox(q,0,1.6,.6,3.2,5.9);laneBox(q,-.32,.8,.05,.45,5.9,'blue',false);}
  const q=at(main.length*.48,16);q.angle+=Math.PI/2;facade(q,18,7,11);lamp(at(main.length*.60,-6));
 }
 if(p.id==='departure_court'){
  // The approach and the four-lane road diverge slowly. Start the wire
  // run where the verge can take a pole, then set the west apartment in
  // the wider gap after the next pole. Seat its downhill front in the
  // grade. The same brick box owns collision.
  for(const [n,s]of [80,130,145,190,225,262,300,335].entries()){
   const q=at(Math.min(s,main.length*.62),n===1?20:n%2?18:-18);
   q.angle+=n%2?Math.PI/2:-Math.PI/2;
   facade(q,12+(n%3)*2,8+(n%3)*3.2,12,n===1?1.15:0);
   if(n%2===0)lamp(at(s,n%4===0?-7.5:7.5));
  }
  let previous;for(let s=95;s<main.length*.68;s=s===95?120:s+55){const q=at(s,8);pole(q);if(previous)wires.push({a:previous,b:q});previous=q;}
 }
 if(p.id==='orchard_screen')for(let s=55;s<main.length*.32;s+=24)for(const side of [-1,1])for(const row of [0,1]){const q=at(s,side*(12+row*14));trees.push({x:q.x,z:q.z,scale:.55+(s%5)*.07,conifers:false});}
 if(p.id==='winter_conservatory')for(let s=main.length*.58;s<main.length*.84;s+=16){const q=at(s,-13);trees.push({x:q.x,z:q.z,scale:.6,conifers:false});laneBox(q,0,.2,3,.4,7,'wood');}
 for(const stop of p.journey.stops){
  if(stop.name==='Arrival viewpoint'||p.id==='sad_hill')continue;
  box(stop.x,stop.z,.025,18,.04,13,'gravel',false);
  // Place the assembly as one piece. Filtering just its solid feet can
  // leave the bench or the instrument vanes suspended over a parking spur.
  const room=(z,r)=>{
   const lane=nearestJourney(p,stop.x+6,stop.z+z);
   return !lane||lane.distance>lane.width/2+1+r;
  };
  if(room(3,1.1)){
   box(stop.x+6,stop.z+3,.47,2.1,.14,.6,'wood',false);
   for(const dx of [5.25,6.75])box(stop.x+dx,stop.z+3,.23,.12,.46,.5,'metal');
  }
  if(!room(-3,1.81))continue;
  if(p.id==='relay_garden'||p.id==='reservoir_steps'){box(stop.x+6,stop.z-3,1.4,3,2.8,2,'metal');for(let k=0;k<7;k++)box(stop.x+6,stop.z-4.05,1+k*.18,2,.06,.08,'dark',false);}
  if(p.id==='north_observatory'){
   box(stop.x+6,stop.z-3,1.7,.13,3.4,.13,'metal');
   box(stop.x+6,stop.z-3,3.2,2.4,.07,.10,'metal',false);
   box(stop.x+7.1,stop.z-3,3.35,.16,.35,.65,'metal',false);
   for(let k=0;k<6;k++)box(stop.x+6,stop.z-3,1.6+k*.11,.65,.055,.65,'concrete',false);
  }
 }
 const clearBoxes=boxes.filter(b=>{if(!b.solid)return true;const q=nearestJourney(p,b.x,b.z);if(!q)return true;const nx=q.tz,nz=-q.tx,c=Math.cos(b.angle),s=Math.sin(b.angle),reach=(Math.abs(nx*c-nz*s)*b.w+Math.abs(nx*s+nz*c)*b.d)/2;return q.distance>q.width/2+reach+1.0;});
 const buildings=clearBoxes.filter(b=>b.solid&&b.w>8&&b.d>8).map(b=>({...b,c:Math.cos(b.angle),s:Math.sin(b.angle)}));
 // Append after the physical layout, preserving every collider ID and the
 // old orchard's tree indices. The approach uses no new collision bodies.
 const foreground=inlandApproach(p,clearBoxes);
 if(foreground){clearBoxes.push(...foreground.boxes);trees.push(...foreground.trees);}
 const result={boxes:clearBoxes,buildings,trees,lights,wires};Object.defineProperty(p.journey,'fixtures',{value:result});return result;
}
export function journeyFixtureColliders(world,p){
 world=siteReceivingRoad(world,p);
 if(p.journey.fixtureColliders)return p.journey.fixtureColliders;
 const output=[];
 for(const [i,b]of journeyFixtures(p).boxes.entries())if(b.solid){const q=sitePoint(p,b.x,b.z);output.push({id:p.id+':journey:'+i,x:q.x,z:q.z,y:world.groundHeightAt(q.x,q.z)+b.y,halfExtents:[b.w/2,b.h/2,b.d/2],rotationY:p.angle+b.angle});}
 const u=p.journey.underpass;
 if(u){
  // Abutments lie outside the under-road lane. The roof leaves clear headroom below the sloped highway.
  for(const side of [-1,1])output.push({id:p.id+':abutment:'+side,x:u.x,z:u.z+side*6.8,y:(u.y-1+u.floor)/2,halfExtents:[u.halfSpan,(u.y-1-u.floor)/2,.9]});
  // Keep the structural slab below the lowest point of the sloped highway.
  // A slab whose top uses only the centre height becomes a bumper-height step.
  const top=Math.min(...Array.from({length:17},(_,i)=>world.roadHeight(u.z-u.halfLength-6+i*(u.halfLength+6)/8)))-.20;
  output.push({id:p.id+':roof',x:u.x,z:u.z,y:top-.55,halfExtents:[u.halfSpan,.55,u.halfLength+6]});
 }Object.defineProperty(p.journey,'fixtureColliders',{value:output});return output;
}

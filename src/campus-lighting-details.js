import * as THREE from 'three';
import {nearestJourney} from './authored-journeys.js';
import {buildCampusRedFill} from './campus-red-fill.js';

// Warm practical rhythm follows the inspected lighting/wear concept generated
// before this pass: exec-88d6ab24-cb7c-475a-9a42-90fa76e0cd10.png. Fixtures are
// batched geometry plus descriptions; the existing fixed light pools light them.
// Red research pockets follow the user's later direction: cool shadows come
// from the natural night sky, never an artificial blue/cyan work light.
const STREET_POLES={
 keeper_pier:[[-30,-72],[-72,-85],[-48,-122],[-12,-122],[24,-122],[60,-122],[72,-86],[72,-54]],
 north_observatory:[[-20,-79],[-48,-79],[-78,-79],[-99,-68],[-101,79],[-72,123],[-36,123],[0,123],[36,123],[70,123],[105,75],[105,40],[105,5],[105,-32],[105,-65],[20,-83],[44,-83]],
 last_mile_overlook:[[-6.8,-39],[6.8,-39],[-6.8,-9],[6.8,-9],[-6.8,21],[6.8,21],[-6.8,51],[6.8,51],[89,48],[89,15],[89,-18],[89,-51]],
 reservoir_steps:[[-42,-59],[-78,-59],[-97,-83],[-60,-107],[-24,-107],[12,-107],[48,-107],[67,-84],[67,-5],[98,-13],[112,-38],[112,-74],[112,-101]],
 orchard_screen:[[-111,-60],[-111,-24],[-111,12],[-111,48],[-72,79],[-36,79],[0,79],[36,79],[72,79],[111,48],[111,12],[111,-24],[111,-60]],
 departure_court:[[-7,-55],[-7,-24],[105,-62],[105,-30],[105,2]],
 relay_garden:[[-42,-89],[-78,-89],[-101,-66],[-101,80],[-72,115],[-36,115],[0,115],[36,115],[72,115],[117,72],[117,36],[117,0],[117,-36],[117,-62]],
 blue_hour_lido:[[-111,-40],[-111,-4],[-111,32],[-111,68],[-111,94],[-72,117],[-36,117],[0,117],[36,117],[72,117],[112,68],[112,32],[112,-4],[112,-40]],
 echo_underpass:[[-7,-64],[7,-64],[-7,-36],[7,-36],[-7,52],[7,52],[-7,78],[7,78]],
 winter_conservatory:[[-109,-55],[-109,-20],[-109,15],[-109,50],[-72,117],[-36,117],[0,117],[36,117],[72,117],[113,71],[113,-38],[113,-68]],
};

function layoutRoad(spec,x,z){
 let best=null;
 const points=spec.campus?.through||[];
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],length2=dx*dx+dz*dz;
  const u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/Math.max(length2,.001))),qx=a[0]+dx*u,qz=a[1]+dz*u,distance=Math.hypot(x-qx,z-qz);
  if(!best||distance<best.distance)best={x:qx,z:qz,distance,width:8};
 }
 return best;
}

export function buildCampusLighting(spec,t){
 const {root,plan,world,colliders,box,cylinder,beam,add,solid,light,concrete,metal,dark,amber,warning}=t;
 const fixtures=[];root.userData.campusLightFixtures=fixtures;
 const warm={name:'warm',material:amber,color:0xffc28b,gain:1},red={name:'red',material:warning,color:0xff1e16,gain:1.25},quiet={name:'warm',material:amber,color:0xffdec2,gain:.38};
 const nearest=(x,z)=>plan.journey?nearestJourney(plan,x,z):layoutRoad(spec,x,z);
 function register(kind,position,target,power,range=32,angle=1.05,tone=warm){
  const id=`${spec.id}:${kind}:${fixtures.length}`;
  const fixture={id,kind,zone:tone.name,position,target,power:power*tone.gain,range,angle,color:tone.color};
  fixtures.push(fixture);root.userData.practicalLights.push({...fixture,kind:'campus'});
  // The legacy street descriptor shares the practical position, so production
  // registration deduplicates it instead of spending a second physical light.
  light(...position,{kind:'street'});return fixture;
 }
 function redSpill(fixture,power){
  if(fixture.zone!=='red')return;
  // Caged fixtures and hooded washers cast a small nearby spill as well as
  // their directed lobe. Descriptions reuse the existing four point slots;
  // no point light, shadow map or extra render pass is allocated per fitting.
  fixture.spillPower=power;
  light(...fixture.position,{kind:'campus-spill',power,color:fixture.color});
 }
 function emptyPolePosition(x,z){
  const road=nearest(x,z);if(road&&road.distance<road.width/2+1.15)return false;
  return !colliders.some(b=>{
   if(b.center[1]-b.halfExtents[1]>6.5||b.center[1]+b.halfExtents[1]<.25)return false;
   const c=Math.cos(b.rotationY||0),s=Math.sin(b.rotationY||0),dx=x-b.center[0],dz=z-b.center[2];
   return Math.abs(c*dx-s*dz)<b.halfExtents[0]+.55&&Math.abs(s*dx+c*dz)<b.halfExtents[2]+.55;
  });
 }
 function pole(x,z,tone=warm){
  if(!emptyPolePosition(x,z))return;
  const road=nearest(x,z),dx=(road?.x??x)-x,dz=(road?.z??z+4)-z,length=Math.hypot(dx,dz)||1,nx=dx/length,nz=dz/length,H=6.3;
  // The road shoulders are graded, but lawn-side fittings can sit beyond that
  // feather. Sample their actual ground instead of assuming the campus datum.
  const c=plan.c??Math.cos(plan.angle||0),s=plan.s??Math.sin(plan.angle||0),wx=(plan.x||0)+x*c+z*s,wz=(plan.z||0)-x*s+z*c;
  const ground=plan.journey?world.groundHeightAt(wx,wz)-(plan.y||0):0;
  box(x,ground+.22,z,.92,.44,.92,concrete);cylinder(x,ground+3.25,z,.075,.105,6.1,metal,8);
  beam([x,ground+H-.28,z],[x+nx*.95,ground+H-.28,z+nz*.95],.065,metal,6);
  const hx=x+nx*.95,hz=z+nz*.95;
  cylinder(hx,ground+H-.36,hz,.22,.44,.23,metal,10);cylinder(hx,ground+H-.49,hz,.32,.32,.035,tone.material,10);
  box(x,ground+.78,z,.23,.36,.23,dark);
  solid(x,ground+3.2,z,.30,6.4,.30);
  const f=register('street-pole',[hx,ground+H-.53,hz],[road?.x??x,Number.isFinite(road?.y)?road.y-(plan.y||0)+.06:ground+.06,road?.z??z+3],500,34,1.02,tone);f.poleBase=[x,ground,z];f.poleColliderIndex=colliders.length-1;
 }
 // Caged bulkheads use a real housing and broad warm aperture, rather than
 // miniature glowing dots. Their wall and equipment positions stay off-road.
 function bulkhead(x,y,z,nx,nz,power=900,tone=warm){
  const alongX=Math.abs(nx)>.5,w=.66,h=.46,depth=.23;
  // These two buildings are closed. Roadway and entry lights still serve
  // the maintenance loop, but the old changing rooms and projector stay off.
  const closed=spec.id==='blue_hour_lido'||spec.id==='orchard_screen';
  box(x,y,z,alongX?depth:w,h,alongX?w:depth,metal);
  const px=x+nx*.15,pz=z+nz*.15;
  box(px,y,pz,alongX?.09:w*.77,h*.62,alongX?w*.77:.09,closed?dark:tone.material);
  for(const dy of [-h*.34,h*.34])box(px+nx*.06,y+dy,pz+nz*.06,alongX?.07:w,.045,alongX?w:.07,metal);
  for(const u of [-.19,.19])box(px+nz*u+nx*.07,y,pz-nx*u+nz*.07,alongX?.07:.035,h,alongX?.035:.07,metal);
  if(!closed)redSpill(register('wall-bulkhead',[px+nx*.12,y-.08,pz+nz*.12],[x+nx*3,.06,z+nz*3],power,24,1.08,tone),60);
 }
 function pendant(x,y,z,ceilingY,tone,{kind='hall-pendant',power=null,groundY=0,targetX=x,targetZ=z,angle=1.05}={}){
  beam([x,y+.28,z],[x,ceilingY,z],.035,metal,5);
  cylinder(x,y+.08,z,.19,.55,.42,metal,12);cylinder(x,y-.15,z,.43,.43,.04,tone.material,12);
  const level=power??3000*Math.pow((y-groundY-.2)/25,2);
  register(kind,[x,y-.21,z],[targetX,groundY+.06,targetZ],level,Math.max(32,(y-groundY)*2.0),angle,tone);
 }
 const entry=root.userData.campusAccess?.entry;
 if(entry){
  const at=(u,v)=>({x:entry.x+entry.tz*u+entry.tx*v,z:entry.z-entry.tx*u+entry.tz*v});
  const angle=Math.atan2(entry.tx,entry.tz);
  function gateBox(u,y,v,w,h,d,material){
   const p=at(u,v),g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(p.x,y,p.z);add(g,material);
  }
  for(const side of [-1,1]){
   const u=side*(entry.halfSpan??6.5),y=entry.roadY+4.6;
   // Rotated cages sit on the approach face of the real front canopy columns.
   // Their illuminated source is outside the post, not behind an opaque wall.
   gateBox(u,y,-7.76,.42,.58,.22,metal);gateBox(u,y,-7.89,.28,.38,.06,warning);
   for(const dy of [-.23,.23])gateBox(u,y+dy,-7.94,.40,.035,.04,metal);
   for(const du of [-.12,.12])gateBox(u+du,y,-7.94,.025,.50,.04,metal);
   const p=at(u,-8.02),target=at(side*3,-11);
   redSpill(register('checkpoint-bulkhead',[p.x,y-.08,p.z],[target.x,entry.roadY+.06,target.z],500,22,.82,red),60);
   const task=at(side*2.8,2);
   pendant(task.x,entry.roofBottom-.6,task.z,entry.roofBottom-.04,quiet,{kind:'checkpoint-task',power:900,groundY:entry.roadY});
  }
 }
 for(const [x,z]of STREET_POLES[spec.id]||[]){
  // Small deliberately colored sector pockets interrupt the amber road rhythm;
  // most wayfinding lamps stay warm. No random per-fixture rainbow/flicker.
  const sanctuary=spec.id==='last_mile_overlook'&&z===21;
  const researchEntry=(spec.id==='north_observatory'&&x===-99&&z===-68)||(spec.id==='relay_garden'&&x===-101&&z===-66);
  pole(x,z,sanctuary?(x<0?red:quiet):researchEntry?red:warm);
 }
 const hall=spec.campus?.hall;
 if(hall){
  const {x,z,width:w,depth:d,height:H,portalWidth:pw}=hall,F=z-d/2,B=z+d/2;
  for(let zz=F+6;zz<B;zz+=24)for(const s of [-1,1]){
   // Low wall fittings show the machinery and stained columns; the pendant
   // row illuminates the road without putting supports in its swept corridor.
   bulkhead(x+s*(w/2-1.69),5.8,zz,-s,0,1600,s<0?red:quiet);
  }
  // Keep the light on the apparatus banks. A wide downward cone at this
  // height floods the entire lane and cockpit, washing out the aged surfaces.
  for(let zz=F+10;zz<B-7;zz+=18)for(const s of [-1,1])pendant(x+s*7.5,H-3.1,zz,H-.6,s<0?red:quiet,{targetX:x+s*Math.max(11,w/2-9),angle:.58});
  for(const [zz,normal]of [[F-.69,-1],[B+.69,1]])for(const s of [-1,1])bulkhead(x+s*(pw/2+1.55),4.5,zz,0,normal,1550,normal<0?red:quiet);
 }
 switch(spec.id){
 case 'north_observatory':
  for(const x of [-10,10])bulkhead(x,4.7,-24.08,0,-1,1800,quiet);
  for(const x of [-40,40])bulkhead(x,4.5,19.43,0,-1,1000,x<0?red:quiet);
  for(const x of [-65,-44])bulkhead(x,4.2,18.6,0,-1,1100,red);
  break;
 case 'last_mile_overlook':
  // Grounded, hooded wall washers graze the monumental bases. They become
  // actual selected spotlights near the car, using the unchanged four slots.
  for(const [x,z,w]of [[-35,22,28],[36,35,22]])for(const s of [-1,1]){
   const px=x+s*(w/2+2),pz=z-5.1;
   const tone=x<0?red:quiet;
   box(px,.31,pz,.62,.62,.78,metal);box(px,.64,pz-.04,.42,.035,.44,tone.material);
   redSpill(register('pylon-washer',[px,.7,pz],[px,13,z-3.99],2600,30,.53,tone),150);
  }
  for(const x of [-69,69])for(const z of [-14,22,58])bulkhead(x,3.8,z-1.6,0,-1,1300,x<0?red:quiet);
  break;
 case 'keeper_pier':for(const x of [-5,4])bulkhead(x,3.6,61.43,0,-1,900,x<0?red:warm);break;
 case 'reservoir_steps':for(const x of [-59,-31,-4])bulkhead(x,5.2,-19.57,0,-1,1500,x<-10?red:quiet);break;
 case 'orchard_screen':for(const x of [-73,-61])bulkhead(x,4.2,-50.08,0,-1,1000,x<-70?red:quiet);break;
 case 'departure_court':for(const x of [-70,-30,30,70])for(const z of [-30.63,29.63])bulkhead(x,4.5,z,0,z<0?-1:1,1400,x<0?red:quiet);break;
 case 'relay_garden':for(const x of [14,29,44])bulkhead(x,4.5,8.92,0,-1,1300,x<40?red:quiet);break;
 case 'blue_hour_lido':for(const x of [-62,-37.2,-12.4,12.4,37.2,62])bulkhead(x,5,57.92,0,-1,1100,x<-25?red:quiet);break;
 case 'echo_underpass':for(const x of [-65,-44,-22,22,44,65])bulkhead(x,4.6,10.23,0,-1,1500,x<0?red:quiet);break;
 case 'winter_conservatory':for(const x of [-66.5,-41.5,41.5,66.5])bulkhead(x,3.4,11.24,0,-1,1100,x<0?red:quiet);break;
 }
 buildCampusRedFill(spec,t);
}

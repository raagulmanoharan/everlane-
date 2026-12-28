import * as THREE from 'three';
import {AFTER_HOURS} from './after-hours-bounds.js';
import {buildOldGrowthGrove} from './old-growth-grove.js';
import {buildSadHill} from './sad-hill.js';
import {buildKeeperPierDetails,keeperLanternGeometry,KEEPER_LANTERN} from './keeper-pier-details.js';
import catalog from './landmark-catalog.js';
import {buildCampusDetailsSteps} from './authored-campus-details.js';
import {drainedBaths,pictureField,disconnectedSupply} from './patrol-landmarks.js';
import {markReturnBays} from './return-crossing-access.js';

// Original monumental compositions, authored after viewing the 2026-10-31
// reference exec-cf497609-c2cf-4c1d-8f68-9aa84d6b9d8b.png. Dimensions are metres;
// a larger institution never scales its doors, rails or benches into giant props.
export function* buildAuthoredSceneSteps(spec,t){
 const {world,root,light,box,cylinder,beam,panel,solid,add,rail,lamp,bollard,windowRow,door,bench,footprint,parkLines,stairs,rubble,hatch,returnSign,concrete,pale,metal,silver,dark,red,blue,pavement,gravel,glass,conservatoryGlass,water,amber,cyan,warning,ink,copper}=t;
 for(const bounds of AFTER_HOURS[spec.id]||[])solid(...bounds);
 // Warm reflected light under fixtures uses the same limited night pool
 // as the station roof. The emissive trim alone cannot light the wet road.
 const fixtures={
  orchard_screen:[[0,5.32,-47,0,-49,1200],[-67,3.32,-53,-67,-54,540]],
  blue_hour_lido:[[15,2.89,-5,15,-7,210],[29,2.91,-33,29,-35,350]],
  departure_court:[[0,3.27,28.35,0,26,380]],
  echo_underpass:[[53,3.38,-50,51,-50,460]]
 };
 for(const [x,y,z,u,v,power] of fixtures[spec.id]||[]){
  root.userData.practicalLights.push({kind:'canopy',position:[x,y,z],target:[u,.06,v],
    power,range:18,angle:1.05,color:0xffcc96});
 }
 const deferGeometry=t.deferGeometry||((factory,m)=>add(factory(),m));
 if(spec.id==='hollow_grove'){buildOldGrowthGrove(t);return;}
 if(spec.id==='sad_hill'){buildSadHill(t);return;}
 const TAU=Math.PI*2,plants=[];root.userData.authoredPlants=plants;
 const jitter=n=>{const a=Math.sin(n*127.1+17.3)*43758.5453;return a-Math.floor(a);};
 const {forecourt:court}=spec;
 // Arrival belongs to the road network. Keep the photographic stopping bay off
 // the through-lane instead of repeating a large rectangular parking carpet.
 const photo=spec.campus?.photo||{x:court.x+court.width*.25,z:court.z};
 if(spec.id==='echo_underpass')markReturnBays(t);
 else{
  footprint(22,13,photo.x,photo.z,pavement);
  // Place furniture on the unused edge of the bay. The survey drives
  // cut diagonally across the concrete at the lido and relay station.
  const offset={
   north_observatory:[-9,5,-6,4.8],
   blue_hour_lido:[-9,5,-6,4.8],
   relay_garden:[9,-5,6,-4.8]
  }[spec.id]||[9,5,6,4.8];
  lamp(photo.x+offset[0],photo.z+offset[1],4.7);
  bench(photo.x+offset[2],photo.z+offset[3]);
  parkLines(photo.x-5,photo.z+1,3);
 }
 function ring(x,y,z,r,m=metal,tube=.09,segments=40){deferGeometry(()=>{const g=new THREE.TorusGeometry(r,tube,5,segments);g.rotateX(Math.PI/2);g.translate(x,y,z);return g;},m);}
 function gridRoof(x,y,z,w,d,m=metal){box(x,y,z,w,.35,d,m);for(let u=-w/2+3;u<w/2;u+=5)box(x+u,y-.40,z,.16,.55,d-.6,metal);for(let v=-d/2+2;v<d/2;v+=4)box(x,y+.21,z+v,w-.4,.08,.10,silver);}
 function gable(x,y,z,w,d,h){const v=[[-w/2,0,-d/2],[0,h,-d/2],[w/2,0,-d/2],[-w/2,0,d/2],[0,h,d/2],[w/2,0,d/2]],faces=[[0,3,1],[1,3,4],[1,4,2],[2,4,5],[0,1,2],[3,5,4]];for(const [j,face]of faces.entries()){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(face.flatMap(i=>[v[i][0]+x,v[i][1]+y,v[i][2]+z]),3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1],2));g.computeVertexNormals();add(g,j<4?metal:pale);}}
 function bed(x,z,w,d,count=12){
  footprint(w,d,x,z,gravel);for(const sx of [-1,1])box(x+sx*w/2,.12,z,.18,.24,d,concrete);
  for(let i=0;i<count;i++){const px=x+(jitter(i+x)-.5)*(w-.8),pz=z+(jitter(i+z+31)-.5)*(d-.8);plants.push({x:px,z:pz,kind:i%6===0?'shrub':i%3?'grass':'fern',size:i%6===0?1.6:.9});}
 }
 function pipes(x,z,height=8){for(let i=0;i<3;i++){beam([x+i*.42,.1,z],[x+i*.42,height,z],.10,metal,8);for(const y of [1.5,height*.5,height-.5])box(x+.4,y,z,.95,.12,.25,silver);}box(x+.4,.35,z,.95,.65,.65,blue);}
 function wallPanels(x,z,w,h,rows=3){
  for(let row=0;row<rows;row++)for(let i=0;i<Math.floor(w/3.7);i++){
   const px=x-w/2+2+i*3.7,py=2.1+row*3.4;
   box(px,py,z,1.65,2.25,.18,metal);panel(px,py,z-.11,1.42,2.01,spec.id!=='north_observatory'&&(i+row*3)%11===1?amber:glass);
   box(px,py-1.2,z-.15,1.9,.18,.48,concrete);
  }
  for(let y=3.8;y<h;y+=3.4)box(x,y,z+.1,w,.22,.55,pale);
 }
 function arch(x,z,w,h,thick=1.2,m=concrete){
  deferGeometry(()=>{
  const r=w/2,b=.8,spring=h-r,shape=new THREE.Shape();shape.moveTo(-r-b,0);shape.lineTo(-r-b,spring);shape.absarc(0,spring,r+b,Math.PI,0,true);shape.lineTo(r+b,0);shape.lineTo(r,0);shape.lineTo(r,spring);shape.absarc(0,spring,r,0,Math.PI,false);shape.lineTo(-r,0);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:thick,bevelEnabled:false,curveSegments:12});g.translate(x,0,z-thick/2);return g;},m);
 }
 function annex(kind,x,z,angle=0){
  const c=Math.cos(angle),s=Math.sin(angle);for(const b of catalog.models[kind].solids){const [bx,by,bz]=b.center;root.userData.annexes||=[];const collider={center:[x+bx*c+bz*s,by,z-bx*s+bz*c],halfExtents:[...b.halfExtents],rotationY:angle};t.colliders.push(collider);}
  const kit=world.buildingKit?.landmarks;
  if(kit?.cloneAsset&&kit.state.types){
   const model=kit.cloneAsset(kind);
   // Change the instance binding, never the shared town material.
   if(spec.id==='north_observatory'||spec.id==='blue_hour_lido')model.traverse(o=>{
    if(o.isMesh&&o.material.emissive?.getHex())o.material=glass;
   });
   model.position.set(x,0,z);model.rotation.y=angle;root.add(model);(root.userData.annexes||=[]).push(kind);
  }
 }
 function dome(x,y,z,r,h,material=copper,ribs=32){
  // Spend fewer vertices on the 4 m auxiliary instrument than the 28 m
  // primary. The visible survey silhouette and dome dimensions stay fixed.
  const small=r<5,steps=small?5:18,bands=small?3:8;
  deferGeometry(()=>{const g=new THREE.SphereGeometry(1,small?20:48,small?8:24,0,TAU,0,Math.PI/2);g.scale(r,h,r);g.translate(x,y,z);return g;},material);
  for(let k=0;k<ribs;k++){const a=k*TAU/ribs;let prev=[x+Math.sin(a)*(r+.09),y,z+Math.cos(a)*(r+.09)];for(let j=1;j<=steps;j++){const u=j/steps*Math.PI/2,p=[x+Math.sin(a)*(r+.09)*Math.cos(u),y+(h+.09)*Math.sin(u),z+Math.cos(a)*(r+.09)*Math.cos(u)];beam(prev,p,.105,metal,small?4:6);prev=p;}}
  for(let j=1;j<bands;j++){const a=j/bands*Math.PI/2;ring(x,y+h*Math.sin(a),z,r*Math.cos(a)+.09,metal,.065,small?16:48);}
 }
 function vehicleStop(z,from,to){
  const mid=(from+to)/2,span=to-from;
  if(span>12){
   // Keep one quiet skyline across the reservoir instead of a picket fence.
   // The continuous curb and handrail follow the same collision footprint.
   box(mid,.21,z,span+1,.42,.35,concrete);
   box(mid,.94,z,span+1,.1,.13,metal);
   const bays=Math.ceil(span/4);
   for(let i=0;i<=bays;i++)box(from+span*i/bays,.66,z,.115,.55,.115,metal);
  }else{
   for(let x=from;x<=to;x+=1.25){
    cylinder(x,.51,z,.13,.16,1.02,metal,8);
    cylinder(x,.78,z,.135,.135,.12,ink,8);
   }
  }
  solid(mid,.50,z,span+1,1,.35);
 }
 function truss(a,b,height=.9){beam(a,b,.13,metal);const n=Math.ceil(new THREE.Vector3(...a).distanceTo(new THREE.Vector3(...b))/4);for(let i=0;i<n;i++){const p=a.map((v,k)=>v+(b[k]-v)*i/n),q=a.map((v,k)=>v+(b[k]-v)*(i+1)/n),p2=[p[0],p[1]-height,p[2]],q2=[q[0],q[1]-height,q[2]];beam(p2,q2,.08,metal);beam(p,q2,.065,metal);beam(p2,q,.065,metal);}}
 function stairFlight(x,z,w,count,rise=.18,tread=.44){stairs(x,z,w,count,rise,tread);for(const s of [-1,1])beam([x+s*(w/2+.12),1,z],[x+s*(w/2+.12),count*rise+1,z+count*tread],.05,metal);}

 yield;
 switch(spec.id){
 case 'keeper_pier':{
  const wl=spec.waterLayout;footprint(112,23,0,-39,concrete);rail(-56,-49,-56,-28);rail(56,-49,56,-28);rail(-56,-28,-4,-28);rail(4,-28,56,-28);
  vehicleStop(wl.vehicleStopZ,-4,4);
  buildKeeperPierDetails(t);
  for(const z of [24,48,70])lamp(3.25,z,3.2);
  box(14,-.70,76,46,2,42,concrete,true);for(const x of [-9,37])rail(x,56,x,96,.3);rail(-9,96,37,96,.3);
  const x=14,z=79;light(x,59.1,z,{kind:'beacon'});
  if(world.headlandModels?.has(t.plan)){
   root.add(world.headlandModels.instance(t.plan));
   solid(x,28,z,14.6,55,14.6);solid(-1,2.8,67,14,5.6,11);
  }else{
   cylinder(x,28,z,4.8,7.3,55,pale,40,true);cylinder(x,2,z,8.3,8.3,3.4,concrete,36);
   for(const y of [7,15,23,31,39,47]){cylinder(x,y+.7,z,7.3-y*.045,7.3-y*.045,.17,metal,36);for(const s of [-1,1]){box(x+s*2.3,y,z-(7.2-y*.043),.95,2.2,.18,metal);panel(x+s*2.3,y,z-(7.3-y*.043),.70,1.95,y===31&&s===1?amber:glass);}}
   cylinder(x,56.2,z,6.6,6.6,1.2,metal,40);
   // The lantern reads as glowing lenses seated in a metal sill and head,
   // not as a solid piece of glowing plastic. All use existing batches.
   deferGeometry(()=>keeperLanternGeometry(x,z,false),metal);
   deferGeometry(()=>keeperLanternGeometry(x,z,true),amber);
   const {panes,radius,sill,roof:lanternRoof}=KEEPER_LANTERN;
   for(let i=0;i<panes;i++){const a=i*TAU/panes;beam([x+Math.sin(a)*radius,sill,z+Math.cos(a)*radius],[x+Math.sin(a)*radius,lanternRoof,z+Math.cos(a)*radius],.10,metal);beam([x+Math.sin(a)*6.1,56.8,z+Math.cos(a)*6.1],[x+Math.sin(a)*6.1,58,z+Math.cos(a)*6.1],.05,metal);}
   ring(x,58,z,6.1);const roof=new THREE.ConeGeometry(5.2,3.2,32);roof.translate(x,63.1,z);add(roof,metal);beam([x,64.7,z],[x,68,z],.12,metal);
   box(-1,2.8,67,14,5.6,11,pale,true);gable(-1,5.6,67,15.5,12.5,3.4);door(-1,61.4);windowRow(-5,3.1,61.4,3,4,1.4,1.9,1);box(3,8.3,69,1,2,1.1,concrete);pipes(5.5,69,5.5);
  }
  bed(-82,-90,10,20,16);bed(82,-90,10,20,16);bench(-30,-33);bench(30,-33);rubble(-51,-30,20);break;
 }
 case 'north_observatory':{
  footprint(28,12,0,-30,concrete);
  if(spec.pilotRevision){footprint(36,21,0,-46.5,concrete);footprint(12,4,23,-43,concrete);footprint(4,10,28,-44,concrete);}
  const z=25;
  if(world.headlandModels?.has(t.plan)){
   root.add(world.headlandModels.instance(t.plan));
   solid(0,.6,z,66,1.2,66);solid(0,11.8,z,56,22.4,56);solid(0,4.9,-13,24,9.8,22);
  }else{
   cylinder(0,.6,z,33,33,1.2,concrete,48,true);cylinder(0,11.8,z,28,28,22.4,pale,48,true);cylinder(0,23.1,z,30,30,1.1,metal,48);
   for(let i=0;i<32;i++){const a=i*TAU/32,x=Math.sin(a)*28.12,q=z+Math.cos(a)*28.12;box(x,11.5,q,.40,22,.40,concrete);for(const y of [4.0,10.8,17.6]){const g=new THREE.BoxGeometry(1.6,2.6,.23);g.rotateY(a);g.translate(x,y,q);add(g,glass);}}
   for(const y of [1.8,7.1,14,21.5])ring(0,y,z,28.2,concrete,.28,48);
   dome(0,23.7,z,28,29,copper,40);
   // An actual broad meridian slit and raised silver guide rails follow the dome.
   for(let j=0;j<24;j++){const a=j/24*Math.PI/2,b=(j+1)/24*Math.PI/2,p=[-2.5,23.72+29.15*Math.sin(a),z-28.15*Math.cos(a)],q=[2.5,p[1],p[2]],r=[-2.5,23.72+29.15*Math.sin(b),z-28.15*Math.cos(b)],s=[2.5,r[1],r[2]],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...p,...r,...q,...q,...r,...s],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,0,1,1,0,1,0,0,1,1,1],2));g.computeVertexNormals();add(g,dark);beam(p,r,.18,silver);beam(q,s,.18,silver);}
   box(0,4.9,-13,24,9.8,22,concrete,true);gable(0,9.8,-13,25,23,3);for(const x of [-8,0,8])door(x,-24.1);wallPanels(0,-24.2,23,9,2);
  }
  annex('records',-45,80);annex('records',57,25,Math.PI);
  for(const s of [-1,1]){
   box(s*36,3.5,25,17,7,11,concrete,true);wallPanels(s*36,19.4,16,7,2);
   if(s===1){bed(60,-48,18,8,12);bed(60,-28,18,8,12);}
   else if(spec.pilotRevision){bed(-60,-46,18,10,8);bed(-60,-19,18,9,8);}
   else bed(-60,-38,18,29,22);
   for(const zz of [-57,-42,-27])bollard(s*6,zz);
  }
  yield* disconnectedSupply(t);
  if(spec.pilotRevision){
   // Staff can cross the same court and walk to the hall without entering its
   // vehicle portal. Split the old planting bed at this real pedestrian route.
   footprint(56,5,-42,-32,concrete);box(-52,3.3,-32,28,.20,4,metal,true);
   for(const x of [-64,-52,-40]){box(x,1.6,-34,.16,3.2,.16,metal,true);box(x,.05,-34,.32,.1,.32,concrete);}
   box(-67.82,1.3,-32,.14,2.6,1.35,blue);box(-67.70,1.2,-31.54,.10,.32,.07,silver);
   box(-67.5,2.75,-32,.7,.14,1.8,metal);box(-67.2,2.65,-32,.22,.05,.4,amber);
   root.userData.practicalLights.push({kind:'porch',position:[-67.1,2.6,-32],target:[-64,.06,-32],power:280,range:13,angle:1.0,color:0xffc28b});
   // Roof runoff meets a drain along the downhill edge, away from thresholds.
   beam([-64,.12,-34],[-64,3.3,-34],.07,metal,8);footprint(28,.22,-52,-34.2,dark);
   for(let x=-65;x<-39;x+=.85)box(x,.06,-34.2,.055,.03,.25,metal);
   rubble(-65,-36.4,5);rubble(-38,-34.5,4);bench(-45,-33.3);
  }
  cylinder(-45,10.9,58,2.6,2.6,21.8,pale,20,true);cylinder(-45,22,58,4,4,.35,metal,20);dome(-45,22.2,58,4,4,silver,12);pipes(46,43,12);break;
 }
 case 'last_mile_overlook':{
  footprint(186,140,0,15,concrete);for(const x of [-94,94])rail(x,-50,x,83);rail(-94,83,94,83);
  for(const [x,z,w,h]of [[-35,22,28,58],[36,35,22,46]]){
   for(const s of [-1,1]){
    const px=x+s*(w/2+2);box(px,h/2,z,5,h,8,concrete,true);box(px,.45,z,8,.9,11,concrete);
    for(let y=5;y<h;y+=5.5){box(px,y,z-4.04,4.4,.13,.08,dark);box(px+s*2.54,y+1.6,z,.07,2.8,6.8,pale);}
    for(const dx of [-1.3,0,1.3])box(px+dx,h*.54,z-4.12,.14,h*.72,.10,pale);
    door(px,z-4.2);box(px,3.9,z-4.3,1.1,.14,.8,amber);light(px,3.8,z-4.5,{power:160});
   }
   box(x,h-1.8,z,w+9,4.5,8,concrete,true);arch(x,z,w,h-2,2.3,concrete);
   for(let k=0;k<9;k++){const a=k*TAU/8;beam([x+Math.cos(a)*1.1,h*.52+Math.sin(a)*1.1,z],[x+Math.cos(a+TAU/8)*1.1,h*.52+Math.sin(a+TAU/8)*1.1,z],.055,metal);}
   beam([x,h-1.5,z],[x,h*.52+1.2,z],.035,metal);
  }
  box(-49.4,1.4,17.84,1.15,1.8,.30,red);panel(-49.4,1.5,17.66,.75,1,glass);box(-49.4,2.4,17.6,.6,.14,.5,amber);
  for(const x of [-69,69]){
   for(let z=-14;z<=60;z+=18){box(x,10.5,z,2.8,21,3,concrete,true);box(x,21.5,z,10,1.1,5,concrete);for(let y=3;y<21;y+=4)box(x,y,z-1.56,2.2,.09,.08,dark);}
   box(x,22,22,11,.8,91,concrete);rail(x-4,-20,x-4,66,22.4);rail(x+4,-20,x+4,66,22.4);
  }
  // The return bend now occupies the old eastern bench position.
  bench(-45,66);bench(46.5,78.5);
  for(const x of [-45,45])bed(x,-11,11,18,14);
  stairFlight(-79,-32,4,10);rubble(88,77,24);
  annex('records',-63,-49,Math.PI/2);break;
 }
 case 'reservoir_steps':{
  const wl=spec.waterLayout;footprint(126,48,-8,-21,concrete);vehicleStop(0,-70,70);
  for(const p of wl.piers){box(p.x,(p.top+p.bottom)/2,p.z,p.width,p.top-p.bottom,p.depth,concrete,true);
   for(let z=p.z-p.depth/2+3;z<p.z+p.depth/2;z+=12)for(const side of [-1,1])box(p.x+side*(p.width/2-.7),(-wl.bedDepth+p.bottom)/2,z,1.15,wl.bedDepth+p.bottom,1.6,concrete);
  }
  // Water is below the driving terrace; the heavy tower and service arches
  // require actual submerged foundations, not slabs suspended over the basin.
  box(20,(-wl.bedDepth-1)/2,48,20,wl.bedDepth-1,22,concrete);
  for(const x of [-48,-30,-12,6])for(const side of [-1,1])box(x+side*7.8,-wl.bedDepth/2,34,2.2,wl.bedDepth,5.2,concrete);
  for(const x of [-52,-16])box(x,-wl.bedDepth/2,33,2.2,wl.bedDepth,8.6,concrete);
  box(20,22.4,48,18,46.8,20,concrete,true);box(20,46.3,48,21,.7,23,metal);
  for(const x of [11.1,28.9]){box(x,22.5,37.7,1.6,45,1.2,pale);box(x,22.5,58.3,1.6,45,1.2,pale);}
  box(20,22,37.85,5.5,43,.16,pale);for(let k=0;k<50;k++)box(19+(k%5===0?.4:0),1+k*.85,37.72,k%5===0?2.3:1.2,.08,.06,dark);
  for(let y=7;y<44;y+=3.4)windowRow(23.6,y,37.7,1,1,1.4,2.1,y<38?0:-1);
  for(const x of [-48,-30,-12,6]){arch(x,34,13,20,4.2);for(const s of [-1,1])box(x+s*7.8,9.7,34,1.9,19.4,4.8,concrete,true);box(x,21.2,34,19,1.2,7,concrete);}
  rail(-57,30.6,15,30.6,21.8);rail(-57,37.4,15,37.4,21.8);
  for(const x of [-52,-16]){box(x,10.2,33,1.8,20.4,8.2,concrete,true);pipes(x+1.2,28,22);}
  box(-36,6.2,-6,58,12.4,27,pale,true);gridRoof(-36,12.6,-6,60,29);wallPanels(-36,-19.6,55,12,3);for(const x of [-54,-36,-18])door(x,-19.7);
  stairFlight(-61,5,6,20);bed(-108,-36,8,20,18);bed(112,-20,8,20,18);box(34,-7.95,54,6,16.1,8,concrete);pipes(34,54,43);break;
 }
 case 'orchard_screen':{
  // The old aggregate strip should not pick up the highway's bright puddle
  // film. Still trim the entire footprint against both access lanes.
  footprint(204,146,0,17,gravel);footprint(8,158,0,12,dark,true);
  box(0,22,82,82,42,1.2,pale,true);box(0,1.1,82,86,2.2,2,concrete);
  // The screen's stepped side walls and rear steel stair are part of the
  // streamed Orchard model. Keep their feet inside the gravel shelf.
  for(const side of [-1,1])solid(side*45.5,6,82,9,12,1.7);
  solid(-7,4.7,83.67,14.3,9.4,1.7);
  for(const x of [-38,-19,0,19,38]){box(x,.3,94,3,.6,3,concrete);truss([x,.5,94],[x,42.5,82.7],1.2);beam([x,1,82.7],[x,42.5,82.7],.20,metal,8);}
  for(const y of [5,16,29,42])truss([-40,y,82.7],[40,y,82.7],.65);
  yield* pictureField(t,jitter);
  box(-67,3,-43,19,6,14,pale,true);gridRoof(-67,6.2,-43,20,15);windowRow(-73,3.5,-50.1,4,4,1.7,1.7);door(-60,-50.1);lamp(-84,-46,4.3);
  box(9,1.8,-85,5,3.6,6,blue,true);gridRoof(9,3.75,-85,6.5,7.5);windowRow(9,2.1,-88.1,1,1,3.5,1.4);bed(-104,-40,12,45,23);bed(104,-40,12,45,23);rubble(-91,78,20);break;
 }
 case 'departure_court':{
  footprint(186,127,0,10,pavement);box(0,9.5,61,142,19,34,concrete,true);gridRoof(0,19.3,61,146,38);wallPanels(0,43.8,135,18,5);
  // Use the red panel as destination-bay trim ABOVE each door. The old
  // plate and its mullions sat in front of the handle and glazing at eye level.
  for(const x of [-54,-27,0,27,54]){door(x,43.7);box(x,3.43,43.6,11,.96,.16,red);for(const dx of [-4,-2,0,2,4])box(x+dx,3.43,43.47,.07,.90,.07,metal);}
  // A deep column/truss rhythm gives the canopy its civic scale; no giant doors.
  for(const x of [-70,-50,-30,-10,10,30,50,70]){
   for(const z of [-30,29]){box(x,5.5,z,.95,11,1.15,concrete,true);box(x,.2,z,1.6,.4,1.8,concrete);}
   truss([x,12,-35],[x,12,39],1.8);
   for(const z of [-30,29]){beam([x,7,z],[x,11.8,z+(z<0?12:-12)],.28,concrete,8);box(x,10.0,z,1.4,.06,.45,amber);light(x,9.94,z,{power:400});root.userData.practicalLights.push({kind:"canopy",position:[x,9.94,z],target:[x,.06,z+3],power:2400,range:38,angle:1.10,color:0xffcc96});}
  }
  for(let z=-34;z<=36;z+=7){box(0,12.3,z,151,.20,5.4,metal);box(0,12.35,z+3.15,150,.08,.55,glass);}
  for(const x of [-60,-40,-20,20,40,60])bench(x,40);
  annex('mall',-74,24,Math.PI/2);box(76,17,60,8,34,10,pale,true);for(const y of [6,12,18,24,30])windowRow(76,y,54.9,1,1,3,2.1,y===24?0:-1);
  bed(-96,-52,10,38,22);bed(96,-52,10,38,22);break;
 }
 case 'relay_garden':{
  footprint(144,110,0,8,gravel);annex('records',-40,12);box(29,4.9,22,40,9.8,26,concrete,true);gridRoof(29,10,22,42,28);wallPanels(29,8.8,37,9,2);door(29,8.7);
  function mast(x,z,h){for(const [dx,dz]of [[-2,-2],[2,-2],[2,2],[-2,2]])beam([x+dx,0,z+dz],[x+dx*.12,h,z+dz*.12],.14,metal,8);for(let y=5;y<h;y+=5){const r=2*(1-y/h*.88),r0=2*(1-(y-5)/h*.88);for(const s of [-1,1]){beam([x-r,y,z+s*r],[x+r,y,z+s*r],.08,metal);beam([x-r0,y-5,z+s*r0],[x+r,y,z+s*r],.065,metal);beam([x+s*r,y,z-r],[x+s*r,y,z+r],.08,metal);}}cylinder(x,h+.2,z,.22,.22,.35,warning,8);}
  mast(2,56,82);mast(-63,43,51);
  for(const [x,z,r,h]of [[39,55,16,24],[-48,52,12,18]]){
   for(const s of [-1,1]){beam([x+s*5,.2,z-5],[x,h,z],.25,metal,8);beam([x+s*5,.2,z+5],[x,h,z],.25,metal,8);}box(x,.3,z,13,.6,13,concrete,true);
   // A real shallow paraboloid, with rear ribs, instead of a thin crescent cap.
   // Only V7 needs the rotating reflector and feed on their own pivot.
   // Give each a single template-owned batch, leaving all four legs fixed.
   let shell=silver,ribs=metal;
   if(world.v7Relay){
    const {map,normalMap,normalScale,roughnessMap,color,metalness,roughness}=silver;
    shell=ribs=t.material({map,normalMap,normalScale,roughnessMap,color,metalness,roughness});
    shell.userData.dishCenter=[x,h,z];
   }
   const points=Array.from({length:9},(_,i)=>new THREE.Vector2(r*i/8,(i/8)**2*r*.28));
   const dish=new THREE.LatheGeometry(points,40);dish.rotateX(-Math.PI*.68);dish.translate(x,h,z);const back=dish.clone(),ix=back.index,n=back.attributes.normal;for(let i=0;i<ix.count;i+=3){const a=ix.getX(i);ix.setX(i,ix.getX(i+2));ix.setX(i+2,a);}for(let i=0;i<n.count;i++)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));add(dish,shell);add(back,shell);
   const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI*.68),transform=v=>new THREE.Vector3(...v).applyQuaternion(q).add(new THREE.Vector3(x,h,z)).toArray();
   for(let k=0;k<8;k++){const a=k*TAU/8;let prev=transform([0,-.14,0]);for(let i=1;i<=8;i++){const rr=r*i/8,p=transform([Math.cos(a)*rr,(i/8)**2*r*.28-.14,Math.sin(a)*rr]);beam(prev,p,.095,ribs);prev=p;}}
   for(const a of [0,TAU/3,TAU*2/3])beam(transform([Math.cos(a)*r, r*.28,Math.sin(a)*r]),transform([0,r*.75,0]),.075,ribs);cylinder(x,h,z,.42,.42,1.0,metal,10);
  }
  for(let i=0;i<5;i++){box(61,1.5,-20+i*6,4,3,2.5,blue,true);hatch(61,3.08,-20+i*6);}rail(-126,-32,-126,120);rail(126,-32,126,120);rail(-126,120,126,120);bed(-55,-36,12,24,18);bed(73,-36,12,24,18);break;
 }
 case 'blue_hour_lido':{
  footprint(174,122,0,13,concrete);
  yield* drainedBaths(t,jitter);
  for(const x of [-44,44]){box(x,.68,16,1.5,1.36,57,pale,true);rail(x,-12,x,44,1.36);}
  box(0,.68,44.5,89,1.36,1.5,pale,true);
  // The near tile edge is low enough to see across from the sedan.
  // The continuous steel stop further back still protects the promenade.
  box(0,.16,-12.5,89,.32,1.5,pale,true);
  box(0,.205,-13.261,89,.13,.045,blue);
  for(let x=-35;x<=35;x+=7){
   box(x,.51,-12.48,.44,.42,.48,blue);
   box(x,.74,-12.48,.79,.09,.74,pale);
  }
  box(0,7.2,70,142,14.4,24,concrete,true);gridRoof(0,14.7,70,146,28);
  for(let i=-5;i<=5;i++){
   const x=i*12.4;
   arch(x,55.9,9.5,10.2,1.3,pale);
   // The back of each recessed bay is sheltered by the arcade roof.
   deferGeometry(()=>{
    const recess=new THREE.Shape();
    recess.moveTo(-4.84,0);recess.lineTo(-4.84,5.45);
    recess.absarc(0,5.45,4.84,Math.PI,0,true);recess.lineTo(4.84,0);recess.closePath();
    const face=new THREE.ShapeGeometry(recess);face.rotateY(Math.PI);face.translate(x,0,57.93);
    return face;
   },dark);
   door(x,57.8,1.6,blue);box(x,4.4,57.6,.75,.06,.4,metal);
   for(const side of [-1,1])windowRow(x+2.84*side,2.4,57.72,1,1,1.37,1.86);
   yield;
  }
  for(const y of [.22,11.72,14.31])box(0,y,56.83,142,.35,2.48,pale);
  for(const side of [-1,1])for(let k=0;k<7;k++)box(side*(49+k*2.7),.45+k*.32,16,2.55,.9+k*.64,52,concrete);
  for(const x of [-28,28])for(const s of [-1,1])beam([x+s*.48,.2,-11.6],[x+s*.48,2.1,-11.6],.05,silver);
  for(let x=-46;x<=46;x+=2){
   cylinder(x,.34,-20,.079,.096,.68,metal,8);
   cylinder(x,.53,-20,.082,.082,.11,x%8===0?amber:pale,8);
  }
  box(0,.33,-20,92,.086,.104,metal);
  solid(0,.34,-20,92.2,.68,.21);
  stairFlight(-74,-32,8,7);bed(-88,-54,12,26,17);bed(88,-54,12,26,17);annex('mall',-74,70,Math.PI/2);break;
 }
 case 'echo_underpass':{
  footprint(168,164,0,7,pavement);box(0,15,12,146,1.6,43,concrete,true);
  for(const x of [-65,-44,-22,22,44,65]){box(x,6.8,12,1.7,13.6,3.4,concrete,true);for(const z of [-6,30])beam([x,8,12],[x,14,z],.45,concrete,8);}
  for(const x of [-53,-32,-12,12,32,53]){box(x,.25,10,5,.5,34,concrete,true);box(x,2.1,6,3.7,3.7,7,blue,true);gridRoof(x,4.1,6,4.4,8);windowRow(x,2.6,2.4,1,1,2.8,1.35);box(x,5,2.1,4.2,1.2,.2,dark);returnSign(x,5,1.96);}
  for(const z of [-7,12,31])truss([-71,13.8,z],[71,13.8,z],1.4);
  for(let x=-66;x<68;x+=12){box(x,14.13,4,1.5,.07,.5,amber);root.userData.practicalLights.push({kind:"canopy",position:[x,14.06,4],target:[x,.06,-1],power:3200,range:44,angle:1.05,color:0xffcc96});box(x,15,-9.85,4,.8,.06,ink);}
  for(const x of [-77,77])rail(x,-57,x,81);for(const x of [-5,5])for(let z=-65;z<80;z+=12)footprint(.10,5,x,z,ink);
  bed(-87,-70,10,32,16);bed(87,-70,10,32,16);annex('records',-60,68);break;
 }
 case 'winter_conservatory':{
  // Only the walls are glazed. Closed glass boxes left reflective floor sheets
  // at ground level and duplicated the separately modelled roofs. Preserve the
  // original solid enclosure for vehicle collision.
  function glazedEnclosure(x,y,z,w,h,d){
   for(const [dx,dz,width,angle] of [[0,d/2,w,0],[0,-d/2,w,Math.PI],[w/2,0,d,Math.PI/2],[-w/2,0,d,-Math.PI/2]]){
    const g=new THREE.PlaneGeometry(width,h);g.rotateY(angle);g.translate(x+dx,y,z+dz);add(g,conservatoryGlass);
   }
   solid(x,y,z,w,h,d);
  }
  footprint(178,34,0,-36,concrete);cylinder(0,.75,24,28,28,1.5,concrete,48,true);
  const drum=new THREE.CylinderGeometry(24,24,16.5,48,1,true);drum.translate(0,9,24);add(drum,conservatoryGlass);solid(0,9,24,48,16.5,48);
  dome(0,17.3,24,24,22,conservatoryGlass,40);
  for(let i=0;i<40;i++){const a=i*TAU/40,x=Math.sin(a)*24.12,z=24+Math.cos(a)*24.12;beam([x,.75,z],[x,17.3,z],.10,metal);}
  for(const y of [2.7,6.2,9.7,13.2,17])ring(0,y,24,24.18,metal,.085,48);
  // Glazed service rooms are not solid light emitters. Existing practical
  // fixtures provide illumination; keep the original geometry and clearances.
  box(0,3.2,24,9,5.4,8,glass);box(0,6,24,10,.3,9,metal);for(const x of [-4.5,0,4.5])box(x,3.2,19.9,.12,5.7,.12,metal);
  cylinder(0,40.2,24,4.5,5.7,1.8,metal,32);const cap=new THREE.ConeGeometry(5.0,3.0,32);cap.translate(0,42.5,24);add(cap,metal);
  for(const side of [-1,1]){
   const x=side*49;glazedEnclosure(x,6.2,27,50,12.4,31);gridRoof(x,12.6,27,52,33,glass);
   // A five-metre structural bay keeps the secondary wings legible
   // behind the much finer, curved glazing over the central entrance.
   for(let i=0;i<=10;i++){const xx=side*(24+i*5);beam([xx,.2,11.35],[xx,12.5,11.35],.092,metal);beam([xx,12.5,11.35],[xx,12.5,42.7],.092,metal);}
   for(const y of [1.8,6.2,11.5])box(x,y,11.3,50,.08,.12,metal);
   for(const q of [-12,0,12]){box(x+q,2.3,27,4,4.2,5,glass);box(x+q,4.6,27,4.4,.25,5.4,metal);}
   for(const z of [-39,-17])bed(side*54,z,27,12,22);
  }
  glazedEnclosure(0,4.8,-5,17,9.6,17);gable(0,9.6,-5,18,18,4.2);for(const x of [-5,0,5])door(x,-13.6);for(const s of [-1,1])arch(s*11,-10,6,9.5,1.1);
  annex('church',-78,65,Math.PI/2);for(const x of [-12,12])for(const z of [-58,-43,-28])bollard(x,z);break;
 }
 }
 yield;
 yield* buildCampusDetailsSteps(spec,t);
}

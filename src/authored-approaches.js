import {aggregateBed} from './loose-aggregate.js';
import {islandEdges,timberFace,viewingLines} from './site-arrivals.js';
import {creekDeck,creekApproach} from './saw-creek.js';
import {retainingFace} from './meridian-cuttings.js';
import {vergeWalls} from './road-corridor.js';
import {laneDashes,parkingDivider,noPassingZone,markingCoordinates,ensureMarkingAttributes,markingBounds} from './road-marking-geometry.js';
import {MeshStandardNodeMaterial} from './render/materials.js';

import {buildCivicSpaces} from './civic-space-renderer.js';
import {countySigns} from './county-wayfinding.js';
import {buildCountyJunctionGuidance} from './county-junction-guidance.js';
import {countyInterchangePaintForTile,COUNTY_GUIDE_PRINT,countyGuideTitle} from './county-interchanges.js';
import {countyRoadSurfaceAt} from './county-road-profile.js';
import {roadSurfaceCoordinates,junctionMaterialParameters,prepareJunctionMaterialChart} from './surfaces.js';
import {highwaySurfaceAt} from './road-profile.js';
import {clipCountyExterior} from './county-road-envelope.js';
import {buildCountyStreets} from './county-streets.js';
import {configureMaterialRelief} from './material-relief.js';
import {configureValleyTrack} from './sad-hill-materials.js';
import {pavementTriangles} from './road-paving.js';
import {registerPracticalLights} from './night-lighting.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {weatherSignPrint,wornSignFace} from './sign-wear.js';
import {drawSurveyMap} from './survey-wayfinding.js';
import {surveyPoster,addSurveyPoster} from './survey-posters.js';
import {journeyWayfinding} from './journey-wayfinding.js';
import {sitePoint} from './authored-sites.js';
import {journeyFixtures,journeyFixtureColliders} from './journey-fixtures.js';
import {authoredRoadCellsForTile,authoredRoadSupports,deckRailQuads,receivingCell} from './authored-road-surfaces.js';
import {createRoadFinishMaterial,createMuddyPullOff} from './road-finish-material.js';
import {mapBoardPose} from './sign-orientation.js';
import {drawWayfindingArrow} from './wayfinding-arrow.js';
import {clipSadHillRoadVisual} from './sad-hill-arena.js';

// The crossarm is centred 60 cm below the pole tip. Rotate the attachments
// with the actual arm at EACH end, including opposite sides of a hairpin.
export function wireAnchor(world,plan,q){
 const {x,z}=sitePoint(plan,q.x,q.z),angle=plan.angle+q.angle;
 return {x,y:world.groundHeightAt(x,z)+6.47,z,dx:Math.cos(angle),dz:-Math.sin(angle)};
}
export function wireCurve(a,b,offset,ox=0,oz=0){
 const at=p=>new THREE.Vector3(p.x-ox+p.dx*offset,p.y,p.z-oz+p.dz*offset);
 const start=at(a),end=at(b),control=start.clone().lerp(end,.5);
 // Parabolic sag for a taut, lightly loaded span. A Bezier control
 // displacement contributes half its value at the centre of the span.
 control.y-=2.2;
 return new THREE.QuadraticBezierCurve3(start,control,end);
}

// A closed gate fills the same protective envelope as the stone it
// replaces. The collision faces and the drivable shoulder stay intact.
// Work in station space so separate tiles can build the two halves.
export function closedVergeGate(cell,wall,gate,stone,materials,quad,box){
 const span=cell.toS-cell.fromS;
 const start=Math.max(cell.fromS,gate.s-gate.width/2),end=Math.min(cell.toS,gate.s+gate.width/2);
 const at=(strip,s,i)=>strip[i].map((p,k)=>p+(strip[i+2][k]-p)*(s-cell.fromS)/span);
 function masonry(lo,hi){
  if(lo>=hi)return;
  const chart={fromS:lo,toS:hi,headland:cell.headland};
  for(const strip of [wall.face,wall.back,wall.top]){
   const points=[at(strip,lo,0),at(strip,lo,1),at(strip,hi,0),at(strip,hi,1)];
   quad(points,stone,false,null,null,null,null,strip===wall.top?null:chart);
  }
  for(const s of [lo,hi])quad([at(wall.face,s,0),at(wall.face,s,1),at(wall.back,s,1),at(wall.back,s,0)],stone);
 }
 masonry(cell.fromS,start);
 masonry(end,cell.toS);

 function leaf(lo,hi){
  if(hi-lo<.01)return;
  const middle=(lo+hi)/2;
  const [x,top,z]=at(wall.top,middle,0),y=at(wall.face,middle,0)[1]+.51;
  const [bx,,bz]=at(wall.top,middle,1);
  const p=at(wall.top,lo,0),q=at(wall.top,hi,0);
  const yaw=Math.atan2(p[2]-q[2],q[0]-p[0]),width=Math.hypot(q[0]-p[0],q[2]-p[2]);
  const piece=(u,v,w,h,d,m=materials.metal,inset=.27)=>
   box(x+(bx-x)*inset+u*Math.cos(yaw),y+v,z+(bz-z)*inset-u*Math.sin(yaw),w,h,d,m,yaw);
  // Give the film field a timber wicket with taller, pale stone ends.
  // It stays inside the verge line and remains closed to cars.
  const height=top-y+(gate.timber?.36:0);
  piece(0,-.13,width,.43,.58,materials.concrete,.5);
  // Bridge the last strip of verge behind the sill. The cottage path
  // meets the road at an angle. The outdoor cinema opens onto grass.
  const {landing,depth}=gate,offset=middle-gate.s;
  const tx=landing.x+Math.sin(landing.yaw)*depth+Math.cos(yaw)*offset;
  const tz=landing.z+Math.cos(landing.yaw)*depth-Math.sin(yaw)*offset;
  const sx=(x+bx)/2,sz=(z+bz)/2;
  box((tx+sx)/2,y-.112,(tz+sz)/2,width-.11,.37,Math.hypot(tx-sx,tz-sz),
   materials.concrete,Math.atan2(tx-sx,tz-sz));
  for(const side of [-1,1]){
   const joint=gate.width>2&&(side<0?lo:hi)===gate.s;
   if(joint)piece(side*(width/2-.041),height/2+.04,.065,height-.08,.08);
   else{
    const post=side*(width/2-.117);
    piece(post,height/2-.035,.234,height+.24,.45,materials.concrete,.5);
    piece(post,height+.118,.295,.08,.535,materials.concrete,.5);
   }
  }
  // The research yard has a wider steel grille and a low kick plate,
  // fitted inside the same gate and wall envelope as the village gates.
  if(gate.service)piece(0,.265,width-.28,.21,.056);
  const count=Math.round(width/(gate.service?.24:.16));
  for(let i=1;i<count;i++){
   const u=(i/count-.5)*width;
   if(Math.abs(u)<width/2-.21){
    if(gate.timber)piece(u,height/2+.08,.128,height-.024,.06,materials.wood,.41);
    else piece(u,height/2+.04,gate.service?.075:.043,height-.09,.045);
   }
  }
  for(const level of [.18,height-.04])piece(0,level,width-.066,.079,.09);
  piece((middle<gate.s?1:-1)*(width/2-.18),height-.155,.18,.048,.123);
 }
 if(gate.width>2){leaf(start,Math.min(end,gate.s));leaf(Math.max(start,gate.s),end);}
 else leaf(start,end);
}

// Batches only the segments owned by this tile. Every road has shared endpoints.
export function* buildAuthoredApproaches(world,group,ox,oz){
 yield* buildCountyStreets(world,group,ox,oz);
 yield* buildCivicSpaces(world,group,ox,oz);
 let work=0;
 const batches=new Map(),owns=q=>Math.floor((q.x+32)/64)===Math.round(ox/64)&&Math.floor((q.z+32)/64)===Math.round(oz/64);
 const materials={asphalt:world.pavements.asphalt,concrete:world.pavements.concrete,gravel:world.journeyGravel||world.vergeMaterial,metal:world.roadsideMetal,lamp:world.roadsideLamp,wood:world.buildingKit?.wood||world.roadsideMetal,brick:world.buildingKit?.brick||world.pavements.concrete,glass:world.buildingKit?.dark||world.roadsideMetal,blue:world.buildingKit?.trim||world.roadsideMetal,dark:world.buildingKit?.dark||world.roadsideMetal};
 const roadMaterials=new Set([world.branchMaterial,world.roadMaterial,world.vergeMaterial,world.journeyDirt,world.journeyGravel,world.terminalRoadMaterial]);
 const add=(g,m)=>{if(m===world.paintMaterial||m===world.centerPaintMaterial)ensureMarkingAttributes(g);if(roadMaterials.has(m)&&!g.hasAttribute('surfaceRoad'))g.setAttribute('surfaceRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));if(m===world.journeyGravel&&!g.hasAttribute('trackDistance')){const values=new Float32Array(g.attributes.position.count*2);for(let i=1;i<values.length;i+=2)values[i]=1000;g.setAttribute('trackDistance',new THREE.BufferAttribute(values,2));}if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);};
 const box=(x,y,z,w,h,d,m,angle=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x-ox,y,z-oz);add(g,m);};
 // Pavement, deck and guardrail faces have independent normals. Accumulate
 // directly by material. Only the special marking/finish charts below need
 // their own geometry before merging.
 const plain=new Map();
 const quad=(points,material,underside=false,finishCell=null,trackCell=null,surfaceCell=null,markingFrame=null,wallCell=null)=>{
  const materialParameters=surfaceCell?.crosstown&&surfaceCell.markingPoints?points.map(()=>({road:[1.9,4]})):surfaceCell?.markingPoints?points.map(([x,,z])=>junctionMaterialParameters(world.county,surfaceCell,x,z)):null;
  const crossY=(points[1][2]-points[0][2])*(points[2][0]-points[0][0])-(points[1][0]-points[0][0])*(points[2][2]-points[0][2]);
  const flip=(crossY<0)!==underside,front=points.length===3?(flip?[0,2,1]:[0,1,2]):flip?[0,2,1,2,3,1]:[0,1,2,2,1,3];
  if(!finishCell&&!trackCell&&!markingFrame&&material!==world.paintMaterial&&material!==world.centerPaintMaterial&&material!==world.journeyGravel){
   let batch=plain.get(material);
   if(!batch){
    batch={positions:[],index:[],uv:[],colors:material===world.wallMaterial?[]:null,road:roadMaterials.has(material)?[]:null};
    plain.set(material,batch);
   }
   const base=batch.positions.length/3;
   for(let i=0;i<points.length;i++){
    const [x,y,z]=points[i];
    batch.positions.push(x-ox,y,z-oz);
    // Match the existing roadside masonry shader, including the darker
    // foundation. Both wall faces use the same continuous station chart.
    const upper=wallCell&&y>points[i^1][1];
    if(batch.colors){
     const tint=wallCell?(upper?.96:.62):.88;
     batch.colors.push(tint,tint,tint*.96);
    }
    if(wallCell)batch.uv.push((i<2?wallCell.fromS:wallCell.toS)/2.7,upper?(wallCell.headland?4.25:1.35):0);
    else batch.uv.push(x/3.8,z/3.8);
    if(batch.road){
     const uv=materialParameters?.[i]?.road||(surfaceCell?roadSurfaceCoordinates(surfaceCell,x,z):null);
     batch.road.push(uv?.[0]??0,uv?.[1]??0);
    }
   }
   for(const i of front)batch.index.push(base+i);
   // Reverse coplanar vertical faces only after computing the normals.
   if(Math.abs(crossY)<1e-5){
    batch.reverse||=[];
    for(let i=front.length-1;i>=0;i--)batch.reverse.push(base+front[i]);
   }
   return;
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flatMap(([x,y,z])=>[x-ox,y,z-oz]),3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(points.flatMap(([x,,z])=>[x/3.8,z/3.8]),2));g.setIndex(front);g.computeVertexNormals();
  if(surfaceCell&&roadMaterials.has(material)){
   g.setAttribute('surfaceRoad',new THREE.Float32BufferAttribute(points.flatMap(([x,,z],i)=>materialParameters?.[i]?.road||roadSurfaceCoordinates(surfaceCell,x,z)),2));
  }
  if(finishCell){const [a,b]=finishCell.centers,dx=b[0]-a[0],dz=b[2]-a[2],den=dx*dx+dz*dz||1;
   g.setAttribute('roadFinish',new THREE.Float32BufferAttribute(points.flatMap(([x,,z],index)=>{if(materialParameters?.[index]?.finish)return materialParameters[index].finish;const t=THREE.MathUtils.clamp(((x-a[0])*dx+(z-a[2])*dz)/den,0,1);return finishCell.finish[0].map((v,i)=>v+(finishCell.finish[1][i]-v)*t);}),2));
  }
  if(trackCell){
   // The gravel mouth reaches the highway cut. Wear tapers in gradually after
   // the junction rather than leaving a ragged gap across the entry seam.
   const highwayGap=Math.abs(trackCell.center.x-world.roadCenter(trackCell.center.z))-world.roadHalfWidth(trackCell.center.z);
   const mouth=['main','exit'].includes(trackCell.role)?Math.max(0,1-Math.max(0,highwayGap)/14)*1.05:0;
   g.setAttribute('trackDistance',new THREE.Float32BufferAttribute(points.flatMap(([x,,z],i)=>{const q=materialParameters?.[i]?.road||roadSurfaceCoordinates(trackCell,x,z);return[q[0],q[1]+mouth];}),2));
  }
  if(Math.abs(crossY)<1e-5)g.setIndex([...front,...front.slice().reverse()]);
  if(markingFrame)markingCoordinates(g,markingFrame,ox,oz);
  add(g,material);
 };
 const exteriorCuts=new Map();
 const aggregate=new Map();
 const strip=(cell,offset,width,material,raise=.02,exterior=false,start=0,end=1)=>{
  const points=[],lane=cell.markingPoints||cell.points;
  // These markings already follow the clipped, graded road surface.
  const lift=cell.crosstown&&(material===world.paintMaterial||material===world.centerPaintMaterial)? .005:raise;
  for(const s of [start,end])for(const d of [offset-width/2,offset+width/2]){
   const t=.5-d/cell.width;
   const coord=k=>{
    const a=lane[0][k]+(lane[1][k]-lane[0][k])*t;
    const b=lane[2][k]+(lane[3][k]-lane[2][k])*t;
    return a+(b-a)*s;
   };
   const x=coord(0),z=coord(2);
   points.push([x,(cell.county?countyRoadSurfaceAt(cell,x,z):coord(1))+lift,z]);
  }
  let faces=cell.pavementCuts?pavementTriangles(cell,points,{weld:false}):[points];
  if(exterior&&cell.county)faces=clipCountyExterior(world,cell,faces,exteriorCuts);
  for(const face of faces)quad(face,material,false,null,null,cell,material===world.paintMaterial||material===world.centerPaintMaterial?points:null);
 };
 const junctions=[...world.authored().near(oz,90).flatMap(p=>(p.journey.nodes||[]).filter(n=>n.kind==='junction'||n.kind==='campus')),...(world.county?.junctionNodes||[]).filter(n=>Math.abs(n.x-ox)<90&&Math.abs(n.z-oz)<90).map(n=>({...n,worldX:n.x,worldZ:n.z}))];
 // Fold the existing timber and metal materials along the surveyed edge.
 // Keep regular post spacing across chunk boundaries and at grade breaks.
 const railTrim=(cell,deck)=>{
  const profile=deck?[[-.12,1.30],[-.15,1.34],[-.12,1.39],[-.054,1.39],[-.024,1.34],[-.054,1.30],[-.12,1.30]]
    :[[-.03,.56],[-.03,.89],[.025,.92],[.115,.92],[.115,.56]];
  const material=deck?world.guardrailMaterial||materials.metal:materials.wood,spacing=deck?3.2:3.6;
  for(const side of [0,1])if(cell.rails[side]){
   const beam=cell.railPoints??cell.points;
   const a=beam[side],b=beam[side+2],dx=b[0]-a[0],dz=b[2]-a[2],run=Math.hypot(dx,dz);
   if(run<.1)continue;
   const sign=(side?-1:1)/run,yaw=Math.atan2(dx,dz);
   const at=(p,w,h)=>[p[0]+dz*sign*w,p[1]+h,p[2]-dx*sign*w];
   const walk=deck&&side===0&&creekDeck(cell);
   if(!walk)for(let i=1;i<profile.length;i++)quad([at(a,...profile[i-1]),at(a,...profile[i]),at(b,...profile[i-1]),at(b,...profile[i])],material);
   for(let s=Math.ceil(cell.fromS/spacing)*spacing;s<cell.toS;s+=spacing){
    const t=(s-cell.fromS)/(cell.toS-cell.fromS),p=a.map((v,k)=>v+(b[k]-v)*t);
    if(walk){
     box(...at(p,.015,.5),.11,.65,.16,materials.metal,yaw);
     box(...at(p,.012,.2),.19,.06,.28,materials.metal,yaw);
    }else if(deck){
     box(...at(p,-.09,1.18),.095,.34,.09,materials.metal,yaw);
     box(...at(p,-.09,1.05),.18,.06,.18,materials.metal,yaw);
    }else{
     box(...at(p,.19,.36),.2,1.35,.22,materials.wood,yaw);
     box(...at(p,-.036,.76),.026,.076,.076,materials.metal,yaw);
    }
   }
  }
 };
 for(const cell of authoredRoadCellsForTile(world,ox,oz)){
  if(cell.markingPoints&&!cell.crosstown)yield* prepareJunctionMaterialChart(world.county,cell);
  if(++work%16===0||cell.markingPoints)yield;
  const {points}=cell;
  if(cell.arrival){
   const p=cell.arrival;
   if(p.gravel)quad(p.face,materials.gravel,false,null,p,p);
   else quad(p.face,world.terminalRoadMaterial,false,p,null,p);
   // Reuse the ground finish on a narrow battered edge down to the
   // terrain. At a shared mouth there is no vertical seam or kerb.
   for(const outer of [false,true]){
    if(!outer&&p.mouth)continue;
    const edge=(q)=>{
     const a=outer?q.right:q.left,d=outer?.4:q.inner>q.apron?-.38:0;
     return [a,[a[0]+q.nx*d,a[1]-.52,a[2]+q.nz*d]];
    };
    quad([...edge(p.a),...edge(p.b)],world.vergeMaterial||materials.concrete);
   }
   for(const paint of viewingLines(p))quad(paint,world.paintMaterial,false,null,null,p,paint);
   for(const pair of islandEdges(p)){
    const [a,b]=pair,dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
    const face=timberFace(pair);
    // Both faces and the cap follow the actual traffic barrier grade.
    const reverse=face.map(([x,y,z])=>[x+.115*dz/len,y,z-.115*dx/len]);
    quad(face,materials.wood);
    quad(reverse,materials.wood,true);
    quad([face[1],reverse[1],face[3],reverse[3]],materials.wood);
    // Dull metal end discs pick up the headlamps where the roads split.
    // The existing reflector material has no additional light or texture.
    const spans=Math.ceil(len/3.45);
    for(let j=0;j<spans;j++){
     const t=j/spans;
     const x=a[0]+dx*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+dz*t;
     box(x,y+.11,z,.16,1.55,.17,materials.wood,yaw);
     if(!j&&world.roadsideReflector&&p.a.index%2===0)
      box(x,y+.827,z,.10,.076,.195,world.roadsideReflector,yaw);
    }
   }
  }
  const bay=cell.turnout?.mud;
  if(bay){
   const wear=createMuddyPullOff(world,bay.x,bay.z,1.82,22,ox,oz,bay.yaw);
   // A few scuffs at the waiting point. Let turf show through the existing
   // road-finish noise, particularly away from the passenger-side door.
   const {position,roadFinish}=wear.attributes,c=Math.cos(bay.yaw),s=Math.sin(bay.yaw);
   for(let i=0;i<position.count;i++){
    const x=position.getX(i)+ox-bay.x,z=position.getZ(i)+oz-bay.z;
    const towardRoad=c*x-s*z,along=s*x+c*z;
    roadFinish.setY(i,roadFinish.getY(i)*(.42+.4*towardRoad)/(1+.135*along*along));
   }
   add(wear,world.terminalRoadMaterial);
  }
  const unpaved=cell.surface==='gravel'||cell.surface==='dirt';
  if(unpaved&&!cell.finish){
    const m=cell.surface==='gravel'?world.journeyGravel:world.journeyDirt;
    if(m){
      if(!aggregate.has(m))aggregate.set(m,aggregateBed(ox,oz));
      aggregate.get(m).append(cell);
    }
  }
  for(const face of clipSadHillRoadVisual(world,cell,cell.pavement||[points])){
   if(face===cell.turnout?.apron)quad(face,world.terminalRoadMaterial,false,cell.turnout,null,cell);
   else quad(face,cell.finish?world.terminalRoadMaterial:cell.surface==='dirt'&&world.journeyDirt?world.journeyDirt:unpaved?materials.gravel:world.branchMaterial||world.roadMaterial||materials.asphalt,false,cell.finish?cell:null,unpaved&&!cell.finish?cell:null,cell);
  }
  if(cell.structure==='deck'){
   const slab=cell.county?.38:cell.deckThickness;
   const bottom=points.map(([x,y,z])=>[x,y-slab,z]);quad(bottom,materials.concrete,true);
   for(const [a,b]of [[0,2],[1,3]])quad([points[a],bottom[a],points[b],bottom[b]],materials.concrete);
   if(cell.county){
    // Three longitudinal girders carry a thin deck slab. Their depth stays
    // inside the already-verified 1.2 m underside/camera collision envelope.
    for(const offset of [-cell.width*.3,0,cell.width*.3]){
     const beams=[];for(let i=0;i<2;i++)for(const d of [offset-.24,offset+.24]){
      const a=points[i*2],b=points[i*2+1],t=.5-d/cell.width;
      beams.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-slab,a[2]+(b[2]-a[2])*t]);
     }
     const feet=beams.map(([x,y,z])=>[x,y-(cell.deckThickness-slab),z]);
     quad(feet,materials.concrete,true);
     for(const [a,b]of [[0,2],[1,3]])quad([beams[a],feet[a],beams[b],feet[b]],materials.concrete);
    }
    railTrim(cell,true);
    // Follow the crown. A flat joint between edges sinks below the asphalt.
    const span=cell.toS-cell.fromS;
    for(let s=Math.ceil(cell.fromS/32)*32;s<cell.toS;s+=32){
     for(const side of [-1,1])strip(cell,side*cell.width*.25,cell.width*.5-.18,materials.metal,.018,false,(s-cell.fromS)/span,Math.min(1,(s-cell.fromS+.12)/span));
    }
    // Short approach walls disappear into the embankment before the open span.
    for(const [a,b]of [[0,2],[1,3]]){
     const p=bottom[a],q=bottom[b],py=world.groundHeightAt(p[0],p[2]),qy=world.groundHeightAt(q[0],q[2]);
     if(Math.max(p[1]-py,q[1]-qy)<4.5&&Math.min(p[1]-py,q[1]-qy)>.1)
      quad([p,[p[0],py-.12,p[2]],q,[q[0],qy-.12,q[2]]],materials.concrete);
    }
   }
  }else if(!unpaved&&!cell.crosstown){
   // Narrow grounded shoulders retain the road's designed grade. World-space
   // UVs and a shared pavement material carry the highway into the campus.
   for(const side of [-1,1])strip(cell,side*(cell.width/2+.45),.9,world.vergeMaterial||materials.gravel,-.025,true);
   if(cell.county&&world.county.manifest.riverOfHills?.roadId===cell.edge&&Math.floor(cell.fromS/80)!==Math.floor(cell.toS/80)){
    const [a,b]=cell.centers,dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)||1;
    for(const side of [-1,1]){
     const x=a[0]+dz/length*side*(cell.width*.5+1.15),z=a[2]-dx/length*side*(cell.width*.5+1.15),y=world.groundHeightAt(x,z);
     box(x,y+.42,z,.09,.84,.09,world.paintMaterial||materials.concrete);
     box(x,y+.72,z,.10,.12,.10,world.roadsideReflector||materials.concrete);
    }
   }
  }
  const landing=creekApproach(cell);
  for(const wall of vergeWalls(world,cell)){
   const stone=world.wallMaterial||materials.concrete;
   const gate=world.storyGate?.(cell,wall.side);
   if(gate){
    closedVergeGate(cell,wall,gate,stone,materials,quad,box);
    continue;
   }
   quad(wall.face,stone,false,null,null,null,null,cell);
   quad(wall.back,stone,false,null,null,null,null,cell);
   quad(wall.top,stone);
   quad(wall.start,stone);
   quad(wall.end,stone);
   if(landing||cell.arrival?.side===wall.side&&!cell.arrival.gravel){
    // Short precast coping stones follow the existing retaining wall.
    // Leave the joints open so the old masonry reads between the slabs.
    const [a,b,c,d]=wall.top;
    const on=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
    const edge=(t,side,h)=>{
     const v=on(on(a,c,t),on(b,d,t),side);
     v[1]+=h;return v;
    };
    for(let j=0;j<4;j++){
     const t=j/4+.003,u=(j+1)/4-.003,h=.073+(cell.index+j*3)%5*.003;
     const l=edge(t,-.103,h),r=edge(t,1.103,h),m=edge(u,-.103,h),n=edge(u,1.103,h);
     const e=edge(t,-.084,-.015),f=edge(t,1.084,-.015),g=edge(u,-.084,-.015),k=edge(u,1.084,-.015);
     quad([l,r,m,n],materials.concrete);
     for(const face of [[e,l,g,m],[f,r,k,n],[e,l,f,r],[g,m,k,n]])quad(face,materials.concrete);
    }
   }
  }
  const shelf=retainingFace(cell);
  if(shelf){
   const stone=world.wallMaterial||materials.concrete;
   quad(shelf.face,stone,false,null,null,null,null,cell);
   quad(shelf.lip,materials.concrete);
   quad(shelf.coping,materials.concrete);
   quad(shelf.bench,world.vergeMaterial||materials.gravel);
  }
  const valleyRail=cell.headland&&cell.structure==='ground';
  // Give the final few bends the same post spacing and beam thickness as
  // the county roads. Only the edges already marked for collision get rails.
  const localRail=!cell.county&&cell.structure==='ground'&&cell.rails?.some(Boolean);
  if(unpaved&&(cell.county||localRail)&&cell.structure==='ground'&&!cell.finish){
   railTrim(cell,false);
  }else if((cell.county||valleyRail||localRail)&&cell.structure!=='deck'){
   // Formed steel catches real headlight highlights instead of a flat black
   // ribbon. Keep the collision-shared barrier plane and traffic clearance.
   const steel=world.guardrailMaterial||materials.metal;
   // Two rolled flanges and a folded centre. All faces, brackets and legs
   // go into the existing metal batches with independent face normals.
   const profile=[[.045,.55],[-.042,.58],[-.048,.67],[.037,.76],[-.048,.85],[-.042,.94],[.045,.97],[.07,.95]];
   for(const side of [0,1])if(cell.rails?.[side]){
    const beam=cell.railPoints??points;
    const p=beam[side],q=beam[side+2],dx=q[0]-p[0],dz=q[2]-p[2],run=Math.hypot(dx,dz)||1,sign=side===0?1:-1;
    const nx=dz/run*sign,nz=-dx/run*sign,yaw=Math.atan2(dx,dz);
    const at=(p,[w,h])=>[p[0]+nx*w,p[1]+h,p[2]+nz*w];
    // Close a person-sized gap with a real gate, retaining the same
    // continuous collision plane for cars. The landing ends at the
    // surveyed bothy doorstep or below the shelter's first tread.
    const outer=cell.arrival?.side===side?cell.arrival:null;
    const cutA=outer?.a.walk ? .82 : 0,cutB=outer?.b.walk ? .82 : 0;
    const end=(a,b,cut)=>cut?a.map((v,i)=>v+(b[i]-v)*cut/run):a;
    const start=end(p,q,cutA),finish=end(q,p,cutB);
    for(let i=1;i<profile.length;i++)quad([at(start,profile[i-1]),at(start,profile[i]),at(finish,profile[i-1]),at(finish,profile[i])],steel);
    if(cutA){
     const {nx,nz,right:[x,y,z]}=outer.a,angle=Math.atan2(-nz,nx);
     const part=(out,h,t,w,height,length,mat)=>box(x+nx*out-nz*t,y+h,z+nz*out+nx*t,w,height,length,mat,angle);
     const path=outer.id==='crescent'?4.58:1.02;
     part(path*.5,-.21,0,path,.44,1.53,materials.concrete);
     for(const t of [-.79,.79])part(.025,.44,t,.20,1.42,.20,materials.wood);
     for(const h of [.24,.83])part(.035,h,0,.092,.096,1.4,materials.wood);
     for(let k=-4;k<=4;k++)part(-.025,.54,k*.151,.052,.84,.097,materials.wood);
     part(-.069,.79,.603,.041,.049,.38,materials.metal);
    }
    // Station-based spacing avoids double posts where two chunks meet.
    for(let s=Math.ceil(cell.fromS/4)*4;s<cell.toS;s+=4){
     const t=(s-cell.fromS)/(cell.toS-cell.fromS);
     if(t*run<cutA||(1-t)*run<cutB)continue;
     const x=p[0]+dx*t,y=p[1]+(q[1]-p[1])*t,z=p[2]+dz*t;
     const post=(w,h,l)=>[x+nx*w+dx/run*l,y+h,z+nz*w+dz/run*l];
     if(landing){
      // Cast shoes at the landings transfer the rail to the abutment.
      box(...post(.163,-.096,0),.35,.34,.43,materials.concrete,yaw);
      box(...post(.163,.09,0),.237,.04,.325,materials.metal,yaw);
      box(...post(.163,.519,0),.16,.855,.182,steel,yaw);
     }else for(const face of [[.10,-.065,.10,.065],[.10,.065,.23,.065],[.23,-.065,.10,-.065]]){
      const [a,b,c,d]=face;
      quad([post(a,-.13,b),post(a,.95,b),post(c,-.13,d),post(c,.95,d)],steel);
     }
     box(x+nx*.065,y+.76,z+nz*.065,.12,.115,.15,materials.metal,yaw);
     if(s%16===0){
      box(x+nx*.15,y+1.02,z+nz*.15,.135,.19,.048,materials.metal,yaw);
      box(x+nx*.15,y+1.028,z+nz*.15,.085,.107,.058,world.roadsideReflector||materials.concrete,yaw);
     }
    }
    if(cell.county&&!valleyRail)for(const dir of [-1,1]){
     const next=world.county.roadCell?.(cell.edge,cell.index+dir);
     if(next&&receivingCell(world,next).rails[side])continue;
     const end=dir<0?p:q;
     box(end[0]+nx*.11,end[1]+.77,end[2]+nz*.11,.26,.48,.20,materials.metal,yaw);
     box(end[0]+nx*.11,end[1]+.79,end[2]+nz*.11,.11,.19,.225,world.roadsideReflector||materials.concrete,yaw);
    }
   }
  }else for(const rail of deckRailQuads(cell))quad(rail,!rail.steel&&cell.county&&cell.structure==='deck'?materials.concrete:world.guardrailMaterial||materials.metal);
  if(!cell.county&&!valleyRail&&!localRail&&Math.floor(cell.fromS/8)!==Math.floor(cell.toS/8))for(const i of [0,1])if(cell.rails?.[i]??cell.structure==='deck'){const p=points[i];box(p[0],p[1]+.55,p[2],.09,1.1,.09,materials.metal);}
  const mainOverlap=cell.sharedMouth||cell.structure==='ground'&&(world.highwayActive?.(cell.center.z)??true)&&Math.abs(cell.center.x-world.roadCenter(cell.center.z))<world.roadHalfWidth(cell.center.z)+2;
  const atJunction=cell.crosstown?cell.role==='fork'||world.county.manifest.crosstown.centres.some(j=>Math.hypot(cell.center.x-j.x,cell.center.z-j.z)<(cell.laneLayout==='four-lane'?13:14)):junctions.some(n=>Math.abs(n.y+.055-cell.center.y)<.3&&Math.hypot(n.worldX-cell.center.x,n.worldZ-cell.center.z)<10);
  const atWorks=world.county?.districts.works.some(w=>w.road===cell.edge&&cell.station>=w.start&&cell.station<=w.start+w.length);
  if(cell.crosstown&&cell.role!=='fork'){
   const [a,b]=cell.centers,len=Math.hypot(b[0]-a[0],b[2]-a[2]),tx=(b[0]-a[0])/len,tz=(b[2]-a[2])/len;
   // Place transverse paint in the road chart, including at chunk boundaries.
   for(const j of world.county.manifest.crosstown.centres){
    if(Math.hypot(cell.center.x-j.x,cell.center.z-j.z)>18)continue;
    for(const side of [-1,1]){
     const avenue=cell.laneLayout==='four-lane',distance=avenue?10.7:12.5;
     const at=(j.x-a[0])*tx+(j.z-a[2])*tz+side*distance;
     if(at<0||at>=len)continue;
     const corner=(d,s)=>[a[0]+tx*(at+s)+tz*d,j.y+.074,a[2]+tz*(at+s)-tx*d];
     const stripe=(l,r,start,end)=>quad([corner(l,start),corner(r,start),corner(l,end),corner(r,end)],world.paintMaterial);
     if(avenue&&j.side===0)for(let d=-6.9;d<6.9;d+=1.04)stripe(d,d+.54,-1.42,1.42);
     if(!avenue)stripe(side<0?.18:-cell.width/2+.25,side<0?cell.width/2-.25:-.18,-.20,.20);
    }
   }
  }
  if(cell.outerMark!==undefined&&!unpaved&&!cell.finish&&!atWorks&&!cell.crossing){
   const side=cell.outerMark===0?1:-1;
   // Give the white line time to peel away from the county stripe. Clip
   // it against the same road polygons as the pavement below.
   const start=Math.max(0,(1.5-cell.fromS)/(cell.toS-cell.fromS));
   if(start<1)strip(cell,side*(cell.width/2-.22),.13,world.paintMaterial||materials.concrete,.025,false,start);
  }
  if(cell.role!=='return-apron'&&!mainOverlap&&!atJunction&&!atWorks&&!cell.finish&&!unpaved&&!cell.crossing){
   const urbanLocal=cell.county&&world.county.roads.get(cell.edge)?.urban&&cell.laneLayout!=='four-lane'&&cell.structure!=='deck';
   for(const side of [-1,1]){
    const index=side===1?0:1;
    if(urbanLocal||cell.edgePaint?.[index]===false&&cell.splitInside===undefined&&!cell.junctionArm)continue;
    const offset=side*(cell.width/2-(cell.structure==='deck'?.7:.22));
    const paint=world.paintMaterial||materials.concrete;
    if(cell.branchSide===index||cell.turnout?.parking&&cell.turnout.side===index||cell.arrival?.side===index&&cell.arrival.mouth){
     // One metre of worn edge paint every three metres across the opening.
     for(const [start,end] of laneDashes(cell.fromS*4,cell.toS*4))
      strip(cell,offset,.13,paint,.025,true,start,end);
     const divider=parkingDivider(cell);
     if(divider)quad(divider,paint,false,null,null,cell,divider);
    }else strip(cell,offset,.13,paint,.025,cell.structure!=='deck');
   }
   if(cell.county&&(cell.laneLayout==='four-lane'||cell.role==='highway'&&cell.width>=14)){
    for(const side of [-1,1]){strip(cell,side*.16,.10,world.centerPaintMaterial||world.paintMaterial||materials.concrete,.025);for(const [start,end] of laneDashes(cell.fromS,cell.toS))
      strip(cell,side*cell.width/4,.10,world.paintMaterial||materials.concrete,.025,false,start,end);}
    if(cell.laneLayout==='four-lane'&&Math.floor(cell.fromS/120)!==Math.floor(cell.toS/120)){
     const [a,b]=cell.centers,dx=b[0]-a[0],dz=b[2]-a[2],run=Math.hypot(dx,dz)||1,tx=dx/run,tz=dz/run;
     for(const direction of [-1,1])for(const lane of [1,3]){
      const offset=direction*cell.width*lane/8,
        p=(x,s)=>{const wx=a[0]+tz*(offset+x)+tx*s*direction,wz=a[2]-tx*(offset+x)+tz*s*direction;return [wx,countyRoadSurfaceAt(cell,wx,wz)+(cell.crosstown?.006:.026),wz];};
      quad([p(-.12,-2),p(.12,-2),p(-.12,.5),p(.12,.5)],world.paintMaterial||materials.concrete);
      quad([p(-.65,.3),p(.65,.3),p(0,1.6)],world.paintMaterial||materials.concrete);
     }
    }
   }else if(cell.splitInside!==undefined){
    // Leave the merge nose clear. Only the wider, two-way arms get a guide.
    if(cell.width>=7.5&&cell.fromS>14&&cell.toS<cell.roadLength-14)
     for(const [start,end] of laneDashes(cell.fromS,cell.toS))
      strip(cell,0,.105,world.paintMaterial||materials.concrete,.025,true,start,end);
   }else if(noPassingZone(cell)||cell.headland&&cell.role==='main'&&cell.station>94){
    for(const side of [-1,1])strip(cell,side*.16,.10,world.centerPaintMaterial||world.paintMaterial||materials.concrete,.025);
   }else if(cell.role!=='fork'&&cell.laneLayout!=='slip'&&cell.width>=7.5){
    const paint=cell.county&&!urbanLocal?world.centerPaintMaterial:world.paintMaterial;
    for(const [start,end] of laneDashes(cell.fromS,cell.toS))
     strip(cell,0,.105,paint||world.paintMaterial||materials.concrete,.025,false,start,end);
   }
  }
 }
 if(world.county)for(const mark of countyInterchangePaintForTile(world.county,ox,oz)){
  if(++work%16===0)yield;
  const points=mark.points.map(([x,y,z])=>{
   const onTrunk=world.highwayActive(z)&&Math.abs(x-world.roadCenter(z))<world.roadHalfWidth(z)+.2;
   const candidate=onTrunk?null:world.county.candidates(x,z).filter(q=>q.structure==='ground'&&q.distance<=q.width/2+.1).sort((a,b)=>(a.edge===mark.road?-1:0)-(b.edge===mark.road?-1:0))[0];
   return [x,(onTrunk?highwaySurfaceAt(world,x,z):candidate?.surfaceY??y+.055)+.029,z];
  });
  quad(points,world.paintMaterial||materials.concrete);
 }
 yield* buildCountyJunctionGuidance(world,ox,oz,add);
 for(const pier of world.county?.supportsNear(ox,oz,80,(x,z)=>world.groundHeightAt(x,z))||[])if(owns(pier)){
  const [hx,,hz]=pier.halfExtents,top=pier.y+pier.height/2;
  box(pier.x,pier.y,pier.z,hx*2,pier.height,hz*2,materials.concrete,pier.rotationY);
  if(pier.cap)box(pier.cap.x,pier.cap.y,pier.cap.z,...pier.cap.halfExtents.map(v=>v*2),materials.concrete,pier.rotationY);
  for(const d of [-pier.width*.3,0,pier.width*.3])box(pier.x+Math.cos(pier.rotationY)*d,top-.08,pier.z-Math.sin(pier.rotationY)*d,.65,.16,hz*1.5,materials.dark,pier.rotationY);
 }
 for(const p of world.authored().near(oz,80)){
  for(const pier of authoredRoadSupports(world,p))if(owns(pier)){box(pier.x,pier.y,pier.z,1.4,pier.height,1.8,materials.concrete,pier.rotationY);box(pier.x,pier.y+pier.height/2-.25,pier.z,Math.max(3.5,pier.width*.8),.5,1.8,materials.concrete,pier.rotationY);}
  const fixtures=journeyFixtures(p);
  for(const b of fixtures.boxes){if(++work%16===0)yield;const q=sitePoint(p,b.x,b.z);if(!owns(q))continue;if(b.material==='gravel'&&!b.solid&&b.h<.15){const g=createMuddyPullOff(world,q.x,q.z,b.w,b.d,ox,oz,p.angle+b.angle);add(g,world.terminalRoadMaterial);}else box(q.x,world.groundHeightAt(q.x,q.z)+b.y,q.z,b.w,b.h,b.d,materials[b.material],p.angle+b.angle);}
  for(const [i,t]of fixtures.trees.entries()){const q=sitePoint(p,t.x,t.z);if(!owns(q))continue;group.userData.trees||=[];group.userData.trees.push({id:p.id+':orchard:'+i,wx:q.x,wz:q.z,x:q.x-ox,z:q.z-oz,y:world.groundHeightAt(q.x,q.z)-.03,scale:t.scale,rotation:i*2.37,conifers:t.conifers,forest:.5});}
  for(const {a,b} of fixtures.wires){
   const centre=sitePoint(p,(a.x+b.x)*.5,(a.z+b.z)*.5);
   if(!owns(centre))continue;
   const from=wireAnchor(world,p,a),to=wireAnchor(world,p,b);
   for(const offset of [-.95,0,.95]){
    // A continuous tube per conductor, batched with the other roadside steel.
    // Twelve separate capped cylinders per conductor left visible joints.
    const curve=wireCurve(from,to,offset,ox,oz);
    add(new THREE.TubeGeometry(curve,12,.023,3,false),materials.metal);
    yield;
   }
  }
  for(const l of fixtures.lights){const q=sitePoint(p,l.x,l.z);if(!owns(q))continue;registerPracticalLights(group,{position:new THREE.Vector3(),rotation:{y:0},userData:{practicalLights:[{kind:'porch',position:[q.x,world.groundHeightAt(q.x,q.z)+l.y,q.z],target:[q.x,.06+world.groundHeightAt(q.x,q.z),q.z],power:1400,range:25,angle:1.1,color:0xffd3a2}]}},{id:p.id+':street',x:0,y:0,z:0,angle:0});}
  const u=p.journey.underpass;if(u&&owns(u)){for(const b of journeyFixtureColliders(world,p).filter(b=>b.id.includes(':abutment:')||b.id.endsWith(':roof')))box(b.x,b.y,b.z,...b.halfExtents.map(v=>v*2),materials.concrete);}
 }
 // Merge with the parent road, including on mobile. No extra material
 // slot, sampler, shadow draw or change to the dry asphalt path.
 for(const [material,bed] of aggregate){
   const chips=bed.mesh();if(chips)add(chips,material);
 }
 for(const [material,batch] of plain){
  yield;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2));
  if(batch.colors)g.setAttribute('color',new THREE.Float32BufferAttribute(batch.colors,3));
  if(batch.road)g.setAttribute('surfaceRoad',new THREE.Float32BufferAttribute(batch.road,2));
  g.setIndex(batch.index);
  g.computeVertexNormals();
  if(batch.reverse)g.setIndex(batch.index.concat(batch.reverse));
  add(g,material);
 }
 for(const [material,gs]of batches){yield;const geometry=gs.length===1?gs[0]:mergeGeometries(gs,false);if(material===world.paintMaterial||material===world.centerPaintMaterial)markingBounds(geometry);if(gs.length>1)gs.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
}

export function createAuthoredWayfinding(world){
 const textures=[],materials=[],cache=new Map();
 world.terminalRoadMaterial=createRoadFinishMaterial(world);materials.push(world.terminalRoadMaterial);
 world.journeyGravel=new MeshStandardNodeMaterial({map:world.gravelTexture,bumpMap:world.gravelTexture,bumpScale:.045,color:0xb8b6a9,roughness:.92});configureValleyTrack(world.journeyGravel,world.surfaceUniforms?.surfaceWetness,{soilMap:world.botanicalSoilTexture||world.forestTexture,edgeMap:world.botanicalSoilTexture||world.forestTexture});materials.push(world.journeyGravel);
 world.journeyDirt=new MeshStandardNodeMaterial({map:world.forestTexture,bumpMap:world.forestTexture,bumpScale:.065,color:0x9b8b72,roughness:.94});configureValleyTrack(world.journeyDirt,world.surfaceUniforms?.surfaceWetness,{dirt:true,soilMap:world.botanicalSoilTexture||world.forestTexture,edgeMap:world.botanicalSoilTexture||world.forestTexture});materials.push(world.journeyDirt);

 function signMaterial(plan,map=false,trail=false,origin=null,reverse=false,side=plan.side,label=plan.journey.label,content=null){
  // Repeated way-out plates share a print even on opposite board faces.
  const key=content?(plan.id.startsWith('county:')?'county:'+!!plan.signSpec?.highway+':'+!!plan.signSpec?.cinema:plan.id)+':face:'+JSON.stringify(content):plan.id+map+trail+reverse+side+label;if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas'),scale=plan.signSpec?.highway?2:1;canvas.width=map?1024:512*scale;canvas.height=map?768:224*scale;const c=canvas.getContext('2d'),w=canvas.width/scale,h=canvas.height/scale;c.scale(scale,scale);
  if(map)drawSurveyMap(c,world,plan,origin);
  else if(content?.restricted){
   c.fillStyle='#c5c7bd';c.fillRect(0,0,w,h);c.strokeStyle='#3d4645';c.lineWidth=5;c.strokeRect(6,6,w-12,h-12);
   c.fillStyle='#8b302b';c.beginPath();c.ellipse(w*.5,h*.35,w*.15,h*.28,0,0,Math.PI*2);c.fill();c.fillStyle='#e8e5d7';c.fillRect(w*.39,h*.30,w*.22,h*.10);
   c.fillStyle='#202a2b';c.textAlign='center';c.font='bold 34px Arial';c.fillText('NO ENTRY',w*.5,h*.78,w*.88);c.font='20px Arial';c.fillText('ONCOMING TRAFFIC',w*.5,h*.93,w*.88);c.textAlign='left';weatherSignPrint(c,w,h,Math.round(plan.routeZ));
  }else if(content?.fingerpost){
   // At a distance even the dark end of the board must indicate the turn.
   const left=content.arrow==='←',x=left?184:23;
   c.fillStyle='#dbd6bd';c.fillRect(0,0,w,h);
   c.fillStyle=c.strokeStyle='#253630';c.lineWidth=6;c.strokeRect(7,7,w-14,h-14);
   if(plan.id==='keeper_pier'){
    c.font='bold 58px Arial';c.fillText('MERE LANTERN',x,70,305);
    c.font='bold 66px Arial';c.fillText('LIGHTHOUSE',x,134,305);
    c.font='bold 38px Arial';c.fillText(content.footer,x,189,305);
   }else{
    c.font='bold 59px Arial';c.fillText(content.title,x,102,305);
    c.font='38px Arial';c.fillText(content.footer,x,168,305);
   }
   drawWayfindingArrow(c,content.arrow,left?97:415,112,146);
   weatherSignPrint(c,w,h,Math.round(plan.routeZ));
  }else if(content&&plan.signSpec?.cinema){
   // The old field signs are porcelain enamel. Two lines of dark type on
   // bone white read in the rain without an emissive face or extra lamp.
   c.fillStyle='#ddd6bd';c.fillRect(0,0,w,h);c.fillStyle=c.strokeStyle='#1c302d';
   c.lineWidth=6;c.strokeRect(8,8,w-16,h-16);
   if(content.arrow){
    c.font='bold 94px Arial';c.fillText(content.title.toUpperCase(),26,113,336);
    drawWayfindingArrow(c,content.arrow,432,97,114);
    c.font='bold 46px Arial';c.fillText(content.subtitle,28,187,456);
   }else{
    c.textAlign='center';c.font='bold 148px Arial';c.fillText('P',256,135);
    c.font='bold 47px Arial';c.fillText(content.subtitle,256,195,460);
   }
   c.textAlign='left';weatherSignPrint(c,w,h,Math.round(plan.routeZ));
  }else if(content?.localTurn){
   c.fillStyle='#26393b';c.fillRect(0,0,w,h);c.strokeStyle='#9ba69e';c.lineWidth=3;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#e1dcc3';
   c.font='bold 46px Arial';c.fillText(content.title.toUpperCase(),23,58,365);
   drawWayfindingArrow(c,content.arrow,449,54,67);
   c.font='bold 30px Arial';c.fillText(content.subtitle,23,101,416);
   c.fillStyle='#dbd6bd';c.fillRect(13,117,w-26,94);c.fillStyle='#253630';
   c.font='bold 70px Arial';c.fillText(content.localTurn,23,189,348);
   drawWayfindingArrow(c,'↗',436,165,100);
   weatherSignPrint(c,w,h,Math.round(plan.routeZ));
  }else if(content&&plan.signSpec?.highway){
   const print=COUNTY_GUIDE_PRINT;
   c.fillStyle='#183332';c.fillRect(0,0,w,h);c.strokeStyle='#d1d9cc';c.lineWidth=3.5;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#f6f4de';
   c.font=`bold ${print.titleFont}px Arial`;c.fillText(countyGuideTitle(content.title),22,print.titleBaseline,468);
   c.font=`bold ${plan.signSpec.advance?print.advanceFont:print.exitFont}px Arial`;c.fillText(content.subtitle,22,print.exitBaseline,370);
   drawWayfindingArrow(c,content.arrow,449,157,100);
   weatherSignPrint(c,w,h,Math.round(plan.routeZ));
  }else if(content){
   c.fillStyle='#26393b';c.fillRect(0,0,w,h);c.strokeStyle='#9ba69e';c.lineWidth=3;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#e1dcc3';
   c.font='bold 40px Arial';c.fillText(content.title.toUpperCase(),23,67,368);c.font='bold 32px Arial';c.fillText(content.subtitle,23,127,466);
   c.font='21px monospace';c.fillText(content.footer,23,183,466);drawWayfindingArrow(c,content.arrow,449,54,67);
   weatherSignPrint(c,w,h,Math.round(plan.routeZ));
  }else{
   c.fillStyle='#263f40';c.fillRect(0,0,w,h);c.strokeStyle='#a6b0a0';c.lineWidth=3;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#e1dcc3';
   c.font='bold 63px monospace';c.fillText(plan.mapCode,24,79);c.font='bold 29px Georgia';c.fillText(trail?(reverse?'RETURN TO MAIN APPROACH':label):plan.name,24,131,462);
   c.font='24px monospace';c.fillText(trail?(reverse?plan.journey.label:'OPTIONAL TURNOFF'):`${plan.journey.label.toUpperCase()} ${plan.approachLength} M`,24,181,462);
   drawWayfindingArrow(c,trail?'↑':side*(reverse?-1:1)>0?'→':'←',449,60,67);weatherSignPrint(c,w,h,Math.round(plan.routeZ));
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;textures.push(texture);
  const material=new MeshStandardNodeMaterial({map:texture,roughness:.8,metalness:.04});materials.push(material);configureMaterialRelief(material,'print',world.surfaceUniforms?.surfaceWetness);cache.set(key,material);return material;
 }
 function populate(group,ox,oz){
  const owns=(x,z)=>Math.floor((x+32)/64)===Math.round(ox/64)&&Math.floor((z+32)/64)===Math.round(oz/64);
  const board=(p,x,z,map=false,heading=0,trail=false,force=false,side=p.side,label=p.journey.label,faces=null)=>{
   if(!force&&!owns(x,z))return;
   const spec=p.signSpec||{},y=world.groundHeightAt(x,z),w=spec.width??(map?3.4:trail?1.6:2.4),h=spec.height??(map?2.55:trail?.70:1.05),center=spec.center??(map?2.6:2.2);
   // Hardware ends below the printed rectangle. Explicit front/back faces keep
   // lettering readable, and invert the entry arrow for the return journey.
   for(const reverse of [false,true]){
    if(reverse&&spec.oneSided)continue;
    const g=wornSignFace(w,h,Math.round(p.routeZ)),sign=new THREE.Mesh(g,signMaterial(p,map,trail,{x,z},!map&&reverse,side,label,faces?.[reverse?1:0]));
    const facing=heading+(reverse?Math.PI:0);sign.rotation.y=facing;sign.position.set(x-ox+Math.sin(facing)*.05,y+center,z-oz+Math.cos(facing)*.05);group.add(sign);group.userData.ownedGeometries.push(g);
   }
   const backing=new THREE.BoxGeometry(w+.06,h+.06,.075);backing.rotateY(heading);backing.translate(x-ox,y+center,z-oz);group.add(new THREE.Mesh(backing,world.roadsideMetal));group.userData.ownedGeometries.push(backing);
   const bent=new THREE.BoxGeometry(w*.23,.055,.09);bent.rotateZ(.13);bent.translate(w*.35,-h/2-.035,0);bent.rotateY(heading);bent.translate(x-ox,y+center,z-oz);group.add(new THREE.Mesh(bent,world.roadsideMetal));group.userData.ownedGeometries.push(bent);
   const postHeight=center-h/2-.02;
   for(const dx of map||w>3?[-w*.34,w*.34]:[0]){const post=new THREE.CylinderGeometry(spec.highway?.085:.055,spec.highway?.105:.07,postHeight,6);post.translate(x-ox+Math.cos(heading)*dx,y+postHeight/2,z-oz-Math.sin(heading)*dx);group.add(new THREE.Mesh(post,world.roadsideMetal));group.userData.ownedGeometries.push(post);}
   if(spec.highway){
    // One small, grounded face-wash fixture. It joins the existing fixed light
    // pool; the sign itself remains an ordinary lit PBR surface, never emissive.
    const nx=Math.sin(heading),nz=Math.cos(heading),top=y+center+h/2+.12;
    for(const [distance,width,height,depth,material]of [[.52,.065,.065,1.05,world.roadsideMetal],[1.05,.48,.12,.24,world.roadsideMetal],[1.05,.37,.018,.17,world.roadsideLamp]]){
     const fixture=new THREE.BoxGeometry(width,height,depth);fixture.rotateY(heading);fixture.translate(x-ox+nx*distance,top-(material===world.roadsideLamp?.065:0),z-oz+nz*distance);group.add(new THREE.Mesh(fixture,material));group.userData.ownedGeometries.push(fixture);
    }
    registerPracticalLights(group,{userData:{practicalLights:[{kind:'sign',position:[x+nx*1.05,top-.065,z+nz*1.05],target:[x+nx*.06,y+center-.25,z+nz*.06],power:18,range:7,angle:1.25,penumbra:.65,color:0xe7e4d8}]}},{id:p.id+':guide-wash',x:0,y:0,z:0,angle:0});
   }

  };
  if(world.county)for(const sign of world.storySigns?.()??countySigns(world.county))if(owns(sign.x,sign.z)){
   const p={id:'county:'+sign.id,routeZ:sign.routeZ||0,side:1,journey:{label:'County road'},signSpec:{...sign,oneSided:!!(sign.oneSided||sign.highway||sign.restricted)}};
   const face={title:sign.title,subtitle:sign.subtitle,footer:sign.footer??'MERE COUNTY',arrow:sign.arrow,restricted:!!sign.restricted,fingerpost:sign.fingerpost};
   const back=sign.reverseTurn?{...face,localTurn:sign.reverseTurn}:face;
   board(p,sign.x,sign.z,false,sign.heading,false,true,1,'County road',[face,back]);
  }
  for(const p of world.authored().near(oz,240)){
   const poster=surveyPoster(p);
   if(poster&&owns(poster.x,poster.z))addSurveyPoster(world,group,ox,oz,poster,cache,textures,materials);
   for(const sign of journeyWayfinding(world,p))board(p,sign.x,sign.z,false,sign.heading,false,false,p.side,p.journey.label,sign.faces);
  }
  for(const clue of world.authored().cluesNear(oz,70)){
   if(!owns(clue.x,clue.z))continue;
   const p=world.authored().plan(clue.siteId);
   if(clue.kind==='map'){
    const pose=mapBoardPose(clue);board(p,pose.x,pose.z,true,pose.heading,false,true);
    const g=createMuddyPullOff(world,clue.x,clue.z,13,24,ox,oz);
    const mesh=new THREE.Mesh(g,world.terminalRoadMaterial);mesh.name='Muddy map pull-off';mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);
   }
   else{
    const root=world.authoredRenderer.buildBillboard(clue);root.position.set(clue.x-ox,world.groundHeightAt(clue.x,clue.z),clue.z-oz);root.rotation.y=clue.angle;group.add(root);registerPracticalLights(group,root,{...clue,y:world.groundHeightAt(clue.x,clue.z)});
   }
   (group.userData.surveyClues||=[]).push({id:clue.id,siteId:clue.siteId,kind:clue.kind,x:clue.x,z:clue.z});
  }
 }
 return {populate,dispose(){textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());}};
}

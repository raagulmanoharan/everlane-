import {countySigns} from './county-wayfinding.js';
import {buildCountyStreets} from './county-streets.js';
import {configureMaterialRelief} from './material-relief.js';
import {configureValleyTrack} from './sad-hill-materials.js';
import {pavementTriangles} from './road-paving.js';
import {registerPracticalLights} from './night-lighting.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {weatherSignPrint,wornSignFace} from './sign-wear.js';
import {drawSurveyMap} from './survey-wayfinding.js';
import {journeyWayfinding} from './journey-wayfinding.js';
import {sitePoint} from './authored-sites.js';
import {journeyFixtures,journeyFixtureColliders} from './journey-fixtures.js';
import {authoredRoadCellsForTile,authoredRoadSupports,deckRailQuads} from './authored-road-surfaces.js';
import {createRoadFinishMaterial,createMuddyPullOff} from './road-finish-material.js';
import {mapBoardPose} from './sign-orientation.js';

// Batches only the segments owned by this tile. Every road has shared endpoints.
export function* buildAuthoredApproaches(world,group,ox,oz){
 yield* buildCountyStreets(world,group,ox,oz);
 let work=0;
 const batches=new Map(),owns=q=>Math.floor((q.x+32)/64)===Math.round(ox/64)&&Math.floor((q.z+32)/64)===Math.round(oz/64);
 const materials={asphalt:world.pavements.asphalt,concrete:world.pavements.concrete,gravel:world.journeyGravel||world.vergeMaterial,metal:world.roadsideMetal,lamp:world.roadsideLamp,wood:world.buildingKit?.wood||world.roadsideMetal,brick:world.buildingKit?.brick||world.pavements.concrete,glass:world.buildingKit?.dark||world.roadsideMetal,blue:world.buildingKit?.trim||world.roadsideMetal,dark:world.buildingKit?.dark||world.roadsideMetal};
 const add=(g,m)=>{if(m===world.journeyGravel&&!g.hasAttribute('trackDistance')){const values=new Float32Array(g.attributes.position.count*2);for(let i=1;i<values.length;i+=2)values[i]=1000;g.setAttribute('trackDistance',new THREE.BufferAttribute(values,2));}if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);};
 const box=(x,y,z,w,h,d,m,angle=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x-ox,y,z-oz);add(g,m);};
 const quad=(points,material,underside=false,finishCell=null,trackCell=null)=>{
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flatMap(([x,y,z])=>[x-ox,y,z-oz]),3));
  const crossY=(points[1][2]-points[0][2])*(points[2][0]-points[0][0])-(points[1][0]-points[0][0])*(points[2][2]-points[0][2]);
  const flip=(crossY<0)!==underside,front=points.length===3?(flip?[0,2,1]:[0,1,2]):flip?[0,2,1,2,3,1]:[0,1,2,2,1,3];
  g.setAttribute('uv',new THREE.Float32BufferAttribute(points.flatMap(([x,,z])=>[x/3.8,z/3.8]),2));g.setIndex(front);g.computeVertexNormals();
  if(finishCell){const [a,b]=finishCell.centers,dx=b[0]-a[0],dz=b[2]-a[2],den=dx*dx+dz*dz||1;
   g.setAttribute('roadFinish',new THREE.Float32BufferAttribute(points.flatMap(([x,,z])=>{const t=THREE.MathUtils.clamp(((x-a[0])*dx+(z-a[2])*dz)/den,0,1);return finishCell.finish[0].map((v,i)=>v+(finishCell.finish[1][i]-v)*t);}),2));
  }
  if(trackCell){const [a,b]=trackCell.centers,dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)||1;
   // The gravel mouth reaches the highway cut. Wear tapers in gradually after
   // the junction rather than leaving a ragged gap across the entry seam.
   const highwayGap=Math.abs(trackCell.center.x-world.roadCenter(trackCell.center.z))-world.roadHalfWidth(trackCell.center.z);
   const mouth=['main','exit'].includes(trackCell.role)?Math.max(0,1-Math.max(0,highwayGap)/14)*1.05:0;
   g.setAttribute('trackDistance',new THREE.Float32BufferAttribute(points.flatMap(([x,,z])=>[((x-a[0])*dz-(z-a[2])*dx)/length,trackCell.width/2+mouth]),2));
  }
  if(Math.abs(crossY)<1e-5)g.setIndex([...front,...front.slice().reverse()]);
  add(g,material);
 };
 const strip=(cell,offset,width,material,raise=.02)=>{
  const points=[];for(let i=0;i<2;i++){const a=cell.points[i*2],b=cell.points[i*2+1],half=cell.width/2;for(const d of [offset-width/2,offset+width/2]){const t=.5-d/(half*2);points.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+raise,a[2]+(b[2]-a[2])*t]);}}
  for(const face of cell.pavementCuts?pavementTriangles(cell,points,{weld:false}):[points])quad(face,material);
 };
 const junctions=[...world.authored().near(oz,90).flatMap(p=>(p.journey.nodes||[]).filter(n=>n.kind==='junction'||n.kind==='campus')),...(world.county?.junctionNodes||[]).filter(n=>Math.abs(n.x-ox)<90&&Math.abs(n.z-oz)<90).map(n=>({...n,worldX:n.x,worldZ:n.z}))];
 for(const cell of authoredRoadCellsForTile(world,ox,oz)){
  if(++work%16===0)yield;
  const {points}=cell;
  const unpaved=cell.surface==='gravel'||cell.surface==='dirt';
  for(const face of cell.pavement||[points])quad(face,cell.finish?world.terminalRoadMaterial:cell.surface==='dirt'&&world.journeyDirt?world.journeyDirt:unpaved?materials.gravel:world.branchMaterial||world.roadMaterial||materials.asphalt,false,cell.finish?cell:null,unpaved&&!cell.finish?cell:null);
  if(cell.structure==='deck'){
   const bottom=points.map(([x,y,z])=>[x,y-cell.deckThickness,z]);quad(bottom,materials.concrete,true);
   for(const [a,b]of [[0,2],[1,3]])quad([points[a],bottom[a],points[b],bottom[b]],materials.concrete);
  }else if(!unpaved){
   // Narrow grounded shoulders retain the road's designed grade. World-space
   // UVs and a shared pavement material carry the highway into the campus.
   for(const side of [-1,1])strip(cell,side*(cell.width/2+.45),.9,world.vergeMaterial||materials.gravel,-.025);
  }
  for(const rail of deckRailQuads(cell))quad(rail,world.guardrailMaterial||materials.metal);
  if(Math.floor(cell.fromS/8)!==Math.floor(cell.toS/8))for(const i of [0,1])if(cell.rails?.[i]??cell.structure==='deck'){const p=points[i];box(p[0],p[1]+.55,p[2],.09,1.1,.09,materials.metal);}
  const mainOverlap=cell.structure==='ground'&&(world.highwayActive?.(cell.center.z)??true)&&Math.abs(cell.center.x-world.roadCenter(cell.center.z))<world.roadHalfWidth(cell.center.z)+2;
  const atJunction=junctions.some(n=>Math.abs(n.y+.055-cell.center.y)<.3&&Math.hypot(n.worldX-cell.center.x,n.worldZ-cell.center.z)<10);
  const atWorks=world.county?.districts.works.some(w=>w.road===cell.edge&&cell.station>=w.start&&cell.station<=w.start+w.length);
  if(!mainOverlap&&!atJunction&&!atWorks&&!cell.finish&&!unpaved){
   for(const side of [-1,1])strip(cell,side*(cell.width/2-.22),.10,world.paintMaterial||materials.concrete);
   if(cell.county&&cell.role==='highway'&&cell.width>=14){
    for(const side of [-1,1]){strip(cell,side*.16,.10,world.centerPaintMaterial||world.paintMaterial||materials.concrete,.025);if(Math.floor(cell.station/7)%2===0)strip(cell,side*cell.width/4,.10,world.paintMaterial||materials.concrete,.025);}
   }else if(cell.width>=7.5&&Math.floor(cell.station/7)%2===0)strip(cell,0,.09,world.paintMaterial||materials.concrete,.025);
  }
 }
 for(const pier of world.county?.supportsNear(ox,oz,80,(x,z)=>world.groundHeightAt(x,z))||[])if(owns(pier)){const [hx,,hz]=pier.halfExtents,cap=Math.min(1.2,.5+pier.height*.016);box(pier.x,pier.y,pier.z,hx*2,pier.height,hz*2,materials.concrete,pier.rotationY);box(pier.x,pier.y+pier.height/2-cap/2,pier.z,Math.max(3.5,pier.width*.8),cap,hz*2,materials.concrete,pier.rotationY);}
 for(const p of world.authored().near(oz,80)){
  for(const pier of authoredRoadSupports(world,p))if(owns(pier)){box(pier.x,pier.y,pier.z,1.4,pier.height,1.8,materials.concrete,pier.rotationY);box(pier.x,pier.y+pier.height/2-.25,pier.z,Math.max(3.5,pier.width*.8),.5,1.8,materials.concrete,pier.rotationY);}
  const fixtures=journeyFixtures(p);
  for(const b of fixtures.boxes){if(++work%16===0)yield;const q=sitePoint(p,b.x,b.z);if(!owns(q))continue;if(b.material==='gravel'&&!b.solid&&b.h<.15){const g=createMuddyPullOff(world,q.x,q.z,b.w,b.d,ox,oz,p.angle+b.angle);add(g,world.terminalRoadMaterial);}else box(q.x,world.groundHeightAt(q.x,q.z)+b.y,q.z,b.w,b.h,b.d,materials[b.material],p.angle+b.angle);}
  for(const [i,t]of fixtures.trees.entries()){const q=sitePoint(p,t.x,t.z);if(!owns(q))continue;group.userData.trees||=[];group.userData.trees.push({id:p.id+':orchard:'+i,wx:q.x,wz:q.z,x:q.x-ox,z:q.z-oz,y:world.groundHeightAt(q.x,q.z)-.03,scale:t.scale,rotation:i*2.37,conifers:t.conifers,forest:.5});}
  for(const wire of fixtures.wires){yield;const a=sitePoint(p,wire.a.x,wire.a.z),b=sitePoint(p,wire.b.x,wire.b.z);if(!owns(a))continue;const ay=world.groundHeightAt(a.x,a.z)+6.6,by=world.groundHeightAt(b.x,b.z)+6.6;for(const offset of [-.9,0,.9])for(let i=0;i<12;i++){const t=i/12,u=(i+1)/12,v0=new THREE.Vector3(a.x+(b.x-a.x)*t-ox,ay+(by-ay)*t-Math.sin(t*Math.PI)*1.1,a.z+(b.z-a.z)*t-oz+offset),v1=new THREE.Vector3(a.x+(b.x-a.x)*u-ox,ay+(by-ay)*u-Math.sin(u*Math.PI)*1.1,a.z+(b.z-a.z)*u-oz+offset),g=new THREE.CylinderGeometry(.023,.023,v0.distanceTo(v1),3);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v1.clone().sub(v0).normalize()));g.translate(...v0.add(v1).multiplyScalar(.5).toArray());add(g,materials.metal);}}
  for(const l of fixtures.lights){const q=sitePoint(p,l.x,l.z);if(!owns(q))continue;registerPracticalLights(group,{position:new THREE.Vector3(),rotation:{y:0},userData:{practicalLights:[{kind:'porch',position:[q.x,world.groundHeightAt(q.x,q.z)+l.y,q.z],target:[q.x,.06+world.groundHeightAt(q.x,q.z),q.z],power:1400,range:25,angle:1.1,color:0xffd3a2}]}},{id:p.id+':street',x:0,y:0,z:0,angle:0});}
  const u=p.journey.underpass;if(u&&owns(u)){for(const b of journeyFixtureColliders(world,p).filter(b=>b.id.includes(':abutment:')||b.id.endsWith(':roof')))box(b.x,b.y,b.z,...b.halfExtents.map(v=>v*2),materials.concrete);}
 }
 for(const [material,gs]of batches){yield;const geometry=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
}

export function createAuthoredWayfinding(world){
 const textures=[],materials=[],cache=new Map();
 world.terminalRoadMaterial=createRoadFinishMaterial(world);materials.push(world.terminalRoadMaterial);
 world.journeyGravel=new THREE.MeshStandardMaterial({map:world.gravelTexture,bumpMap:world.gravelTexture,bumpScale:.045,color:0xb8b6a9,roughness:.92});configureValleyTrack(world.journeyGravel,world.surfaceUniforms?.surfaceWetness);materials.push(world.journeyGravel);
 world.journeyDirt=new THREE.MeshStandardMaterial({map:world.forestTexture,bumpMap:world.forestTexture,bumpScale:.065,color:0x9b8b72,roughness:.94});configureValleyTrack(world.journeyDirt,world.surfaceUniforms?.surfaceWetness,{dirt:true});materials.push(world.journeyDirt);

 function signMaterial(plan,map=false,trail=false,origin=null,reverse=false,side=plan.side,label=plan.journey.label,content=null){
  // Repeated way-out plates share a print even on opposite board faces.
  const key=content?plan.id+':face:'+JSON.stringify(content):plan.id+map+trail+reverse+side+label;if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas');canvas.width=map?1024:512;canvas.height=map?768:224;const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  if(map)drawSurveyMap(c,world,plan,origin);
  else if(content){
   c.fillStyle='#26393b';c.fillRect(0,0,w,h);c.strokeStyle='#9ba69e';c.lineWidth=3;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#e1dcc3';
   c.font='bold 38px Arial';c.fillText(content.title,23,67,368);c.font='bold 30px Arial';c.fillText(content.subtitle,23,127,466);
   c.font='21px monospace';c.fillText(content.footer,23,183,466);c.font='bold 76px Arial';c.fillText(content.arrow,407,81);
   weatherSignPrint(c,w,h,Math.round(plan.routeZ));
  }else{
   c.fillStyle='#263f40';c.fillRect(0,0,w,h);c.strokeStyle='#a6b0a0';c.lineWidth=3;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#e1dcc3';
   c.font='bold 63px monospace';c.fillText(plan.mapCode,24,79);c.font='bold 29px Georgia';c.fillText(trail?(reverse?'RETURN TO MAIN APPROACH':label):plan.name,24,131,462);
   c.font='24px monospace';c.fillText(trail?(reverse?plan.journey.label:'OPTIONAL TURNOFF'):`${plan.journey.label.toUpperCase()} ${plan.approachLength} M`,24,181,462);
   c.font='bold 74px Arial';c.fillText(trail?'↑':side*(reverse?-1:1)>0?'→':'←',407,87);weatherSignPrint(c,w,h,Math.round(plan.routeZ));
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;textures.push(texture);
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:.8,metalness:.04});materials.push(material);configureMaterialRelief(material,'print',world.surfaceUniforms?.surfaceWetness);cache.set(key,material);return material;
 }
 function populate(group,ox,oz){
  const owns=(x,z)=>Math.floor((x+32)/64)===Math.round(ox/64)&&Math.floor((z+32)/64)===Math.round(oz/64);
  const board=(p,x,z,map=false,heading=0,trail=false,force=false,side=p.side,label=p.journey.label,faces=null)=>{
   if(!force&&!owns(x,z))return;
   const y=world.groundHeightAt(x,z),w=map?3.4:trail?1.6:2.4,h=map?2.55:trail?.70:1.05,center=map?2.6:2.2;
   // Hardware ends below the printed rectangle. Explicit front/back faces keep
   // lettering readable, and invert the entry arrow for the return journey.
   for(const reverse of [false,true]){
    const g=wornSignFace(w,h,Math.round(p.routeZ)),sign=new THREE.Mesh(g,signMaterial(p,map,trail,{x,z},!map&&reverse,side,label,faces?.[reverse?1:0]));
    const facing=heading+(reverse?Math.PI:0);sign.rotation.y=facing;sign.position.set(x-ox+Math.sin(facing)*.05,y+center,z-oz+Math.cos(facing)*.05);group.add(sign);group.userData.ownedGeometries.push(g);
   }
   const backing=new THREE.BoxGeometry(w+.06,h+.06,.075);backing.rotateY(heading);backing.translate(x-ox,y+center,z-oz);group.add(new THREE.Mesh(backing,world.roadsideMetal));group.userData.ownedGeometries.push(backing);
   const bent=new THREE.BoxGeometry(w*.23,.055,.09);bent.rotateZ(.13);bent.translate(w*.35,-h/2-.035,0);bent.rotateY(heading);bent.translate(x-ox,y+center,z-oz);group.add(new THREE.Mesh(bent,world.roadsideMetal));group.userData.ownedGeometries.push(bent);
   const postHeight=center-h/2-.02;
   for(const dx of map?[-w*.38,w*.38]:[0]){const post=new THREE.CylinderGeometry(.055,.07,postHeight,6);post.translate(x-ox+Math.cos(heading)*dx,y+postHeight/2,z-oz-Math.sin(heading)*dx);group.add(new THREE.Mesh(post,world.roadsideMetal));group.userData.ownedGeometries.push(post);}

  };
  if(world.county)for(const sign of countySigns(world.county))if(owns(sign.x,sign.z)){
   const p={id:'county:'+sign.title,routeZ:0,side:1,journey:{label:'County road'}};
   const face={title:sign.title,subtitle:sign.subtitle,footer:'MERE COUNTY',arrow:sign.arrow};
   board(p,sign.x,sign.z,false,sign.heading,false,true,1,'County road',[face,face]);
  }
  for(const p of world.authored().near(oz,240)){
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

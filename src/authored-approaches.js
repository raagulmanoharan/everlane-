import {registerPracticalLights} from './night-lighting.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sitePoint} from './authored-sites.js';
import {sampleJourney} from './authored-journeys.js';
import {journeyFixtures,journeyFixtureColliders} from './journey-fixtures.js';

// Batches only the segments owned by this tile. Every road has shared endpoints.
export function* buildAuthoredApproaches(world,group,ox,oz){
 let work=0;
 const batches=new Map(),owns=q=>Math.floor((q.x+32)/64)===Math.round(ox/64)&&Math.floor((q.z+32)/64)===Math.round(oz/64);
 const materials={asphalt:world.pavements.asphalt,concrete:world.pavements.concrete,gravel:world.journeyGravel||world.vergeMaterial,metal:world.roadsideMetal,lamp:world.roadsideLamp,wood:world.buildingKit?.wood||world.roadsideMetal,brick:world.buildingKit?.brick||world.pavements.concrete,glass:world.buildingKit?.dark||world.roadsideMetal,blue:world.buildingKit?.trim||world.roadsideMetal,dark:world.buildingKit?.dark||world.roadsideMetal};
 const add=(g,m)=>{if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);};
 const box=(x,y,z,w,h,d,m,angle=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x-ox,y,z-oz);add(g,m);};
 for(const p of world.authored().near(oz,80)){
  for(const e of p.journey.edges){const pts=e.points;for(let i=1;i<pts.length;i++){
   if(++work%16===0)yield;
   const a=pts[i-1],b=pts[i],mid=sitePoint(p,(a.x+b.x)/2,(a.z+b.z)/2);if(!owns(mid))continue;
   const tangent=k=>{const left=pts[Math.max(0,k-1)],right=pts[Math.min(pts.length-1,k+1)],d=Math.hypot(right.x-left.x,right.z-left.z)||1;return{x:(right.x-left.x)/d,z:(right.z-left.z)/d};};
   const positions=[],uv=[],normals=[],indices=[],across=Math.ceil(e.width/2);
   for(const [q,k]of [[a,i-1],[b,i]]){
    const t=tangent(k),left=pts[Math.max(0,k-1)],right=pts[Math.min(pts.length-1,k+1)],dy=(right.y-left.y)/(Math.hypot(right.x-left.x,right.z-left.z)||1),n=new THREE.Vector3(-dy*t.x,1,-dy*t.z).normalize(),nx=n.x*p.c+n.z*p.s,nz=-n.x*p.s+n.z*p.c,flare=e.role==='main'&&q.s<18?2.5*(1-q.s/18):0;
    for(let k=0;k<=across;k++){const side=k/across*2-1,v=sitePoint(p,q.x+t.z*side*(e.width/2+flare),q.z-t.x*side*(e.width/2+flare));positions.push(v.x-ox,world.groundHeightAt(v.x,v.z)+.075,v.z-oz);uv.push(side*e.width/8,q.s/5);normals.push(nx,n.y,nz);}
   }
   for(let k=0;k<across;k++){const a=k,b=k+across+1;indices.push(a,b,a+1,b,b+1,a+1);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setIndex(indices);add(g,materials[e.surface]);
  }}
  const fixtures=journeyFixtures(p);
  for(const b of fixtures.boxes){if(++work%16===0)yield;const q=sitePoint(p,b.x,b.z);if(!owns(q))continue;if(b.material==='gravel'&&!b.solid&&b.h<.15){const g=new THREE.PlaneGeometry(b.w,b.d,6,4);g.rotateX(-Math.PI/2);g.rotateY(p.angle+b.angle);const v=g.attributes.position;for(let i=0;i<v.count;i++){const x=q.x+v.getX(i),z=q.z+v.getZ(i);v.setXYZ(i,x-ox,world.groundHeightAt(x,z)+.025,z-oz);g.attributes.uv.setXY(i,x/5,z/5);}g.computeVertexNormals();add(g,materials.gravel);}else box(q.x,world.groundHeightAt(q.x,q.z)+b.y,q.z,b.w,b.h,b.d,materials[b.material],p.angle+b.angle);}
  for(const [i,t]of fixtures.trees.entries()){const q=sitePoint(p,t.x,t.z);if(!owns(q))continue;group.userData.trees||=[];group.userData.trees.push({id:p.id+':orchard:'+i,wx:q.x,wz:q.z,x:q.x-ox,z:q.z-oz,y:world.groundHeightAt(q.x,q.z)-.03,scale:t.scale,rotation:i*2.37,conifers:t.conifers,forest:.5});}
  for(const wire of fixtures.wires){yield;const a=sitePoint(p,wire.a.x,wire.a.z),b=sitePoint(p,wire.b.x,wire.b.z);if(!owns(a))continue;const ay=world.groundHeightAt(a.x,a.z)+6.6,by=world.groundHeightAt(b.x,b.z)+6.6;for(const offset of [-.9,0,.9])for(let i=0;i<12;i++){const t=i/12,u=(i+1)/12,v0=new THREE.Vector3(a.x+(b.x-a.x)*t-ox,ay+(by-ay)*t-Math.sin(t*Math.PI)*1.1,a.z+(b.z-a.z)*t-oz+offset),v1=new THREE.Vector3(a.x+(b.x-a.x)*u-ox,ay+(by-ay)*u-Math.sin(u*Math.PI)*1.1,a.z+(b.z-a.z)*u-oz+offset),g=new THREE.CylinderGeometry(.023,.023,v0.distanceTo(v1),3);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v1.clone().sub(v0).normalize()));g.translate(...v0.add(v1).multiplyScalar(.5).toArray());add(g,materials.metal);}}
  for(const l of fixtures.lights){const q=sitePoint(p,l.x,l.z);if(!owns(q))continue;registerPracticalLights(group,{position:new THREE.Vector3(),rotation:{y:0},userData:{practicalLights:[{kind:'porch',position:[q.x,world.groundHeightAt(q.x,q.z)+l.y,q.z],target:[q.x,.06+world.groundHeightAt(q.x,q.z),q.z],power:1400,range:25,angle:1.1,color:0xffd3a2}]}},{id:p.id+':street',x:0,y:0,z:0,angle:0});}
  const u=p.journey.underpass;if(u&&owns(u)){for(const b of journeyFixtureColliders(world,p).filter(b=>b.id.includes(':abutment:')||b.id.endsWith(':roof')))box(b.x,b.y,b.z,...b.halfExtents.map(v=>v*2),materials.concrete);}
 }
 for(const [material,gs]of batches){yield;const geometry=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
}

export function createAuthoredWayfinding(world){
 const textures=[],materials=[],cache=new Map();
 world.journeyGravel=new THREE.MeshStandardMaterial({map:world.gravelTexture,bumpMap:world.gravelTexture,bumpScale:.035,color:0x837d6e,roughness:.98});materials.push(world.journeyGravel);
 function signMaterial(plan,map=false,trail=false,side=plan.side,label=plan.journey.label){
  const key=plan.id+map+trail+side+label;if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas');canvas.width=map?768:256;canvas.height=map?512:128;const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  c.fillStyle='#263f40';c.fillRect(0,0,w,h);c.strokeStyle='#a6b0a0';c.lineWidth=3;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#d0cbb4';
  if(map){
   c.font='18px Georgia';c.fillText('MERE COUNTY / OBSERVATION ROUTES',28,42);c.font='bold 31px Georgia';c.fillText(plan.name,28,91,710);
   c.font='22px monospace';c.fillText(`${plan.mapCode} / ROUTE ${((180-plan.routeZ)/1000).toFixed(2)} KM`,28,130);
   c.strokeStyle='#a8a58f';c.lineWidth=5;c.beginPath();c.moveTo(58,225);c.lineTo(700,225);c.stroke();
   const bounds=plan.journey.bounds,sx=620/(bounds.maxX-bounds.minX),sy=230/(bounds.maxZ-bounds.minZ),scale=Math.min(sx,sy),plot=q=>({x:70+(q.x-bounds.minX)*scale,y:190+(q.z-bounds.minZ)*scale});
   for(const e of plan.journey.edges){c.strokeStyle=e.role==='view'?'#9b876c':'#c0bdac';c.lineWidth=e.role==='main'?4:2;c.beginPath();e.points.forEach((q,i)=>{const p=plot(q);i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);});c.stroke();}
   for(const stop of plan.journey.stops){const p=plot(stop);c.fillStyle='#b47f5e';c.beginPath();c.arc(p.x,p.y,5,0,Math.PI*2);c.fill();}
   c.fillStyle='#d0cbb4';c.font='19px Georgia';c.fillText(plan.journey.label+' / '+plan.approachLength+' m',28,452,710);c.font='14px monospace';c.fillText('LOCAL ROUTE / SCHEMATIC / KEEP FOR YOUR RETURN',28,482,710);
  }else{c.font='bold 37px monospace';c.fillText(plan.mapCode,22,56);c.font='19px Georgia';c.fillText(label.toUpperCase(),22,90,205);c.fillText(trail?'↑':side>0?'→':'←',218,45);}
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;textures.push(texture);
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:.8,metalness:.12,side:THREE.DoubleSide});materials.push(material);cache.set(key,material);return material;
 }
 function populate(group,ox,oz){
  const owns=(x,z)=>Math.floor((x+32)/64)===Math.round(ox/64)&&Math.floor((z+32)/64)===Math.round(oz/64);
  const board=(p,x,z,map=false,heading=0,trail=false,force=false,side=p.side,label=p.journey.label)=>{
   if(!force&&!owns(x,z))return;
   const y=world.groundHeightAt(x,z),w=map?2.25:.85,h=map?1.5:.425;
   const g=new THREE.PlaneGeometry(w,h),sign=new THREE.Mesh(g,signMaterial(p,map,trail,side,label));sign.rotation.y=heading;sign.position.set(x-ox,y+(map?2:1.45),z-oz);group.add(sign);group.userData.ownedGeometries.push(g);
   const post=new THREE.CylinderGeometry(.055,.07,map?2:1.45,6);post.translate(x-ox,y+(map?1:.725),z-oz);group.add(new THREE.Mesh(post,world.roadsideMetal));group.userData.ownedGeometries.push(post);
  };
  for(const p of world.authored().near(oz,100)){
   for(const j of p.journey.junctions)board(p,j.x+j.side*3,j.z+8,false,0,false,false,j.side);
   // Confirm genuine forks, not two arbitrary percentages of every journey.
   for(const e of p.journey.edges.filter(e=>e.role==='view')){const a=sampleJourney(p,e.id,Math.min(.40,15/e.length)),q=sitePoint(p,a.x+a.tz*(e.width/2+2),a.z-a.tx*(e.width/2+2));const end=e.points.at(-1),stop=p.journey.stops.find(s=>Math.hypot(s.x-end.x,s.z-end.z)<1);board(p,q.x,q.z,false,p.angle+Math.atan2(-a.tx,-a.tz),true,false,p.side,stop?.name||p.journey.label);}
  }
  for(const clue of world.authored().cluesNear(oz,70)){
   if(!owns(clue.x,clue.z))continue;
   const p=world.authored().plan(clue.siteId);
   if(clue.kind==='map'){
    board(p,clue.x+clue.side*5.2,clue.z-5,true,0,false,true);
    const g=new THREE.PlaneGeometry(13,24,5,8);g.rotateX(-Math.PI/2);const v=g.attributes.position;
    for(let i=0;i<v.count;i++){const x=clue.x+v.getX(i),z=clue.z+v.getZ(i);v.setXYZ(i,x-ox,world.groundHeightAt(x,z)+.025,z-oz);g.attributes.uv.setXY(i,x/5,z/5);}g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,world.pavements.asphalt);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);
   }
   else{
    const root=world.authoredRenderer.buildBillboard(clue);root.position.set(clue.x-ox,world.groundHeightAt(clue.x,clue.z),clue.z-oz);root.rotation.y=clue.angle;group.add(root);registerPracticalLights(group,root,{...clue,y:world.groundHeightAt(clue.x,clue.z)});
   }
   (group.userData.surveyClues||=[]).push({id:clue.id,siteId:clue.siteId,kind:clue.kind,x:clue.x,z:clue.z});
  }
 }
 return {populate,dispose(){textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());}};
}

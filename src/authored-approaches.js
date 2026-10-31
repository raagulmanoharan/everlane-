import {registerPracticalLights} from './night-lighting.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sitePoint} from './authored-sites.js';
import {approachCenter,approachTangent} from './authored-path.js';

// A short segment has exactly one tile owner. Both end vertices use the same
// continuous path and ground triangles, so tile recycling cannot leave seams.
export function addAuthoredApproaches(world,group,ox,oz){
 const parts=[],markings=[],posts=[],caps=[];
 const owns=q=>Math.floor((q.x+32)/64)===Math.round(ox/64)&&Math.floor((q.z+32)/64)===Math.round(oz/64);
 const point=(p,z,offset)=>{const slope=approachTangent(p,z),n=1/Math.sqrt(1+slope*slope);return sitePoint(p,approachCenter(p,z)+offset*n,z-offset*slope*n);};
 const strip=(p,a,b,width,list)=>{
  if(!owns(point(p,(a+b)/2,0)))return;
  const positions=[],uv=[];
  for(const z of [a,b])for(const side of [-1,1]){
   const flare=width===p.approach.width?3*Math.max(0,1-(z-p.entryZ)/14):0;
   const q=point(p,z,side*(width/2+flare));positions.push(q.x-ox,world.groundHeightAt(q.x,q.z)+.055,q.z-oz);uv.push(side*width/8,z/4);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex([0,2,1,2,3,1]);g.computeVertexNormals();list.push(g);
 };
 for(const p of world.authored().near(oz,100)){
  for(let z=p.entryZ-1;z<-p.depth*.24;z+=2)strip(p,z,Math.min(z+2,-p.depth*.24),p.approach.width,parts);
  for(let z=p.entryZ+18;z<-p.depth/2-8;z+=32)for(const side of [-1,1]){
   const q=point(p,z,side*(p.approach.width/2+1.3));if(!owns(q))continue;
   const y=world.groundHeightAt(q.x,q.z),post=new THREE.BoxGeometry(.14,.85,.14),cap=new THREE.BoxGeometry(.15,.09,.15);
   post.translate(q.x-ox,y+.425,q.z-oz);cap.translate(q.x-ox,y+.78,q.z-oz);posts.push(post);caps.push(cap);
  }
  // Worn dashes at the junction only; the long service drive is unmarked.
  for(let z=p.entryZ+2;z<p.entryZ+40;z+=10)strip(p,z,z+3,.10,markings);
 }
 for(const [list,mat]of [[parts,world.pavements.asphalt],[markings,world.paintMaterial],[posts,world.roadsideMetal],[caps,world.roadsideLamp]])if(list.length){const geometry=mergeGeometries(list,false);list.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,mat);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
}

export function createAuthoredWayfinding(world){
 const textures=[],materials=[],cache=new Map();
 function signMaterial(plan,map=false,trail=false){
  const key=plan.id+map+trail;if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas');canvas.width=map?768:256;canvas.height=map?512:128;const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  c.fillStyle='#263f40';c.fillRect(0,0,w,h);c.strokeStyle='#a6b0a0';c.lineWidth=3;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#d0cbb4';
  if(map){
   c.font='18px Georgia';c.fillText('MERE COUNTY / OBSERVATION ROUTES',28,42);c.font='bold 31px Georgia';c.fillText(plan.name,28,91,710);
   c.font='22px monospace';c.fillText(`${plan.mapCode} / ROUTE ${((180-plan.routeZ)/1000).toFixed(2)} KM`,28,130);
   c.strokeStyle='#a8a58f';c.lineWidth=5;c.beginPath();c.moveTo(58,225);c.lineTo(700,225);c.stroke();
   c.lineWidth=3;c.beginPath();c.moveTo(215,225);c.bezierCurveTo(180,335,490,250,440,362);c.bezierCurveTo(430,397,555,403,595,390);c.stroke();
   c.fillStyle='#bd7659';c.beginPath();c.arc(595,390,9,0,Math.PI*2);c.fill();c.fillStyle='#d0cbb4';c.font='18px monospace';c.fillText(`${plan.side>0?'RIGHT':'LEFT'} / ${plan.approachLength} M`,270,290);
   c.font='16px Georgia';c.fillText(plan.shore?'Follow the blue plate to the waterside viewing court.':plan.placement.context==='upland'?'Follow the blue plates uphill. Return by the same service drive.':'Follow the blue plates past the bends to the old grounds.',28,463,705);
  }else{c.font='bold 37px monospace';c.fillText(plan.mapCode,22,56);c.font='19px Georgia';c.fillText('SURVEY ACCESS',22,90);c.fillText(trail?'↑':plan.side>0?'→':'←',204,70);}
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;textures.push(texture);
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:.8,metalness:.12,side:THREE.DoubleSide});materials.push(material);cache.set(key,material);return material;
 }
 function populate(group,ox,oz){
  const owns=(x,z)=>Math.floor((x+32)/64)===Math.round(ox/64)&&Math.floor((z+32)/64)===Math.round(oz/64);
  const board=(p,x,z,map=false,heading=0,trail=false,force=false)=>{
   if(!force&&!owns(x,z))return;
   const y=world.groundHeightAt(x,z),w=map?2.25:.85,h=map?1.5:.425;
   const g=new THREE.PlaneGeometry(w,h),sign=new THREE.Mesh(g,signMaterial(p,map,trail));sign.rotation.y=heading;sign.position.set(x-ox,y+(map?2:1.45),z-oz);group.add(sign);group.userData.ownedGeometries.push(g);
   const post=new THREE.CylinderGeometry(.055,.07,map?2:1.45,6);post.translate(x-ox,y+(map?1:.725),z-oz);group.add(new THREE.Mesh(post,world.roadsideMetal));group.userData.ownedGeometries.push(post);
  };
  for(const p of world.authored().near(oz,100)){
   // Small route code at the turn and two bends, not a destination advertisement.
   board(p,p.roadX+p.side*(world.roadHalfWidth(p.routeZ)+3),p.routeZ+8);
   for(const t of [.36,.72]){const z=p.entryZ+(p.approachRun||p.approachLength)*t,q=sitePoint(p,approachCenter(p,z)+p.approach.width/2+1.6,z);board(p,q.x,q.z,false,-p.angle+Math.atan(approachTangent(p,z)),true);}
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

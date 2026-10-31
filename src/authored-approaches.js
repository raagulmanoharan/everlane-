import {registerPracticalLights} from './night-lighting.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {weatherSignPrint,wornSignFace} from './sign-wear.js';
import {drawSurveyMap} from './survey-wayfinding.js';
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
 function signMaterial(plan,map=false,trail=false,origin=null,reverse=false){
  // Each of the ten sites has one map clue, two entry faces and a trail plate.
  const key=plan.id+map+trail+reverse;if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas');canvas.width=map?1024:512;canvas.height=map?768:224;const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  if(map)drawSurveyMap(c,world,plan,origin);
  else{
   c.fillStyle='#263f40';c.fillRect(0,0,w,h);c.strokeStyle='#a6b0a0';c.lineWidth=3;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#e1dcc3';
   c.font='bold 63px monospace';c.fillText(plan.mapCode,24,79);c.font='bold 29px Georgia';c.fillText(trail&&reverse?'RETURN TO COUNTY ROAD':plan.name,24,131,462);
   c.font='24px monospace';c.fillText(trail?(reverse?'SAME SERVICE DRIVE':'FOLLOW BLUE PLATES'):`SERVICE DRIVE ${plan.approachLength} M`,24,181,462);
   c.font='bold 74px Arial';c.fillText(trail?'↑':plan.side*(reverse?-1:1)>0?'→':'←',407,87);weatherSignPrint(c,w,h,Math.round(plan.routeZ));
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;textures.push(texture);
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:.8,metalness:.04});materials.push(material);cache.set(key,material);return material;
 }
 function populate(group,ox,oz){
  const owns=(x,z)=>Math.floor((x+32)/64)===Math.round(ox/64)&&Math.floor((z+32)/64)===Math.round(oz/64);
  const board=(p,x,z,map=false,heading=0,trail=false,force=false)=>{
   if(!force&&!owns(x,z))return;
   const y=world.groundHeightAt(x,z),w=map?3.4:trail?1.6:2.4,h=map?2.55:trail?.70:1.05,center=map?2.6:2.2;
   // Hardware ends below the printed rectangle. Explicit front/back faces keep
   // lettering readable, and invert the entry arrow for the return journey.
   for(const reverse of [false,true]){
    const g=wornSignFace(w,h,Math.round(p.routeZ)),sign=new THREE.Mesh(g,signMaterial(p,map,trail,{x,z},!map&&reverse));
    const facing=heading+(reverse?Math.PI:0);sign.rotation.y=facing;sign.position.set(x-ox+Math.sin(facing)*.05,y+center,z-oz+Math.cos(facing)*.05);group.add(sign);group.userData.ownedGeometries.push(g);
   }
   const backing=new THREE.BoxGeometry(w+.06,h+.06,.075);backing.rotateY(heading);backing.translate(x-ox,y+center,z-oz);group.add(new THREE.Mesh(backing,world.roadsideMetal));group.userData.ownedGeometries.push(backing);
   const bent=new THREE.BoxGeometry(w*.23,.055,.09);bent.rotateZ(.13);bent.translate(w*.35,-h/2-.035,0);bent.rotateY(heading);bent.translate(x-ox,y+center,z-oz);group.add(new THREE.Mesh(bent,world.roadsideMetal));group.userData.ownedGeometries.push(bent);
   const postHeight=center-h/2-.02;
   for(const dx of map?[-w*.38,w*.38]:[0]){const post=new THREE.CylinderGeometry(.055,.07,postHeight,6);post.translate(x-ox+Math.cos(heading)*dx,y+postHeight/2,z-oz-Math.sin(heading)*dx);group.add(new THREE.Mesh(post,world.roadsideMetal));group.userData.ownedGeometries.push(post);}

  };
  for(const p of world.authored().near(oz,100)){
   // Readable name and route code at the turn, repeated along the winding drive.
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

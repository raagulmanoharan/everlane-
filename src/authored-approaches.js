import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sitePoint,localPoint} from './authored-sites.js';

/** Approach ribbons are clipped by terrain tiles and follow the same triangles as physics. */
export function addAuthoredApproaches(world,group,ox,oz){
 const parts=[],markings=[],posts=[],caps=[];
 const addStrip=(p,a,b,width,materialParts)=>{
  const positions=[],uv=[],idx=[];
  const length=b-a,steps=Math.ceil(length/2);
  for(let i=0;i<=steps;i++){
   const z=a+length*i/steps;
   const flare=width===p.approach.width?3*Math.max(0,1-(z-p.entryZ)/14):0;
   for(const side of [-1,1]){const q=sitePoint(p,side*(width/2+flare),z);positions.push(q.x-ox,world.groundHeightAt(q.x,q.z)+.045,q.z-oz);uv.push(side*width/2/4,z/4);}
   if(i<steps){const n=i*2;idx.push(n,n+2,n+1,n+2,n+3,n+1);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();materialParts.push(geo);
 };
 for(const p of world.authored().near(oz,90)){
  // Perpendicular side roads retain a generous bell-mouth at the highway.
  if(Math.abs(oz-p.z)>32+8)continue;
  const bounds=[localPoint(p,ox-32,p.z).z,localPoint(p,ox+32,p.z).z].sort((a,b)=>a-b);
  const a=Math.max(bounds[0],p.entryZ-1),b=Math.min(bounds[1],-p.depth*.15);
  if(b<=a||p.z<oz-32||p.z>=oz+32)continue;
  addStrip(p,a,b,p.approach.width,parts);
  // A quiet trail of paired amber marker caps belongs to the service approach,
  // leading through mist without a light, sprite or shadow map per marker.
  for(let z=p.entryZ+20;z<-p.depth/2-5;z+=20)for(const side of [-1,1]){
   const q=sitePoint(p,side*(p.approach.width/2+1.15),z);
   if(q.x<ox-32||q.x>=ox+32)continue;
   const y=world.groundHeightAt(q.x,q.z),post=new THREE.BoxGeometry(.14,.85,.14),cap=new THREE.BoxGeometry(.15,.09,.15);
   post.translate(q.x-ox,y+.425,q.z-oz);cap.translate(q.x-ox,y+.78,q.z-oz);posts.push(post);caps.push(cap);
  }
  // One muted broken centre line, no highway markings across the parking court.
  for(let z=Math.ceil(a/10)*10;z<b-2;z+=10)addStrip(p,z,Math.min(z+3,b),.10,markings);
 }
 for(const [list,mat]of [[parts,world.pavements.asphalt],[markings,world.paintMaterial],[posts,world.roadsideMetal],[caps,world.roadsideLamp]])if(list.length){const geometry=mergeGeometries(list,false);list.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,mat);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
}

export function createAuthoredWayfinding(world){
 const textures=[],materials=[];const cache=new Map();
 function signMaterial(plan){
  if(cache.has(plan.id))return cache.get(plan.id);
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;const c=canvas.getContext('2d');
  c.fillStyle='#253b3c';c.fillRect(0,0,1024,512);c.strokeStyle='#abb7a6';c.lineWidth=7;c.strokeRect(14,14,996,484);
  c.fillStyle='#d0cbb4';c.font='24px sans-serif';c.fillText('MERE COUNTY / NIGHT SURVEY',44,57);c.font='bold 46px sans-serif';c.fillText(plan.name.toUpperCase(),44,120,935);
  c.fillStyle='#bb5b39';c.font='bold 44px monospace';c.fillText(plan.mapCode,44,180);c.fillStyle='#d0cbb4';c.font='27px monospace';c.fillText(`${((180-plan.routeZ)/1000).toFixed(2)} KM  /  ${plan.approachLength} M ACCESS`,245,180);
  // Small route map rewards stopping. Ten marks, a real location and shared symbols.
  c.strokeStyle='#b0a78f';c.lineWidth=5;c.beginPath();for(let i=0;i<10;i++){const x=75+i*94,y=320+Math.sin(i*1.4)*37;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
  for(let i=0;i<10;i++){const x=75+i*94,y=320+Math.sin(i*1.4)*37;c.fillStyle=Number(plan.mapCode.slice(-2))===i+1?'#d58253':'#a7b9b2';c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill();c.font='17px monospace';c.fillText(String(i+1).padStart(2,'0'),x-10,y+32);}
  c.fillStyle='#c1bda6';c.font='21px sans-serif';c.fillText('FOLLOW THE BLUE PLATES. RETURN BY THE SAME ROAD.',44,450);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;textures.push(texture);
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:.72,metalness:.12,side:THREE.DoubleSide});materials.push(material);cache.set(plan.id,material);return material;
 }
 function populate(group,ox,oz){
  for(const p of world.authored().near(oz,65)){
   const x=p.roadX+p.side*(world.roadHalfWidth(p.z)+2.8),z=p.z+11;
   if(Math.floor((x+32)/64)!==Math.round(ox/64)||Math.floor((z+32)/64)!==Math.round(oz/64))continue;
   const y=world.groundHeightAt(x,z),sign=new THREE.Mesh(new THREE.PlaneGeometry(4.8,2.4),signMaterial(p));sign.position.set(x-ox,y+2.7,z-oz);sign.rotation.y=-p.side*.25;group.add(sign);group.userData.ownedGeometries.push(sign.geometry);
   for(const dx of [-1.7,1.7]){const g=new THREE.CylinderGeometry(.065,.08,2.5,6);g.translate(x+dx-ox,y+1.25,z-oz);group.add(new THREE.Mesh(g,world.roadsideMetal));group.userData.ownedGeometries.push(g);}
   // Shared metal/enamel arrow points along the actual access lane.
   const g=new THREE.BufferGeometry();const sx=x-ox,sz=z-oz;g.setAttribute('position',new THREE.Float32BufferAttribute([sx-p.side*.8,y+1.15,sz+.03,sx+p.side*.8,y+1.15,sz+.03,sx+p.side*.8,y+1.50,sz+.03,sx+p.side*1.5,y+.95,sz+.03,sx+p.side*.8,y+.4,sz+.03,sx+p.side*.8,y+.75,sz+.03,sx-p.side*.8,y+.75,sz+.03],3));g.setIndex([0,1,5,0,5,6,2,3,4]);g.computeVertexNormals();group.add(new THREE.Mesh(g,world.paintMaterial));group.userData.ownedGeometries.push(g);
  }
 }
 return {populate,dispose(){textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());}};
}

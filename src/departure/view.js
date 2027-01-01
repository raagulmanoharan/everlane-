import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {buildHill,streetLabels} from '../street-geometry.js';
import {hillGround,DATUM} from '../crosstown.js';
import {generateBotanical} from '../botanical-geometry.js';
import {botanicalPlan} from '../botanical-plan.js';
import {lighting} from './light.js';
import {lensMap,registrationMap,fitLenses} from '../sedan-trim.js';
import {positionVehicleModel} from '../vehicle-fit.js';

const textures={
 asphalt:'phone/road-pbr/drive/color.webp.webp',bump:'phone/road-pbr/drive/normal.webp.webp',
 ground:'phone/forest-floor.jpg.webp',brick:'crosstown/sash.webp',shop:'crosstown/shops.webp',
 growth:'phone/compact/crosstown/succession.webp.webp',bark:'phone/ez-tree-v2/Bark002_1K-JPG_Color.jpg.webp',
 oak:'phone/ez-tree-v2/oak.png.webp',ash:'phone/ez-tree-v2/ash.png.webp',aspen:'phone/ez-tree-v2/aspen.png.webp'
};
export function loadView(){
 const models=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),loader=new T.TextureLoader();
 return Promise.all([models.loadAsync('/assets/phone/sedan.glb'),models.loadAsync('/assets/crosstown/fixtures.glb'),
  Promise.all(Object.entries(textures).map(async([name,path])=>{
   const map=await loader.loadAsync('/assets/'+path);
   if(name!=='bump')map.colorSpace=T.SRGBColorSpace;
   map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
   return [name,map];
  }))]);
}
function pavement(block,road){
 const {vertices,indices}=road,g=new T.BufferGeometry(),uv=[];
 for(const {p,c,w} of block.cells){
  const [a,b]=c,x=b[0]-a[0],z=b[2]-a[2],l=Math.hypot(x,z)||1;
  for(const face of p)for(const v of face)uv.push(w<14?10:((v[0]-a[0])*z-(v[2]-a[2])*x)/l,0);
 }
 const pos=vertices.slice();
 for(let i=0;i<pos.length;i+=3){
  pos[i]-=block.start.x;pos[i+1]-=DATUM;pos[i+2]-=block.start.z;
 }
 // Jolt uses both windings. The visible pavement only needs one.
 const faces=[];
 for(let i=0;i<indices.length;i+=6)faces.push(indices[i],indices[i+1],indices[i+2]);
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(faces);g.computeVertexNormals();
 return g;
}
export function createView(block,road,metadata,assets,mobile){
 const {start,rows,lots}=block;
 const [vehicle,kit,images]=assets;
 const renderer=new T.WebGLRenderer({alpha:false,antialias:true,powerPreference:'high-performance'});
 renderer.debug.onShaderError=()=>{throw Error('Street shader failed');};
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,2,.23,1900);
 const maps=Object.fromEntries(images),light=lighting(maps);
 const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);white.needsUpdate=true;
 const mat=(kind,texture)=>light.make(kind,texture||white);
 const sky=new T.Mesh(new T.SphereGeometry(1050,24,16),mat(9));
 sky.renderOrder=99;scene.add(sky);
 const ground=new T.PlaneGeometry(1440,900,180,75).rotateX(-Math.PI/2);
 const gp=ground.attributes.position;
 for(let i=0;i<gp.count;i++){
  const x=gp.getX(i)+325,z=gp.getZ(i);
  gp.setXYZ(i,x,hillGround(start.x+x,start.z+z)-.13,z);
 }
 const asphalt=new T.Mesh(pavement(block,road),mat(1));
 scene.add(asphalt,new T.Mesh(ground,mat(6,maps.ground)));
 const labels=streetLabels();labels.colorSpace=T.SRGBColorSpace;
 const materials={steel:mat(0),concrete:mat(8,maps.asphalt),glass:mat(3),brick:mat(7,maps.brick),shop:mat(7,maps.shop),
  sign:mat(0,labels),growth:mat(5,maps.growth),fence:mat(0)};
 const parts={};
 kit.scene.traverse(o=>{if(o.isMesh)parts[o.name]=o.geometry;});
 const hill={materials,parts,plan:{at:(x,z)=>rows.filter(p=>Math.round(p.x/64)*64===x&&Math.round(p.z/64)*64===z)}};
 const world={hill,groundHeightAt:(x,z)=>DATUM+hillGround(x,z),undergrowth:{*buildStreet(){}}};
 const tiles=new Map(),leaves={},bark=mat(0,maps.bark);
 const groups=[];
 function tile(x,z){
  const k=x+','+z;
  if(!tiles.has(k)){
   const group=new T.Group();
   group.userData.ownedGeometries=[];
   group.position.set(x-start.x,-DATUM,z-start.z);scene.add(group);
   tiles.set(k,group);groups.push({x,z,group});
  }
  return tiles.get(k);
 }
 for(const {x,z} of [...lots,...rows])tile(Math.round(x/64)*64,Math.round(z/64)*64);
 const car=vehicle.scene,wheels=[];
 car.updateMatrixWorld(true);scene.add(car);
 car.traverse(node=>{
  if(!node.isMesh)return;
  const wheel=metadata.wheels.findIndex(w=>w.node===node.name);
  if(wheel>=0){
   const g=node.geometry.clone();
   for(const key of ['position','normal']){
    const a=g.attributes[key],v=new Float32Array(a.count*3);
    for(let i=0;i<a.count;i++)v.set([a.getX(i),a.getY(i),a.getZ(i)],i*3);
    g.setAttribute(key,new T.BufferAttribute(v,3));
   }
   g.applyMatrix4(node.matrixWorld);
   const [x,y,z]=metadata.wheels[wheel].center;
   g.translate(-x,-y,-z);node.geometry=g;node.scale.setScalar(1);wheels[wheel]=node;
  }
  node.material=mat(node.name==='Weather_Glass'?3:2,node.material.map);
 });
 maps.plate=registrationMap();maps.lens=lensMap();
 fitLenses(car)('Rear running lenses',mat(10,maps.lens),.64,.314,.113);
 const plate=new T.Mesh(new T.PlaneGeometry(.428,.147),mat(11,maps.plate));
 plate.position.set(0,.715,2.411);plate.rotation.x=-.068;car.add(plate);
 const treeList=rows.filter(p=>p.kind==='tree').sort((a,b)=>Math.abs(a.x-start.x)-Math.abs(b.x-start.x));
 function tree(p){
  const t={...p,wx:p.x,wz:p.z,streetTree:true,scale:p.height/10,conifers:0,forest:.4,canopySpread:p.spread};
  const plan=botanicalPlan(t,block.seed),geometry=generateBotanical(plan.options,Math.abs(p.x-start.x)<60?'mobile':'far');
  const root=new T.Group();
  root.position.set(p.x-start.x,p.y-.23-DATUM,p.z-start.z);
  root.rotation.set(plan.lean,p.rotation,0);
  root.scale.set(plan.width,1,plan.width).multiplyScalar(plan.height*.1);
  for(const data of [geometry.bark,geometry.foliage]){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(data.position,3));
   g.setAttribute('normal',new T.BufferAttribute(data.normal,3,true));
   g.setAttribute('uv',new T.BufferAttribute(data.uv,2));
   if(data.canopy){
    const rgb=new Uint8Array(data.canopy.length*3);
    for(let i=0;i<data.canopy.length;i++)rgb.fill(65+data.canopy[i]*.74,i*3,i*3+3);
    g.setAttribute('color',new T.BufferAttribute(rgb,3,true));
   }
   g.setIndex(new T.BufferAttribute(data.index,1));
   const leaf=leaves[plan.species]??=mat(4,maps[plan.species.toLowerCase()]);
   root.add(new T.Mesh(g,data===geometry.bark?bark:leaf));
  }
  scene.add(root);
 }
 function* grow(){
  for(const {x,z,group} of groups.sort((a,b)=>Math.abs(a.x-start.x)-Math.abs(b.x-start.x))){
   const local=lots.filter(p=>p.crosstown&&Math.round(p.x/64)*64===x&&Math.round(p.z/64)*64===z);
   yield* buildHill(world,group,x,z,local);
  }
 }
 const growth=grow();
 let ti=0;
 function advance(x,budget){
  const end=performance.now()+budget;
  while(ti<treeList.length&&treeList[ti].x<x+230&&performance.now()<end)tree(treeList[ti++]);
 }
 function resize(){
  const w=Math.max(innerWidth,innerHeight),h=Math.min(innerWidth,innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt((mobile?1080*504:1920*1080)/(w*h))));
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 }
 resize();
 const target=new T.Vector3(),heading=new T.Vector3(),origin=new T.Vector3(start.x,DATUM,start.z);
 let yaw=start.yaw;
 function draw(pose,dt,brake){
  positionVehicleModel(car.position,pose.position,pose.rotation,metadata.bodyToModelY).sub(origin);
  car.quaternion.copy(pose.rotation);
  for(const [i,node] of wheels.entries()){
   const w=pose.wheels[i],a=w.axle;
   node.position.set(a.x,a.y-metadata.bodyToModelY,a.z);node.quaternion.fromArray(w.orientation);
  }
  heading.set(0,0,-1).applyQuaternion(pose.rotation);
  const turn=Math.atan2(-heading.x,-heading.z)-yaw;
  yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*8));
  const dist=mobile?6.75:6.6;
  camera.position.set(Math.sin(yaw)*dist,(mobile?2.34:2.08)-heading.y*dist,Math.cos(yaw)*dist).add(car.position);
  target.copy(car.position).addScaledVector(heading,1.5);target.y+=(mobile?1.76:1.44);
  camera.lookAt(target);sky.position.copy(camera.position);
  light.update(car,performance.now()*.001,brake);
  for(const {group,x,z} of groups){
   const dx=x-pose.position.x,dz=z-pose.position.z;
   group.visible=dx*heading.x+dz*heading.z>=-68&&dx*dx+dz*dz<340*340;
  }
  renderer.render(scene,camera);
 }
 return {renderer,resize,draw,advance,async prepare(){
  let end=performance.now()+10;
  for(const _ of growth)if(performance.now()>end){await new Promise(r=>setTimeout(r,0));end=performance.now()+10;}
  while(ti<treeList.length&&treeList[ti].x<start.x+105){tree(treeList[ti++]);if(ti%3===0)await new Promise(r=>setTimeout(r,0));}
 },dispose(){
  scene.traverse(o=>o.geometry?.dispose());for(const m of light.materials)m.dispose();
  for(const m of [...Object.values(maps),white,labels])m.dispose();
  renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
 }};
}

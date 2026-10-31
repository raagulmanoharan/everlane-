import * as THREE from 'three';
import Alea from 'alea';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {utilityPoleAt} from './utility-lines.js';
import {fogTownFixtures} from './fog-town-streets.js';

/** Local accumulation around gutters, joints and service points; never uniform scatter. */
export function addNeighborhoodWear(world,ox,oz,group){
 if(world.regionAt(oz).weights.village<.7)return;
 const r=Alea('neighborhood-wear-v1',String(world.seed),String(oz)),batches=new Map();
 const add=(g,m)=>{if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);};
 const ground=(x,z,pavement)=>world.heightAt(x,z)+(pavement?.125:Math.abs(x-world.roadCenter(z))<world.roadHalfWidth(z)?.083:.047);
 function patch(x,z,w,d,pavement){
  const pts=[],uv=[],colors=[],c=new THREE.Color(pavement&&r()<.4?0xb5b6a9:r()<.4?0x8b8c70:0xa08d6d),center=[x,ground(x,z,pavement),z];
  const ring=Array.from({length:9},(_,i)=>{const a=i/9*Math.PI*2,s=.7+r()*.3,px=x+Math.cos(a)*w*s,pz=z+Math.sin(a)*d*s;return[px,ground(px,pz,pavement),pz];});
  for(let i=0;i<9;i++)for(const p of [center,ring[(i+1)%9],ring[i]]){pts.push(p[0]-ox,p[1],p[2]-oz);uv.push(p[0]/2,p[2]/2);colors.push(c.r,c.g,c.b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('patchOpacity',new THREE.Float32BufferAttribute(Array.from({length:pts.length/3},(_,i)=>i%3===0?1:0),1));g.computeVertexNormals();add(g,world.buildingKit.yardPatch);
 }
 for(const side of [-1,1])for(let cluster=0;cluster<4;cluster++){
  const z=oz-27+r()*54,x=world.roadCenter(z)+side*(world.roadHalfWidth(z)+.1);
  if(world.buildingAccess(side,z))continue;
  patch(x,z,.30+r()*.4,.7+r()*2.1,false);
  if(r()<.65)patch(x+side*1.05,z+.5,.35+r()*.3,.4+r()*.7,true);
  if(cluster===1){
   const dx=world.roadCenter(z)+side*(world.roadHalfWidth(z)-.07),y=ground(dx,z,false);
   const drain=new THREE.BoxGeometry(.32,.012,.65);drain.translate(dx-ox,y,z-oz);add(drain,world.roadsideDark);
   for(let j=0;j<5;j++){const bar=new THREE.BoxGeometry(.32,.018,.025);bar.translate(dx-ox,y+.009,z-.25+j*.125-oz);add(bar,world.roadsideMetal);}
  }
  for(let i=0;i<2+Math.floor(r()*4);i++){
   const q=z+(r()-.5)*2,px=world.roadCenter(q)+side*(world.roadHalfWidth(q)+.35+r()*.13),paper=r()<.65;
   const g=paper?new THREE.BoxGeometry(.12+r()*.18,.015,.1+r()*.16):new THREE.IcosahedronGeometry(.07+r()*.05,0);g.rotateY(r()*6.28);g.translate(px-ox,ground(px,q,false)+(paper?0:.04),q-oz);add(g,paper?world.buildingKit.townTrim:world.roadsideDark);
  }
 }
 const town=fogTownFixtures(world,oz),pole=town.length?{...town[0],y:world.groundHeightAt(town[0].x,town[0].z),height:6.7}:utilityPoleAt(world,Math.round(oz/64));
 let services=0;
 if(pole){
  const a=new THREE.Vector3(pole.x,pole.y+pole.height-1.0,pole.z);
  // Junction box, cable loops and drops are anchored to an existing pole.
  const box=new THREE.BoxGeometry(.34,.50,.24);box.translate(pole.x-ox+.12,pole.y+4.4,pole.z-oz);add(box,world.roadsideMetal);
  for(let i=0;i<2;i++){const coil=new THREE.TorusGeometry(.20+i*.045,.013,4,16);coil.translate(pole.x-ox+.12,pole.y+4.9,pole.z-oz+.14);add(coil,world.roadsideDark);}
  const lots=world.buildingLotsNear(pole.z,32).filter(l=>l.settlement&&l.side===pole.side).slice(0,3);
  for(const lot of lots){
   if(Math.abs(lot.routeZ-pole.z)>31)continue;
   const c=Math.cos(lot.angle),s=Math.sin(lot.angle),lx=-lot.width*.35,lz=-lot.depth/2-.2;
   const b=new THREE.Vector3(lot.x+lx*c+lz*s,lot.y+Math.min(lot.height-.3,5.4),lot.z-lx*s+lz*c);
   for(let line=0;line<2;line++)for(let j=0;j<10;j++){
    const at=t=>a.clone().lerp(b,t).add(new THREE.Vector3(line*.045,-(.25)*4*t*(1-t),line*.04));
    const p=at(j/10),q=at((j+1)/10),delta=q.clone().sub(p),g=new THREE.CylinderGeometry(.014,.014,delta.length(),4);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));g.translate((p.x+q.x)/2-ox,(p.y+q.y)/2,(p.z+q.z)/2-oz);add(g,world.roadsideDark);
   }
   const conduit=new THREE.CylinderGeometry(.025,.025,b.y-lot.y-.6,5);conduit.translate(b.x-ox,(b.y+lot.y+.6)/2,b.z-oz);add(conduit,world.roadsideDark);services++;
  }
 }
 for(const [material,gs]of batches){const geometry=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
 group.userData.neighborhoodWear={services,batches:batches.size};
}

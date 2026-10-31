import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Shared public space follows the visible terrain, never a floating foundation.
// One owner chunk per village; all materials and the bench asset are borrowed.
export function addVillageSpaces(world,ox,oz,group){
  const parts=new Map();
  const add=(g,m)=>{if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g);};
  for(const place of world.placesNear(oz,50)){
    const c=place.commons;if(!c||Math.floor((c.z+32)/64)!==Math.round(oz/64))continue;
    const at=(offset,z)=>({x:world.roadCenter(z)+c.side*offset,z});
    const level=p=>world.groundHeightAt(p.x,p.z);
    function patch(a,b,z0,z1,material){
      const steps=Math.ceil(z1-z0),across=Math.ceil(b-a),g=new THREE.PlaneGeometry(b-a,z1-z0,across,steps);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;
      for(let i=0;i<p.count;i++){const offset=(a+b)/2+p.getX(i),z=(z0+z1)/2+p.getZ(i),q=at(offset,z);p.setXYZ(i,q.x-ox,level(q)+.045,q.z-oz);uv.setXY(i,q.x/3,q.z/3);}
      if(c.side<0){const index=g.index;for(let i=0;i<index.count;i+=3){const b=index.getX(i+1);index.setX(i+1,index.getX(i+2));index.setX(i+2,b);}}
      g.computeVertexNormals();add(g,material);
    }
    const z0=c.z-c.halfLength,z1=c.z+c.halfLength,inner=c.near,outer=c.far;
    if(c.form!=='green')patch(inner,outer,z0,z1,world.concreteMaterial);
    else{
      patch(inner,inner+1.6,z0,z1,world.concreteMaterial);
      patch(outer-1.6,outer,z0,z1,world.concreteMaterial);
      for(const z of [z0,z1-1.6])patch(inner,outer,z,z+1.6,world.concreteMaterial);
    }
    // Connect the common to the continuous roadside footpath at both ends.
    for(const z of [z0+2,z1-3.7])patch(world.roadHalfWidth(z)+1.8,inner+1,z,z+1.7,world.concreteMaterial);
    const hall=world.buildingLotsNear(c.z,30).find(l=>l.type==='hall'&&l.villageId===place.id.replace('place:',''));
    if(hall)patch(inner,hall.offset-hall.depth/2,c.z-1.7,c.z+1.7,world.concreteMaterial);
    function box(offset,z,y,w,h,d,mat){const p=at(offset,z),g=new THREE.BoxGeometry(w,h,d);g.translate(p.x-ox,level(p)+y,p.z-oz);add(g,mat);}
    // Seating faces into the common, with a small litter bin beside the path.
    if(world.benchModel)for(const z of [c.z-6,c.z+6]){const p=at(outer-1.1,z),bench=world.benchModel.clone();bench.position.set(p.x-ox,level(p),p.z-oz);bench.rotation.y=c.side*Math.PI/2;group.add(bench);}
    box(inner+1.2,z0+4,.38,.42,.76,.42,world.roadsideDark);
    // Low planting clusters give the public edge a maintained garden scale.
    const plants=[];for(const sign of [-1,1])for(let i=0;i<9;i++){const p=at(outer-3.5+Math.sin(i*2.399)*1.0,c.z+sign*8+Math.cos(i*2.399)*1.15);plants.push({...p,size:.75+(i%3)*.16});}
    world.undergrowth?.populateGarden(world,group,plants,ox,oz);
    // Modest public lighting and a low stone boundary leave the road-facing edge open.
    for(const z of [z0+1,z1-1]){
      box(outer,z,.23,.4,.46,1.2,world.concreteMaterial);
      box(inner+1,z,1.65,.09,3.3,.09,world.roadsideMetal);
      box(inner+1,z,3.30,.5,.08,.5,world.roadsideRoof);
      box(inner+1,z,3.24,.36,.045,.36,world.roadsideLamp);
      const lampAt=at(inner+1,z);(group.userData.streetLamps||=[]).push({id:c.id+":common-lamp:"+z,x:lampAt.x,z:lampAt.z,y:level(lampAt),headX:lampAt.x,headY:level(lampAt)+3.24});
      if(world.roadsideGlow){const p=at(inner+1,z),glow=new THREE.Sprite(world.roadsideGlow);glow.position.set(p.x-ox,level(p)+3.23,p.z-oz);glow.scale.set(2.8,2.8,1);group.add(glow);}
    }
    (group.userData.villageSpaces||=[]).push({id:c.id,form:c.form,z:c.z});
  }
  for(const [m,gs]of parts){const g=mergeGeometries(gs,false);gs.forEach(x=>x.dispose());const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);}
}

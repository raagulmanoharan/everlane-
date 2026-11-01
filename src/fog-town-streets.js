import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function fogTownFixtures(world,oz){
  if(world.fogTownAt(oz)<.25)return [];
  return [{kind:'lamp',dz:8,side:1,halfExtents:[.12,3.35,.12]},...[-15,17].map(dz=>({kind:'meter',dz,side:-1,halfExtents:[.125,.785,.085]}))].map(p=>{
    const z=oz+p.dz,x=world.roadCenter(z)+p.side*(world.roadHalfWidth(z)+2.8);
    return {...p,id:`town:${oz}:${p.kind}:${p.dz}`,x,z,y:world.groundHeightAt(x,z)+p.halfExtents[1]};
  }).filter(p=>!world.authoredExcludes?.(p.x,p.z,1.4));
}

/** Town frontage conforms to the same ground triangles as tires and buildings. */
export function addFogTownStreets(world,ox,oz,group){
  if(world.fogTownAt(oz)<.25)return;
  const parts=new Map(),add=(g,m)=>{if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g);};
  for(const side of [-1,1]){
    const g=new THREE.PlaneGeometry(1,64,5,32);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv,blocked=[];
    for(let i=0;i<p.count;i++){
      const z=oz+p.getZ(i),a=world.roadHalfWidth(z)+1.8,b=a+(10.4-a)*world.fogTownAt(z),offset=THREE.MathUtils.lerp(a,b,p.getX(i)+.5),x=world.roadCenter(z)+side*offset;
      p.setXYZ(i,x-ox,world.groundHeightAt(x,z)+.025,z-oz);uv.setXY(i,x/4,z/4);
      blocked[i]=!!world.authoredExcludes?.(x,z,.3);
    }
    if(side<0){const idx=g.index;for(let i=0;i<idx.count;i+=3){const b=idx.getX(i+1);idx.setX(i+1,idx.getX(i+2));idx.setX(i+2,b);}}
    const triangles=[],idx=g.index;for(let i=0;i<idx.count;i+=3){const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);if(!blocked[a]&&!blocked[b]&&!blocked[c])triangles.push(a,b,c);}
    if(triangles.length){g.setIndex(triangles);g.computeVertexNormals();add(g,world.concreteMaterial);}else g.dispose();
  }
  function box(x,z,y,w,h,d,m){const g=new THREE.BoxGeometry(w,h,d);g.translate(x-ox,world.groundHeightAt(x,z)+y,z-oz);add(g,m);}
  // A single pole per road chunk; street fixtures stay outside the carriageway.
  const fixtures=fogTownFixtures(world,oz),lamp=fixtures.find(p=>p.kind==='lamp');
  if(lamp){const {x,z}=lamp,y=world.groundHeightAt(x,z);
  (group.userData.streetLamps||=[]).push({id:lamp.id,x,y,z,headX:x-1.25,headY:y+6.54,height:6.7,inside:-1});
  const post=new THREE.CylinderGeometry(.075,.12,6.7,6);post.translate(x-ox,y+3.35,z-oz);add(post,world.roadsideDark);
  box(x-.65,z,6.66,1.4,.10,.11,world.roadsideDark);
  box(x-1.25,z,6.60,.48,.10,.26,world.roadsideRoof);
  box(x-1.25,z,6.54,.35,.035,.19,world.roadsideLamp);
  const halo=new THREE.Sprite(world.roadsideGlow);halo.position.set(x-ox-1.25,y+6.53,z-oz);halo.scale.set(3.5,3.5,1);group.add(halo);
  box(x+.12,z,6.02,.65,.12,.13,world.roadsideDark);
  // Wires join only compatible town poles, avoiding dangling rural spans.
  const previous=fogTownFixtures(world,oz-64).find(p=>p.kind==='lamp');
  if(previous){
    const pz=previous.z,px=previous.x,py=world.groundHeightAt(px,pz);
    for(let wire=0;wire<3;wire++)for(let i=0;i<12;i++){
      const at=t=>new THREE.Vector3(THREE.MathUtils.lerp(px,x,t)-ox+wire*.11,THREE.MathUtils.lerp(py,y,t)+6.4-wire*.36-(.65+wire*.28)*4*t*(1-t),pz+64*t-oz);
      const a=at(i/12),b=at((i+1)/12),delta=b.clone().sub(a),g=new THREE.CylinderGeometry(.023,.023,delta.length(),4);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);add(g,world.roadsideDark);
    }
  }
  }
  for(const fixture of fixtures.filter(p=>p.kind==='meter')){const q=fixture.z,px=fixture.x;box(px,q,.65,.075,1.3,.075,world.roadsideMetal);box(px,q,1.4,.25,.34,.17,world.roadsideDark);}
  for(const [m,gs]of parts){const g=mergeGeometries(gs,false);gs.forEach(v=>v.dispose());const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);}
}

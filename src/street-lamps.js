import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** The same curb plans supply geometry, illumination and physical pole locations. */
export function residentialLampsNear(world,z,radius=64){
 const lots=world.buildingLotsNear(z,radius+160,undefined,false),homes=lots.filter(l=>l.housing&&!l.fogTown),result=[];
 if(!homes.length)return result;
 const blocks=new Map(lots.filter(l=>l.neighborhood).map(l=>[l.neighborhood.id,l.neighborhood]));
 const lines=[...[-1,1].map(side=>({id:'front:'+side,side,offset:q=>world.roadHalfWidth(q)+2.55,inside:-side,valid:q=>homes.some(l=>!l.residentialRow&&l.side===side&&Math.abs(l.routeZ-q)<32)}))];
 for(const b of blocks.values())for(const side of b.sides)lines.push({id:'rear:'+b.id+':'+side,side,offset:()=>b.laneOffset+2.8,inside:-side,valid:q=>Math.abs(q-b.z)<b.end-12});
 for(const line of lines)for(let cell=Math.ceil((z-radius-(line.side<0?14:0))/28);cell*28<z+radius;cell++){
  const q=cell*28+(line.side<0?14:0);if(Math.abs(q-z)>radius||!line.valid(q))continue;
  const x=world.roadCenter(q)+line.side*line.offset(q);
  if(world.fogTownAt(q)>.25||world.branchExcludes(x,q,1)||world.waterAt(x,q))continue;
  if(line.id.startsWith('front')&&world.buildingAccess(line.side,q))continue;
  const blocked=homes.some(l=>{const c=Math.cos(l.angle),s=Math.sin(l.angle),dx=x-l.x,dz=q-l.z,u=c*dx-s*dz,v=s*dx+c*dz;return l.housing.parts.some(p=>(p.solid||/driveway|path|walk/.test(p.role))&&Math.abs(u-p.x)<p.w/2+.45&&Math.abs(v-p.z)<p.d/2+.45);});
  if(blocked)continue;
  const y=world.groundHeightAt(x,q)+.035;
  result.push({id:`street:${line.id}:${cell}`,x,y,z:q,height:6.1,headX:x+line.inside*1.35,headY:y+6.05,inside:line.inside});
 }
 return result;
}

export function addResidentialLamps(world,ox,oz,group){
 const lamps=residentialLampsNear(world,oz,33).filter(l=>l.x>=ox-32&&l.x<ox+32&&l.z>=oz-32&&l.z<oz+32);
 if(!lamps.length)return;
 const parts=new Map(),add=(g,m)=>{if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g);};
 for(const l of lamps){
  const post=new THREE.CylinderGeometry(.055,.115,5.6,8);post.translate(l.x-ox,l.y+2.8,l.z-oz);add(post,world.roadsideMetal);
  const base=new THREE.CylinderGeometry(.16,.19,.45,8);base.translate(l.x-ox,l.y+.225,l.z-oz);add(base,world.roadsideMetal);
  const path=new THREE.CatmullRomCurve3([[0,5.4],[.15,5.9],[.70,6.2],[1.35,6.15]].map(([x,y])=>new THREE.Vector3(l.x-ox+x*l.inside,l.y+y,l.z-oz)));
  add(new THREE.TubeGeometry(path,16,.048,6,false),world.roadsideMetal);
  const hood=new THREE.CylinderGeometry(.12,.28,.17,12);hood.translate(l.headX-ox,l.headY+.06,l.z-oz);add(hood,world.roadsideRoof);
  const lens=new THREE.CylinderGeometry(.23,.21,.035,12);lens.translate(l.headX-ox,l.headY-.035,l.z-oz);add(lens,world.streetLens);
  const halo=new THREE.Sprite(world.streetGlow);halo.position.set(l.headX-ox,l.headY-.055,l.z-oz);halo.scale.set(2.4,2.4,1);group.add(halo);
 }
 for(const [material,gs]of parts){const g=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());const m=new THREE.Mesh(g,material);m.castShadow=true;m.receiveShadow=true;group.add(m);group.userData.ownedGeometries.push(g);}
 group.userData.streetLamps=[...(group.userData.streetLamps||[]),...lamps];
}

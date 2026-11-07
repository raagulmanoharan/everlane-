import {MeshStandardNodeMaterial} from './render/materials.js';

import {configureMaterialRelief} from './material-relief.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {posterGeometry} from './discovery-atlas.js';
import {configureSnowMaterial} from './snow.js';

const cell=n=>Math.floor((n+32)/64);
/** Tiny ordinary objects, never independent roadside monuments. Local front is +Z. */
export function discoverySolids(entry,sampleGround){
 const local=entry.kind==='survey_rest'?
  [[-.48,.70,0,.10,1.40,.10],[.48,.46,.10,.09,.92,.09]]:
  entry.kind==='late_table'?[[0,.39,0,1.05,.78,.64]]:
  entry.kind==='return_box'?[[0,.58,0,.73,1.16,.42]]:[];
 const angle=entry.rotation??entry.angle??0,c=Math.cos(angle),s=Math.sin(angle);
 return local.map(([x,y,z,w,h,d],i)=>{const wx=entry.x+x*c+z*s,wz=entry.z-x*s+z*c,ground=entry.kind==='survey_rest'?(sampleGround?.(wx,wz)??entry.y)-.06:entry.y;return{id:`${entry.id}:solid:${i}`,x:wx,y:ground+y,z:wz,halfExtents:[w/2,h/2,d/2],rotationY:angle};});
}

export function createDiscoveryRenderer(world){
 const owned=[];
 const material=options=>{const m=new MeshStandardNodeMaterial(options);owned.push(m);return m;};
 const wood=material({map:world.stoneTexture,color:0x6b6251,roughness:.96});
 const blue=material({color:0x38565b,metalness:.27,roughness:.46});
 const cream=material({color:0xd6d0bd,metalness:.12,roughness:.54});
 const metal=material({color:0x555d59,metalness:.62,roughness:.6});
 const red=material({color:0x85503d,roughness:.86});
 const dark=material({color:0x202b29,roughness:.9});
 const paper=material({color:0xbcb7a2,roughness:1,side:THREE.DoubleSide});
 const fabric=material({color:0x435c66,roughness:1,side:THREE.DoubleSide});
 world.architecture?.apply(wood,'wood');
 for(const m of [blue,cream,metal,red])world.architecture?.apply(m,'metal',{metalness:m===metal?.85:.12});
 for(const m of [wood,blue,cream,metal,red,fabric])configureSnowMaterial(m,world.surfaceUniforms?.surfaceSnow);
 configureMaterialRelief(wood,'wood',world.surfaceUniforms?.surfaceWetness);
 configureMaterialRelief(paper,'print',world.surfaceUniforms?.surfaceWetness);
 for(const m of [blue,cream,metal,red])configureMaterialRelief(m,'metal',world.surfaceUniforms?.surfaceWetness);
 function build(entry){
  const root=new THREE.Group(),batches=new Map();root.name=`Mere County ${entry.kind}`;
  function add(g,m){if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);}
  function box(x,y,z,w,h,d,m){const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);add(g,m);}
  function cylinder(x,y,z,r0,r1,h,m,segments=12){const g=new THREE.CylinderGeometry(r0,r1,h,segments);g.translate(x,y,z);add(g,m);}
  function torus(x,y,z,r,t,m,rx=0,ry=0){const g=new THREE.TorusGeometry(r,t,5,14);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);add(g,m);}
  function art(x,y,z,w,h,index){
   box(x,y,z-.05,w+.045,h+.045,.12,wood);
   const g=posterGeometry(w,h,index);g.translate(x,y,z+.012);add(g,world.discoveryArt);
   const back=posterGeometry(w,h,index);back.rotateY(Math.PI);back.translate(x,y,z-.112);add(back,world.discoveryArt);
  }
  function mug(x,y,z,m,turn=0){
   cylinder(x,y+.072,z,.062,.052,.144,m);
   cylinder(x,y+.146,z,.052,.052,.003,dark);
   torus(x,y+.149,z,.058,.005,cream,Math.PI/2);
   torus(x+Math.cos(turn)*.076,y+.078,z+Math.sin(turn)*.076,.044,.009,m,0,turn);
   // The worn enamel rim is the one small bright detail in an otherwise quiet composition.
  }
  function foldedMap(x,y,z){
   const positions=[[-.20,0,-.12],[0,.025,-.12],[.20,0,-.12],[-.20,0,.12],[0,.025,.12],[.20,0,.12]];
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions.flatMap(p=>[p[0]+x,p[1]+y,p[2]+z]),3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,.5,0,1,0,0,1,.5,1,1,1],2));g.setIndex([0,1,4,0,4,3,1,2,5,1,5,4]);g.computeVertexNormals();add(g,paper);
   for(const dx of [-.12,.06])box(x+dx,y+.012,z,.055,.003,.18,blue);
  }
  if(entry.kind==='survey_rest'){
   // A pair of survey stakes belongs at the edge of an existing overlook.
   const angle=entry.rotation??entry.angle??0,c=Math.cos(angle),s=Math.sin(angle);
   const base=(x,z)=>(world.groundHeightAt?.(entry.x+x*c+z*s,entry.z-x*s+z*c)??entry.y)-entry.y-.06;
   for(const [x,h,z]of [[-.48,1.4,0],[.48,.92,.1]]){const y=base(x,z);box(x,y+h/2,z,.075,h,.075,wood);box(x,y+h-.12,z+.001,.078,.24,.079,red);}
   // Driven posts follow the actual slope, rather than standing on metal shoes.
   const plateY=base(-.48,0);art(-.48,.97+plateY,.047,.54,.27,entry.posterIndex);
   box(-.48,.77+plateY,.055,.10,.025,.015,metal);
  }else if(entry.kind==='late_table'){
   // A service table at a real cafe/lodge apron, with two cups and a folded route map.
   for(const x of [-.42,.42])for(const z of [-.23,.23])box(x,.36,z,.045,.72,.045,metal);
   for(const z of [-.23,.23])box(0,.20,z,.88,.035,.035,metal);
   box(0,.755,0,1.05,.065,.64,wood);
   for(const x of [-.37,0,.37])box(x,.789,0,.012,.004,.61,dark);
   mug(-.27,.792,.10,blue,.12);mug(.25,.792,-.07,cream,Math.PI+.2);foldedMap(.08,.795,.20);
   // A small postcard lies among ordinary travel belongings; no exhibit-style label.
   const postcard=posterGeometry(.25,.125,entry.posterIndex);postcard.rotateX(-Math.PI/2);postcard.rotateY(.12);postcard.translate(-.045,.802,-.175);add(postcard,world.discoveryArt);
   // A folded wool cloth gives the recurring blue a plausible use and catches side light.
   box(-.31,.82,-.12,.28,.045,.25,fabric);
   for(const x of [-.36,-.31])box(x,.844,-.12,.015,.004,.25,cream);
  }else if(entry.kind==='return_box'){
   // A low public return box with a proper plinth, metal lid, slot and notice backboard.
   box(0,.05,0,.73,.10,.42,metal);
   box(0,.51,0,.66,.92,.36,blue);
   box(0,.99,.01,.72,.06,.42,metal);
   box(0,.84,.187,.48,.055,.012,dark);
   box(0,.79,.205,.52,.025,.065,blue);
   box(.21,.56,.19,.022,.14,.025,metal);
   for(const y of [.25,.65])box(-.30,y,.188,.035,.075,.018,metal);
   // The envelope is deliberately tucked into the slot, not scattered like generic litter.
   box(.06,.87,.205,.22,.10,.012,fabric);
   box(0,1.26,-.10,.66,.56,.045,wood);
   art(0,1.27,-.063,.56,.28,entry.posterIndex);
   box(0,1.57,-.02,.76,.045,.28,metal);
  }
  root.userData.ownedGeometries=[];
  for(const [m,parts]of batches){const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());if(!g)throw new Error('Discovery geometry attributes do not match');const mesh=new THREE.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);root.userData.ownedGeometries.push(g);}
  root.userData.discovery=entry;
  return root;
 }
 return {
  build,
  populate(group,entries,ox,oz){
   for(const entry of entries){if(cell(entry.x)!==Math.round(ox/64)||cell(entry.z)!==Math.round(oz/64))continue;
    const root=build(entry);root.position.set(entry.x-ox,entry.y,entry.z-oz);root.rotation.y=entry.rotation??entry.angle??0;group.add(root);
    (group.userData.discoveries ||= []).push({id:entry.id,kind:entry.kind,family:entry.family,hostId:entry.hostId,x:entry.x,y:entry.y,z:entry.z,posterIndex:entry.posterIndex});
   }
  },
  collidersNear(entries){return entries.flatMap(e=>discoverySolids(e,world.groundHeightAt?.bind(world)));},
  dispose(){owned.forEach(m=>m.dispose());}
 };
}

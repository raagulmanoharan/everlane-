import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sadHillLayout,SAD_HILL,hillHash as hash} from './sad-hill-layout.js';
import {sitePoint} from './authored-sites.js';

// Shared scanned materials + finite static instances. No per-grave Object3Ds,
// lights, frame callbacks, physics bodies, or procedural geometry while driving.
export function buildSadHill(t){
 const {world,root,plan,instanced,ownGeometry,material,add}=t;
 const p=plan.journey?plan:world.authored().plan('sad_hill');
 const kit=opts=>{const m=material({...Object.fromEntries(Object.entries(opts).filter(([,v])=>v!==undefined)),defines:{PERSISTENT_SCENERY:1}});m.userData.preserveUv=true;return m;};
 const rock=kit({map:world.rockTexture||world.stoneTexture,normalMap:world.sadStoneNormal,normalScale:new THREE.Vector2(.8,.8),roughnessMap:world.sadStoneRoughness,color:0xbbb6a5,roughness:.84});
 rock.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 float limestoneLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(limestoneLuma)*vec3(1.07,1.06,1.02),.82)*1.28;`);};rock.customProgramCacheKey=()=> 'sad-hill-limestone-v1';
 const wood=kit({map:world.sadWoodColor||world.stoneTexture,normalMap:world.sadWoodNormal,normalScale:new THREE.Vector2(.65,.65),roughnessMap:world.sadWoodRoughness,color:0xe0ded8,roughness:.9});
 wood.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),.50);`);};wood.customProgramCacheKey=()=> 'sad-hill-weathered-timber-v1';
 const soil=world.botanicalSoilTexture||world.forestTexture||world.gravelTexture;
 const earth=kit({map:soil,bumpMap:soil,bumpScale:.035,color:0xb1a18b,roughness:.97});
 const paving=kit({map:world.sadCobbleColor||world.stoneTexture,normalMap:world.sadCobbleNormal,normalScale:new THREE.Vector2(.9,.9),roughnessMap:world.sadCobbleRoughness,color:0xb6b5ab,roughness:.77});
 const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),rotation=new THREE.Quaternion(),euler=new THREE.Euler(),tint=new THREE.Color();
 const heightCache=new Map();
 const ground=(x,z)=>{const key=x.toFixed(3)+','+z.toFixed(3);if(heightCache.has(key))return heightCache.get(key);const q=sitePoint(p,x,z),y=world.groundHeightAt(q.x,q.z)-p.y;heightCache.set(key,y);return y;};
 function batch(geometry,mat,items,name){
  if(!items.length)return;
  const mesh=instanced(geometry,mat,items.length);mesh.name=name;
  for(let i=0;i<items.length;i++){
   const o=items[i];rotation.setFromEuler(euler.set(o.rx||0,o.ry||0,o.rz||0));
   matrix.compose(position.set(o.x,o.y,o.z),rotation,scale.set(o.w||1,o.h||1,o.d||1));mesh.setMatrixAt(i,matrix);
   const tone=o.tone??(.78+hash(i+53)*.22);tint.setRGB(tone,tone*(o.warm? .96:1),tone*(o.warm?.87:.96));mesh.setColorAt(i,tint);
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();mesh.computeBoundingBox();
 }
 const beam=(w,h,d)=>{
  const g=new THREE.BoxGeometry(w,h,d),v=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<v.count;i++){
   // Stay within one photographed plank. Longitudinal fibres follow each beam.
   uv.setXY(i,.28+(v.getX(i)/w)*.035,.15+(v.getY(i)/h+.5)*.76);
   if(v.getY(i)>h*.49)v.setY(i,v.getY(i)-hash(i+33)*.025);
  }g.computeVertexNormals();return g;
 };
 const upright=beam(.10,1,.075);upright.translate(0,.5,0);
 const arm=beam(.09,.53,.068);arm.rotateZ(Math.PI/2);arm.translate(0,.72,-.008);
 const cross=ownGeometry(mergeGeometries([upright,arm],false));arm.dispose();
 const stake=ownGeometry(upright); // Broken crosses retain only their upright.
 const fieldstone=ownGeometry(new THREE.IcosahedronGeometry(1,0));
 const v=fieldstone.attributes.position,uv=fieldstone.attributes.uv;
 // Coherent deformation by position keeps coincident face vertices connected.
 for(let i=0;i<v.count;i++){const x=v.getX(i),y=v.getY(i),z=v.getZ(i),n=1+.10*Math.sin(x*7+z*4)+.06*Math.cos(y*9-x*3);v.setXYZ(i,x*n,y*n,z*n);uv.setXY(i,x*.34+z*.13,y*.35+z*.18);}
 fieldstone.computeVertexNormals();
 const mound=ownGeometry(new THREE.IcosahedronGeometry(1,0));
 const {graves}=sadHillLayout();
 for(let sector=0;sector<4;sector++){
  const crosses=[],stakes=[],stones=[],mounds=[];
  for(const g of graves){if(Math.floor(g.angle/(Math.PI/2))!==sector)continue;
   const s=Math.sin(g.angle),c=Math.cos(g.angle),headX=g.x+s*.84,headZ=g.z+c*.84;
   const o={x:headX,y:ground(headX,headZ)-.055,z:headZ,w:.84+hash(g.id+19)*.34,h:g.height,d:.9+hash(g.id+39)*.2,ry:g.angle,rz:(hash(g.id+47)-.5)*.16,rx:(hash(g.id+49)-.5)*.09,tone:.7+hash(g.id+17)*.37,warm:true};
   if(g.stone)stones.push({...o,y:o.y+.34,w:.23,h:.43,d:.17,warm:false});else(g.broken?stakes:crosses).push({...o,h:g.broken?g.height*.58:g.height});
   mounds.push({x:g.x,y:ground(g.x,g.z)+.025,z:g.z,w:g.width*.52,h:.12+hash(g.id+81)*.07,d:g.length*.51,ry:g.angle,tone:.75+hash(g.id+189)*.23,warm:true});
   // Six irregular fieldstones suggest each low grave boundary; individual
   // stones are sunk into sampled terrain rather than hovering above a pad.
   for(let j=0;j<6;j++){
    const side=j<3?-1:1,along=(j%3-1)*.77,across=side*(g.width*.51),x=g.x+c*across+s*along,z=g.z-s*across+c*along;
    stones.push({x,y:ground(x,z)+.05,z,w:.16+hash(g.id*6+j+43)*.10,h:.10+hash(g.id*6+j+97)*.10,d:.24+hash(g.id*6+j+62)*.14,ry:g.angle+(hash(g.id*6+j+21)-.5)*.6,rx:(hash(g.id*6+j+31)-.5)*.3,tone:.68+hash(g.id*6+j+51)*.35});
   }
  }
  batch(cross,wood,crosses,`Sad Hill crosses ${sector}`);batch(stake,wood,stakes,`Sad Hill broken crosses ${sector}`);
  batch(fieldstone,rock,stones,`Sad Hill fieldstones ${sector}`);batch(mound,earth,mounds,`Sad Hill earth graves ${sector}`);
 }
 // The circular surface overlays the road by centimetres. Physics uses the
 // same level driving shelf: no raised plinth, kerb, or rectangular car park.
 const arena=new THREE.CylinderGeometry(SAD_HILL.arenaRadius,SAD_HILL.arenaRadius,.06,128,1),a=arena.attributes.position,u=arena.attributes.uv;
 for(let i=0;i<a.count;i++)u.setXY(i,a.getX(i)/3.7,a.getZ(i)/3.7);arena.translate(0,.085,0);add(arena,paving);
 const cobbles=[];
 for(let ring=0;ring<3;ring++){
  const radius=14.6-ring*.36,n=Math.round(radius*Math.PI*2/.41);
  for(let j=0;j<n;j++){const angle=j*Math.PI*2/n;cobbles.push({x:Math.sin(angle)*radius,y:.10,z:Math.cos(angle)*radius,w:.19,h:.045+hash(j+ring*17)*.03,d:.15,ry:angle,tone:.77+hash(j+ring*13)*.22});}
 }
 // Three worn ground positions recall the composition without character props.
 for(let i=0;i<3;i++){const angle=i*Math.PI*2/3+.3;for(let j=0;j<7;j++)cobbles.push({x:Math.sin(angle)*5+(hash(j+i*13)-.5)*.8,y:.10,z:Math.cos(angle)*5+(hash(j+i*17+31)-.5)*.8,w:.13,h:.035,d:.14,ry:j,tone:.9});}
 batch(fieldstone,rock,cobbles,'Sad Hill arena stonework');
 // Small limestone shoulders interrupt the open valley margins; low, broken
 // strata keep the grave field the subject rather than inventing a monument.
 const outcrops=[];
 for(const [x,z]of [[-200,80],[-211,-46],[-189,148],[210,115],[200,-35]])for(let layer=0;layer<3;layer++){
  const xx=x+layer*2,zz=z+layer*3;outcrops.push({x:xx,y:ground(xx,zz)+layer*1.6+.4,z:zz,w:10-layer*1.5,h:2.0-layer*.23,d:7-layer*.6,ry:hash(x+layer)*2,tone:.7+hash(z+layer)*.22});
 }
 batch(fieldstone,rock,outcrops,'Sad Hill valley limestone');
 root.userData.authoredPlants=[];
 for(let i=0;i<120;i++){
  const a=hash(i+21)*Math.PI*2,r=155+hash(i+61)*48,x=Math.sin(a)*r,z=Math.cos(a)*r;
  // Local lane clearance also excludes the outer return track.
  if(Math.abs(x)<11||Math.abs(x-176)<12||Math.abs(z-174)<12)continue;
  root.userData.authoredPlants.push({x,z,kind:i%5?'grass':'shrub',size:i%5?.35+hash(i)*.4:.65+hash(i)*.45});
 }
 root.userData.sadHill={graves:graves.length,rings:SAD_HILL.rings,diameter:SAD_HILL.radius*2,arenaDiameter:SAD_HILL.arenaRadius*2,representation:'shared static instances',materials:'Poly Haven CC0 scans',heightSamples:heightCache.size};
}

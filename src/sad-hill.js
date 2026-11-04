import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {sadHillLayout,SAD_HILL,sadHillGrowth,sadHillArenaWear,sadHillArenaCell,sadHillFootpath,hillHash as hash} from './sad-hill-layout.js';
import {sadHillArenaSurfaces} from './sad-hill-arena.js';
import {buildSadHillTribute} from './sad-hill-tribute.js';
import {sitePoint} from './authored-sites.js';
import {nearestJourney} from './authored-journeys.js';

// Shared scanned materials + finite static instances. No per-grave Object3Ds,
// lights, frame callbacks, physics bodies, or procedural geometry while driving.
export function buildSadHill(t){
 const {world,root,plan,instanced,ownGeometry,material,add,colliders}=t;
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
 const earth=kit({map:soil,normalMap:world.botanicalSoilNormal,normalScale:new THREE.Vector2(.32,.32),bumpMap:soil,bumpScale:.035,color:0x9d9685,roughness:.91});
 // This is one intentional ground insert over the supported route/terrain.
 // Minimal bias stabilizes contact; disjoint geometry owns the actual finish.
 const arenaDepth={polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-2};
 const paving=kit({map:rock.map,normalMap:rock.normalMap,normalScale:new THREE.Vector2(.65,.65),roughnessMap:rock.roughnessMap,vertexColors:true,color:0xffffff,roughness:.88,...arenaDepth});
 const arenaWetness=world.surfaceUniforms?.surfaceWetness||{value:.86};
 paving.userData.sadHillArenaMaterial={albedoEncoding:'linear',stoneAlbedoBeforeWeather:[.20,.52],wetMultiplier:[.80,1],mossMultiplierMinimum:.681,outerSoilMultiplierMinimum:.61,vertexTone:[.76,1.01],textureReadsAdded:0};
 paving.onBeforeCompile=shader=>{
  shader.uniforms.sadHillArenaWetness=arenaWetness;
  shader.vertexShader='varying vec2 vArenaLocal;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvArenaLocal=position.xz;');
  shader.fragmentShader='varying vec2 vArenaLocal; uniform float sadHillArenaWetness;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 // Rock Face 03 supplies photographed grain, not another dark paint layer.
 // Keep a bounded limestone reflectance before dampening, moss and each
 // stone's vertex tint. No emission, scene-light or exposure compensation.
 float stoneLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 float stoneReflectance=clamp(.18+stoneLuma*.90,.20,.52);
 diffuseColor.rgb=vec3(stoneReflectance)*vec3(1.02,1.01,.98);
 diffuseColor.rgb*=mix(1.,.80,clamp(sadHillArenaWetness,0.,1.));
 vec2 mossP=vArenaLocal;
 float mossPatch=sin(mossP.x*.65+sin(mossP.y*.37))*cos(mossP.y*.47-mossP.x*.15)*.5+.5;
 float moss=smoothstep(.53,.84,mossPatch)*(.25+.75*smoothstep(7.,15.,length(mossP)));
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.52,.62,.42),moss*.55);
 // Damp earth reaches different distances over the surviving edge stones.
 // Reuse the moss field; the centre retains its limestone response and the
 // already-broken physical boundary stays in place instead of a clean ring.
 float groundReclaim=smoothstep(11.8,15.4,length(mossP)+(mossPatch-.5)*1.6);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.58,.50),groundReclaim*.78);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=mix(1.,.79,clamp(sadHillArenaWetness,0.,1.));');
 };paving.customProgramCacheKey=()=> 'sad-hill-weathered-limestone-v5';
 const arenaSoil=kit({map:soil,bumpMap:soil,bumpScale:.025,color:0xb9bdaf,roughness:.98,...arenaDepth});
 arenaSoil.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 vArenaSoil;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvArenaSoil=position.xz;');
  shader.fragmentShader='varying vec2 vArenaSoil;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 float soilLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(soilLuma)*vec3(1.,1.04,.96),.80)*1.55+vec3(.016,.018,.013);
 float soilRim=smoothstep(13.5,15.5,length(vArenaSoil));
 diffuseColor.rgb*=1.-soilRim*.27;`);
 };arenaSoil.customProgramCacheKey=()=> 'sad-hill-disjoint-soil-infill-v2';
 const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),rotation=new THREE.Quaternion(),euler=new THREE.Euler(),tint=new THREE.Color();
 const heightCache=new Map();
 const ground=(x,z)=>{const key=x.toFixed(3)+','+z.toFixed(3);if(heightCache.has(key))return heightCache.get(key);const q=sitePoint(p,x,z),y=world.groundHeightAt(q.x,q.z)-p.y;heightCache.set(key,y);return y;};
 function batch(geometry,mat,items,name){
  if(!items.length)return;
  const mesh=instanced(geometry,mat,items.length);mesh.name=name;
  for(let i=0;i<items.length;i++){
   const o=items[i];if(o.quat)rotation.fromArray(o.quat);else rotation.setFromEuler(euler.set(o.rx||0,o.ry||0,o.rz||0));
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
 const timber=ownGeometry(beam(.10,1,.075));timber.translate(0,.5,0);
 const fieldstone=ownGeometry(new THREE.IcosahedronGeometry(1,0));
 const v=fieldstone.attributes.position,uv=fieldstone.attributes.uv;
 // Coherent deformation by position keeps coincident face vertices connected.
 for(let i=0;i<v.count;i++){const x=v.getX(i),y=v.getY(i),z=v.getZ(i),n=1+.10*Math.sin(x*7+z*4)+.06*Math.cos(y*9-x*3);v.setXYZ(i,x*n,y*n,z*n);uv.setXY(i,x*.34+z*.13,y*.35+z*.18);}
 fieldstone.computeVertexNormals();
 const normal=fieldstone.attributes.normal;
 for(let i=0;i<v.count;i++){const n=new THREE.Vector3(v.getX(i),v.getY(i),v.getZ(i)).normalize();n.lerp(new THREE.Vector3(normal.getX(i),normal.getY(i),normal.getZ(i)),.24).normalize();normal.setXYZ(i,n.x,n.y,n.z);}
 // Low settled earth follows the grave footprint rather than a half-sphere.
 // The scalloped rim sits below grade; sparse exposed centres remain readable.
 const mound=ownGeometry(new THREE.CircleGeometry(1,14));mound.rotateX(-Math.PI/2);
 const mp=mound.attributes.position,mu=mound.attributes.uv;
 for(let i=0;i<mp.count;i++){const x=mp.getX(i),z=mp.getZ(i),r=Math.hypot(x,z),angle=Math.atan2(x,z),edge=1+.08*Math.sin(angle*3)+.04*Math.cos(angle*7);mp.setXYZ(i,x*edge,r<.1?1:-.16,z*edge);mu.setXY(i,x*.63,z*.63);}
 mound.computeVertexNormals();
 const slab=(wide=false)=>{
  const shape=new THREE.Shape(),points=wide?[[-.48,0],[-.46,.71],[-.32,.85],[.23,.90],[.45,.75],[.49,0]]:[[-.32,0],[-.35,.79],[-.26,.96],[-.08,1.03],[.16,.94],[.31,.78],[.34,0]];
  shape.moveTo(...points[0]);for(const q of points.slice(1))shape.lineTo(...q);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:.15,bevelEnabled:true,bevelSize:.025,bevelThickness:.018,bevelSegments:1,steps:1});g.translate(0,0,-.075);
  const a=g.attributes.position,u=g.attributes.uv,n=g.attributes.normal;
  // Project the scanned stone across each face, including the narrow sides.
  // Front-only UVs collapse depth into a line and stretch the edge into stripes.
  for(let i=0;i<a.count;i++){
   const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
   if(ny>nx&&ny>nz)u.setXY(i,a.getX(i)*.7+.5,a.getZ(i)*.75+.5);
   else u.setXY(i,(nx>nz?a.getZ(i):a.getX(i))*.7+.5,a.getY(i)*.75);
  }return ownGeometry(g);
 };
 const slabs=[slab(false),slab(true)],markerQ=new THREE.Quaternion(),armQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-Math.PI/2),offset=new THREE.Vector3();
 const {graves,tribute}=sadHillLayout();
 for(let sector=0;sector<4;sector++){
  const timbers=[],headstones=[[],[]],stones=[],mounds=[];
  for(const g of graves){if(Math.floor(g.angle/(Math.PI/2))!==sector)continue;
   const s=Math.sin(g.angle),c=Math.cos(g.angle),headX=g.x+s*.84,headZ=g.z+c*.84;
   const o={x:headX,y:ground(headX,headZ)-.045,z:headZ,w:g.markerWidth,h:g.height,d:.68+hash(g.id+39)*.72,ry:g.angle+(hash(g.id+117)-.5)*.35,rz:g.lean,rx:(hash(g.id+49)-.5)*.22,tone:.72+hash(g.id+17)*.35,warm:true};
   if(g.stone)headstones[g.id%2].push({...o,w:.51+hash(g.id+62)*.55,h:g.height*.83,d:.65+hash(g.id+73)*1.1,warm:false});
   else if(!g.tribute){
    if(g.fallen){o.rx=1.36;o.y+=.04;}
    if(g.broken)o.h*=.51+hash(g.id+132)*.25;
    markerQ.setFromEuler(euler.set(o.rx,o.ry,o.rz));timbers.push({...o,quat:markerQ.toArray()});
    if(!g.broken){
     const span=.38+hash(g.id+124)*.41,armLevel=.57+hash(g.id+163)*.22;
     offset.set(-span/2,o.h*armLevel,-.012).applyQuaternion(markerQ);
     timbers.push({...o,x:o.x+offset.x,y:o.y+offset.y,z:o.z+offset.z,w:o.w*(.65+hash(g.id+180)*.35),h:span,d:o.d*.88,quat:markerQ.clone().multiply(armQ).toArray()});
    }
   }
   // Old graves settle into the turf. Only some retain an exposed low mound;
   // the other grave footprints are reclaimed by the normal grass pipeline.
   if(g.exposed)mounds.push({x:g.x,y:ground(g.x,g.z)-.006,z:g.z,w:g.width*.49,h:.025+hash(g.id+81)*.058,d:g.length*.48,ry:g.angle,tone:.80+hash(g.id+189)*.18,warm:true});
   for(let j=0;j<g.borderCount;j++){
    const side=j%2?-1:1,along=(hash(g.id*7+j+68)-.5)*g.length,across=side*g.width*(.38+hash(g.id*6+j+43)*.18),x=g.x+c*across+s*along,z=g.z-s*across+c*along;
    stones.push({x,y:ground(x,z)-.025+hash(g.id+j+97)*.07,z,w:.10+hash(g.id*6+j+43)*.17,h:.055+hash(g.id*6+j+97)*.13,d:.14+hash(g.id*6+j+62)*.20,ry:g.angle+(hash(g.id*6+j+21)-.5)*1.4,rx:(hash(g.id*6+j+31)-.5)*.5,tone:.68+hash(g.id*6+j+51)*.35});
   }
  }
  batch(timber,wood,timbers,`Sad Hill crosses ${sector}`);
  for(let i=0;i<2;i++)batch(slabs[i],rock,headstones[i],`Sad Hill worn stone markers ${sector}-${i}`);
  batch(fieldstone,rock,stones,`Sad Hill fieldstones ${sector}`);batch(mound,earth,mounds,`Sad Hill earth graves ${sector}`);
 }
 buildSadHillTribute(t,tribute,wood,ground);
 // Real gaps reveal damp soil. The shared physical shelf stays level, and all
 // stones settle below the old .115 m top rather than becoming car obstacles.
 const arena=sadHillArenaSurfaces(),arenaStats={...arena.stone.userData};add(arena.stone,paving);add(arena.soil,arenaSoil);
 // Two narrow footpaths use the historic gaps between rows. They reveal the
 // central circle without adding a pristine paved cross or moving any graves.
 const pathPositions=[],pathUv=[];
 for(const side of [-1,1])for(let x=15;x<149;x+=2){
  const points=[];
  for(const run of [x,Math.min(149,x+2)])for(const edge of [-1,1]){
   const xx=side*run,path=sadHillFootpath(xx,0),zz=.24*Math.sin(xx*.065)+edge*(path.halfWidth+.06*Math.sin(xx*.82+edge));
   points.push([xx,ground(xx,zz)+.016,zz]);
  }
  for(const indices of side>0?[[0,1,2],[1,3,2]]:[[0,2,1],[1,2,3]])for(const index of indices){const q=points[index];pathPositions.push(...q);pathUv.push(q[0]*.45,q[2]*.45);}
 }
 const footpaths=new THREE.BufferGeometry();footpaths.setAttribute('position',new THREE.Float32BufferAttribute(pathPositions,3));footpaths.setAttribute('uv',new THREE.Float32BufferAttribute(pathUv,2));footpaths.computeVertexNormals();add(footpaths,earth);
 const cobbles=[];
 // Three worn ground positions recall the composition without character props.
 for(let i=0;i<3;i++){const angle=i*Math.PI*2/3+.3;for(let j=0;j<7;j++)cobbles.push({x:Math.sin(angle)*5+(hash(j+i*13)-.5)*.8,y:.10,z:Math.cos(angle)*5+(hash(j+i*17+31)-.5)*.8,w:.13,h:.035,d:.14,ry:j,tone:.9});}
 // Buried fragments extend into the soil irregularly, retaining a legible old
 // circumference while breaking the boundary at worn routes and growth patches.
 for(let i=0;i<110;i++){
  const angle=i*Math.PI*2/110,r=14.3+hash(i+641)*2.0,x=Math.sin(angle)*r,z=Math.cos(angle)*r;
  if(Math.abs(x)<4.2||sadHillArenaWear(x,z)>.78)continue;
  cobbles.push({x,y:ground(x,z)+.015,z,w:.17+hash(i+681)*.24,h:.025+hash(i+702)*.035,d:.15+hash(i+731)*.22,ry:angle+hash(i)*.4,tone:.88+hash(i+151)*.13});
 }
 batch(fieldstone,rock,cobbles,'Sad Hill arena stonework');
 // Small limestone shoulders interrupt the open valley margins; low, broken
 // strata keep the grave field the subject rather than inventing a monument.
 const outcrops=[];
 for(const [x,z]of [[-200,80],[-211,-46],[-189,148],[210,115],[200,-35]])for(let layer=0;layer<3;layer++){
  const xx=x+layer*2,zz=z+layer*3;outcrops.push({x:xx,y:ground(xx,zz)+layer*1.6+.4,z:zz,w:10-layer*1.5,h:2.0-layer*.23,d:7-layer*.6,ry:hash(x+layer)*2,tone:.7+hash(z+layer)*.22});
 }
 const entrance=[],gateStone=ownGeometry(new RoundedBoxGeometry(1,1,1,1,.055));
 const gateVertices=gateStone.attributes.position;
 for(let i=0;i<gateVertices.count;i++){const x=gateVertices.getX(i),y=gateVertices.getY(i),z=gateVertices.getZ(i);gateVertices.setXYZ(i,x*(1+.12*Math.sin(y*9+z*7)),y+.045*Math.sin(x*8+z*11),z*(1+.09*Math.cos(x*11+y*6)));}gateStone.computeVertexNormals();
 for(const side of [-1,1]){
  const x=side*6.7,z=-157,y=ground(x,z),height=side<0?1.62:1.89;
  for(let layer=0;layer<5;layer++)for(const half of [-1,1])entrance.push({x:x+half*.28+(hash(layer+side*29)-.5)*.12,y:y+(layer+.5)*height/5+(hash(layer+half*11)-.5)*.055,z:z+(hash(layer+half*23)-.5)*.15,w:.51+hash(layer+half*33)*.14,h:height/5*(.82+hash(layer+half*41)*.22),d:.91+hash(layer+half*44)*.26,ry:(hash(layer+side*38)-.5)*.22,rz:(hash(layer+half*51)-.5)*.13,tone:.85+hash(layer+91)*.22});
  outcrops.push({x,y:y+height-.015,z,w:.70,h:.15,d:.62,ry:side*.12,tone:.98});
  colliders.push({center:[x,y+height/2,z],halfExtents:[.65,height/2,.65]});
  for(let j=0;j<18;j++)for(let layer=0;layer<2;layer++){
   if(layer===1&&hash(j+side*73)<.28)continue;
   const xx=side*(7.8+j*.93),zz=z+.16*Math.sin(j*.6)+(j/18)**2*2,yy=ground(xx,zz);
   entrance.push({x:xx+(hash(j+layer*13)-.5)*.12,y:yy+.20+layer*.32+(hash(j+layer*41)-.5)*.14,z:zz,w:.66+hash(j+49)*.52,h:.24+hash(j+layer*31)*.22,d:.64+hash(j+84)*.28,ry:(hash(j+side*62)-.5)*.40,rz:(hash(j+side*54)-.5)*.24,tone:.76+hash(j+18)*.31});
   if(layer===0&&j%3===0)outcrops.push({x:xx+side*.3,y:yy+.06,z:zz-1.1,w:.25+hash(j)*.23,h:.11,d:.26,ry:j,tone:.83});
   if(layer===1&&j%4===0)outcrops.push({x:xx,y:yy+.66,z:zz,w:.52,h:.12,d:.45,ry:j*.7,tone:.92});
  }
  // Short support bands follow the wall, leaving the whole road mouth open.
  for(const xx of [side*11.5,side*19.5]){const zz=z+(Math.abs(xx)-7.8)/17,yy=ground(xx,zz);colliders.push({center:[xx,yy+.48,zz],halfExtents:[4,.48,.65]});}
 }
 batch(fieldstone,rock,outcrops,'Sad Hill valley limestone and wall fragments');
 batch(gateStone,rock,entrance,'Sad Hill open dry-stone entrance');
 root.userData.authoredPlants=[];
 for(let i=0;i<100;i++){
  const angle=hash(i+820)*Math.PI*2,r=12.7+hash(i+191)*3,x=Math.sin(angle)*r,z=Math.cos(angle)*r,lane=nearestJourney(p,x,z);
  if(sadHillArenaWear(x,z)<.60||sadHillArenaCell(x,z).stone||lane&&lane.distance<lane.width/2+1.1)continue;
  root.userData.authoredPlants.push({x,z,kind:'grass',size:.22+hash(i+75)*.27});
 }
 for(let i=0;i<1150;i++){
  const a=hash(i+21)*Math.PI*2,r=28+Math.sqrt(hash(i+61))*211,x=Math.sin(a)*r,z=Math.cos(a)*r,growth=sadHillGrowth(x,z),lane=nearestJourney(p,x,z);
  const footpath=sadHillFootpath(x,z);
  if(growth<.53||lane&&lane.distance<lane.width/2+1.6||footpath.weight>.1&&footpath.distance<footpath.halfWidth+1||Math.abs(z+157)<4&&Math.abs(x)<27)continue;
  const inner=r<146,kind=inner?(i%7?'grass':'fern'):(i%4?'fern':'shrub');
  root.userData.authoredPlants.push({x,z,kind,size:inner?.45+growth*.55:.8+growth*.8});
 }
 root.userData.sadHill={graves:graves.length,rings:SAD_HILL.rings,diameter:SAD_HILL.radius*2,arenaDiameter:SAD_HILL.arenaRadius*2,arena:arenaStats,tribute:root.userData.sadHillTribute,representation:'shared static instances',materials:'Poly Haven CC0 scans',heightSamples:heightCache.size,entranceClearWidth:12.1,stoneMarkers:graves.filter(g=>g.stone).length,exposedMounds:graves.filter(g=>g.exposed).length,footpathTriangles:pathPositions.length/9,overgrowth:root.userData.authoredPlants.length};
}

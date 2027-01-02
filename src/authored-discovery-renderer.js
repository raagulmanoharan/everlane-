import {MeshStandardNodeMaterial} from './render/materials.js';
import {createArchitecturalGlass} from './architectural-glass.js';

import {configureMaterialRelief} from './material-relief.js';
import * as THREE from 'three';
import {roadCells} from './destination-road-network.js';
import {buildPavedArea} from './road-paving.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {wornSignFace,weatherSignPrint} from './sign-wear.js';
import {drawCountyMap,drawSurveyBillboard,isSurveyReference,surveyAddress} from './survey-wayfinding.js';
import {configureSnowMaterial} from './snow.js';
import {configureAuthoredWeathering} from './authored-material-weathering.js';
import {configureStructuralSampling} from './structural-material-sampling.js';
import {buildAuthoredSceneSteps} from './authored-discovery-scenes.js';
import {createWaterMaterial} from './water-material.js';
import {AUTHORED_DISCOVERIES,AUTHORED_DISCOVERY_BY_ID} from './authored-discovery-plans.js';
import {finishBuild} from './cooperative.js';

// The ten compositions follow the ImageGen reference generated before authoring:
// generated_images/exec-cc83b591-0249-40dd-ba6d-06fa014ce3c3.png.
// No site selection, random building generation or world-height mutation lives here.
const TWO_PI=Math.PI*2;
const hash=n=>{let x=Math.imul(n+11,374761393);x=Math.imul(x^(x>>>13),1274126177);return((x^(x>>>16))>>>0)/4294967295;};
// Reuse the bottom of the survey-print atlas. These enamel plates are small
// enough to read at the door or kiosk, with no extra texture per destination.
const plates=[
 ['NORTH MERIDIAN','OBSERVATORY  •  PROGRAMME CLOSED 1998'],
 ['ISOLATED','11 kV   /   FEEDER 03'],
 ['BLUE HOUR BATHS','PUBLIC SWIMMING   •   MAY – SEPT'],
 ['ORCHARD','PICTURE FIELD   •   BOX OFFICE'],
];
const plateHeight=60;

function makePrintAtlas(world){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.ceil(Math.ceil(AUTHORED_DISCOVERIES.length/2)*204.8)+plateHeight;
 const c=canvas.getContext('2d'),w=512,h=204.8;
 for(let i=0;i<AUTHORED_DISCOVERIES.length;i++){
  const site=AUTHORED_DISCOVERIES[i],x=(i%2)*w,y=Math.floor(i/2)*h;
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);
  const pale=[2,5,8,9].includes(i);c.fillStyle=pale?'#b9b7a3':'#283530';c.fillRect(0,0,w,h);
  c.strokeStyle=pale?'#4b5750':'#c5c0a7';c.fillStyle=c.strokeStyle;c.lineWidth=1.5;
  const ink=c.strokeStyle;c.strokeRect(9,8,w-18,h-16);
  // Every composition is a deliberately different ordinary printed object.
  c.save();c.translate(256,75);
  if(i===0||i===6){
   for(let k=0;k<8;k++){c.beginPath();c.ellipse(i===6?9:0,0,19+k*8,13+k*6,0,0,TWO_PI);c.stroke();}
   c.fillStyle=pale?'#bbb9a5':'#283530';c.fillRect(-14,-42,28,90);c.fillStyle=ink;
   if(i===0){c.beginPath();c.moveTo(-13,43);c.lineTo(-8,-32);c.lineTo(8,-32);c.lineTo(13,43);c.closePath();c.fill();c.fillRect(-12,-40,24,9);c.fillRect(-15,-44,30,4);}
   else{c.fillRect(-2,-42,4,84);for(let k=0;k<5;k++){c.beginPath();c.moveTo(-18,k*13-24);c.lineTo(18,k*13-15);c.stroke();}}
  }else if(i===1){
   for(let k=0;k<32;k++){const a=hash(k+3)*TWO_PI,r=15+hash(k+211)*78;c.fillRect(Math.cos(a)*r,Math.sin(a)*r*.52,1.5,1.5);}
   c.beginPath();c.moveTo(-74,25);c.lineTo(-37,-17);c.lineTo(8,1);c.lineTo(58,-32);c.lineTo(82,16);c.stroke();
   c.fillStyle='#283530';c.beginPath();c.arc(8,1,10,0,TWO_PI);c.fill();c.strokeStyle='#9d6c52';c.strokeRect(-3,-10,22,22);
  }else if(i===2){
   c.lineWidth=5;c.strokeRect(-66,-37,132,75);c.lineWidth=1;c.strokeRect(-59,-30,118,61);
   c.beginPath();c.moveTo(-130,45);c.bezierCurveTo(-70,24,-25,45,5,31);c.bezierCurveTo(39,20,80,38,136,29);c.stroke();
  }else if(i===3){
   c.fillRect(-4,-49,8,99);for(let k=0;k<14;k++){const yy=-45+k*7;c.fillRect(4,yy,k%2?14:25,2);}
   c.lineWidth=3;c.beginPath();c.moveTo(-150,15);c.lineTo(150,15);c.stroke();c.fillStyle='#9a654d';c.fillRect(-4,-18,8,11);
  }else if(i===4){
   for(let k=-1;k<=1;k++){const xx=k*58,yy=k===0?-6:3;c.strokeRect(xx-14,yy-19,28,29);c.fillRect(xx-18,yy+13,36,3);c.fillRect(xx-16,yy+15,3,24);c.fillRect(xx+13,yy+15,3,24);}
   c.beginPath();c.moveTo(-138,43);c.lineTo(138,43);c.stroke();
  }else if(i===5){
   c.lineWidth=2;c.beginPath();c.arc(0,0,44,0,TWO_PI);c.stroke();for(let k=0;k<12;k++){if(k===3)continue;const a=k*TWO_PI/12;c.beginPath();c.moveTo(Math.sin(a)*35,-Math.cos(a)*35);c.lineTo(Math.sin(a)*39,-Math.cos(a)*39);c.stroke();}
   c.beginPath();c.moveTo(-2,0);c.lineTo(24,-12);c.moveTo(0,0);c.lineTo(34,9);c.stroke();
  }else if(i===7){
   c.fillRect(-110,-33,220,70);c.strokeStyle='#283530';c.lineWidth=4;for(const xx of [-18,17]){c.beginPath();c.moveTo(xx,43);c.lineTo(xx,-24);c.quadraticCurveTo(xx,-43,xx-14,-43);c.stroke();}for(let k=0;k<5;k++){c.beginPath();c.moveTo(-18,-19+k*11);c.lineTo(17,-19+k*11);c.stroke();}
  }else if(i===8){
   c.lineWidth=3;c.strokeRect(-32,-46,64,92);c.strokeRect(-27,-39,54,85);c.lineWidth=1;c.strokeRect(-20,-30,40,25);c.strokeRect(-20,4,40,32);c.beginPath();c.arc(18,0,2,0,TWO_PI);c.fill();
   c.fillRect(-43,-50,86,4);c.fillRect(-39,46,78,4);
  }else if(i===11){
   for(let ring=0;ring<7;ring++){c.beginPath();c.ellipse(0,0,26+ring*9,13+ring*5,0,0,TWO_PI);c.stroke();}
   c.fillStyle='#283530';c.fillRect(-5,-50,10,100);
   c.fillStyle=ink;for(let k=0;k<3;k++){const a=k*TWO_PI/3;c.beginPath();c.arc(Math.sin(a)*13,Math.cos(a)*7,2,0,TWO_PI);c.fill();}
  }else if(i===10){
   for(let ring=0;ring<7;ring++){c.beginPath();c.ellipse(0,0,22+ring*10,20+ring*5,.08*ring,0,TWO_PI);c.stroke();}
   // Unbroken growth rings hint at the old forest, never a hole in a trunk.
  }else{
   c.beginPath();c.moveTo(-26,43);c.bezierCurveTo(72,-7,42,-65,-13,-23);c.bezierCurveTo(-45,1,-28,24,-26,43);c.stroke();c.beginPath();c.moveTo(-26,43);c.lineTo(27,-27);c.stroke();for(let k=0;k<5;k++){c.beginPath();c.moveTo(-17+k*8,30-k*10);c.lineTo(-23+k*7,2-k*7);c.stroke();}
  }
  c.restore();c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
  const size=site.billboard.title.length>24?20:24;c.font=`600 ${size}px Georgia`;
  c.fillText(site.billboard.title,256,143,475);
  // Existing artwork doubles as the distant clue print: a frozen destination
  // address, never a fabricated distance/turn from an unrelated county road.
  c.font='15px monospace';c.fillText(surveyAddress(world.authored().plan(site.id)),256,174,470);
  c.font='10px Arial';c.fillText('FIND THE LOCAL SURVEY MAP AT THIS ROUTE ADDRESS',256,194,470);
  c.fillStyle=pale?'rgba(40,45,35,.10)':'rgba(208,205,175,.10)';
  for(let k=0;k<1100;k++)c.fillRect(hash(k+i*31)*w,hash(k+900+i*87)*h,.5+hash(k+33)*2,hash(k+71)*5+.5);weatherSignPrint(c,w,h,i+43,{paper:true});
  c.restore();
 }
 const span=canvas.width/plates.length;
 for(const [i,[title,sub]]of plates.entries()){
  c.save();c.translate(i*span,canvas.height-plateHeight);
  c.fillStyle=['#2d433e','#763f31','#365658','#584735'][i];c.fillRect(0,0,span,plateHeight);
  c.strokeStyle=c.fillStyle='#e4dcc2';c.lineWidth=1;c.strokeRect(5,5,span-10,plateHeight-10);
  c.textAlign='center';c.font='bold 23px Georgia';c.fillText(title,span/2,30,span-24);
  c.font='bold 11px sans-serif';c.fillText(sub,span/2,47,span-24);
  c.fillStyle='rgba(54,36,29,.28)';
  for(let j=0;j<50;j++)c.fillRect(4+hash(i*79+j)*(span-8),5,1+hash(j)*2,hash(3*j)*11);
  c.restore();
 }
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
 return texture;
}

function makeMap(world){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 drawCountyMap(canvas.getContext('2d'),world.authored().all());
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;return texture;
}

export function createAuthoredDiscoveryRenderer(world){
 const activePrints=new WeakMap();
 const ownedMaterials=[],textures=[],colliderCache=new Map(),templates=new Map(),billboardPrints=new Map(),referenceFaces=new Map();
 const mat=opts=>{const m=new MeshStandardNodeMaterial(opts);ownedMaterials.push(m);return m;};
 const stone=world.stoneTexture,asphalt=world.asphaltTexture;
 // Cast concrete and coated metal must not inherit the old stone wall's
 // repeated mortar blocks. Reuse the registered, seamless aggregate set.
 const aggregate=world.pavements?.concrete;
 const mineral={map:aggregate?.map||stone,normalMap:aggregate?.normalMap||null,normalScale:new THREE.Vector2(.38,.38),roughnessMap:aggregate?.roughnessMap||null};
 const concrete=mat({...mineral,color:0x92988e,roughness:.94});
 const pale=mat({...mineral,color:0xbac0af,roughness:.92});
 const metal=mat({...mineral,normalScale:new THREE.Vector2(.11,.11),color:0x48574f,metalness:.48,roughness:.68});
 const silver=mat({...mineral,normalScale:new THREE.Vector2(.08,.08),color:0x95a19a,metalness:.42,roughness:.69});
 const copper=mat({...mineral,normalScale:new THREE.Vector2(.10,.10),color:0x70918a,metalness:.38,roughness:.82});
 const dark=mat({...mineral,color:0x26302e,roughness:.85});
 const red=mat({...mineral,normalScale:new THREE.Vector2(.13,.13),color:0x704139,metalness:.18,roughness:.82});
 const blue=mat({...mineral,normalScale:new THREE.Vector2(.13,.13),color:0x52625d,metalness:.20,roughness:.81});
 const wood=world.buildingKit?.wood||mat({map:stone,color:0x746d56,roughness:.91});
 const pavement=world.pavements?.asphalt||mat({map:asphalt,bumpMap:asphalt,bumpScale:.025,color:0x73786b,roughness:.88});
 const gravel=mat({map:world.gravelTexture||stone,bumpMap:world.gravelTexture||stone,bumpScale:.04,color:0x8c8975,roughness:1});
 const glass=createArchitecturalGlass({backed:true,wetness:world.surfaceUniforms?.surfaceWetness});ownedMaterials.push(glass);
 const water=createWaterMaterial(world.waterUniforms);ownedMaterials.push(water);
 if(!world.waterUniforms)textures.push(water.userData.water.uniforms.waterRipple.value);
 const conservatoryGlass=createArchitecturalGlass({wetness:world.surfaceUniforms?.surfaceWetness});ownedMaterials.push(conservatoryGlass);
 const amber=mat({color:0xffcb83,emissive:0xff963e,emissiveIntensity:1.7,roughness:.32});
 // Keep the existing accent batch, but let only the night sky supply cool fill.
 const cyan=mat({color:0xe2c3a0,emissive:0xffb477,emissiveIntensity:1.5,roughness:.35});
 const warning=mat({color:0xff3524,emissive:0xff1e16,emissiveIntensity:1.25,roughness:.4});
 const ink=mat({color:0xb2af92,roughness:.9});
 const atlas=makePrintAtlas(world),mapTexture=makeMap(world);textures.push(atlas,mapTexture);
 const art=mat({map:atlas,color:0xc3c4b3,roughness:.92});
 art.userData.surveyReference=true;
 // Face placeholders belong to the shared frame template. Real print materials
 // are attached only to a rendered instance, not while querying its colliders.
 const printFaces=[0,1].map(face=>{const m=mat({roughness:.9});m.userData.surveyPrint=true;m.userData.surveyFace=face;return m;});
 const mapMaterial=mat({map:mapTexture,color:0xc4c7b8,roughness:.91});
 configureMaterialRelief(art,'print',world.surfaceUniforms?.surfaceWetness);configureMaterialRelief(mapMaterial,'print',world.surfaceUniforms?.surfaceWetness);
 const count={builds:0,triangles:0,maxTriangles:0,maxDrawCalls:0};
 for(const [m,kind] of [[concrete,'concrete'],[pale,'plaster'],[metal,'steel'],[silver,'galvanized'],[copper,'copper'],[dark,'dark'],[red,'paint'],[blue,'paint'],[gravel,'gravel']]){
  if(world.architecture&&kind!=='gravel')world.architecture.apply(m,['concrete','plaster'].includes(kind)?kind:'metal',{metalness:['paint','dark'].includes(kind)?.16:.85});
  else if(aggregate&&kind!=='gravel')m.color.multiplyScalar(.86);
  configureSnowMaterial(m,world.surfaceUniforms?.surfaceSnow);
  configureAuthoredWeathering(m,kind,world.surfaceUniforms?.surfaceWetness);
  if(kind!=='gravel'&&!world.architecture)configureStructuralSampling(m,{metresPerTile:4});
 }

 function* assemble(plan,{billboardOnly=false}={}){
  const baseSpec=AUTHORED_DISCOVERY_BY_ID[plan.siteId||plan.kind||plan.id];
  const spec=plan.pilotRevision?{...baseSpec,...plan}:baseSpec;
  if(!spec)throw new Error(`Unknown authored discovery: ${plan.kind||plan.id}`);
  const root=new THREE.Group();root.name=spec.name;
  root.position.set(plan.x||0,plan.y||0,plan.z||0);root.rotation.y=plan.angle||0;
  const depth=plan.depth||spec.depth,index=AUTHORED_DISCOVERIES.indexOf(baseSpec);
  const parts=new Map(),colliders=[],geometries=[],lightSources=[],pavedAreaCells=[];root.userData.practicalLights=[];
  const commands=[],sources=new Set(),privateMaterials=[],privateTextures=[];
  const isolated=!billboardOnly&&plan.headland==='meridian';
  let complete=false;
  root.userData.ownedGeometries=geometries;
  const ownGeometry=g=>{if(!geometries.includes(g))geometries.push(g);return g;};
  const instanced=(g,m,count)=>{const mesh=new THREE.InstancedMesh(ownGeometry(g),m,count);mesh.receiveShadow=true;mesh.castShadow=false;root.add(mesh);return mesh;};
  const material=opts=>{const m=mat(opts);privateMaterials.push(m);return m;};
  function light(x,y,z,options={}){lightSources.push({x,y,z,...options});}
  function append(g,m,projectUv,vertexColors){
   sources.add(g);
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
   if(projectUv){const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(Math.abs(n.getX(i))>.65?p.getZ(i):p.getX(i))*.3,(Math.abs(n.getY(i))>.65?p.getZ(i):p.getY(i))*.3);}
   for(const a of Object.keys(g.attributes))if(!['position','normal','uv',...(vertexColors?['color']:[])].includes(a))g.deleteAttribute(a);
   if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g);
  }
  function defer(factory,m){
   if(isolated&&(m===amber||m===warning||m===cyan))m=dark;
   const projectUv=m!==art&&m!==mapMaterial&&!m.userData.surveyPrint&&!m.userData.preserveUv,vertexColors=m.vertexColors;
   commands.push(()=>append(factory(),m,projectUv,vertexColors));
  }
  function add(g,m){sources.add(g);defer(()=>g,m);}
  function solid(x,y,z,w,h,d){colliders.push({center:[x,y,z],halfExtents:[w/2,h/2,d/2]});}
  function box(x,y,z,w,h,d,m=concrete,hit=false){defer(()=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);return g;},m);if(hit)solid(x,y,z,w,h,d);}
  function cylinder(x,y,z,rt,rb,h,m=concrete,segments=18,hit=false){defer(()=>{const g=new THREE.CylinderGeometry(rt,rb,h,segments);g.translate(x,y,z);return g;},m);if(hit)solid(x,y,z,Math.max(rt,rb)*2,h,Math.max(rt,rb)*2);}
  function beam(a,b,r=.045,m=metal,sides=6){a=[...a];b=[...b];defer(()=>{const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),delta=q.clone().sub(p);const g=new THREE.CylinderGeometry(r,r,delta.length(),sides);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));g.translate((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2);return g;},m);}
  function panel(x,y,z,w,h,m=glass,rx=0){defer(()=>{const g=m===mapMaterial||m.userData.surveyPrint?wornSignFace(w,h,index+13):new THREE.PlaneGeometry(w,h);g.rotateY(Math.PI);if(rx)g.rotateX(rx);g.translate(x,y,z);return g;},m);}
  function enamel(plate,x,y,z,w,h){
   box(x,y,z+.054,w+.1,h+.1,.09,metal);
   defer(()=>{
    const g=wornSignFace(w,h,plate+30),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(plate+.01+uv.getX(i)*.98)/plates.length,(2+uv.getY(i)*(plateHeight-4))/atlas.image.height);
    g.rotateY(Math.PI);g.translate(x,y,z);return g;
   },art);
  }

  function rail(x0,z0,x1,z1,y=.06){
   const length=Math.hypot(x1-x0,z1-z0),n=Math.ceil(length/3.2);
   for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;box(x,y+.56,z,.11,1.12,.11,metal);box(x,y+.04,z,.28,.08,.28,metal);}
   for(const h of [.48,1.05])beam([x0,y+h,z0],[x1,y+h,z1],.055,metal);
   // A rail is physically continuous, without a body for every small post.
   solid((x0+x1)/2,y+.54,(z0+z1)/2,Math.max(.16,Math.abs(x1-x0)),1.08,Math.max(.16,Math.abs(z1-z0)));
  }
  function lamp(x,z,y=3.4,m=amber){light(x,y-.1,z,{kind:'street',ground:0});root.userData.practicalLights.push({kind:"campus",position:[x,y-.1,z],target:[x,.06,z],power:520,range:24,angle:.98,color:m===cyan?0x96d4cc:0xffc28b});cylinder(x,y/2,z,.055,.072,y,metal,8);box(x,y+.05,z,.55,.12,.38,metal);box(x,y-.03,z,.42,.04,.27,m);box(x,.05,z,.30,.1,.30,concrete);}
  function bollard(x,z){cylinder(x,.37,z,.075,.095,.74,metal,8);cylinder(x,.70,z,.079,.079,.10,amber,8);}
  function windowRow(x,y,z,count,step=2.4,w=1.4,h=1.7,lit=-1){for(let i=0;i<count;i++){const xx=x+i*step;if(i===lit)light(xx,y,z-.25,{power:110});box(xx,y,z,w+.12,h+.12,.12,metal);panel(xx,y,z-.071,w,h,i===lit?amber:glass);box(xx,y,z-.09,.045,h,.03,metal);box(xx,y+.04,z-.09,w,.045,.03,metal);box(xx,y-h/2-.1,z-.12,w+.25,.14,.30,concrete);}}
  function door(x,z,y=1.3,m=blue){
   const occupied=!isolated&&spec.id!=='blue_hour_lido'&&spec.id!=='orchard_screen';
   if(occupied)root.userData.practicalLights.push({kind:'porch',position:[x,y+1.25,z-.32],target:[x,.06,z-2.6],power:420,range:14,angle:1.0,color:0xffc28b});
   box(x,y,z,1.35,2.6,.13,m);box(x+.46,y-.12,z-.09,.07,.32,.09,silver);panel(x,y+.52,z-.08,.8,.65,glass);
   box(x,y+1.42,z-.2,1.8,.16,.6,metal);box(x,y+1.31,z-.31,.40,.05,.2,occupied?amber:dark);
  }
  function bench(x,z){for(let i=0;i<4;i++)box(x,.49,z+(i-1.5)*.14,2.1,.08,.12,wood);for(let i=0;i<3;i++)box(x,.79+i*.14,z+.32,2.1,.10,.07,wood);for(const xx of [-.82,.82]){box(x+xx,.26,z,.07,.46,.49,metal);box(x+xx,.75,z+.32,.065,.7,.065,metal);}}

  function footprint(w,d,x=0,z=0,m=pavement,clipToRoads=m===pavement){
   const top=m===ink?.075:clipToRoads?.06:m===concrete?.038:.018;
   if(!clipToRoads||!plan.journey){box(x,top-.008,z,w,.016,d,m);return;}
   const points=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([sx,sz])=>{const lx=x+sx*w/2,lz=z+sz*d/2;return[plan.x+lx*plan.c+lz*plan.s,plan.y+top,plan.z-lx*plan.s+lz*plan.c];});
   const previousAreas=[...pavedAreaCells],area={points,faces:null};
   pavedAreaCells.push({points:[points[0],points[3],points[1],points[2]]});
   (root.userData.pavedAreas||=[]).push(area);
   const projectUv=m!==art&&m!==mapMaterial&&!m.userData.surveyPrint&&!m.userData.preserveUv,vertexColors=m.vertexColors;
   commands.push(function*(){
    const faces=yield* buildPavedArea(points,[...roadCells(plan),...previousAreas]);area.faces=faces;
    if(!faces.length)return;
    const vertices=faces.flatMap(face=>face.flatMap(([wx,wy,wz])=>{const dx=wx-plan.x,dz=wz-plan.z;return[dx*plan.c-dz*plan.s,wy-plan.y,dx*plan.s+dz*plan.c];}));
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(vertices.length/3*2),2));g.computeVertexNormals();append(g,m,projectUv,vertexColors);
   });
  }

  function parkLines(x,z,n=5){for(let i=0;i<=n;i++)box(x+i*2.8,.075,z,.065,.014,5.1,ink);box(x+n*1.4,.075,z+2.53,n*2.8,.014,.065,ink);}
  function stairs(x,z,w,n,rise=.16,tread=.45){for(let i=0;i<n;i++)box(x,(i+1)*rise/2,z+i*tread,w,(i+1)*rise,tread+.03,concrete);}
  function rubble(x,z,countR=10){for(let i=0;i<countR;i++)defer(()=>{const g=new THREE.IcosahedronGeometry(.12+hash(i+index*17)*.24,0);g.scale(1,.45,.8);g.rotateY(hash(i+83)*TWO_PI);g.translate(x+(hash(i+22)-.5)*3,.05,z+(hash(i+41)-.5)*2);return g;},concrete);}
  function hatch(x,y,z){box(x,y,z,1.5,.08,1.1,metal);for(let i=0;i<7;i++)box(x-.6+i*.2,y+.05,z,.04,.025,.9,dark);}
  function returnSign(x,y,z){light(x,y,z-.3,{power:200});
   // Tubes spelling RETURN, rather than a luminous rectangle pretending to be signage.
   const glyphs={R:[[[0,0],[0,1],[.7,1],[.7,.55],[0,.55]],[[.25,.55],[.75,0]]],E:[[[.75,1],[0,1],[0,0],[.75,0]],[[0,.52],[.60,.52]]],T:[[[0,1],[.8,1]],[[.4,1],[.4,0]]],U:[[[0,1],[0,.1],[.15,0],[.65,0],[.8,.1],[.8,1]]],N:[[[0,0],[0,1],[.8,0],[.8,1]]]};
   const label='RETURN',scale=.56;
   for(let i=0;i<label.length;i++)for(const line of glyphs[label[i]])for(let j=1;j<line.length;j++){
    const a=line[j-1],b=line[j];beam([x-(i-3)*.54-a[0]*scale,y-.28+a[1]*scale,z],[x-(i-3)*.54-b[0]*scale,y-.28+b[1]*scale,z],.023,amber,5);
   }
  }
  function practicalGate(z){
   // Parked open wings sit along the lane. Nothing crosses the entrance.
   for(const s of [-1,1]){box(s*5,1.45,z,.48,2.9,.48,concrete,true);for(const h of [.35,1.3,2.3])beam([s*5,h,z],[s*5,h,z+5],.04,metal);for(let k=0;k<=10;k++)box(s*5,1.25,z+k*.5,.04,2.1,.04,metal);bollard(s*5.7,z+1);}
  }
  function billboard(){
   const w=plan.billboardWidth||spec.billboard.width,h=plan.billboardHeight||spec.billboard.height;
   // This is a separate world clue: origin at the posts, print faces local -Z.
   const x=0,z=0,y=6+h*.5;
   for(const [i,dx]of [-w*.32,w*.32].entries()){
    const ground=Number.isFinite(plan.footHeights?.[i])?plan.footHeights[i]:0;
    if(ground>5.8)throw new Error('Billboard support grade exceeds fixed header clearance');
    box(x+dx,(6.6+ground)/2,z+.35,.35,6.6-ground,.42,metal,true);box(x+dx,ground+.12,z+.6,1.9,.24,2.8,concrete);
    beam([x+dx,ground+.2,z+1.6],[x+dx,5.7,z+1.6],.14,metal);
    for(let y=ground+.4;y<5.7;y+=1.5){beam([x+dx,y,z],[x+dx,Math.min(5.7,y+1.4),z+1.6],.075,metal);beam([x+dx,y,z+1.6],[x+dx,Math.min(5.7,y+1.4),z],.075,metal);}
   }
   box(x,y,z+.2,w+.45,h+.45,.75,metal);
   for(const reverse of [false,true]){
    const directionMaterial=printFaces[reverse?1:0];
    if(reverse){const g=wornSignFace(w,h,index+13);g.translate(x,y,z+.62);add(g,directionMaterial);}
    else panel(x,y,z-.23,w,h,directionMaterial);
   }
   // A loosened lower trim strip and exposed rusty attachment remain outside
   // the reading area; the frame is no longer a perfectly machined rectangle.
   const bent=new THREE.BoxGeometry(w*.13,.16,.20);bent.rotateZ(index%2?-.12:.12);bent.translate(w*.39,y-h/2-.20,z+.2);add(bent,metal);
   box(w*.45,y-h/2-.20,z-.02,w*.035,.17,.10,red);
   for(const yy of [-h*.45,0,h*.45])box(x,y+yy,z+.22,w,.08,.12,silver);
   box(x,y-h/2-.25,z+.75,w+.4,.10,1.2,metal);
   for(const yy of [y-h/2+.3,y+h/2-.3])for(let xx=-w/2;xx<w/2;xx+=4)beam([xx,yy,z+.25],[Math.min(xx+4,w/2),yy+(yy<y?h-0.6:-(h-.6)),z+.25],.055,metal);
   for(const dx of [-.27,.27])beam([x+w*.44+dx,.3,z+.75],[x+w*.44+dx,y-h/2,z+.75],.04,metal);
   for(let yy=.6;yy<y-h/2;yy+=.35)beam([x+w*.44-.27,yy,z+.75],[x+w*.44+.27,yy,z+.75],.03,metal);
   for(const reverse of [false,true])for(let i=0;i<3;i++){
    const xx=x+(i-1)*w*.32,front=reverse?1.15:-.7;
    beam([xx,y+h*.5,z+.2],[xx,y+h*.5+.7,z+front],.06,metal);box(xx,y+h*.5+.65,z+front,.66,.12,.43,metal);box(xx,y+h*.5+.57,z+front,.54,.035,.28,amber);
    root.userData.practicalLights.push({kind:'billboard',position:[xx,y+h*.5+.51,z+front],target:[xx,y-h*.20,z+(reverse?.64:-.24)],power:2400,range:24,angle:1.12,penumbra:.68,color:0xffd5a2});
   }
   for(const xx of [-w*.46,w*.46])for(const yy of [-h*.4,h*.4])cylinder(x+xx,y+yy,z-.24,.04,.04,.04,silver,6);
   solid(x,y,z+.2,w+.45,h+.45,.75);
  }

  try{
  // The first yield establishes private ownership only. Collider metadata is
  // explicitly marked ready after the complete (also incremental) plan phase.
  yield root;
  if(billboardOnly)billboard();
  else{
   if(spec.id==='relay_garden')practicalGate(-depth*.5+3);
   yield* buildAuthoredSceneSteps(spec,{world,root,plan,light,colliders,box,cylinder,beam,panel,enamel,solid,add,deferGeometry:defer,deferBuild:task=>commands.push(task),instanced,ownGeometry,ownTexture:texture=>{textures.push(texture);privateTextures.push(texture);return texture;},material,rail,lamp,bollard,windowRow,door,bench,footprint,parkLines,stairs,rubble,hatch,returnSign,concrete,pale,metal,silver,dark,red,blue,wood,pavement,gravel,glass,conservatoryGlass,water,amber,cyan,warning,ink,copper});
   if(isolated){
    // The island's breaker is open. Keep the dead luminaires and poles in
    // their original positions, but never send them to the local light pools.
    lightSources.length=0;
    root.userData.practicalLights.length=0;
    root.userData.redFillZones=[];
    root.userData.campusLightFixtures=[];
   }
  }
  // Collider planning is complete before visual allocation. Physics can query
  // these immutable descriptors without draining the destination's mesh work.
  root.userData.authoredColliders=colliders;
  colliderCache.set((billboardOnly?'billboard:':'site:')+spec.id,colliders);
  yield;
  for(let i=0;i<commands.length;i++){const task=commands[i]();if(task?.next)yield* task;if(i%8===7)yield;}
  commands.length=0;
  for(const [material,gs]of parts){yield;const geometry=mergeGeometries(gs,false);gs.forEach(g=>{g.dispose();sources.delete(g);});if(!geometry)throw new Error(`Invalid authored geometry batch: ${spec.id}`);geometries.push(geometry);geometry.computeBoundingSphere();const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=false;mesh.receiveShadow=true;root.add(mesh);}
  let triangles=0,drawCalls=0;root.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);drawCalls++;}});
  root.userData.lightSources=lightSources;root.userData.ownedGeometries=geometries;root.userData.authoredColliders=colliders;root.userData.authoredDiscovery={id:spec.id,name:spec.name,mapCode:spec.mapCode,triangles,drawCalls,role:billboardOnly?'billboard':'destination'};
  count.builds++;count.triangles+=triangles;count.maxTriangles=Math.max(count.maxTriangles,triangles);count.maxDrawCalls=Math.max(count.maxDrawCalls,drawCalls);
  complete=true;
  return root;
  }finally{
   if(!complete){
    root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    for(const g of new Set([...geometries,...sources]))g.dispose();
    for(const m of privateMaterials){m.dispose();ownedMaterials.splice(ownedMaterials.indexOf(m),1);}
    for(const t of privateTextures){t.dispose();textures.splice(textures.indexOf(t),1);}
   }
  }
 }
 function templateRecord(plan,billboardOnly=false){
  const collisionKey=(billboardOnly?'billboard:':'site:')+(plan.siteId||plan.kind||plan.id);
  // Asynchronous model arrival must never invalidate an active physics or
  // streaming iterator. Fallback and detailed shells share the same solids.
  const detailed=!billboardOnly&&plan.headland&&world.headlandModels?.has(plan);
  const key=detailed?collisionKey+':blender':collisionKey;
  if(!templates.has(key)){
   const task=assemble(plan,{billboardOnly}),root=task.next().value;
   templates.set(key,{key,collisionKey,root,owned:root.userData.ownedGeometries,task,ready:false});
  }
  return templates.get(key);
 }
 function invalidateTemplate(record,error){
  record.error=error;
  const task=record.task;record.task=null;
  if(templates.get(record.key)===record)templates.delete(record.key);
  task?.return();
 }
 function advanceTemplate(record){
  if(record.error)throw record.error;
  try{
   const result=record.task.next();
   if(result.done){
    if(result.value!==record.root||!colliderCache.has(record.collisionKey))throw new Error(`Incomplete authored template: ${record.key}`);
    // Object3D.clone serializes userData. Shared geometry ownership stays out
    // of it, so a streamed clone never copies or disposes template buffers.
    record.root.userData.ownedGeometries=[];
    record.root.position.set(0,0,0);record.root.rotation.set(0,0,0);
    record.ready=true;record.task=null;
   }
   return result;
  }catch(error){
   // A generator that threw is permanently closed. Never retain it as the
   // pending template: metadata fallback would spin, and a visual retry could
   // mistake its undefined final value for a complete, already-disposed root.
   try{invalidateTemplate(record,error);}
   catch(cleanup){throw new AggregateError([error,cleanup],'Authored template and cleanup failed',{cause:error});}
   throw error;
  }
 }
 function* templateSteps(plan,billboardOnly=false){
  const record=templateRecord(plan,billboardOnly);
  while(!record.ready){if(!advanceTemplate(record).done)yield;}
  return record;
 }
 function templateFor(plan,billboardOnly=false){return finishBuild(templateSteps(plan,billboardOnly));}
 function cancelBuild(plan){
  const site='site:'+(plan.siteId||plan.kind||plan.id);
  for(const key of [site,site+':blender']){
   const record=templates.get(key);
   if(record&&!record.ready)invalidateTemplate(record,new Error(`Cancelled authored template: ${key}`));
  }
 }
 function instance(plan,billboardOnly=false){
  const root=templateFor(plan,billboardOnly).root.clone(true);
  if(billboardOnly){
   const siteId=plan.siteId||plan.kind||plan.id,index=AUTHORED_DISCOVERIES.findIndex(s=>s.id===siteId);
   const reference=isSurveyReference(plan);
   const entry=reference?null:localPrints(plan,index);
   if(world.mobile&&entry){
    entry.users++;
    activePrints.set(root,entry);
   }
   root.traverse(mesh=>{
    const face=mesh.material?.userData.surveyFace;if(face===undefined)return;
    if(reference){
     // UV-only copies of the two small faces; frames, fittings and colliders
     // stay shared. All distant boards use the existing single art atlas.
     if(!referenceFaces.has(mesh.geometry)){
      const g=mesh.geometry.clone(),uv=g.attributes.uv,pad=.006,row=Math.floor(index/2),col=index%2;
      for(let i=0;i<uv.count;i++)uv.setXY(i,col*.5+pad+uv.getX(i)*(.5-pad*2),1-(row+1)*(204.8/atlas.image.height)+pad+uv.getY(i)*(204.8/atlas.image.height-pad*2));
      referenceFaces.set(mesh.geometry,g);
     }
     mesh.geometry=referenceFaces.get(mesh.geometry);mesh.material=art;
    }else mesh.material=entry.faces[face];
   });
   root.userData.surveyClue={id:plan.id,kind:reference?'reference':'local',siteId};
  }
  root.position.set(plan.x||0,plan.y||0,plan.z||0);root.rotation.y=plan.angle||0;
  return root;
 }
 function localPrints(plan,index){
  // Immutable authored clue addresses bound this cache. Position is part of the
  // key so even two local boards for one destination cannot inherit each other's
  // instructions. Overlapping chunks share their pair until the last unload.
  const key=JSON.stringify([plan.siteId||plan.kind||plan.id,plan.id,plan.x,plan.z]);
  if(!billboardPrints.has(key))billboardPrints.set(key,{key,users:0,faces:[0,1].map(face=>{
   const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=480;
   drawSurveyBillboard(canvas.getContext('2d'),world,world.authored().plan(plan.siteId||plan.kind||plan.id),plan.z,atlas.image,index,face?1:-1);
   const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;textures.push(texture);
   const m=mat({map:texture,roughness:.9});m.userData.surveyPrint=true;m.userData.surveyFace=face;
   configureMaterialRelief(m,'print',world.surfaceUniforms?.surfaceWetness);return m;
  })});
  return billboardPrints.get(key);
 }
 function releaseBillboard(root){
  const entry=activePrints.get(root);
  if(!entry)return;
  activePrints.delete(root);
  if(--entry.users||!billboardPrints.delete(entry.key))return;
  // Release both GPU storage and the 2D backing stores on WebKit.
  for(const material of entry.faces){
   const texture=material.map;
   material.dispose();texture.dispose();
   ownedMaterials.splice(ownedMaterials.indexOf(material),1);
   textures.splice(textures.indexOf(texture),1);
   texture.image.width=texture.image.height=0;
  }
 }
 function build(plan){return instance(plan,false);}
 function* buildSteps(plan){yield* templateSteps(plan,false);return instance(plan,false);}
 function buildBillboard(plan){return instance(plan,true);}
 function colliderPlan(plan,billboardOnly){
  const key=(billboardOnly?'billboard:':'site:')+(plan.siteId||plan.kind||plan.id);
  if(!colliderCache.has(key)){
   const record=templateRecord(plan,billboardOnly);
   // Physics still has a complete synchronous fallback for loading/teleports.
   // Ordinary driving prepares this phase earlier under the streaming budget.
   while(!colliderCache.has(key))advanceTemplate(record);
  }
  return colliderCache.get(key);
 }
 function collidersFor(plan){return colliderPlan(plan,false);}
 function billboardCollidersFor(plan){return colliderPlan(plan,true);}
 // One scene and board frame per discovery; location-specific local prints and
 // the shared reference atlas are owned here, never by streamed chunks.
 function dispose(){for(const {owned,root,task,ready}of templates.values()){if(!ready){task.return();continue;}root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});owned.forEach(g=>g.dispose());}for(const g of referenceFaces.values())g.dispose();referenceFaces.clear();billboardPrints.clear();templates.clear();colliderCache.clear();ownedMaterials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
 // Synchronous helpers remain for explicit asset inspection/tests. Normal
 // gameplay builds through buildSteps under the approach streaming deadline.
 function prepareKeeper(){return templateFor(world.authored().plan('keeper_pier'));}
 return {build,buildSteps,cancelBuild,buildBillboard,releaseBillboard,collidersFor,billboardCollidersFor,dispose,mapMaterial,prepareKeeper,prepareGrove:()=>templateFor(world.authored().plan('hollow_grove')),prepareCemetery:()=>templateFor(world.authored().plan('sad_hill')),get state(){
  let geometryBytes=0,instanceBytes=0;for(const {owned,root}of templates.values()){for(const g of owned){geometryBytes+=g.index?.array.byteLength||0;for(const a of Object.values(g.attributes))geometryBytes+=a.array.byteLength;}root.traverse(o=>{if(o.isInstancedMesh)instanceBytes+=o.instanceMatrix.array.byteLength+(o.instanceColor?.array.byteLength||0);});}
  for(const g of referenceFaces.values()){geometryBytes+=g.index?.array.byteLength||0;for(const a of Object.values(g.attributes))geometryBytes+=a.array.byteLength;}
  return{...count,sharedMaterials:ownedMaterials.length,sharedTextures:textures.length,localBillboardPrints:billboardPrints.size,referenceFaces:referenceFaces.size,cachedColliderPlans:colliderCache.size,cachedTemplates:templates.size,pendingTemplates:[...templates.values()].filter(t=>!t.ready).length,geometryBytes,instanceBytes};
 }};
}

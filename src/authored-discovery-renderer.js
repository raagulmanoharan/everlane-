import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {configureSnowMaterial} from './snow.js';
import {AUTHORED_DISCOVERIES,AUTHORED_DISCOVERY_BY_ID} from './authored-discovery-plans.js';

// The ten compositions follow the ImageGen reference generated before authoring:
// generated_images/exec-cc83b591-0249-40dd-ba6d-06fa014ce3c3.png.
// No site selection, random building generation or world-height mutation lives here.
const TWO_PI=Math.PI*2;
const hash=n=>{let x=Math.imul(n+11,374761393);x=Math.imul(x^(x>>>13),1274126177);return((x^(x>>>16))>>>0)/4294967295;};

function makePrintAtlas(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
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
  }else{
   c.beginPath();c.moveTo(-26,43);c.bezierCurveTo(72,-7,42,-65,-13,-23);c.bezierCurveTo(-45,1,-28,24,-26,43);c.stroke();c.beginPath();c.moveTo(-26,43);c.lineTo(27,-27);c.stroke();for(let k=0;k<5;k++){c.beginPath();c.moveTo(-17+k*8,30-k*10);c.lineTo(-23+k*7,2-k*7);c.stroke();}
  }
  c.restore();c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
  const size=site.billboard.title.length>24?20:24;c.font=`600 ${size}px Georgia`;
  c.fillText(site.billboard.title,256,143,475);c.font='10px Arial';c.fillText(site.billboard.subtitle,256,174,470);
  c.fillStyle=pale?'rgba(40,45,35,.10)':'rgba(208,205,175,.10)';
  for(let k=0;k<1100;k++)c.fillRect(hash(k+i*31)*w,hash(k+900+i*87)*h,.5+hash(k+33)*2,hash(k+71)*5+.5);
  c.restore();
 }
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
 return texture;
}

function makeMap(){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const c=canvas.getContext('2d');
 c.fillStyle='#b1b19c';c.fillRect(0,0,512,512);c.strokeStyle='#6d7d72';c.lineWidth=1;
 for(let i=0;i<14;i++){c.beginPath();c.ellipse(260,260,45+i*17,25+i*15,-.25,0,TWO_PI);c.stroke();}
 c.fillStyle='#293e3c';c.fillRect(20,20,472,68);c.fillStyle='#d1cbb0';c.font='23px Georgia';c.fillText('MERE COUNTY NIGHT SURVEY',32,52);c.font='11px Arial';c.fillText('SCHEMATIC · NOT TO SCALE · RETURN VIA THE MARKED ROAD',32,75);
 const pts=AUTHORED_DISCOVERIES.map((_,i)=>({x:90+(i%2)*268+Math.sin(i*2.1)*24,y:123+Math.floor(i/2)*72}));
 c.strokeStyle='#425b58';c.lineWidth=4;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();
 pts.forEach((p,i)=>{c.fillStyle='#9f6551';c.beginPath();c.arc(p.x,p.y,8,0,TWO_PI);c.fill();c.fillStyle='#203a36';c.font='bold 13px Arial';c.fillText(`NS-${String(i+1).padStart(2,'0')}`,p.x+13,p.y+4);c.font='9px Arial';c.fillText(AUTHORED_DISCOVERIES[i].name,p.x-40,p.y+23,148);});
 c.font='12px Georgia';c.fillText('KEEP THIS MAP FOR THE JOURNEY BACK.',103,480);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}

export function createAuthoredDiscoveryRenderer(world){
 const ownedMaterials=[],textures=[],colliderCache=new Map();
 const mat=opts=>{const m=new THREE.MeshStandardMaterial(opts);ownedMaterials.push(m);return m;};
 const stone=world.stoneTexture,asphalt=world.asphaltTexture;
 const concrete=mat({map:stone,bumpMap:stone,bumpScale:.06,color:0x92988e,roughness:.94});
 const pale=mat({map:stone,bumpMap:stone,bumpScale:.035,color:0xc5c8b9,roughness:.85});
 const metal=mat({map:stone,color:0x48574f,metalness:.66,roughness:.53});
 const silver=mat({map:stone,color:0x95a6a1,metalness:.56,roughness:.56});
 const dark=mat({map:stone,color:0x26302e,roughness:.85});
 const red=mat({map:stone,bumpMap:stone,bumpScale:.014,color:0x704139,roughness:.82});
 const blue=mat({map:stone,color:0x405c5c,metalness:.28,roughness:.64});
 const wood=world.buildingKit?.wood||mat({map:stone,color:0x746d56,roughness:.91});
 const pavement=world.pavements?.asphalt||mat({map:asphalt,bumpMap:asphalt,bumpScale:.025,color:0x73786b,roughness:.88});
 const gravel=mat({map:world.gravelTexture||stone,bumpMap:world.gravelTexture||stone,bumpScale:.04,color:0x8c8975,roughness:1});
 const glass=mat({color:0x213d3b,metalness:.58,roughness:.25});
 const water=mat({color:0x203c3d,metalness:.72,roughness:.24});
 const conservatoryGlass=mat({color:0x6d8580,transparent:true,opacity:.30,depthWrite:false,metalness:.34,roughness:.25});
 const amber=mat({color:0xffdb91,emissive:0xffb95e,emissiveIntensity:2.5,roughness:.32});
 const cyan=mat({color:0x8accc3,emissive:0x72d5c5,emissiveIntensity:1.8,roughness:.35});
 const warning=mat({color:0xf26141,emissive:0xff4727,emissiveIntensity:1.9,roughness:.4});
 const ink=mat({color:0xb2af92,roughness:.9});
 const atlas=makePrintAtlas(),mapTexture=makeMap();textures.push(atlas,mapTexture);
 const art=mat({map:atlas,color:0xc3c4b3,roughness:.92});
 const mapMaterial=mat({map:mapTexture,color:0xc4c7b8,roughness:.91});
 const count={builds:0,triangles:0,maxTriangles:0,maxDrawCalls:0};
 for(const m of [concrete,pale,metal,silver,dark,red,blue,gravel]){
  configureSnowMaterial(m,world.surfaceUniforms?.surfaceSnow);
  const before=m.onBeforeCompile;
  m.onBeforeCompile=shader=>{
   before.call(m,shader);
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 authoredPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nauthoredPosition=(modelMatrix*vec4(position,1.)).xyz;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 authoredPosition;').replace('#include <color_fragment>',`#include <color_fragment>
    // Existing stone is useful fine surface variation, but full multiplication
    // makes plaster and galvanized metal look like dark masonry. Compress its
    // albedo range; retain the bump and world-space weathering below.
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuse,.57);
    float authoredWear=sin(authoredPosition.x*.319+sin(authoredPosition.z*.27))*sin(authoredPosition.y*.43+authoredPosition.z*.193);
    float authoredRunoff=pow(.5+.5*sin(authoredPosition.x*2.31+authoredPosition.z*1.73),12.)*(.5+.5*sin(authoredPosition.y*.31));
    diffuseColor.rgb*=.93+authoredWear*.065-authoredRunoff*.14;`);
  };
  m.customProgramCacheKey=()=>`authored-wear-snow-v1-${m.userData.seasonalSnow?1:0}`;
 }

 function build(plan){
  const spec=AUTHORED_DISCOVERY_BY_ID[plan.kind||plan.id];
  if(!spec)throw new Error(`Unknown authored discovery: ${plan.kind||plan.id}`);
  const root=new THREE.Group();root.name=spec.name;
  root.position.set(plan.x||0,plan.y||0,plan.z||0);root.rotation.y=plan.angle||0;
  const width=plan.width||spec.width,depth=plan.depth||spec.depth,index=AUTHORED_DISCOVERIES.indexOf(spec);
  const parts=new Map(),colliders=[],geometries=[];
  function add(g,m){
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
   if(m!==art&&m!==mapMaterial){const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,(Math.abs(n.getX(i))>.65?p.getZ(i):p.getX(i))*.3,(Math.abs(n.getY(i))>.65?p.getZ(i):p.getY(i))*.3);}
   for(const a of Object.keys(g.attributes))if(!['position','normal','uv'].includes(a))g.deleteAttribute(a);
   if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g);
  }
  function solid(x,y,z,w,h,d){colliders.push({center:[x,y,z],halfExtents:[w/2,h/2,d/2]});}
  function box(x,y,z,w,h,d,m=concrete,hit=false){const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);add(g,m);if(hit)solid(x,y,z,w,h,d);}
  function cylinder(x,y,z,rt,rb,h,m=concrete,segments=18,hit=false){const g=new THREE.CylinderGeometry(rt,rb,h,segments);g.translate(x,y,z);add(g,m);if(hit)solid(x,y,z,Math.max(rt,rb)*2,h,Math.max(rt,rb)*2);}
  function beam(a,b,r=.045,m=metal,sides=6){const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),delta=q.clone().sub(p);const g=new THREE.CylinderGeometry(r,r,delta.length(),sides);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));g.translate((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2);add(g,m);}
  function panel(x,y,z,w,h,m=glass,rx=0){const g=new THREE.PlaneGeometry(w,h);g.rotateY(Math.PI);if(rx)g.rotateX(rx);g.translate(x,y,z);add(g,m);}
  function artPanel(x,y,z,w,h){const g=new THREE.PlaneGeometry(w,h);const uv=g.attributes.uv,col=index%2,row=Math.floor(index/2),pad=.006;for(let i=0;i<uv.count;i++)uv.setXY(i,col*.5+pad+uv.getX(i)*(.5-pad*2),1-(row+1)*.2+pad+uv.getY(i)*(.2-pad*2));g.rotateY(Math.PI);g.translate(x,y,z);add(g,art);}
  function rail(x0,z0,x1,z1,y=.06){
   const length=Math.hypot(x1-x0,z1-z0),n=Math.ceil(length/3.2);
   for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;box(x,y+.56,z,.11,1.12,.11,metal);box(x,y+.04,z,.28,.08,.28,metal);}
   for(const h of [.48,1.05])beam([x0,y+h,z0],[x1,y+h,z1],.055,metal);
   // A rail is physically continuous, without a body for every small post.
   solid((x0+x1)/2,y+.54,(z0+z1)/2,Math.max(.16,Math.abs(x1-x0)),1.08,Math.max(.16,Math.abs(z1-z0)));
  }
  function lamp(x,z,y=3.4,m=amber){cylinder(x,y/2,z,.055,.072,y,metal,8);box(x,y+.05,z,.55,.12,.38,metal);box(x,y-.03,z,.42,.04,.27,m);box(x,.05,z,.30,.1,.30,concrete);}
  function bollard(x,z){cylinder(x,.37,z,.075,.095,.74,metal,8);cylinder(x,.70,z,.079,.079,.10,amber,8);}
  function windowRow(x,y,z,count,step=2.4,w=1.4,h=1.7,lit=-1){for(let i=0;i<count;i++){const xx=x+i*step;box(xx,y,z,w+.12,h+.12,.12,metal);panel(xx,y,z-.071,w,h,i===lit?amber:glass);box(xx,y,z-.09,.045,h,.03,metal);box(xx,y+.04,z-.09,w,.045,.03,metal);box(xx,y-h/2-.1,z-.12,w+.25,.14,.30,concrete);}}
  function door(x,z,y=1.3,m=blue){box(x,y,z,1.35,2.6,.13,m);box(x+.46,y-.12,z-.09,.07,.32,.09,silver);panel(x,y+.52,z-.08,.8,.65,glass);box(x,y+1.42,z-.2,1.8,.16,.6,metal);box(x,y+1.31,z-.31,.40,.05,.2,amber);}
  function bench(x,z){for(let i=0;i<4;i++)box(x,.49,z+(i-1.5)*.14,2.1,.08,.12,wood);for(let i=0;i<3;i++)box(x,.79+i*.14,z+.32,2.1,.10,.07,wood);for(const xx of [-.82,.82]){box(x+xx,.26,z,.07,.46,.49,metal);box(x+xx,.75,z+.32,.065,.7,.065,metal);}}
  function mapBoard(x,z){for(const xx of [-.9,.9])box(x+xx,1.2,z,.10,2.4,.10,blue);box(x,2.02,z,2.2,1.6,.16,blue);panel(x,2.02,z-.09,2.04,1.45,mapMaterial);box(x,2.9,z-.12,2.5,.12,.7,metal);}
  function footprint(w,d,x=0,z=0,m=pavement){box(x,.012,z,w,.024,d,m);}
  function kerb(x,z,w,d){box(x,.12,z,w,.24,d,concrete);}
  function parkLines(x,z,n=5){for(let i=0;i<=n;i++)box(x+i*2.8,.032,z,.065,.014,5.1,ink);box(x+n*1.4,.032,z+2.53,n*2.8,.014,.065,ink);}
  function stairs(x,z,w,n,rise=.16,tread=.45){for(let i=0;i<n;i++)box(x,(i+1)*rise/2,z+i*tread,w,(i+1)*rise,tread+.03,concrete);}
  function rubble(x,z,countR=10){for(let i=0;i<countR;i++){const g=new THREE.IcosahedronGeometry(.12+hash(i+index*17)*.24,0);g.scale(1,.45,.8);g.rotateY(hash(i+83)*TWO_PI);g.translate(x+(hash(i+22)-.5)*3,.05,z+(hash(i+41)-.5)*2);add(g,concrete);}}
  function hatch(x,y,z){box(x,y,z,1.5,.08,1.1,metal);for(let i=0;i<7;i++)box(x-.6+i*.2,y+.05,z,.04,.025,.9,dark);}
  function returnSign(x,y,z){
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
   const w=Math.min(spec.billboard.width,width*.46),h=w*spec.billboard.height/spec.billboard.width;
   // Large but kept inside the reserved parcel, to the side of its approach.
   const x=-width*.26,z=-depth*.5+6,y=6+h*.5;
   for(const dx of [-w*.32,w*.32]){box(x+dx,3.3,z,.35,6.6,.42,metal,true);box(x+dx,.12,z,1.6,.24,1.6,concrete);beam([x+dx,.2,z+2.2],[x+dx,5.4,z],.12,metal);}
   box(x,y,z,w+.45,h+.45,.35,metal);artPanel(x,y,z-.19,w,h);
   for(const yy of [-h*.45,0,h*.45])box(x,y+yy,z+.22,w,.08,.12,silver);
   box(x,y-h/2-.25,z+.75,w+.4,.10,1.2,metal);
   for(let i=0;i<3;i++){const xx=x+(i-1)*w*.32;beam([xx,y+h*.5,z+.15],[xx,y+h*.5+.7,z-.7],.06,metal);box(xx,y+h*.5+.65,z-.7,.66,.12,.43,metal);box(xx,y+h*.5+.57,z-.72,.54,.035,.28,amber);}
   for(const xx of [-w*.46,w*.46])for(const yy of [-h*.4,h*.4])cylinder(x+xx,y+yy,z-.24,.04,.04,.04,silver,6);
   solid(x,y,z,w+.45,h+.45,.35);
  }

  // Public addresses use practical maps, gates, turning spaces and maintenance
  // details. The ten scene silhouettes below are fixed, never randomly mixed.
  const entry=-depth*.5+3;
  practicalGate(entry);
  mapBoard(width*.5-6,entry+9);
  billboard();
  switch(spec.id){
   case 'keeper_pier':{
    footprint(33,24,8,-18);parkLines(9,-25,4);
    // Quay deck and visible structural piers. The approach remains an open road.
    box(0,-.17,9,9,.50,58,concrete);solid(0,-.17,9,9,.50,58);
    for(const z of [-14,-2,10,22,34]){for(const x of [-3.6,3.6])cylinder(x,-1.1,z,.30,.35,2.5,concrete,10);for(const x of [-4.4,4.4]){bollard(x,z);}}
    rail(-4.4,-15,-4.4,35,.08);rail(4.4,-15,4.4,14,.08);rail(4.4,27,4.4,35,.08);
    const tx=12,tz=25;box(tx,-.17,tz,18,.5,22,concrete,true);
    cylinder(tx,11.5,tz,3.15,4.5,22,pale,28,true);cylinder(tx,1.0,tz,4.6,4.6,1.2,concrete,28);
    for(const y of [4.3,11.8,19.3]){windowRow(tx,y,tz-3.75,1,2,.6,1.45);cylinder(tx,y+.9,tz,3.5,3.5,.10,concrete,28);}
    cylinder(tx,22.8,tz,4.1,4.1,.55,metal,28);cylinder(tx,24.2,tz,2.3,2.3,2.4,amber,20);
    for(let k=0;k<12;k++){const a=k*TWO_PI/12;beam([tx+Math.sin(a)*2.45,23,tz+Math.cos(a)*2.45],[tx+Math.sin(a)*2.45,25.7,tz+Math.cos(a)*2.45],.08,metal);}
    const roof=new THREE.ConeGeometry(3.4,2.2,24);roof.translate(tx,26.6,tz);add(roof,metal);beam([tx,27.7,tz],[tx,29,tz],.07,metal);
    for(let k=0;k<20;k++){const a=k*TWO_PI/20,b=(k+1)*TWO_PI/20;beam([tx+Math.sin(a)*3.7,23.8,tz+Math.cos(a)*3.7],[tx+Math.sin(b)*3.7,23.8,tz+Math.cos(b)*3.7],.045,metal);beam([tx+Math.sin(a)*3.7,22.9,tz+Math.cos(a)*3.7],[tx+Math.sin(a)*3.7,23.8,tz+Math.cos(a)*3.7],.04,metal);}
    box(12,-.17,7,14,.5,12,concrete,true);for(const x of [6,18])for(const z of [2,12])cylinder(x,-1.1,z,.3,.35,2.5,concrete,10);
    box(12,2.3,7,13,4.6,11,pale,true);
    // A slate gable, raised chimney and useful coastal details distinguish the
    // keeper's house from a flat civic box without another model or texture.
    const a=[4.6,4.65,.4],b=[12,7.1,.4],c=[19.4,4.65,.4],d=[4.6,4.65,13.6],e=[12,7.1,13.6],f=[19.4,4.65,13.6];
    for(const [vertices,material]of [[[...a,...d,...b,...b,...d,...e,...b,...e,...c,...c,...e,...f],metal],[[...a,...b,...c,...d,...f,...e],pale]]){
     const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Array(vertices.length/3*2).fill(0),2));g.computeVertexNormals();add(g,material);
    }
    beam([12,7.13,.35],[12,7.13,13.65],.07,metal);box(16,6.6,10,.8,2,.9,concrete);box(16,7.64,10,1.05,.15,1.15,metal);box(16,7.73,10,.55,.03,.6,dark);
    for(const x of [5.0,19.0])beam([x,4.6,1],[x,4.6,13],.07,metal);
    beam([18.9,.3,11.8],[18.9,4.6,11.8],.065,metal);
    door(10,1.43);windowRow(15,2.8,1.43,1,2,2.2,1.7,0);windowRow(8,2.8,12.54,3);
    // This apron meets the central quay at x4.5; no turf gap at the front door.
    box(8.1,.045,.15,8.4,.07,2.4,concrete);box(10,.11,1.05,2.1,.12,.6,concrete);
    cylinder(18.4,.52,1,.43,.40,1.0,blue,12);cylinder(18.4,1.03,1,.44,.44,.07,metal,12);
    for(const yy of [.23,.78])cylinder(18.4,yy,1,.435,.435,.045,metal,12);
    for(const r of [.24,.34]){const rope=new THREE.TorusGeometry(r,.035,3,12);rope.rotateX(-Math.PI/2);rope.translate(3.7,.12,19);add(rope,wood);}
    lamp(5,-10);lamp(5,9);bench(20,-12);rubble(24,13);break;
   }
   case 'north_observatory':{
    footprint(34,23,0,-18);parkLines(8,-22,5);cylinder(0,.22,11,14,14,.44,concrete,40,true);
    cylinder(0,3.0,11,11,11,5.6,pale,40,true);cylinder(0,5.95,11,11.6,11.6,.5,metal,40);
    const dome=new THREE.SphereGeometry(10.8,36,18,0,TWO_PI,0,Math.PI/2);dome.translate(0,6.2,11);add(dome,silver);
    for(let k=0;k<20;k++){const a=k*TWO_PI/20;let prev=null;for(let j=0;j<=14;j++){const t=j/14*Math.PI/2,p=[Math.sin(a)*10.9*Math.cos(t),6.2+10.9*Math.sin(t),11+Math.cos(a)*10.9*Math.cos(t)];if(prev)beam(prev,p,.065,metal);prev=p;}}
    // Open slit is rendered as a dark cap ribbon, following the dome rather than a square box.
    for(let j=0;j<15;j++){const a=j/15*Math.PI/2,b=(j+1)/15*Math.PI/2,p=[-.70,6.22+10.95*Math.sin(a),11-10.95*Math.cos(a)],q=[.70,6.22+10.95*Math.sin(a),11-10.95*Math.cos(a)],r=[-.70,6.22+10.95*Math.sin(b),11-10.95*Math.cos(b)],s=[.70,6.22+10.95*Math.sin(b),11-10.95*Math.cos(b)];const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...p,...r,...q,...q,...r,...s],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,1,0,1,1,0,1],2));g.computeVertexNormals();add(g,dark);}
    box(0,2.1,-3,9,4.2,8,pale,true);box(0,4.32,-3,10,.25,9,metal);door(0,-7.08);windowRow(-7,3,-.1,2,14,2.1,1.6,0);
    for(const x of [-5,5])for(const z of [-29,-20,-11])bollard(x,z);footprint(7,23,0,-19);bench(-15,-8);mapBoard(-19,1);rubble(15,13);break;
   }
   case 'last_mile_overlook':{
    footprint(49,29,0,-2);parkLines(-22,-10,4);rail(-26,-7,-26,17);rail(26,-7,26,17);rail(-26,17,26,17);
    for(const x of [-12,12])box(x,5.2,11,1.7,10.4,2.0,concrete,true);box(0,10.0,11,26,1.5,2.0,concrete,true);
    box(-12,2.3,9.91,1.0,1.6,.24,red);panel(-12,2.4,9.76,.66,.90,glass);box(-12.24,2.3,9.66,.15,.60,.10,dark);box(-12,3.2,9.7,.52,.1,.20,amber);
    bench(-18,11);bench(18,11);mapBoard(19,7);for(const x of [-10,10])bollard(x,2);
    for(const x of [-.5,.5]){box(x,.7,15,.10,1.4,.10,wood);box(x,1.18,14.99,.11,.20,.11,red);}rubble(-24,14);break;
   }
   case 'reservoir_steps':{
    footprint(42,27,0,-19);parkLines(-20,-23,5);rail(-26,-5,-26,30);rail(26,-5,26,30);rail(-26,30,26,30);
    box(10,9,16,10,18,11,concrete,true);box(10,18.2,16,11,.4,12,metal);door(10,10.4,14.6);windowRow(7,15.1,10.4,2,6,1.4,1.6,1);
    box(-9,2.2,18,15,4.4,12,concrete,true);box(-9,4.52,18,16,.26,13,metal);door(-9,11.92);windowRow(-14,2.8,11.92,2,9,1.4,1.4);
    box(10,8.4,10.43,4.2,15.2,.10,pale);for(let k=0;k<30;k++)box(9.1+(k%5===0?.3:0),1.2+k*.48,10.35,k%5===0?1.2:.6,.06,.05,dark);
    box(10,10.9,10.30,4.1,.1,.04,red);box(0,10.8,17,11,.38,3.4,concrete);
    for(const z of [15.7,18.3]){box(-4.8,5.305,z,.48,10.61,.48,concrete,true);box(-4.8,.12,z,.95,.24,.95,concrete);}
    rail(-5.4,15.3,5.4,15.3,11);rail(-5.4,18.7,5.4,18.7,11);
    stairs(19,-3,7,7,.15,.53);rail(23,-5,23,8);lamp(-22,-8);lamp(22,-8);cylinder(10,19,16,.16,.16,1.2,metal,8);cylinder(10,19.7,16,.20,.20,.2,warning,8);rubble(-19,29);break;
   }
   case 'orchard_screen':{
    footprint(82,74,0,7,gravel);footprint(8,78,0,5);box(0,13,39,35,23,.65,pale,true);box(0,1.4,39,35,1.9,.9,concrete);
    for(const x of [-15,-7.5,0,7.5,15]){beam([x,.1,45],[x,23,39.4],.15,metal);beam([x,2,39.4],[x,23,39.4],.13,metal);}
    for(const y of [3,12,23])beam([-17.4,y,39.5],[17.4,y,39.5],.10,metal);
    for(const x of [-34,-25,-16,16,25,34])for(const z of [-14,-2,10,22]){cylinder(x,.7,z,.045,.055,1.4,metal,8);box(x,1.32,z,.30,.45,.18,metal);panel(x,1.34,z-.1,.21,.31,dark);footprint(.08,5.4,x+2,z,ink);}
    box(10,1.85,-30,6,3.7,5,blue,true);box(10,3.83,-30,7,.25,6,metal);windowRow(10,2.15,-32.56,1,1,3.8,1.2);door(14,-30);bench(21,-27);lamp(15,-21);rubble(-36,31);break;
   }
   case 'departure_court':{
    footprint(72,58,0,3);parkLines(17,-19,6);
    box(0,3.7,23,46,7.4,16,concrete,true);box(0,7.55,23,48,.3,18,metal);
    for(const x of [-15,0,15]){box(x,2.6,14.91,7.2,5.2,.16,red);for(const xx of [-2,0,2])box(x+xx,2.6,14.78,.06,5.0,.06,metal);}
    box(0,6.4,2,59,.8,27,concrete,true);
    for(const x of [-26,-10,10,26]){box(x,3.05,-8,.70,6.1,.70,concrete,true);box(x,.14,-8,1.2,.28,1.2,concrete);}
    for(const x of [-22,-11,0,11,22])for(const z of [-6,3,11])box(x,5.96,z,.95,.035,.4,amber);
    for(const x of [-18,-10,10,18])bench(x,13);mapBoard(26,12);kerb(-32,3,.28,48);kerb(32,17,.28,22);
    // An actual seven-segment clock; no canvas allocation per streamed instance.
    box(0,7.55,14.76,6.4,1.8,.3,dark);
    const digitMap=[[1,1,1,1,1,1,0],[1,1,0,1,1,0,1],[0,1,1,0,0,0,0],[1,1,1,0,0,0,0]],seg=[[0,.53,.58,.09],[.32,.27,.09,.45],[.32,-.27,.09,.45],[0,-.53,.58,.09],[-.32,-.27,.09,.45],[-.32,.27,.09,.45],[0,0,.58,.09]];
    digitMap.forEach((bits,k)=>bits.forEach((on,j)=>{if(on){const [x,y,w,h]=seg[j];box(-(k-1.5)*1.22-x,7.55+y,14.58,w,h,.05,amber);}}));for(const y of [-.2,.2])box(0,7.55+y,14.57,.1,.1,.05,amber);rubble(-27,30);break;
   }
   case 'relay_garden':{
    footprint(52,40,0,6,gravel);box(0,3.1,18,24,6.2,15,concrete,true);box(0,6.34,18,25,.28,16,metal);door(0,10.43);windowRow(-8,3.8,10.43,5,4,1.7,1.6,1);
    const mz=17,mx=4;for(const [x,z]of [[-1.7,-1.7],[1.7,-1.7],[1.7,1.7],[-1.7,1.7]])beam([mx+x,6.5,mz+z],[mx+x*.28,32,mz+z*.28],.10,metal);
    for(let k=0;k<9;k++){const y=6.5+k*2.8,r=1.7*(1-(y-6.5)/25.5*.72),r2=1.7*(1-(y-3.7)/25.5*.72);for(const s of [-1,1]){beam([mx-r,y,mz+s*r],[mx+r,y,mz+s*r],.065,metal);beam([mx-r2,y-2.8,mz+s*r2],[mx+r,y,mz+s*r],.045,metal);beam([mx+s*r,y,mz-r],[mx+s*r,y,mz+r],.065,metal);}}
    cylinder(mx,32.7,mz,.12,.12,1.4,metal,8);cylinder(mx,33.5,mz,.17,.17,.2,warning,8);
    for(const [x,y,z,r]of [[-7,9,20,3.0],[10,9.8,19,2.2]]){
     beam([x,6.5,z],[x,y,z],.15,metal);const g=new THREE.SphereGeometry(r,20,10,0,TWO_PI,0,.43*Math.PI);g.rotateX(.9);g.translate(x,y,z);
     // A thin metal dish must be visible from both sides. Back faces stay in
     // the existing silver batch, without changing all metal to double-sided.
     const back=g.clone(),idx=back.index,norm=back.attributes.normal;
     for(let i=0;i<idx.count;i+=3){const a=idx.getX(i);idx.setX(i,idx.getX(i+2));idx.setX(i+2,a);}
     for(let i=0;i<norm.count;i++)norm.setXYZ(i,-norm.getX(i),-norm.getY(i),-norm.getZ(i));
     add(g,silver);add(back,silver);beam([x,y,z],[x,y+1.9,z-2],.06,metal);cylinder(x,y+2,z-2,.14,.14,.4,dark,8);
    }
    for(let k=0;k<3;k++){box(-19,1.2,-2+k*4,3,2.4,2,blue,true);hatch(-19,2.45,-2+k*4);}
    rail(-29,-5,-29,29);rail(29,-5,29,29);rail(-29,29,29,29);lamp(-14,-6);bench(17,-6);rubble(24,23);break;
   }
   case 'blue_hour_lido':{
    footprint(68,63,0,3);parkLines(12,-22,6);
    // Opaque dark water is ornamental, below the raised pedestrian edge. It
    // does not register a lake/reset volume or a hidden full-site collider.
    box(0,.08,3,35,.12,26,water);for(const x of [-18,18]){box(x,.52,3,1,1.04,28,pale,true);rail(x, -10,x,16,1.04);}box(0,.52,-10.5,37,1.04,1,pale,true);box(0,.52,16.5,37,1.04,1,pale,true);
    box(0,3.5,27,54,7,12,concrete,true);box(0,7.15,27,56,.3,14,metal);
    for(const x of [-20,-10,0,10,20]){door(x,20.94,1.9,dark);box(x,3.8,20.75,.8,.07,.4,cyan);box(x,3.8,19.7,.14,3.6,.14,metal);}
    for(const s of [-1,1])for(let k=0;k<5;k++)box(s*(21+k*2),.32+k*.32,4,1.8,.64+k*.64,25,concrete);
    for(const s of [-1,1])for(const x of [-.45,.45])beam([s*14+x,.2,-9.7],[s*14+x,1.8,-9.7],.045,silver);
    for(const s of [-1,1])for(let k=0;k<4;k++)beam([s*14-.45,.3+k*.3,-9.7],[s*14+.45,.3+k*.3,-9.7],.035,silver);
    kerb(0,-15,38,.24);solid(0,.22,-15,38,.44,.24);stairs(-28,-19,5,5);bench(-28,-24);rubble(30,24);break;
   }
   case 'echo_underpass':{
    footprint(64,72,0,4);box(0,8.7,9,62,1.1,19,concrete,true);
    for(const x of [-28,-10,10,28]){box(x,4.0,9,1.3,8,2.4,concrete,true);box(x,.25,9,2.3,.5,3.4,concrete);}
    // Side booth islands leave a >7 m central passage and two outside lanes.
    for(const s of [-1,1]){const x=s*15;box(x,.22,8,4,.44,19,concrete,true);box(x,2.05,7,3.4,3.65,5.8,blue,true);box(x,3.98,7,4.2,.22,6.6,metal);windowRow(x,2.65,4.01,1,1,2.7,1.2);box(x,4.75,3.95,4.1,1.1,.2,dark);returnSign(x,4.75,3.81);}
    for(const x of [-23,0,23])box(x,8.11,7,1.9,.06,.45,amber);
    for(let i=0;i<20;i++){const x=-28+i*2.9;box(x,8.7,-.61,1.15,.65,.04,i%2?dark:ink);}
    for(const x of [-31,31]){rail(x,-8,x,31);lamp(x*.85,30,4.3);}for(const z of [-22,-12,22,32])for(const x of [-5,5])box(x,.045,z,.10,.02,4,ink);
    kerb(-23,33,15,.3);kerb(23,33,15,.3);rubble(29,26);break;
   }
   case 'winter_conservatory':{
    footprint(55,27,0,-19);parkLines(12,-24,4);cylinder(0,.22,11,13.6,13.6,.44,concrete,36,true);
    cylinder(0,3.3,11,10.8,10.8,6.2,conservatoryGlass,40,true);
    const dome=new THREE.SphereGeometry(10.8,36,18,0,TWO_PI,0,Math.PI/2);dome.translate(0,6.4,11);add(dome,conservatoryGlass);
    // One modest lit room remains visible through the single glass batch.
    // The roof silhouette is cool glass, not a giant emissive paper lantern.
    box(0,2.3,11,6,4.2,5,amber);box(0,4.5,11,6.3,.18,5.3,metal);
    for(const x of [-3,0,3])box(x,2.3,8.45,.08,4.4,.08,metal);
    for(let k=0;k<24;k++){const a=k*TWO_PI/24,x=Math.sin(a)*10.95,z=11+Math.cos(a)*10.95;beam([x,.4,z],[x,6.4,z],.055,metal);let prev=[x,6.4,z];for(let j=1;j<=10;j++){const t=j/10*Math.PI/2,p=[Math.sin(a)*10.95*Math.cos(t),6.4+10.95*Math.sin(t),11+Math.cos(a)*10.95*Math.cos(t)];beam(prev,p,.055,metal);prev=p;}}
    for(const y of [1.2,3.4,6.4])for(let k=0;k<36;k++){const a=k*TWO_PI/36,b=(k+1)*TWO_PI/36;beam([Math.sin(a)*10.98,y,11+Math.cos(a)*10.98],[Math.sin(b)*10.98,y,11+Math.cos(b)*10.98],.045,metal);}
    for(const s of [-1,1]){box(s*18,2.8,13,14,5.6,12,glass,true);box(s*18,5.68,13,14.6,.16,12.6,metal);for(let j=0;j<8;j++){const x=s*11+s*j*2;box(x,2.8,6.93,.07,5.6,.08,metal);box(x,2.8,6.95,1.7,3.8,.03,j%3===0?amber:glass);}for(const y of [1.3,3.2,5.5])box(s*18,y,6.90,14,.07,.08,metal);}
    cylinder(0,17.4,11,2.8,3.5,1.1,metal,24);const cap=new THREE.ConeGeometry(3.2,2.0,24);cap.translate(0,18.8,11);add(cap,metal);
    box(0,2.5,-1,6.5,5.0,5,glass,true);box(0,5.13,-1,7,.24,6,metal);door(0,-3.55);windowRow(-2,3,-3.56,2,4,1.3,2,1);
    for(const x of [-13,13])for(const z of [-15,-5]){box(x,.38,z,7,.76,4,concrete);box(x,.79,z,6.4,.12,3.4,dark);}for(const x of [-5,5])for(const z of [-28,-18,-8])bollard(x,z);bench(-21,-24);rubble(29,23);break;
   }
  }
  for(const [material,gs]of parts){const geometry=mergeGeometries(gs,false);gs.forEach(g=>g.dispose());if(!geometry)throw new Error(`Invalid authored geometry batch: ${spec.id}`);geometry.computeBoundingSphere();const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=false;mesh.receiveShadow=true;root.add(mesh);geometries.push(geometry);}
  const triangles=geometries.reduce((n,g)=>n+g.index.count/3,0);
  root.userData.ownedGeometries=geometries;root.userData.authoredColliders=colliders;root.userData.authoredDiscovery={id:spec.id,name:spec.name,mapCode:spec.mapCode,triangles,drawCalls:root.children.length};
  colliderCache.set(spec.id,colliders);count.builds++;count.triangles+=triangles;count.maxTriangles=Math.max(count.maxTriangles,triangles);count.maxDrawCalls=Math.max(count.maxDrawCalls,root.children.length);
  return root;
 }
 function collidersFor(plan){
  const id=plan.kind||plan.id;
  if(!colliderCache.has(id)){
   // Physics may ask before rendering. A bounded one-time preflight captures
   // the exact same structural boxes; temporary geometry is immediately freed.
   const root=build(plan);root.userData.ownedGeometries.forEach(g=>g.dispose());root.clear();
  }
  return colliderCache.get(id)||[];
 }
 // The world/chunk owns each build's geometries. Retain no roots after retire.
 function dispose(){colliderCache.clear();ownedMaterials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
 return {build,collidersFor,dispose,mapMaterial,get state(){return{...count,sharedMaterials:ownedMaterials.length,sharedTextures:textures.length,cachedColliderPlans:colliderCache.size};}};
}

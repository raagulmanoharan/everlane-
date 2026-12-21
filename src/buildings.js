import {finishBuild} from './cooperative.js';
import {yardFeather} from './render/detail-nodes.js';
import {MeshStandardNodeMaterial} from './render/materials.js';
import {createArchitecturalGlass} from './architectural-glass.js';

import {configureMaterialRelief} from './material-relief.js';
import {configureStructuralSampling} from './structural-material-sampling.js';
import {createNeonSigns} from './neon-signs.js';
import {createLandmarkKit} from './landmarks.js';
import {createHousing,buildHousing} from './housing-renderer.js';
import {createFogTownBuilding,buildFogTownBuilding} from './fog-town.js';
import {createReclaimedLeafMaterial,addBuildingReclamation} from './reclaimed-settlements.js';
import {configureSnowMaterial} from './snow.js';
import {buildingHeight} from './building-height.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp=THREE.MathUtils.clamp;
function hash(x,s){let h=Math.imul(x|0,374761393)+Math.imul(s|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
const modulo=(n,m)=>((n%m)+m)%m;

/** Pure, repeatable site plan. Local +Z points away from the road. */
export function buildingLotAt(index,seed,roadCenter,roadHeight,selection={}){
  const routeZ=96+index*640,type=selection.type||['cafe','service','lodge'][modulo(-index,3)],side=selection.side??(index===0?-1:hash(index,seed+21)>.5?1:-1);
  const slope=(roadCenter(routeZ+1)-roadCenter(routeZ-1))/2,nx=side/Math.hypot(1,slope),nz=-side*slope/Math.hypot(1,slope);
  // Commercial styles remain under the existing café module so site grading,
  // driveways and streaming all use the same established footprint contract.
  const styles=selection.styles||['cafe','diner','fast_food','small_mall','arcade','bowling','roadside_tower'];
  const commercialStyle=type==='cafe'?(index===0?'diner':styles[Math.min(styles.length-1,Math.floor(hash(index,seed+341)*styles.length))]):type;
  const rooms=4+Math.min(2,Math.floor(hash(index,seed+39)*3)),width=type==='lodge'?rooms*4.35:type==='service'?13.2+hash(index,seed+72)*1.6:['small_mall','arcade','bowling'].includes(commercialStyle)?22+hash(index,seed+73)*3:16.2+hash(index,seed+73)*2.2;
  const vertical=commercialStyle==='roadside_tower'?buildingHeight({index},seed,'roadside_tower'):null;
  const depth=type==='service'?7.4:type==='lodge'?8.4:8.2,height=vertical?.height??(type==='service'?3.35:type==='lodge'?3.25:commercialStyle==='bowling'?5.2+hash(index,seed+342)*.6:commercialStyle==='arcade'?4.7+hash(index,seed+342)*.5:commercialStyle==='small_mall'?4.4+hash(index,seed+342)*.5:commercialStyle==='diner'?3.15+hash(index,seed+342)*.35:commercialStyle==='fast_food'?3.7+hash(index,seed+342)*.35:3.45),offset=48;
  const lot={index,type,commercialStyle,routeZ,roadX:roadCenter(routeZ),side,angle:Math.atan2(nx,nz),nx,nz,x:roadCenter(routeZ)+nx*offset,y:roadHeight(routeZ)+.12,z:routeZ+nz*offset,width,depth,height,rooms,lotHalfWidth:Math.max(width/2+10,type==='service'?26:25),near:10,far:offset+depth/2+9,offset,accessHalfWidth:7,variant:Math.min(2,Math.floor(hash(index,seed+114)*3)),colliders:[]};
  if(vertical)Object.assign(lot,vertical);
  const solid=(x,y,z,w,h,d)=>lot.colliders.push({center:[x,y,z],halfExtents:[w/2,h/2,d/2]});
  solid(0,(lot.height-.25)/2,0,width,lot.height+.25,depth);
  if(type==='service'){
    for(const x of [-7,7])for(const z of [-14,-7.2])solid(x,2.22,z,.22,4.44,.22);
    solid(0,4.48,-10.6,17.4,.30,9.4);
    for(const x of [-3.8,3.8])solid(x,.88,-10.6,.72,1.76,.46);
  }else if(type==='lodge'){
    for(let i=0;i<=rooms;i++)solid(-width/2+i*4.35,.0+1.4,-depth/2-2.2,.15,2.8,.15);
  }else if(['small_mall','arcade','bowling'].includes(commercialStyle)){
    for(const x of [-width/2+1,width/2-1])solid(x,1.35,-depth/2-1.35,.12,2.7,.12);
  }
  // Sign supports stand in the forecourt, outside the shared road corridor.
  if(['cafe','service','lodge'].includes(type)){for(const dx of [-.55,.55])solid(width*.35+dx,3.5,lot.near-lot.offset+6,.19,7,.21);solid(width*.35,5.8,lot.near-lot.offset+6,type==='lodge'?6.5:type==='service'?4.4:5.5,type==='lodge'?3:type==='service'?4.25:3.65,.22);}
  return lot;
}

function canvasTexture(width,height,paint){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;paint(canvas.getContext('2d'),width,height);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;}

/** Shared materials; a site becomes one mesh per material, with no live DOM. */
export class BuildingKit{
  constructor({stoneTexture,asphaltTexture,snowUniform,pavements,wetnessUniform,architecture,mobile=false}){
    this.architecture=architecture;
    this.wetnessUniform=wetnessUniform;
    this.materials=[];this.textures=[];
    this.reclaimedLeaves=createReclaimedLeafMaterial(snowUniform,wetnessUniform);this.materials.push(this.reclaimedLeaves);
    const material=(options)=>{const m=new MeshStandardNodeMaterial(options);this.materials.push(m);return m;};
    const texture=(w,h,paint)=>{const t=canvasTexture(w,h,paint);this.textures.push(t);return t;};
    const plaster=architecture?.surfaces.plaster.color||texture(256,256,(c,w,h)=>{
      c.fillStyle='#b1b3a5';c.fillRect(0,0,w,h);
      for(let i=0;i<12500;i++){const n=hash(i,1981),v=140+Math.floor(n*65);c.fillStyle=`rgba(${v},${v+1},${v-4},.20)`;c.fillRect(hash(i,9721)*w,hash(i,8411)*h,1+hash(i,309)*2,1);}
      // Wrap stains through every edge: the existing detail tile is genuinely
      // seamless before the shader varies its phase across an entire facade.
      for(let i=0;i<45;i++){const x=hash(i,293)*w,y=hash(i,641)*h,r=10+hash(i,713)*36;for(const dx of [-w,0,w])for(const dy of [-h,0,h]){const px=x+dx,py=y+dy;if(px+r<0||px-r>w||py+r<0||py-r>h)continue;const g=c.createRadialGradient(px,py,1,px,py,r);g.addColorStop(0,'#555f4810');g.addColorStop(1,'#555f4800');c.fillStyle=g;c.fillRect(px-r,py-r,r*2,r*2);}}
    });plaster.wrapS=plaster.wrapT=THREE.RepeatWrapping;
    const roof=architecture?.surfaces.slate.color||texture(256,256,(c,w,h)=>{
      c.fillStyle='#505c5b';c.fillRect(0,0,w,h);
      for(let row=0;row<8;row++){const off=row%2?16:0;for(let col=-1;col<8;col++){const n=hash(row*9+col,813);c.fillStyle=`rgb(${65+n*18},${77+n*19},${77+n*19})`;c.fillRect(col*36+off,row*32+1,34,30);c.fillStyle='#18252245';c.fillRect(col*36+off,row*32+29,34,2);}}
    });roof.wrapS=roof.wrapT=THREE.RepeatWrapping;
    const wood=architecture?.surfaces.wood.color||texture(128,256,(c,w,h)=>{c.fillStyle='#655b49';c.fillRect(0,0,w,h);for(let i=0;i<300;i++){const x=hash(i,231)*w;c.strokeStyle=`rgba(35,41,27,${.05+hash(i,852)*.13})`;c.lineWidth=.3+hash(i,653);c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+2,70,x-2,180,x+1,h);c.stroke();}for(let x=0;x<w;x+=32){c.fillStyle='#272d2740';c.fillRect(x,0,2,h);}});wood.wrapS=wood.wrapT=THREE.RepeatWrapping;
    this.plaster=material({map:wood,bumpMap:wood,bumpScale:.022,color:0x999182,roughness:.95});
    // Shared faded stucco palettes give each public destination a distinct
    // readable silhouette in overcast light without extra lights or textures.
    this.commercialWalls=Object.fromEntries(Object.entries({diner:0xd0c8b5,fast_food:0xb8a59a,small_mall:0xb9bdad,arcade:0x9dafa9,bowling:0xb9b4a5,roadside_tower:0xaeb7af,service:0xc5c8b9}).map(([style,color])=>[style,material({map:plaster,bumpMap:plaster,bumpScale:.012,color,roughness:.94})]));
    this.brick=material({map:stoneTexture,bumpMap:stoneTexture,bumpScale:.045,color:0x96988d,roughness:.98});
    this.roof=material({map:roof,bumpMap:roof,bumpScale:.035,color:0xa8b0a6,roughness:.75,metalness:.12,side:THREE.DoubleSide});
    this.wood=material({map:wood,bumpMap:wood,bumpScale:.015,color:0xa1a18f,roughness:.86});
    this.trim=material({color:0x5c6d65,metalness:.24,roughness:.54});
    this.pale=material({color:0xc1c6b7,roughness:.76});
    this.metal=material({color:0x636f6a,metalness:.68,roughness:.40});
    this.dark=material({color:0x202e2b,roughness:.95});
    this.glass=createArchitecturalGlass({wetness:wetnessUniform});this.materials.push(this.glass);
    this.warm=material({color:0x7f8771,emissive:0xc1b28b,emissiveIntensity:.12,roughness:1});
    this.fixture=material({color:0xe6d9b7,emissive:0xffd6a0,emissiveIntensity:1.4,roughness:.4});
    this.fadedRed=material({color:0x9b6658,roughness:.84});this.fadedTeal=material({color:0x68857d,roughness:.82});
    this.neonRed=material({color:0xb44942,emissive:0xff3025,emissiveIntensity:2.3,roughness:.35});
    this.neonBlue=material({color:0x7ab9b9,emissive:0x24d9e8,emissiveIntensity:2.3,roughness:.35});
    const haloTexture=texture(64,64,(c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'rgba(255,255,255,.65)');g.addColorStop(.25,'rgba(255,255,255,.18)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h);});
    this.warmHalo=new THREE.SpriteMaterial({map:haloTexture,color:0xffd19a,transparent:true,opacity:.08,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});this.materials.push(this.warmHalo);
    this.neonBlueHalo=new THREE.SpriteMaterial({map:haloTexture,color:0x49d9e5,transparent:true,opacity:.08,blending:THREE.AdditiveBlending,depthWrite:false,fog:true});this.materials.push(this.neonBlueHalo);
    this.neonHalo=new THREE.SpriteMaterial({map:haloTexture,color:0xff4936,transparent:true,opacity:.08,blending:THREE.AdditiveBlending,depthWrite:false,fog:true});this.materials.push(this.neonHalo);

    this.paving=pavements?.concrete;
    this.asphalt=pavements?.asphalt||material({map:asphaltTexture,color:0xc6ccc1,roughness:.9,bumpMap:asphaltTexture,bumpScale:.016});
    this.marking=material({color:0xb1b3a3,roughness:1});
    this.limewash=material({map:plaster,bumpMap:plaster,bumpScale:.015,color:0xc3c3af,roughness:.96});
    this.houseStone=material({map:stoneTexture,bumpMap:stoneTexture,bumpScale:.035,color:0xa9a79a,roughness:.98});
    this.houseColors=[0xa9a79a,0x9da99b,0xaea597,0x8f9a91,0xb4aaa0].map(color=>material({map:stoneTexture,bumpMap:stoneTexture,bumpScale:.035,color,roughness:.98}));
    for(const m of [this.roof,this.wood,this.trim,this.pale,this.metal,this.brick,this.plaster,this.asphalt,this.houseStone,this.limewash,...this.houseColors,...Object.values(this.commercialWalls)])configureSnowMaterial(m,snowUniform);
    this.signs=new Map();this.pylonSigns=new Map();
    const notices=texture(512,256,(c,w,h)=>{c.fillStyle='#223a32';c.fillRect(0,0,w,h);c.textAlign='center';c.fillStyle='#d2d8c2';c.font='42px Arial';c.fillText('CLOSED',256,92);c.font='20px Arial';c.fillText('PLEASE CALL AGAIN',256,138);c.font='29px monospace';c.fillText('08:00 — 18:00',256,206);});
    this.notice=material({map:notices,roughness:.7});
    const shopSign=texture(1024,192,(c,w,h)=>{c.fillStyle='#3b443a';c.fillRect(0,0,w,h);c.strokeStyle='#8e937e';c.lineWidth=3;c.strokeRect(11,11,w-22,h-22);c.textAlign='center';c.fillStyle='#bdbaa2';c.font='52px Georgia';c.fillText('GENERAL STORES',w/2,88);c.font='19px Arial';c.fillStyle='#8e9681';c.fillText('PROVISIONS  ·  POST OFFICE',w/2,137);for(let i=0;i<80;i++){c.fillStyle='#3b443a38';c.fillRect(hash(i,921)*w,hash(i,661)*h,3+hash(i,771)*40,2+hash(i,119)*4);}});
    this.villageSign=material({map:shopSign,roughness:.9});
    const townBrick=architecture?.surfaces.brick.color||texture(256,256,(c,w,h)=>{
      c.fillStyle='#494842';c.fillRect(0,0,w,h);
      // Four exact courses fit the tile width; matching the wrapped brick's
      // colour removes the old one-pixel seam in the 51px/256px layout.
      for(let y=0;y<16;y++)for(let x=-1;x<4;x++){const n=hash(y*9+(x+4)%4,776),v=75+n*45;c.fillStyle=`rgb(${v+12},${v+6},${v})`;c.fillRect(x*64+(y%2?32:0),y*16,62,14);}
      // Large stains live in world metres in the relief shader, not stamped
      // into this small repeating brick tile. Preserve readable brick courses.
    });townBrick.wrapS=townBrick.wrapT=THREE.RepeatWrapping;
    this.townWalls=[0xb9b2a4,0x969f99,0xc2c0b3].map((color,i)=>material({map:i===2?plaster:townBrick,bumpMap:i===2?plaster:townBrick,bumpScale:.025,color,roughness:.98}));
    this.townWalls.forEach((m,i)=>{m.userData.metresPerTile=i===2?3:1.25;});
    this.townTrim=material({map:plaster,bumpMap:plaster,bumpScale:.009,color:0x8a8d85,roughness:.90});
    // Opaque dirty glass avoids transparent sorting through an entire tower;
    // a real dark recess behind each front opening supplies its depth.
    this.townGlass=createArchitecturalGlass({backed:true,wetness:wetnessUniform});this.materials.push(this.townGlass);
    const damp=texture(128,256,(c,w,h)=>{c.clearRect(0,0,w,h);for(let i=0;i<48;i++){const x=hash(i,928)*w,span=3+hash(i,117)*18,drop=.2+hash(i,732)*.8,g=c.createLinearGradient(0,0,0,h*drop);g.addColorStop(0,'rgba(30,39,33,.34)');g.addColorStop(.6,'rgba(30,39,33,.12)');g.addColorStop(1,'rgba(30,39,33,0)');c.fillStyle=g;c.fillRect(x,0,span,h*drop);}});
    this.townDamp=material({map:damp,roughness:1,transparent:true,depthWrite:false,alphaTest:.025,polygonOffset:true,polygonOffsetFactor:-1});
    this.yardGround=material({map:stoneTexture,bumpMap:stoneTexture,bumpScale:.012,vertexColors:true,roughness:1});configureSnowMaterial(this.yardGround,snowUniform);
    this.yardPatch=material({map:stoneTexture,vertexColors:true,roughness:1,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});configureSnowMaterial(this.yardPatch,snowUniform);
    yardFeather(this.yardPatch);
    this.poolWater=material({color:0x446c65,roughness:.22,metalness:.15});configureSnowMaterial(this.poolWater,snowUniform);
    this.townStain=material({color:0x42483e,roughness:1});
    const businesses=['PHARMACY','LAUNDRY','HARDWARE','RECORDS','REPAIRS','GROCERY'],owners=['MERCER','NORTH END','MORROW'];
    this.townSigns=Array.from({length:18},(_,i)=>{const map=texture(512,96,(c,w,h)=>{c.fillStyle=['#858976','#8b8977','#818b86'][i%3];c.fillRect(0,0,w,h);c.fillStyle='#b6b5a0';c.textAlign='center';c.font='25px Georgia';c.fillText(owners[Math.floor(i/6)]+' '+businesses[i%6],w/2,54,480);for(let j=0;j<80;j++){c.fillStyle='#4a51493d';c.fillRect(hash(j,i)*w,hash(j,43+i)*h,3+hash(j,72)*18,1+hash(j,21)*3);}});return material({map,roughness:1});});
    const civicMap=texture(512,96,(c,w,h)=>{c.fillStyle='#687069';c.fillRect(0,0,w,h);c.fillStyle='#c0c0aa';c.textAlign='center';c.font='25px Georgia';c.fillText('MUNICIPAL RECORDS',w/2,55);});this.townCivic=material({map:civicMap,roughness:1});
    // One lazy, kit-owned print for the authored pilot. Never reseed or replace
    // the existing town signs; returns/re-streaming reuse this same material.
    this.pilotCafeSign=()=>{
      if(this._pilotCafeSign)return this._pilotCafeSign;
      const map=texture(512,96,(c,w,h)=>{c.fillStyle='#555d58';c.fillRect(0,0,w,h);c.fillStyle='#b3b2a5';c.textAlign='center';c.font='29px Georgia';c.fillText('COURT CAFE',w/2,57);for(let i=0;i<60;i++){c.fillStyle='#303c3638';c.fillRect(hash(i,73)*w,hash(i,91)*h,2+hash(i,15)*13,1+hash(i,11)*3);}});
      this._pilotCafeSign=material({map,roughness:1});configureMaterialRelief(this._pilotCafeSign,'print',wetnessUniform);return this._pilotCafeSign;
    };
    for(const m of this.townWalls)configureSnowMaterial(m,snowUniform);

    const hallSign=texture(1024,192,(c,w,h)=>{c.fillStyle='#41453a';c.fillRect(0,0,w,h);c.strokeStyle='#a29e83';c.lineWidth=4;c.strokeRect(12,12,w-24,h-24);c.fillStyle='#d7d0ae';c.textAlign='center';c.font='57px Georgia';c.fillText('COMMUNITY HALL',w/2,90);c.font='20px Arial';c.fillStyle='#a8ad98';c.fillText('MEETINGS   ·   LOCAL NOTICES',w/2,145);});
    this.hallSign=material({map:hallSign,roughness:.92});
    // World-metre detail survives different building scales and shared batches.
    for(const m of [this.plaster,this.wood])configureMaterialRelief(m,'wood',wetnessUniform);
    for(const m of [this.limewash,this.pale,...Object.values(this.commercialWalls)])configureMaterialRelief(m,'plaster',wetnessUniform);
    for(const m of [this.brick,this.roof,this.houseStone,...this.houseColors,...this.townWalls])configureMaterialRelief(m,'masonry',wetnessUniform);
    for(const m of [this.trim,this.metal,this.townTrim,this.fadedRed,this.fadedTeal])configureMaterialRelief(m,'metal',wetnessUniform);
    for(const m of [this.notice,this.villageSign,this.hallSign,this.townCivic,...this.townSigns])configureMaterialRelief(m,'print',wetnessUniform);
    for(const m of [this.limewash,...Object.values(this.commercialWalls),this.townWalls[2],this.townTrim])configureStructuralSampling(m,{metresPerTile:3});
    if(architecture){
      for(const m of [this.plaster,this.wood])architecture.apply(m,'wood');
      for(const m of [this.limewash,this.pale,...Object.values(this.commercialWalls),this.townWalls[2],...this.houseColors])architecture.apply(m,'plaster');
      for(const m of [this.brick,this.townWalls[0],this.townWalls[1]])architecture.apply(m,'brick');
      architecture.apply(this.houseStone,'stone');architecture.apply(this.roof,'slate');
      for(const m of [this.trim,this.metal,this.dark,this.fadedRed,this.fadedTeal])architecture.apply(m,'metal',{metalness:m===this.metal?.85:.16});
      architecture.apply(this.townTrim,'concrete');
    }
    this.neonSigns=createNeonSigns(this);
    this.landmarks=createLandmarkKit(this,snowUniform,mobile);
  }

  *build(lot){
    if(lot.landmark)return this.landmarks.create(lot);
    if(lot.housing){const group=yield* buildHousing(this,lot);yield;addBuildingReclamation(this,lot,group);return group;}
    if(lot.fogTown)return yield* buildFogTownBuilding(this,lot);
    if(lot.settlement)return yield* this.buildVillage(lot);
    return yield* this.buildCommercial(lot);
  }

  create(lot){
    if(lot.landmark)return this.landmarks.create(lot);
    if(lot.housing){const group=createHousing(this,lot);addBuildingReclamation(this,lot,group);return group;}
    if(lot.fogTown)return createFogTownBuilding(this,lot);
    if(lot.settlement)return this.createVillageBuilding(lot);
    return finishBuild(this.buildCommercial(lot));
  }

  *buildCommercial(lot){
    const group=new THREE.Group();group.name=`${lot.type} ${lot.index}`;group.position.set(lot.x,lot.y,lot.z);group.rotation.y=lot.angle;group.userData.lot=lot;
    const batches=new Map(),wall=this.commercialWalls[lot.commercialStyle]||this.plaster;
    const textured=new Set([wall,this.roof,this.brick,this.wood,this.asphalt]);
    const add=(g,m,metric=true)=>{
      if(metric&&textured.has(m)){const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));uv.setXY(i,(ny>.65?p.getX(i):nx>.65?p.getZ(i):p.getX(i))/3,(ny>.65?p.getZ(i):p.getY(i))/3);}}
      if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);
    };
    const box=(x,y,z,w,h,d,m,rx=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);g.translate(x,y,z);add(g,m);if(m===this.fixture&&(group.userData.fixtureHalos||0)<4){const halo=new THREE.Sprite(this.warmHalo);halo.position.set(x,y,z-.08);const size=clamp(Math.max(w,d)*1.4,1.6,5);halo.scale.set(size,size,1);group.add(halo);group.userData.fixtureHalos=(group.userData.fixtureHalos||0)+1;}};
    const cylinder=(x,y,z,r,h,m,axis='y')=>{const g=new THREE.CylinderGeometry(r,r,h,8);if(axis==='x')g.rotateZ(Math.PI/2);g.translate(x,y,z);add(g,m);};
    const label=(x,y,z,w,h,m)=>{if(!m)return;const g=new THREE.PlaneGeometry(w,h);g.rotateY(Math.PI);g.translate(x,y,z);add(g,m,false);};
    const {width:w,depth:d,height:h}=lot,front=-d/2;
    const minZ=lot.near-lot.offset,maxZ=lot.far-lot.offset;
    box(0,-.13,(minZ+maxZ)/2,lot.lotHalfWidth*2,.06,maxZ-minZ,this.asphalt);
    // A low edge, drainage strip and worn bay markings anchor the forecourt.
    for(const x of [-lot.lotHalfWidth,lot.lotHalfWidth])box(x,-.055,(minZ+maxZ)/2,.18,.15,maxZ-minZ,this.brick);
    box(0,-.055,maxZ,lot.lotHalfWidth*2,.15,.18,this.brick);
    box(0,-.084,minZ+.12,lot.lotHalfWidth*2-.4,.018,.10,this.dark);
    // Two readable rows leave a central access aisle; wider faded paint survives distance filtering.
    for(const row of [minZ+9,minZ+23])for(let x=-lot.lotHalfWidth+2;x<lot.lotHalfWidth-1;x+=3.1){if(Math.abs(x)<4)continue;box(x,-.09,row,.13,.012,5.2,this.marking);}
    box(0,-.04,0,w+.35,.38,d+.35,this.brick);
    // Side/back walls and actual front openings; windows have visible depth.
    box(0,h/2,d/2,w,h,.24,wall);
    for(const x of [-w/2,w/2])box(x,h/2,0,.24,h,d,wall);
    box(0,.10,0,w,.12,d,this.dark);
    const openings=[];
    if(lot.type==='lodge'){
      for(let i=0;i<lot.rooms;i++){const x=-w/2+(i+.5)*4.35;openings.push({x:x-1.15,w:.94,b:.12,t:2.3,door:true},{x:x+.72,w:1.75,b:.85,t:2.35});}
    }else{
      openings.push({x:0,w:1.25,b:.12,t:2.5,door:true});
      for(const side of [-1,1])for(let i=0;i<2;i++)openings.push({x:side*(2.35+i*2.8),w:2.15,b:.72,t:2.55});
    }
    openings.sort((a,b)=>a.x-b.x);
    let cursor=-w/2;
    for(const o of openings){
      yield;
      const left=o.x-o.w/2,right=o.x+o.w/2;
      if(left>cursor)box((left+cursor)/2,h/2,front,left-cursor,h,.24,wall);
      if(o.b>0)box(o.x,o.b/2,front,o.w,o.b,.24,wall);
      box(o.x,(o.t+h)/2,front,o.w,h-o.t,.24,wall);
      const centerY=(o.b+o.t)/2,oh=o.t-o.b;
      // Recessed backing leaves a real reveal, even with economical interiors.
      box(o.x,centerY,front+1.0,o.w,oh,.06,o.door?this.wood:this.dark);
      if(!o.door){
        box(o.x,centerY,front+.65,o.w-.16,oh-.20,.035,(Math.round(o.x*3)+lot.index)%4===0?this.warm:this.dark);
        // A slightly lowered blind and a deep sill break flat window silhouettes.
        box(o.x,o.t-.16,front+.12,o.w-.1,.23,.07,this.wood);
        box(o.x,o.b-.025,front-.075,o.w+.18,.09,.37,this.pale);
        box(o.x,centerY,front-.026,.045,oh,.06,this.trim);
      }else{
        box(o.x,centerY,front+.055,o.w-.10,oh,.065,this.trim);
        box(o.x,centerY+.2,front+.012,o.w-.24,oh-.65,.015,this.glass);
        cylinder(o.x+o.w*.31,1.08,front-.04,.017,.24,this.metal);
        box(o.x,.08,front-.29,o.w+.18,.10,.65,this.brick);
      }
      if(!o.door)box(o.x,centerY,front-.025,o.w-.06,oh-.04,.018,this.glass);
      for(const x of [left,right])box(x,centerY,front-.075,.075,oh+.12,.12,this.trim);
      for(const y of [o.b,o.t])box(o.x,y,front-.075,o.w+.08,.075,.12,this.trim);
      cursor=right;
    }
    if(cursor<w/2)box((cursor+w/2)/2,h/2,front,w/2-cursor,h,.24,wall);
    // Visible lower masonry and a shallow facade shadow line.
    box(0,.20,front-.13,w,.26,.06,this.brick);
    box(0,h-.13,front-.15,w+.2,.10,.20,this.trim);
    if(lot.type==='service'){
      box(0,h+.10,0,w+.55,.24,d+.55,this.roof);
      box(0,h+.22,0,w+.65,.06,d+.65,this.metal);
      for(const x of [-7,7])for(const z of [-14,-7.2])box(x,2.22,z,.22,4.44,.22,this.metal);
      box(0,4.48,-10.6,17.4,.30,9.4,this.pale);
      box(0,4.63,-10.6,17.55,.08,9.55,this.roof);
      box(0,4.42,-15.34,17.4,.22,.09,this.trim);
      for(const x of [-3.8,3.8]){
        box(x,.06,-10.6,1.45,.27,2.25,this.brick);
        box(x,.76,-10.6,.72,1.32,.46,this.pale);
        box(x,1.43,-10.6,.83,.58,.55,this.trim);
        box(x,1.49,-10.89,.53,.24,.012,this.dark);
        box(x,.82,-10.85,.47,.25,.012,this.trim);
        const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x+.43,1.52,-10.6),new THREE.Vector3(x+.70,.80,-10.59),new THREE.Vector3(x+.57,.35,-10.59),new THREE.Vector3(x+.42,.94,-10.59)]);
        add(new THREE.TubeGeometry(curve,10,.024,5,false),this.dark);
        box(x+.44,1.05,-10.60,.055,.24,.10,this.metal);
        for(const sx of [-1,1])cylinder(x+sx*.8,.46,-10.6,.07,.85,this.trim);
      }
      label(0,4.44,-15.40,5.3,.94,this.signs.get(lot.type+lot.variant));
      label(0,h-.55,front-.145,4.8,.86,this.signs.get(lot.type+lot.variant));
    }else if(lot.type==='cafe'&&lot.commercialStyle!=='cafe'){
      // Low roadside commercial buildings use a parapet; the taller, wider
      // neighbourhood arcade stays modest rather than becoming a megamall.
      box(0,h+.10,0,w+.5,.22,d+.5,this.roof);
      box(0,h+.22,front,w+.56,.28,.20,this.trim);
      box(0,h+.22,d/2,w+.56,.28,.20,this.trim);
      for(const x of [-w/2,w/2])box(x,h+.22,0,.20,.28,d,this.trim);
      const arcade=['small_mall','arcade','bowling'].includes(lot.commercialStyle);
      label(0,h-.50,front-.16,arcade?8:6,.82,this.signs.get(lot.commercialStyle+lot.variant));
      box(0,2.72,front-.72,arcade?w-1:4,.10,1.55,this.roof,-.06);
      if(arcade)for(const x of [-w/2+1,w/2-1])box(x,1.35,front-1.35,.12,2.7,.12,this.metal);
      else for(const x of [-w/2+1.6,w/2-1.6]){box(x,.59,front-1,2.3,.095,.48,this.wood);for(const dx of [-.85,.85])box(x+dx,.29,front-1,.075,.58,.34,this.trim);}
      if(lot.commercialStyle==='roadside_tower'){
        for(let row=1;row<lot.floors;row++){
          const y=row*lot.floorHeight+1.3;
          for(let x=-w/2+1.7;x<w/2-1;x+=2.4)for(const side of [-1,1]){
            box(x,y,side*(d/2+.14),1.25,1.45,.05,this.dark);box(x,y,side*(d/2+.18),1.14,1.32,.025,this.glass);
          }
          for(const side of [-1,1])for(const z of [-d*.25,d*.25]){
            box(side*(w/2+.14),y,z,.05,1.45,1.25,this.dark);box(side*(w/2+.18),y,z,.025,1.32,1.14,this.glass);
          }
          if(row%3===0)box(0,row*lot.floorHeight,front-.16,w+.2,.16,.24,this.trim);
        }
      }
      if(lot.commercialStyle==='bowling'||lot.commercialStyle==='arcade'){
        box(0,3.04,front-.85,w-1,.13,.11,this.fixture);
        for(const x of [-w*.35,0,w*.35])box(x,3.0,front-.90,.22,.22,.08,this.fixture);
      }
      if(lot.commercialStyle==='diner'){
        box(0,.52,front-.19,w,.16,.06,this.fadedRed);



      }
      if(lot.commercialStyle==='arcade'){
        for(const x of [-w/2+.7,w/2-.7])box(x,2.0,front-.22,.27,3.7,.09,this.fadedTeal);
        box(0,h+.54,front,7.4,.44,.22,this.trim);label(0,h+.55,front-.13,6.9,.32,this.signs.get('arcade'+lot.variant));
      }
      if(lot.commercialStyle==='bowling'){
        box(0,h+.78,front,9,1.05,.24,this.trim);label(0,h+.80,front-.14,8.6,.75,this.signs.get('bowling'+lot.variant));
        box(0,h+1.36,front-.18,8.8,.07,.14,this.fixture);
        for(const x of [-w*.43,w*.43])box(x,h*.52,front-.20,.34,h*.8,.10,this.fadedRed);
      }
    }else{
      const rise=lot.type==='lodge'?1.2:1.5,pitch=Math.atan2(rise,d/2),slopeLength=Math.hypot(d/2,rise)+.56;
      box(0,h+rise/2,-d/4,w+.85,.12,slopeLength,this.roof,-pitch);
      box(0,h+rise/2,d/4,w+.85,.12,slopeLength,this.roof,pitch);
      box(0,h+rise+.04,0,w+.95,.15,.18,this.metal);
      for(const side of [-1,1]){
        const x=side*w/2,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([x,h,-d/2,x,h,d/2,x,h+rise,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,d/3,0,d/6,rise/3],2));g.setIndex(side===1?[0,2,1]:[0,1,2]);g.computeVertexNormals();add(g,wall);
        cylinder(0,h-.08,side*(d/2+.26),.07,w+.9,this.metal,'x');
      }
      for(const x of [-w/2+.14,w/2-.14])cylinder(x,h/2,front-.30,.047,h,this.metal);
      box(w*.28,h+rise*.58+.42,.9,.65,1.3,.65,this.brick);
      box(w*.28,h+rise*.58+1.09,.9,.81,.11,.81,this.pale);
      if(lot.type==='lodge'){
        box(0,.01,front-1.16,w+.35,.20,2.75,this.brick);
        box(0,2.88,front-1.08,w+.6,.12,2.72,this.roof,-.045);
        box(0,2.82,front-2.40,w+.65,.22,.12,this.trim);
        for(let i=0;i<=lot.rooms;i++)box(-w/2+i*4.35,1.40,front-2.2,.15,2.8,.15,this.wood);
        label(0,2.83,front-2.48,5.2,.72,this.signs.get(lot.type+lot.variant));
      }else{
        label(0,h-.48,front-.175,6.0,.92,this.signs.get(lot.type+lot.variant));
        box(0,2.72,front-.78,2.5,.10,1.7,this.roof,-.06);
        // Quiet outdoor furniture, empty under the overhang.
        for(const x of [-w/2+1.6,w/2-1.6]){
          box(x,.59,front-1.0,2.3,.095,.48,this.wood);
          box(x,.91,front-.79,2.3,.48,.07,this.wood);
          for(const dx of [-.85,.85])box(x+dx,.29,front-1.0,.075,.58,.34,this.trim);
        }
      }
    }
    yield;
    this.neonSigns.add(lot,add,box);
    // Readable close-up notice; no floating navigation labels in the scenery.
    label(0,1.72,front-.14,.60,.30,this.notice);
    // Downcast entrance fixtures stay small and share one emissive material.
    for(const x of [-w/2+1.2,w/2-1.2]){box(x,2.50,front-.22,.23,.10,.26,this.trim);box(x,2.44,front-.23,.18,.018,.18,this.fixture);}
    box(w/2-.8,.60,d/2+.30,.85,1.0,.45,this.trim);
    group.userData.ownedGeometries=[];
    for(const [m,list] of batches){yield;const geometry=mergeGeometries(list,false);list.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,m);mesh.castShadow=!m.transparent;mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
    addBuildingReclamation(this,lot,group);
    group.userData.colliderBoxes=lot.colliders;
    return group;
  }

  createVillageBuilding(lot){return finishBuild(this.buildVillage(lot));}

  *buildVillage(lot){
    const group=new THREE.Group();group.name=`${lot.type} ${lot.id}`;group.position.set(lot.x,lot.y,lot.z);group.rotation.y=lot.angle;group.userData.lot=lot;
    const batches=new Map(),textured=new Set([this.houseStone,this.plaster,this.roof,this.brick,this.wood,this.asphalt]);
    const add=(g,m,metric=true)=>{
      if(metric&&textured.has(m)){const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));uv.setXY(i,(ny>.65?p.getX(i):nx>.65?p.getZ(i):p.getX(i))/2.8,(ny>.65?p.getZ(i):p.getY(i))/2.8);}}
      if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);
    };
    const box=(x,y,z,w,h,d,m,rx=0,rz=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);g.translate(x,y,z);add(g,m);if(m===this.fixture&&(group.userData.fixtureHalos||0)<4){const halo=new THREE.Sprite(this.warmHalo);halo.position.set(x,y,z-.08);halo.scale.set(2,2,1);group.add(halo);group.userData.fixtureHalos=(group.userData.fixtureHalos||0)+1;}};
    const cylinder=(x,y,z,r,h,m,axis='y')=>{const g=new THREE.CylinderGeometry(r,r,h,7);if(axis==='x')g.rotateZ(Math.PI/2);g.translate(x,y,z);add(g,m);};
    const label=(x,y,z,w,h,m)=>{const g=new THREE.PlaneGeometry(w,h);g.rotateY(Math.PI);g.translate(x,y,z);add(g,m,false);};
    const {width:w,depth:d,height:h}=lot,front=-d/2,stone=lot.variant!==1||lot.type==='barn',wall=lot.type==='hall'||!stone?this.limewash:this.houseColors[lot.facadeTone??Math.floor(hash(lot.index,lot.routeZ+391)*this.houseColors.length)];
    const minZ=lot.near-lot.offset,maxZ=lot.far-lot.offset;
    // Small domestic yards replace the commercial parking-pad grammar.
    // Keep domestic gardens as terrain, with paving confined to front doors.
    if(lot.type==='shop')box(0,-.13,front-1.5,w+1,.055,3.2,this.brick);
    if(lot.type!=='hall'&&!lot.countyDistrict)box(0,-.09,(minZ+front)/2,lot.type==='shop'?5.8:1.30,.04,front-minZ+.8,this.asphalt);
    box(0,-.055,0,w+.42,.30,d+.42,this.brick);
    box(0,.03,front-.40,1.35,.18,.85,this.brick);
    if(lot.type!=='hall'&&!lot.countyDistrict)for(const x of [-lot.lotHalfWidth,lot.lotHalfWidth]){box(x,-.015,(minZ+maxZ)/2,.16,.14,maxZ-minZ,this.brick);}
    // Actual recessed front openings, with shallow dark interiors behind glass.
    box(0,h/2,d/2,w,h,.30,wall);
    for(const x of [-w/2,w/2])box(x,h/2,0,.30,h,d,wall);
    box(0,.10,0,w,.12,d,this.dark);
    const window=(x,y,ww,hh,index)=>{
      const boarded=lot.type==='barn'||(lot.decay>.62&&(index+lot.variant)%3===0);
      box(x,y,front+.47,ww,hh,.06,lot.litWindows&&index===1?this.warm:this.dark);
      box(x,y-hh/2-.04,front-.11,ww+.22,.10,.42,this.pale);
      if(!boarded){box(x,y,front-.035,ww-.08,hh-.08,.018,this.glass);box(x,y,front-.075,.055,hh,.08,this.trim);box(x,y,front-.075,ww,.055,.08,this.trim);}
      for(const dx of [-ww/2,ww/2])box(x+dx,y,front-.09,.085,hh+.12,.14,this.trim);
      for(const dy of [-hh/2,hh/2])box(x,y+dy,front-.09,ww+.10,.085,.14,this.trim);
      // A projecting lintel casts a real shadow on the recessed glazing.
      // Vary the state of the casements without extra materials or lights.
      box(x,y+hh/2+.11,front-.12,ww+.32,.115,.40,this.brick);
      if(!boarded&&ww>1.25){
        for(const side of [-1,1])box(x+side*ww*.29,y,front-.07,.031,hh-.04,.055,this.trim);
      }
      if(!boarded&&lot.decay>.38&&(index+lot.variant)%2===0)
        box(x,y-hh*.19,front-.18,ww+.22,.135,.044,this.wood,0,-.11);
      if(boarded){for(const dy of [-.25,0,.25])box(x,y+dy,front-.16,ww+.16,.18,.045,this.wood,0,(index%2?1:-1)*.035);box(x,y,front-.19,ww*.88,.13,.035,this.wood,0,.35);}
    };
    const windows=[];
    if(lot.type==='shop'){
      windows.push({x:-3.15,y:1.55,w:3.35,h:1.7},{x:3.15,y:1.55,w:3.35,h:1.7});if(lot.floors===2)for(const x of [-3.1,0,3.1])windows.push({x,y:4.15,w:1.2,h:1.35});
    }else if(lot.type==='hall'){
      windows.push({x:-w*.31,y:1.65,w:1.55,h:1.65},{x:w*.31,y:1.65,w:1.55,h:1.65});
    }else if(lot.type==='barn'){
      windows.push({x:-w*.33,y:2.65,w:1.1,h:.75},{x:w*.33,y:2.65,w:1.1,h:.75});
    }else if(lot.countyDistrict){
      for(let row=0;row<lot.floors;row++)for(const side of [-1,1])windows.push({x:side*w*.30,y:1.5+row*2.8,w:1.15,h:1.45});
    }
    const doorWidth=lot.type==='barn'?3.2:1.08,doorHeight=lot.type==='barn'?2.8:2.25;
    // Front wall is a strip decomposition around the openings: no hidden coplanar wall behind a window.
    const openings=[{x:0,b:.08,t:doorHeight,w:doorWidth,door:true},...windows.map(o=>({x:o.x,b:o.y-o.h/2,t:o.y+o.h/2,w:o.w}))];
    const levels=[0,h,...openings.flatMap(o=>[o.b,o.t])].filter(v=>v>=0&&v<=h).sort((a,b)=>a-b);
    for(let row=0;row<levels.length-1;row++){
      yield;
      const bottom=levels[row],top=levels[row+1];if(top-bottom<.001)continue;
      const active=openings.filter(o=>o.b<(bottom+top)/2&&o.t>(bottom+top)/2).sort((a,b)=>a.x-b.x);let cursor=-w/2;
      for(const o of active){const left=o.x-o.w/2,right=o.x+o.w/2;if(left>cursor)box((cursor+left)/2,(bottom+top)/2,front,left-cursor,top-bottom,.30,wall);cursor=Math.max(cursor,right);}
      if(cursor<w/2)box((cursor+w/2)/2,(bottom+top)/2,front,w/2-cursor,top-bottom,.30,wall);
    }
    windows.forEach((o,i)=>window(o.x,o.y,o.w,o.h,i));
    box(0,doorHeight/2,front+.03,doorWidth-.08,doorHeight-.08,.09,lot.type==='barn'?this.wood:this.trim);
    yield;
    for(const x of [-doorWidth/2,doorWidth/2])box(x,doorHeight/2,front-.09,.10,doorHeight+.12,.14,this.pale);
    box(0,doorHeight+.05,front-.09,doorWidth+.2,.13,.15,this.pale);
    cylinder(doorWidth*.32,1.08,front-.06,.018,.15,this.metal);
    if(lot.type==='barn')box(0,1.35,front-.045,.08,2.6,.08,this.dark);
    else box(0,doorHeight+.15,front-.39,1.65,.11,.93,this.roof,-.08);
    if(lot.type==='shop'){label(0,2.96,front-.19,8.6,.65,this.villageSign);label(0,1.56,front-.09,.60,.30,this.notice);box(-w/2+.75,.43,front-.53,.70,.72,.45,this.wood);}
    if(lot.type==='hall'){
      // A shared civic landmark: sheltered entrance, public notice frame and bench.
      label(0,h-.47,front-.20,8.7,.72,this.hallSign);
      for(const x of [-1.3,1.3])box(x,1.25,front-.90,.18,2.50,.18,this.trim);
      box(0,2.54,front-.92,3.05,.14,1.95,this.roof);
      box(0,2.45,front-.85,.45,.035,.25,this.fixture);
      box(w*.37,1.38,front-.23,.09,1.45,1.12,this.wood);
      box(w*.35,1.39,front-.29,.035,1.19,.92,this.pale);
      box(-w*.34,.54,front-.58,1.65,.09,.43,this.wood);
      for(const x of [-w*.34-.58,-w*.34+.58])box(x,.27,front-.58,.09,.54,.30,this.trim);
      box(-w*.34,.84,front-.39,1.65,.48,.07,this.wood);
    }

    // Slate roofs, capped chimneys, gutters and downpipes share the rural material palette.
    const rise=lot.roofRise,pitch=Math.atan2(rise,d/2),slopeLength=Math.hypot(d/2,rise)+.46;
    box(0,h+rise/2,-d/4,w+.65,.11,slopeLength,this.roof,-pitch);box(0,h+rise/2,d/4,w+.65,.11,slopeLength,this.roof,pitch);
    box(0,h+rise+.03,0,w+.74,.13,.16,this.metal);
    for(const side of [-1,1]){
      const x=side*w/2,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([x,h,-d/2,x,h,d/2,x,h+rise,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,d/3,0,d/6,rise/3],2));g.setIndex(side===1?[0,2,1]:[0,1,2]);g.computeVertexNormals();add(g,wall);
      cylinder(0,h-.08,side*(d/2+.20),.055,w+.7,this.metal,'x');
    }
    for(const x of [-w/2+.12,w/2-.12])cylinder(x,h/2,front-.24,.037,h,this.metal);
    // Ridge flashing, gutter brackets and a damp course break the
    // silhouette without changing the traversable ground footprint.
    for(const side of [-1,1]){
      box(side*(w*.5+.08),.29,0,.20,.38,d+.25,this.brick);
      for(const y of [.53,h*.56,h-.23])box(side*(w*.5-.12),y,front-.24,.17,.053,.12,this.trim);
      box(0,h-.15,side*(d*.5+.11),w+.47,.14,.13,this.wood);
    }
    if(lot.type!=='barn'){
      box(-w*.29,h+rise*.75+.35,.25,.58,1.15,.65,this.brick);box(-w*.29,h+rise*.75+.93,.25,.74,.12,.80,this.pale);
      for(const x of [-.13,.13])cylinder(-w*.29+x,h+rise*.75+1.13,.25,.065,.32,this.wood);
    }
    if(lot.type==='hall'){
      const y=h+rise+.48;box(0,y,0,1.14,.96,1.14,this.pale);box(0,y+.52,0,1.38,.12,1.38,this.roof);
      const clock=new THREE.CircleGeometry(.31,24);clock.rotateY(Math.PI);clock.translate(0,y,-.58);add(clock,this.dark);
      box(0,y+.09,-.595,.025,.21,.016,this.pale);box(.075,y,-.598,.17,.025,.016,this.pale);
    }
    if(lot.litWindows){box(0,2.45,front-.2,.20,.08,.18,this.trim);box(0,2.40,front-.23,.15,.015,.13,this.fixture);}
    group.userData.ownedGeometries=[];
    for(const [material,list] of batches){yield;const geometry=mergeGeometries(list,false);list.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=!material.transparent;mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(geometry);}
    addBuildingReclamation(this,lot,group);
    group.userData.colliderBoxes=lot.colliders;return group;
  }

  bindReclaimedLeafTexture(texture){
    if(!texture?.isTexture)throw new TypeError('Reclaimed vegetation requires the loaded shared botanical leaf texture');
    // Compatibility for existing callers. Reclamation now has physical leaves,
    // stems and earth; a whole branch photograph must never stamp those meshes.
    // The borrowed botanical texture remains entirely owned by Vegetation.
    this.reclaimedLeaves.map=null;
  }

  updateWeather(state){this.neonSigns.update(state);this.landmarks.update(state);const wet=clamp(state?.wetness??0,0,1),time=state?.timeOfDay??.36,day=Math.max(0,Math.sin(time*Math.PI*2-Math.PI/2));if(!this.asphalt.userData.pavementKind){this.asphalt.roughness=.91-wet*.43;this.asphalt.color.setHex(0xc6ccc1).multiplyScalar(1-wet*.15);}this.roof.roughness=.75-wet*.24;const dim=clamp((1-day)*.7+(state?.cloudCover??0)*.38+(state?.mist??0)*.20,0,1);this.warm.emissiveIntensity=.16+dim*.70;this.fixture.emissiveIntensity=.75+dim*3.1;const glow=1.8+dim*1.8+(state?.mist??0)*.5;this.neonRed.emissiveIntensity=glow;this.neonBlue.emissiveIntensity=glow;this.neonHalo.opacity=.035+dim*.055+(state?.mist??0)*.10;this.neonBlueHalo.opacity=this.neonHalo.opacity;this.warmHalo.opacity=.025+dim*.10+(state?.mist??0)*.08;}

  dispose(){this.neonSigns.dispose();this.landmarks.dispose();for(const m of this.materials)m.dispose();for(const t of this.textures)t.dispose();}
}

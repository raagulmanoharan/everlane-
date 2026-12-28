import * as THREE from 'three';
import {createGrass} from 'three.terrain.js';
import {nearestJourney} from './authored-journeys.js';

// Local metres in the existing survey. Only the owner's streamed template
// holds geometry. Plants use the same native grass and fern LODs as the county.
const tau=Math.PI*2;
function growth(t,x,z,kind,size){
 const lane=nearestJourney(t.plan,x,z);
 if(lane&&lane.distance<lane.width/2+2.1)return;
 t.root.userData.authoredPlants.push({x,z,kind,size});
}

// Wind-blown seed catches in different places from larger, rooted plants.
// Fill in the old gravel and split tile joints with the same Three.Terrain
// oat texture as Alder Avenue. One static instanced draw per streamed site.
function* oatBanks(t,jitter,patches){
 const map=t.world.streetPlants??t.world.hill?.materials?.growth?.map;
 if(!map)return;
 const m=t.material({map,alphaTest:.29,roughness:.93,envMapIntensity:.14,side:THREE.DoubleSide,forceSinglePass:true});
 const {geometry}=createGrass({width:1.25,height:1,material:m});
 const uv=geometry.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,.009+uv.getX(i)*.482,.514+uv.getY(i)*.48);
 const field=t.instanced(geometry,m,patches.length),matrix=new THREE.Matrix4(),tone=new THREE.Color();
 field.name='Seeded oat banks';
 let i=0;
 for(const [x,y,z,w,h]of patches){
  matrix.makeRotationY(tau*jitter(i+29)).scale({x:w,y:h,z:w}).setPosition(x,y,z);
  field.setMatrixAt(i,matrix);
  tone.setHex([0x8c8764,0xb7aa83,0xab9d70,0x9c9862,0xb6936e][i%5]);
  field.setColorAt(i,tone.multiplyScalar(.66+jitter(i-9)*.47));
  if(++i%128===0)yield;
 }
}

export function* drainedBaths(t,jitter){
 const {box,beam,footprint,deferGeometry,concrete,pale,blue,metal,silver,dark,water,enamel}=t;
 // Shallow pools remain between the broken lane markings.
 box(0,.054,16,86.5,.052,54.5,blue);
 for(let x=-35;x<=35;x+=7){
  box(x,.085,16,.23,.01,50,concrete);
  for(const z of [-9,41])box(x,.085,z,1.75,.01,.23,concrete);
 }
 // A few loose, discoloured tiles lift from the bed. Clusters of sedge
 // follow a broken joint for a metre or two, then thin out on intact tiles.
 const patches=[];
 for(let i=0;i<104;i++){
  const k=i*59,x=Math.floor((jitter(k)-.5)*82),z=Math.floor(jitter(k+1)*51)-9;
  const cracked=jitter(k+9)<.63;
  box(x,.108,z,.97,.06,.97,cracked?dark:concrete);
  if(cracked){
   for(let j=0;j<9;j++){
    const size=.18+.62*jitter(k+j+17);
    patches.push([x-.49+jitter(k+j+27)*.26,.088,z+jitter(k+j+39)*2.2-1,size*.77,size]);
   }
   if(i%4===0)growth(t,x-.38,z,'fern',1.24);
  }
  if(i%16===0)yield;
 }
 for(const z of [-11,43,55])for(let i=0;i<325;i++){
  const k=i+z*397,x=jitter(k)*84-42,w=.41+.79*jitter(k+27);
  patches.push([x,.04,z+1.4*jitter(k+87)-.7,w,w*(.5+jitter(k+117)*.64)]);
 }
 t.deferBuild(()=>oatBanks(t,jitter,patches));
 for(const [k,[x,z,w,d]] of [[-27,24,13,8],[-22,9,6,3.6],[3,14,16,9],[8,34,9,3],[27,29,12,6],[30,1,8,4],[-8,-4,9,2]].entries()){
  // A fan is convex around its origin but has an uneven, shallow shoreline.
  deferGeometry(()=>{
   const v=[x,.113,z],uv=[0,0],faces=[];
   for(let i=0;i<64;i++){
    const a=tau*i/64,r=.82+.08*Math.sin(5*a+k)+.07*Math.cos(9*a)+jitter(i+k)*.14;
    const u=w*r*Math.sin(a),s=d*r*Math.cos(a);
    v.push(x+u,.113,z+s);uv.push(u,s);faces.push(0,i+1,(i+1)%64+1);
   }
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
   g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
   g.setIndex(faces);g.computeVertexNormals();return g;
  },water);
 }
 // Cracks run from the basin perimeter. The few larger plants take hold where
 // coping stones meet the old drains, never across the driving surface.
 for(const side of [-1,1]){
  for(let i=0;i<17;i++){
   const z=-10+3.22*i,x=side*43.14;
   const a=[x,.097,z],b=[x-side*(1+jitter(i)*2),.097,z+.65],c=[x-side*4.6,.097,z+.8-jitter(i+21)*2];
   beam(a,b,.022,dark,4);beam(b,c,.016,dark,4);
   growth(t,x-side*.46,z,'grass',.76+jitter(i)*.64);
   growth(t,side*(45.2+jitter(i+15)),z+1,i%4?'grass':'fern',.86);
  }
  for(let i=0;i<16;i++)growth(t,(i-7.5)*5.1,side<0?-14.2:46.4,i%4?'grass':'fern',.69+jitter(i)*.56);
  yield;
 }
 // Short galleries sit on the top promenade, leaving the pool and its
 // changing-room doors in the same positions as the archived composition.
 for(const side of [-1,1]){
  const x=68*side;
  box(x,2.4,16,4.8,4.8,52,concrete);
  box(x,10.66,16,5.5,.44,52.6,concrete);
  box(x+side*2.31,7.64,16,.18,5.68,52,dark);
  for(let i=0;i<7;i++){
   const z=-10+(i+.5)*52/7;
   deferGeometry(()=>{
    const arch=new THREE.Shape(),half=26/7;
    arch.moveTo(-half,0);arch.lineTo(-half,5.7);arch.lineTo(half,5.7);
    arch.lineTo(half,0);arch.lineTo(3.16,0);arch.lineTo(3.16,2.2);
    arch.absarc(0,2.2,3.16,0,Math.PI,false);arch.lineTo(-3.16,0);arch.closePath();
    const g=new THREE.ExtrudeGeometry(arch,{depth:.78,bevelEnabled:false,curveSegments:8});
    g.rotateY(Math.PI/2);g.translate(x-side*1.7-.39,4.8,z);return g;
   },concrete);
  }
  yield;
 }
 // One central tower with two cast slabs, handrails and a rear service ladder.
 footprint(13,7,0,48,pale);
 box(0,4.7,45,2.2,9.32,2.4,concrete);
 for(const [top,w,d] of [[5.36,10.4,5.4],[9.36,5.2,6.4]]){
  const front=46.2-d;
  box(0,top-.21,46.2-d/2,w,.42,d,pale);
  for(const side of [-1,1]){
   const x=(w/2-.08)*side;
   for(let i=0;i<=4;i++)beam([x,top,front+.6+i*(d-.7)/4],[x,top+1.05,front+.6+i*(d-.7)/4],.045,metal);
   for(const h of [.5,1.05]){
    beam([x,top+h,front+.6],[x,top+h,46.1],.043,metal);
    beam([x,top+h,46.1],[side*.55,top+h,46.1],.043,metal);
   }
   beam([side*.55,top,46.1],[side*.55,top+1.05,46.1],.045,metal);
  }
 }
 for(const x of [-.43,.43])beam([x,0,46.52],[x,10.41,46.52],.053,silver);
 for(let i=1;i<28;i++)beam([-.43,i*.34,46.52],[.43,i*.34,46.52],.025,metal);
 for(const y of [1,4,7,9.1])for(const x of [-.43,.43])beam([x,y,46.2],[x,y,46.52],.04,metal);
 enamel(2,0,13,57.85,11.6,2.26);
}

// Oxidation runs down from seams and fixings. A few thousand coloured
// vertices on a single static screen avoid a private 4K mask or any pass.
function stainedScreen(jitter){
 const m=96,n=36,screen=new THREE.PlaneGeometry(81.8,40.55,m,n),colors=[];
 screen.rotateY(Math.PI);screen.translate(0,22.62,81.377);
 for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
  const seam=i%6===0,s=i*47+j,u=j/n;
  const wet=(.12+jitter(i+7)*.25+(seam?.34:0))*Math.exp(-u*(2+6*jitter(i)));
  const soil=Math.pow(u,7)*(.3+.35*jitter(i+9));
  const light=.52+.06*jitter(s+4)-.52*wet-.45*soil-(seam?.048:0);
  colors.push(light+wet*.08,light*.98,light*.82);
 }
 screen.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return screen;
}

export function* pictureField(t,jitter){
 const {box,beam,cylinder,panel,footprint,dark,metal,silver,blue,ink,deferGeometry,material,enamel}=t;
 const sheet=material({vertexColors:true,roughness:.91});
 deferGeometry(()=>stainedScreen(jitter),sheet);
 // Long uncut banks either side of the 8 m centre aisle. Their ends stop
 // inside the campus loop, short of the ticket court, office and east lane.
 const patches=[];
 for(const side of [-1,1]){
  for(let n=0;n<115;n++){
   const k=side*(n+1)*237,edge=n<49;
   const x=side*(edge?6.8+jitter(k)*4.35:13+jitter(k)*60);
   const z=-48+jitter(k+1)*107;
   // Keep the booth foundations and both sightlines clean. Patches
   // spread up to seven metres from a root in the windiest banks.
   if((x<-51&&z<-28)||(Math.abs(x)<16&&z<-38))continue;
   const height=(.66+jitter(k+2)*.87)*(edge?.93:1.1);
   for(let j=0;j<19;j++){
    const u=x+(jitter(k+7+j)-.5)*(edge?3.2:7.5),v=z+(jitter(k+66+j)-.5)*9.5;
    if(Math.abs(u)<6.15)continue;
    const h=(.55+jitter(k+106+j)*.65)*height;
    patches.push([u,.012,v,.62+.97*h,h]);
   }
   if(n%8===0){
    growth(t,x,z,'shrub',1.61+jitter(k+4));
    yield;
   }
  }
 }
 t.deferBuild(()=>oatBanks(t,jitter,patches));
 for(const x of [-88,-72,-56,-40,-24,24,40,56,72,94]){
  // On the released survey one approach runs across the old eastern bays.
  // Keep the last bank beside the through road, clear of the ticket office.
  for(const base of [-36,-16,4,24,44,64]){
   const z=x===-72&&base===-36?-31:base;
   const road=nearestJourney(t.plan,x,z);
   if(road&&road.distance<road.width/2+1.3)continue;
   cylinder(x,.7,z,.05,.07,1.4,metal,8);
   box(x,1.35,z,.34,.42,.20,blue);panel(x,1.36,z-.11,.23,.28,dark);
   for(const y of [1.27,1.33,1.39,1.45])box(x,y,z-.122,.19,.013,.018,metal);
   box(x+.11,1.54,z,.08,.04,.08,silver);
   const hook=[x+.15,1.27,z],loop=[x+.4,.54+jitter(x+z)*.25,z-.12];
   beam(hook,loop,.019,dark,4);beam(loop,[x+.04,.9,z],.019,dark,4);
   footprint(.09,6,x+3,z,ink);
   // Rain pools at the foot of abandoned posts while the two tyre tracks
   // through each former parking bay stay relatively bare.
   for(let j=0;j<5;j++){
    const k=x+z*17+j;
    growth(t,x+(jitter(k)-.5)*2.15,z+(jitter(k+9)-.5)*5,j===4&&jitter(k)>.6?'fern':'grass',.88+jitter(k+21)*1.2);
   }
  }
  yield;
 }
 enamel(3,9,3.21,-88.25,3.45,.64);
}

export function* disconnectedSupply(t){
 const {box,cylinder,beam,solid,footprint,metal,concrete,dark,pale,blue,silver,red,enamel}=t;
 const detailed=t.world.headlandModels?.has(t.plan);
 enamel(0,0,5.32,-24.51,8.7,1.65);
 // Hasp follows the double doors of the Blender wing, or the single panel
 // of the procedural fallback. Fixed in door space, clear of the steps.
 const latch=detailed?-24.69:-24.36;
 box(0,1.78,latch,1,.12,.08,metal);
 box(.09,1.71,latch-.06,.085,.19,.05,silver);
 box(.09,1.62,latch-.09,.15,.17,.08,red);
 if(t.plan.headland==='meridian'){
  footprint(20,36,0,-54,concrete);
  for(const side of [-1,1]){
   box(side*9.71,.042,-54,.26,.015,36,dark);
   for(let z=-71.8;z<-36;z+=.6)t.deferGeometry(()=>{
    const slot=new THREE.PlaneGeometry(.28,.072);
    slot.rotateX(-Math.PI/2);slot.translate(side*9.71,.064,z);return slot;
   },metal);
   yield;
  }
 }
 // A gated transformer plinth on the former intake bed. Keep all equipment
 // and both open conductor ends inside one fixed perimeter solid.
 const x=60,z=-38;
 box(x,.19,z,9.4,.38,7.4,concrete);
 solid(x,1.19,z,9.4,2.38,7.4);
 box(x,2.05,z,3.94,3.35,2.4,blue);
 for(let i=-7;i<=7;i++)box(x+i*.25,1.93,z-1.31,.11,2.65,.35,metal);
 box(x,3.79,z,4.2,.22,2.7,metal);
 for(const side of [-1,1]){
  const px=x+side*4.48;
  cylinder(px,3.42,z,.13,.2,6.6,metal,8);
  box(px,6.18,z,.21,.25,3.58,dark);
  for(const dz of [-3.4,3.4]){
   box(px,1.36,z+dz,.12,2.1,.12,metal);
   box(x,2.28,z+dz,9,.07,.07,metal);
   box(x,.72,z+dz,9,.07,.07,metal);
  }
  for(const h of [.72,2.28])box(px,h,z,.07,.07,6.8,metal);
  for(let i=-3;i<=3;i++)box(px,1.44,z+i*.96,.045,2.04,.045,metal);
 }
 for(let i=-9;i<=9;i++)box(x+i*.47,1.41,z-3.4,.044,2.15,.044,metal);
 for(const k of [-1,0,1]){
  const a=x+k*1.21;
  cylinder(a,4.38,z,.086,.18,.98,metal,8);
  for(const h of [4.12,4.35,4.58])cylinder(a,h,z,.21,.21,.087,pale,8);
  for(const side of [-1,1]){
   const pole=x+side*4.48;
   cylinder(pole,6.56,z+k,.1,.12,.55,pale,8);
   const end=[a+side*.38,5.46+k*.1,z+k*.25],low=[pole*.44+end[0]*.56,5.53,z+k*.66];
   beam([pole,6.82,z+k],low,.026,dark,5);beam(low,end,.026,dark,5);
  }
 }
 enamel(1,x,1.58,z-3.55,2.68,.64);
}

import * as THREE from 'three';
import {finishBuild} from './cooperative.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function createHousing(kit,lot){return finishBuild(buildHousing(kit,lot));}

export function* buildHousing(kit,lot){
  const p=lot.housing,group=new THREE.Group(),batches=new Map();
  group.name=`${p.kind} ${lot.id}`;group.position.set(lot.x,lot.y,lot.z);group.rotation.y=lot.angle;group.userData.lot=lot;
  const palette={wall:lot.fogTown?kit.townWalls[lot.facadeTone%3]:[kit.limewash,kit.plaster,kit.houseStone][lot.facadeTone%3],wood:kit.wood,metal:kit.trim,paving:kit.paving||kit.townTrim,gravel:kit.yardGround,earth:kit.yardGround,brick:kit.brick,pool:kit.poolWater,soil:kit.townStain};
  function add(g,m){if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g);}
  function box(x,y,z,w,h,d,m){const g=new THREE.BoxGeometry(w,h,d),pos=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;if(!m.userData.preserveUv)for(let i=0;i<pos.count;i++)uv.setXY(i,(Math.abs(n.getX(i))>.5?pos.getZ(i):pos.getX(i))/3,(Math.abs(n.getY(i))>.5?pos.getZ(i):pos.getY(i))/3);g.translate(x,y,z);add(g,m);}
  for(const v of p.parts){
    yield;
    const m=palette[v.material];
    if(v.material==='paving'&&/path|walk/.test(v.role)){
      const count=Math.max(1,Math.ceil(v.d/.85)),length=v.d/count;
      for(let i=0;i<count;i++)box(v.x,v.y,v.z-v.d/2+length*(i+.5),v.w,v.h,length-.045,m);
    }else box(v.x,v.y,v.z,v.w,v.h,v.d,m);
    if(m===kit.yardGround){const g=batches.get(m).at(-1),c=new THREE.Color(v.material==='earth'?0x9f8d71:0xb4afa0);g.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:g.attributes.position.count},()=>c.toArray()).flat(),3));}
  }
  const groundColors={earth:0xa48c6b,mud:0x8b826d,gravel:0xc7c0b1,mulch:0x8d7e63};
  for(const patch of p.patches){
    yield;
    const positions=[],uv=[],colors=[],c=new THREE.Color(groundColors[patch.type]),points=[];
    for(let i=0;i<10;i++){const a=i*Math.PI/5,rough=.77+.23*Math.sin(i*17.1+patch.seed*83)**2,x=Math.cos(a)*patch.w*rough,z=Math.sin(a)*patch.d*rough;
      points.push([THREE.MathUtils.clamp(patch.x+x*Math.cos(patch.rotation)-z*Math.sin(patch.rotation),-p.halfWidth+.12,p.halfWidth-.12),THREE.MathUtils.clamp(patch.z+x*Math.sin(patch.rotation)+z*Math.cos(patch.rotation),lot.near-lot.offset+.12,p.back-.12)]);}
    const height=patch.type==='mud'?-.052:-.092;
    for(let i=0;i<10;i++)for(const [x,z]of [[patch.x,patch.z],points[(i+1)%10],points[i]]){positions.push(x,height,z);uv.push((x+patch.seed*3)/2,(z-patch.seed*7)/2);const shade=.9+.12*Math.sin(x*3.7+z*2.3+patch.seed);colors.push(c.r*shade,c.g*shade,c.b*shade);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(Array.from({length:positions.length/3},(_,i)=>i));g.setAttribute('patchOpacity',new THREE.Float32BufferAttribute(Array.from({length:positions.length/3},(_,i)=>i%3===0?1:0),1));g.computeVertexNormals();add(g,kit.yardPatch);
  }
  for(const detail of p.details){
    const g=detail.kind==='bag'?new THREE.IcosahedronGeometry(detail.scale,0):new THREE.BoxGeometry(detail.scale*1.6,.018,detail.scale);
    g.rotateY(detail.angle);g.translate(detail.x,detail.kind==='bag'?detail.scale-.1:-.065,detail.z);add(g,detail.kind==='bag'?kit.dark:kit.townTrim);
  }
  // Mismatched repairs, drainage and service hardware are attached to the facade.
  const front=-lot.depth/2-.18,edge=p.bodies[0].x-p.bodies[0].w/2+.12;
  box(edge,p.bodies[0].h/2,front,.08,p.bodies[0].h,.09,kit.metal);box(edge-.16,.15,front-.10,.38,.10,.10,kit.metal);
  if(lot.decay>.6)for(let i=0;i<2;i++)box(edge+.5+i*.6,.2+i*.12,front,.25,.4+i*.2,.012,kit.townStain);
  for(const r of p.roofs){
    const w=r.w+.4,d=r.d+.4;
    if(r.roof==='flat'){
      box(r.x,r.h+.12,r.z,w,.20,d,kit.roof);
      for(const x of [r.x-w/2,r.x+w/2])box(x,r.h+.35,r.z,.16,.5,d,kit.townTrim);
      for(const z of [r.z-d/2,r.z+d/2])box(r.x,r.h+.35,z,w,.5,.16,kit.townTrim);
    }else{
      const inset=r.roof==='hipped'?Math.min(w*.26,d*.42):0;
      const vertices=[[-w/2,0,-d/2],[w/2,0,-d/2],[w/2,0,d/2],[-w/2,0,d/2],[-w/2+inset,r.rise,r.roof==='shed'?d/2:0],[w/2-inset,r.rise,r.roof==='shed'?d/2:0]];
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices.flatMap(([x,y,z])=>[x+r.x,y+r.h,z+r.z]),3));g.setIndex([0,4,5,0,5,1,3,2,5,3,5,4,0,3,4,1,5,2]);g.setAttribute('uv',new THREE.Float32BufferAttribute(vertices.flatMap(([x,y,z])=>[x/3,(z+y)/3]),2));g.computeVertexNormals();add(g,kit.roof);
    }
  }
  // Windows on front, back and sides give the property a complete exterior.
  function window(x,y,z,w,side=0,detailed=true){
    const frame=kit.townTrim;
    if(side){box(x,y,z,.08,1.35,w,kit.dark);box(x+side*.055,y,z,.035,1.15,w-.16,kit.glass);if(detailed)for(const dz of [-w/2,w/2])box(x+side*.08,y,z+dz,.09,1.52,.08,frame);box(x+side*.1,y-.73,z,.3,.12,w+.2,frame);}
    else{box(x,y,z,w,1.35,.08,kit.dark);box(x,y,z+Math.sign(z)*.05,w-.16,1.15,.03,kit.glass);if(detailed)for(const dx of [-w/2,w/2])box(x+dx,y,z+Math.sign(z)*.07,.08,1.5,.1,frame);box(x,y-.72,z+Math.sign(z)*.09,w+.2,.12,.30,frame);if(detailed)box(x,y,z+Math.sign(z)*.08,.06,1.3,.08,frame);}
  }
  for(const body of p.bodies){
    const front=body.z-body.d/2-.06,back=body.z+body.d/2+.06;
    if(body.role==='garage'){box(body.x,1.05,front,2.45,1.95,.06,kit.trim);for(let y=.3;y<2;y+=.24)box(body.x,y,front-.06,2.4,.025,.04,kit.townStain);continue;}
    const bays=p.kind==='row_houses'?p.units*2:Math.max(2,Math.floor(body.w/2.8));
    for(let row=0;row<body.floors;row++)for(let i=0;i<bays;i++){
      if(i%8===0)yield;
      const x=body.x-body.w/2+body.w*(i+.5)/bays,y=body.base+1.55+row*body.floorHeight;
      if(body.base>0||row>0||p.entrances.every(e=>Math.abs(e-x)>.85)||body.z!==0)window(x,y,front,1.1,0,y<12);
      if(body.base>0||row>0||body.z!==0||p.entrances.every(e=>Math.abs(e-x)>.85))window(x,y,back,1.15,0,y<12);
    }
    for(const side of [-1,1])for(let row=0;row<body.floors;row++){const y=body.base+1.55+row*body.floorHeight;window(body.x+side*(body.w/2+.06),y,body.z,1.15,side,y<12);}
    if(body.z!==0&&body.base===0){box(body.x,1.1,back+.1,.9,2.15,.12,kit.trim);box(body.x,1.5,back+.18,.64,.8,.03,kit.dark);}
    // Apartment balconies are usable-looking ledges with rails, not painted squares.
    if(p.kind==='apartments'||p.kind==='courtyard_condos')for(let row=1;row<body.floors;row++){
      yield;
      const y=body.base+row*body.floorHeight;box(body.x,y,back+.55,body.w-.6,.15,1.15,kit.brick);box(body.x,y+.9,back+1.08,body.w-.7,.06,.06,kit.trim);
      // Upper rails read as thin silhouettes: cap the repeated uprights.
      const railBays=Math.min(10,Math.ceil((body.w-1)/1.05));
      for(let i=0;i<=railBays;i++)box(body.x-body.w/2+.5+(body.w-1)*i/railBays,y+.45,back+1.08,.04,.9,.04,kit.trim);
    }
  }
  if(p.kind==='row_houses')for(let i=1;i<p.units;i++)box(-lot.width/2+lot.width*i/p.units,p.height/2,-lot.depth/2-.17,.12,p.height,.16,kit.townTrim);
  for(const x of p.entrances){
    const rear=lot.depth/2+.14;box(x,1.1,rear,.88,2.1,.1,kit.trim);box(x,1.5,rear+.07,.58,.75,.025,kit.dark);box(x+.28,.96,rear+.12,.035,.2,.035,kit.metal);
    const z=-lot.depth/2-.13;box(x,1.1,z,.86,2.1,.10,kit.trim);box(x,1.5,z-.07,.55,.7,.025,kit.dark);box(x+.27,.95,z-.12,.035,.2,.035,kit.metal);box(x,2.24,z-.32,1.18,.09,.75,kit.roof);
    if(p.kind==='row_houses')box(x,2.65,-lot.depth/2-.14,lot.width/p.units-.08,.11,.15,kit.townTrim);
  }
  group.userData.ownedGeometries=[];
  for(const [m,gs]of batches){yield;const g=mergeGeometries(gs,false);gs.forEach(v=>v.dispose());const mesh=new THREE.Mesh(g,m);mesh.castShadow=!m.transparent;mesh.receiveShadow=true;group.add(mesh);group.userData.ownedGeometries.push(g);}
  group.userData.colliderBoxes=lot.colliders;return group;
}

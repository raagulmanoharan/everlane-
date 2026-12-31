import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshStandardNodeMaterial} from './render/materials.js';
import {STREETS} from './crosstown.js';
import {crosstownStreet,nearHill,alderApron} from './crosstown-street.js';
import {dressFront,coloniseTree,bankGutter,weatherStreetMaterial} from './crosstown-overgrowth.js';
import {labelHeight,drawHistoricNames,dressEntrance,civicName,hasMasonryFront,civicFront,neighbourhood} from './crosstown-history.js';
import pole from './line-pole.json' with {type:'json'};

const path='/assets/crosstown/';
const signs=[...STREETS,'Crosstown Hill'];
const swatches=[0xffede0,0xeeb490,0xbdb194,0xc0c4cd,0xffdab2,0xa69b93];
const zinc=0x89867b,stone=0xa1917a,oxide=0x663e2e,iron=0x383a37,black=0x252829;
function canvasMap(w,h,paint){
  const image=document.createElement('canvas');
  image.width=w;image.height=h;
  paint(image.getContext('2d'));
  return new THREE.CanvasTexture(image);
}
const surface=(map,properties={})=>new MeshStandardNodeMaterial({
  map,vertexColors:true,roughness:.79,...properties
});
// The succession atlas also supplies the seed heads at the baths. Keep it
// resident. Storefronts, terrace windows and fixtures belong to one street.
export async function prepareHill(world,defer=false){
  if(!defer)return loadHill(world);
  if(!world.county?.manifest.crosstown||typeof document==='undefined')return;
  world.streetPlants=await world.textureLoader.loadAsync(path+'succession.webp');
  world.streetPlants.colorSpace=THREE.SRGBColorSpace;
  world.streetPlants.anisotropy=4;
  let pending=null,retryAfter=0;
  world.ensureHill=({x,z})=>{
    if(!nearHill(x,z,2300)||world.hill||world.disposed||performance.now()<retryAfter)return;
    return pending??=loadHill(world).then(()=>{
      if(world.disposed){world.hill.dispose();return;}
      world.ensureHill=null;
      // An instant map relocation may have published fallback buildings.
      world.refreshHill=true;
    }).catch(error=>{
      console.warn('Crosstown detail unavailable',error);
      pending=null;retryAfter=performance.now()+15000;
    });
  };
}
export async function loadHill(world){
  if(!world.county?.manifest.crosstown||typeof document==='undefined')return;
  const [model,brick,shops,succession]=await Promise.all([
    new GLTFLoader().loadAsync(path+'fixtures.glb'),
    ...['sash','shops'].map(id=>world.textureLoader.loadAsync(path+id+'.webp')),
    world.streetPlants??world.textureLoader.loadAsync(path+'succession.webp')
  ]);
  const labels=canvasMap(512,labelHeight,ctx=>{
    signs.forEach((name,i)=>{
      ctx.fillStyle='#15443f';ctx.fillRect(0,i*128,512,128);
      ctx.strokeStyle='#b6b6a4';ctx.lineWidth=5;ctx.strokeRect(7,i*128+7,498,114);
      ctx.textAlign='center';ctx.font='bold 65px sans-serif';ctx.fillStyle='#ffeed1';
      ctx.fillText(name,256,i*128+86,465);
    });
    drawHistoricNames(ctx);
  });
  const links=canvasMap(128,128,ctx=>{
    ctx.lineWidth=3;ctx.strokeStyle='#85877d';
    for(let i=-4;i<=4;i++)for(const s of [-1,1]){
      ctx.beginPath();ctx.moveTo(32*i,0);ctx.lineTo(32*i+128*s,128);ctx.stroke();
    }
  });
  for(const t of [brick,shops,labels,links]){
    t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;
  }
  succession.colorSpace=THREE.SRGBColorSpace;
  succession.anisotropy=4;
  const parts={};
  model.scene.traverse(o=>{if(o.isMesh){parts[o.name]=o.geometry;o.material.dispose();}});
  const materials={
    brick:surface(brick),shop:surface(shops,{roughness:.84}),
    growth:surface(succession,{side:THREE.DoubleSide,alphaTest:.34,roughness:.94,forceSinglePass:true}),
    steel:surface(null,{roughness:.56,metalness:.21}),
    glass:surface(null,{roughness:.18,metalness:.48}),
    sign:surface(labels,{roughness:.5}),fence:surface(links,{side:THREE.DoubleSide,alphaTest:.35}),
    concrete:world.concreteMaterial
  };
  weatherStreetMaterial(materials,world.surfaceUniforms);
  world.hill={parts,materials,plan:crosstownStreet(world.county),dispose(){
    for(const g of Object.values(parts))g.dispose();
    for(const t of [brick,shops,labels,links])t.dispose();
    if(!world.streetPlants)succession.dispose();
    for(const [id,m] of Object.entries(materials))if(id!=='concrete')m.dispose();
  }};
}

// One indexed draw per material and owner tile. Bake directly in tile space,
// so even dozens of lintels and grilles never become individual scene nodes.
class Batch {
  p=[];c=[];uv=[];indices=[];plants=[];
  constructor(kit,ox,oz){this.kit=kit;this.ox=ox;this.oz=oz;}
  frame(p){
    this.x=p.x-this.ox;this.y=p.y;this.z=p.z-this.oz;
    this.s=Math.sin(p.angle);this.r=Math.cos(p.angle);
    return this;
  }
  plant(x,y,z,size,kind){
    this.plants.push({
      x:this.ox+this.x+x*this.r+z*this.s,
      y:this.y+y,z:this.oz+this.z-x*this.s+z*this.r,size,kind
    });
  }
  point(x,y,z){
    this.p.push(this.x+x*this.r+z*this.s,y+this.y,this.z-x*this.s+z*this.r);
  }
  quad(a,b,c,d,tone,u=0,v=0,w=1,h=1,base=1){
    const k=this.p.length/3,col=new THREE.Color(tone);
    this.point(...a);this.point(...b);this.point(...c);this.point(...d);
    this.uv.push(u,v,u+w,v,u+w,v+h,u,v+h);
    for(const f of [base,base,1,1])this.c.push(col.r*f,col.g*f,col.b*f);
    this.indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  face(x,y,z,w,h,tone,...uv){
    this.quad([x+w/2,y,z],[x-w/2,y,z],[x-w/2,y+h,z],[x+w/2,y+h,z],tone,...uv);
  }
  box(x,y,z,w,h,d,tone,flush=false){
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,k=y+h/2,t=y-h/2;
    this.face(x,t,l,w,h,tone);
    if(!flush)this.face(x,t,r,-w,h,tone);
    this.quad([a,t,l],[a,t,r],[a,k,r],[a,k,l],tone);
    this.quad([b,t,r],[b,t,l],[b,k,l],[b,k,r],tone);
    this.quad([a,k,l],[a,k,r],[b,k,r],[b,k,l],tone);
    this.quad([a,t,r],[a,t,l],[b,t,l],[b,t,r],tone);
  }
  asset(name,x=0,y=0,z=0,width=1){
    const g=this.kit.parts[name],k=this.p.length/3;
    const {position:p,color:c}=g.attributes;
    for(let i=0;i<p.count;i++){
      this.point(x+p.getX(i)*width,y+p.getY(i),z+p.getZ(i));
      this.c.push(c.getX(i),c.getY(i),c.getZ(i));
    }
    for(const idx of g.index.array)this.indices.push(k+idx);
  }
  finish(group,id){
    if(!this.indices.length)return;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
    if(this.uv.length&&this.uv.length===this.p.length/3*2)g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.indices);g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,this.kit.materials[id]);
    mesh.name='Crosstown '+id;mesh.castShadow=id!=='concrete';mesh.receiveShadow=true;
    group.userData.ownedGeometries.push(g);group.add(mesh);
  }
}
function* facade(batch,lot,world){
  const name=civicName(lot),shuttered=!hasMasonryFront(name);
  const {width:w,depth:d,height:h,index:n,floors}=lot;
  const shop=batch('shop'),brick=batch('brick'),trim=batch('steel');
  const front=-d/2,store=4.05,rows=floors-1,cols=Math.round(w/3.1),bays=5;
  const apron=alderApron(lot);
  const tone=swatches[n%6],lintel=n%2?stone:zinc;
  const facia=n%3===0?iron:oxide;
  // Full-height returns use the same coursing but have a dark damp plinth.
  for(const side of [-1,1]){
    const x=side*w/2,a=side*d/2;
    // Align the five end bays with the pilasters. The deeper ground
    // storey and the upper windows follow the same datum as the shop.
    const phase=((n+side+4)%4)/4;
    const entrance=apron?.side===side;
    if(entrance){
      for(const j of [0,4]){
        const left=a*(1-j*.4),right=a*(1-(j+1)*.4);
        brick.quad([x,0,left],[x,0,right],[x,store,right],[x,store,left],tone,phase+j*.25,0,.25,.25,.40);
      }
      dressEntrance(batch,world,lot,name,apron);
    }else brick.quad([x,0,a],[x,0,-a],[x,store,-a],[x,store,a],tone,phase,0,1.25,.25,.40);
    brick.quad([x,store,a],[x,store,-a],[x,h,-a],[x,h,a],tone,phase,.25,1.25,rows/4,.92);
    if(!entrance)trim.box(x,.12,0,.15,.93,d,iron);
    trim.box(x,h-.1,0,.19,.24,d+.37,lintel);
    trim.box(x,store,0,.13,.24,d+.13,facia);
    trim.box(x*.99,h/2,front-.09,.13,h,.185,iron);
    for(let j=1;!entrance&&j<5;j++)trim.box(x,2.1,side*(j/5-.5)*d,.33,4.21,.23,oxide);
    trim.box(x*.66,h+.72,1+side*2,.76,1.44,.92,oxide);
    trim.box(x*.66,h+1.47,1+side*2,1,.14,1.05,stone);
  }
  brick.face(0,0,d/2,-w,h,tone,.25,0,cols/4,floors/4,.44);
  brick.face(0,store,front,w,h-store,tone,0,0,cols/4,rows/4,.73);
  trim.box(0,h-.08,0,w+.19,.2,d+.2,iron);
  trim.box(0,h-.36,front-.09,w+.18,.13,.39,lintel);
  trim.box(0,h,front-.13,w+.4,.2,.51,facia);
  trim.box(0,store,front-.078,w+.26,.23,.55,lintel);
  trim.box(0,store*.5+.03,front+.25,w,store,.09,black);
  trim.box(0,-.31,0,w+.02,.75,d+.01,iron);
  for(let i=0;i<bays;i++){
    const span=w/bays,x=-w/2+(i+.5)*span;
    const panel=(n+i*(n%2?5:1))%6;
    const index=lot.crosstown!=='shops'||name?4:panel;
    const u=.5*(index%2)+.005,v=1-(1+Math.floor(index/2))/3+.006;
    if(shuttered)shop.face(x,.055,front+.15,span-.24,3.15,0xfff7e6,u,v,.49,.251,.57);
    if(!name)shop.face(x,3.21,front-.18,span-.12,.72,0xffffff,u,v+.256,.49,.061);
    else trim.box(x,3.57,front-.10,span,.72,.16,facia);
    trim.box(x,3.18,front-.056,span,.07,.31,iron);
    trim.box(x,.085,front-.21,span,.175,.75,lintel);
    trim.box(x,.018,front-.71,span,.091,.49,zinc);
    for(const sign of [-1,1])trim.box(x+sign*(span/2-.089),2,front,.18,4,.55,facia);
    if(!name&&lot.crosstown==='shops'&&(i+n)%3===0)trim.asset(n%2?'Burgundy':'Awning',x,3.15,front,span/6);
    if(shuttered&&(index===4||index===1))for(let j=0;j<8;j++){
      trim.box(x+(index===4?.87:1.97),.45+j*.32,front+.13,index===4?4.05:1.66,.023,.04,iron);
    }
    yield;
  }
  // Sashes live in the masonry. Keep only the exposed five faces of
  // each projecting sill and stop its return at the brick plane.
  for(let i=0;i<cols;i++){
    const x=w*((i+.5)/cols-.5);
    for(let j=0;j<rows;j++){
      const y=store+(j+.11)*2.95;
      trim.box(x,y,front-.092,1.81,.155,.184,lintel,true);
      if((i*13+n+j*7)%9===0)trim.asset('Cooler',x,y+.24,front);
    }
    yield;
  }
  civicFront(batch,name,w,front);
  yield* dressFront(batch('growth'),trim,lot);
  if(lot.crosstown==='pump')trim.asset('Awning',0,3.88,front,2.6);
}
function cable(b,p){
  const q=p.end;
  b.frame({...p,angle:0});
  const x=q.x-p.x,z=q.z-p.z,r=.021/Math.hypot(x,z);
  for(const offset of [-.97,0,.97]){
    for(let i=0;i<=10;i++){
      const t=i/10,v=t*z+offset,u=t*x,y=8.57+(q.y-p.y)*t-4.46*t*(1-t),k=b.p.length/3;
      b.p.push(b.x+u+z*r,b.y+y,b.z+v-x*r,b.x+u,b.y+y+.026,b.z+v,b.x+u-z*r,b.y+y,b.z+v+x*r,b.x+u,b.y+y-.026,b.z+v);
      for(let j=0;j<4;j++){
        b.c.push(.012,.011,.013);
        if(i){const a=k+j,c=k+(j+1)%4;b.indices.push(a-4,c-4,a,a,c-4,c);}
      }
    }
  }
}
function* yard(world,p,b){
  const sample=(u,v)=>{
    const x=p.x+u*Math.cos(p.angle)+v*Math.sin(p.angle),z=p.z-u*Math.sin(p.angle)+v*Math.cos(p.angle);
    return [u,world.groundHeightAt(x,z)-p.y+.054,v];
  };
  // The pump island and its waiting bay sit on the last surviving slabs.
  // Sample the verge at the slab corners as it rises behind the canopy.
  const slabs=p.form==='pumps'?[[-13,13,-7.75,4.5]]:[[-6.7,6.7,7.66,15],[-24,24,15,65]];
  for(const [left,right,start,end] of slabs){
    for(let v=start;v<end;v+=2){
      for(let u=left;u<right;u+=2){
        const a=Math.min(u+2,right),d=Math.min(v+2,end);
        b.quad(sample(u,v),sample(u,d),sample(a,d),sample(a,v),0xffffff,v/3,u/3,(d-v)/3,(a-u)/3);
      }
      yield;
    }
  }
}
export function* buildHill(world,group,ox,oz,lots){
  const kit=world.hill;
  if(!kit||!nearHill(ox,oz))return;
  const batches={};
  let pose;
  const batch=id=>(batches[id]??=new Batch(kit,ox,oz)).frame(pose);
  for(const lot of lots){pose=lot;yield* facade(batch,lot,world);}
  for(const p of kit.plan.at(ox,oz)){
    pose=p.kind==='neighbourhood'?{...p,y:world.groundHeightAt(p.x,p.z)+.025}:p;
    const b=batch('steel');
    switch(p.kind){
      case 'neighbourhood':
        if(p.form==='pumps')yield* yard(world,pose,batch('concrete'));
        neighbourhood(batch,world,pose);break;
      case 'gutter':
        bankGutter(batch('growth'),p,world.groundHeightAt(p.x,p.z));break;
      case 'tree':{
        const floor=world.groundHeightAt(p.x,p.z)+.085-p.y;
        if(p.seed%4!==2){
          b.box(0,floor-.062,0,1.14,.167,1.22,0x393329);
          for(let k=-4;k<=4;k++)if((k+p.seed)%7)b.box(k*.12,floor+.029,0,.052,.014,1.21,black);
        }
        coloniseTree(batch('growth'),p,floor);
        break;
      }
      case 'drain':
        b.box(0,-.024,0,.98,.039,.47,black);
        for(let k=-4;k<=4;k++)b.box(k*.108,.005,0,.031,.024,.44,zinc);
        break;
      case 'blade':{
        b.box(0,1.62,0,.072,3.79,.072,zinc);
        for(const [j,label] of [p.street,'Crosstown Hill'].entries()){
          const sign=batch('sign').frame({...p,angle:p.angle+Math.PI/2*(1-j)});
          const y=3.09-j*.43,v=1-(signs.indexOf(label)+1)*128/labelHeight;
          for(const side of [-1,1])sign.face(0,y,side*.021,side*-2.35,.4,0xffffff,0,v,1,128/labelHeight);
        }
        break;
      }
      case 'yard':yield* yard(world,p,batch('concrete'));break;
      case 'wall':{
        // Join at identical world-space posts across tile boundaries. The
        // galvanized rail follows the true bend and grade, including its cap.
        b.frame({x:p.x,z:p.z,angle:0,y:p.y});
        const at=(q,h,d)=>[q.x-p.x+Math.sin(q.angle)*d,q.y-p.y+h,q.z-p.z+Math.cos(q.angle)*d];
        const span=(y,h,d,tone)=>{
          const a=p.start,t=p.end;
          b.quad(at(t,y,-d),at(a,y,-d),at(a,y+h,-d),at(t,y+h,-d),tone,0,0,1,1,.57);
          b.quad(at(a,y,d),at(t,y,d),at(t,y+h,d),at(a,y+h,d),tone);
          b.quad(at(a,y+h,-d),at(a,y+h,d),at(t,y+h,d),at(t,y+h,-d),tone);
        };
        span(-.72,1.21,.20,0x796c5e);span(.49,.085,.235,stone);
        for(const q of [p.start,p]){
          b.box(...at(q,.97,0),.092,.96,.11,iron);
          b.box(...at(q,.62,0),.18,.12,.18,oxide);
          b.box(...at(q,1.28,-.064),.068,.098,.028,0xdbaa52);
        }
        span(.71,.102,.077,oxide);span(.86,.07,.069,zinc);span(1.34,.105,.081,zinc);
        break;
      }
      case 'pole':{
        const start=b.p.length/3;
        for(let i=0;i<pole.position.length;i+=3){
          b.point(-pole.position[i+2],pole.position[i+1],pole.position[i]);
          b.c.push(pole.color[i]/255,pole.color[i+1]/255,pole.color[i+2]/255);
        }
        for(const n of pole.index)b.indices.push(n+start);
        break;
      }
      case 'wire':cable(b,p);break;
      case 'pallets':for(let i=0;i<6;i++)b.asset('Pallet',Math.sin(i)*.07,i*.186);break;
      case 'Fence':batch('fence').face(0,.18,0,3,1.68,0xffffff,0,0,7,4);b.asset('Fence');break;
      case 'foot':break;
      default:b.asset(p.kind);
    }
    yield;
  }
  if(batches.growth?.plants.length){
    yield* world.undergrowth.buildStreet(world,group,batches.growth.plants);
  }
  for(const [id,b] of Object.entries(batches)){b.finish(group,id);yield;}
}

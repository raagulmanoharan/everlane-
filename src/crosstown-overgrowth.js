import Alea from 'alea';
import {float,vec2,vec3,mix,sin,smoothstep,positionWorld,positionGeometry,uv,fract,floor,abs,fwidth,max,positionViewDirection,normalViewGeometry,dot} from 'three/tsl';
import {atmosphereUniforms} from './atmosphere.js';
import {live,noise2,noiseHash,surfaceLayer} from './render/surface-nodes.js';
import {countyCrossSectionRise,countyProfileWeight} from './county-road-profile.js';

// Reserve decals for ivy on walls and fallen leaves along the gutter.
const IVY=2,LEAVES=3;
// Smoke-stained ivy on the shutters, with isolated amber tips.
const plantTints=[0xc6af83,0xcf9c66,0x98905f,0xddd1ac,0xabaf87];
const litterTints=[0xc2ac82,0xa09477,0xc7b99c,0x948367,0xc4ab91];
const pick=(r,palette)=>palette[Math.floor(r()*palette.length)];
function patch(b,kind,points,r,tone,occlusion=1){
  const flip=r()>.5,u=(kind%2)*.5+.009,v=kind<2?.514:.009;
  b.quad(...points,tone,flip?u+.482:u,v,flip?-.482:.482,.48,occlusion);
}

// Only flat surfaces use decals. All free-standing plants are submitted
// to the same Three.js instancing and distance system as the wider county.
function vine(b,r,x,y,z,w,h,angle,lean=0){
  const dx=Math.cos(angle)*w*.5,dz=Math.sin(angle)*w*.5;
  const skew=(r()-.5)*w*.23,top=y+h;
  patch(b,IVY,[[x+dx,y,z+dz],[x-dx,y,z-dz],
    [x-dx+skew,top,z-dz+lean],[x+dx+skew,top,z+dz+lean]],r,pick(r,plantTints),.32);
}
function mat(b,r,x,z,length,width,at){
  const u=length*.5,v=width*.5;
  const corner=(i,j)=>{
    const a=x+i*u+(r()-.5)*.28*u,d=z+j*v;
    return [a,at(a,d),d];
  };
  patch(b,LEAVES,[corner(-1,-1),corner(-1,1),corner(1,1),corner(1,-1)],r,pick(r,litterTints));
}
export function coloniseTree(b,p,floor){
  const r=Alea('hill-root',p.seed),size=.78+r()*.56;
  mat(b,r,0,0,1.94,1.34,()=>floor+.046);
  mat(b,r,.65,.19,2.7,1.36,(x)=>floor+.018+x*p.slope);
  mat(b,r,-.84,.06,1.96,1.28,(x)=>floor+.016+x*p.slope);
  // Some pits are scoured bare on the kerb side, others have a dense
  // crescent of seedlings. Keep the same envelope for pedestrian clearance.
  const colony=Alea('tree-pit',p.seed),count=2+Math.floor(colony()*9),arc=1.8+colony()*4.48;
  for(let i=0;i<count;i++){
    const a=p.rotation+colony()*arc,d=.18+colony()*.73;
    b.plant(Math.cos(a)*d,floor,Math.sin(a)*d*.53,(.33+colony()*1.04)*size,colony()<.33?'shrub':'grass');
  }
  // Leave a portion of the dark bark visible. A broken collar of climbing
  // vines is carried by the tree's tile, even where grilles have disappeared.
  if(p.seed%5!==1){
    const h=.95+r()*2.65;
    for(let i=0;i<4;i++){
      const a=i*1.44+p.seed;
      vine(b,r,Math.sin(a)*.195,floor-.06,-Math.cos(a)*.195,
        .46+r()*.46,h*(.48+.59*r()),a,.04);
    }
  }
}

export function bankGutter(b,p,terrainY){
  const {saturation,grade,sign,road,station,setback}=p;
  const r=Alea('drift',p.seed);
  const weight=countyProfileWeight(road,station);
  // Same crown and longitudinal slope as the pavement at each vertex.
  // Keep the paper-thin deposits outside the wheel paths.
  const pavement=(x,z)=>grade*sign*x-.085+.055+
    countyCrossSectionRise(road.width,road.surface,(setback+z)/(road.width*.5),weight);
  const reach=.19+.40*saturation;
  const edge=7.62-setback;
  for(let i=0;i<3;i++){
    const width=reach*(.42+r()*.58),outward=edge-r()*.11;
    mat(b,r,(r()-.5)*2.3,outward-width*.5,.78+1.95*r(),width,
      (x,z)=>pavement(x,z)+.011+i*.004);
  }
  if(p.mouth)return;
  const floor=terrainY+.085-p.y;
  const surface=(x,z)=>floor+grade*sign*x+.018+.002*z;
  // A shallow bank of decomposing leaves, irregularly breached by the
  // curb. Young shoots emerge in narrow cracks between the older stands.
  for(let k=0;k<3;k++){
    const x=(k-1)*1.14+r()*.44;
    mat(b,r,x,.23+r()*.22,1.33+r()*.98,.51+r()*.53,(u,v)=>surface(u,v)+k*.003);
  }
  // Let scoured sections stay clear and keep the tallest growth in
  // damp pockets. Cluster the rest around a single pavement fracture.
  if(saturation<.33||p.seed%7===0)return;
  const count=2+Math.floor(saturation*6),centre=(r()-.5)*1.55;
  for(let k=0;k<count;k++){
    const x=centre+(r()-.5)*2.15,z=.28+r()*1.29;
    const h=(.36+.94*saturation)*(.46+.86*r());
    b.plant(x,floor+grade*sign*x,z,h,k%3===1?'shrub':'grass');
  }
}

export function* dressFront(b,trim,lot){
  const r=Alea('shutter',lot.id,lot.index),front=-lot.depth*.5;
  const boards=[0x57483a,0x66513d,0x443b2f,0x77654c,0x635341];
  const bay=lot.width/5,exposure=.25+.75*r();
  for(let i=0;i<5;i++){
    const x=-lot.width/2+(i+.5)*bay;
    // Split planks cover part of a failed shutter. Age varies by premises.
    if(r()<.39){
      const end=x+bay*.32,start=x-bay*.34;
      for(let j=0;j<4;j++){
        const a=.46+j*.54+r()*.23,c=a+(r()-.5)*.9,h=.17+.17*r(),z=front+.082-j*.006;
        trim.quad([end,c,z],[start,a,z],[start,a+h,z],[end-.09,c+h*.93,z],pick(r,boards),0,0,1,1,.54);
      }
    }
    const side=r()<.5?1:-1,corner=x+side*bay*.37;
    if(r()<exposure+.15){
      const reach=1.8+r()*3.9;
      vine(b,r,corner,-.15,front-.42,1.89+2.3*r(),reach,0,-.08);
      vine(b,r,corner-side*.86,-.09,front-.47,1.32,reach*.66,0,-.22);
      // Tendrils spilling down from the masonry and cornice.
      if(reach>3.8){
        vine(b,r,corner,4.06,front-.49,2.6+r(),-1.4-r()*1.5,0,-.28);
        vine(b,r,corner,3.95,front-.28,1.87,1.56+r()*2.8,0,.1);
      }
    }
    for(let j=0;j<9;j++){
      const pos=x+(r()-.5)*bay,h=(.38+1.79*r())*exposure;
      b.plant(pos,-.09,front-.68-r()*1.45,h+.35,j%3===0?'grass':'shrub');
    }
    yield;
  }
}

export function weatherStreetMaterial(materials,surface){
  const wet=live(surface.surfaceWetness),clock=live(atmosphereUniforms.clock);
  // A slight flutter at the free ends of the vertical ivy. Leaf litter stays put.
  const a=positionGeometry;
  const flex=smoothstep(.02,.49,uv().y).mul(float(1).sub(smoothstep(.49,.51,uv().x)));
  const phase=a.x.mul(.82).add(a.z.mul(.42)).add(clock.mul(1.75));
  materials.growth.positionNode=a.add(vec3(.026,0,.013).mul(flex).mul(sin(phase)));
  surfaceLayer(materials.growth,'wet-leaf',30,s=>({
    color:s.color.mul(float(1.34).sub(wet.mul(.22))),
    roughness:float(.95).sub(wet.mul(.21))
  }));
  // The existing sash scan has four by four windows. Match the glazing
  // to their reveals, leaving lintels, putty and the meeting rails matte.
  // Each bay derives its exposure from the building and bay number. No
  // new window meshes or reflection captures, including on the phone.
  const bay=uv().mul(4),local=fract(bay),span=abs(local.sub(.5));
  const footprint=max(fwidth(bay),vec2(.008));
  const pane=vec2(1).sub(smoothstep(vec2(.225,.355).sub(footprint.mul(.5)),
    vec2(.225,.355).add(footprint.mul(.5)),span));
  // Keep the fine vertical muntins visible at street distance. Resolve
  // to the mean transmission beyond the point they cover a pixel.
  const bars=smoothstep(.006,.016,abs(span.x.sub(.074)));
  const meeting=smoothstep(.012,.035,span.y).mul(mix(bars,.9,smoothstep(.014,.076,footprint.x)));
  const clear=pane.x.mul(pane.y).mul(meeting).mul(float(1).sub(smoothstep(.24,.72,max(footprint.x,footprint.y))));
  const block=floor(positionWorld.xz.sub(positionGeometry.xz).div(64).add(.5));
  const variation=noiseHash(floor(bay).add(block));
  const oblique=float(1).sub(abs(dot(normalViewGeometry,positionViewDirection))).clamp();
  const sky=live(atmosphereUniforms.daylight).mul(smoothstep(.06,.94,local.y).mul(.72).add(.28));
  const reflection=vec3(.083,.112,.14).mul(sky).mul(variation.mul(.92).add(.18)).mul(oblique.mul(1.25).add(.72));
  surfaceLayer(materials.brick,'sash',40,s=>({
    color:s.color.mul(1.13).add(reflection.mul(clear)),
    roughness:mix(s.roughness,variation.mul(.27).add(.24),clear)
  }));
  // Dirty rain trails follow gravity across the join between upper masonry
  // and the inset shutters. World space keeps neighbouring modules distinct.
  const p=positionWorld;
  const horizontal=p.x.add(p.z);
  const damp=noise2(vec2(horizontal.mul(.42),p.y.mul(.29)));
  const streak=noise2(vec2(horizontal.mul(3.2),p.y.mul(.17)));
  const stain=smoothstep(.34,.81,damp.mul(.62).add(streak.mul(.38)));
  for(const m of [materials.brick,materials.shop,materials.steel]){
    surfaceLayer(m,'runoff',32,s=>({
      color:s.color.mul(mix(vec3(.97,.93,.86),vec3(.36,.405,.29),stain))
        .mul(float(1).sub(wet.mul(.12))),
      roughness:mix(s.roughness,.89,stain)
    }));
  }
}

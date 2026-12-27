import {AdditiveBlending,BufferGeometry,Color,DoubleSide,Float32BufferAttribute,FogExp2,Group,Mesh,MeshBasicMaterial} from 'three';
import {lane,mouth,tunnels,ease} from './minute.js';

// One fixed coastal set, expressed in metres. Only the set transform moves.
// No camera rail in the county, physics body, world seed or map of its own.
function facets(){
  const p=[],rgb=[],paints=new Map();
  const paint=value=>{
    if(value.isColor)return value;
    let c=paints.get(value);
    if(!c){c=new Color(value);paints.set(value,c);}
    return c;
  };
  function vertex(point,c){
    p.push(...point);const v=paint(c);rgb.push(v.r,v.g,v.b);
  }
  function quad(a,b,c,d,lo,hi=lo,nearRight=lo,farRight=hi){
    vertex(a,lo);vertex(b,nearRight);vertex(c,farRight);
    vertex(c,farRight);vertex(d,hi);vertex(a,lo);
  }
  function block(x,y,z,w,h,d,c){
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,k=y+h;
    quad([a,y,r],[b,y,r],[b,k,r],[a,k,r],c);
    const side=paint(c).clone().multiplyScalar(.64);
    quad([a,y,l],[a,y,r],[a,k,r],[a,k,l],side);
    quad([b,y,l],[b,y,r],[b,k,r],[b,k,l],side);
    quad([a,k,l],[b,k,l],[b,k,r],[a,k,r],paint(c).clone().multiplyScalar(1.25));
  }
  function mesh(options={}){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(p,3));
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    return new Mesh(g,new MeshBasicMaterial({vertexColors:true,side:DoubleSide,...options}));
  }
  return {quad,block,mesh};
}
const jitter=n=>Math.sin(n*47.261+1.7)*.37+Math.cos(n*13.28)*.5;
function pine(quad,x,y,z,h,seed){
  const lean=jitter(seed)*h*.10;
  for(let j=0;j<4;j++){
    const l=j*.18,r=h*(.174-.029*j)*(1+.2*jitter(seed+j)),u=x+lean*l;
    quad([u-r,y+l*h,z-.4*r],[u+r,y+(l+.04)*h,z+.4*r],
      [u+lean*.4+.02,y+(l+.46)*h,z],[u+lean*.4-.02,y+(l+.46)*h,z],0x192321,0x26322d);
  }
}
function coast(){
  const {block,quad,mesh}=facets();
  // Let the wet surface pick up daylight on both sides of a portal.
  // Share sample positions between adjacent rings including the curved exit.
  const shade=k=>tunnels.reduce((s,[a,b])=>Math.max(s,
    ease(a-5,a+11,k)*(1-ease(b-12,b+6,k))),0);
  for(let m=-60;m<1370;m+=4){
    const x=lane(m),y=lane(m+4),z=-m;
    const strip=(i,j,h,color,end=color)=>quad([x+i,h,z],[x+j,h,z],[y+j,h,z-4],[y+i,h,z-4],color,end);
    const bore=tunnels.find(([a,b])=>m>=a&&m<b);
    const near=shade(m),far=shade(m+4);
    const paint=(sun,covered,v)=>!v?sun:v===1?covered:new Color(sun).lerp(new Color(covered),v);
    const wet=(i,j,h,sun,covered)=>strip(i,j,h,paint(sun,covered,near),paint(sun,covered,far));
    const road=paint(0x363e43,0x0d0f10,near),ahead=paint(0x363e43,0x0d0f10,far);
    strip(-2.36,6.15,0,road,ahead);
    wet(-2.05,-1.94,.016,0x898c88,0x494947);
    wet(5.48,5.6,.016,0x898c88,0x494947);
    wet(-1.4,-.93,.007,0x30383d,0x0b0d0e);
    wet(.64,1.13,.007,0x30383d,0x0b0d0e);
    if(!(m%12))wet(1.68,1.81,.018,0xc7c1ac,0x584e3e);
    // Continuous shoulders beneath the lining, including the last ring.
    const apron=(i,j,sun)=>quad([x+i,0,z],[x+j,0,z],[y+j,0,z-4],[y+i,0,z-4],
      road,ahead,paint(sun,0x16191c,near),paint(sun,0x16191c,far));
    apron(-2.36,-3.58,0x293138);
    apron(6.15,9,0x333a36);
    if(!bore){
      // Flecks of wet gravel in the tyre runs and pooled water on the verge.
      for(let k=0;k<5;k++){
        const a=m+2+2*jitter(m+k*16),u=lane(a),v=lane(a+.115);
        const l=jitter(m*18+k)*1.96,r=l+.072+(k===1?.52:.13);
        quad([u+l,.011,-a],[u+r,.011,-a],[v+r-.07,.011,-a-.115],[v+l+.04,.011,-a-.115],
          k===1?0x4a545b:0x242a2f);
      }
    }
    if(bore){
      for(let i=0;i<16;i++){
        const arch=(k,u,v)=>[u+1.69+5.2*Math.cos(k*Math.PI/16),.03+6.95*Math.sin(k*Math.PI/16),v];
        const rim=i===0||i===15;
        const warm=bore===tunnels[1];
        const tone=rim?0x343739:m%16?0x16191c:0x202326;
        if(warm){
          // Light belongs to the curved lining itself. Match both the
          // next ring and the adjoining stave to avoid a hard-edged patch.
          const lit=(k,t)=>{
            const u=Math.min(k,16-k),d=Math.min(t%20,20-t);
            const glow=(1-ease(0,7,d))*(1-ease(0,3,Math.abs(u-3)));
            return new Color(rim?0x343331:0x201e1c).lerp(new Color(0x76654b),glow*.86);
          };
          quad(arch(i,x,z),arch(i,y,z-4),arch(i+1,y,z-4),arch(i+1,x,z),
            lit(i,m),lit(i+1,m),lit(i,m+4),lit(i+1,m+4));
        }else quad(arch(i,x,z),arch(i,y,z-4),arch(i+1,y,z-4),arch(i+1,x,z),tone);
      }
      if(!(m%20)){
        if(bore===tunnels[1]){
          // The newer culvert has paired side fittings instead of a single
          // strip on the crown. Reflected amber falls away on the lining.
          for(const side of [-1,1]){
            block(x+1.69+side*4.32,3.75,z,.32,.19,1.46,0x343739);
            block(x+1.69+side*4.15,3.76,z,.07,.12,1.38,0xe9bf83);
          }
        }else block(x,6.28,z,.26,.064,2,0xbcb5a5);
        block(x-3.31,1.35,z,.07,.20,.52,0xb18350);
        block(x+6.67,1.35,z,.07,.20,.52,0xb18350);
        strip(-1.94,1.66,.012,0x373632,ahead);
      }
      continue;
    }
    const bank=k=>[lane(k)+8,-.02,-k];
    const crest=k=>[lane(k)+28,(10+Math.sin(k/39)*7+jitter(k)*2)*
      (1-ease(mouth+8,mouth+62,k)),-k];
    if(m<mouth+60&&(m<648||m>=888)){
      quad(bank(m),bank(m+4),crest(m+4),crest(m),0x212b29,0x242f2d);
      if(m%16){
        const [a,b,c]=crest(m);
        pine(quad,a,b-.9,c,3.75+jitter(m)*2,m);
        if(m%12)pine(quad,a-1.3,b-1.5,c-1.5,3.6+jitter(-m),m*4);
      }
    }
    const edge=k=>[lane(k)-3.55,.15,-k];
    quad(edge(m),edge(m+4),[y-9,-5,z-4],[x-9,-5,z],0x242c2e);
    // Galvanised rail, wet cap, granite footing. No luminous chevrons.
    quad([x-2.83,.29,z],[y-2.83,.29,z-4],[y-2.83,.56,z-4],[x-2.83,.56,z],0x464d50,0x6d7473);
    if(m%8===0)block(x-2.78,0,z,.17,.68,.19,0x676a68);
  }
  for(const [a,b] of tunnels){
    for(const d of [a,Math.ceil(b/4)*4]){
      const x=lane(d),z=-d;
      for(let i=0;i<16;i++){
        const edge=(k,r)=>[x+1.69+(5.2+r)*Math.cos(k*Math.PI/16),(6.95+r)*Math.sin(k*Math.PI/16),z+.09];
        quad(edge(i,0),edge(i+1,0),edge(i+1,2),edge(i,2),i%2?0x454b4d:0x404748);
      }
      // The rectangular foot must clear the arch along its full depth.
      // A flush axis-aligned block cuts into the last bend like a fin.
      const drift=Math.max(Math.abs(lane(d-2)-x),Math.abs(lane(d+2)-x));
      for(const side of [-1,1])
        block(x+1.69+side*(8.18+drift),0,z,5.56,5.5,3.6,0x353d3c);
    }
    // Rock cover around the shell. Preserve the narrow sky between bores.
    for(let i=0;i<18;i++){
      const ridge=j=>[lane(a+(b-a)*j/18)+1,13+3*jitter(j),-a-(b-a)*j/18];
      for(const side of [-1,1]){
        const foot=j=>{const p=ridge(j);return [p[0]+side*19,-4,p[2]];};
        quad(foot(i),foot(i+1),ridge(i+1),ridge(i),0x242e2c,0x373e39);
      }
    }
  }
  return mesh();
}

function island(){
  const {block,quad,mesh}=facets();
  // The near drum and the attached low plate room are silhouettes until
  // the keeper's office lights. Fluting is real geometry across the dome.
  const x=37,z=-mouth-249;
  for(let i=0;i<60;i++){
    const vertex=(k,r,h)=>{
      const angle=k*Math.PI/30;
      const radius=r>60?57+2.4*Math.cos(7*angle):r;
      const level=h===11?10.1+1.05*Math.cos(6*angle)+.6*Math.sin(11*angle):h;
      return [x+radius*Math.cos(angle),level,z+radius*Math.sin(angle)];
    };
    if(i>4&&i<29&&(i<16||i>21)&&i%5){
      const [a,b,c]=vertex(i,30,11);
      pine(quad,a,b-.7,c,2.8+2*jitter(7*i),i);
      pine(quad,a-1.4,b-1.2,c,2.35+jitter(22*i),i+1);
    }
    for(const [r0,h0,r1,h1,c] of [[75,-6,30,11,0x172426],[30,11,17,14,0x26312e],
      [11.8,14,11.8,23,0x313a3d],[12.4,23,12.4,23.8,0x171f23]]){
      const shade=new Color(c).multiplyScalar(.81+.28*Math.sin(i*.105)+.08*jitter(i));
      quad(vertex(i,r0,h0),vertex(i+1,r0,h0),vertex(i+1,r1,h1),vertex(i,r1,h1),shade);
    }
    for(let j=0;j<12;j++){
      const shell=(k,l)=>vertex(k,12.25*Math.cos(l*Math.PI/24),23.8+12.25*Math.sin(l*Math.PI/24));
      const shade=new Color(i===15||i===16?0x121a20:0x465155)
        .multiplyScalar((.55+.38*j/12+.17*Math.cos(i*.105))*(i%5?.98:.77));
      quad(shell(i,j),shell(i+1,j),shell(i+1,j+1),shell(i,j+1),shade);
    }
  }
  block(x-4,12,z+12.6,21,8,9,0x2c3437);
  block(x-4,20,z+12.6,22,.65,10,0x20272a);
  block(x-4,15.94,z+17.16,16.9,3.24,.18,0x12191c);
  for(let i=0;i<=6;i++)block(x-12+i*2.67,16,z+17.32,.23,3,.28,0x151e21);
  // The instrument stairs, walkway and weather mast break up the skyline.
  block(x+12.85,11,z+3,6,5.2,11,0x3d4445);
  block(x+12.85,16.2,z+3,6.45,.5,11.45,0x22292b);
  block(x+13,16.55,z+6,.19,9,.19,0x222d30);
  block(x+13,24.3,z+6,1.68,.16,.16,0x222d30);
  for(let k=0;k<14;k++)block(x-14+k*1.56,20.65,z+17.5,.095,1,.095,0x19242a);
  block(x-4,21.64,z+17.5,21,.13,.13,0x182126);
  const bank=facets();
  for(let i=0;i<6;i++)bank.block(x-10.66+i*2.67,16.22,z+17.31,2.44,2.7,.05,i===4||i===0?0xd79756:0xffd598);
  bank.quad([x-12,12,z+17.22],[x+4,12,z+17.22],[x+4,16,z+17.22],[x-12,16,z+17.22],0x060301,0x723615);
  const lamp=bank.mesh({blending:AdditiveBlending,transparent:true,depthWrite:false,fog:false});
  return {hill:mesh(),lamp};
}

function horizon(){
  const sea=facets();
  sea.quad([-950,-4,220],[110,-4,220],[110,-4,-2400],[-950,-4,-2400],0x35454e,0x69747a);
  for(let i=0;i<520;i++){
    const z=-i*2.84,x=-76+161*jitter(i*19);
    if(x>lane(-z)-14)continue;
    sea.quad([x,-3.97,z],[x+14,-3.97,z],[x+19,-3.97,z-.43],[x+3,-3.97,z-.43],0x647076);
  }
  const sky=facets();
  for(let i=0;i<100;i++){
    // The far shore must sit behind the dome on the first, 610 m view.
    const arc=(j,r,h)=>[1.66*r*Math.cos(j*Math.PI/50),h*1.66,1.66*r*Math.sin(j*Math.PI/50)];
    // The pass behind the instrument is low enough to cut its silhouette
    // against pale sky even from the far side of the first headland.
    const pass=j=>.18+.82*ease(1,7,Math.abs(j-76));
    const ridge=j=>arc(j,428,(20+16*Math.sin(j*.36)+9*jitter(j))*pass(j));
    const range=j=>arc(j,458,(31+22*Math.cos(j*.41)+9*jitter(j+1))*pass(j));
    sky.quad(arc(i,458,-8),arc(i+1,458,-8),range(i+1),range(i),0x8a9497,0x777f85);
    sky.quad(arc(i,500,-70),arc(i+1,500,-70),arc(i+1,500,52),arc(i,500,52),0x83969e,0xa1a9aa);
    sky.quad(arc(i,500,52),arc(i+1,500,52),arc(i+1,500,240),arc(i,500,240),0xa1a9aa,0x3a464e);
    sky.quad(arc(i,428,-25),arc(i+1,428,-25),ridge(i+1),ridge(i),0x637078,0x52606a);
  }
  return {water:sea.mesh(),sky:sky.mesh({fog:false})};
}
// Low beams on wet tarmac. A feathered additive pool, fixed to the
// windscreen heading, fades out before the road turns. No light slots.
function dipped(){
  const {quad,mesh}=facets();
  const xz=(j,d)=>[j*(.48+.025*d),.004,-d];
  for(let i=0;i<18;i++){
    const d=2+i*1.6;
    for(let j=-6;j<6;j++){
      const colour=(along,side)=>new Color(0xe1c895).multiplyScalar(.158*
        (1-ease(7,30,along))*ease(2,7,along)*(1-ease(1,6,Math.abs(side))));
      quad(xz(j,d),xz(j+1,d),xz(j+1,d+1.6),xz(j,d+1.6),
        colour(d,j),colour(d+1.6,j),colour(d,j+1),colour(d+1.6,j+1));
    }
  }
  return mesh({blending:AdditiveBlending,transparent:true,depthWrite:false,fog:false});
}
export function createShore({scene,car,cockpit,camera}){
  let root,set,lamp,road,oldWipers,wiped=false;
  const fog=new FogExp2(0x829097,.00212);
  const colour=new Color(0x647480);
  function build(){
    root=new Group();set=new Group();
    const tower=island(),{sky,water}=horizon();
    lamp=tower.lamp;
    road=coast();
    set.add(tower.hill,lamp,road,water);
    root.add(set,sky,dipped());
    root.name='Across the bay';
    oldWipers=cockpit.glazing.wiperMode;
    cockpit.glazing.setWiperMode('Auto');
  }
  function dispose(){
    if(!root)return;
    root.removeFromParent();
    root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
    cockpit.glazing.setWiperMode(oldWipers);
    cockpit.glazing.recollect(0);
    root=set=lamp=road=null;wiped=false;
  }
  function update(sample,t){
    if(t<1.3||t>=150)return dispose();
    if(!root)build();
    root.position.copy(car.position);root.quaternion.copy(car.quaternion);
    set.rotation.y=sample.yaw;
    set.position.set(-sample.x,-.026,sample.m).applyQuaternion(set.quaternion);
    lamp.material.opacity=sample.lamp;
    lamp.material.color.setScalar(3.2);
    lamp.visible=sample.lamp>0;
    fog.color.setHex(0x829097).multiplyScalar(1-.91*sample.shelter);
    const gap=ease(50,54,t)*(1-ease(69,75,t));
    fog.density=.0023-.0012*ease(90,117,t)-.00128*gap;
    cockpit.glazing.recollect(.44*sample.rain);
    const mode=sample.shelter>.35||t>=74?'Off':'Auto';
    if(cockpit.glazing.wiperMode!==mode)cockpit.glazing.setWiperMode(mode);
    if(!wiped&&t>=129&&t<131){wiped=true;cockpit.glazing.control(true);}
  }
  // The same cabin, glass, hands, camera, renderer and post stack. Isolate
  // for the draw only. Restore every visible flag even on renderer failure.
  function render(draw){
    if(!root)return draw();
    const hidden=[],back=scene.background,haze=scene.fog;
    for(const o of scene.children){
      if(!o.visible||o===car||o===camera||o===cockpit.cabin||o.isLight)continue;
      o.visible=false;hidden.push(o);
    }
    scene.add(root);scene.background=colour;scene.fog=fog;
    try{return draw();}
    finally{
      root.removeFromParent();scene.background=back;scene.fog=haze;
      for(const o of hidden)o.visible=true;
    }
  }
  return {update,render,dispose};
}

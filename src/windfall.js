import * as THREE from 'three/webgpu';
import {attribute,texture,uv} from 'three/tsl';

const {smoothstep,clamp}=THREE.MathUtils;
const hash=(x,z,seed)=>{
  let n=Math.imul(x,374761393)^Math.imul(z,668265263)^seed;
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
};
const side=16,spacing=3.4;
export const LITTER_CAPACITY=side*side;

// One curved surface, shared by every leaf and paper scrap. The object rolls
// in world space and can turn edge-on to the camera and the headlamps.
export function createWindfall(scene,atlas,ground,seed){
  const geo=new THREE.PlaneGeometry(1,1,2,2),verts=geo.attributes.position;
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),y=verts.getY(i);
    verts.setZ(i,.29*Math.abs(x)+.26*x*y+.15*y*y);
  }
  geo.computeVertexNormals();
  const tile=new THREE.InstancedBufferAttribute(new Float32Array(LITTER_CAPACITY*2),2);
  geo.setAttribute('sheetTile',tile);
  const material=new THREE.MeshStandardNodeMaterial({
    side:THREE.DoubleSide,alphaTest:.39,roughness:.86,forceSinglePass:true
  });
  material.colorNode=texture(atlas,uv().mul(.48).add(attribute('sheetTile','vec2')));
  const mesh=new THREE.InstancedMesh(geo,material,LITTER_CAPACITY);
  mesh.name='Windblown litter';mesh.count=0;mesh.visible=false;
  mesh.receiveShadow=true;mesh.frustumCulled=false;scene.add(mesh);
  const pose=new THREE.Object3D(),last=new THREE.Vector3(),wake=new THREE.Vector3();
  let travel=0,initialized=false,flight=0,paper=0;
  function update(dt,anchor,weather){
    const wind=clamp(weather.wind??0,0,1),rain=weather.rainIntensity||0;
    const free=(1-smoothstep(weather.snowBlend||0,.03,.36))*(1-smoothstep(rain,.08,.82));
    const speed=initialized&&dt>0?last.distanceTo(anchor)/dt:0;
    if(!initialized||speed>110){wake.set(0,0,0);initialized=true;}
    else if(speed>1)wake.subVectors(anchor,last).normalize();
    last.copy(anchor);
    mesh.count=0;mesh.visible=false;flight=paper=0;
    if(free===0||wind<.04)return;
    // Integrate speed so changing weather never jumps the phase. The cell
    // lattice is world anchored and wraps outside the visible radius.
    const damp=1-.65*(weather.wetness||0);
    travel+=dt*(.52+wind*5.6)*damp;
    const dx=travel*.916,dz=travel*.401;
    const cx=Math.floor((anchor.x-dx)/spacing),cz=Math.floor((anchor.z-dz)/spacing);
    const rush=speed>110?0:smoothstep(speed,2,18);
    for(let j=cz-8;j<cz+8;j++)for(let i=cx-8;i<cx+8;i++){
      const r=hash(i,j,seed),q=hash(i,j,seed+719),scrap=r>.945;
      const phase=travel*(.51+.51*q)+r*39;
      const x=(i+q)*spacing+dx+.65*Math.sin(phase*.81);
      const z=(j+r)*spacing+dz+1.12*Math.cos(phase*.43);
      const ax=x-anchor.x,az=z-anchor.z,d2=ax*ax+az*az;
      if(d2>22*22||d2<2.65*2.65)continue;
      const floor=ground(x,z);
      if(!Number.isFinite(floor)||Math.abs(floor-anchor.y)>6)continue;
      const behind=-(ax*wake.x+az*wake.z),across=ax*wake.z-az*wake.x;
      const slip=rush*smoothstep(behind,2,4)*(1-smoothstep(behind,5,12))*(1-smoothstep(Math.abs(across),1.4,3.8));
      const gust=.5+.5*Math.sin(travel*.36+x*.18-z*.12);
      const air=wind*damp*(.42+gust*.95);
      const hop=Math.max(0,Math.sin(phase)+.35*Math.sin(phase*1.91));
      const lift=free*clamp(hop*(.45+q*1.65)*air+slip*(.38+q),0,2.5);
      const density=free*(.39+wind*.46+.13*gust)*damp;
      const fade=(1-smoothstep(d2,16*16,22*22))*smoothstep(d2,2.65*2.65,3.6*3.6)
        *smoothstep(density-hash(i,j,seed+21),-.1,.05);
      if(fade<.02)continue;
      const size=(scrap?.35+.12*q:.14+.152*q)*fade;
      const flutter=smoothstep(lift,.015,.36);
      pose.position.set(x,floor+.025+.23*size+lift,z);
      pose.rotation.set(-Math.PI/2+flutter*Math.sin(phase*4)*1.47,flutter*Math.sin(phase*2.1),q*6.28+phase*.85);
      pose.scale.set(size,size*(scrap?.79:1),size);pose.updateMatrix();
      const variant=scrap?3:Math.floor(r*3);
      tile.setXY(mesh.count,.01+(variant%2)*.5,variant<2?.51:.01);
      mesh.setMatrixAt(mesh.count++,pose.matrix);
      if(scrap)paper++;if(lift>.14)flight++;
    }
    if(!mesh.count)return;
    mesh.visible=true;
    for(const a of [tile,mesh.instanceMatrix]){
      a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true;
    }
  }
  return {mesh,update,get state(){return {count:mesh.count,airborne:flight,paper,drawCalls:mesh.visible?1:0};},
    dispose(){scene.remove(mesh);mesh.dispose();geo.dispose();material.dispose();}};
}

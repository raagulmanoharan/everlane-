import {Sprite, PointsNodeMaterial, MeshBasicNodeMaterial, DoubleSide} from 'three/webgpu';
import {Fn,vec2,vec3,vec4,float,attribute,instancedBufferAttribute,varying,uv,positionGeometry,materialOpacity,modelViewMatrix,cameraPosition,fract,mod,sin,cos,smoothstep,mix,abs,max,min,dot,cross,exp,normalize,Loop,If,Continue} from 'three/tsl';
import {live,sampleLive} from './surface-nodes.js';

/** WebGPU has one-pixel hardware points. Instanced sprite quads retain flake/dust sizes. */
export function particleSprite(geometry,material){
  const sprite=new Sprite(material);sprite.geometry=sprite.geometry.clone();sprite.count=geometry.attributes.position.count;
  for(const [name,attribute]of Object.entries(geometry.attributes)){
    attribute.isInstancedBufferAttribute=true;attribute.meshPerAttribute=1;
    sprite.geometry.setAttribute('particle_'+name,attribute);
  }
  sprite.frustumCulled=false;return sprite;
}
const particle=(geometry,name='position')=>{const a=geometry.attributes[name];a.isInstancedBufferAttribute=true;a.meshPerAttribute=1;return instancedBufferAttribute(a);};
export function snowMaterial(geometry){
  const m=new PointsNodeMaterial({color:0xc9dbe2,size:.12,transparent:true,opacity:0,depthWrite:false});
  m.positionNode=particle(geometry);m.opacityNode=materialOpacity.mul(float(1).sub(smoothstep(.15,.50,uv().sub(.5).length())));return m;
}
export function rainMaterial(u){
  const m=new MeshBasicNodeMaterial({color:0x9eacb9,transparent:true,opacity:0,depthWrite:false,side:DoubleSide}),time=live(u.rainTime),wind=live(u.rainWind),drift=live(u.rainDrift,'vec2'),anchor=live(u.rainAnchor,'vec3'),motion=attribute('rainMotion','vec4'),root=attribute('rainRoot','vec3');
  const p=mod(root.add(vec3(drift.x,time.mul(-9).mul(motion.x),drift.y)).sub(anchor).add(vec3(20,14,20)),vec3(40,28,40)).sub(vec3(20,14,20));
  const center=p.add(anchor),velocity=vec3(wind.mul(4),motion.x.mul(-9),wind.mul(1.8));
  const direction=normalize(velocity),view=normalize(cameraPosition.sub(center));
  const side=normalize(cross(direction,view).add(vec3(.00001,0,0)));
  // A short photographic exposure, with varied droplet mass/brightness. Most
  // drops are fine; occasional large drops read without a uniform white lattice.
  const exposure=mix(.009,.026,motion.y),width=mix(.006,.022,motion.z.mul(motion.z));
  m.positionNode=center.add(side.mul(positionGeometry.x).mul(width)).add(velocity.mul(positionGeometry.y).mul(exposure));
  const radial=p.xz.length(),fade=smoothstep(2.5,3.6,radial).mul(float(1).sub(smoothstep(13,20,radial))).mul(float(1).sub(smoothstep(10,14,abs(p.y))));
  const q=uv().sub(.5),softWidth=exp(q.x.mul(q.x).mul(-18)),ends=smoothstep(0,.22,uv().y).mul(float(1).sub(smoothstep(.62,1,uv().y)));
  const glint=mix(.18,1,motion.w.pow(3));
  m.opacityNode=materialOpacity.mul(varying(fade.mul(glint))).mul(softWidth).mul(ends);return m;
}
export function splashMaterial(geometry,u){
  const m=new PointsNodeMaterial({color:0xb9c5cc,size:.026,transparent:true,opacity:.36,depthWrite:false}),p=particle(geometry),motion=particle(geometry,'splashMotion'),time=live(u.splashTime),anchor=live(u.splashAnchor,'vec3');
  const phase=fract(time.mul(motion.x.mul(.45).add(.55)).add(motion.x.mul(17))),age=phase.div(.26),radius=age.mul(motion.x.mul(.055).add(.025));
  m.positionNode=p.add(vec3(cos(motion.y).mul(radius),sin(age.clamp(0,1).mul(Math.PI)).mul(motion.x.mul(.04).add(.035)),sin(motion.y).mul(radius)));
  const distance=p.xz.sub(anchor.xz).length(),fade=motion.z.mul(live(u.splashAmount)).mul(smoothstep(2.7,3.6,distance)).mul(float(1).sub(smoothstep(8,12,distance))).mul(float(1).sub(smoothstep(2,4,abs(p.y.sub(anchor.y))))).mul(smoothstep(0,.08,age)).mul(float(1).sub(smoothstep(.4,1,age)));
  m.opacityNode=materialOpacity.mul(varying(fade)).mul(float(1).sub(smoothstep(.12,.5,uv().sub(.5).length())));m.alphaTest=.003;return m;
}
export function preRainMaterial(geometry,u){
  const m=new PointsNodeMaterial({name:'PreRainGritAndLeaves',transparent:true,depthWrite:false,depthTest:true,sizeAttenuation:false}),p=particle(geometry),s=particle(geometry,'gustSeed'),time=live(u.gustTime),region=live(u.gustRegion,'vec4'),amount=live(u.gustAmounts,'vec2');
  const ground=Fn(([point])=>{const q=point.sub(region.xy).div(max(region.z,1)),sample=sampleLive(u.gustGround,q).level(0);return vec4(sample.r.div(max(sample.a,.001)),sample.gba).mul(q.x.greaterThanEqual(0).and(q.x.lessThanEqual(1)).and(q.y.greaterThanEqual(0)).and(q.y.lessThanEqual(1)).select(1,0));});
  const phase=fract(time.mul(.11).add(s.mul(17))),leaf=s.greaterThanEqual(.84).select(float(1),float(0)),angle=time.mul(s.add(.9)).add(s.mul(31));
  const xz=p.xz.add(vec2(.916,.401).mul(phase).mul(s.mul(7).add(6))).add(vec2(-.401,.916).mul(sin(phase.mul(6.28).add(s.mul(31)))).mul(.55)),floor=ground(xz),source=ground(p.xz),moved=vec3(xz.x,floor.r.add(.055).add(sin(phase.mul(Math.PI)).mul(leaf.mul(.45).add(.10))),xz.y);
  const distance=moved.sub(cameraPosition).length(),edge=float(1).sub(smoothstep(19,32,xz.sub(region.xy.add(region.z.mul(.5))).length()));
  const fade=source.g.mul(floor.b).mul(floor.a).mul(edge).mul(smoothstep(2.5,5,distance)).mul(smoothstep(0,.15,phase)).mul(float(1).sub(smoothstep(.70,1,phase))).mul(mix(amount.x.mul(.5),live(u.gustEnergy).mul(.7),leaf));
  m.positionNode=moved;m.sizeNode=(leaf.greaterThan(.5).select(48,12)).div(max(1,modelViewMatrix.mul(vec4(moved,1)).z.negate())).clamp(.8,6);
  const a=varying(angle),q=uv().sub(.5),rotated=vec2(cos(a).mul(q.x).add(sin(a).mul(q.y)),sin(a).negate().mul(q.x).add(cos(a).mul(q.y))),shape=mix(rotated.length().mul(2),abs(rotated.x).mul(3.4).add(abs(rotated.y).mul(1.4)),varying(leaf));
  m.colorNode=varying(mix(vec3(.24,.23,.20),vec3(.24,.18,.11),leaf).mul(live(u.gustDaylight).mul(.75).add(.18)));
  m.opacityNode=varying(fade).mul(float(1).sub(smoothstep(.4,1,shape)));m.alphaTest=.005;return m;
}
export function lightDustMaterial(geometry,u){
  const m=new PointsNodeMaterial({transparent:true,depthTest:true,depthWrite:false,sizeAttenuation:false,toneMapped:false}),p0=particle(geometry),seed=particle(geometry,'dustSeed'),time=live(u.dustTime),eye=live(u.eye,'vec3'),wind=live(u.windStrength);
  const drift=live(u.windOffset,'vec3').add(vec3(sin(time.mul(.4).add(seed.mul(61))).mul(wind.mul(.4).add(.25)),time.mul(-.025),sin(time.mul(.21).add(seed.mul(13))).mul(.25)));
  const p=mod(p0.add(drift).sub(eye).add(vec3(20,8,20)),vec3(40,16,40)).sub(vec3(20,8,20)).add(eye),distance=p.sub(eye).length();
  const light=Fn(()=>{
    const sum=vec3(0).toVar();Loop(8,({i})=>{
      const power=live(u.sourcePower).element(i);If(power.lessThanEqual(0),()=>Continue());
      const q=p.sub(live(u.sourcePosition,'vec3').element(i)),d2=max(dot(q,q),.7),distance=d2.sqrt();If(distance.greaterThanEqual(26),()=>Continue());
      const aperture=live(u.sourceCone).element(i),cone=aperture.greaterThan(0).select(smoothstep(aperture,min(.999,aperture.add(.2)),dot(normalize(q),live(u.sourceDirection,'vec3').element(i))),1);
      sum.addAssign(live(u.sourceColor,'vec3').element(i).mul(min(2,power.div(d2).mul(.035))).mul(cone).mul(float(1).sub(smoothstep(18,26,distance))));
    });
    Loop(2,({i})=>{const q=p.sub(live(u.headOrigin,'vec3').element(i)),d=max(q.length(),.001),axial=dot(q,live(u.headDirection,'vec3').element(i)),cosines=live(u.headCosines,'vec2');const cone=smoothstep(cosines.x,cosines.y,axial.div(d)).mul(smoothstep(.015,.18,axial));const attenuation=float(1).sub(d.div(live(u.headRange)).clamp(0,1).pow(4)).pow(2).div(d.mul(d).mul(.012).add(1));sum.addAssign(vec3(1,.78,.48).mul(live(u.headStrength)).mul(.5).mul(cone).mul(attenuation));});
    return min(sum,vec3(1.8));
  })();
  const edge=float(1).sub(smoothstep(14,20,distance)).mul(float(1).sub(smoothstep(6,8,abs(p.y.sub(eye.y))))),fade=live(u.dustAmount).mul(edge).mul(smoothstep(1.8,3.8,distance)).mul(exp(distance.mul(live(u.fogDensity)).pow(2).negate())).mul(seed.mul(.45).add(.35));
  m.positionNode=p;m.sizeNode=seed.mul(12).add(18).div(max(1,modelViewMatrix.mul(vec4(p,1)).z.negate())).clamp(.7,2.6);m.colorNode=varying(light);
  const radius=uv().sub(.5).length().mul(2);m.opacityNode=varying(fade).mul(exp(radius.mul(radius).mul(-4))).mul(float(1).sub(smoothstep(.65,1,radius)));return m;
}

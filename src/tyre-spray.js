import {InstancedBufferAttribute,InstancedBufferGeometry,PlaneGeometry,MeshBasicNodeMaterial,Mesh,DoubleSide} from 'three/webgpu';
import {attribute,cameraWorldMatrix,positionGeometry,uniform,varying,vec2,vec3,uv,mix,smoothstep,float} from 'three/tsl';
import {noise2} from './render/surface-nodes.js';
import {createTyreDebris} from './tyre-debris.js';

// Two rear tyres at 30 contact samples/s. World-space wakes stay behind the
// vehicle during a slide. No emitting off a crest or onto a dry surface.
const LIFETIME=.18;
const CAPACITY=2*Math.ceil(30*LIFETIME);
const sat=n=>Math.max(0,Math.min(1,n));
export function sprayStrength(wheel,speed,weather){
  if(!wheel?.contact||wheel.normalY<.5||!(wheel.surface==='asphalt'||wheel.surface==='concrete'))return 0;
  // Only a film deep enough to displace should throw water off the tread.
  const film=sat(((weather.wetness??0)-.8)*5);
  const water=film*film*(1-sat(weather.snowBlend||0))*(1+.75*(wheel.retention||0));
  const ejection=.18+.74*sat(weather.rainIntensity||0)+.08*sat(wheel.sideSlip/4);
  return sat(water*sat((speed-6)/15)*sat(wheel.loadShare*6)*ejection);
}

export function createTyreSpray(scene){
  const plane=new PlaneGeometry(),g=new InstancedBufferGeometry();
  g.setIndex(plane.index);
  g.setAttribute('position',plane.attributes.position);
  g.setAttribute('uv',plane.attributes.uv);
  const roots=new InstancedBufferAttribute(new Float32Array(CAPACITY*4),4);
  const jets=new InstancedBufferAttribute(new Float32Array(CAPACITY*4),4);
  g.setAttribute('sprayRoot',roots);
  g.setAttribute('sprayJet',jets);
  g.instanceCount=CAPACITY;
  const material=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true});
  const time=uniform(0),light=uniform(0),origin=attribute('sprayRoot','vec4'),jet=attribute('sprayJet','vec4');
  const age=time.sub(origin.w).div(LIFETIME).clamp();
  const remaining=float(1).sub(age);
  const opacity=remaining.mul(remaining).mul(jet.w);
  // A short outward arc returns to the contact height. Collapse expired and
  // unused quads so they don't shade any fragments while another tyre sprays.
  const width=opacity.greaterThan(0).select(age.mul(.58).add(.24),0);
  const p=origin.xyz.add(vec3(jet.x,jet.y.mul(remaining).mul(4),jet.z).mul(age));
  material.positionNode=p.add(cameraWorldMatrix.element(0).xyz.mul(positionGeometry.x).mul(width))
    .add(cameraWorldMatrix.element(1).xyz.mul(positionGeometry.y).mul(width).mul(.32));
  const q=uv().sub(.5);
  // Leave gaps between the flecks. Each contact carries its own pattern.
  const flecks=noise2(q.mul(vec2(19,7)).add(varying(origin.xz).mul(13)));
  const edge=float(1).sub(smoothstep(.06,.25,q.dot(q)));
  material.colorNode=mix(vec3(.07,.09,.11),vec3(.39,.44,.46),light);
  material.opacityNode=smoothstep(.51,.85,flecks).mul(edge).mul(varying(opacity)).mul(.28);
  const mesh=new Mesh(g,material);
  mesh.userData.departureShader=true;
  mesh.name='Rear tyre spray';
  mesh.frustumCulled=false;
  mesh.visible=false;
  scene.add(mesh);
  const debris=createTyreDebris(scene);
  let cursor=0,epoch,lastSample,expires=-1;
  return {mesh,
  get state(){const s=debris.state();return {...s,drawCalls:s.looseDraws+(mesh.visible?1:0)};},
  update(dt,contact,weather){
    debris.update(dt,contact,weather);
    time.value+=dt;
    light.value=weather.daylight;
    if(contact.epoch!==epoch||contact.suppressed){
      if(expires>=time.value){jets.array.fill(0);jets.needsUpdate=true;}
      epoch=contact.epoch;
      expires=-1;
      lastSample=undefined;
    }
    if(lastSample!==contact.sampleTime&&!contact.suppressed){
      lastSample=contact.sampleTime;
      for(let i=2;i<4;i++){
        const w=contact.wheels[i],amount=sprayStrength(w,contact.speed,weather);
        // Skip the whole draw on the normally damp road. Below this
        // threshold even the brightest new fleck would be under 1.4% opaque.
        if(!(amount>.05))continue;
        const other=contact.wheels[5-i];
        const across=other?.contact ? .18 : 0;
        roots.setXYZW(cursor,w.x,w.y+.035,w.z,time.value);
        jets.setXYZW(cursor,across?(w.x-other.x)*across:0,.035+amount*.075,across?(w.z-other.z)*across:0,amount);
        roots.needsUpdate=jets.needsUpdate=true;
        cursor=(cursor+1)%CAPACITY;
        expires=time.value+LIFETIME;
      }
    }
    mesh.visible=expires>time.value;
  },dispose(){debris.dispose();mesh.removeFromParent();g.dispose();material.dispose();}};
}

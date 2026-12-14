import {InstancedBufferAttribute,InstancedBufferGeometry,PlaneGeometry,MeshBasicNodeMaterial,Mesh,DoubleSide} from 'three/webgpu';
import {attribute,cameraWorldMatrix,positionGeometry,uniform,varying,vec2,vec3,uv,mix,smoothstep,float,exp} from 'three/tsl';
import {noise2} from './render/surface-nodes.js';

// Two rear tyres at 30 contact samples/s. World-space wakes stay behind the
// vehicle during a slide. No emitting off a crest or onto a dry surface.
const CAPACITY=40,LIFETIME=.54;
const sat=n=>Math.max(0,Math.min(1,n));
export function sprayStrength(wheel,speed,weather){
  if(!wheel?.contact||wheel.normalY<.5||!(wheel.surface==='asphalt'||wheel.surface==='concrete'))return 0;
  const water=sat((weather.wetness-.60)*2.5)*(1-sat(weather.snowBlend||0));
  return sat(water*(1+.91*(wheel.retention||0))*sat((speed-4)/17)*sat(wheel.loadShare*6)*(.54+.31*weather.rainIntensity+.15*sat(wheel.sideSlip/4)));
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
  const opacity=varying(float(1).sub(age).pow(2).mul(jet.w));
  const width=age.mul(2.72).add(.68);
  const p=origin.xyz.add(jet.xyz.mul(age)).add(vec3(0,age.mul(float(1).sub(age)).mul(.32),0));
  material.positionNode=p.add(cameraWorldMatrix.element(0).xyz.mul(positionGeometry.x).mul(width))
    .add(cameraWorldMatrix.element(1).xyz.mul(positionGeometry.y).mul(width).mul(.39));
  const q=uv().sub(.5);
  const grain=noise2(q.mul(6).add(vec2(varying(origin.w),varying(age).mul(2))));
  const droplets=noise2(q.mul(vec2(73,32)).add(vec2(varying(age).mul(4),varying(origin.w).mul(41))));
  material.colorNode=mix(vec3(.12,.15,.18),vec3(.52,.59,.62),light);
  material.opacityNode=exp(q.dot(q).mul(-15)).mul(float(1).sub(smoothstep(.32,.5,q.length())))
    .mul(grain.mul(.82).add(.25)).mul(droplets.mul(1.48).add(.28)).mul(opacity).mul(.56);
  const mesh=new Mesh(g,material);
  mesh.name='Rear tyre spray';
  mesh.frustumCulled=false;
  mesh.visible=false;
  scene.add(mesh);
  let cursor=0,epoch,lastSample,expires=-1;
  return {mesh,update(dt,contact,weather){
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
        if(!(amount>.01))continue;
        const other=contact.wheels[5-i];
        const across=other?.contact?.49:0;
        roots.setXYZW(cursor,w.x,w.y+.09,w.z,time.value);
        jets.setXYZW(cursor,across?(w.x-other.x)*across:0,.11+amount*.28,across?(w.z-other.z)*across:0,amount);
        roots.needsUpdate=jets.needsUpdate=true;
        cursor=(cursor+1)%CAPACITY;
        expires=time.value+LIFETIME;
      }
    }
    mesh.visible=expires>time.value;
  },dispose(){mesh.removeFromParent();g.dispose();material.dispose();}};
}

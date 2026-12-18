import {Mesh,PlaneGeometry} from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {abs,cameraPosition,float,length,max,mix,modelWorldMatrixInverse,positionLocal,sin,smoothstep,uniform,vec2,vec3,vec4} from 'three/tsl';
import {surfaceNoise} from './terrain-sampling.js';

// The front wing in tools/headlands/build.py is 24 m across. Its four
// windows are inset 30.8% from centre. Mirror rays hit this one wall, so
// no render target, screen-space history, lamp or second scene pass is needed.
const WATER=.046,GLASS_Z=-24.365,PANE_X=24*.308,PANE_Y=3.66-WATER;

export function createCourtReflection(plan){
  const daylight=uniform(0),water=uniform(0),clock=uniform(0),light=uniform(0),drop=uniform(0);
  const material=new MeshBasicNodeMaterial({transparent:true,depthWrite:false});
  const floor=new PlaneGeometry(15,16).rotateX(-Math.PI/2).translate(0,0,-63.7);
  const mesh=new Mesh(floor,material);
  mesh.name='North Meridian · rain in the service apron';
  mesh.position.set(plan.x,plan.y+WATER,plan.z);
  mesh.rotation.y=plan.angle;
  mesh.visible=false;

  const p=positionLocal.xz;
  const eye=modelWorldMatrixInverse.mul(vec4(cameraPosition,1)).xyz;
  const forward=p.y.sub(eye.z);
  const t=float(GLASS_Z).sub(p.y).div(max(forward,.2));
  const wall=vec2(p.x.add(p.x.sub(eye.x).mul(t)),eye.y.mul(t));
  const foot=mix(eye.xz,vec2(PANE_X,GLASS_Z),eye.y.div(eye.y.add(PANE_Y).max(.2)));
  const distance=length(p.sub(foot));
  const wave=distance.sub(drop.mul(1.55));
  const ring=float(1).sub(smoothstep(.04,.67,abs(wave))).mul(smoothstep(0,.15,drop));
  const ripple=sin(wave.mul(30)).mul(ring);
  const fret=sin(p.y.mul(26).add(sin(p.x.mul(11))).add(clock.mul(2))).mul(.045);
  const hit=wall.add(vec2(ripple.mul(.23),ripple.mul(.57).add(fret)));
  const x=abs(hit.x),dx=abs(x.sub(PANE_X)),dy=abs(hit.y.sub(PANE_Y));
  const up=abs(hit.y.sub(7.52-WATER));
  const pane=float(1).sub(smoothstep(.89,1.09,dx)).mul(float(1).sub(smoothstep(.95,1.15,dy.min(up))));
  const frame=smoothstep(.016,.09,dx).mul(smoothstep(.02,.085,dy.min(up)));
  const facade=float(1).sub(smoothstep(11.9,12.1,x)).mul(float(1).sub(smoothstep(9.7,10,hit.y)));
  const detail=surfaceNoise(p.mul(4.4));
  const radiance=mix(vec3(.114,.14,.157),vec3(.05,.055,.056),facade)
    .mul(float(1).sub(pane.mul(frame).mul(.53))).mul(daylight.mul(.9).add(.1))
    .mul(detail.mul(.12).add(.94).add(ripple.mul(.31)));
  const amber=light.mul(pane).mul(frame).mul(smoothstep(.2,1,hit.x)).mul(float(1).sub(smoothstep(5,6,hit.y)));
  const rim=p.sub(vec2(0,-63.7)).div(vec2(7.5,8));
  const broken=length(rim).add(surfaceNoise(p.mul(.74)).mul(.19)).add(detail.mul(.054));
  const edge=float(1).sub(smoothstep(.87,1,broken));
  material.colorNode=radiance.add(vec3(1.38,.61,.16).mul(amber));
  material.opacityNode=water.mul(edge).mul(smoothstep(.2,4,forward)).mul(.66);
  return {mesh,update(wetness,sun,time,age){
    clock.value=time%300;
    daylight.value=sun;
    water.value=wetness;
    mesh.visible=wetness>.001;
    light.value=age<0?0:Math.min(1,age/1.2,Math.max(0,(6.1-age)/.98));
    drop.value=Math.max(0,age-4.9);
  }};
}

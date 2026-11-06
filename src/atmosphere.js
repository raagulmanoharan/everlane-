import {MathUtils,Vector2,Vector3} from 'three';
import {Fn,fog,vec3,vec4,float,positionWorld,cameraPosition,reference,mix,exp,max,abs,smoothstep} from 'three/tsl';
import {live,noise2} from './render/surface-nodes.js';
const drift={value:new Vector2()},surfaceMist={value:new Vector3(1,4.5,0)},volumeFogState={value:new Vector2(0,1)};
export const atmosphereUniforms={clock:{value:0},daylight:{value:1},surfaceMist};
export function setAtmosphereDaylight(value){atmosphereUniforms.daylight.value=MathUtils.clamp(value,0,1);volumeFogState.value.y=atmosphereUniforms.daylight.value;}
export function setVolumetricFogActive(enabled){volumeFogState.value.x=enabled?1:0;}
export function setSurfaceFogEnabled(enabled){surfaceMist.value.x=enabled?1:0;}
export function setFogGroundHeight(height){if(Number.isFinite(height))surfaceMist.value.z=height;}
export function updateHeightFog(seconds){if(!Number.isFinite(seconds))return;atmosphereUniforms.clock.value=seconds;drift.value.set(seconds*2.1+4*Math.sin(seconds*.065),seconds*.65+2*Math.sin(seconds*.043));}
/** Continuous native air. Mirrors retain local mist; the main volume owns it once. */
export function installHeightFog(scene){
  if(!scene?.fog)throw new Error('Install atmosphere after creating world weather.');
  const color=reference('color','color',scene.fog),density=reference('density','float',scene.fog),mist=live(surfaceMist,'vec3'),state=live(volumeFogState,'vec2');
  const field=Fn(()=>{
    const delta=positionWorld.sub(cameraPosition),range=delta.length(),farT=exp(range.mul(density.mul(.0018).add(.000038)).negate());
    const span=float(1).sub(exp(range.negate().div(310))).mul(310),endY=cameraPosition.y.add(delta.y.mul(span.div(max(range,.001))));
    const h0=max(cameraPosition.y.sub(mist.z),0).div(52),h1=max(endY.sub(mist.z),0).div(52),d=h1.sub(h0);
    // Guard both sides of select: WGSL may evaluate even the unselected value.
    const integral=abs(d).lessThan(.001).select(exp(h0.add(h1).mul(-.5)),exp(h0.negate()).sub(exp(h1.negate())).div(abs(d).max(.001).mul(d.lessThan(0).select(-1,1))));
    const midpoint=cameraPosition.xz.add(delta.xz.mul(span.div(max(range,.001)).mul(.5))).sub(live(drift,'vec2'));
    const bank=noise2(midpoint.mul(.005)).mul(.3).add(.85),height=cameraPosition.y.add(endY).mul(.5).sub(mist.z),low=exp(abs(height.sub(2)).negate().div(13)).mul(mist.x);
    const localT=exp(span.mul(density).mul(1.1).mul(bank).mul(integral.mul(.78).add(low.mul(.22))).mul(float(1).sub(state.x)).negate());
    const distant=float(1).sub(exp(range.negate().div(8000))),shadow=float(1).sub(exp(max(delta.y.sub(350),0).negate().div(1500)));
    const farColor=color.mul(mix(vec3(.78),vec3(.98,1.02,1.06),distant)).mul(mix(1,.56,shadow)),localColor=color.mul(mix(mix(.68,.38,state.y),.78,smoothstep(2,65,height)));
    const factor=float(1).sub(farT.mul(localT));
    return vec4(farColor.mul(float(1).sub(farT)).mul(localT).add(localColor.mul(float(1).sub(localT))).div(max(factor,.000001)),factor);
  })();
  scene.fogNode=fog(field.rgb,field.a);
}

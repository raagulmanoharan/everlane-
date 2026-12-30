import {MathUtils,Vector2,Vector3} from 'three';
import {Fn,fog,vec3,vec4,float,positionWorld,cameraPosition,reference,mix,exp,max,abs,smoothstep} from 'three/tsl';
import {live,noise2} from './render/surface-nodes.js';
import {xzFogLayer} from './render/xz-fog-nodes.js';
import {XZ_FOG_PROFILE} from './xz-fog.js';
const rainfall={value:0},drift={value:new Vector2()},surfaceMist={value:new Vector3(1,4.5,0)},volumeFogState={value:new Vector2(0,1)},horizontalAnchor={value:new Vector2()};
export const atmosphereUniforms={clock:{value:0},daylight:{value:1},surfaceMist,horizontalAnchor};
export function setRainVeil(value){rainfall.value=value;}
export function setFogPlayerPosition(x,z){if(Number.isFinite(x)&&Number.isFinite(z))horizontalAnchor.value.set(x,z);}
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
    const delta=positionWorld.sub(cameraPosition),range=delta.length();
    const horizontal=xzFogLayer(positionWorld,live(horizontalAnchor,'vec2'),density),farT=horizontal.hazeTransmission,xzT=horizontal.bodyTransmission;
    const span=float(1).sub(exp(range.negate().div(310))).mul(310),endY=cameraPosition.y.add(delta.y.mul(span.div(max(range,.001))));
    const h0=max(cameraPosition.y.sub(mist.z),0).div(52),h1=max(endY.sub(mist.z),0).div(52),d=h1.sub(h0);
    // Guard both sides of select: WGSL may evaluate even the unselected value.
    const integral=abs(d).lessThan(.001).select(exp(h0.add(h1).mul(-.5)),exp(h0.negate()).sub(exp(h1.negate())).div(abs(d).max(.001).mul(d.lessThan(0).select(-1,1))));
    const midpoint=cameraPosition.xz.add(delta.xz.mul(span.div(max(range,.001)).mul(.5))).sub(live(drift,'vec2'));
    const bank=noise2(midpoint.mul(.005)).mul(.3).add(.85),height=cameraPosition.y.add(endY).mul(.5).sub(mist.z),low=exp(abs(height.sub(2)).negate().div(13)).mul(mist.x);
    // Main post volume owns the remaining local air once. Mirror/direct views
    // use this same split through their analytic fallback, not two full fogs.
    const nearAir=smoothstep(4,85,range).mul(.31).add(.43);
    const localT=exp(span.mul(nearAir).mul(density).mul(XZ_FOG_PROFILE.densityScale*(1-XZ_FOG_PROFILE.share)).mul(bank).mul(integral.mul(.78).add(low.mul(.22))).mul(float(1).sub(state.x)).negate());
    const distant=float(1).sub(exp(horizontal.range.negate().div(8000))),shadow=float(1).sub(exp(max(positionWorld.y.sub(mist.z).sub(350),0).negate().div(1500)));
    const farColor=color.mul(mix(vec3(.78),vec3(.98,1.02,1.06),distant)).mul(mix(1,.56,shadow)),localColor=color.mul(mix(mix(.68,.38,state.y),.78,smoothstep(2,65,height)).add(low.mul(state.y).mul(.56)));
    // Rain banks settle in folds and thin on exposed spurs. Vary
    // scattered daylight over the distant land without changing the
    // extinction that hides the chunk boundary. Keep open water neutral.
    const flank=smoothstep(240,780,range).mul(smoothstep(5,54,delta.y)).mul(state.y);
    const fold=noise2(positionWorld.xz.mul(.0062).add(positionWorld.y.mul(.004)));
    const ribs=noise2(positionWorld.xz.mul(.024).add(fold.mul(2.3)));
    const cloudShade=smoothstep(.23,.77,fold.mul(.69).add(ribs.mul(.31)));
    const shade=mix(vec3(1),mix(vec3(.51,.55,.50),vec3(1.55,1.29,1.03),cloudShade),flank);
    const xzColor=color.mul(mix(.68,.38,state.y)),factor=float(1).sub(farT.mul(xzT).mul(localT));
    const scattered=farColor.mul(float(1).sub(farT)).mul(xzT).add(xzColor.mul(float(1).sub(xzT))).mul(localT).add(localColor.mul(float(1).sub(localT)));
    // Rain is a shallow moving veil over the road plus finer suspended water
    // along the sightline. Integrate it against existing air transmission once.
    const rain=live(rainfall);
    const splash=exp(abs(height).mul(-.54)).mul(1.35);
    // Spray settles over a shorter distance than the elevated fog bank.
    const spraySpan=float(1).sub(exp(range.negate().div(128))).mul(128);
    const optical=spraySpan.mul(rain.mul(.0045)).mul(bank).mul(splash.add(.74)).mul(smoothstep(8,55,range));
    const clear=exp(optical.negate());
    const combined=float(1).sub(float(1).sub(factor).mul(clear));
    const silver=mix(vec3(.014,.021,.035),vec3(.265,.305,.324),state.y);
    const light=scattered.mul(shade).mul(clear).add(silver.mul(float(1).sub(clear)));
    return vec4(light.div(max(combined,.000001)),combined);
  })();
  scene.fogNode=fog(field.rgb,field.a);
}

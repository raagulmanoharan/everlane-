import {DoubleSide,FrontSide,PhysicalLightingModel} from 'three/webgpu';
import {vec2,vec3,float,floor,mix,uv,positionLocal,positionView,normalViewGeometry,dFdx,dFdy,cross,normalize,length,min,max,abs,dot,smoothstep,diffuseColor} from 'three/tsl';
import {MeshPhysicalNodeMaterial} from './render/materials.js';
import {surfaceLayer,projectedUV,reliefNormal,noise2,live,detailFade} from './render/surface-nodes.js';

export const GLAZING_BUDGET=Object.freeze({textures:0,renderTargets:0,sceneCopies:0,reflectionProbes:0,transmissionPasses:0});

// Alpha blending otherwise multiplies an already Fresnel-weighted specular
// reflection by opacity a second time. Preserve that energy, while the existing
// framebuffer supplies the transmitted background. No per-pane scene capture.
class ThinGlassLighting extends PhysicalLightingModel{
 constructor(coating){super();this.coating=coating;}
 finish(builder){
  super.finish(builder);
  const light=builder.context.reflectedLight;
  builder.context.outgoingLight.assign(light.directSpecular.add(light.indirectSpecular)
   .add(light.directDiffuse.add(light.indirectDiffuse).mul(this.coating))
   .div(max(diffuseColor.a,.025)));
 }
}
class ThinGlassMaterial extends MeshPhysicalNodeMaterial{
 setupLightingModel(){return new ThinGlassLighting(this.glassCoating);}
 copy(source){super.copy(source);this.glassCoating=source.glassCoating;return this;}
}

/** Recessed facades retain opaque batching. Actual open panes use a single
 * transparent pass. Both reuse the world's existing prefiltered environment. */
export function createArchitecturalGlass({backed=false,wetness={value:.85}}={}){
 const Material=backed?MeshPhysicalNodeMaterial:ThinGlassMaterial;
 const m=new Material({name:backed?'Recessed architectural glazing':'Thin architectural glazing',
  color:backed?0x131b23:0xa7adb0,metalness:0,ior:1.5,specularIntensity:1,
  roughness:backed?.85:.055,clearcoat:backed?1:0,clearcoatRoughness:.055,
  envMapIntensity:1.65,transparent:!backed,opacity:1,depthWrite:backed,
  side:backed?FrontSide:DoubleSide,forceSinglePass:true,
  // Generic wall patina would turn clear glass into rough masonry.
  defines:{MATERIAL_RELIEF:1},
 });
 m.userData.glazing={backed,ior:1.5};m.userData.preserveUv=true;
 const p=positionLocal,n=normalize(cross(dFdx(p),dFdy(p))),coords=projectedUV(p,n);
 // Town panes carry a constant, even UV offset per opening. Recover
 // the original [0,1] seal coordinates, including both exact endpoints.
 const code=backed?floor(uv().x.mul(.5)):float(0);
 const pane=uv().sub(vec2(code.mul(2),0));
 // Pane UVs locate seals. Convert their edge width approximately to metres so
 // a large shelter pane does not acquire metre-wide opaque borders.
 const span=length(dFdx(p)).add(length(dFdy(p))).div(max(length(dFdx(pane)).add(length(dFdy(pane))),1e-6));
 const edgeDistance=min(min(pane.x,float(1).sub(pane.x)),min(pane.y,float(1).sub(pane.y))).max(0).mul(span);
 const edge=float(1).sub(smoothstep(.012,.11,edgeDistance));
 const wear=noise2(coords.mul(vec2(4.7,1.8))),streak=noise2(coords.mul(vec2(31,.65)).add(17));
 const smear=smoothstep(.65,.90,wear).mul(.035),dirt=edge.mul(wear.mul(.16).add(.07)).add(smear);
 const wet=live(wetness),resolved=detailFade(coords,.012,.08);
 const height=streak.sub(.5).mul(.000018).mul(resolved).mul(wet.mul(.7).add(.3));
 const glassNormal=reliefNormal(normalViewGeometry,height);
 const roll=code.mul(.10);
 const shade=smoothstep(.975,1.025,pane.y.add(roll)).mul(code.min(1));
 const coating=dirt.mul(.8).add(.012),fresnel=float(1).sub(abs(dot(glassNormal,normalize(positionView.negate())))).pow(5).mul(.96).add(.04);
 if(!backed)m.glassCoating=coating;
 surfaceLayer(m,'architectural-glazing',35,s=>backed?{
  color:mix(s.color,vec3(.136,.128,.103),shade.mul(.82)).mul(wear.mul(.22).add(.86)),roughness:float(.85),
  clearcoat:float(1).sub(dirt.mul(.42)),clearcoatRoughness:dirt.mul(.65).add(.045),clearcoatNormal:glassNormal,
 }:{
  normal:glassNormal,roughness:dirt.mul(.7).add(.045),
  opacity:fresnel.add(coating.mul(float(1).sub(fresnel))).clamp(.04,.98),
 });
 return m;
}

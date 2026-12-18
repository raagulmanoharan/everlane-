import {MeshPhysicalNodeMaterial} from './render/materials.js';

import {Fn,vec2,vec3,float,fract,floor,sin,dot,abs,max,select,step,smoothstep,mix,normalize,positionLocal,normalLocal,normalViewGeometry} from 'three/tsl';
import {live,footprint,reliefNormal,surfaceLayer,noise2} from './render/surface-nodes.js';
const paintHash=Fn(([p])=>fract(sin(dot(p,vec2(127.1,311.7))).mul(43758.5453)));
import * as THREE from 'three';
import {geometryAttribute} from './render/terrain-sampling.js';

/** Enhance the admitted sedan atlas in place: keep its paint, dirt, normal and
 * metal/rough maps. One shared body material, no mesh split or extra draw call. */
export function createVehicleFinish(source){
 const material=new MeshPhysicalNodeMaterial();
 THREE.MeshStandardMaterial.prototype.copy.call(material,source);
 material.defines={STANDARD:'',PHYSICAL:''};
 material.name='Original weathered sedan paint';material.envMapIntensity=1.18;
 material.clearcoat=.35;material.clearcoatRoughness=.23;
 const wet={value:0},clock={value:0};
 const wetNode=live(wet),seconds=live(clock);
 const panelNormal=abs(normalLocal),panelUV=select(panelNormal.y.greaterThan(.65),positionLocal.xz,select(panelNormal.x.greaterThan(panelNormal.z),positionLocal.zy,positionLocal.xy));
 const q=panelUV.mul(72),cell=floor(q),seed=paintHash(cell);
 const beadP=fract(q).sub(.5).sub(vec2(paintHash(cell.add(7)),paintHash(cell.add(19))).sub(.5).mul(.55));
 const radius=seed.mul(seed).mul(.15).add(.045),aa=float(1).sub(smoothstep(.35,.95,footprint(q)));
 const beads=max(0,float(1).sub(dot(beadP,beadP).div(radius.mul(radius)))).pow(2).mul(step(.38,seed)).mul(aa);
 const runSeed=paintHash(vec2(floor(panelUV.x.mul(21)),7));
 const runoff=max(0,float(1).sub(abs(fract(panelUV.x.mul(21).add(runSeed.mul(.4))).sub(.5)).mul(2))).pow(18)
   .mul(sin(panelUV.y.mul(13).add(runSeed.mul(71)).add(seconds.mul(.23))).mul(.5).add(.5)).mul(float(1).sub(panelNormal.y)).mul(step(.72,runSeed));
 const patina=noise2(panelUV.mul(.83).add(29)),oxidation=smoothstep(.40,.82,patina);
 const grit=noise2(panelUV.mul(115)),resolved=float(1).sub(smoothstep(.015,.045,footprint(panelUV)));
 surfaceLayer(material,'vehicle-finish',40,s=>{
   const mask=smoothstep(.060,.195,dot(s.color,vec3(.2126,.7152,.0722))).mul(float(1).sub(smoothstep(.68,.98,s.metalness)));
   const sillDirt=float(1).sub(smoothstep(.34,.92,positionLocal.y));
   // Metre-scaled deposits stay on the actual body panels. Retain the imported
   // atlas and avoid applying paint weathering to tyres, trim or exposed metal.
   const dirt=sillDirt.mul(noise2(panelUV.mul(vec2(2.4,18))).mul(.55).add(.25));
   const height=beads.mul(.00038).add(runoff.mul(.00012)).mul(wetNode).add(grit.sub(.5).mul(.00014).mul(resolved)).mul(mask),wetNormal=reliefNormal(s.normal,height);
   // Old ivory fleet enamel, with a slightly warmer tint on oxidised steel.
   // Keep the dark cabin, rubbers, rust, chrome and gauge lettering intact.
   const body=max(smoothstep(.73,.83,abs(positionLocal.x)),smoothstep(.93,1.4,abs(positionLocal.z)));
   const exterior=max(body,smoothstep(1.25,1.36,positionLocal.y));
   const paint=mask.mul(exterior);
   const enamel=mix(vec3(1.12,1.105,1.055),vec3(1.16,1.105,.975),oxidation);
   const base=s.color.mul(mix(vec3(1),enamel,paint)).mul(float(1).sub(mask.mul(dirt.mul(.35).add(oxidation.mul(.12)))));
   // A single per-vertex wear field on the impacted shell. The gear lever,
   // wipers and steering wheel use this finish too and stay untouched.
   const wear=geometryAttribute('impactWear','float',float(0));
   // Stretch the abrasion along the length of a panel. The paint darkens
   // at a fold and wears through only at a few high spots.
   const rub=noise2(panelUV.mul(vec2(4.6,46)).add(patina.mul(3)));
   const cut=wear.mul(rub.mul(.61).add(.58).add(grit.sub(.5).mul(.17).mul(resolved)));
   const chips=smoothstep(.76,1.05,cut);
   const steel=mix(vec3(.021,.018,.014),vec3(.14,.126,.109),smoothstep(.98,1.18,cut));
   const bruised=base.mul(float(1).sub(smoothstep(.22,1,cut).mul(.49)));
   return {color:mix(bruised,steel,chips),metalness:mix(s.metalness,.57,chips),
     normal:normalize(mix(s.normal,wetNormal,.45)),roughness:mix(s.roughness,max(.28,s.roughness.mul(.75)),mask.mul(wetNode).mul(float(1).sub(sillDirt.mul(.7)))).add(oxidation.mul(mask).mul(.08)).clamp(0,1),
     clearcoat:paint.mul(float(1).sub(chips)).mul(wetNode.mul(.51).add(.25)).mul(float(1).sub(sillDirt.mul(.75))),
     clearcoatRoughness:mix(.26,.11,wetNode).add(sillDirt.mul(.18)).add(patina.mul(.06)).add(beads.mul(.055)),clearcoatNormal:normalize(mix(wetNormal,normalViewGeometry,.15))};
 });
 return {material,update(weather){wet.value=THREE.MathUtils.clamp(weather.wetness||0,0,1)*(1-(weather.snowBlend||0));clock.value=weather.elapsed||0;}};
}

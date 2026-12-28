import {vec2, vec3, float, positionWorld, normalWorldGeometry, normalViewGeometry, abs, max, min, fract, dot, normalize, mix, smoothstep, select} from 'three/tsl';
import {surfaceLayer,applySnow,applyStructuralSampling,live,noise2,footprint,reliefNormal,projectedUV,surfaceSampler} from './surface-nodes.js';
import {geometryAttribute} from './terrain-sampling.js';

/** Preserve the existing metre-scaled slab joints, deposits and wet aggregate. */
export function configurePavement(m,kind,u){
 const tileSize=m.userData.metresPerTile??(m.userData.scannedPavement?3:4);
 const concrete=kind==='concrete',p=concrete?projectedUV():positionWorld.xz,up=smoothstep(.65,.93,normalWorldGeometry.y),span=geometryAttribute('pavingSpan','vec2',vec2(0)),wet=live(u.surfaceWetness);
 const age=noise2(p.mul(.24)),damp=smoothstep(.4,.8,noise2(p.mul(.53).add(41))),pixel=footprint(p),fineAA=float(1).sub(smoothstep(.015,.085,pixel)),mesoAA=float(1).sub(smoothstep(.04,.18,pixel)),grain=noise2(p.mul(41.3)),meso=noise2(p.mul(23.4));
 let water=smoothstep(.66,.86,noise2(p.mul(.42).add(vec2(meso.mul(.3),13.7)))).mul(smoothstep(.4,.95,wet)),joint=float(0),rift=float(0),moss=float(0),deposits=float(0),organic=float(0);
 if(concrete){
  const worn=p.add(vec2(noise2(p.mul(.91)),noise2(p.mul(.83).add(16))).mul(.035)),slab=fract(worn.div(vec2(1.25,1.7))),seam=min(slab,float(1).sub(slab)).mul(vec2(1.25,1.7)),distance=min(seam.x,seam.y),chip=smoothstep(.48,.78,noise2(p.mul(5.2))).mul(.052).add(.018);
  joint=float(1).sub(smoothstep(.004,chip,distance)).mul(up);
  const fracture=abs(fract(dot(p,vec2(.63,.21)).add(noise2(p.mul(.74)).mul(.19))).sub(.5));
  rift=float(1).sub(smoothstep(.002,.020,fracture)).mul(smoothstep(.40,.62,noise2(p.mul(.31).add(74)))).mul(up);
  moss=float(1).sub(smoothstep(.015,age.mul(.14).add(.11),distance)).mul(smoothstep(.44,.70,noise2(p.mul(.77).add(21)))).mul(up);
  moss=max(moss,smoothstep(.42,.66,noise2(p.mul(.37))).mul(smoothstep(.30,.60,age)).mul(.78).mul(up));
  deposits=smoothstep(.39,.67,noise2(p.mul(.53).add(vec2(61,17)))).mul(age.mul(.65).add(.35)).mul(up);
  // Dark silt spreads out from broken joints into the low parts of the
  // walkway. Use the same degree of neglect for reflection and snow.
  const crust=smoothstep(.36,.66,age.mul(.35).add(damp.mul(.25)).add(meso.mul(.24)).add(chip.mul(3.2)));
  deposits=max(deposits,crust.mul(up));
  organic=smoothstep(.12,.62,max(moss,deposits.mul(.9)));water=water.mul(float(1).sub(organic.mul(.94)));
 }
 const edge=select(span.y.greaterThan(.01),float(1).sub(smoothstep(.015,noise2(p.mul(3.1)).mul(.16).add(.20),min(span.x,span.y.sub(span.x)))),0),dirt=edge.mul(noise2(p.mul(1.1)).mul(.42).add(.22));
 const height=joint.mul(-.005).sub(rift.mul(.006)).add(moss.mul(.002)).add(deposits.mul(.003)).add(meso.sub(.5).mul(.0009).mul(mesoAA)).add(grain.sub(.5).mul(.0012).mul(fineAA));
 // All channels share the same de-tiling field. Concrete beams and wall faces
 // use their dominant plane rather than a constant-in-height XZ stripe.
 const read=surfaceSampler(positionWorld,tileSize,normalWorldGeometry,!concrete);
 applyStructuralSampling(m,{read});
 surfaceLayer(m,'pavement-weather',22,s=>{
  let color=s.color.mul(mix(.74,1.12,age)).mul(float(1).sub(joint.mul(.38))).mul(float(1).add(meso.sub(.5).mul(.14).mul(mesoAA)).add(grain.sub(.5).mul(.18).mul(fineAA))).mul(float(1).sub(rift.mul(.66)));
  color=mix(color,color.mul(vec3(.31,.40,.21)),moss.mul(.74));color=mix(color,color.mul(vec3(.28,.235,.175)),deposits.mul(.78));color=mix(color,vec3(.075,.09,.052),joint.mul(smoothstep(.5,.85,age)).mul(.33));color=mix(color,color.mul(vec3(.35,.38,.25)),dirt).mul(float(1).sub(wet.mul(damp.mul(.19).add(.10))));
  if(concrete)color=color.mul(mix(vec3(1),mix(vec3(.61,.57,.44),vec3(.29,.25,.16),organic),up));
  let rough=s.roughness.add(meso.sub(.5).mul(.16).mul(mesoAA)).add(grain.sub(.5).mul(.12).mul(fineAA)).clamp(.48,1);rough=mix(rough,meso.mul(.08).add(.15),water);rough=mix(rough,max(rough,.84),edge);if(concrete)rough=mix(rough,max(rough,meso.mul(.06).add(.90)),organic);
  // Keep scanned crack relief on top of aggregate normal maps. Three's
  // default normal input selects one map, while the original pavement used both.
  const crackHeight=m.normalMap&&m.bumpMap?read(m.bumpMap).r.mul(m.bumpScale):float(0);
  const normal=reliefNormal(s.normal,height.add(crackHeight).mul(float(1).sub(water.mul(.65))));
  return {color,roughness:rough,normal,clearcoat:s.clearcoat.mul(wet).mul(mix(.18,.70,water)).mul(float(1).sub(organic.mul(.98))),clearcoatRoughness:mix(mix(meso.sub(.5).mul(.16).mul(mesoAA).add(.34),meso.mul(.07).add(.15),water).clamp(.13,.52),.68,organic),clearcoatNormal:normalize(mix(normal,normalViewGeometry,water.mul(.25)))};
 });
 if(u.surfaceSnow)applySnow(m,u.surfaceSnow,concrete?{hold:age.mul(.62).add(.48).sub(deposits.mul(.42)).sub(moss.mul(.14)).clamp(.38,1),color:vec3(.72,.75,.74).mul(mix(.82,1,age))}:{});
}

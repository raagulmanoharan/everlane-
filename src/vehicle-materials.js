import {MeshPhysicalNodeMaterial} from './render/materials.js';

import {Fn,vec2,vec3,vec4,float,fract,floor,sin,dot,abs,max,select,step,smoothstep,mix,normalize,positionLocal,normalLocal,normalViewGeometry,modelViewMatrix} from 'three/tsl';
import {live,footprint,reliefNormal,surfaceLayer,noise2} from './render/surface-nodes.js';
const paintHash=Fn(([p])=>fract(sin(dot(p,vec2(127.1,311.7))).mul(43758.5453)));
import * as THREE from 'three';
import {geometryAttribute} from './render/terrain-sampling.js';

/** Enhance the admitted sedan atlas in place: keep its paint, dirt, normal and
 * metal/rough maps. One shared body material, no mesh split or extra draw call. */
export function createVehicleFinish(source,coachwork){
 const material=new MeshPhysicalNodeMaterial();
 THREE.MeshStandardMaterial.prototype.copy.call(material,source);
 material.defines={STANDARD:'',PHYSICAL:''};
 material.name='Original weathered sedan paint';material.envMapIntensity=.89;
 material.clearcoat=.16;material.clearcoatRoughness=.38;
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
   const enamel=mix(vec3(1.19,1.164,1.084),vec3(1.21,1.152,.993),oxidation);
   // Rain carries deposits down the rear return and away from the
   // boot seal. Avoid colouring the glass, brightwork or number plate.
   const rear=smoothstep(1.32,1.98,positionLocal.z).mul(paint);
   const trail=smoothstep(.36,.75,noise2(positionLocal.xy.mul(vec2(26,2.6)).add(patina.mul(.49))));
   const runoffFilm=rear.mul(trail).mul(float(1).sub(panelNormal.y.mul(.76))).mul(smoothstep(.55,.91,positionLocal.y));
   const ageing=vec3(1).sub(vec3(.22,.286,.36).mul(runoffFilm));
   const base=s.color.mul(mix(vec3(1),enamel,paint)).mul(ageing).mul(float(1).sub(mask.mul(dirt.mul(.35).add(oxidation.mul(.12)))));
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
   // A continuous lacquer lobe on the intact shell. Keep broad highlights
   // over the dirtier lower panels and resolve rain on the thin top coat.
   const intact=paint.mul(float(1).sub(chips)).mul(float(1).sub(sillDirt.mul(.77)));
   // Oxidised fleet enamel retains water in uneven films. Even in rain
   // enough diffuse pigment must remain visible for the colour to read.
   const film=wetNode.mul(float(1).sub(oxidation.mul(.32)));
   // Water holds on upward facing skins and drains off the returns.
   // Let the sky turn the roof without brightening the vertical panels.
   const held=smoothstep(.64,.96,normalLocal.y).mul(film);
   const coat=intact.mul(film.mul(.23).add(.12).add(held.mul(.115)))
     .mul(float(1).sub(oxidation.mul(.31)));
   // Pressed roof and boot skins have a slight crown across their width.
   // Bend the lacquer reflection in panel space without deforming the car.
   const crown=smoothstep(.66,.97,normalLocal.y).mul(intact);
   const x=positionLocal.x,y=positionLocal.y,z=positionLocal.z,lateral=abs(x);
   const deck=smoothstep(1.66,1.78,z).mul(smoothstep(.80,.92,y));
   const flank=smoothstep(.55,.79,lateral);
   const spine=float(1).sub(smoothstep(.004,.038,lateral));
   const ridge=smoothstep(-.013,.013,x).sub(.5).mul(spine.mul(.41).add(.047));
   const roll=smoothstep(1.76,2.35,z).mul(.183).sub(.104);
   const curvature=vec3(x.mul(flank.mul(.25).add(.265)).add(ridge.mul(deck)),0,
     mix(z.mul(.038),roll,deck)).mul(crown);
   // The return is inset 18 mm from the shut line. Resolve a dark seal
   // and its rolled lip separately on the measured boot skin.
   const gap=lateral.sub(.768),lip=lateral.sub(.75);
   const fw=footprint(x).max(.001);
   const profile=d=>float(1).sub(smoothstep(.002,fw.mul(.96).add(.005),abs(d)))
     .mul(float(.014).div(fw).min(1));
   const joint=deck.mul(intact).mul(profile(gap.mul(.72)));
   const bevel=deck.mul(crown).mul(profile(lip));
   // Long, shallow irregularities in pressed metal break up a broad
   // reflection. Patina is locked to the same metres as the paint.
   const crownUV=curvature.add(vec3(patina.sub(.5),0,oxidation.sub(.5)).mul(crown.mul(.055)));
   const coatNormal=normalize(mix(wetNormal,normalViewGeometry,.43).add(modelViewMatrix.mul(vec4(crownUV,0)).xyz));
   const swage=deck.mul(crown).mul(spine).mul(.105);
   // The return faces the dark road. Preserve the skylit rolled lip as
   // the panel turns down without adding a bright rim to the silhouette.
   const turn=deck.mul(intact).mul(float(1).sub(panelNormal.y)).mul(smoothstep(2.09,2.30,z));
   const reveal=float(1).sub(joint.mul(.93)).add(bevel.mul(.22)).add(swage).mul(float(1).sub(turn.mul(.18)));
   // Light grazes the top of the rubber moulding. The number
   // plate, lamps and lower valance lie outside this strip.
   const moulding=smoothstep(2.36,2.425,z).mul(smoothstep(.46,.52,y))
     .mul(float(1).sub(smoothstep(.617,.643,y)));
   const trim=moulding.mul(wetNode).mul(float(1).sub(chips));
   let diffuse=mix(bruised,steel,chips).mul(reveal);
   if(coachwork){
     const {light,weight,edge}=coachwork.sample(coatNormal,true);
     // A weak, broad local reflection on aged paint. The physical BRDF
     // already supplies the sky lobe. Reserve sharp glints for the glass.
     const f=weight.mul(coat).mul(mix(film.mul(.13).add(.34).add(held.mul(.105)),.89,edge))
       .mul(float(1).sub(joint.mul(.95))).add(trim.mul(weight).mul(.046));
     // The environment already supplies broad IBL. Replace a fraction of
     // the diffuse return with local radiance before tone mapping.
     diffuse=diffuse.mul(float(1).sub(f));
     material.emissiveNode=light.mul(f).mul(float(1).add(bevel.mul(.18)).add(beads.mul(film)));
   }
   const roughness=mix(s.roughness,mix(.50,.335,film).add(oxidation.mul(.115)).add(s.roughness.mul(.13)),intact);
   return {color:diffuse,metalness:mix(s.metalness,.57,chips),
     normal:normalize(mix(wetNormal,coatNormal,crown.mul(.67))),roughness:mix(roughness,.51,trim),
     clearcoat:coat,clearcoatRoughness:mix(.36,.224,film).sub(held.mul(.034)).add(sillDirt.mul(.18)).add(patina.mul(.082)).add(beads.mul(.055)),clearcoatNormal:coatNormal};
 });
 return {material,update(weather){wet.value=THREE.MathUtils.clamp(weather.wetness||0,0,1)*(1-(weather.snowBlend||0));clock.value=weather.elapsed||0;}};
}

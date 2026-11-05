// Campus surface treatment follows the inspected 2026-11-01 ImageGen concept
// exec-88d6ab24-cb7c-475a-9a42-90fa76e0cd10.png. This changes the real materials;
// it neither projects a concept image nor allocates another texture/pass.
const profiles={
 concrete:{stone:1,metal:0,paint:0,grain:.0021},
 plaster:{stone:1,metal:0,paint:0,grain:.0014},
 steel:{stone:0,metal:1,paint:0,grain:.0011},
 galvanized:{stone:0,metal:1,paint:0,grain:.0008},
 copper:{stone:0,metal:1,paint:0,grain:.0009},
 dark:{stone:0,metal:.45,paint:0,grain:.0008},
 paint:{stone:0,metal:1,paint:1,grain:.0011},
 gravel:{stone:.7,metal:0,paint:0,grain:.0015},
};
const number=n=>Number(n).toFixed(5);

/** Shared mapped materials otherwise skip the world's untextured patina path.
 * Weather in site-local metres: stains follow gravity, damp belongs at the
 * foot of a wall and an instance does not change wear when it moves/rotates.
 * Install after snow so these inserted color/roughness changes precede snow's
 * final covering. Existing albedo/bump samples and resource ownership survive.
 */
export function configureAuthoredWeathering(material,kind,wetnessUniform){
 const profile=profiles[kind];
 if(!profile)throw new Error(`Unknown authored weathering profile: ${kind}`);
 if(material.userData.authoredWeathering){
  if(material.userData.authoredWeathering!==kind)throw new Error('Authored weathering profile already configured');
  return;
 }
 material.userData.authoredWeathering=kind;
 const previous=material.onBeforeCompile,cache=material.customProgramCacheKey.bind(material);
 const sharedWetness=wetnessUniform||{value:0};
 material.onBeforeCompile=shader=>{
  previous.call(material,shader);
  shader.uniforms.authoredWetness=sharedWetness;
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\nvarying vec3 vAuthoredSurface;varying vec3 vAuthoredWorld;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    vAuthoredSurface=position;
    vec4 authoredPosition=vec4(position,1.);
    #ifdef USE_INSTANCING
    authoredPosition=instanceMatrix*authoredPosition;
    #endif
    vAuthoredWorld=(modelMatrix*authoredPosition).xyz;`);
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>',`#include <common>
varying vec3 vAuthoredSurface;varying vec3 vAuthoredWorld;
uniform float authoredWetness;
float authoredHash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float authoredNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(authoredHash(i),authoredHash(i+vec2(1.,0.)),f.x),
            mix(authoredHash(i+vec2(0.,1.)),authoredHash(i+vec2(1.)),f.x),f.y);
}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
 // Retain the existing stone's aggregate without painting every surface as
 // masonry. Broad stains, narrow runoff and small chips have separate scales.
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuse,.48);
 vec3 authoredFace=abs(cross(dFdx(vAuthoredSurface),dFdy(vAuthoredSurface)));
 float authoredWall=1.-authoredFace.y/max(length(authoredFace),1.e-8);
 float authoredU=dot(vAuthoredSurface.xz,vec2(.8137,.5812));
 vec2 authoredP=mix(vAuthoredSurface.xz,vec2(authoredU,vAuthoredSurface.y),authoredWall);
 float authoredFootprint=max(length(dFdx(authoredP)),length(dFdy(authoredP)));
 float authoredChipAA=1.-smoothstep(.08,.38,authoredFootprint);
 float authoredGrainAA=1.-smoothstep(.014,.065,authoredFootprint);
 float authoredBlotch=authoredNoise(authoredP*.23+vec2(13.7,41.1));
 float authoredExposure=authoredNoise((vAuthoredWorld.xz+vAuthoredWorld.y*vec2(.71,.49))*.052+vec2(61.,17.));
 float authoredChips=authoredNoise(authoredP*4.1+vec2(23.9,7.4));
 float authoredGrain=authoredNoise(authoredP*28.3+vec2(7.2,53.6));
 float authoredRunoff=authoredNoise(vec2(authoredU*3.2,vAuthoredSurface.y*.075)+vec2(51.8,9.3));
 float authoredDrip=smoothstep(.43,.78,authoredRunoff)*authoredWall*(.3+.7*authoredExposure);
 float authoredDamp=(1.-smoothstep(.20,2.4,vAuthoredSurface.y))*authoredWall*(.5+.5*authoredBlotch);
 float authoredPit=smoothstep(.63,.86,authoredChips)*authoredChipAA;
 // Oxidation grows in small patches and long fastener/runoff tracks. Its
 // dielectric response breaks the smooth metal sheen as well as its color.
 float authoredRust=smoothstep(.57,.81,authoredRunoff*.80+authoredBlotch*.20)*${number(profile.metal)};
 float authoredPaintLoss=smoothstep(.73,.89,authoredChips)*smoothstep(.42,.72,authoredBlotch)*authoredChipAA*${number(profile.paint)};
 float authoredSpall=smoothstep(.59,.80,authoredBlotch*.5+authoredChips*.5)*authoredChipAA*${number(profile.stone)};
 float authoredAge=.93+(authoredBlotch-.5)*.15+(authoredExposure-.5)*.23-authoredDrip*.29-authoredDamp*.15-authoredSpall*.16;
 diffuseColor.rgb*=authoredAge+(authoredGrain-.5)*.12*authoredGrainAA;
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.67,.76,.61),authoredDamp*.32*${number(profile.stone)});
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.057,.026),min(.86,authoredRust*.72+authoredPaintLoss*.46));
 // Chalky exposed mineral/paint contrasts with the dark damp streaks. Keep it
 // restrained: the reference is old architecture, not a camouflage texture.
 float authoredChalk=smoothstep(.67,.88,authoredBlotch)*(1.-authoredDrip)*${number(profile.stone)};
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.41,.35),authoredChalk*.14);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.89,.91,.87),authoredWetness*.14*(.35+authoredDamp));
 float authoredRelief=((authoredGrain-.5)*${number(profile.grain)}*authoredGrainAA-authoredPit*.0012-authoredSpall*.0022+authoredPaintLoss*.0015);
`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 roughnessFactor=clamp(roughnessFactor+(authoredBlotch-.5)*.16+authoredPit*.13+authoredRust*.25+authoredPaintLoss*.14+authoredSpall*.12,.48,1.);
`)
   .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
 metalnessFactor*=1.-min(.88,authoredRust*.78+authoredPaintLoss*.62);
`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 #ifndef FLAT_SHADED
 // Combine shallow pitting with the existing bump instead of replacing it.
 // Pixel-footprint filtering removes fine relief before it can shimmer.
 vec3 authoredDx=dFdx(-vViewPosition),authoredDy=dFdy(-vViewPosition);
 vec3 authoredR1=cross(authoredDy,normal),authoredR2=cross(normal,authoredDx);
 float authoredDet=dot(authoredDx,authoredR1);
 vec3 authoredPerturbed=abs(authoredDet)*normal-sign(authoredDet)*(dFdx(authoredRelief)*authoredR1+dFdy(authoredRelief)*authoredR2);
 if(dot(authoredPerturbed,authoredPerturbed)>1.e-12)normal=normalize(authoredPerturbed);
 #endif
`);
 };
 material.customProgramCacheKey=()=>`${cache()}:authored-weathering-v3:${kind}`;
 material.needsUpdate=true;
}

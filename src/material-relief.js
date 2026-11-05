// Metre-scaled relief for hard surfaces. Keeps existing artwork/UVs and native
// normal/bump maps; all materials reuse noise ALU rather than new texture sets.
const profiles={
 plaster:{grain:.0020,pit:.0035,stain:.16,wood:0,metal:0,print:0},
 masonry:{grain:.0038,pit:.009,stain:.19,wood:0,metal:0,print:0},
 wood:{grain:.0020,pit:.003,stain:.14,wood:1,metal:0,print:0},
 metal:{grain:.0003,pit:.0007,stain:.07,wood:0,metal:1,print:0},
 print:{grain:.00045,pit:.0007,stain:.06,wood:0,metal:0,print:1},
};
export const MATERIAL_RELIEF_KINDS=Object.freeze(Object.keys(profiles));
export function configureMaterialRelief(material,kind,wetness={value:0}){
 const p=profiles[kind];if(!p)throw Error('Unknown relief profile: '+kind);
 if(material.userData.surfaceRelief)return material;
 material.userData.surfaceRelief=kind;material.defines={...material.defines,MATERIAL_RELIEF:1};
 const before=material.onBeforeCompile,cache=material.customProgramCacheKey();
 material.onBeforeCompile=shader=>{
  before.call(material,shader);shader.uniforms.reliefWetness=wetness;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vReliefWorld;varying float vReliefBase;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 reliefPosition=vec4(position,1.);
    #ifdef USE_INSTANCING
    reliefPosition=instanceMatrix*reliefPosition;
    #endif
    vReliefWorld=(modelMatrix*reliefPosition).xyz;vReliefBase=reliefPosition.y;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 vReliefWorld;varying float vReliefBase;uniform float reliefWetness;
   float reliefHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float reliefNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(reliefHash(i),reliefHash(i+vec2(1.,0.)),f.x),mix(reliefHash(i+vec2(0.,1.)),reliefHash(i+1.),f.x),f.y);}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec3 reliefFace=abs(cross(dFdx(vReliefWorld),dFdy(vReliefWorld)));
    vec2 reliefP=reliefFace.y>max(reliefFace.x,reliefFace.z)?vReliefWorld.xz:reliefFace.x>reliefFace.z?vReliefWorld.zy:vReliefWorld.xy;
    float reliefWall=1.-reliefFace.y/max(length(reliefFace),.000001);
    float reliefFootprint=max(length(dFdx(reliefP)),length(dFdy(reliefP)));
    float reliefFineAA=1.-smoothstep(.012,.07,reliefFootprint),reliefMesoAA=1.-smoothstep(.05,.26,reliefFootprint);
    float reliefGrain=reliefNoise(reliefP*37.3+17.2),reliefPits=reliefNoise(reliefP*8.7+5.4);
    float reliefBlotch=reliefNoise(reliefP*.43+31.6);
    // Wear spans several bays instead of repeating one small mottled field in
    // every panel. World coordinates keep neighbouring batches continuous.
    float reliefExposure=reliefNoise(reliefP*.057+vec2(7.1,49.3));
    float reliefRunoff=reliefNoise(vec2(reliefP.x*1.27+reliefExposure*.6,reliefP.y*.071)+vec2(23.,61.));
    float reliefStain=smoothstep(.43,.79,reliefRunoff)*reliefWall*(.30+.70*reliefExposure);
    float reliefDamp=(1.-smoothstep(.12,.55+reliefExposure*1.75,max(0.,vReliefBase)))*reliefWall*smoothstep(.27,.72,reliefExposure);
    float reliefLoss=smoothstep(.56,.78,reliefBlotch)*smoothstep(.58,.82,reliefPits)*reliefMesoAA;
    float reliefFibres=${p.wood?'reliefNoise(vec2(reliefP.x*58.+sin(reliefP.y*2.1)*.6,reliefP.y*2.3))':'0.'};
    float reliefHeight=(reliefGrain-.5)*${p.grain.toFixed(5)}*reliefFineAA
      -smoothstep(.55,.83,reliefPits)*${p.pit.toFixed(5)}*reliefMesoAA
      ${p.wood?'+(reliefFibres-.5)*.004*reliefFineAA':''};
    reliefHeight*=.45+.55*reliefBlotch;
    // Printed colour never becomes height: lettering stays legible and flat.
    diffuseColor.rgb*=1.+(reliefGrain-.5)*${p.print?'.04':'.12'}*reliefFineAA+(reliefBlotch-.5)*.08-reliefStain*${p.stain.toFixed(3)};
    ${p.print?'':`diffuseColor.rgb*=.98+(reliefExposure-.5)*.26-reliefStain*.10-reliefDamp*.19;`}
    ${p.print?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.32,.27),reliefLoss*.14);':''}
    ${p.metal?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.06,.035),reliefLoss*.24);':''}
    ${p.wood?'diffuseColor.rgb*=.96+(reliefFibres-.5)*.18*reliefFineAA;':''}
    diffuseColor.rgb*=1.-reliefWetness*${p.metal||p.print?'.035':'.10'}*(.5+reliefBlotch*.5);`)
   .replace(/#include <roughnessmap_fragment>|\/\* structural:roughnessmap_fragment \*\//,match=>`${match}
    roughnessFactor=clamp(roughnessFactor+(reliefPits-.5)*.17*reliefMesoAA+reliefLoss*.12-reliefWetness*.07+(reliefExposure-.5)*.08,.22,1.);`)
   .replace(/#include <normal_fragment_maps>|\/\* structural:normal_fragment_maps \*\//,match=>`${match}
    #ifndef FLAT_SHADED
    vec3 reliefDx=dFdx(-vViewPosition),reliefDy=dFdy(-vViewPosition),reliefR1=cross(reliefDy,normal),reliefR2=cross(normal,reliefDx);
    float reliefDet=dot(reliefDx,reliefR1);
    vec3 reliefN=abs(reliefDet)*normal-sign(reliefDet)*(dFdx(reliefHeight)*reliefR1+dFdy(reliefHeight)*reliefR2);
    if(dot(reliefN,reliefN)>1.e-12)normal=normalize(reliefN);
    #endif`);
 };
 material.customProgramCacheKey=()=>`${cache}:surface-relief-v2:${kind}`;material.needsUpdate=true;return material;
}

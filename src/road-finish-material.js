import * as THREE from 'three';

/** Reuse the scanned asphalt/soil maps and weather uniforms. One extra shared
 * material only for worn road tails and muddy pull-offs, no texture generation. */
export function createRoadFinishMaterial(world){
 const source=world.branchMaterial||world.roadMaterial||world.pavements.asphalt,material=source.clone(),compile=source.onBeforeCompile;
 material.onBeforeCompile=shader=>{
  compile.call(source,shader);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 roadFinish;varying vec2 vRoadFinish;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRoadFinish=roadFinish;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vRoadFinish;')
   .replace('diffuseColor.rgb*=road;',`
    float finishMud=clamp(vRoadFinish.x,0.,1.);
    finishMud=smoothstep(0.,1.,finishMud+(wetNoise(p*2.4)-.5)*.6*finishMud*(1.-finishMud));
    float finishCoverage=clamp(vRoadFinish.y,0.,1.);
    finishCoverage=smoothstep(0.,1.,finishCoverage+(wetNoise(p*3.1+71.)-.5)*1.4*finishCoverage*(1.-finishCoverage));
    float finishPixel=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(finishCoverage<=finishPixel)discard;
    vec3 mud=grit*vec3(.55,.52,.46)*(.72+wetNoise(p*.72)*.28)*(1.-surfaceWetness*.32);
    mud=mix(mud,vec3(.76,.80,.80),slush*.75);
    diffuseColor.rgb*=mix(road,mud,finishMud);`)
   .replace('roughnessFactor=mix(roughnessFactor,.95,slush);',`roughnessFactor=mix(roughnessFactor,.95,slush);
    roughnessFactor=mix(roughnessFactor,.87-surfaceWetness*.42+wetNoise(p*4.3)*.08,finishMud*(1.-slush));`);
 };
 material.customProgramCacheKey=()=>source.customProgramCacheKey()+':mud-terminal-v1';
 return material;
}

/** Ground-following irregular fan; the outside ring fades into existing soil.
 * Bounds fit the existing pull-off reservation and retain its driving access. */
export function createMuddyPullOff(world,x,z,width,depth,ox=0,oz=0,angle=0){
 const positions=[],uv=[],finish=[],indices=[],segments=24,rings=4;
 const push=(px,pz,coverage)=>{positions.push(px-ox,world.groundHeightAt(px,pz)+.025,pz-oz);uv.push(px/3.8,pz/3.8);finish.push(1,coverage);};
 push(x,z,1);
 for(let ring=1;ring<=rings;ring++)for(let i=0;i<segments;i++){
  const a=i/segments*Math.PI*2,t=ring/rings,r=(.91+.05*Math.sin(a*3+x*.07)+.04*Math.sin(a*7+z*.09))*t;
  const dx=Math.cos(a)*width/2*r,dz=Math.sin(a)*depth/2*r;
  push(x+dx*Math.cos(angle)+dz*Math.sin(angle),z-dx*Math.sin(angle)+dz*Math.cos(angle),ring===rings?0:ring===rings-1?.85:1);
 }
 for(let i=0;i<segments;i++)indices.push(0,1+(i+1)%segments,1+i);
 for(let ring=1;ring<rings;ring++)for(let i=0;i<segments;i++){
  const a=1+(ring-1)*segments+i,b=1+(ring-1)*segments+(i+1)%segments,c=a+segments,d=b+segments;
  indices.push(a,b,c,b,d,c);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('roadFinish',new THREE.Float32BufferAttribute(finish,2));g.setIndex(indices);g.computeVertexNormals();return g;
}

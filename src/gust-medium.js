import * as THREE from 'three';

export function gustUniforms(){return {gustGround:{value:null},gustRegion:{value:new THREE.Vector4()},gustFlow:{value:new THREE.Vector2()},gustAmounts:{value:new THREE.Vector2()}};}

// Used in the existing depth-clipped, quarter-resolution fog pass. No additional
// ray march, render target, shadow map, or animated noise texture is introduced.
export const gustMediumGLSL=/* glsl */`
uniform sampler2D gustGround;
uniform vec4 gustRegion;
uniform vec2 gustFlow,gustAmounts;
vec4 gustSurface(vec2 p){
  vec2 uv=(p-gustRegion.xy)/max(gustRegion.z,1.);
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec4(0.);
  vec4 ground=texture2D(gustGround,uv);
  ground.r/=max(ground.a,.001);
  return ground;
}
float gustMedium(vec3 p,vec3 eye,float bank){
  if(gustAmounts.x+gustAmounts.y<.0001)return 0.;
  vec2 center=gustRegion.xy+gustRegion.z*.5;
  float edge=1.-smoothstep(22.,36.,length(p.xz-center));
  if(edge<.001)return 0.;
  vec4 ground=gustSurface(p.xz);
  float h=p.y-ground.r;
  if(h<-.3||h>4.)return 0.;
  vec4 source=gustSurface(p.xz-vec2(.916,.401)*7.);
  float outdoor=ground.b*smoothstep(.65,1.,ground.a);
  // Wide, broken ribbons with a low, soft vertical profile. Source masking
  // allows dust to drift off a shoulder onto the road without emitting asphalt.
  vec2 q=p.xz-gustFlow;
  float ribbon=.5+.5*sin(dot(q,vec2(.16,.29))+bank*5.5+h*1.7);
  float broken=smoothstep(.30,.88,ribbon)*(.55+.45*sin(q.x*.08-q.y*.10+bank*3.));
  float layer=smoothstep(-.12,.25,h)*exp(-max(h-.25,0.)/1.0);
  float amount=gustAmounts.x*max(ground.g,source.g*.85)*.075+gustAmounts.y*.0045;
  return amount*broken*layer*edge*outdoor*smoothstep(1.8,5.,distance(p,eye));
}
`;

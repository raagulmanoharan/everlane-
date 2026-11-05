// Coherent, advected gusts and a root-anchored bend. Time is real elapsed seconds:
// changing weather changes amplitude, NEVER elapsedTime * changingFrequency.
// See docs/art-direction/GRASS-WIND.md for research and motion evidence.
export const GRASS_WIND_GLSL = /* glsl */`
void grassWindFrame(vec3 root, mat3 frame, vec3 p,
    vec2 direction, float seconds, float strength,
    out vec3 offset, out mat3 normalFrame) {
  vec2 dir=direction/max(length(direction),.001);
  vec2 crosswind=vec2(-dir.y,dir.x);
  float along=dot(root.xz,dir),across=dot(root.xz,crosswind);
  // Broad 27–52 m fronts travel downwind. Nearby tufts share the same swell;
  // the crosswind modulation breaks up mechanical straight wave bands.
  float phase=along*.12-seconds*.65+.28*sin(across*.043-seconds*.17);
  float gust=.52+.30*sin(phase)+.18*sin(along*.23+across*.04-seconds*.37+1.7);
  float bend=clamp(strength,0.,.85)*gust;
  vec3 axisX=frame[0],axisY=frame[1],axisZ=frame[2];
  vec3 scale=max(vec3(length(axisX),length(axisY),length(axisZ)),vec3(.001));
  axisX/=scale.x;axisY/=scale.y;axisZ/=scale.z;
  // Convert the shared world wind to each randomly rotated, sloping tuft.
  // Account for X and Z scaling independently, preserving physical height.
  vec3 wind=vec3(dir.x,0.,dir.y);
  vec3 local=vec3(dot(axisX,wind)/scale.x,0.,dot(axisZ,wind)/scale.z)*scale.y;
  float tangentLength=length(vec2(dot(axisX,wind),dot(axisZ,wind)));
  float angle=bend*tangentLength;
  float h=clamp(p.y,0.,1.),h2=h*h,a2=angle*angle;
  // Taylor form of a circular arc: smooth curvature without stretching tips
  // sideways at fixed height. At the bounded <49 degree bend, error <0.001 m/m.
  offset=local*bend*h2*(.5-a2*h2/24.);
  offset.y=-a2*h*h2/6.+a2*a2*h*h2*h2/120.;
  vec3 derivative=local*bend*h*(1.-a2*h2/6.);
  derivative.y=1.-a2*h2/2.+a2*a2*h2*h2/24.;
  // A very small, slower tip flutter; no per-frame random values, no root slide.
  float flutter=sin(along*.79+across*.61-seconds*1.7)*strength*.018;
  vec3 side=vec3(crosswind.x,0.,crosswind.y);
  vec3 localSide=vec3(dot(axisX,side)/scale.x,0.,dot(axisZ,side)/scale.z)*scale.y;
  offset+=localSide*flutter*h*h2;
  derivative+=localSide*flutter*3.*h2;
  // Inverse transpose of the bend Jacobian, before Three applies instance scale.
  // Moving the silhouette without its normal made the old cards shimmer.
  float vertical=max(.5,derivative.y);
  normalFrame=mat3(vec3(1.,-derivative.x/vertical,0.),vec3(0.,1./vertical,0.),vec3(0.,-derivative.z/vertical,1.));
}
void grassWindDeform(vec3 root, mat3 frame, vec3 p, vec3 n,
    vec2 direction, float seconds, float strength,
    out vec3 offset, out vec3 bentNormal) {
  mat3 normalFrame;
  grassWindFrame(root,frame,p,direction,seconds,strength,offset,normalFrame);
  bentNormal=normalize(normalFrame*n);
}
`;

export function applyGrassWind(shader,uniforms,{snowNormal=false}={}){
  shader.uniforms.grassTime=uniforms.time;
  shader.uniforms.grassWindDirection=uniforms.windDirection;
  shader.uniforms.grassWindStrength=uniforms.windStrength;
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
    uniform float grassTime,grassWindStrength;
    uniform vec2 grassWindDirection;
    ${snowNormal?'attribute vec3 grassSnowNormal;':''}
    ${GRASS_WIND_GLSL}
  `).replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    mat4 grassTransform=modelMatrix;
    #ifdef USE_INSTANCING
      grassTransform*=instanceMatrix;
    #endif
    vec3 grassRoot=grassTransform[3].xyz;
    vec3 grassWindOffset,grassBentNormal;
    ${snowNormal?`mat3 grassNormalFrame;
    grassWindFrame(grassRoot,mat3(grassTransform),position,
      grassWindDirection,grassTime,grassWindStrength,grassWindOffset,grassNormalFrame);
    grassBentNormal=normalize(grassNormalFrame*objectNormal);
    vec3 grassBentSnowNormal=normalize(grassNormalFrame*grassSnowNormal);`:`grassWindDeform(grassRoot,mat3(grassTransform),position,objectNormal,
      grassWindDirection,grassTime,grassWindStrength,grassWindOffset,grassBentNormal);`}
    objectNormal=grassBentNormal;
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed+=grassWindOffset;
  `);
}

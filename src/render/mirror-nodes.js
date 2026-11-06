import {Fn,uv,vec2,vec3,vec4,float,texture,sin,cos,fract,floor,dot,step,max,abs,pow} from 'three/tsl';
export function mirrorSurface(map,width,height,wear){
  return Fn(()=>{
    const q=uv(),p=q.sub(.5),edge=pow(max(abs(p.x),abs(p.y)).mul(2),12);
    // Mirror mesh UVs are bottom-up; native render targets are top-down.
    const coord=vec2(float(1).sub(q.x),float(1).sub(q.y)).add(vec2(sin(q.y.mul(48)),cos(q.x.mul(37))).mul(.0004));
    const dust=step(.986,fract(sin(dot(floor(q.mul(vec2(width,height)).mul(1600)),vec2(127.1,311.7))).mul(43758.5453))).mul(wear);
    const scratch=pow(max(0,sin(q.x.mul(430).add(sin(q.y.mul(3))))),90).mul(.008);
    return vec4(texture(map,coord.clamp(.002,.998)).rgb.mul(vec3(.94,.985,.97)).mul(float(1).sub(edge.mul(.17)).sub(dust)).add(vec3(.13,.15,.14).mul(dust.add(scratch).add(edge.mul(.025)))),1);
  })();
}

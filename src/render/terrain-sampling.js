import {Fn, vec2, vec3, float, uint, ivec2, fract, floor, sin, dot, mix, smoothstep, abs, max, pow, normalize, texture, dFdx, dFdy, attribute} from 'three/tsl';
import {noise2,detailFade,reliefNormal,projectedNormal} from './surface-nodes.js';
export {reliefNormal,projectedNormal};

export function geometryAttribute(name,type,fallback){
  return Fn(([],builder)=>builder.geometry.hasAttribute(name)?attribute(name,type):fallback)();
}
export const surfaceHash=Fn(([p])=>fract(sin(dot(p,vec2(127.1,311.7))).mul(43758.5453)));
export const surfaceNoise=Fn(([p])=>{
  const i=floor(p),f=fract(p),s=f.mul(f).mul(float(3).sub(f.mul(2)));
  return mix(mix(surfaceHash(i),surfaceHash(i.add(vec2(1,0))),s.x),mix(surfaceHash(i.add(vec2(0,1))),surfaceHash(i.add(1)),s.x),s.y);
});
export const ecologyHash=Fn(([p])=>{
  const h=uint(p.x).mul(uint(374761393)).bitXor(uint(p.y).mul(uint(668265263))).toVar();
  h.assign(h.bitXor(h.shiftRight(uint(13))).mul(uint(1274126177)));
  h.assign(h.bitXor(h.shiftRight(uint(16))));
  return float(h.bitAnd(uint(16777215))).div(16777215);
});
export const ecologyNoise=Fn(([p])=>{
  const i=ivec2(floor(p)),f=fract(p),s=f.mul(f).mul(float(3).sub(f.mul(2)));
  return mix(mix(ecologyHash(i),ecologyHash(i.add(ivec2(1,0))),s.x),mix(ecologyHash(i.add(ivec2(0,1))),ecologyHash(i.add(ivec2(1,1))),s.x),s.y);
});
export function ecologyFields(seed){
  return {
    meadowPatch:p=>ecologyNoise(p.div(9).add(vec2(seed.add(17),seed.mul(.73).sub(11)))),
    ecologyWeights:p=>{
      const broad=ecologyNoise(p.mul(.018).add(vec2(seed,seed.mul(.73))));
      return vec3(smoothstep(.60,.79,broad).mul(.85),smoothstep(.40,.54,broad).mul(float(1).sub(smoothstep(.61,.74,broad))).mul(.70),float(1).sub(smoothstep(.30,.47,broad)).mul(.55));
    },
  };
}
export function terrainSample(map,coords){
  const k=surfaceNoise(coords.mul(.071)).mul(8),i=floor(k),f=fract(k),dx=dFdx(coords),dy=dFdy(coords);
  const a=sin(vec2(3,7).mul(i).add(vec2(1,2))).mul(13.7),b=sin(vec2(3,7).mul(i.add(1)).add(vec2(1,2))).mul(13.7);
  const ca=texture(map,coords.add(a)).grad(dx,dy).rgb,cb=texture(map,coords.add(b)).grad(dx,dy).rgb;
  const w=smoothstep(.16,.84,f.sub(dot(ca.sub(cb),vec3(1)).mul(.08)));
  return mix(ca,cb,w);
}
export function asphaltCoordinates(p){
  const uv=p.div(3),phase=noise2(uv.mul(.31)).mul(7),cell=floor(phase);
  return {a:uv.add(sin(vec2(3,7).mul(cell).add(vec2(1,2))).mul(13.7)),b:uv.add(sin(vec2(3,7).mul(cell.add(1)).add(vec2(1,2))).mul(13.7)),blend:smoothstep(.18,.82,fract(phase))};
}
export function asphaltRead(map,a,b,blend,dx,dy){return mix(texture(map,a).grad(dx,dy).rgb,texture(map,b).grad(dx,dy).rgb,blend);}
// Pack and colour must follow the same projection on overhangs and ledges.
export function rockProjector(map,n,albedo){
  const weights=pow(abs(n),vec3(4)),w=weights.div(max(dot(weights,vec3(1)),.0001));
  return q=>{
    const u=q.yz,v=q.xz.add(vec2(7.3,2.1)),t=q.xy.add(vec2(3.7,11.4));
    const a=texture(map,u),b=texture(map,v),c=texture(map,t);
    const slope=vec3(0,a.rg.mul(2).sub(1)).mul(w.x)
      .add(vec3(b.r.mul(2).sub(1),0,b.g.mul(2).sub(1)).mul(w.y))
      .add(vec3(c.rg.mul(2).sub(1),0).mul(w.z));
    const data=a.mul(w.x).add(b.mul(w.y)).add(c.mul(w.z));
    const color=albedo&&texture(albedo,u).rgb.mul(w.x).add(texture(albedo,v).rgb.mul(w.y)).add(texture(albedo,t).rgb.mul(w.z));
    return {slope,data,color};
  };
}
export function wetStoneRoughness(dry,wet,raised,runoff){
  // Runnels retain a smoother skin of water. Protrusions drain first.
  return mix(dry,mix(.28,.55,raised).add(dry.sub(.8).mul(.36)),wet.mul(runoff.mul(.52).add(.48)));
}
export function weatheredRock(map,p,geometricNormal){
  const n=normalize(geometricNormal),scan=rockProjector(map,n);
  // Two triplanar scales of one packed photogrammetry scan. Retain
  // coarse relief when the small normals disappear into the mip chain.
  const warp=sin(p.zxy.mul(.013).add(sin(p.yzx.mul(.007))));
  const fine=scan(p.mul(.114).add(warp.mul(.38)));
  const crag=scan(p.mul(.013).add(warp.mul(.19)));
  const perturb=crag.slope.mul(1.23).add(fine.slope.mul(.74));
  const rockNormal=normalize(n.add(perturb.sub(dot(perturb,n).mul(n)).mul(detailFade(p,6,32))));
  const height=mix(crag.data.b,fine.data.b,.26);
  return {normal:rockNormal,height,roughness:mix(fine.data.a,crag.data.a,.42)};
}

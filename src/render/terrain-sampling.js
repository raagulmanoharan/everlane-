import {Fn, vec2, vec3, float, uint, ivec2, fract, floor, sin, dot, mix, smoothstep, abs, max, pow, normalize, texture, dFdx, dFdy, attribute} from 'three/tsl';
import {detailFade,reliefNormal,projectedNormal} from './surface-nodes.js';
export {reliefNormal,projectedNormal};

export function geometryAttribute(name,type,fallback){
  return Fn((_inputs,builder)=>builder.geometry.hasAttribute(name)?attribute(name,type):fallback)();
}
export const surfaceHash=Fn(([p])=>fract(sin(dot(p,vec2(127.1,311.7))).mul(43758.5453)));
export const surfaceNoise=Fn(([p])=>{
  const i=floor(p),f=fract(p),s=f.mul(f).mul(float(3).sub(f.mul(2)));
  return mix(mix(surfaceHash(i),surfaceHash(i.add(vec2(1,0))),s.x),mix(surfaceHash(i.add(vec2(0,1))),surfaceHash(i.add(1)),s.x),s.y);
},{p:'vec2',return:'float'});
export const ecologyHash=Fn(([p])=>{
  const h=uint(p.x).mul(uint(374761393)).bitXor(uint(p.y).mul(uint(668265263))).toVar();
  h.assign(h.bitXor(h.shiftRight(uint(13))).mul(uint(1274126177)));
  h.assign(h.bitXor(h.shiftRight(uint(16))));
  return float(h.bitAnd(uint(16777215))).div(16777215);
});
export const ecologyNoise=Fn(([p])=>{
  const i=ivec2(floor(p)),f=fract(p),s=f.mul(f).mul(float(3).sub(f.mul(2)));
  return mix(mix(ecologyHash(i),ecologyHash(i.add(ivec2(1,0))),s.x),mix(ecologyHash(i.add(ivec2(0,1))),ecologyHash(i.add(ivec2(1,1))),s.x),s.y);
},{p:'vec2',return:'float'});
export function ecologyFields(seed){
  return {
    meadowPatch:p=>ecologyNoise(p.div(9).add(vec2(seed.add(17),seed.mul(.73).sub(11)))),
    ecologyWeights:p=>{
      const broad=ecologyNoise(p.mul(.018).add(vec2(seed,seed.mul(.73))));
      return vec3(smoothstep(.60,.79,broad).mul(.85),smoothstep(.40,.54,broad).mul(float(1).sub(smoothstep(.61,.74,broad))).mul(.70),float(1).sub(smoothstep(.30,.47,broad)).mul(.55));
    },
  };
}
// Vary scale as well as origin before a whole scan repeats. Adjacent phases
// share an endpoint. Keep derivatives independent of the discrete phase so
// the mip level stays continuous as the camera moves over a patch boundary.
export function terrainSampler(coords){
  const field=surfaceNoise(coords.mul(.43).add(coords.yx.mul(vec2(.26,-.26))));
  const phase=field.mul(7),i=floor(phase),blend=smoothstep(.10,.90,fract(phase));
  const uv=coords.add(field.mul(vec2(.29,-.22))),dx=dFdx(uv),dy=dFdy(uv);
  const patch=index=>{
    const variant=fract(index.add(.5).mul(vec3(.75487767,.56984029,.61803399)));
    const scale=variant.z.mul(.44).add(.78),p=uv.mul(scale).add(variant.xy);
    const du=dx.mul(scale),dv=dy.mul(scale);
    return map=>texture(map,p).grad(du,dv).rgb;
  };
  const a=patch(i),b=patch(i.add(1));
  return map=>mix(a(map),b(map),blend);
}
export function terrainSample(map,coords){return terrainSampler(coords)(map);}
// Bend the scan independently at each scale. Each displacement uses both
// other axes, so climbing a vertical face also changes the horizontal sample.
// Smooth shifts keep the rock continuous across mesh and streaming boundaries.
const rockDomain=Fn(([p])=>{
  const q=p.mul(.57);
  return p.add(vec3(
    surfaceNoise(q.yz.add(q.x.mul(vec2(.39,-.23)))),
    surfaceNoise(q.zx.add(q.y.mul(vec2(.27,.35))).add(19)),
    surfaceNoise(q.xy.add(q.z.mul(vec2(-.31,.43))).add(47))
  ).sub(.5).mul(.91));
});
// Pack and colour must follow the same projection on overhangs and ledges.
export function rockProjector(map,n,albedo){
  const weights=pow(abs(n),vec3(4)),w=weights.div(max(dot(weights,vec3(1)),.0001));
  return p=>{
    const q=rockDomain(p);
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
export function weatheredRock(map,p,geometricNormal,albedo){
  const n=normalize(geometricNormal),scan=rockProjector(map,n,albedo);
  // Two triplanar scales of one packed photogrammetry scan. Retain
  // coarse relief when the small normals disappear into the mip chain.
  const fine=scan(p.mul(.114));
  const crag=scan(p.mul(.013).add(vec3(11.7,34.2,6.5)));
  const perturb=crag.slope.mul(1.23).add(fine.slope.mul(.74));
  const rockNormal=normalize(n.add(perturb.sub(dot(perturb,n).mul(n)).mul(detailFade(p,6,32))));
  const height=mix(crag.data.b,fine.data.b,.33);
  const color=albedo&&mix(fine.color,crag.color,.34);
  return {normal:rockNormal,height,roughness:mix(fine.data.a,crag.data.a,.42),color};
}

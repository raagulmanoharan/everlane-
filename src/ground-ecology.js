/** Shared seeded vegetation field. CPU evaluates it once per grass instance;
 * the ground shader evaluates the same integer hash at its world position. */
export const ecologyGLSL=`
uniform float ecologySeed;
float ecologyHash(ivec2 p){
  uint h=uint(p.x)*374761393u ^ uint(p.y)*668265263u;
  h=(h^(h>>13u))*1274126177u;h=h^(h>>16u);
  return float(h&16777215u)/16777215.;
}
float ecologyNoise(vec2 p){
  ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(ecologyHash(i),ecologyHash(i+ivec2(1,0)),f.x),mix(ecologyHash(i+ivec2(0,1)),ecologyHash(i+ivec2(1,1)),f.x),f.y);
}
float meadowPatch(vec2 p){return ecologyNoise(p/9.+vec2(ecologySeed+17.,ecologySeed*.73-11.));}
vec3 ecologyWeights(vec2 p){
  float broad=ecologyNoise(p*.018+vec2(ecologySeed,ecologySeed*.73));
  float dry=smoothstep(.60,.79,broad)*.85;
  float heath=smoothstep(.40,.54,broad)*(1.-smoothstep(.61,.74,broad))*.70;
  float lush=(1.-smoothstep(.30,.47,broad))*.55;
  return vec3(dry,heath,lush);
}`;
export function ecologyUniform(world){
  return world.ecologySeedUniform ||= {value:Math.abs((Number.isFinite(world.seed)?world.seed:0)%997)*.017};
}
const hash=(x,y)=>{let h=(Math.imul(x,374761393)^Math.imul(y,668265263))>>>0;h=Math.imul(h^(h>>>13),1274126177)>>>0;h=(h^(h>>>16))>>>0;return (h&0xffffff)/16777215;};
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export function ecologyAt(x,z,seedOffset,out=[0,0,0]){
 const px=x*.018+seedOffset,pz=z*.018+seedOffset*.73,ix=Math.floor(px),iz=Math.floor(pz);
 let fx=px-ix,fz=pz-iz;fx=fx*fx*(3-2*fx);fz=fz*fz*(3-2*fz);
 const a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1);
 const broad=(a+(b-a)*fx)*(1-fz)+(c+(d-c)*fx)*fz;
 out[0]=smooth(.60,.79,broad)*.85;out[1]=smooth(.40,.54,broad)*(1-smooth(.61,.74,broad))*.70;out[2]=(1-smooth(.30,.47,broad))*.55;return out;
}

export function meadowPatchAt(x,z,seedOffset){
 const px=x/9+seedOffset+17,pz=z/9+seedOffset*.73-11,ix=Math.floor(px),iz=Math.floor(pz);
 let fx=px-ix,fz=pz-iz;fx=fx*fx*(3-2*fx);fz=fz*fz*(3-2*fz);
 const a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1);
 return (a+(b-a)*fx)*(1-fz)+(c+(d-c)*fx)*fz;
}

import * as THREE from 'three';
// One shared packed map: RG = tangent normal XY, B = height, A = roughness.
// Generated once, never during chunk streaming; all channels are linear data.
export function createRockWeatheringTexture(seed=0,size=256){
 const h=new Float32Array(size*size),rough=new Float32Array(h.length),data=new Uint8Array(h.length*4);
 const hash=(x,y,p,s=0,periodY=p)=>{x=((x%p)+p)%p;y=((y%periodY)+periodY)%periodY;let n=Math.imul(x,374761393)^Math.imul(y,668265263)^seed^s;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296;};
 const noise=(x,y,p,s=0,periodY=p)=>{const ix=Math.floor(x),iy=Math.floor(y);let u=x-ix,v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=hash(ix,iy,p,s,periodY),b=hash(ix+1,iy,p,s,periodY),c=hash(ix,iy+1,p,s,periodY),d=hash(ix+1,iy+1,p,s,periodY);return(a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,px=u*12+(noise(u*4,v*4,4,17)-.5)*.9,py=v*12+(noise(u*4+7,v*4-3,4,31)-.5)*.9,ix=Math.floor(px),iy=Math.floor(py);
  let first=Infinity,second=Infinity;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const cx=ix+i,cy=iy+j,dx=px-cx-(.2+.6*hash(cx,cy,12,47)),dy=py-cy-(.2+.6*hash(cx,cy,12,71)),d=dx*dx+dy*dy;
   if(d<first){second=first;first=d;}else if(d<second)second=d;
  }
  const edge=Math.sqrt(second)-Math.sqrt(first),fissure=Math.exp(-edge*33),grain=noise(u*64,v*64,64,97),strata=noise(u*8,v*32,8,113,32);
  const k=y*size+x;h[k]=Math.max(0,Math.min(1,.48+strata*.19+grain*.10-fissure*.38));rough[k]=.68+grain*.22+fissure*.10;
 }
 const at=(x,y)=>h[((y+size)%size)*size+(x+size)%size];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const k=y*size+x,dx=(at(x-1,y)-at(x+1,y))*2.8,dy=(at(x,y-1)-at(x,y+1))*2.8,len=Math.hypot(dx,dy,1);
  data[k*4]=Math.round((dx/len*.5+.5)*255);data[k*4+1]=Math.round((dy/len*.5+.5)*255);data[k*4+2]=Math.round(h[k]*255);data[k*4+3]=Math.round(rough[k]*255);
 }
 const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=true;texture.anisotropy=4;texture.needsUpdate=true;texture.name='Procedural fractured rock normal-height-roughness';return texture;
}
export const rockWeatheringGLSL=`
uniform sampler2D rockWeathering;
vec3 weatheredReliefNormal(vec3 n,vec3 eye,float height){
 vec3 dx=dFdx(eye),dy=dFdy(eye),a=cross(dy,n),b=cross(n,dx);float det=dot(dx,a);
 vec3 perturbed=abs(det)*n-sign(det)*(dFdx(height)*a+dFdy(height)*b);
 return dot(perturbed,perturbed)>1.e-12?normalize(perturbed):n;
}
void weatheredRock(vec3 p,vec3 geometricNormal,out vec3 rockNormal,out float rockHeight,out float rockRoughness){
 vec3 n=normalize(geometricNormal),w=pow(abs(n),vec3(4.));w/=max(dot(w,vec3(1.)),.0001);
 // Different projection orientations and slow world-space warp avoid a tile grid.
 vec3 q=p*.075+sin(p.zxy*.013+sin(p.yzx*.007))*.43;
 vec4 a=texture2D(rockWeathering,q.yz),b=texture2D(rockWeathering,q.xz+vec2(7.3,2.1)),c=texture2D(rockWeathering,q.xy+vec2(3.7,11.4));
 vec3 perturb=vec3(0.,a.rg*2.-1.)*w.x+vec3(b.r*2.-1.,0.,b.g*2.-1.)*w.y+vec3(c.rg*2.-1.,0.)*w.z;
 // Fade unresolved microfractures in the distance. The macro strata remain;
 // tiny normal ridges must not turn into noisy glitter on distant silhouettes.
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 float micro=1.-smoothstep(3.,18.,footprint);
 rockNormal=normalize(n+(perturb-dot(perturb,n)*n)*micro);
 vec3 macro=p*.0045+sin(p.zxy*.0017)*.23;
 vec4 large=texture2D(rockWeathering,macro.yz)*w.x+texture2D(rockWeathering,macro.xz+vec2(3.1,7.7))*w.y+texture2D(rockWeathering,macro.xy+vec2(5.3,1.9))*w.z;
 vec4 mixed=a*w.x+b*w.y+c*w.z;rockHeight=large.b;rockRoughness=mix(mixed.a,large.a,.4);
}
`;

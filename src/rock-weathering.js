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

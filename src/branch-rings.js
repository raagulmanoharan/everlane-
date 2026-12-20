// EZ Tree emits a seam vertex at the end of each ring. Connecting existing
// rings keeps the seam, growth direction and original bark coordinates.
// Error is measured in the same ten-metre frame as the uploaded tree.
export const TWIG_ERROR=.024;
export const TWIG_RADIUS=.068;

function fits(p,start,stop,width,limit){
 // Check *every* intermediate ring, including both edges of a bent tube.
 // A centreline test alone loses the bark on a twist or a taper.
 for(let ring=start+width;ring<stop;ring+=width){
  const t=(ring-start)/(stop-start);
  for(let k=0;k<width;k++){
   const a=(start+k)*3,b=(stop+k)*3,c=(ring+k)*3;
   const x=p[c]-p[a]-(p[b]-p[a])*t;
   const y=p[c+1]-p[a+1]-(p[b+1]-p[a+1])*t;
   const z=p[c+2]-p[a+2]-(p[b+2]-p[a+2])*t;
   if(x*x+y*y+z*z>limit)return false;
  }
 }
 return true;
}

// Called once by the worker on the near bark only. Compact in place, before
// the result is transferred. The distant representation, leaves and original
// conservative bounds are independent of these reductions.
export function simplifyTwigs(bark,branches,unit){
 const {position:p,normal:n,uv,index}=bark,lanes=n.length/(p.length/3);
 let read=0,write=0,out=0;
 for(const branch of branches){
  const w=branch.segmentCount+1,last=branch.sections.length-1;
  const thin=branch.baseRadius*unit<TWIG_RADIUS;
  for(let i=0;;){
   const src=read+i*w;
   if(write!==src){
    p.copyWithin(write*3,src*3,(src+w)*3);
    n.copyWithin(write*lanes,src*lanes,(src+w)*lanes);
    uv.copyWithin(write*2,src*2,(src+w)*2);
   }
   if(i)for(let v=write-w;v<write-1;v++){
    index[out++]=v;index[out++]=v+w;index[out++]=v+1;
    index[out++]=v+1;index[out++]=v+w;index[out++]=v+w+1;
   }
   write+=w;
   if(i===last)break;
   let next=i+1;
   if(thin)while(next<last&&next-i<4&&fits(p,src,read+(next+1)*w,w,TWIG_ERROR**2))next++;
   i=next;
  }
  read+=(last+1)*w;
 }
 if(read*3!==p.length)throw Error('Unexpected EZ Tree branch layout');
 bark.position=p.subarray(0,write*3);bark.normal=n.subarray(0,write*lanes);
 bark.uv=uv.subarray(0,write*2);bark.index=index.subarray(0,out);
 return bark;
}

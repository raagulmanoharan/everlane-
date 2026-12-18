// Keep the 192 m safety reserve first. This hint only orders the outer ring.
// Six seconds at cruising speed, capped inside the existing 9 x 9 window.
export function horizon(speed){
  return Math.min(270,Math.max(155,110+6*Math.abs(speed||0)));
}

export function roadAhead(atlas,hit,heading,metres){
  const sign=hit.tx*heading.x+hit.tz*heading.z<0?-1:1;
  const {road:r,index, s}=hit, p=atlas.points;
  if(!r||!p||r.count<2)return null;
  const end=r.start+r.count-2,goal=s+sign*metres;
  let i=index;
  while(i<end&&p[(i+1)*8+3]<goal)i++;
  while(i>r.start&&p[i*8+3]>goal)i--;
  const k=i*8;
  const t=Math.max(0,Math.min(1,(goal-p[k+3])/(p[k+11]-p[k+3]||1)));
  return {x:p[k]+t*(p[k+8]-p[k]),z:p[k+2]+t*(p[k+10]-p[k+2])};
}

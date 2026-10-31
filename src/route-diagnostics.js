/** Offline centerline diagnostics for candidate routes. A spatial grid checks
 * exact non-adjacent segment crossings; rolling heading windows provide an
 * additional early warning, not a proof of non-intersection. */
const cross=(ax,az,bx,bz)=>ax*bz-az*bx;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function crossing(a,b,c,d){
 const rx=b.x-a.x,rz=b.z-a.z,sx=d.x-c.x,sz=d.z-c.z,dx=c.x-a.x,dz=c.z-a.z,den=cross(rx,rz,sx,sz),eps=1e-9;
 if(Math.abs(den)<eps){
  if(Math.abs(cross(dx,dz,rx,rz))>eps)return null;
  const rr=rx*rx+rz*rz,ss=sx*sx+sz*sz;if(rr<eps||ss<eps)return null;
  const t0=(dx*rx+dz*rz)/rr,t1=t0+(sx*rx+sz*rz)/rr,lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(1,Math.max(t0,t1));
  if(lo>hi+eps)return null;
  const t=clamp(lo,0,1),tEnd=clamp(hi,0,1),x=a.x+t*rx,z=a.z+t*rz;
  const u=clamp(((x-c.x)*sx+(z-c.z)*sz)/ss,0,1),xEnd=a.x+tEnd*rx,zEnd=a.z+tEnd*rz;
  const uEnd=clamp(((xEnd-c.x)*sx+(zEnd-c.z)*sz)/ss,0,1);
  return{t,u,tEnd,uEnd,x,z};
 }
 const t=cross(dx,dz,sx,sz)/den,u=cross(dx,dz,rx,rz)/den;
 return t>=-eps&&t<=1+eps&&u>=-eps&&u<=1+eps?{t:clamp(t,0,1),u:clamp(u,0,1),x:a.x+t*rx,z:a.z+t*rz}:null;
}
export function auditPolyline(points,{cellSize=64,maxGrade=.08,maxCurvature=.005,verticalClearance=5,headingWindows=[{segments:32,maxTurn:Math.PI},{segments:128,maxTurn:Math.PI*1.1},{segments:512,maxTurn:Math.PI*1.15}]}={}){
 if(!Array.isArray(points)||points.length<2||!Number.isFinite(cellSize)||cellSize<=0)throw new RangeError('A route needs at least two points and a positive cell size');
 for(const p of points)if(!p||![p.x,p.y,p.z].every(Number.isFinite))throw new RangeError('Route points must be finite');
 const grid=new Map(),issues=[],turnTotals=[],windows=headingWindows.map(w=>({...w,maxObserved:0}));let previousHeading=null,totalTurn=0,maxObservedGrade=0,maxObservedCurvature=0,crossingChecks=0;
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z,run=Math.hypot(dx,dz);if(run<1e-8){issues.push({type:'zero_length',segment:i});continue;}
  const grade=Math.abs((b.y-a.y)/run);maxObservedGrade=Math.max(maxObservedGrade,grade);if(grade>maxGrade)issues.push({type:'grade',segment:i,value:grade});
  const heading=Math.atan2(dx,dz);if(previousHeading!==null)totalTurn+=wrap(heading-previousHeading);previousHeading=heading;turnTotals.push(totalTurn);
  for(const w of windows){const previous=turnTotals[Math.max(0,turnTotals.length-1-w.segments)],turn=Math.abs(totalTurn-previous);w.maxObserved=Math.max(w.maxObserved,turn);if(turn>w.maxTurn)issues.push({type:'heading_window',segment:i,segments:w.segments,value:turn});}
  if(i>0){const p=points[i-1],aLen=Math.hypot(a.x-p.x,a.z-p.z),chord=Math.hypot(b.x-p.x,b.z-p.z);if(aLen>1e-8&&chord>1e-8){const k=2*Math.abs(cross(a.x-p.x,a.z-p.z,dx,dz))/(aLen*run*chord);maxObservedCurvature=Math.max(maxObservedCurvature,k);if(k>maxCurvature)issues.push({type:'curvature',segment:i,value:k});}}
  const minX=Math.floor(Math.min(a.x,b.x)/cellSize),maxX=Math.floor(Math.max(a.x,b.x)/cellSize),minZ=Math.floor(Math.min(a.z,b.z)/cellSize),maxZ=Math.floor(Math.max(a.z,b.z)/cellSize),checked=new Set();
  for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++)for(const previous of grid.get(`${x},${z}`)||[]){
   if(previous.index>=i-1||checked.has(previous.index))continue;checked.add(previous.index);crossingChecks++;
   const hit=crossing(a,b,previous.a,previous.b);if(!hit)continue;
   const y=a.y+(b.y-a.y)*hit.t,otherY=previous.a.y+(previous.b.y-previous.a.y)*hit.u;
   let separation=Math.abs(y-otherY);
   if(hit.tEnd!==undefined){
    const endDifference=a.y+(b.y-a.y)*hit.tEnd-(previous.a.y+(previous.b.y-previous.a.y)*hit.uEnd),startDifference=y-otherY;
    separation=startDifference*endDifference<=0?0:Math.min(Math.abs(startDifference),Math.abs(endDifference));
   }
   if(separation<verticalClearance)issues.push({type:'crossing',segment:i,otherSegment:previous.index,x:hit.x,z:hit.z,verticalSeparation:separation});
  }
  const segment={index:i,a,b};for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){const key=`${x},${z}`;let bucket=grid.get(key);if(!bucket){bucket=[];grid.set(key,bucket);}bucket.push(segment);}
 }
 return{passed:issues.length===0,issues,maxGrade:maxObservedGrade,maxCurvature:maxObservedCurvature,headingWindows:windows,segments:points.length-1,gridCells:grid.size,crossingChecks};
}

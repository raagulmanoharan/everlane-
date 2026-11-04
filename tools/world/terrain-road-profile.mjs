const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

/** Fit the longitudinal road to the real landform within a feasible grade
 * envelope. Previously a fixed +/-18 m cap forced kilometre-long deep cuts. */
export function fitTerrainRoadProfile(list,from,to,{engineered=false,maxGrade=.058}={}){
 const length=to.s-from.s;if(length<=0)return;
 const count=to.index-from.index+1,source=new Float64Array(count),filtered=new Float64Array(count);
 for(let j=0;j<count;j++)source[j]=list[from.index+j].alignmentY??list[from.index+j].naturalY??list[from.index+j].y;
 // A symmetric 110 m low-pass keeps geology in the vertical alignment without
// transmitting every rock/rut to the car. Endpoints remain shared graph nodes.
 for(let j=0;j<count;j++){
  let sum=0,weight=0;const station=list[from.index+j].s;
  for(let k=j;k>=0&&station-list[from.index+k].s<110;k--){const w=1-(station-list[from.index+k].s)/110;sum+=source[k]*w;weight+=w;}
  for(let k=j+1;k<count&&list[from.index+k].s-station<110;k++){const w=1-(list[from.index+k].s-station)/110;sum+=source[k]*w;weight+=w;}
  filtered[j]=sum/weight;
 }
 for(let j=0;j<count;j++){
  const p=list[from.index+j],s=p.s-from.s,t=s/length,base=from.y+(to.y-from.y)*smooth(t);
  const lower=Math.max(from.y-maxGrade*s,to.y-maxGrade*(length-s));
  const upper=Math.min(from.y+maxGrade*s,to.y+maxGrade*(length-s));
  const blend=engineered?0:smooth(Math.min(s,length-s)/Math.min(180,length*.25));
  p.y=clamp(base+(filtered[j]-base)*blend,lower,upper);
 }
 list[from.index].y=from.y;list[to.index].y=to.y;
 // Projection in both directions preserves all pairwise grade bounds, including
// adjacent intervals of very unequal length. No runtime smoothing is required.
 for(let pass=0;pass<3;pass++)for(const direction of [1,-1])for(let k=1;k<count;k++){
  const j=direction===1?k:count-1-k;if(j===0||j===count-1)continue;
  const i=from.index+j,previous=i-direction,span=Math.abs(list[i].s-list[previous].s)*maxGrade;
  list[i].y=clamp(list[i].y,list[previous].y-span,list[previous].y+span);
 }
}

/** Convert infeasible deep rural fills into real supported deck spans. Extend
 * each span to land within 2.8 m of the terrain; existing deck/column geometry
 * then owns both render and collision, instead of a 100 m soil embankment. */
export function terrainBridgeSpans(list,{trigger=12,landing=2.8}={}){
 const result=[];
 for(let i=1;i<list.length-1;i++){
  if(list[i].y-list[i].naturalY<=trigger)continue;
  let start=i,end=i;
  while(start>0&&list[start-1].y-list[start-1].naturalY>landing)start--;
  while(end<list.length-1&&list[end+1].y-list[end+1].naturalY>landing)end++;
  // A short culvert is still a supported span. Do not silently allow a high
  // fill just because the sampled ravine is narrow.
  let maxClearance=0;
  for(let j=start;j<=end;j++){list[j].terrainBridge=true;maxClearance=Math.max(maxClearance,list[j].y-list[j].naturalY);}
  result.push({from:list[start].s,to:list[end].s,maxClearance,reason:'terrain-viaduct'});
  i=end;
 }
 return result;
}

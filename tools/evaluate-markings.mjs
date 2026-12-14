import pngStats from './profile-png-stats.cjs';

// For this exact 16:9 chase checkpoint the double yellow is on the right
// of the car. Scan a wide strip of asphalt for warm paint. Consecutive empty
// rows expose fragment holes that a ray/mesh intersection cannot catch.
export function markingRows(png){
 let rows=0,empty=0,longestGap=0,gap=0;
 // Sample the brightest surviving paint per scanline. A large spread
 // with zero gaps distinguishes weathering from fully lost stripes.
 const peaks=[];
 const stats=pngStats(png,(row,y,width,channels)=>{
  if(y<400||y>=590)return;
  rows++;
  let yellow=0,peak=0;
  for(let x=670;x<1000;x++){
   const i=x*channels,r=row[i],g=row[i+1],b=row[i+2];
   if(r>72&&r-b>26&&g-b>12&&r>g){yellow++;peak=Math.max(peak,r);}
  }
  if(yellow>=3)peaks.push(peak);
  gap=yellow>=3?0:gap+1;
  if(gap)empty++;
  longestGap=Math.max(longestGap,gap);
 });
 if(!stats.nonempty||stats.width!==1088||stats.height!==612)throw Error('Capture must be a 1088 x 612 drive frame');
 peaks.sort((a,b)=>a-b);
 const percentile=p=>peaks[Math.floor((peaks.length-1)*p)]??0;
 return {rows,empty,longestGap,paintRedP10:percentile(.1),paintRedP90:percentile(.9)};
}

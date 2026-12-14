import pngStats from './profile-png-stats.cjs';

// For this exact 16:9 chase checkpoint the double yellow is on the right
// of the car. Scan a wide strip of asphalt for warm paint. Consecutive empty
// rows expose fragment holes that a ray/mesh intersection cannot catch.
export function markingRows(png){
 let rows=0,empty=0,longestGap=0,gap=0;
 const stats=pngStats(png,(row,y,width,channels)=>{
  if(y<400||y>=590)return;
  rows++;
  let yellow=0;
  for(let x=670;x<1000;x++){
   const i=x*channels,r=row[i],g=row[i+1],b=row[i+2];
   if(r>72&&r-b>26&&g-b>12&&r>g)yellow++;
  }
  gap=yellow>=3?0:gap+1;
  if(gap)empty++;
  longestGap=Math.max(longestGap,gap);
 });
 if(!stats.nonempty||stats.width!==1088||stats.height!==612)throw Error('Capture must be a 1088 x 612 drive frame');
 return {rows,empty,longestGap};
}

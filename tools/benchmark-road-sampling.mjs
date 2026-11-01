import {createRoute} from '../src/route.js';
import {createRegions} from '../src/regions.js';

// Unique sub-metre coordinates model terrain and vegetation queries around
// successive tiles. This measures CPU sampling only, not browser frame rate.
const route=createRoute('evergreen'),regions=createRegions('evergreen');
const queries=Array.from({length:24000},(_,i)=>{
  const tile=Math.floor(i/400),local=i%400;
  return 180-tile*16-(local%20)*.75-Math.floor(local/20)*.013;
});
function run(){
  let checksum=0;
  for(const z of queries){
    const region=regions.sample(z);
    checksum+=route.center(z)+route.height(z)+route.crossSection(z,region.weights).halfWidth+region.woodland;
  }
  return checksum;
}
run();const times=[];let checksum;
for(let i=0;i<5;i++){const start=performance.now();checksum=run();times.push(performance.now()-start);}
times.sort((a,b)=>a-b);
console.log(JSON.stringify({scenario:'24,000 seeded terrain/road samples; CPU only',samples:times.length,medianMs:times[2],minMs:times[0],maxMs:times[4],checksum}));

import {coastDistance} from './county-coast.js';

const smooth=(v)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};

// Sampled once per stand, never per tree, fragment or frame. Exposure is
// spatial, so a stand retains its age and size as the driver turns around.
export function standCover(x,z,cover,grass){
  const coast=x<-24500?coastDistance(x,z):Infinity;
  if(coast<24)return 0;
  const belt=Math.sin(x/380+z/610)+.67*Math.cos(z/164-x/223)+.48*Math.sin(x/91+z/143);
  const wet=smooth((-x+5000)/17700);
  const gap=smooth((belt+.71)/1.12);
  const shelter=smooth((coast-24)/152);
  let density=(cover*.73+.22*gap)*(.74+.28*wet);
  if(coast<450){
    // Windswept bluffs, storm gaps and sheltered timber behind the point.
    density=(.15+gap*.68)*shelter;
  }else if(x>3300&&x<11100&&z<-40900&&z>-47700){
    // High west switchbacks, exposed scree past the saddle, then a long
    // open window across the lake. Keep the southeast shore thickly wooded.
    const edge=smooth(Math.min(x-3300,11100-x,-40900-z,z+47700)/620);
    const open=smooth((z+45980)/330)*smooth((-z-44600)/250)*smooth((x-5180)/400)*smooth((8670-x)/350);
    const firs=(.45+.39*gap)*(1-.91*open);
    density+=(firs-density)*edge;
  }else{
    density*=1-grass*.62;
  }
  return Math.min(.94,density);
}

// Both arms share the sedan's crank linkage. The blade is offset from the
// pivot line: inner/outer radii, blade tangent, and signed offset (metres)
// measured in the uploaded glass's own U,V frame.
export const blades=[
  {inner:.159,outer:.571,base:.128,offset:.026},
  {inner:.159,outer:.564,base:.169,offset:.026}
];
export const maxSweep=75*Math.PI/180;
const modes=['Auto','Off','Intermittent','Low','High'];
const clamp=x=>Math.max(0,Math.min(1,x));
export function createWiperDrive(){
  const track=new Uint8Array(256).fill(255);
  const water=new Float32Array(track.length).fill(1);
  let mode=0,angle=0,stroke=0,period=0,wait=0,one=false,cycles=0;
  let loading=0,high=false,dirty=false;
  function mark(a,b,exposure){
    const lo=Math.max(0,Math.ceil((Math.min(a,b)-.009)/maxSweep*255));
    const hi=Math.min(255,Math.floor((Math.max(a,b)+.009)/maxSweep*255));
    // Stamp the whole swept interval, including frames skipped at low FPS.
    for(let i=lo;i<=hi;i++)water[i]=Math.min(water[i],.018+exposure*.5);
    dirty=true;
  }
  function advance(dt,rain,speed,wetness,onWipe){
    const incoming=rain*(1+Math.min(Math.abs(speed),120)*.003);
    if(incoming>.74)high=true;
    else if(incoming<.59)high=false;
    const auto=mode===0,continuous=mode>=3||auto&&incoming>.38;
    const fast=mode===4||auto&&high;
    const demand=continuous||mode===2||auto&&rain>.015;
    const rate=incoming*1.24;
    if(!demand)loading=0;
    if(dirty&&rate>0){
      let left=false;
      for(let i=0;i<water.length;i++){
        water[i]=Math.min(1,water[i]+rate*dt);
        if(water[i]<1)left=true;
      }
      dirty=left;
    }
    let remaining=Math.min(10,dt);
    while(remaining>1e-8){
      if(!period){
        if(!one&&!demand)break;
        const pause=one||continuous?0:mode===2?Math.max(0,3.2-wait):
          Math.max(0,(.36-loading)/Math.max(.04,incoming));
        const resting=Math.min(remaining,pause);
        wait+=resting;loading+=resting*incoming;remaining-=resting;
        if(remaining<1e-8)break;
        period=fast?.91:1.43;
        wait=loading=stroke=0;one=false;
      }
      // Advance to the reversal or the end before processing a new mode.
      // A switch-off anywhere in the stroke always completes the return.
      const top=period*.535;
      const up=stroke<top;
      const boundary=up?top:period;
      // Fire once per real half-stroke, including the final return when
      // switched off. Ignore intervals already skipped during a long stall.
      if((stroke===0||stroke===top)&&remaining<boundary-stroke)
        onWipe?.(!up,boundary-stroke);
      const step=Math.min(remaining,boundary-stroke);
      stroke+=step;remaining-=step;
      const u=clamp(up?stroke/top:(period-stroke)/(period-top));
      // A short crank and longer link ease through each reversal. The
      // return stroke takes slightly less time than the outward stroke.
      const travel=.5-.5*Math.cos(Math.PI*u);
      const next=maxSweep*(travel+.105*travel*(1-travel));
      mark(angle,next,rate*step);angle=next;
      if(stroke>=period-1e-8){period=stroke=angle=0;cycles++}
    }
    if(!wetness&&!rain){water.fill(1);dirty=false}
    let changed=false;
    for(let i=0;i<track.length;i++){
      const value=Math.round(255*water[i]);
      if(track[i]!==value){track[i]=value;changed=true}
    }
    return changed;
  }
  return {advance,track,
    cycle(){mode=(mode+1)%modes.length;wait=loading=0;one=false;return modes[mode]},
    once(){if(!period)one=true},
    get mode(){return modes[mode]},get active(){return !!period},
    get angle(){return angle},get cycles(){return cycles}
  };
}

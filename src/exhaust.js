// The engine-bay and exhaust microphones respond differently to load.
// Keep one set of transport controls. No pitched one-shots on gear changes.
export const pipeRPM=[1020,1740,3510];
export const pipeFiles=pipeRPM.map(rpm=>'pipe-'+rpm+'.ogg');
const sat=x=>Math.max(0,Math.min(1,x));

export function createExhaust(context,destination,loop,automate){
  const low=context.createBiquadFilter(),body=context.createBiquadFilter();
  const gain=context.createGain();
  low.type='lowpass'; low.Q.value=-3;
  body.type='peaking';body.frequency.value=108;body.Q.value=.86;body.gain.value=3.5;
  gain.gain.value=0;
  low.connect(body);body.connect(gain);gain.connect(destination);
  const voices=[];
  let last=-Infinity,charge=0,previous=0,release=0;
  function reset(){
    last=-Infinity;previous=charge=release=0;
    automate(gain.gain,0,.017);
  }
  return {
    attach(buffers){
      for(const [i,file] of pipeFiles.entries()){
        if(!buffers.has(file))continue;
        const v=loop(file,low);
        v.exhaust=true;
        voices.push({...v,rpm:pipeRPM[i]});
      }
    },
    update(now,rpm,effort,inside,shift,idleGain,wrecked){
      if(!voices.length)return;
      const dt=Math.min(.25,Math.max(0,now-last));
      last=now;
      const rev=sat((rpm-950)/3400);
      const idle=1-sat((rpm-890)/500);
      // Fuel cut unloads the pipes briefly. A hard lift leaves a short
      // pressure tail, with less of it audible through the cabin firewall.
      charge+=(effort-charge)*(1-Math.exp(-dt/(effort>charge?.046:.11)));
      release=Math.min(1,release*Math.exp(-dt/.15)+Math.max(0,previous-effort)*rev);
      previous=effort;
      const level=(.093+idle*.17+charge*(.27+.13*rev)+release*.11)*(shift?.52:1);
      automate(gain.gain,wrecked?0:level*idleGain*(inside?.58:1),shift||wrecked?.012:.032);
      automate(low.frequency,(inside?365:680)+(inside?680:2290)*charge+rev*320,.052);
      // Crossfade adjacent recordings in log pitch, with bounded resampling
      // so the low take cannot become an over-revved buzz.
      const target=Math.min(rpm,4810);
      let hi=0;
      while(hi<voices.length-1&&target>voices[hi].rpm)hi++;
      const lo=Math.max(0,hi-1);
      const t=hi===lo?1:sat(Math.log(target/voices[lo].rpm)/Math.log(voices[hi].rpm/voices[lo].rpm));
      for(const [i,v] of voices.entries()){
        const weight=i===hi?Math.sin(t*Math.PI/2):i===lo?Math.cos(t*Math.PI/2):0;
        const pitch=Math.min(1.42,Math.max(.68,target/v.rpm));
        if(weight&&!v.live){
          v.source.playbackRate.cancelScheduledValues(now);
          v.source.playbackRate.setValueAtTime(pitch,now);
        }else if(v.live)automate(v.source.playbackRate,pitch,shift?.021:.034);
        if(weight||v.live)automate(v.gain.gain,weight,.055);
        v.live=weight>0;
      }
    },
    reset(){reset();for(const v of voices)v.live=false;},
    output:gain,
    dispose(){low.disconnect();body.disconnect();gain.disconnect();voices.length=0;}
  };
}

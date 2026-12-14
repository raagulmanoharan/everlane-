// Imported only after a driving gesture. Use the existing output, mute,
// limiter and sample cache. Tone does not create a second audio device.
import {Context,ToneBufferSource,Gain,Compressor,EQ3} from 'tone/build/esm/classes.js';
import {setContext} from 'tone/build/esm/core/Global.js';

export function createTouringEngine(device,output){
 const context=new Context({context:device,lookAhead:0,clockSource:'timeout'});
 setContext(context);
 const bus=new Compressor({context,threshold:-23,ratio:2.1,knee:9,attack:.018,release:.19});
 // The fastest real take is 2550 RPM. Its upper partials get shrill at
 // motorway shifts. Preserve the firing pitch and roll off the top octave.
 const colour=new EQ3({context,lowFrequency:240,highFrequency:1650,low:2,mid:-1,high:-3});
 bus.connect(colour);colour.connect(output);
 const voices=[];
 return {
  add(buffer,spec){
   const gain=new Gain({context,gain:0}).connect(bus);
   const source=new ToneBufferSource({context,url:buffer,loop:true}).connect(gain);
   source.start(context.immediate());
   voices.push({source,gain,spec});
  },
  update(rpm,weights,inside,level,shifting,nearest){
   const now=context.immediate();
   colour.high.rampTo(-2-Math.max(0,Math.min(1,(rpm-2200)/2300))*6,.1,now);
   for(const {source,gain,spec} of voices){
    const position=inside?'cabin':'exterior';
    const weight=nearest?Number(spec===nearest):spec.p===position?weights[spec.anchor]:0;
    // Use the recording's actual firing rate. Only the adjacent two samples
    // contribute at each RPM. Let Jolt's clutch and flywheel set the pitch.
    const ratio=Math.min(2.3,Math.max(.55,rpm/spec.rpm));
    source.playbackRate.rampTo(ratio,shifting?.035:.055,now);
    gain.gain.rampTo(weight*level,shifting?.032:.075,now);
   }
  },
  reset(){for(const {gain} of voices)gain.gain.rampTo(0,.02);},
  dispose(){
   for(const {source,gain} of voices){source.stop();source.dispose();gain.dispose();}
   bus.dispose();colour.dispose();context.dispose();
  }
 };
}

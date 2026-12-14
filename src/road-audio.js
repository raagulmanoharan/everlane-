import {createImpactAudio} from './impact-audio.js';
import {ROAD_SURFACES} from './road-synthesis.js';
import {createVehicleFoley} from './vehicle-foley.js';
const clamp=(n,a=0,b=1)=>Number.isFinite(n)?Math.max(a,Math.min(b,n)):a;

/** Four contact patches may straddle a verge. Mix those surfaces, then let the
 * audio thread crossfade them; airborne wheels contribute no rolling or skid. */
export function roadAudioValues(contact={},weather={},spatial={}) {
  const values={speed:0,airflow:Math.pow(clamp(((contact.speed||0)-3)/32),1.6),flex:0,slip:0,wet:clamp(weather.wetness),inside:spatial.cockpit===false?0:1,
    scrape:clamp(contact.scrape?.speed,0,25),metal:contact.scrape?.material==='metal'?1:0,pan:clamp(contact.scrape?.pan??0,-1,1),
    ...Object.fromEntries(ROAD_SURFACES.map(s=>[s,0]))};
  const wheels=contact.wheels||[],count=Math.max(4,wheels.length),snow=clamp(weather.snowBlend);
  for(const wheel of wheels){
    if(!wheel.contact)continue;
    const surface=ROAD_SURFACES.includes(wheel.surface)?wheel.surface:'dirt',weight=1/count;
    // Cleared road retains tyre noise; soft verges carry the full snow layer.
    const cover=snow*(surface==='asphalt'||surface==='concrete'?.24:1);
    values[surface]+=weight*(1-cover);values.snow+=weight*cover;
    values.slip+=clamp(wheel.slip)*weight;
    values.speed=Math.max(values.speed,clamp(contact.speed,0,45),clamp(wheel.spin,0,45)*clamp(wheel.slip));
  }
  return values;
}

export function createRoadAudio(context,destination,{seed=1,recordedSurfaces=false}={}) {
  let node,disposed=false,status='loading',error=null,lastUpdate=-Infinity,epoch=-1,impactCount=0,lastImpact=null;
  const foley=createVehicleFoley();let foleyCount=0,lastFoley=null;
  let values=roadAudioValues();
  const recordings=recordedSurfaces?createImpactAudio(context,destination,seed):null;
  const worklet=(async()=>{try{
    if(!context.audioWorklet)throw Error('Surface audio requires AudioWorklet');
    await context.audioWorklet.addModule(new URL('./road-synthesis.js',import.meta.url));if(disposed)return;
    node=new AudioWorkletNode(context,'everwild-road',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{seed}});
    node.connect(destination);status='running';node.onprocessorerror=()=>{status='error';error='Surface audio processor stopped';};
  }catch(e){if(!disposed){status='unavailable';error=e.message;}}})();
  return {
    ready:Promise.all([worklet,recordings?.ready]),
    update(contact={},weather={},spatial={}){
      if(disposed)return;
      if(contact.epoch!==epoch){epoch=contact.epoch;foley.reset();node?.port.postMessage({type:'reset'});lastUpdate=-Infinity;}
      const motion=foley.update(contact),inside=spatial.cockpit!==false;
      if(context.currentTime-lastUpdate>=1/30){lastUpdate=context.currentTime;values=roadAudioValues(contact,weather,spatial);values.flex=motion.flex;if(recordings?.update(contact,inside))values.scrape=0;if(recordedSurfaces){values.asphalt=values.concrete=values.gravel=values.dirt=values.rock=values.grass=values.slip=0;}node?.port.postMessage({type:'surface',values});}
      for(const event of contact.impacts||[]){
        if(!recordings?.hit(event,inside))node?.port.postMessage({type:'impact',event});
        impactCount++;lastImpact={...event};
      }
      if(node&&motion.event){node.port.postMessage({type:'foley',event:motion.event});foleyCount++;lastFoley={...motion.event};}
    },
    reset(){lastUpdate=-Infinity;recordings?.reset();foley.reset();node?.port.postMessage({type:'reset'});},
    get state(){return {status,error,recordings:recordings?.state,thread:'AudioWorklet',impactCapacity:6,impactCount,lastImpact,foleyCount,lastFoley,foleyCapacity:2,values:{...values}};},
    dispose(){disposed=true;recordings?.dispose();node?.port.postMessage({type:'dispose'});node?.disconnect();node?.port.close();status='disposed';},
  };
}

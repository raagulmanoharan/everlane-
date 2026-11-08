const ascending=(a,b)=>a-b;

/** Adapt pixel work to a 55+ Hz budget without reacting to CPU streaming stalls.
 * Durations use active elapsed time, so a 30 Hz and 120 Hz display get the same
 * sustained windows. Geometry, lighting and the world remain unchanged.
 */
export function createRenderBudget(baseRatio,onChange,{minRatio=.75,targetMs=18}={}){
  if(!Number.isFinite(baseRatio)||baseRatio<=0||!Number.isFinite(minRatio)||minRatio<=0||!Number.isFinite(targetMs)||targetMs<=0)throw new Error('Invalid render budget');
  minRatio=Math.min(baseRatio,minRatio);
  let ratio=baseRatio,average=targetMs,cpuAverage=null,clock=0,warm=0,slow=0,fast=0,settleUntil=0,retryUntil=0,probe=null;
  const samples=[],ordered=[];
  const state={ratio,baseRatio,minRatio,targetMs,averageMs:average,cpuAverageMs:null,reflectionTier:'full',limitedBy:'warming',reason:'initial',changes:0};
  function reset(){
    samples.length=0;average=targetMs;cpuAverage=null;warm=slow=fast=0;probe=null;
    settleUntil=clock+1500;
    state.averageMs=average;state.cpuAverageMs=null;state.limitedBy='warming';state.reason='reset';
  }
  function change(next,reason){
    if(next===ratio)return;
    ratio=next;slow=fast=0;settleUntil=clock+1500;
    state.ratio=ratio;state.reflectionTier=ratio<baseRatio?'reduced':'full';state.reason=reason;state.changes++;
    onChange(ratio);
  }
  return {
    update(ms,{cpuMs}={}){
      if(!Number.isFinite(ms)||ms<=0)return;
      const cpuKnown=Number.isFinite(cpuMs)&&cpuMs>=0;
      // A suspended tab or long CPU stall is not evidence of excess pixel work.
      // Known inexpensive callbacks can still adapt at genuinely very low FPS.
      if(ms>250&&(!cpuKnown||cpuMs>=targetMs)){reset();state.reason='gap';return;}
      clock+=ms;warm+=ms;
      samples.push(Math.min(ms,120));if(samples.length>9)samples.shift();
      ordered.length=0;for(const sample of samples)ordered.push(sample);ordered.sort(ascending);
      const sample=ordered[Math.floor(ordered.length/2)],blend=-Math.expm1(-ms/400);
      average+=(sample-average)*blend;
      if(cpuKnown)cpuAverage=cpuAverage===null?Math.min(cpuMs,120):cpuAverage+(Math.min(cpuMs,120)-cpuAverage)*blend;
      state.averageMs=average;state.cpuAverageMs=cpuAverage;
      const cpuLimited=cpuKnown&&(cpuMs>=targetMs||cpuAverage>=targetMs);
      if(cpuLimited){slow=fast=0;state.limitedBy='cpu';return;}
      if(warm<1000||clock<settleUntil){slow=fast=0;state.limitedBy='warming';return;}
      if(probe&&clock>=probe.until)probe=null;
      if(average>targetMs*1.08){slow+=ms;fast=0;state.limitedBy='render';}
      else if(average<targetMs*.98){fast+=ms;slow=0;state.limitedBy='within-budget';}
      else{slow=fast=0;state.limitedBy='within-budget';}
      if(slow>=900&&ratio>minRatio){
        if(probe){const previous=probe.ratio;probe=null;retryUntil=clock+30000;change(previous,'failed-upscale');}
        else change(Math.max(minRatio,Math.ceil((ratio-.1)*100-1e-9)/100),'sustained-render-cost');
      }else if(fast>=8000&&ratio<baseRatio&&clock>=retryUntil){
        const previous=ratio;change(Math.min(baseRatio,Math.floor((ratio+.05)*100+1e-9)/100),'stable-headroom');
        probe={ratio:previous,until:clock+5000};
      }
    },
    reset,
    get state(){return state;},
  };
}

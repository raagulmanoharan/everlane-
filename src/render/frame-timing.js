/** Opt-in whole-frame GPU sampling. Nothing waits in the animation callback.
 * r187's public resolver returns only its last nested render frame. The isolated
 * query-pool adapter below sums every submitted render/compute pass in our bracket
 * (cloud refresh, mirrors, shadows, scene, optics and finder), not that last quad.
 * Keep this adapter covered when upgrading Three. Software measurements stay
 * labelled as software and are never a hardware performance qualification.
 */
export function createFrameTiming(renderer,{interval=12,capacity=120}={}){
  const backend=renderer.backend,samples=[];
  const available=!!backend?.device?.features?.has('timestamp-query');
  let enabled=false,active=false,pending=false,disposed=false,frame=0,error=null;
  const percentile=p=>{if(!samples.length)return null;const values=samples.map(s=>s.total).sort((a,b)=>a-b);return values[Math.min(values.length-1,Math.floor(values.length*p))];};
  async function resolve(type){
    if(!backend.timestampQueryPool?.[type])return 0;
    await renderer.resolveTimestampsAsync(type);
    const values=backend.timestampQueryPool[type].timestamps?.values();
    if(!values)throw new Error('Three timestamp adapter changed; frame timing unavailable.');
    let total=0;for(const value of values){if(!Number.isFinite(value)||value<0)throw new Error('Invalid GPU timestamp sample');total+=value;}
    return total;
  }
  return {
    begin(){
      if(disposed||!enabled||!available||active||pending||frame++%interval)return;
      active=true;backend.trackTimestamp=true;
    },
    end(){
      if(!active)return;
      active=false;backend.trackTimestamp=false;pending=true;
      void Promise.all([resolve('render'),resolve('compute')]).then(([render,compute])=>{
        if(disposed||!enabled)return;
        if(samples.length===capacity)samples.shift();samples.push({render,compute,total:render+compute});
      }).catch(cause=>{error=cause.message;enabled=false;}).finally(()=>{pending=false;});
    },
    set enabled(value){enabled=!!value;if(!enabled){active=false;backend.trackTimestamp=false;}},
    get state(){return {enabled,available,error,scope:'sampled full game render callback: cached clouds, mirrors, shadows, scene, post and finder; excludes GPU idle/CPU work',samples:samples.length,pending:Number(pending),p50Ms:percentile(.5),p95Ms:percentile(.95),maxMs:samples.length?Math.max(...samples.map(s=>s.total)):null,last:samples.at(-1)||null};},
    dispose(){disposed=true;enabled=false;active=false;backend.trackTimestamp=false;samples.length=0;},
  };
}

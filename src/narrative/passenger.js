// The inactive adapter has no GLTF, rig, scene nodes, geometry or timers.
// Loading can finish after a QA reset or a page exit. A stale request can
// release only its own character, never the next ride's door or load.
const empty=()=>({phase:'idle',age:0,id:null,site:null});
const backoff=[1,4,15]; // Active, safe seconds. A reload starts a fresh budget.
export function createPassenger(options){
  let status=empty(),encounter=null,pending=null,prepared=null,disposed=false;
  let attempts=0,retryIn=0;
  function clear(){
    pending?.cancel();
    prepared?.character.dispose();
    prepared=null;
    encounter?.dispose();
    encounter=null;
    status=empty();
    attempts=retryIn=0;
  }
  function failed(offer,error){
    // A missed invitation and a failed download are different outcomes.
    // Never send "missed" for a passenger already in the saved car.
    const retry=offer.resume&&attempts<backoff.length;
    if(retry)retryIn=Math.max(backoff[attempts++],error.retryAfter||0);
    status.phase=retry?'retry':'unavailable';
    status.error=error.message;
    console.warn('Passenger could not be prepared',error);
  }
  function attach({offer,character,createEncounter,safeDoorPath}){
    try{
      encounter=createEncounter({...options,character,offer,status,safeDoorPath});
      if(offer.resume)encounter.resume();
      attempts=retryIn=0;
    }catch(error){
      if(encounter)encounter.dispose();else character.dispose();
      encounter=null;
      failed(offer,error);
    }
  }
  function ready(offer){
    if(!offer||disposed||encounter||prepared)return;
    if(pending)return pending.promise;
    if(status.phase==='unavailable'||retryIn>0)return;
    const controller=new AbortController();
    const request={};
    pending=request;
    status={id:offer.id,site:offer.site,age:0,phase:'loading'};
    // Startup awaits the first saved ride. Bound even a stalled module
    // import or image decode, then allow slower retries during the drive.
    const cancelled=new Promise(resolve=>{
      request.cancel=()=>{pending=null;controller.abort();resolve();};
    });
    const timer=setTimeout(()=>{
      if(request!==pending)return;
      request.cancel();
      failed(offer,new Error('Passenger loading timeout'));
    },offer.resume&&!attempts?4000:20000);
    const load=(async()=>{
      try{
        const [{loadCharacter},{createEncounter},{safeDoorPath}]=await Promise.all([
          import('./character.js'),import('./passenger-encounter.js'),import('./places.js')
        ]);
        if(request!==pending)return;
        const character=await loadCharacter(offer.id,controller.signal,options.world?.mobile);
        if(request!==pending){character.dispose();return;}
        const next={offer,character,createEncounter,safeDoorPath};
        // A retry may finish mid-impact or in a hidden tab. Keep the actor
        // detached and weightless until the next safe update.
        if(attempts)prepared=next;
        else attach(next);
      }catch(error){
        if(request===pending)failed(offer,error);
      }
    })();
    request.promise=Promise.race([load,cancelled]).finally(()=>{
      clearTimeout(timer);
      if(pending===request)pending=null;
    });
    return request.promise;
  }
  function update(frame){
    if(disposed)return status;
    if(frame.active===false||frame.paused){encounter?.interrupt();return status;}
    if(!frame.offer&&status.phase!=='idle'){
      // Keep a real person on the verge after the invitation has expired.
      if(status.phase==='missed'||status.phase==='departed')status=empty();
      else clear();
    }
    if(encounter?.retired){
      if((frame.offer?.force&&status.phase==='idle')||encounter.retire(frame))clear();
      else return status;
    }
    if(prepared||status.phase==='retry'){
      if(frame.unsafe||frame.collision||frame.hazard||frame.grounded===false||
          frame.transitioning||!(frame.dt>0))return status;
      if(prepared){
        const next=prepared;
        prepared=null;
        attach(next);
      }else if((retryIn-=Math.min(frame.dt,.1))<=1e-6){
        retryIn=0;
        void ready(frame.offer);
      }
    }
    if(status.phase==='idle'&&frame.offer)void ready(frame.offer);
    if(encounter)encounter.update(frame);
    return status;
  }
  return {update,ready,reset:clear,get status(){return status;},
    interrupt(){encounter?.interrupt();},
    dispose(){disposed=true;clear();}};
}

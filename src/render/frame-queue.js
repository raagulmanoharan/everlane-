// Bound submitted world frames without blocking JavaScript. A busy GPU must
// not accumulate seconds of old views while input and RAF continue arriving.
export function createFrameQueue(queue,{limit=2,stallMs=Infinity,onError=()=>{}}={}){
 let blockedAt=null,waited=0;
 let pending=0,submitted=0,completed=0,skipped=0,peak=0,failed=null,disposed=false,backpressured=false;
 return {
  available(now){
   if(disposed||failed)return false;
   if(pending<limit)return true;
   skipped++;backpressured=true;
   // An unresolved driver fence must not freeze the picture forever.
   // Count only consecutive visible frame polls. Pauses, background tabs
   // and long main-thread tasks do not count as a GPU timeout.
   if(Number.isFinite(stallMs)&&Number.isFinite(now)){
    if(blockedAt!==null&&now>=blockedAt&&now-blockedAt<500)waited+=now-blockedAt;
    else waited=0;
    blockedAt=now;
    if(waited>=stallMs){failed='Graphics queue stopped responding';onError(Error(failed));}
   }
   return false;
  },
  // A skipped submission is evidence of GPU/driver pressure, unlike a long
  // callback alone. Consume once per rendered frame; clear on pause/resume.
  consumeBackpressure(){const value=backpressured;backpressured=false;return value;},
  submitted(){
   if(disposed||failed)return;
   if(pending>=limit)throw Error('GPU frame queue exceeded its limit');
   pending++;submitted++;peak=Math.max(peak,pending);
   const finish=()=>{pending--;completed++;blockedAt=null;waited=0;};
   try{
    Promise.resolve(queue.onSubmittedWorkDone()).then(finish,error=>{
     finish();if(disposed||failed)return;failed=error?.message||String(error);onError(error);
    });
   }catch(error){finish();failed=error?.message||String(error);if(!disposed)onError(error);}
  },
  dispose(){disposed=true;},
  get state(){return {limit,pending,submitted,completed,skipped,peak,failed};},
 };
}

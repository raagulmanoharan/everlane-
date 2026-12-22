// Bound submitted world frames without blocking JavaScript. A busy GPU must
// not accumulate seconds of old views while input and RAF continue arriving.
export function createFrameQueue(queue,{limit=2,stallMs=Infinity,onError=()=>{}}={}){
 let blockedAt=null,waited=0;
 let pending=0,submitted=0,completed=0,skipped=0,peak=0,failed=null,disposed=false,backpressured=false;
 const finish=()=>{pending--;completed++;blockedAt=null;waited=0;};
 const error=e=>{
  if(disposed||failed)return;
  failed=e?.message||String(e);onError(e);
 };
 return {
  available(now){
   if(disposed||failed)return false;
   // Poll the oldest WebGL submission before deciding to skip this refresh.
   if(queue.pollFence){
    try{while(pending&&queue.pollFence())finish();}
    catch(e){error(e);return false;}
   }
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
   try{
    if(queue.submitFence)queue.submitFence();
    else Promise.resolve(queue.onSubmittedWorkDone()).then(finish,e=>{finish();error(e);});
   }catch(e){finish();error(e);}
  },
  dispose(){disposed=true;queue.disposeFences?.();},
  get state(){return {limit,pending,submitted,completed,skipped,peak,failed};},
 };
}

// WebGL sync objects finish in order. Timeout zero polls without waiting.
// A hidden page can leave the fence alone until its first visible frame.
export function webGLFences(gl){
 const fences=[];
 return {
  submitFence(){
   const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
   if(!sync)throw Error('WebGL fence unavailable');
   fences.push(sync);
   gl.flush();
  },
  pollFence(){
   const status=gl.clientWaitSync(fences[0],0,0);
   if(status===gl.TIMEOUT_EXPIRED)return false;
   gl.deleteSync(fences.shift());
   if(status===gl.WAIT_FAILED)throw Error('WebGL context disconnected');
   return true;
  },
  disposeFences(){
   for(const sync of fences)gl.deleteSync(sync);
   fences.length=0;
  },
 };
}

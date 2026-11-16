// Bound submitted world frames without blocking JavaScript. A busy GPU must
// not accumulate seconds of old views while input and RAF continue arriving.
export function createFrameQueue(queue,{limit=2,onError=()=>{}}={}){
 let pending=0,submitted=0,completed=0,skipped=0,peak=0,failed=null,disposed=false,backpressured=false;
 return {
  available(){if(disposed||failed)return false;if(pending>=limit){skipped++;backpressured=true;return false;}return true;},
  // A skipped submission is evidence of GPU/driver pressure, unlike a long
  // callback alone. Consume once per rendered frame; clear on pause/resume.
  consumeBackpressure(){const value=backpressured;backpressured=false;return value;},
  submitted(){
   if(disposed||failed)return;
   if(pending>=limit)throw Error('GPU frame queue exceeded its limit');
   pending++;submitted++;peak=Math.max(peak,pending);
   const finish=()=>{pending--;completed++;};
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

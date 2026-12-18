// The inactive adapter has no GLTF, rig, scene nodes, geometry or timers.
// Loading can finish after a QA reset or a page exit. A stale request can
// release only its own character, never the next ride's door or load.
const empty=()=>({phase:'idle',age:0,id:null,site:null});
export function createPassenger(options){
  let status=empty(),encounter=null,pending=null,disposed=false;
  function clear(){
    pending=null;
    encounter?.dispose();
    encounter=null;
    status=empty();
  }
  function ready(offer){
    if(!offer||disposed)return;
    if(pending)return pending.promise;
    if(encounter)return;
    const request={};
    pending=request;
    status={id:offer.id,site:offer.site,age:0,phase:'loading'};
    request.promise=(async()=>{
      let character;
      try{
        const [{loadCharacter},{createEncounter},{safeDoorPath}]=await Promise.all([
          import('./character.js'),import('./passenger-encounter.js'),import('./places.js')
        ]);
        if(request!==pending)return;
        character=await loadCharacter(offer.id);
        if(request!==pending){character.dispose();return;}
        encounter=createEncounter({...options,character,offer,status,safeDoorPath});
        if(offer.resume)encounter.resume();
      }catch(error){
        if(request!==pending){character?.dispose();return;}
        if(encounter)encounter.dispose();else character?.dispose();
        encounter=null;
        status.phase='missed';status.error=error.message;
        console.warn('Passenger could not be prepared',error);
      }finally{if(pending===request)pending=null;}
    })();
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
    if(status.phase==='idle'&&frame.offer)void ready(frame.offer);
    if(encounter)encounter.update(frame);
    return status;
  }
  return {update,ready,reset:clear,get status(){return status;},
    interrupt(){encounter?.interrupt();},
    dispose(){disposed=true;clear();}};
}

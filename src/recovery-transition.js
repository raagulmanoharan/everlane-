/** Relocate only under full black, hold for streamed scenery, then reveal. */
export function createRecoveryTransition({relocate,ready=()=>true,detailReady=()=>true,onOpacity=()=>{},onFinish=()=>{}}){
  let phase='idle',elapsed=0,reason=null,opacity=0,relocated=false;
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  return {
    request(value){if(phase!=='idle')return false;reason=value;phase='out';elapsed=0;relocated=false;return true;},
    update(dt){
      if(phase==='idle')return;elapsed+=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0));
      if(phase==='out'){
        opacity=smooth(elapsed/.48);onOpacity(opacity);
        if(elapsed>=.48){phase='hold';elapsed=0;}
      }else if(phase==='hold'){
        opacity=1;onOpacity(1);
        if(!relocated){relocated=true;relocate(reason);}
        // Terrain is mandatory. Resident scenery can cover delayed cosmetic
        // detail, so an unresponsive worker cannot hold the curtain forever.
        if(elapsed>=.22&&ready()&&(elapsed>=2.5||detailReady())){phase='in';elapsed=0;}
      }else{
        opacity=1-smooth(elapsed/.78);onOpacity(opacity);
        if(elapsed>=.78){phase='idle';opacity=0;onOpacity(0);onFinish();}
      }
    },
    get active(){return phase!=='idle';},
    get state(){return {phase,opacity,reason};}
  };
}

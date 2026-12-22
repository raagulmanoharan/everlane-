// Keep the browser gesture synchronous, including on controls that consume
// touch events. An interrupted device can need touchend even after pointerdown.
export function bindDrivingAudio(audio,{playing,pending,film}) {
  const events=new AbortController();
  const {signal}=events;
  function gesture(event){
    if(!event.isTrusted||event.repeat||document.hidden||audio.running)return;
    if(playing()||pending())void audio.unlock();
  }
  for(const name of ['pointerdown','touchend','keydown'])
    document.addEventListener(name,gesture,{passive:true,capture:true,signal});

  let preparing=false;
  function visibility(){
    // Once the film starts it owns both clocks, including any hold that
    // began while the first take was decoding. It also tracks window blur.
    if(film?.active){preparing=false;return;}
    if(pending()||preparing){
      preparing=document.hidden;
      audio.holdRecollection(preparing);
    }else if(document.hidden)void audio.pause();
    else if(playing())audio.restore();
  }
  document.addEventListener('visibilitychange',visibility,{signal});
  return ()=>events.abort();
}

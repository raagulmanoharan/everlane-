// One elapsed-time query spans the whole render callback. Three's per-pass
// timer must remain off. Never wait or reuse a disjoint sample.
export function createGLFrameTiming(gl,ext,interval,capacity){
  let enabled=false,disposed=false,error=null,active=false,query=null,pending=false,frame=0;
  const samples=[],target=ext.TIME_ELAPSED_EXT;
  function release(){
    if(active)gl.endQuery(target);
    if(query)gl.deleteQuery(query);
    active=false;pending=false;query=null;
  }
  function begin(){
    if(disposed||!enabled||active||frame++%interval)return;
    try{
      if(pending){
        const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
        if(!disjoint){
          if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))return;
          const ms=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
          if(Number.isFinite(ms)&&ms>0){
            if(samples.length>=capacity)samples.shift();
            samples.push(ms);
          }
        }
        pending=false;
      }
      if(gl.getQuery(target,gl.CURRENT_QUERY)||gl.isContextLost())return;
      query??=gl.createQuery();
      if(!query)throw Error('Unable to allocate GL timing query');
      gl.beginQuery(target,query);
      active=true;
    }catch(cause){error=cause.message;release();enabled=false;}
  }
  return {
    begin,
    end(){
      if(!active)return;
      gl.endQuery(target);
      active=false;pending=true;
    },
    set enabled(value){
      enabled=!!value&&!disposed;
      if(!enabled)release();
    },
    get state(){
      const times=samples.slice().sort((a,b)=>a-b);
      const at=p=>times[Math.ceil(times.length*p)-1]??null;
      return {enabled,available:true,error,scope:'WebGL2 elapsed GPU time across the render callback, including command gaps',
        samples:times.length,pending:Number(pending),p50Ms:at(.5),p95Ms:at(.95),maxMs:at(1),
        last:times.length?{total:samples.at(-1)}:null};
    },
    dispose(){release();disposed=true;enabled=false;samples.length=0;}
  };
}

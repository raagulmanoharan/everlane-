/** Optional QA timing around the main scene/composer command stream. Never span
 * RAF callbacks: that would count idle time as GPU render work. */
export function createGpuTiming(gl,{interval=12,capacity=120,maxPending=4}={}){
 const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),pending=[],samples=[];
 let frame=0,active=null,disjoint=0,enabled=true;
 const clear=()=>{for(const q of pending)gl.deleteQuery(q);pending.length=0;};
 const percentile=p=>{if(!samples.length)return null;const a=[...samples].sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.floor(a.length*p))];};
 return {
  begin(){
   if(!enabled||!ext||active)return;
   if(gl.getParameter(ext.GPU_DISJOINT_EXT)){clear();samples.length=0;disjoint++;return;}
   while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
    const q=pending.shift(),ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1.e6;gl.deleteQuery(q);
    if(Number.isFinite(ms)&&ms>=0){if(samples.length===capacity)samples.shift();samples.push(ms);}
   }
   if(frame++%interval||pending.length>=maxPending)return;
   active=gl.createQuery();if(active)gl.beginQuery(ext.TIME_ELAPSED_EXT,active);
  },
  end(){if(active){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(active);active=null;}},
  set enabled(value){enabled=!!value;if(!enabled){this.end();clear();}},
  get state(){return {available:!!ext,enabled,scope:'main scene and post-processing; excludes mirrors and cached-cloud updates',samples:samples.length,pending:pending.length,p50Ms:percentile(.5),p95Ms:percentile(.95),maxMs:samples.length?Math.max(...samples):null,disjoint};},
  dispose(){this.enabled=false;samples.length=0;}
 };
}

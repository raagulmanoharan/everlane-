// Opt-in CPU observations, independent of the scheduling budget. No GPU fence,
// scene traversal or network logging; normal gameplay never creates this object.
const stages=['maintenance','authored','chunk-step','far-step','membership','vegetation','understory','silhouettes','uploads','backdrop','forest','ground-detail','publication','retirement'];
const phases=['opening','recovery','driving'];
const limits=[.25,.5,1,2,4,8,16,32,64,128,256,Infinity];
export function createStreamDiagnostics({capacity=128,slowMs=2,now=()=>performance.now()}={}){
  if(!Number.isInteger(capacity)||capacity<1||capacity>512||!Number.isFinite(slowMs)||slowMs<0)throw Error('Invalid streaming diagnostic bounds');
  const totals=new Map(),events=Array.from({length:capacity});
  let cursor=0,eventCount=0,phase='driving',pending=0,maxPending=0,activeBuildAgeMs=0,maxBuildAgeMs=0;
  for(const p of phases)for(const stage of stages)totals.set(p+':'+stage,{phase:p,stage,count:0,totalMs:0,maxMs:0,over2:0,over4:0,errors:0,histogram:new Uint32Array(limits.length)});
  return {
    setPhase(value){if(!phases.includes(value))throw Error('Unknown streaming diagnostic phase');phase=value;},
    queue(count,ageMs){pending=Math.max(0,count);activeBuildAgeMs=Math.max(0,ageMs);maxPending=Math.max(maxPending,pending);maxBuildAgeMs=Math.max(maxBuildAgeMs,activeBuildAgeMs);},
    measure(stage,key,work){
      const stat=totals.get(phase+':'+stage);if(!stat)throw Error('Unknown streaming diagnostic stage');
      const began=now();let failed=false;
      try{return work();}catch(error){failed=true;throw error;}finally{
        const ms=Math.max(0,now()-began);stat.count++;stat.totalMs+=ms;stat.maxMs=Math.max(stat.maxMs,ms);
        stat.over2+=ms>2?1:0;stat.over4+=ms>4?1:0;stat.errors+=failed?1:0;
        stat.histogram[limits.findIndex(limit=>ms<=limit)]++;
        if(ms>=slowMs||failed){events[cursor]={phase,stage,key:key==null?null:String(key).slice(0,80),ms,failed};cursor=(cursor+1)%capacity;eventCount++;}
      }
    },
    get state(){
      const count=Math.min(eventCount,capacity),start=eventCount<capacity?0:cursor;
      return {scope:'Synchronous CPU preparation slices; excludes GPU execution and network. QA only.',
        capacity,eventCount,droppedEvents:Math.max(0,eventCount-capacity),
        queue:{pending,maxPending,activeBuildAgeMs,maxBuildAgeMs},
        histogramUpperBoundsMs:limits.map(n=>Number.isFinite(n)?n:null),
        stages:[...totals.values()].filter(s=>s.count).map(s=>({...s,histogram:[...s.histogram]})),
        slowEvents:Array.from({length:count},(_,i)=>({...events[(start+i)%capacity]}))};
    }
  };
}

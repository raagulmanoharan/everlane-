// Sample at submission, never on skipped RAFs. Keep instrumentation off
// the hot path except for an indexed write. A query does the sorting.
export function driveMetrics(capacity=600){
 const gaps=new Float64Array(capacity);
 let count=0,last,firstMotion=null;
 function interrupt(){last=undefined;}
 function submit(time,speed){
   if(firstMotion===null&&speed>1)firstMotion=time;
   if(last!==undefined&&time>last)gaps[count++%capacity]=time-last;
   last=time;
 }
 function read(){
   const n=Math.min(count,capacity),sorted=gaps.slice(0,n).sort();
   const ms=sorted.reduce((a,b)=>a+b,0);
   const at=p=>sorted[Math.ceil(n*p)-1]??null;
   return {firstMotion,intervals:count,samples:n,elapsedMs:ms,
     submittedFPS:ms?n*1000/ms:null,p50:at(.5),p95:at(.95),p99:at(.99),
     maxMs:at(1),over50:sorted.filter(t=>t>50).length,over100:sorted.filter(t=>t>100).length};
 }
 return {read,submit,interrupt};
}

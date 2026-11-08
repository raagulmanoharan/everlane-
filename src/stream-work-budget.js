// One deadline for incremental scenery work. Each queue keeps its own smaller
// slice limit; the shared window prevents those limits adding up every frame.
export const STREAM_WORK=Object.freeze({budgetMs:8,recoveryMs:16,reserveMs:1.25,queues:6});

export function createStreamWorkBudget({now=()=>performance.now()}={}){
 let started=0,deadline=Infinity,immediate=false,turn=0,elapsed=0;
 return {
  begin({force=false,recovery=false}={}){
   started=now();immediate=force;
   deadline=force?Infinity:started+(recovery?STREAM_WORK.recoveryMs:STREAM_WORK.budgetMs);
   return deadline;
  },
  limit(milliseconds,{reserveBackground=false}={}){
   if(immediate)return Infinity;
   return Math.min(deadline-(reserveBackground?STREAM_WORK.reserveMs:0),now()+milliseconds);
  },
  queues(advance){
   const first=turn;turn=(turn+1)%STREAM_WORK.queues;
   // Call every queue even after expiry: uniform, visibility and handoff
   // maintenance still runs. The queues gate only their incremental work.
   for(let i=0;i<STREAM_WORK.queues;i++)advance((first+i)%STREAM_WORK.queues,deadline);
  },
  finish(){elapsed=now()-started;},
  get state(){return {budgetMs:STREAM_WORK.budgetMs,recoveryMs:STREAM_WORK.recoveryMs,reserveMs:STREAM_WORK.reserveMs,elapsedMs:elapsed,nextQueue:turn};},
 };
}

// One deadline for scenery preparation. CPU generation shares the animation
// frame with first-time GPU uploads/compilation, physics, mirrors and the HUD.
export const STREAM_WORK=Object.freeze({budgetMs:8,minBudgetMs:3,recoveryMs:16,reserveMs:1.25,queues:6,targetFrameMs:1000/55,frameHeadroomMs:1,recoverStepMs:.25});

export function createStreamWorkBudget({now=()=>performance.now()}={}){
 let started=0,deadline=Infinity,immediate=false,turn=0,elapsed=0,budget=STREAM_WORK.budgetMs,pressureFrames=0,publicationCount=0,lastPublication=null,deferredPublications=0;
 return {
  begin({force=false,recovery=false}={}){
   started=now();immediate=force;publicationCount=0;lastPublication=null;
   deadline=force?Infinity:started+(recovery?STREAM_WORK.recoveryMs:budget);
   return deadline;
  },
  limit(milliseconds,{reserveBackground=false}={}){
   if(immediate)return Infinity;
   // A fixed 1.25 ms reserve consumed nearly half of the pressure floor.
   // Leave background work a proportional share when the window shrinks, so
   // near roads can still advance. The total frame deadline does not change.
   const reserve=reserveBackground?Math.min(STREAM_WORK.reserveMs,(deadline-started)*.2):0;
   return Math.min(deadline-reserve,now()+milliseconds);
  },
  queues(advance){
   const first=turn;turn=(turn+1)%STREAM_WORK.queues;
   // Uniforms, visibility and handoff maintenance still run after expiry.
   for(let i=0;i<STREAM_WORK.queues;i++)advance((first+i)%STREAM_WORK.queues,deadline);
  },
  claimPublication(kind){
   if(!immediate&&publicationCount>0){deferredPublications++;return false;}
   publicationCount++;lastPublication=kind;return true;
  },
  finish(){elapsed=now()-started;},
  observeFrame({cpuMs,frameMs,active=true}={}){
   if(!active){this.reset();return;}
   if(!Number.isFinite(cpuMs)||cpuMs<0||!Number.isFinite(frameMs)||frameMs<=0)return;
   // Use measured callback work outside streaming, not the vsync idle gap.
   // Subtracting an idle gap from headroom would ratchet the budget to zero.
   const outside=Math.max(0,cpuMs-elapsed);
   let available=STREAM_WORK.targetFrameMs-outside-STREAM_WORK.frameHeadroomMs;
   // A long RAF interval also catches GPU/driver backpressure which is absent
   // from CPU timers. Back off quickly; recover gradually on healthy frames.
   if(frameMs>STREAM_WORK.targetFrameMs*1.35)available=Math.min(available,budget*.65);
   const next=Math.max(STREAM_WORK.minBudgetMs,Math.min(STREAM_WORK.budgetMs,available));
   if(next<budget)pressureFrames++;
   budget=next<budget?next:Math.min(next,budget+STREAM_WORK.recoverStepMs);
  },
  reset(){budget=STREAM_WORK.budgetMs;elapsed=0;},
  get state(){return {budgetMs:budget,maxBudgetMs:STREAM_WORK.budgetMs,minBudgetMs:STREAM_WORK.minBudgetMs,recoveryMs:STREAM_WORK.recoveryMs,reserveMs:STREAM_WORK.reserveMs,elapsedMs:elapsed,nextQueue:turn,pressureFrames,publicationCount,lastPublication,deferredPublications};},
 };
}

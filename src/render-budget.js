/** Slow, hysteretic resolution adaptation; geometry and world identity stay fixed. */
export function createRenderBudget(baseRatio,onChange,{minRatio=.7}={}){
  let ratio=baseRatio,average=20,frames=0,slow=0,fast=0;
  return{update(ms){if(!Number.isFinite(ms)||ms<=0)return;frames++;average+=(Math.min(ms,120)-average)*.05;if(frames<90)return;slow=average>27?slow+1:0;fast=average<18?fast+1:0;if(slow>=60&&ratio>minRatio){ratio=Math.max(minRatio,Math.round((ratio-.1)*100)/100);slow=fast=0;onChange(ratio);}else if(fast>=360&&ratio<baseRatio){ratio=Math.min(baseRatio,Math.round((ratio+.1)*100)/100);slow=fast=0;onChange(ratio);}},get state(){return{ratio,baseRatio,averageMs:average};}};
}

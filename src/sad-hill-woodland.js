// Limited succession on the authored cemetery hills. This chooses existing
// natural grove blueprints; it never creates a second forest or new tree asset.
export const SAD_HILL_WOODLAND_LIMITS=Object.freeze({near:64,far:32,maxAddedCandidates:1824});
const plans=new WeakMap(),selections=new WeakMap();
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
function localWeight(p,x,z){
 const dx=x-p.x,dz=z-p.z,c=Math.cos(p.angle),s=Math.sin(p.angle),lx=c*dx-s*dz,lz=s*dx+c*dz,r=Math.hypot(lx,lz);
 return smooth(250,325,r)*(1-smooth(820,1000,r))*Math.max(smooth(150,290,Math.abs(lx)),smooth(350,600,lz));
}
export function sadHillWoodlandWeight(world,gx,gz,tier,step){
 const task=buildSadHillWoodlandWeight(world,gx,gz,tier,step);let next;do{next=task.next();}while(!next.done);return next.value;
}
export function* buildSadHillWoodlandWeight(world,gx,gz,tier,step){
 if(!world.county||!world.authored)return 0;
 let p=plans.get(world);if(p===undefined){p=world.authored().plan?.('sad_hill')||null;plans.set(world,p);}
 if(!p||p.id!=='sad_hill')return 0;
 const x=(gx+.5)*step,z=(gz+.5)*step;
 if(Math.abs(x-p.x)>1050||Math.abs(z-p.z)>1050)return 0;
 const weight=localWeight(p,x,z);if(!weight)return 0;
 let selected=selections.get(world);if(!selected){selected={};selections.set(world,selected);}
 if(!selected[tier])selected[tier]={job:selectStands(world,p,tier,step),ready:false,map:null};
 const state=selected[tier];
 while(!state.ready){const next=state.job.next();if(next.done){state.ready=true;state.map=next.value;state.job=null;}else yield;}
 return state.map.get(gx+','+gz)||0;
}
function* selectStands(world,p,tier,step){
  const groups=[[],[],[],[]],budget=SAD_HILL_WOODLAND_LIMITS[tier]/4;
  let candidates=0;for(let zz=Math.floor((p.z-1000)/step);zz<=Math.ceil((p.z+1000)/step);zz++)for(let xx=Math.floor((p.x-1000)/step);xx<=Math.ceil((p.x+1000)/step);xx++){
   if(candidates++%32===0)yield;
   const wx=(xx+.5)*step,wz=(zz+.5)*step,w=localWeight(p,wx,wz);if(w<.35)continue;
   const dx=wx-p.x,dz=wz-p.z,random=Math.sin(xx*127.1+zz*311.7+world.seed*.001)*43758.5453;
   groups[(dx<0?0:1)+(dz<0?0:2)].push({gx:xx,gz:zz,x:wx,z:wz,w,score:w*(.35+.65*(random-Math.floor(random)))});
  }
  const map=new Map();
  for(const group of groups){yield;const accepted=[];group.sort((a,b)=>b.score-a.score);for(const candidate of group){
   if(candidates++%32===0)yield;
   if(accepted.some(p=>Math.hypot(p.x-candidate.x,p.z-candidate.z)<(tier==='near'?82:132)))continue;
   accepted.push(candidate);map.set(candidate.gx+','+candidate.gz,candidate.w);if(accepted.length>=budget)break;
  }}
  return map;
}

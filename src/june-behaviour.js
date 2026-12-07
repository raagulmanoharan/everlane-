// One stationary NPC. No pathfinding, scene traversal or neural inference.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createJuneBehaviour({figure,bay}){
 const baseYaw=Math.atan2(bay.x-figure.x,bay.z-figure.z);
 let state='idle',clock=0,lastDistance=null,holdUntil=0,headYaw=0;
 return {update(dt,position,{enabled=true,speed=0,riding=false,quiet=false}={}){
  if(!enabled)return;
  const step=clamp(dt,0,.1);clock+=step;
  const dx=position.x-figure.x,dz=position.z-figure.z,distance=Math.hypot(dx,dz),level=Math.abs(position.y-figure.y)<4;
  const approaching=lastDistance!==null&&distance<lastDistance-.005;lastDistance=distance;
  const desired=riding||quiet?'hidden':!level||distance>75?'idle':distance<17&&Math.abs(speed)<1?'acknowledge':distance<55&&(approaching||Math.abs(speed)<1)?'hail':'notice';
  if(desired!==state&&(clock>=holdUntil||desired==='hidden')){state=desired;holdUntil=clock+1.8;}
  let angle=Math.atan2(dx,dz)-baseYaw;angle=Math.atan2(Math.sin(angle),Math.cos(angle));
  const target=level&&distance<60?clamp(angle,-.58,.58):0;headYaw+=(target-headYaw)*(1-Math.exp(-step*2.6));
 },get pose(){return state;},get headYaw(){return headYaw;},get yaw(){return baseYaw;},get clock(){return clock;},get state(){return {mode:state,headYaw,clock};}};
}

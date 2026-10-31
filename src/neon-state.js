/** Shared deterministic electrical state for light, spill and sound. */
export function neonSeed(id){let n=2166136261;for(const c of String(id))n=Math.imul(n^c.charCodeAt(0),16777619);return (n>>>0)%997;}
export function neonPower(seed,time){const p=((time+seed*17)%(23+seed%7)+(23+seed%7))%(23+seed%7);return (p<.34?.16:p>.76&&p<1.02?.30:1)*(.97+.025*Math.sin(time*11+seed));}
export const neonPowerGLSL=`float neonPower(float seed,float time){float p=mod(time+seed*17.,23.+mod(seed,7.));return (p<.34?.16:p>.76&&p<1.02?.30:1.)*(.97+.025*sin(time*11.+seed));}`;
export function neonPlan(lot){
 if(lot.settlement||!['cafe','service','lodge'].includes(lot.type))return null;
 const seed=neonSeed(lot.id||lot.index),style=lot.type==='lodge'?'lodge':lot.type==='service'?'service':lot.commercialStyle||'cafe';
 const variant=seed%3,x=lot.width*.35,z=lot.near-lot.offset+6,c=Math.cos(lot.angle),s=Math.sin(lot.angle);
 return {id:`neon:${lot.id||lot.index}`,seed,style,variant,x:lot.x+x*c+z*s,y:lot.y+5.7,z:lot.z-x*s+z*c,localX:x,localZ:z};
}

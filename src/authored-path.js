// A bounded, deterministic service drive. Tangents flatten at both junctions.
const clamp=t=>Math.max(0,Math.min(1,t));
export function approachCenter(p,z){
 const t=clamp((z-p.entryZ)/(p.approachRun||p.approachLength));
 return (p.bend||0)*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t)**2;
}
export function approachTangent(p,z){
 const t=clamp((z-p.entryZ)/(p.approachRun||p.approachLength)),a=Math.PI*t;
 return (p.bend||0)/(p.approachRun||p.approachLength)*(2*Math.PI*Math.cos(2*a)*Math.sin(a)**2+Math.PI*Math.sin(2*a)**2);
}
export function approachDistance(p,x,z){
 if(z<p.entryZ-8||z>-p.depth/2+8)return Infinity;
 return Math.abs(x-approachCenter(p,z))/Math.sqrt(1+approachTangent(p,z)**2);
}
export function approachGrade(p,z){const t=clamp((z-p.entryZ)/(p.approachRun||p.approachLength));return p.roadY+(p.y-p.roadY)*t*t*(3-2*t);}

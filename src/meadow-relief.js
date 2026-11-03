// Static, world-anchored ground shape. Scales stay above the 4 m collision grid;
// centimetre-scale soil detail belongs to the existing PBR ground material.
const hash=(x,z,s)=>{let h=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(s,1442695041);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;};
export function meadowNoise(x,z,seed){
 const ix=Math.floor(x),iz=Math.floor(z);let u=x-ix,v=z-iz;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);
 const a=hash(ix,iz,seed),b=hash(ix+1,iz,seed),c=hash(ix,iz+1,seed),d=hash(ix+1,iz+1,seed);
 return ((a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v)*2-1;
}
export function meadowRelief(x,z,seed){
 const warp=meadowNoise(x/83,z/97,seed+8301)*11;
 // Broad hummocks and shallow, oblique drainage swales. Different wavelengths
 // and a slowly warped domain avoid a regular grid of identical bumps.
 return meadowNoise((x+warp)/27,(z-warp*.7)/33,seed+8311)*1.85
   +meadowNoise((x*.86+z*.51)/12,(z*.86-x*.51)/17,seed+8329)*.48;
}
export function meadowRise(x,z,seed){return meadowNoise(x/91,z/117,seed+8353)*3.8;}

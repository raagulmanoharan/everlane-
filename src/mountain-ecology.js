import {mountainNoise} from './mountain-field.js';
const sample=new Float64Array(3);
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
// A one-sided rock lip can have an almost flat averaged slope. Sample the
// actual support triangle for natives, ground cover and distant stand cards.
export function rootedOnPass(world,x,z,normal){
 const weight=Math.abs(world.county?.passHabitat?.(x,z)||0);
 if(weight<.1)return true;
 const n=normal??world.groundNormalAt(x,z);
 return n.y>=.76+.045*weight;
}
/** Suitability of upland soil for woodland, shared by native trees and cards.
 * Convexity is summit height minus the surrounding mean, divided by radius.
 * Keep this independent of World.heightAt to avoid placement/terrain recursion. */
export function mountainWoodland(x,z,heightAboveRoad,slope,convexity,seed){
 mountainNoise(x/175,z/210,seed+4409,sample);
 const grove=smooth(-.34,.32,sample[0]);
 const soil=1-smooth(.35,.86,slope),shelter=1-smooth(.035,.18,convexity);
 const treeline=1-smooth(420,1150,heightAboveRoad);
 return (.08+.68*grove)*soil*shelter*treeline;
}

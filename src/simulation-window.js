// Keep steering and tyre contacts moving when the display queue is full.
// Elapsed is measured from the last submitted view. Consume it exactly once
// over all intervening input samples, preserving the existing stall limit.
import {driveSeconds} from './vehicle-pose.js';
export function simulationWindow(){
 let consumed=0;
 function reset(){consumed=0;}
 return {reset,advance(elapsed,submit){
  const span=driveSeconds(elapsed),dt=Math.max(0,span-consumed);
  consumed+=dt;
  if(submit)reset();
  return dt;
 }};
}

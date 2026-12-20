import {abs,exp,min} from 'three/tsl';
import {FOG_FALLOFF,VOLUME_FOG_BUDGET} from '../volume-medium.js';

// Two rays past the last march sample see the same column of air, even
// when one hits the horizon and the other hits the sea several km away.
// Reject depth edges tightly around near objects. Allow more separation
// in thin distant air, using the nearer hit so a far tap cannot veil a rail.
export function fogDepthWeight(z,sampleZ,bias,relative){
  const a=min(z,VOLUME_FOG_BUDGET.range),b=min(sampleZ,VOLUME_FOG_BUDGET.range);
  const near=min(a,b),falloff=near.div(FOG_FALLOFF);
  const width=near.mul(relative).mul(falloff.mul(falloff).add(1)).add(bias);
  return exp(abs(a.sub(b)).negate().div(width));
}

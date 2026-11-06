import assert from 'node:assert/strict';
import {sampleGrassArc} from '../src/grass-blade-profile.js';
import {createGroundcoverBlades} from '../src/groundcover-detail.js';

for(const curl of [0,1e-8,.000999,.001001,.65,1.14,1.99,-1.14]){
  const root=sampleGrassArc(.9,curl,0);assert.equal(root.y,0);assert.equal(root.z,0);
  let previous=root,length=0;
  for(let i=1;i<=200;i++){
    const t=i/200,p=sampleGrassArc(.9,curl,t),a=sampleGrassArc(.9,curl,t-1e-5),b=sampleGrassArc(.9,curl,t+1e-5);
    assert(Object.values(p).every(Number.isFinite));
    assert(Math.abs(Math.hypot(p.ny,p.nz)-1)<1e-12,'Rest normals must be unit length');
    assert(Math.abs((b.y-a.y)*p.ny+(b.z-a.z)*p.nz)<1e-10,'Normal must follow the curved surface');
    length+=Math.hypot(p.y-previous.y,p.z-previous.z);previous=p;
  }
  assert(Math.abs(length-.9)<.00001,'Curl must preserve blade length');
}
let budget=0;
for(let variant=0;variant<3;variant++){
  const geometry=createGroundcoverBlades(variant),n=geometry.attributes.normal,snow=geometry.attributes.grassSnowNormal;
  for(let i=0;i<n.count;i++)assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-6);
  assert.notDeepEqual(n.array,snow.array,'The retained thin-leaf lighting approximation must not control snowfall');
  for(let i=0;i<snow.count;i++)assert(Math.abs(Math.hypot(snow.getX(i),snow.getY(i),snow.getZ(i))-1)<1e-6);
  budget+=geometry.index.count/3*2048;geometry.dispose();
}
assert(budget<=264192,'Curves must stay within the existing near-grass budget');
console.log(JSON.stringify({passed:true,nearTriangleCap:budget,scope:'Resting arcs, normals, root anchoring and geometry budget; GPU wind and realism checked separately'}));
